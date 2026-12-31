import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  GLW_PACKET_SIZE,
  GLW_REQ_FLAG,
  GLW_RES_FLAG,
  QHW_REPORT_ID,
  MchoseGlwTransport,
  buildGlwPacket,
  parseGlwPacket,
  buildQhwFrame,
  parseQhwFrame,
} from '../../src/modules/mchose-keyboard/protocol/MchoseTransport.js';
import {
  GLW_CMD,
  GLW_MAX_UI_PROFILES,
  GLW_CUSTOM_AREA_SIZE,
  GLW_PROFILE_NAMES_OFFSET,
  GLW_PROFILE_NAMES_LEN,
  MchoseKeyboardProtocol,
  applyGlwFuncConfigPatch,
  buildGlwBaseSwitchPatch,
  decodeGlwCustomJsonBytes,
  decodeGlwKeyTrigger,
  decodeGlwMacrosBuffer,
  encodeGlwCustomJsonBytes,
  encodeGlwKeyTrigger,
  encodeGlwMacrosBuffer,
  getDefaultMchoseProfileName,
  parseGlwBase,
  parseGlwFuncConfig,
  resolveGlwCalibrationKeyIndex,
} from '../../src/modules/mchose-keyboard/protocol/MchoseKeyboardProtocol.js';
import { decodeGlwKey, formatGlwKeybindLabel } from '../../src/modules/mchose-keyboard/services/mchoseKeycodeMapper.js';
import { GT75_EXTRA_KEYS } from '../../src/modules/mchose-keyboard/constants/mchoseLayouts.js';
import mchoseKeyboardModule from '../../src/modules/mchose-keyboard/index.js';

import {
  NEW_V3_REPORT_ID,
  NEW_V3_FRAME_SIZE,
  NEW_V3_CMD,
  MchoseMouseProtocol,
  buildNewV3Frame,
  parseNewV3Frame,
  parseNewV3Performance,
  parseNewV3DpiResponse,
} from '../../src/modules/mchose-mouse/protocol/MchoseMouseProtocol.js';
import {
  MAGDOCK_HEADER_MAGIC,
  MAGDOCK_PACKET_SIZE,
  MAGDOCK_CMD,
  DOCK_LIGHT_MODE,
  MchoseDockProtocol,
  buildMagDockFrame,
  buildMagDockLightWrite,
  buildMagDockResetFrame,
  parseMagDockGlobalInfo,
} from '../../src/modules/mchose-mouse/protocol/MchoseDockProtocol.js';
import mchoseMouseModule from '../../src/modules/mchose-mouse/index.js';
import { DeviceHubManager } from '../../src/shell/DeviceHubManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODULES_ROOT = path.resolve(__dirname, '../../src/modules');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

// ============================================================================
// 模拟真实 WebHID 设备工厂（支持 addEventListener / inputreport 异步回包）
// ============================================================================

function buildGlwResponsePacket(command, offset, payloadBytes) {
  const payload = Uint8Array.from(payloadBytes || []);
  const len = payload.length;
  const pkt = new Uint8Array(GLW_PACKET_SIZE);
  pkt[0] = GLW_RES_FLAG;
  pkt[1] = command & 0xff;
  pkt[2] = 0x00;
  pkt[4] = len & 0xff;
  pkt[5] = offset & 0xff;
  pkt[6] = (offset >> 8) & 0xff;
  pkt[7] = 0x00;
  pkt.set(payload, 8);

  let sum = 0;
  for (let i = 4; i < 8 + len; i += 1) {
    sum = (sum + pkt[i]) & 0xff;
  }
  pkt[3] = sum;
  return pkt;
}

function createMockLiveHidDevice({
  vendorId,
  productId,
  productName,
  serialNumber = '0123456789',
  collections = [],
  onSendReport,
}) {
  const listeners = new Map();
  const sentReports = [];

  const emitInputReport = (reportId, bytes) => {
    const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
    const data = new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
    const event = { reportId, data, device: mockDev };
    const set = listeners.get('inputreport');
    if (set) {
      for (const fn of [...set]) {
        fn(event);
      }
    }
  };

  const mockDev = {
    vendorId,
    productId,
    productName,
    serialNumber,
    collections,
    opened: false,
    sentReports,
    emitInputReport,
    async open() {
      mockDev.opened = true;
    },
    async close() {
      mockDev.opened = false;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    async sendReport(reportId, data) {
      const copy = new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data.buffer || data));
      sentReports.push({ reportId, data: copy });
      if (typeof onSendReport === 'function') {
        await onSendReport({ reportId, data: copy, emitInputReport, device: mockDev });
      }
    },
  };

  return mockDev;
}

// ============================================================================
// 1. 纯协议帧构造与校验和单测
// ============================================================================

test('KB-GLW 0x55/0xAA frame construction and sum(bytes[4..]) & 0xFF checksum', () => {
  // 读包：0x03 getInfo, offset=0, readLen=56
  const readPkt = buildGlwPacket(GLW_CMD.GET_INFO, 0, 56);
  assert.equal(readPkt.length, 64);
  assert.equal(readPkt[0], GLW_REQ_FLAG);
  assert.equal(readPkt[1], 0x03);
  assert.equal(readPkt[4], 56);
  assert.equal(readPkt[3], (56 + 0 + 0 + 0) & 0xff);

  // 写包：offset=0x0140, payload=[0x10, 0x20, 0x30]
  const writePkt = buildGlwPacket(GLW_CMD.SET_FUNC_CONFIG, 0x0140, [0x10, 0x20, 0x30]);
  assert.equal(writePkt[0], 0x55);
  assert.equal(writePkt[1], 0x06);
  assert.equal(writePkt[4], 3);
  assert.equal(writePkt[5], 0x40);
  assert.equal(writePkt[6], 0x01);
  const expectedSum = (3 + 0x40 + 0x01 + 0x00 + 0x10 + 0x20 + 0x30) & 0xff;
  assert.equal(writePkt[3], expectedSum);

  // 响应包解析与坏校验检测
  const okRes = buildGlwResponsePacket(0x03, 0, [0x12, 0x01, 0xff, 0x00, 0x00, 0x00, 0x03]);
  const parsed = parseGlwPacket(okRes);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.flag, 0xaa);
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.payload.length, 7);

  const tampered = new Uint8Array(okRes);
  tampered[8] ^= 0x01;
  const badParsed = parseGlwPacket(tampered);
  assert.equal(badParsed.ok, false);
  assert.equal(badParsed.checksumValid, false);
});

test('KB-QHW 0x4D frame construction and XOR checksum', () => {
  const frame = buildQhwFrame(0x0900, [0x01, 0x02], { seq: 5 });
  assert.equal(frame.length, 31);
  assert.equal(frame[0], 0x01);
  assert.equal(frame[1], 0x03);
  assert.equal(frame[2], 2);
  assert.equal(frame[3], 0x00);
  assert.equal(frame[4], 0x09);
  assert.equal(frame[6], 5);

  let expectedXor = 0;
  for (let i = 1; i < 7 + 2; i += 1) expectedXor ^= frame[i];
  assert.equal(frame[9], expectedXor & 0xff);

  const parsed = parseQhwFrame(frame);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.cmdId, 0x0900);
  assert.deepEqual([...parsed.payload], [0x01, 0x02]);
});

test('MS-NewV3 0x4D 63B frame construction and XOR(buf[2..7+len]) checksum', () => {
  const payload = [0x01];
  const frame = buildNewV3Frame(NEW_V3_CMD.GET_FW_VERSION, payload);
  assert.equal(frame.length, NEW_V3_FRAME_SIZE);
  assert.equal(frame[0], 0x01);
  assert.equal(frame[1], 0x01);
  assert.equal(frame[2], 1);
  assert.equal(frame[3], 0x01);
  assert.equal(frame[4], 0x09);

  // 含 ReportID=0x4D 的完整 buf[0..63] 中，buf[2..7+len] 对应 frame[1..6+len]
  let expectedXor = 0;
  for (let i = 1; i < 7 + payload.length; i += 1) {
    expectedXor ^= frame[i];
  }
  assert.equal(expectedXor, 0x09);
  assert.equal(frame[7 + payload.length], expectedXor & 0xff);

  const parsed = parseNewV3Frame(frame);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.cmdId, NEW_V3_CMD.GET_FW_VERSION);

  // 固件省略尾部 XOR（如接收器固件 0x0901 [0x01] 尾字节为 0x00）时，ok 仍为 true，checksumValid 透出 false 不硬丢包
  const omittedXor = new Uint8Array(frame);
  omittedXor[7 + payload.length] = 0x00;
  const parsedOmitted = parseNewV3Frame(omittedXor);
  assert.equal(parsedOmitted.ok, true);
  assert.equal(parsedOmitted.checksumValid, false);
});

test('KB-QHW live HIDDevice probe() 0x4D read-only handshake', async () => {
  const qhwHid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x2025,
    productName: 'MCHOSE G98 V3',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0xff80, usage: 0x0001 }],
    onSendReport({ reportId, data, emitInputReport }) {
      assert.equal(reportId, QHW_REPORT_ID);
      const req = parseQhwFrame(data);
      assert.equal(req.ok, true);
      assert.equal(req.cmdId, 0x0900);
      const p = new Uint8Array(14);
      p[0] = 0x37;
      p[1] = 0x38;
      p[2] = 0x25;
      p[3] = 0x20;
      p[10] = 2; // 2.4g
      p[11] = 0; // not charging
      p[12] = 66; // battery 66%
      queueMicrotask(() => emitInputReport(QHW_REPORT_ID, buildQhwFrame(0x0900, p, { seq: req.seq })));
    },
  });

  const qhwSummary = await mchoseKeyboardModule.probe(qhwHid, null);
  assert.equal(qhwSummary.protocolFamily, 'qhw');
  assert.equal(qhwSummary.protocolVerified, true);
  assert.equal(qhwSummary.hasBattery, true);
  assert.equal(qhwSummary.batteryPercent, 66);
  assert.equal(qhwSummary.connectionMode, '2.4g');
  assert.equal(qhwSummary.serialNumber, null);
});

test('MagDock 0xAA frame construction for read, write lighting, and reset', () => {
  const readFrame = buildMagDockFrame({ cmd: MAGDOCK_CMD.READ_GLOBAL_INFO });
  assert.equal(readFrame.length, MAGDOCK_PACKET_SIZE);
  assert.equal(readFrame[0], MAGDOCK_HEADER_MAGIC);
  assert.equal(readFrame[1], 0x07);
  assert.equal(readFrame[5], 0);

  const writeFrame = buildMagDockLightWrite({
    enabled: true,
    mode: 'breath',
    brightnessPercent: 80,
    speed: 4,
    rgb: [255, 64, 32],
  });
  assert.equal(writeFrame.length, MAGDOCK_PACKET_SIZE);
  assert.equal(writeFrame[0], 0xaa);
  assert.equal(writeFrame[1], MAGDOCK_CMD.SET_GLOBAL_INFO);
  assert.equal(writeFrame[5], 10);
  assert.equal(writeFrame[6], 1); // enabled
  assert.equal(writeFrame[7], DOCK_LIGHT_MODE.breath); // mode=1
  assert.equal(writeFrame[9], 1); // wireSpeed = 5 - 4 = 1
  assert.equal(writeFrame[10], 3); // wireBrightness = ceil(80/20) - 1 = 3
  assert.equal(writeFrame[12], 255);
  assert.equal(writeFrame[13], 64);
  assert.equal(writeFrame[14], 32);

  const resetFrame = buildMagDockResetFrame();
  assert.equal(resetFrame[0], 0xaa);
  assert.equal(resetFrame[1], MAGDOCK_CMD.RESET);

  // 解析 0x07 响应
  const mockResp = buildMagDockFrame({
    cmd: MAGDOCK_CMD.READ_GLOBAL_INFO,
    cmdType: 0x02,
    params: [1, DOCK_LIGHT_MODE.goFlow, 5, 1, 3, 0, 64, 158, 255, 0, 0, 0, 1, 2, 0],
  });
  const parsedDock = parseMagDockGlobalInfo(mockResp);
  assert.equal(parsedDock.enabled, true);
  assert.equal(parsedDock.mode, DOCK_LIGHT_MODE.goFlow);
  assert.equal(parsedDock.modeKey, 'streamer');
  assert.equal(parsedDock.brightnessPercent, 80);
  assert.equal(parsedDock.speed, 4);
});

// ============================================================================
// 2. 真机模拟 HIDDevice 端到端测试：GT 75 键盘握手 + 写入 + 能力总线
// ============================================================================

test('GT 75 live HIDDevice probe() 0x03/0x04 handshake, SN collision avoidance, and live writes', async () => {
  // 构造硬件初始内存状态
  const baseMem = new Uint8Array(56);
  baseMem[0] = 1; // activeOrderIdx = 1
  baseMem[1] = 4; // enabledProfileCount = 4
  baseMem[2] = 0;
  baseMem[3] = 1;
  baseMem[4] = 2;
  baseMem[5] = 3;

  const funcMem = new Uint8Array(64);
  funcMem[4] = 0x01; // 8000Hz (wire=1)
  funcMem[8] = 1; // aurora
  funcMem[9] = 80; // brightness
  funcMem[10] = 2; // speed wire=2 -> ui=3
  funcMem[38] = 0x5a; // 2.4G rate byte (must remain preserved!)

  const triggerMem = new Uint8Array(1024);
  const writtenTriggerPkts = [];
  const liveRgbPkts = [];

  const gt75Hid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ reportId, data, emitInputReport }) {
      assert.equal(reportId, 0x00);
      const cmd = data[1];
      const len = data[4];
      const offset = data[5] | (data[6] << 8);

      if (cmd === GLW_CMD.GET_INFO) {
        // 模拟真机 0x03 短包响应（仅 27B < 请求的 56B），验证 raw[4] <= reqLen 逻辑
        const info27 = new Uint8Array(27);
        info27[0] = 0x12;
        info27[1] = 0x01; // fw = "112"
        info27[2] = 0xff; // 标准版
        info27[6] = 0x03; // 16K enhanced + U3
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, info27)));
        return;
      }

      if (cmd === GLW_CMD.GET_BASE) {
        const slice = baseMem.slice(offset, offset + len);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, slice)));
        return;
      }

      if (cmd === GLW_CMD.SET_BASE) {
        baseMem.set(data.subarray(8, 8 + len), offset);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, data.subarray(8, 8 + len))));
        return;
      }

      if (cmd === GLW_CMD.GET_FUNC_CONFIG) {
        const rel = offset % 64;
        const slice = funcMem.slice(rel, rel + len);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, slice)));
        return;
      }

      if (cmd === GLW_CMD.SET_FUNC_CONFIG) {
        const rel = offset % 64;
        funcMem.set(data.subarray(8, 8 + len), rel);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, data.subarray(8, 8 + len))));
        return;
      }

      if (cmd === GLW_CMD.SET_KEY_TRIGGER) {
        const rel = offset % 1024;
        const chunk = data.subarray(8, 8 + len);
        triggerMem.set(chunk, rel);
        writtenTriggerPkts.push({ offset, len });
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, offset, chunk)));
        return;
      }

      if (cmd === GLW_CMD.LIVE_RGB_MAIN) {
        liveRgbPkts.push({ offset, len, payload: data.slice(8, 8 + len) });
      }
    },
  });

  // 1. 执行只读握手 probe()
  const summary = await mchoseKeyboardModule.probe(gt75Hid, null);
  assert.ok(summary);
  assert.equal(summary.protocolVerified, true);
  assert.equal(summary.firmwareVersion, '112');
  assert.equal(summary.activeProfile, 1);
  assert.equal(summary.serialNumber, null, 'Placeholder SN "0123456789" must be stripped');
  assert.equal(summary.deviceKey, 'mchose-keyboard:keyboard:glw:3837:302d:GT 75');
  assert.equal(summary.hasBattery, false);
  assert.equal(summary.batteryPercent, null);

  // 2. 通过能力总线切换板载槽位 (0x04 RMW -> 0x0E) & 实时 RGB (0xDD) + 恢复硬件灯效
  const providers = mchoseKeyboardModule.createCapabilityProviders({
    deviceSummary: summary,
    hidDevice: gt75Hid,
  });

  const switched = await providers['cap:profile.slot@1'].switchSlot(2);
  assert.equal(switched, 2);
  assert.equal(baseMem[0], 2, '0x0E setBase should update active slot index to 2');

  await providers['cap:rgb.live-frame@1'].writeLiveRgbFrame(new Uint8Array(18 * 3).fill(0x7f));
  assert.equal(liveRgbPkts.length, 1);
  assert.equal(liveRgbPkts[0].len, 54);

  const restored = await providers['cap:rgb.live-frame@1'].restoreHardwareLighting();
  assert.equal(restored.restored, true);

  // 3. 协议写入验证：修改灯效时严禁篡改 e[4]/e[38]；修改回报率才更新 e[4]
  const kbProto = new MchoseKeyboardProtocol(gt75Hid, { protocolFamily: 'glw', keyCount: 14 });
  await kbProto.setLighting({ mainLight: { modeKey: 'wave', brightness: 65, speed: 5 } });
  assert.equal(funcMem[4], 0x01, 'Changing lighting must NOT mutate e[4] polling rate');
  assert.equal(funcMem[38], 0x5a, 'Changing lighting must NOT mutate e[38]');
  assert.equal(funcMem[8], 6); // wave
  assert.equal(funcMem[9], 65);
  assert.equal(funcMem[10], 0); // 5 - 5 = 0 (fastest)

  await kbProto.setPollingRate(4000);
  assert.equal(funcMem[4] & 0x0f, 2, '4000Hz maps to GLW wire value 2');

  // 4. 0xA1 磁轴触发（0.001mm 精度 + AP 0.40mm + RT 0.055mm）按 chunkSize=8 分包写入
  await kbProto.applyGlobalTrigger({
    actuationMm: 0.4,
    rtEnabled: true,
    rtPressMm: 0.055,
    rtReleaseMm: 0.06,
    precision: 0.001,
    keyCount: 14,
  });
  assert.equal(writtenTriggerPkts.length, 2, '14 keys * 8B = 112B should split into two 56B chunks');
  const decodedKey0 = decodeGlwKeyTrigger(triggerMem.subarray(0, 8));
  assert.equal(decodedKey0.actuationMm, 0.4);
  assert.equal(decodedKey0.rtEnabled, true);
  assert.equal(decodedKey0.rtPressMm, 0.055);
  assert.equal(decodedKey0.precisionMm, 0.001);

  // 验证 RMW 纯函数补丁
  const patched = applyGlwFuncConfigPatch(funcMem, { tachyonMode: true }, 2);
  assert.equal(Boolean(patched[7] & 0x01), true);
  assert.equal(patched[4], funcMem[4]);

  const encodedTrig = encodeGlwKeyTrigger({ actuationMm: 1.2, rtEnabled: false });
  assert.equal(decodeGlwKeyTrigger(encodedTrig).actuationMm, 1.2);
  assert.equal(decodeGlwKeyTrigger(encodedTrig).rtEnabled, false);

  kbProto.detach();
  await mchoseKeyboardModule.dispose({ hidDevice: gt75Hid });
});

// ============================================================================
// 3. 真机模拟 HIDDevice 端到端测试：A5 V3 Ultra+ 鼠标 + MagDock 伴随底座
// ============================================================================

test('A5 V3 Ultra+ live HIDDevice probe() real battery, null-when-unread authenticity, DPI/polling & MagDock writes', async () => {
  // 1) 真机返回真实电量 (73%, charging=true) + 性能 (8000Hz) + DPI
  const perfMem = new Uint8Array(19);
  perfMem[0] = 0; // profile 0
  perfMem[1] = (6 << 4) | 2; // usb 8K + dpiIdx 2
  perfMem[2] = (6 << 4) | 2; // 2.4G 8K + dpiIdx 2
  perfMem[3] = 5; // sleep 5m
  perfMem[5] = 0x10 | (1 << 5); // MotionSync=1, LOD=1.0mm
  for (let i = 9; i < 19; i += 1) perfMem[i] = 0x08; // 真机实测尾部 10 字节 0x08，写时必须原样保留！

  let dpiMem = new Uint8Array(17);
  dpiMem[0] = 0;
  dpiMem[1] = 0;
  dpiMem[2] = 6; // dpiSum
  dpiMem[3] = 2; // activeIdx
  dpiMem[4] = 0; // dpiHasY
  [400, 800, 1600, 3200, 6400, 12800].forEach((val, idx) => {
    dpiMem[5 + idx * 2] = val & 0xff;
    dpiMem[5 + idx * 2 + 1] = (val >> 8) & 0xff;
  });

  let lastDpiWritePayload = null;
  let lastSwitchProfile = null;

  const a5Hid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    serialNumber: '0123456789',
    collections: [
      { usagePage: 0xff0b, usage: 0x00c4, outputReports: [{ reportId: 0x2a }] },
      { usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x4d }] },
    ],
    onSendReport({ reportId, data, emitInputReport }) {
      assert.equal(reportId, NEW_V3_REPORT_ID);
      const parsedReq = parseNewV3Frame(data);
      assert.equal(parsedReq.checksumValid, true, 'All outgoing MS-NewV3 frames must have valid XOR checksum');

      if (parsedReq.cmdId === NEW_V3_CMD.GET_DEVICE_INFO) {
        const p = new Uint8Array(14);
        p[0] = 0x37;
        p[1] = 0x38; // VID 0x3837
        p[2] = 0x26;
        p[3] = 0x40; // wired PID 0x4026
        p[4] = 4; // maxConfigNum = 4
        p[10] = 2; // 2.4G
        p[11] = 1; // charging = true
        p[12] = 73; // real battery = 73%
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.GET_DEVICE_INFO, p))
        );
        return;
      }

      if (parsedReq.cmdId === NEW_V3_CMD.GET_PERFORMANCE) {
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.GET_PERFORMANCE, perfMem))
        );
        return;
      }

      if (parsedReq.cmdId === NEW_V3_CMD.SET_PERFORMANCE) {
        perfMem.set(parsedReq.payload.subarray(0, 19), 0);
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.SET_PERFORMANCE, [0x00]))
        );
        return;
      }

      if (parsedReq.cmdId === NEW_V3_CMD.GET_DPI) {
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.GET_DPI, dpiMem))
        );
        return;
      }

      if (parsedReq.cmdId === NEW_V3_CMD.SET_DPI_ALL) {
        lastDpiWritePayload = new Uint8Array(parsedReq.payload);
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.SET_DPI_ALL, [0x00]))
        );
        return;
      }

      if (parsedReq.cmdId === NEW_V3_CMD.SWITCH_PROFILE) {
        lastSwitchProfile = parsedReq.payload[0];
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.SWITCH_PROFILE, [0x00]))
        );
      }
    },
  });

  // 伴随设备 MagDock 模拟真机句柄
  const dockSentFrames = [];
  const dockHid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x1012,
    productName: 'MCHOSE MagDock',
    serialNumber: 'MCHOSEMagDoc001',
    collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    onSendReport({ reportId, data, emitInputReport }) {
      assert.equal(reportId, 0x00);
      dockSentFrames.push(new Uint8Array(data));
      if (data[0] === MAGDOCK_HEADER_MAGIC && data[1] === MAGDOCK_CMD.READ_GLOBAL_INFO) {
        const resp = buildMagDockFrame({
          cmd: MAGDOCK_CMD.READ_GLOBAL_INFO,
          cmdType: 0x02,
          params: [1, DOCK_LIGHT_MODE.static, 5, 2, 4, 0, 64, 158, 255, 0, 0, 0, 1, 0, 0],
        });
        queueMicrotask(() => emitInputReport(0x00, resp));
      }
    },
  });

  // 通过 DeviceHubManager 验证 GT 75 同批不碰撞 + MagDock 伴随绑定 + 真实电量读取
  const hub = new DeviceHubManager();
  const discovered = await hub.discoverDevices([a5Hid, dockHid], null, {
    deviceModules: [mchoseKeyboardModule, mchoseMouseModule],
  });
  assert.equal(discovered.length, 1);
  const a5Summary = discovered[0];
  assert.equal(a5Summary.deviceKey, 'mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+');
  assert.equal(a5Summary.serialNumber, null);
  assert.equal(a5Summary.protocolVerified, true);
  assert.equal(a5Summary.batteryPercent, 73, 'Real 0x0900 battery level must populate batteryPercent');
  assert.equal(a5Summary.charging, true);
  assert.equal(a5Summary.pollingRate, 8000);
  assert.deepEqual(a5Summary.dpiStages, [400, 800, 1600, 3200, 6400, 12800]);
  assert.equal(a5Summary.companions.length, 1);
  assert.equal(a5Summary.companions[0].productId, 0x1012);
  assert.equal(a5Summary.companions[0].hidDevice, dockHid);

  // 下发鼠标回报率 4000Hz (wire=5) + LOD 0.7mm + 波纹控制，校验尾部 10B 0x08 完整保留
  const mouseProto = new MchoseMouseProtocol(a5Hid);
  await mouseProto.setPerformance({ pollingRateHz: 4000, lodMm: 0.7, rippleControl: true });
  const parsedPerf = parseNewV3Performance(perfMem);
  assert.equal(parsedPerf.pollingRateHz, 4000);
  assert.equal((perfMem[2] >> 4) & 0x0f, 5, '4000Hz must encode as wire=5 (skipping 1)');
  assert.equal(parsedPerf.lodMm, 0.7);
  assert.equal(parsedPerf.rippleControl, true);
  for (let i = 9; i < 19; i += 1) {
    assert.equal(perfMem[i], 0x08, `Trailing RMW byte b[${i}] must remain 0x08`);
  }

  // 下发 DPI 全量写 0x0103，验证 [profile, dir, dpiHasY, dpiSum, activeIdx] 写序差异
  await mouseProto.setDpiAll({
    profileIndex: 0,
    dpiHasY: false,
    dpiSum: 6,
    activeIndex: 3,
    values: [400, 800, 1600, 2400, 6400, 12800],
  });
  assert.ok(lastDpiWritePayload);
  assert.equal(lastDpiWritePayload[2], 0, '0x0103 byte[2] must be dpiHasY (0)');
  assert.equal(lastDpiWritePayload[3], 6, '0x0103 byte[3] must be dpiSum (6)');
  assert.equal(lastDpiWritePayload[4], 3, '0x0103 byte[4] must be activeIdx (3)');
  const dpi3 = lastDpiWritePayload[5 + 3 * 2] | (lastDpiWritePayload[5 + 3 * 2 + 1] << 8);
  assert.equal(dpi3, 2400);

  // 能力总线切换鼠标板载槽位 (0x0906)
  const providers = mchoseMouseModule.createCapabilityProviders({
    deviceSummary: a5Summary,
    hidDevice: a5Hid,
    companions: a5Summary.companions,
  });
  await providers['cap:profile.slot@1'].switchSlot(2);
  assert.equal(lastSwitchProfile, 2);

  // 下发伴随设备 MagDock 灯效（模式 + 亮度）
  const dockProto = new MchoseDockProtocol(dockHid);
  await dockProto.setLighting({ enabled: true, mode: 'streamer', brightnessPercent: 60, speed: 4 });
  const writePkt = dockSentFrames.find((f) => f[1] === MAGDOCK_CMD.SET_GLOBAL_INFO);
  assert.ok(writePkt, 'MagDock should receive 0xAA 0x27 lighting write packet');
  assert.equal(writePkt[0], 0xaa);
  assert.equal(writePkt[6], 1); // enabled
  assert.equal(writePkt[7], DOCK_LIGHT_MODE.goFlow);
  assert.equal(writePkt[10], 2); // ceil(60/20)-1 = 2

  // 验证 MagDock 伴随底座已接入 cap:rgb.live-frame@1（平均采样、去重、退出恢复原灯效）
  assert.ok(providers['cap:rgb.live-frame@1'], 'Live MagDock companion must expose cap:rgb.live-frame@1');
  const dockCap = providers['cap:rgb.live-frame@1'];
  assert.equal(dockCap.getMatrixMeta().category, 'dock');
  assert.equal(dockCap.getMatrixMeta().recommendedMaxFps, 15);
  const beforeSyncWrites = dockSentFrames.filter((f) => f[1] === MAGDOCK_CMD.SET_GLOBAL_INFO).length;
  await dockCap.writeLiveRgbFrame(new Uint8Array(12 * 3).fill(200));
  const afterFirstWrite = dockSentFrames.filter((f) => f[1] === MAGDOCK_CMD.SET_GLOBAL_INFO).length;
  assert.equal(afterFirstWrite, beforeSyncWrites + 1, 'MagDock should send static RGB packet on first frame');
  // 相同帧应被去重跳过
  await dockCap.writeLiveRgbFrame(new Uint8Array(12 * 3).fill(201));
  assert.equal(dockSentFrames.filter((f) => f[1] === MAGDOCK_CMD.SET_GLOBAL_INFO).length, afterFirstWrite);
  await dockCap.restoreHardwareLighting();
  assert.equal(dockSentFrames.filter((f) => f[1] === MAGDOCK_CMD.SET_GLOBAL_INFO).length, afterFirstWrite + 1);

  mouseProto.detach();
  dockProto.detach();
  await mchoseMouseModule.dispose({ hidDevice: a5Hid, companions: a5Summary.companions });

  // 2) 严格硬件真实性铁律测试：未返回电量 (batteryLevel=0) 或超时未响应时，batteryPercent 必须严格为 null！
  const sleepingMouseHid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x4d }] }],
    onSendReport({ data, emitInputReport }) {
      const req = parseNewV3Frame(data);
      if (req.cmdId === NEW_V3_CMD.GET_DEVICE_INFO) {
        const p = new Uint8Array(14);
        p[0] = 0x37;
        p[1] = 0x38;
        p[2] = 0x26;
        p[3] = 0x40;
        p[12] = 0; // 睡眠/未读到电量
        queueMicrotask(() =>
          emitInputReport(NEW_V3_REPORT_ID, buildNewV3Frame(NEW_V3_CMD.GET_DEVICE_INFO, p))
        );
      }
    },
  });

  const sleepingSummary = await mchoseMouseModule.probe(sleepingMouseHid, null);
  assert.equal(sleepingSummary.batteryPercent, null, 'Unread/zero batteryLevel MUST stay strictly null');

  // 仅 mockDevices 保留演示电量 84
  assert.equal(mchoseMouseModule.mockDevices[0].batteryPercent, 84);

  // 验证 parseNewV3DpiResponse 读序解析
  const parsedDpi = parseNewV3DpiResponse(dpiMem);
  assert.equal(parsedDpi.dpiSum, 6);
  assert.equal(parsedDpi.activeIndex, 2);
  assert.equal(parsedDpi.values[2], 1600);
});

// ============================================================================
// 4. 协议层与工作区安全门禁（零 Emoji / 零 .node / 零 alert / 零旧 demo 导入）
// ============================================================================

test('All MCHOSE live protocol and module files satisfy strict security and hygiene redlines', () => {
  const files = [
    'mchose-keyboard/protocol/MchoseTransport.js',
    'mchose-keyboard/protocol/MchoseKeyboardProtocol.js',
    'mchose-keyboard/index.js',
    'mchose-keyboard/MchoseKeyboardWorkspace.jsx',
    'mchose-mouse/protocol/MchoseMouseProtocol.js',
    'mchose-mouse/protocol/MchoseDockProtocol.js',
    'mchose-mouse/index.js',
    'mchose-mouse/MchoseMouseWorkspace.jsx',
  ];

  for (const rel of files) {
    const abs = path.join(MODULES_ROOT, rel);
    assert.equal(fs.existsSync(abs), true, `Missing expected file: ${rel}`);
    const content = fs.readFileSync(abs, 'utf8');
    assert.equal(EMOJI_RE.test(content), false, `${rel} must not contain emojis`);
    assert.equal(/\.node['"`]/.test(content), false, `${rel} must not reference .node addons`);
    assert.equal(/\b(?:alert|confirm|prompt)\s*\(/.test(content), false, `${rel} must not use alert/confirm/prompt`);
    assert.equal(/\beval\s*\(/.test(content), false, `${rel} must not use eval()`);
    assert.equal(/#(?:ffffff|000000)\b/i.test(content), false, `${rel} must not hardcode #ffffff or #000000`);
    assert.equal(content.includes('MchoseAudioAdapter'), false, `${rel} must not import MchoseAudioAdapter`);
    assert.equal(content.includes('astra-mchubdemo'), false, `${rel} must not reference old demo paths`);
  }
});

test('MS-NewV3 transport automatically retries transient wireless timeout and recovers on second attempt', async () => {
  let attempts = 0;
  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    collections: [
      { usagePage: 0xff01, outputReports: [{ reportId: NEW_V3_REPORT_ID }] },
    ],
    onSendReport({ emitInputReport }) {
      attempts += 1;
      if (attempts === 1) {
        // Simulate transient 2.4G RF sleep packet drop on first attempt
        return;
      }
      const resPayload = new Uint8Array(19);
      resPayload[0] = 0;
      resPayload[1] = 0x30;
      resPayload[2] = 0x62;
      resPayload[3] = 5;
      resPayload[5] = 0x31;
      const frame = buildNewV3Frame(NEW_V3_CMD.GET_PERFORMANCE, resPayload, { flags: 0x01 });
      setTimeout(() => emitInputReport(NEW_V3_REPORT_ID, frame), 10);
    },
  });

  const proto = new MchoseMouseProtocol(dev, { timeoutMs: 120 });
  const perf = await proto.getPerformance({ timeoutRetries: 1 });
  assert.equal(attempts, 2);
  assert.equal(perf.pollingRateHz, 8000);
  assert.equal(perf.sleepMinutes, 5);
  proto.detach();
});

test('GT 75 writeLiveRgbFrame splits main keys (0xDD @0) and 20 side LEDs (0xDF @297) and mirrors 5-LED spacebar', async () => {
  const sent = [];
  const hid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ reportId, data }) {
      assert.equal(reportId, 0x00);
      sent.push({
        cmd: data[1],
        len: data[4],
        offset: data[5] | (data[6] << 8),
        payload: data.slice(8, 8 + data[4]),
      });
    },
  });

  const kbProto = new MchoseKeyboardProtocol(hid, { protocolFamily: 'glw', keyCount: 81 });
  const mainBuf = new Uint8Array(99 * 3);
  const sideBuf = new Uint8Array(20 * 3);
  sideBuf[0] = 0x11;
  sideBuf[1] = 0x22;
  sideBuf[2] = 0x33;

  await kbProto.writeLiveRgbFrame(mainBuf, { sideRgb: sideBuf, sideOffset: 99 * 3, includeSideLights: true });
  const mainPkts = sent.filter((p) => p.cmd === GLW_CMD.LIVE_RGB_MAIN);
  const sidePkts = sent.filter((p) => p.cmd === GLW_CMD.LIVE_RGB_SIDE);
  assert.ok(mainPkts.length > 0 && mainPkts[0].offset === 0, 'Main keys must dispatch 0xDD starting at offset 0');
  assert.equal(sidePkts.length, 2, '60B side LED frame must split into 54B@297 and 6B@351');
  assert.equal(sidePkts[0].offset, 297);
  assert.equal(sidePkts[0].len, 54);
  assert.deepEqual([...sidePkts[0].payload.slice(0, 3)], [0x11, 0x22, 0x33]);
  assert.equal(sidePkts[1].offset, 351);
  assert.equal(sidePkts[1].len, 6);

  sent.length = 0;
  await kbProto.writeLiveRgbFrame(mainBuf, { sideRgb: sideBuf, sideOffset: 99 * 3, includeSideLights: false });
  assert.equal(sent.filter((p) => p.cmd === GLW_CMD.LIVE_RGB_SIDE).length, 0, 'includeSideLights:false must omit 0xDF');
  kbProto.detach();

  // Capability bridge mapping: verify side LED indices (99..108, 118..109) and 5-LED spacebar mirroring [11,10,93,3,1]
  const capSent = [];
  const capHid = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data }) {
      capSent.push({
        cmd: data[1],
        len: data[4],
        offset: data[5] | (data[6] << 8),
        payload: data.slice(8, 8 + data[4]),
      });
    },
  });
  const summary = {
    protocolFamily: 'glw',
    keyCount: 81,
    activeProfile: 0,
    profileCount: 4,
    modelName: 'GT 75',
  };
  const providers = mchoseKeyboardModule.createCapabilityProviders({
    deviceSummary: summary,
    hidDevice: capHid,
  });
  const input = new Uint8Array((81 + 20) * 3);
  // Find spacebar flat index (keyIndex 93) from layout
  const { getMchoseLayout } = await import('../../src/modules/mchose-keyboard/constants/mchoseLayouts.js');
  const flat = getMchoseLayout('gt75').flat().filter((k) => k && Number.isInteger(k.keyIndex ?? k.index));
  const spaceFlatIdx = flat.findIndex((k) => (k.keyIndex ?? k.index) === 93);
  assert.ok(spaceFlatIdx >= 0, 'GT 75 layout must include Spacebar keyIndex 93');
  input[spaceFlatIdx * 3] = 0xaa;
  input[spaceFlatIdx * 3 + 1] = 0xbb;
  input[spaceFlatIdx * 3 + 2] = 0xcc;
  // Left side LED 0 (index 99) -> green; Right side LED 0 (index 118 -> rel 19) -> blue
  input[flat.length * 3 + 0] = 0x00;
  input[flat.length * 3 + 1] = 0xee;
  input[flat.length * 3 + 2] = 0x00;
  input[(flat.length + 10) * 3 + 0] = 0x00;
  input[(flat.length + 10) * 3 + 1] = 0x00;
  input[(flat.length + 10) * 3 + 2] = 0xff;

  await providers['cap:rgb.live-frame@1'].writeLiveRgbFrame(input);
  const assembledMain = new Uint8Array(99 * 3);
  const assembledSide = new Uint8Array(20 * 3);
  for (const p of capSent) {
    if (p.cmd === GLW_CMD.LIVE_RGB_MAIN) assembledMain.set(p.payload, p.offset);
    if (p.cmd === GLW_CMD.LIVE_RGB_SIDE) assembledSide.set(p.payload, p.offset - 297);
  }
  for (const subIdx of [11, 10, 93, 3, 1]) {
    assert.deepEqual([...assembledMain.slice(subIdx * 3, subIdx * 3 + 3)], [0xaa, 0xbb, 0xcc], `Spacebar sub-LED ${subIdx} must mirror`);
  }
  assert.deepEqual([...assembledSide.slice(0, 3)], [0x00, 0xee, 0x00], 'Left side LED 99 must map to rel 0');
  assert.deepEqual([...assembledSide.slice(19 * 3, 19 * 3 + 3)], [0x00, 0x00, 0xff], 'Right side LED 118 must map to rel 19');

  // Independent 5-LED spacebar path: frame.subLedFrame writes distinct colors to [11, 10, 93, 3, 1]
  const distinctSpace = [
    [255, 0, 0],
    [255, 255, 0],
    [0, 255, 0],
    [0, 255, 255],
    [0, 0, 255],
  ];
  const indepInput = new Uint8Array((81 + 20) * 3);
  const subBuf = new Uint8Array(5 * 3);
  distinctSpace.forEach((rgb, idx) => {
    subBuf[idx * 3] = rgb[0];
    subBuf[idx * 3 + 1] = rgb[1];
    subBuf[idx * 3 + 2] = rgb[2];
  });
  indepInput.subLedFrame = subBuf;
  capSent.length = 0;
  await providers['cap:rgb.live-frame@1'].writeLiveRgbFrame(indepInput);
  const indepMain = new Uint8Array(99 * 3);
  for (const p of capSent) {
    if (p.cmd === GLW_CMD.LIVE_RGB_MAIN) indepMain.set(p.payload, p.offset);
  }
  const gt75SpaceIndices = [11, 10, 93, 3, 1];
  gt75SpaceIndices.forEach((ledIdx, pos) => {
    assert.deepEqual(
      [...indepMain.slice(ledIdx * 3, ledIdx * 3 + 3)],
      distinctSpace[pos],
      `Spacebar sub-LED ${ledIdx} (slot ${pos}) must receive independent color`
    );
  });

  await mchoseKeyboardModule.dispose({ hidDevice: capHid });
});

test('GLW 0xA0 calibration key resolution matches defaultKeyMatrix, modifiers, Fn, side RT key, and hidCode', async () => {
  const sampleKeys = [
    { id: 'KeyW', index: 0, hidCode: 26 },
    { id: 'ShiftLeft', index: 31, hidCode: 225 },
    { id: 'Fn', index: 84, hidCode: 255 },
  ];
  const fakeMatrix = new Uint8Array(128 * 3);
  // Slot 42 mapped to [0x10, 0x00, 0x04] (A)
  fakeMatrix[42 * 3] = 0x10;
  fakeMatrix[42 * 3 + 1] = 0x00;
  fakeMatrix[42 * 3 + 2] = 0x04;

  assert.equal(
    resolveGlwCalibrationKeyIndex(
      { type: 0x10, code1: 0x00, code2: 0x04 },
      { defaultKeyMatrixRaw: fakeMatrix, allKeys: [...sampleKeys, { id: 'KeyA', index: 42, hidCode: 4 }], extraKeys: GT75_EXTRA_KEYS, decodeGlwKeyFn: decodeGlwKey }
    ),
    42
  );

  // Normal key via hidCode when matrix missing
  assert.equal(
    resolveGlwCalibrationKeyIndex(
      { type: 0x10, code1: 0x00, code2: 26 },
      { allKeys: sampleKeys, extraKeys: GT75_EXTRA_KEYS, decodeGlwKeyFn: decodeGlwKey }
    ),
    0
  );

  // Modifier key bitmask (LShift: 0x10, 0x02, 0x00 -> hidCode 225 -> index 31)
  assert.equal(
    resolveGlwCalibrationKeyIndex(
      { type: 0x10, code1: 0x02, code2: 0x00 },
      { allKeys: sampleKeys, extraKeys: GT75_EXTRA_KEYS, decodeGlwKeyFn: decodeGlwKey }
    ),
    31
  );

  // Fn key (0xF0, 0xFF, 0x01 -> hidCode 255 -> index 84)
  assert.equal(
    resolveGlwCalibrationKeyIndex(
      { type: 0xf0, code1: 0xff, code2: 0x01 },
      { allKeys: sampleKeys, extraKeys: GT75_EXTRA_KEYS, decodeGlwKeyFn: decodeGlwKey }
    ),
    84
  );

  // GT 75 side RT key triplet [0xF0, 0xFA, 0x00] -> keyIndex 97
  assert.equal(
    resolveGlwCalibrationKeyIndex(
      { type: 0xf0, code1: 0xfa, code2: 0x00 },
      { allKeys: sampleKeys, extraKeys: GT75_EXTRA_KEYS, decodeGlwKeyFn: decodeGlwKey }
    ),
    97
  );

  // Verify readDefaultKeyMatrix issues GLW_CMD.GET_DEFAULT_KEY_MATRIX (0x07)
  const sentCmds = [];
  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      sentCmds.push(cmd);
      const res = buildGlwResponsePacket(cmd, off, new Uint8Array(len));
      setTimeout(() => emitInputReport(0x00, res), 2);
    },
  });
  const kbProto = new MchoseKeyboardProtocol(dev, { protocolFamily: 'glw', timeoutMs: 200 });
  const matrix = await kbProto.readDefaultKeyMatrix(0, 0, 128);
  assert.equal(matrix.length, 384);
  assert.ok(sentCmds.every((c) => c === GLW_CMD.GET_DEFAULT_KEY_MATRIX));
  kbProto.detach();

  // Static regression guards for SparkLink calibration parity & dual-bar live travel UI
  const calSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/ui/MchoseCalibrationModal.jsx'), 'utf8');
  assert.match(calSrc, /HostOverlayPortal/);
  assert.match(calSrc, /KeyTravelIndicator/);
  assert.match(calSrc, /data-testid="mchose-calibration-spotlight"/);

  const wsSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/MchoseKeyboardWorkspace.jsx'), 'utf8');
  assert.match(wsSrc, /resolveGlwCalibrationKeyIndex/);
  assert.match(wsSrc, /frame\.calStatus === 255/);

  const trigSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/ui/MchoseTriggerTab.jsx'), 'utf8');
  assert.match(trigSrc, /data-testid="mchose-live-travel-dualbar"/);

  const canvasSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/ui/MchoseKeyboardCanvas.jsx'), 'utf8');
  assert.match(canvasSrc, /data-travel-direction="top-down"/);
  assert.doesNotMatch(canvasSrc, /inset-x-0 bottom-0 bg-sky-500\/25/);
});

test('GT 75 3-slot onboard base preservation, 0xF1/0xF2 profile names, and 0x0A per-key light read', async () => {
  // 1. parseGlwBase preserves real 3-slot count & order
  const base3 = new Uint8Array(56);
  base3[0] = 2;
  base3[1] = 3;
  base3[2] = 0;
  base3[3] = 1;
  base3[4] = 2;
  base3[5] = 3;
  const parsed = parseGlwBase(base3);
  assert.equal(parsed.enabledProfileCount, 3);
  assert.equal(parsed.activeProfile, 2);
  assert.deepEqual(parsed.activeSlotIndices, [0, 1, 2]);

  // 2. buildGlwBaseSwitchPatch switching slots 0, 1, 2 must NOT inflate enabledProfileCount to 4
  for (const target of [0, 1, 2]) {
    const patched = buildGlwBaseSwitchPatch(base3, target);
    assert.equal(patched[0], target);
    assert.equal(patched[1], 3, `switching to slot ${target} must keep count=3`);
    assert.deepEqual([...patched.slice(2, 6)], [0, 1, 2, 3]);
  }

  // 3. Default naming matches MCHOSE native naming
  assert.equal(getDefaultMchoseProfileName(0), '默认板载');
  assert.equal(getDefaultMchoseProfileName(1), '默认板载2');
  assert.equal(getDefaultMchoseProfileName(2), '默认板载3');
  assert.equal(getDefaultMchoseProfileName(3), '默认板载4');

  // 4. UTF-8 Chinese profile names JSON round-trip with 0xFF padding & 56B alignment
  const names = ['默认板载', '默认板载2', '自定义3', ''];
  const { buffer, writeLength } = encodeGlwCustomJsonBytes(names, GLW_PROFILE_NAMES_LEN);
  assert.equal(buffer.length, GLW_PROFILE_NAMES_LEN);
  assert.equal(writeLength % 56, 0);
  assert.ok(buffer[writeLength - 1] === 0xff);
  assert.deepEqual(decodeGlwCustomJsonBytes(buffer, []), names);

  // 5. End-to-end 0xF1 GET_CUSTOM_DATA, 0xF2 SET_CUSTOM_DATA, 0x0A GET_CUSTOM_LIGHT
  const customMem = new Uint8Array(4 * GLW_CUSTOM_AREA_SIZE);
  customMem.fill(0xff);
  const lightMem = new Uint8Array(4 * 512);
  // Slot 1 LED #5 = #FF1234
  lightMem[512 * 1 + 5 * 3] = 0xff;
  lightMem[512 * 1 + 5 * 3 + 1] = 0x12;
  lightMem[512 * 1 + 5 * 3 + 2] = 0x34;

  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      if (cmd === GLW_CMD.GET_CUSTOM_DATA) {
        const slice = customMem.slice(off, off + len);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, slice)));
        return;
      }
      if (cmd === GLW_CMD.SET_CUSTOM_DATA) {
        const payload = data.subarray(8, 8 + len);
        customMem.set(payload, off);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, payload)));
        return;
      }
      if (cmd === GLW_CMD.GET_CUSTOM_LIGHT) {
        const slice = lightMem.slice(off, off + len);
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, slice)));
        return;
      }
      queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, new Uint8Array(len))));
    },
  });

  const proto = new MchoseKeyboardProtocol(dev, { protocolFamily: 'glw', timeoutMs: 250 });
  const initialNames = await proto.getProfileNames(0);
  assert.deepEqual(initialNames, ['', '', '', '']);

  await proto.setProfileNames(['默认板载', '办公', '游戏', '']);
  const readBack0 = await proto.getProfileNames(0);
  const readBack2 = await proto.getProfileNames(2);
  assert.deepEqual(readBack0, ['默认板载', '办公', '游戏', '']);
  assert.deepEqual(readBack2, ['默认板载', '办公', '游戏', '']);
  assert.equal(GLW_PROFILE_NAMES_OFFSET, 336);

  const slot1Colors = await proto.getPerKeyColors(16, 1);
  assert.deepEqual(slot1Colors, { 5: '#FF1234' });
  proto.detach();
});

test('MCHOSE keyboard workspace and profile manager contain zero invented onboard profile names', () => {
  const wsSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/MchoseKeyboardWorkspace.jsx'), 'utf8');
  const pmSrc = fs.readFileSync(path.join(MODULES_ROOT, 'mchose-keyboard/ui/MchoseProfileManagerTab.jsx'), 'utf8');
  for (const fakeName of ['FPS 竞技模式', '日常办公模式', 'MOBA 连招模式', '极速狂暴预设']) {
    assert.ok(!wsSrc.includes(fakeName), `Workspace must not hardcode fake profile name: ${fakeName}`);
    assert.ok(!pmSrc.includes(fakeName), `Profile manager must not hardcode fake profile name: ${fakeName}`);
  }
  assert.ok(!pmSrc.includes('onRenameProfile(targetIdx, prof.name)'), 'Importing profile must not silently rename onboard slot');
});

test('GLW Fn per-profile codes, Win Fn / Mac layer keycodes, and macOS labels decode accurately', () => {
  // Profile #3 Win Fn (0x09) and Mac Fn (0x0B) must NEVER show FN9 / FN11
  const winFnP3 = decodeGlwKey(0xf0, 0xff, 0x09);
  assert.equal(winFnP3.kind, 'fn');
  assert.equal(winFnP3.layerMod, 1);
  assert.equal(winFnP3.profileIndex, 2);
  assert.equal(formatGlwKeybindLabel(winFnP3), 'Win Fn');

  const macFnP3 = decodeGlwKey(0xf0, 0xff, 0x0b);
  assert.equal(macFnP3.kind, 'fn');
  assert.equal(macFnP3.layerMod, 3);
  assert.equal(formatGlwKeybindLabel(macFnP3), 'Mac Fn');

  // Unified light-scope & Win Fn / Mac system / media codes
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x81, 0x00)), '灯效+');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x82, 0x00)), '亮度+');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x83, 0x00)), '亮度-');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x84, 0x00)), '速度+');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x85, 0x00)), '速度-');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x86, 0x00)), '颜色+');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x46, 0x00)), '文件');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x45, 0x00)), '桌面');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0x30, 0xcf, 0x00)), 'Siri');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xff, 0xff, 0x00)), '亮循环');

  // Mac layer swaps Alt <-> Opt and Win <-> Cmd
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0x10, 0x04, 0x00), '', { isMacLayer: true }), 'Opt');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0x10, 0x08, 0x00), '', { isMacLayer: true }), 'Cmd');
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0x10, 0x04, 0x00), '', { isMacLayer: false }), 'LAlt');
});

test('GLW advanced keys (SOCD, RS, LT, DKS, MT, TGL) sync to hardware tables, key matrix, and trigger priority', async () => {
  const defaultMatrix = new Uint8Array(4 * 512);
  const userMatrix = new Uint8Array(4 * 512);
  const dksMem = new Uint8Array(768);
  const mtMem = new Uint8Array(192);
  const tglMem = new Uint8Array(96);
  const trigMem = new Uint8Array(1024);

  // Set default triplets for A(30), D(32), E(8), Q(20), Shift(44)
  defaultMatrix.set([0x10, 0x00, 0x04], 30 * 3); // A
  defaultMatrix.set([0x10, 0x00, 0x07], 32 * 3); // D
  defaultMatrix.set([0x10, 0x00, 0x08], 8 * 3);  // E
  defaultMatrix.set([0x10, 0x00, 0x14], 20 * 3); // Q
  defaultMatrix.set([0x10, 0x02, 0x00], 44 * 3); // LShift
  userMatrix.set(defaultMatrix);

  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      const payload = data.subarray(8, 8 + len);
      const respond = (buf) => queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, buf)));

      if (cmd === GLW_CMD.GET_DEFAULT_KEY_MATRIX) return respond(defaultMatrix.slice(off, off + len));
      if (cmd === GLW_CMD.GET_USER_KEY_MATRIX) return respond(userMatrix.slice(off, off + len));
      if (cmd === GLW_CMD.SET_USER_KEY_MATRIX) { userMatrix.set(payload, off); return respond(payload); }
      if (cmd === GLW_CMD.GET_DKS) return respond(dksMem.slice(off, off + len));
      if (cmd === GLW_CMD.SET_DKS) { dksMem.set(payload, off); return respond(payload); }
      if (cmd === GLW_CMD.GET_MT) return respond(mtMem.slice(off, off + len));
      if (cmd === GLW_CMD.SET_MT) { mtMem.set(payload, off); return respond(payload); }
      if (cmd === GLW_CMD.GET_TGL) return respond(tglMem.slice(off, off + len));
      if (cmd === GLW_CMD.SET_TGL) { tglMem.set(payload, off); return respond(payload); }
      if (cmd === GLW_CMD.GET_KEY_TRIGGER) return respond(trigMem.slice(off, off + len));
      if (cmd === GLW_CMD.SET_KEY_TRIGGER) { trigMem.set(payload, off); return respond(payload); }
      return respond(new Uint8Array(len));
    },
  });

  const proto = new MchoseKeyboardProtocol(dev, { protocolFamily: 'glw', timeoutMs: 250 });
  const keyMetaByIndex = {
    30: { index: 30, label: 'A', hidCode: 4, id: 'KeyA' },
    32: { index: 32, label: 'D', hidCode: 7, id: 'KeyD' },
    8: { index: 8, label: 'E', hidCode: 8, id: 'KeyE' },
    20: { index: 20, label: 'Q', hidCode: 20, id: 'KeyQ' },
    44: { index: 44, label: 'Shift', hidCode: 225, id: 'ShiftLeft' },
  };
  const nextBindings = [
    { type: 'SOCD', layer: 0, keyIndex: 30, pairKeyIndex: 32, socdMode: 'key1' },
    { type: 'MT', layer: 0, keyIndex: 8, clickKeyId: 'KeyE', holdKeyId: 'KeyQ', holdTimeMs: 220 },
    { type: 'TGL', layer: 0, keyIndex: 44, targetKeyId: 'ShiftLeft' },
    {
      type: 'DKS',
      layer: 0,
      keyIndex: 20,
      dksPoints: [1.0, 2.8, 2.8, 1.0],
      actions: [{ keyId: 'KeyQ', nodes: [true, true, true, false] }],
    },
  ];

  await proto.syncAdvancedBindingsToHardware({
    nextBindings,
    previousBindings: [],
    profileIndex: 0,
    defaultMatricesByLayer: { 0: defaultMatrix.subarray(0, 384) },
    keyMetaByIndex,
    keyPerfMap: {},
  });

  // Verify hardware bytes directly (M HUB compatibility contract)
  assert.equal(userMatrix[30 * 3], 0x94); // SOCD type
  assert.equal(userMatrix[30 * 3 + 2], 32); // partner key D
  assert.equal(userMatrix[32 * 3], 0x94);
  assert.equal(userMatrix[32 * 3 + 2], 30); // partner key A
  assert.equal((trigMem[30 * 8 + 1] >> 4) & 0x0f, 1); // key1 priority
  assert.equal((trigMem[32 * 8 + 1] >> 4) & 0x0f, 2); // partner priority = 2
  assert.equal(userMatrix[8 * 3], 0x92); // MT type
  assert.equal(userMatrix[8 * 3 + 2], 22); // 220ms / 10
  assert.equal(userMatrix[44 * 3], 0x91); // TGL type
  assert.equal(userMatrix[20 * 3], 0x90); // DKS type

  // Round-trip read back
  const readBack = await proto.readAdvancedBindings({ profileIndex: 0, keyMetaByIndex });
  assert.equal(readBack.length, 4);
  const socdBack = readBack.find((b) => b.type === 'SOCD');
  assert.ok(socdBack);
  assert.equal(socdBack.socdMode, 'key1');
  const mtBack = readBack.find((b) => b.type === 'MT');
  assert.equal(mtBack.holdTimeMs, 220);
  const dksBack = readBack.find((b) => b.type === 'DKS');
  assert.equal(dksBack.actions[0].keyId, 'KeyQ');
  assert.deepEqual(dksBack.actions[0].nodes, [true, true, true, false]);

  // Delete SOCD & verify cleanup restores defaults and clears priority
  const afterDelete = nextBindings.filter((b) => b.type !== 'SOCD');
  await proto.syncAdvancedBindingsToHardware({
    nextBindings: afterDelete,
    previousBindings: nextBindings,
    profileIndex: 0,
    defaultMatricesByLayer: { 0: defaultMatrix.subarray(0, 384) },
    keyMetaByIndex,
    keyPerfMap: {},
  });
  assert.equal(userMatrix[30 * 3], 0x10);
  assert.equal(userMatrix[30 * 3 + 2], 0x04);
  assert.equal((trigMem[30 * 8 + 1] >> 4) & 0x0f, 0);
  assert.equal((trigMem[32 * 8 + 1] >> 4) & 0x0f, 0);
  proto.detach();
});

test('GLW funcConfig sleepTime (e[35]) and sleepMode (e[36]) round-trip without touching polling bytes', () => {
  const orig = new Uint8Array(64);
  orig[4] = 0x51; // tick=5, wired polling=8000Hz (wire=1)
  orig[35] = 0;
  orig[36] = 1; // neverSleep = true
  orig[38] = 0x04; // 2.4G polling wire

  const parsedInitial = parseGlwFuncConfig(orig, 0);
  assert.equal(parsedInitial.sleepTimeWire, 0);
  assert.equal(parsedInitial.sleepMode, 1);
  assert.equal(parsedInitial.neverSleep, true);
  assert.equal(parsedInitial.sleepMinutes, 0);

  // 设置休眠 5 分钟：e[35] 应为 10，并自动退出永不休眠 (e[36]=0)，绝不修改 e[4]/e[38]
  const patched5 = applyGlwFuncConfigPatch(orig, { sleepMinutes: 5 }, 0);
  assert.equal(patched5[35], 10);
  assert.equal(patched5[36], 0);
  assert.equal(patched5[4], 0x51);
  assert.equal(patched5[38], 0x04);
  const parsed5 = parseGlwFuncConfig(patched5, 0);
  assert.equal(parsed5.sleepMinutes, 5);
  assert.equal(parsed5.neverSleep, false);

  // 开启永不休眠：e[36]=1，保留 e[35]，绝不修改 e[4]/e[38]
  const patchedNever = applyGlwFuncConfigPatch(patched5, { neverSleep: true }, 0);
  assert.equal(patchedNever[35], 10);
  assert.equal(patchedNever[36], 1);
  assert.equal(patchedNever[4], 0x51);
  assert.equal(patchedNever[38], 0x04);
  const parsedNever = parseGlwFuncConfig(patchedNever, 0);
  assert.equal(parsedNever.neverSleep, true);
  assert.equal(parsedNever.sleepMinutes, 5);

  // 边界钳制：30 分钟 -> e[35]=60
  const patchedMax = applyGlwFuncConfigPatch(orig, { sleepMinutes: 99 }, 0);
  assert.equal(patchedMax[35], 60);
  assert.equal(patchedMax[36], 0);
  assert.equal(parseGlwFuncConfig(patchedMax, 0).sleepMinutes, 30);
});

test('GLW macro binary codec (0x0C / 0x0D) round-trip covers keyboard, modifier, mouse, delay, modes, and dedupe', async () => {
  const slots = Array.from({ length: 16 }, (_, idx) => ({
    index: idx,
    id: `M${idx}`,
    mode: 1,
    actions: [],
  }));
  // 槽位 0：组合键（LCtrl 224 + KeyC 6）+ 鼠标左键/右键 + 短延时/长延时
  slots[0] = {
    index: 0,
    id: 'M0',
    mode: 1,
    actions: [
      { type: 'down', inputType: 'keyboard', keyCode: 224, code: 'ControlLeft', key: 'LCtrl' },
      { type: 'delay', ms: 20 },
      { type: 'down', inputType: 'keyboard', keyCode: 6, code: 'KeyC', key: 'C' },
      { type: 'delay', ms: 2 }, // <5ms 应被过滤为紧邻无延时
      { type: 'up', inputType: 'keyboard', keyCode: 6, code: 'KeyC', key: 'C' },
      { type: 'delay', ms: 35 },
      { type: 'up', inputType: 'keyboard', keyCode: 224, code: 'ControlLeft', key: 'LCtrl' },
      { type: 'delay', ms: 50 },
      { type: 'down', inputType: 'mouse', mouseButton: 1, key: '左键' },
      { type: 'delay', ms: 80 },
      { type: 'up', inputType: 'mouse', mouseButton: 1, key: '左键' },
    ],
  };
  // 槽位 1：与槽位 0 动作相同（验证去重指向同一偏移）但执行模式为按住循环(0)
  slots[1] = {
    index: 1,
    id: 'M1',
    mode: 0,
    actions: slots[0].actions.map((a) => ({ ...a })),
  };
  // 槽位 2：切换循环(255) + 鼠标前进(16)
  slots[2] = {
    index: 2,
    id: 'M2',
    mode: 255,
    actions: [
      { type: 'down', inputType: 'mouse', mouseButton: 16, key: '前进' },
      { type: 'delay', ms: 120 },
      { type: 'up', inputType: 'mouse', mouseButton: 16, key: '前进' },
    ],
  };

  const buf = encodeGlwMacrosBuffer(slots, 4096);
  // 校验头魔数 0x81 0x7e 与 cloudInfo 魔数 'M'(0x4d) 'C'(0x43)
  assert.equal(buf[32], 0x81);
  assert.equal(buf[33], 0x7e);
  assert.equal(buf[34 + 0], 1);
  assert.equal(buf[34 + 1], 0);
  assert.equal(buf[34 + 2], 255);
  assert.equal(buf[32 + 16 + 2], 0x4d);
  assert.equal(buf[32 + 16 + 3], 0x43);

  // 空槽 3..15 均指向字节 64；槽 0 与槽 1 去重指向同一偏移
  const off0 = buf[0] | (buf[1] << 8);
  const off1 = buf[2] | (buf[3] << 8);
  const off3 = buf[6] | (buf[7] << 8);
  assert.equal(off0, off1);
  assert.equal(off3, 64);

  const decoded = decodeGlwMacrosBuffer(buf);
  assert.equal(decoded.length, 16);
  assert.equal(decoded[0].mode, 1);
  assert.equal(decoded[1].mode, 0);
  assert.equal(decoded[2].mode, 255);
  assert.equal(decoded[3].actions.length, 0);
  assert.equal(decoded[0].actions.some((a) => a.keyCode === 224 && a.type === 'down'), true);
  assert.equal(decoded[0].actions.some((a) => a.keyCode === 6 && a.type === 'down'), true);
  assert.equal(decoded[0].actions.some((a) => a.inputType === 'mouse' && a.mouseButton === 1 && a.type === 'down'), true);
  assert.equal(decoded[2].actions.some((a) => a.inputType === 'mouse' && a.mouseButton === 16 && a.key === '前进'), true);

  // 协议层 0x0C / 0x0D 读写验证
  const macroMem = new Uint8Array(4096);
  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      const payload = data.subarray(8, 8 + len);
      const respond = (resp) => queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, resp)));
      if (cmd === GLW_CMD.SET_MACRO_BYTES) {
        macroMem.set(payload, off);
        return respond(payload);
      }
      if (cmd === GLW_CMD.GET_MACRO_BYTES) {
        return respond(macroMem.slice(off, off + len));
      }
      return respond(new Uint8Array(len));
    },
  });

  const proto = new MchoseKeyboardProtocol(dev, { protocolFamily: 'glw', timeoutMs: 250 });
  proto._base = { activeProfile: 0, supportMultiProfile: true };
  await proto.writeHardwareMacros(slots, 0);
  const readBack = await proto.readHardwareMacros(0);
  assert.equal(readBack[0].mode, 1);
  assert.equal(readBack[1].mode, 0);
  assert.equal(readBack[2].mode, 255);
  assert.equal(readBack[0].actions.length, decoded[0].actions.length);
  assert.equal(readBack[2].actions.length, decoded[2].actions.length);
  assert.equal(readBack[5].actions.length, 0);
  proto.detach();
});

test('MchoseKeyboardWorkspace contains no bare undefined deviceSummary references', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const wsPath = path.resolve(
    testDir,
    '../../src/modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'
  );
  const src = fs.readFileSync(wsPath, 'utf8');
  assert.equal(
    /(?<![.\w$])deviceSummary\?\./.test(src),
    false,
    'MchoseKeyboardWorkspace.jsx must not reference bare deviceSummary?. (use resolvedDeviceSummary / externalDeviceSummary)'
  );
  assert.equal(
    /(?<![.\w$])deviceSummary\./.test(src),
    false,
    'MchoseKeyboardWorkspace.jsx must not reference bare deviceSummary. (use resolvedDeviceSummary / externalDeviceSummary)'
  );
});

test('GT 75 caps b[1]=4 back to 3 slots, accepts 0x0E write ACK without checksum, and switches reliably', async () => {
  assert.equal(GLW_MAX_UI_PROFILES, 3);

  // 1. parseGlwBase clamps hardware b[1]=4 down to 3 and flags needsShrinkToThree
  const base4 = new Uint8Array(56);
  base4[0] = 2;
  base4[1] = 4;
  base4[2] = 0;
  base4[3] = 1;
  base4[4] = 2;
  base4[5] = 3;
  const parsed4 = parseGlwBase(base4);
  assert.equal(parsed4.enabledProfileCount, 3);
  assert.equal(parsed4.rawEnabledProfileCount, 4);
  assert.equal(parsed4.needsShrinkToThree, true);
  assert.deepEqual(parsed4.activeSlotIndices, [0, 1, 2]);
  assert.equal(parsed4.activeProfile, 2);

  // 2. buildGlwBaseSwitchPatch shrinks b[1]=4 down to 3 for slots 0, 1, 2 and never emits 4
  for (const target of [0, 1, 2]) {
    const patched = buildGlwBaseSwitchPatch(base4, target);
    assert.equal(patched[0], target);
    assert.equal(patched[1], 3);
    assert.deepEqual([...patched.slice(2, 6)], [0, 1, 2, 3]);
  }
  const clampedFrom3 = buildGlwBaseSwitchPatch(base4, 3);
  assert.equal(clampedFrom3[1], 3);
  assert.ok(clampedFrom3[0] >= 0 && clampedFrom3[0] <= 2);

  // 3. MchoseGlwTransport accepts 0x0E write ACK with mismatched checksum (byte[3]=0)
  // while still rejecting corrupted checksum on read command 0x04
  let corruptReadOnce = true;
  const dev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      if (cmd === GLW_CMD.SET_BASE) {
        const ack = new Uint8Array(64);
        ack[0] = GLW_RES_FLAG;
        ack[1] = GLW_CMD.SET_BASE;
        ack[3] = 0x00; // intentionally mismatched checksum like real firmware ACK
        ack[4] = len;
        ack[5] = off & 0xff;
        ack[6] = (off >> 8) & 0xff;
        queueMicrotask(() => emitInputReport(0x00, ack));
        return;
      }
      if (cmd === GLW_CMD.GET_BASE && corruptReadOnce) {
        corruptReadOnce = false;
        const badRead = buildGlwResponsePacket(cmd, off, new Uint8Array(len));
        badRead[3] = (badRead[3] ^ 0xff) & 0xff;
        queueMicrotask(() => emitInputReport(0x00, badRead));
        return;
      }
      queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, new Uint8Array(len))));
    },
  });

  const transport = new MchoseGlwTransport(dev, { timeoutMs: 120, retries: 0 });
  await transport.open();
  await assert.rejects(() => transport.readBlock(GLW_CMD.GET_BASE, 0, 56), /timeout/i);
  const acked = await transport.writeBlock(GLW_CMD.SET_BASE, 0, new Uint8Array(56));
  assert.equal(acked, true);
  transport.detach();

  // 4. End-to-end switchProfileSlot reads fresh GET_BASE -> shrinks b[1]=4->3 -> writes SET_BASE -> confirms slot 0
  const hwBase = new Uint8Array(base4);
  const ops = [];
  const switchDev = createMockLiveHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    onSendReport({ data, emitInputReport }) {
      const cmd = data[1];
      const len = data[4];
      const off = data[5] | (data[6] << 8);
      if (cmd === GLW_CMD.GET_INFO) {
        ops.push('GET_INFO');
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, new Uint8Array(27))));
        return;
      }
      if (cmd === GLW_CMD.GET_BASE) {
        ops.push('GET_BASE');
        queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, hwBase.slice(off, off + len))));
        return;
      }
      if (cmd === GLW_CMD.SET_BASE) {
        ops.push('SET_BASE');
        const payload = data.subarray(8, 8 + len);
        hwBase.set(payload, off);
        // Reply with non-checksummed write ACK to match firmware quirk
        const ack = new Uint8Array(64);
        ack[0] = GLW_RES_FLAG;
        ack[1] = GLW_CMD.SET_BASE;
        ack[3] = 0x00;
        ack[4] = len;
        ack[5] = off & 0xff;
        ack[6] = (off >> 8) & 0xff;
        queueMicrotask(() => emitInputReport(0x00, ack));
        return;
      }
      queueMicrotask(() => emitInputReport(0x00, buildGlwResponsePacket(cmd, off, new Uint8Array(len))));
    },
  });

  const proto = new MchoseKeyboardProtocol(switchDev, { protocolFamily: 'glw', timeoutMs: 250 });
  const hs = await proto.probeHandshake({ timeoutMs: 250 });
  assert.equal(hs.enabledProfileCount, 3);
  assert.equal(hwBase[1], 3, 'probeHandshake must auto-shrink EEPROM b[1]=4 down to 3');

  ops.length = 0;
  const confirmed = await proto.switchProfileSlot(0, { settleMs: 10 });
  assert.equal(confirmed, 0);
  assert.equal(hwBase[0], 0);
  assert.equal(hwBase[1], 3);
  assert.deepEqual(ops, ['GET_BASE', 'SET_BASE', 'GET_BASE']);
  proto.detach();
});
