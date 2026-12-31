/**
 * 迈从 (MCHOSE) 键盘设备扩展模块 (SDK v1)
 *
 * 支持：
 * - KB-GLW 磁轴键盘家族（GT 75 0x3837:0x302D、Ace 68/75、God 60、Jet 75、Mix 87 等，通道 UP=0x0001, U=0x0000）
 * - KB-QHW 新三模机械键盘家族（G98 V3 / K87 V3 / G87 V3，通道 UP=0xFF80, U=0x0001）
 *
 * 隔离红线：
 * - 严禁误命中迈从鼠标（0x3837:0x1014 / UP=0xFF01）、MagDock 底座（0x3837:0x1012 / UP=0xFF00）与 K20 GT 音箱（0x3837:0x60C6 / UP=0x000C）。
 * - 使用 buildStableDeviceKey 规避 "0123456789" 硬编码占位 SN 碰撞。
 * - 纯有线设备 GT 75 严格标记 hasBattery: false。
 */

import React from 'react';
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';
import {
  MchoseKeyboardProtocol,
  getOrCreateKeyboardProtocol,
  disposeKeyboardProtocol,
  isLiveWebHidDevice,
  getDefaultMchoseProfileName,
} from './protocol/MchoseKeyboardProtocol.js';
import {
  getMchoseLayout,
  getMchoseLayoutMeta,
  getMchoseModelMeta,
  resolveMchoseModelKey,
} from './constants/mchoseLayouts.js';

export const MCHOSE_VID = 0x3837;
const MCHOSE_LEGACY_KB_VIDS = new Set([0x41e4, 0x19f5]);

// KB-GLW 磁轴/机械键盘已知 PID（VID=0x3837）
export const MCHOSE_KB_GLW_PIDS = new Set([
  0x302d, // GT 75 (真机)
  0x3020, // God 60
  0x301d, // Ace 75 16K
  0x303c, // Ace 75 8K
  0x3007, // Ace 68 GT
  0x3026, // Ace 68 Turbo 16K
  0x3028, // Ace 68 Turbo 8K
  0x3024, // Ace 68 V2 III
  0x300a, // Ace 68 Air 2
  0x3003, // Ace 68 III
  0x3040, // Ace 60 Pro ISO FR
  0x3002, // Ace 60 Pro Nordic
  0x3008, // Jet 75 III
  0x300d, // Mix 87 III
  0x2021, // G75 V2
  0x2015, // G87 V2
  0x200e, // K87S
  0x2020, // K99 V3
  0x3033, // GLW 2.4G 共享接收器
]);

// KB-QHW 键盘已知 PID（VID=0x3837）
export const MCHOSE_KB_QHW_PIDS = new Set([
  0x2025, // G98 V3
  0x2023, // K87 V3
  0x2029, // G87 V3
  0x1015, // QHW 2.4G 接收器
]);

// 明确排除的非键盘迈从 PID（鼠标/底座/音箱）
const MCHOSE_NON_KEYBOARD_PIDS = new Set([
  0x1012, // MagDock 磁吸灯效底座
  0x60c6, // K20 GT 音箱
  0x1014, // MS-NewV3 8K 鼠标接收器 (A5 V3 Ultra+)
  0x1018, // MS-NewV3 1K 鼠标接收器
  0x101c, // K5 V2 鼠标接收器
  0x1016, // WCH V7 鼠标接收器
  0x101d, // WCH V7 Pro / G3 鼠标接收器
  0x4026, // A5 V3 Ultra+ 有线鼠标
  0x4034, // A5 V3 Ultra+ (3955)
  0x4042, // A5 V3 Ultra / G3 V2 Pro
  0x4035, // A5 V3 Pro
]);

const KB_GLW_MODEL_META = Object.freeze({
  0x302d: {
    displayName: 'MCHOSE GT 75',
    layoutLabel: '75% 82键',
    keyCount: 82,
    maxPollingRate: 16000,
    hasBattery: false,
    connectionMode: 'wired',
  },
  0x3020: {
    displayName: 'MCHOSE God 60',
    layoutLabel: '60% 61键',
    keyCount: 61,
    maxPollingRate: 8000,
    hasBattery: false,
    connectionMode: 'wired',
  },
  0x301d: {
    displayName: 'MCHOSE Ace 75 16K',
    layoutLabel: '75% 82键',
    keyCount: 82,
    maxPollingRate: 8000,
    hasBattery: false,
    connectionMode: 'wired',
  },
  0x2025: {
    displayName: 'MCHOSE G98 V3',
    layoutLabel: '98% 98键',
    keyCount: 98,
    maxPollingRate: 1000,
    hasBattery: true,
    connectionMode: 'wired',
  },
  0x2023: {
    displayName: 'MCHOSE K87 V3',
    layoutLabel: '80% 87键',
    keyCount: 87,
    maxPollingRate: 1000,
    hasBattery: true,
    connectionMode: 'wired',
  },
  0x2029: {
    displayName: 'MCHOSE G87 V3',
    layoutLabel: '80% 87键',
    keyCount: 87,
    maxPollingRate: 1000,
    hasBattery: true,
    connectionMode: 'wired',
  },
});

export const manifest = Object.freeze({
  id: 'mchose-keyboard',
  type: 'device',
  name: 'MCHOSE 迈从键盘驱动',
  vendor: 'mchose',
  category: 'keyboard',
  version: '1.0.1',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  hidFilters: Object.freeze([
    { vendorId: MCHOSE_VID, productId: 0x302d, usagePage: 0x0001, usage: 0x0000 },
    { vendorId: MCHOSE_VID, usagePage: 0x0001, usage: 0x0000 },
    { vendorId: MCHOSE_VID, usagePage: 0xff80, usage: 0x0001 },
    { vendorId: 0x41e4, usagePage: 0x0001, usage: 0x0000 },
  ]),
  companionFilters: Object.freeze([]),
  provides: Object.freeze(['cap:rgb.live-frame@1', 'cap:profile.slot@1']),
  permissions: Object.freeze(['webhid', 'storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

function isExcludedMchosePid(vendorId, productId) {
  if (vendorId !== MCHOSE_VID) return false;
  if (MCHOSE_NON_KEYBOARD_PIDS.has(productId)) return true;
  // 0x4000..0x47FF 为迈从鼠标有线 PID 段，0x6000..0x60FF 为音频/音箱段
  if (productId >= 0x4000 && productId <= 0x47ff) return true;
  if (productId >= 0x6000 && productId <= 0x60ff) return true;
  return false;
}

function hasGlwChannel(collections) {
  return collections.some((col) => {
    if (!col || col.usagePage !== 0x0001 || col.usage !== 0x0000) return false;
    if (Array.isArray(col.outputReports) && col.outputReports.length > 0) {
      return col.outputReports.some((r) => r && r.reportId === 0x00);
    }
    return true;
  });
}

function hasQhwChannel(collections) {
  return collections.some((col) => col && col.usagePage === 0xff80 && col.usage === 0x0001);
}

/**
 * 纯同步静态匹配（严禁 async / open / sendReport）
 * @param {HIDDevice} rawDev
 * @returns {{ matched: boolean, role?: 'primary', confidence?: number, protocolFamily?: 'glw' | 'qhw' }}
 */
export function match(rawDev) {
  if (!rawDev || typeof rawDev.vendorId !== 'number' || typeof rawDev.productId !== 'number') {
    return { matched: false };
  }

  const { vendorId, productId, collections } = rawDev;

  // 1. 仅接受迈从键盘 VID
  if (vendorId !== MCHOSE_VID && !MCHOSE_LEGACY_KB_VIDS.has(vendorId)) {
    return { matched: false };
  }

  // 2. 强制拦截非键盘 PID（鼠标、MagDock 底座、K20 GT 音箱）
  if (isExcludedMchosePid(vendorId, productId)) {
    return { matched: false };
  }

  // 3. 必须存在精确控制集合（绝不凭 VID 吞并同品牌其他品类或标准输入接口）
  if (!Array.isArray(collections) || collections.length === 0) {
    return { matched: false };
  }

  // 4. KB-GLW 磁轴键盘通道：UP=0x0001, U=0x0000（Chromium WebHID 合法非 0xFFxx 通道）
  if (hasGlwChannel(collections)) {
    const knownGlw = vendorId === MCHOSE_VID && MCHOSE_KB_GLW_PIDS.has(productId);
    return {
      matched: true,
      role: 'primary',
      confidence: knownGlw ? 0.99 : 0.93,
      protocolFamily: 'glw',
    };
  }

  // 5. KB-QHW 新三模机械键盘通道：VID=0x3837, UP=0xFF80, U=0x0001
  if (vendorId === MCHOSE_VID && hasQhwChannel(collections)) {
    const knownQhw = MCHOSE_KB_QHW_PIDS.has(productId);
    return {
      matched: true,
      role: 'primary',
      confidence: knownQhw ? 0.98 : 0.91,
      protocolFamily: 'qhw',
    };
  }

  return { matched: false };
}

/**
 * 只读轻量握手摘要（使用 buildStableDeviceKey 彻底规避 "0123456789" 占位 SN 碰撞）
 * - 真机 WebHID 句柄：走 MchoseKeyboardProtocol 执行只读 0x03/0x04（或 QHW 0x0900）握手，内置 1200ms 熔断
 * - 非真机或握手超时：安全回退静态摘要，绝不崩溃
 * @param {HIDDevice} rawDev
 * @param {object} _host
 */
export async function probe(rawDev, _host) {
  const matched = match(rawDev);
  if (!matched.matched) return null;

  const vendorId = rawDev.vendorId;
  const productId = rawDev.productId;
  const rawName = (rawDev.productName || '').trim();
  const modelKey = resolveMchoseModelKey({
    vendorId,
    productId,
    productName: rawName,
  });
  const modelMeta = getMchoseModelMeta(modelKey);
  const layoutMeta = getMchoseLayoutMeta(modelKey);
  const knownMeta = KB_GLW_MODEL_META[productId] || modelMeta || null;
  const displayName =
    knownMeta?.displayName ||
    (rawName ? (rawName.toUpperCase().startsWith('MCHOSE') ? rawName : `MCHOSE ${rawName}`) : modelMeta.displayName);

  // 显式过滤硬编码占位 SN（如 "0123456789"）
  const serialNumber = isPlaceholderSerialNumber(rawDev.serialNumber) ? null : rawDev.serialNumber || null;
  const hasBattery = Boolean(knownMeta?.hasBattery ?? modelMeta.hasBattery);
  const resolvedKeyCount = layoutMeta.primaryKeyCount || knownMeta?.keyCount || 81;
  const liveHandle = isLiveWebHidDevice(rawDev);

  let firmwareVersion = null;
  let activeProfile = 0;
  let enabledProfileCount = 3;
  let profileOrder = [0, 1, 2, 3];
  let profileNames = ['', '', '', ''];
  let protocolVerified = false;
  let batteryPercent = null;
  let charging = false;
  let connectionMode = knownMeta?.connectionMode || modelMeta.connectionMode || 'wired';

  if (liveHandle) {
    const protocol = getOrCreateKeyboardProtocol(rawDev, {
      protocolFamily: matched.protocolFamily,
      timeoutMs: 1500,
      keyCount: resolvedKeyCount,
    });
    try {
      const handshake = await protocol.probeHandshake({ timeoutMs: 1500 });
      if (handshake?.verified) {
        protocolVerified = true;
        firmwareVersion = handshake.firmwareVersion || null;
        if (typeof handshake.activeProfile === 'number') {
          activeProfile = handshake.activeProfile;
        }
        if (typeof handshake.enabledProfileCount === 'number') {
          enabledProfileCount = Math.max(1, Math.min(3, handshake.enabledProfileCount));
        }
        if (Array.isArray(handshake.profileOrder) && handshake.profileOrder.length === 4) {
          profileOrder = [...handshake.profileOrder];
        }
        if (matched.protocolFamily === 'glw' && typeof protocol.getProfileNames === 'function') {
          try {
            profileNames = await protocol.getProfileNames(0);
          } catch {
            // 非阻塞回退：读取失败时保留空名，UI 回退默认板载标签
          }
        }
        if (hasBattery && typeof handshake.batteryPercent === 'number' && handshake.batteryPercent > 0) {
          batteryPercent = handshake.batteryPercent;
        }
        if (hasBattery && typeof handshake.isCharging === 'boolean') {
          charging = handshake.isCharging;
        }
        if (handshake.connectionMode) {
          connectionMode = handshake.connectionMode;
        }
      }
    } catch {
      // 超时熔断或 M HUB 占用时安全回退静态摘要
      protocolVerified = false;
    }
  }

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: matched.protocolFamily,
      vendorId,
      productId,
      productName: rawName || displayName,
    }),
    extensionId: manifest.id,
    modelKey,
    vendorName: 'MCHOSE',
    displayName,
    category: 'keyboard',
    protocolFamily: matched.protocolFamily,
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode,
    hasBattery,
    batteryPercent: hasBattery ? batteryPercent : null,
    charging: hasBattery ? charging : false,
    maxPollingRate: knownMeta?.maxPollingRate || modelMeta.maxPollingRate || 8000,
    layoutLabel: layoutMeta.layoutLabel || knownMeta?.layoutLabel || '75% 81键',
    keyCount: resolvedKeyCount,
    sideLightCount: layoutMeta.sideLedSegments.length,
    firmwareVersion,
    activeProfile,
    enabledProfileCount,
    profileOrder,
    profileNames,
    protocolVerified,
    hidDevice: liveHandle ? rawDev : null,
    capabilities: [...manifest.provides],
  };
}

/**
 * 能力总线提供者工厂：暴露标准 cap:rgb.live-frame@1 与 cap:profile.slot@1
 * @param {object} session
 * @param {object} _host
 */
export function createCapabilityProviders(session = {}, _host) {
  const slotCount = Math.max(1, Math.min(3, Number(session?.deviceSummary?.enabledProfileCount) || 3));
  const rawOrder = session?.deviceSummary?.profileOrder;
  const profileOrder =
    Array.isArray(rawOrder) && rawOrder.length === 4 ? rawOrder : [0, 1, 2, 3];
  const rawNames = Array.isArray(session?.deviceSummary?.profileNames)
    ? session.deviceSummary.profileNames
    : [];
  const slots = profileOrder.slice(0, slotCount).map((hwIdx, displayIdx) => {
    const stored = typeof rawNames[hwIdx] === 'string' ? rawNames[hwIdx].trim() : '';
    return {
      index: hwIdx,
      displayIndex: displayIdx,
      name: stored || getDefaultMchoseProfileName(displayIdx),
    };
  });

  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    session?.deviceSummary?.hidDevice ||
    session?.deviceSummary?.rawDevice ||
    null;
  const isLive = isLiveWebHidDevice(hidDevice) && !session?.deviceSummary?.isMock;

  const resolveSessionModelKey = () =>
    resolveMchoseModelKey({
      productId: session?.deviceSummary?.productId ?? session?.productId ?? hidDevice?.productId,
      vendorId: session?.deviceSummary?.vendorId ?? session?.vendorId ?? hidDevice?.vendorId,
      modelKey: session?.deviceSummary?.modelKey ?? session?.modelKey,
      displayName: session?.deviceSummary?.displayName ?? session?.displayName,
      productName: session?.deviceSummary?.productName ?? session?.productName ?? hidDevice?.productName,
      keyCount: session?.deviceSummary?.keyCount ?? session?.keyCount,
    });

  const getSessionLayoutMeta = () => getMchoseLayoutMeta(resolveSessionModelKey());

  const getProtocol = () => {
    if (!isLive) return null;
    const layoutMeta = getSessionLayoutMeta();
    return getOrCreateKeyboardProtocol(hidDevice, {
      protocolFamily: session?.deviceSummary?.protocolFamily || layoutMeta.protocolFamily || 'glw',
      keyCount: session?.deviceSummary?.keyCount || layoutMeta.primaryKeyCount || 81,
    });
  };

  let activeSlot = Number.isInteger(session.initialSlot)
    ? session.initialSlot
    : Number.isInteger(session?.deviceSummary?.activeProfile)
      ? session.deviceSummary.activeProfile
      : 0;
  let lastLiveFrame = null;
  let restoredCount = 0;

  return {
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => {
        const layoutMeta = getSessionLayoutMeta();
        return {
          rows: layoutMeta.rows,
          cols: layoutMeta.cols,
          keyCount: layoutMeta.primaryKeyCount,
          sideLightCount: layoutMeta.sideLedSegments.length,
          spaceLedIndices: layoutMeta.spaceLedIndices || [],
          spaceLedCount: (layoutMeta.spaceLedIndices || []).length,
          layoutKey: layoutMeta.modelKey,
          sideLedSegments: layoutMeta.sideLedSegments,
          vendor: 'mchose',
        };
      },
      writeLiveRgbFrame: async (rgbUint8Array) => {
        if (!(rgbUint8Array instanceof Uint8Array)) {
          throw new TypeError('writeLiveRgbFrame expects Uint8Array');
        }
        const subLedFrame =
          rgbUint8Array.subLedFrame instanceof Uint8Array ? rgbUint8Array.subLedFrame : null;
        lastLiveFrame = new Uint8Array(rgbUint8Array);
        const protocol = getProtocol();
        if (protocol) {
          // 动态按当前机型真实 keyIndex 映射主键区 (0xDD)、空格多灯镜像、环绕灯带 (0xDF) 与副灯带 (0xDC)
          const layoutMeta = getSessionLayoutMeta();
          let mainPayload = lastLiveFrame;
          let frameOptions = { includeSideLights: false };
          try {
            const rows = layoutMeta.layout || getMchoseLayout(layoutMeta.modelKey);
            if (Array.isArray(rows) && rows.length > 0) {
              const flatKeys = rows.flat().filter((k) => k && Number.isInteger(k.keyIndex ?? k.index));
              const totalInputKeys = Math.floor(lastLiveFrame.length / 3);
              const ambientSegs = layoutMeta.sideLedSegments || [];
              const hasSideData = ambientSegs.length > 0 && totalInputKeys >= flatKeys.length + ambientSegs.length;

              if (flatKeys.length > 0 && totalInputKeys >= flatKeys.length) {
                const mainLimit = Math.max(1, Number(layoutMeta.mainLightLimit) || 99);
                const mainBuf = new Uint8Array(mainLimit * 3);
                const spaceSet = layoutMeta.spaceLedIndices || [];
                for (let i = 0; i < flatKeys.length; i += 1) {
                  const key = flatKeys[i];
                  const keyIdx = key.keyIndex ?? key.index;
                  const srcIdx = i * 3;
                  const r = lastLiveFrame[srcIdx];
                  const g = lastLiveFrame[srcIdx + 1];
                  const b = lastLiveFrame[srcIdx + 2];
                  if (keyIdx >= 0 && keyIdx < mainLimit) {
                    const dstIdx = keyIdx * 3;
                    mainBuf[dstIdx] = r;
                    mainBuf[dstIdx + 1] = g;
                    mainBuf[dstIdx + 2] = b;
                  }
                  if (key.id === 'Space' && spaceSet.length > 0) {
                    const hasPerLedSpace =
                      subLedFrame && subLedFrame.length >= spaceSet.length * 3;
                    for (let sp = 0; sp < spaceSet.length; sp += 1) {
                      const subIdx = spaceSet[sp];
                      if (subIdx >= 0 && subIdx < mainLimit) {
                        const subDst = subIdx * 3;
                        if (hasPerLedSpace) {
                          mainBuf[subDst] = subLedFrame[sp * 3];
                          mainBuf[subDst + 1] = subLedFrame[sp * 3 + 1];
                          mainBuf[subDst + 2] = subLedFrame[sp * 3 + 2];
                        } else {
                          mainBuf[subDst] = r;
                          mainBuf[subDst + 1] = g;
                          mainBuf[subDst + 2] = b;
                        }
                      }
                    }
                  }
                }
                mainPayload = mainBuf;

                if (hasSideData) {
                  const ledColorByIndex = new Map();
                  for (let s = 0; s < ambientSegs.length; s += 1) {
                    const srcIdx = (flatKeys.length + s) * 3;
                    ledColorByIndex.set(ambientSegs[s].ledIndex, [
                      lastLiveFrame[srcIdx],
                      lastLiveFrame[srcIdx + 1],
                      lastLiveFrame[srcIdx + 2],
                    ]);
                  }

                  const buildRangePayloads = (ranges) =>
                    (ranges || []).map((rng) => {
                      const len = Math.max(0, rng.end - rng.start);
                      const data = new Uint8Array(len * 3);
                      for (let offset = 0; offset < len; offset += 1) {
                        const rgb = ledColorByIndex.get(rng.start + offset);
                        if (rgb) {
                          data[offset * 3] = rgb[0];
                          data[offset * 3 + 1] = rgb[1];
                          data[offset * 3 + 2] = rgb[2];
                        }
                      }
                      return { offsetBytes: rng.start * 3, data };
                    }).filter((item) => item.data.length > 0);

                  const sideRanges = buildRangePayloads(layoutMeta.sideLightRanges);
                  const side2Ranges = buildRangePayloads(layoutMeta.side2LightRanges);

                  if (side2Ranges.length > 0 || sideRanges.length > 1) {
                    frameOptions = {
                      sideRanges,
                      side2Ranges,
                      includeSideLights: true,
                    };
                  } else if (sideRanges.length === 1) {
                    frameOptions = {
                      sideRgb: sideRanges[0].data,
                      sideOffset: sideRanges[0].offsetBytes,
                      includeSideLights: true,
                    };
                  }
                }
              }
            }
          } catch {
            mainPayload = lastLiveFrame;
            frameOptions = { includeSideLights: false };
          }
          await protocol.writeLiveRgbFrame(mainPayload, frameOptions);
        }
        if (typeof session.onWriteLiveRgbFrame === 'function') {
          await session.onWriteLiveRgbFrame(lastLiveFrame);
        }
      },
      restoreHardwareLighting: async () => {
        restoredCount += 1;
        const protocol = getProtocol();
        if (protocol) {
          await protocol.restoreHardwareLighting();
        }
        if (typeof session.onRestoreHardwareLighting === 'function') {
          await session.onRestoreHardwareLighting();
        }
        return { restored: true, restoredCount };
      },
    },
    'cap:profile.slot@1': {
      getSlots: async () => slots.map((s) => ({ ...s })),
      getActiveSlot: async () => activeSlot,
      switchSlot: async (slotIndex) => {
        const clamped = Math.max(0, Math.min(3, Number(slotIndex) || 0));
        const hasHw = slots.some((s) => s.index === clamped);
        const nextIndex = hasHw
          ? clamped
          : (slots[Math.min(slots.length - 1, clamped)]?.index ?? slots[0]?.index ?? 0);
        const protocol = getProtocol();
        let confirmed = nextIndex;
        if (protocol) {
          const hwConfirmed = await protocol.switchProfileSlot(nextIndex);
          if (typeof hwConfirmed === 'number') confirmed = hwConfirmed;
        }
        activeSlot = confirmed;
        if (typeof session.onSwitchSlot === 'function') {
          await session.onSwitchSlot(confirmed);
        }
        return activeSlot;
      },
    },
  };
}

// 使用 React.lazy + Suspense 封装 JSX 工作区，确保纯 Node 单元测试可无损导入本入口，同时 Vite 自动打包工作区
const LazyMchoseKeyboardWorkspace = React.lazy(() => import('./MchoseKeyboardWorkspace.jsx'));

export function WorkspaceComponent(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyMchoseKeyboardWorkspace, props)
  );
}

export async function dispose(session) {
  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    session?.deviceSummary?.hidDevice ||
    session?.deviceSummary?.rawDevice ||
    null;
  if (hidDevice) {
    disposeKeyboardProtocol(hidDevice);
  }
}

/**
 * 脱敏模拟设备列表（MCHOSE GT 75：75% 82键磁轴键盘，纯有线 hasBattery: false）
 */
export const mockDevices = Object.freeze([
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: 'glw',
      vendorId: MCHOSE_VID,
      productId: 0x302d,
      productName: 'GT 75',
    }),
    extensionId: manifest.id,
    vendorName: 'MCHOSE',
    displayName: 'MCHOSE GT 75',
    category: 'keyboard',
    protocolFamily: 'glw',
    vendorId: MCHOSE_VID,
    productId: 0x302d,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 8000,
    layoutLabel: '75% 82键',
    keyCount: 82,
    enabledProfileCount: 3,
    profileOrder: Object.freeze([0, 1, 2, 3]),
    profileNames: Object.freeze(['默认板载', '默认板载2', '默认板载3', '']),
    cardVisual: Object.freeze({
      type: 'svg',
      variant: 'mchose-gt75',
    }),
    capabilities: Object.freeze(['cap:rgb.live-frame@1', 'cap:profile.slot@1']),
    isMock: true,
  }),
]);

if (typeof globalThis === 'object' && globalThis !== null) {
  globalThis.__OPENFLUX_VENDOR_PROBE_ADAPTERS__ = {
    ...(globalThis.__OPENFLUX_VENDOR_PROBE_ADAPTERS__ || {}),
    mchose: { MchoseKeyboardProtocol },
  };
}

const mchoseKeyboardModule = {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  preloadWorkspace: () => {
    void import('./MchoseKeyboardWorkspace.jsx').catch(() => {});
  },
  dispose,
  mockDevices,
};

export default mchoseKeyboardModule;
