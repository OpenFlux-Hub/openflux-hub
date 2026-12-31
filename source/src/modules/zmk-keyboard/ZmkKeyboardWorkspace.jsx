import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Battery,
  Bluetooth,
  Info,
  Keyboard,
  Layers,
  Lock,
  Puzzle,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Unlock,
  Usb,
} from 'lucide-react';
import {
  Badge,
  BatteryPill,
  DriverWorkspaceShell,
  SparkKeyPickerDeck,
} from '../../ui-kit/index.js';
import { createZmkFrameParser, encodeZmkFrame } from './protocol/ZmkFraming.js';
import {
  decodeStudioResponse,
  encodeStudioKeymapRequest,
  encodeStudioResponseForTest,
} from './protocol/ZmkProtobuf.js';
import {
  FULL_104_TO_ZMK_USAGE,
  ZMK_KEYCODE_GROUPS,
  createMockZmkWorkspaceData,
  formatZmkBinding,
  formatZmkHidUsage,
  getZmkHidUsageHex,
  inferBehaviorParamSlots,
  inferZmkPhysicalLayout,
  parseZmkHidUsageHex,
} from './protocol/ZmkKeycodes.js';
import { isLiveWebSerialPort } from './protocol/ZmkTransport.js';
import {
  isLiveWebBluetoothDevice,
  requestZmkBleDevice,
} from './protocol/ZmkBleTransport.js';
import {
  disposeZmkBleProtocol,
  disposeZmkProtocol,
  getOrCreateZmkBleProtocol,
  getOrCreateZmkProtocol,
} from './protocol/ZmkProtocol.js';

function cloneKeymap(km) {
  if (!km || !Array.isArray(km.layers)) {
    return { layers: [], availableLayers: 0, maxLayerNameLength: 0 };
  }
  return {
    availableLayers: Number(km.availableLayers) || 0,
    maxLayerNameLength: Number(km.maxLayerNameLength) || 0,
    layers: km.layers.map((layer) => ({
      id: Number(layer.id) || 0,
      name: String(layer.name || ''),
      bindings: (layer.bindings || []).map((b) => ({
        behaviorId: Number(b.behaviorId) || 0,
        param1: Number(b.param1) >>> 0,
        param2: Number(b.param2) >>> 0,
      })),
    })),
  };
}

function computeLayoutGeometry(physicalLayout, keyCount) {
  const keys = Array.isArray(physicalLayout?.keys) ? physicalLayout.keys : [];
  if (keys.length >= keyCount && keyCount > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < keyCount; i += 1) {
      const k = keys[i];
      const x = Number(k.x) || 0;
      const y = Number(k.y) || 0;
      const w = Math.max(50, Number(k.width) || 100);
      const h = Math.max(50, Number(k.height) || 100);
      const rad = ((Number(k.r) || 0) / 100) * (Math.PI / 180);
      const rx = Number(k.rx) || x;
      const ry = Number(k.ry) || y;
      const corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ];
      for (const [cx, cy] of corners) {
        const dx = cx - rx;
        const dy = cy - ry;
        const tx = rad === 0 ? cx : rx + dx * Math.cos(rad) - dy * Math.sin(rad);
        const ty = rad === 0 ? cy : ry + dx * Math.sin(rad) + dy * Math.cos(rad);
        if (tx < minX) minX = tx;
        if (ty < minY) minY = ty;
        if (tx > maxX) maxX = tx;
        if (ty > maxY) maxY = ty;
      }
    }

    const pad = 16;
    return {
      mode: 'physical',
      minX: minX - pad,
      minY: minY - pad,
      totalWidth: Math.max(100, maxX - minX + pad * 2),
      totalHeight: Math.max(100, maxY - minY + pad * 2),
      items: keys.slice(0, keyCount),
    };
  }

  return {
    mode: 'grid',
    items: [],
  };
}

function ParamKeycodePicker({ title, value, onChange }) {
  const [groupId, setGroupId] = useState('letters');
  const [hexInput, setHexInput] = useState(() => getZmkHidUsageHex(value));

  useEffect(() => {
    setHexInput(getZmkHidUsageHex(value));
  }, [value]);

  const activeGroup = useMemo(
    () => ZMK_KEYCODE_GROUPS.find((g) => g.id === groupId) || ZMK_KEYCODE_GROUPS[0],
    [groupId]
  );

  const handleApplyHex = () => {
    const parsed = parseZmkHidUsageHex(hexInput);
    if (parsed !== null) {
      onChange(parsed);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
          {title} · 当前：
          <span className="ml-1 font-mono text-[var(--text-primary)]">
            {formatZmkHidUsage(value)} ({getZmkHidUsageHex(value)})
          </span>
        </span>
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={handleApplyHex}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleApplyHex();
            }}
            placeholder="0x00070004"
            aria-label={`${title} 十六进制编码`}
            className="w-28 px-2 py-1 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[11px] font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
          />
          <button
            type="button"
            onClick={handleApplyHex}
            className="px-2 py-1 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            应用
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {ZMK_KEYCODE_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => setGroupId(group.id)}
            className={`px-2 py-1 rounded-[var(--radius-control,8px)] text-[11px] font-medium border cursor-pointer ${
              group.id === groupId
                ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {group.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto custom-scrollbar pr-0.5">
        {activeGroup.keys.map((item) => {
          const selected = (Number(value) >>> 0) === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onChange(item.value)}
              className={`min-w-[38px] px-2 py-1 rounded-[var(--radius-control,8px)] text-[11px] font-mono border cursor-pointer ${
                selected
                  ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)] font-bold'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-color)]'
              }`}
              title={`${item.label} (${getZmkHidUsageHex(item.value)})`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ParamLayerPicker({ title, value, layers, onChange }) {
  const list = Array.isArray(layers) ? layers : [];
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
        {title} · 当前目标：
        <span className="ml-1 font-mono text-[var(--text-primary)]">
          Layer {Number(value) || 0}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list.map((layer) => {
          const selected = Number(value) === Number(layer.id);
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => onChange(Number(layer.id) || 0)}
              className={`px-2.5 py-1 rounded-[var(--radius-control,8px)] text-[11px] font-semibold border cursor-pointer ${
                selected
                  ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-color)]'
              }`}
            >
              {layer.id} · {layer.name || `L${layer.id}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ZmkResponsiveKeyboardCanvas({
  geometry,
  activeLayer,
  behaviorsMap,
  layers,
  selectedKeyPos,
  onSelectKey,
}) {
  const wrapRef = useRef(null);
  const [unitPx, setUnitPx] = useState(44);

  const totalUnitsW = Math.max(1, (geometry.totalWidth || 100) / 100);
  const totalUnitsH = Math.max(1, (geometry.totalHeight || 100) / 100);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const recalc = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availW = Math.max(240, rect.width - 18);
      const availH = Math.max(110, rect.height - 18);
      const fit = Math.min(availW / totalUnitsW, availH / totalUnitsH);
      setUnitPx(Math.max(24, Math.min(54, Math.floor(fit))));
    };
    recalc();
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(recalc);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [totalUnitsW, totalUnitsH]);

  if (!activeLayer || !Array.isArray(activeLayer.bindings) || activeLayer.bindings.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-[var(--radius-control,10px)]">
        请先连接 ZMK Studio 串口或蓝牙设备读取键位，或使用模拟预览体验编排。
      </div>
    );
  }

  const gap = unitPx >= 40 ? 4 : 3;
  const boardW = Math.round(totalUnitsW * unitPx);
  const boardH = Math.round(totalUnitsH * unitPx);

  return (
    <div
      ref={wrapRef}
      data-testid="zmk-physical-keyboard-canvas"
      className="w-full h-full flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden af-lg-inset rounded-[var(--radius-control,10px)]"
    >
      <div
        className="relative shrink-0 select-none"
        style={{ width: `${boardW}px`, height: `${boardH}px` }}
      >
        {activeLayer.bindings.map((binding, pos) => {
          const k = geometry.items[pos];
          if (!k) return null;
          const fmt = formatZmkBinding(binding, behaviorsMap, layers);
          const isSelected = pos === selectedKeyPos;
          const isSpecial = Boolean(fmt.secondary);
          const kx = ((Number(k.x) || 0) - geometry.minX) / 100;
          const ky = ((Number(k.y) || 0) - geometry.minY) / 100;
          const kw = Math.max(0.5, (Number(k.width) || 100) / 100);
          const kh = Math.max(0.5, (Number(k.height) || 100) / 100);
          const deg = (Number(k.r) || 0) / 100;
          const leftPx = Math.round(kx * unitPx);
          const topPx = Math.round(ky * unitPx);
          const widthPx = Math.max(18, Math.round(kw * unitPx - gap));
          const heightPx = Math.max(18, Math.round(kh * unitPx - gap));
          const originX = ((Number(k.rx) || Number(k.x) || 0) - (Number(k.x) || 0)) / 100;
          const originY = ((Number(k.ry) || Number(k.y) || 0) - (Number(k.y) || 0)) / 100;
          const mainLen = String(fmt.primary || '').length;
          const fontSize =
            mainLen > 5
              ? Math.max(8, Math.min(10, Math.round(unitPx * 0.19)))
              : mainLen > 3
                ? Math.max(9, Math.min(11, Math.round(unitPx * 0.21)))
                : Math.max(10.5, Math.min(13.5, Math.round(unitPx * 0.26)));

          return (
            <button
              key={pos}
              type="button"
              onClick={() => onSelectKey(pos)}
              title={`#${pos} · ${fmt.title}`}
              className={`absolute rounded-[var(--radius-keycap,8px)] border flex flex-col items-center justify-center p-0.5 leading-none overflow-hidden cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-100 ${
                isSelected
                  ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] z-10'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:border-[var(--accent-color)]'
              }`}
              style={{
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: `${widthPx}px`,
                height: `${heightPx}px`,
                boxShadow: isSelected ? '0 0 0 1.5px var(--accent-color)' : '0 1px 0 var(--border-hairline)',
                transform: deg ? `rotate(${deg}deg)` : undefined,
                transformOrigin: deg ? `${Math.round(originX * unitPx)}px ${Math.round(originY * unitPx)}px` : undefined,
              }}
            >
              {isSpecial && unitPx >= 34 && (
                <span
                  className="font-mono font-semibold leading-none mb-0.5 truncate max-w-full"
                  style={{
                    fontSize: '8px',
                    color: isSelected ? 'var(--accent-color)' : 'var(--accent-color)',
                  }}
                >
                  {fmt.secondary}
                </span>
              )}
              <span
                className="font-mono font-semibold tracking-tight truncate max-w-full px-0.5"
                style={{ fontSize: `${fontSize}px` }}
              >
                {fmt.primary}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ZmkKeyboardWorkspace({
  deviceSummary,
  session,
  onBack,
  onBackHome,
  featureSlots = null,
  host = null,
}) {
  const summary = deviceSummary || session?.deviceSummary || {};
  const initialPort = session?.serialPort || summary?.serialPort || null;
  const initialBleDevice = session?.bleDevice || summary?.bleDevice || null;
  const isMock = Boolean(summary.isMock);

  const [mockPreset, setMockPreset] = useState('ansi65');
  const mockInitialRef = useRef(null);
  if (isMock && !mockInitialRef.current) {
    mockInitialRef.current = createMockZmkWorkspaceData('ansi65');
  }

  const [serialPort, setSerialPort] = useState(initialPort);
  const [bleDevice, setBleDevice] = useState(initialBleDevice);
  const [batteryPercent, setBatteryPercent] = useState(() =>
    summary.hasBattery && Number.isInteger(summary.batteryPercent)
      ? summary.batteryPercent
      : null
  );
  const [activeTab, setActiveTab] = useState('keymap');
  const [handshake, setHandshake] = useState(() => ({
    verified: Boolean(summary.verified),
    deviceName: summary.deviceName || summary.displayName || 'ZMK Studio Keyboard',
    serialPresent: Boolean(summary.serialPresent),
    lockState: summary.lockState === 'unlocked' ? 'unlocked' : 'locked',
    unlocked: summary.lockState === 'unlocked' || Boolean(summary.unlocked),
    rpcLatencyMs: Number(summary.rpcLatencyMs) || 0,
  }));

  const [keymap, setKeymap] = useState(() =>
    isMock ? cloneKeymap(mockInitialRef.current.keymap) : { layers: [], availableLayers: 0, maxLayerNameLength: 0 }
  );
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    isMock ? cloneKeymap(mockInitialRef.current.keymap) : null
  );
  const [physicalLayouts, setPhysicalLayouts] = useState(() =>
    isMock ? mockInitialRef.current.physicalLayouts : null
  );
  const [behaviors, setBehaviors] = useState(() =>
    isMock ? mockInitialRef.current.behaviors : []
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeLayerIndex, setActiveLayerIndex] = useState(0);
  const [selectedKeyPos, setSelectedKeyPos] = useState(null);

  const [draftBehaviorId, setDraftBehaviorId] = useState(1);
  const [draftParam1, setDraftParam1] = useState(0x00070004);
  const [draftParam2, setDraftParam2] = useState(0);
  const [pickerCategory, setPickerCategory] = useState('basic');
  const [activeParamTarget, setActiveParamTarget] = useState(1); // 1 | 2 for 2-param behaviors
  const [draftHexInput, setDraftHexInput] = useState('0x00070004');

  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [events, setEvents] = useState([]);

  const unsubRef = useRef(null);
  const isBleLive = isLiveWebBluetoothDevice(bleDevice) && !isMock;
  const isSerialLive = isLiveWebSerialPort(serialPort) && !isMock;
  const isLive = isSerialLive || isBleLive;
  const activeChannelLabel = isBleLive ? 'BLE GATT 无线直连' : 'WebSerial · 115200';

  const resolveActiveProtocol = useCallback((override = {}) => {
    const targetBle = override.bleDevice !== undefined ? override.bleDevice : bleDevice;
    const targetPort = override.serialPort !== undefined ? override.serialPort : serialPort;
    if (isLiveWebBluetoothDevice(targetBle)) {
      return getOrCreateZmkBleProtocol(targetBle);
    }
    if (isLiveWebSerialPort(targetPort)) {
      return getOrCreateZmkProtocol(targetPort);
    }
    return null;
  }, [bleDevice, serialPort]);

  const behaviorsMap = useMemo(
    () => new Map(behaviors.map((b) => [Number(b.id), b])),
    [behaviors]
  );

  const activeLayer = useMemo(() => {
    if (!keymap.layers.length) return null;
    return keymap.layers[Math.min(activeLayerIndex, keymap.layers.length - 1)];
  }, [keymap.layers, activeLayerIndex]);

  const activeBinding = useMemo(() => {
    if (!activeLayer || !Array.isArray(activeLayer.bindings)) return null;
    if (selectedKeyPos === null || selectedKeyPos === undefined) return null;
    return activeLayer.bindings[selectedKeyPos] || null;
  }, [activeLayer, selectedKeyPos]);

  const selectedBehavior = useMemo(
    () => behaviorsMap.get(Number(draftBehaviorId)) || behaviors[0] || null,
    [behaviorsMap, behaviors, draftBehaviorId]
  );

  const paramSlots = useMemo(
    () => inferBehaviorParamSlots(selectedBehavior),
    [selectedBehavior]
  );

  const activePhysicalLayout = useMemo(() => {
    if (physicalLayouts && Array.isArray(physicalLayouts.layouts) && physicalLayouts.layouts.length > 0) {
      const idx = Math.min(
        Math.max(0, Number(physicalLayouts.activeLayoutIndex) || 0),
        physicalLayouts.layouts.length - 1
      );
      const chosen = physicalLayouts.layouts[idx];
      if (chosen?.keys?.length) {
        return { ...chosen, source: isMock ? 'preset' : 'zmk-firmware' };
      }
    }
    const bindings = activeLayer?.bindings || [];
    if (bindings.length > 0) {
      return inferZmkPhysicalLayout(bindings, bindings.length);
    }
    return null;
  }, [physicalLayouts, activeLayer?.bindings, isMock]);

  const geometry = useMemo(() => {
    const count = activeLayer?.bindings?.length || 0;
    return computeLayoutGeometry(activePhysicalLayout, count);
  }, [activePhysicalLayout, activeLayer?.bindings?.length]);

  useEffect(() => {
    const activeVal = activeParamTarget === 2 && paramSlots.param2.kind === 'hid_usage' ? draftParam2 : draftParam1;
    setDraftHexInput(getZmkHidUsageHex(activeVal));
  }, [draftParam1, draftParam2, activeParamTarget, paramSlots.param2.kind]);

  useEffect(() => {
    if (!activeBinding) return;
    setDraftBehaviorId(Number(activeBinding.behaviorId) || (behaviors[0]?.id ?? 1));
    setDraftParam1(Number(activeBinding.param1) >>> 0);
    setDraftParam2(Number(activeBinding.param2) >>> 0);
  }, [activeBinding, activeLayerIndex, selectedKeyPos, behaviors]);

  const pushEvent = useCallback((tag, text) => {
    setEvents((prev) =>
      [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ts: new Date().toISOString().slice(11, 19),
          tag,
          text,
        },
        ...prev,
      ].slice(0, 40)
    );
  }, []);

  const loadSnapshotFromPort = useCallback(async (override = {}) => {
    const proto =
      override && typeof override.loadStudioSnapshot === 'function'
        ? override
        : isLiveWebSerialPort(override)
          ? getOrCreateZmkProtocol(override)
          : resolveActiveProtocol(override);
    if (!proto || isMock) {
      if (isMock && mockInitialRef.current) {
        setKeymap(cloneKeymap(savedSnapshot || mockInitialRef.current.keymap));
        setPhysicalLayouts(mockInitialRef.current.physicalLayouts);
        setBehaviors(mockInitialRef.current.behaviors);
        setStatusMessage('模拟预览模式：已载入当前示例配列数据');
        pushEvent('DEMO', '载入模拟 Keymap 与 Behavior 元数据');
      }
      return;
    }

    setIsBusy(true);
    try {
      const snap = await proto.loadStudioSnapshot();
      const realBattery = await proto.readBatteryLevel().catch(() => null);
      if (realBattery !== null) {
        setBatteryPercent(realBattery);
      }
      setKeymap(snap.keymap);
      setSavedSnapshot(cloneKeymap(snap.keymap));
      setPhysicalLayouts(snap.physicalLayouts);
      setBehaviors(snap.behaviors);
      setHasUnsavedChanges(Boolean(snap.hasUnsavedChanges));
      setActiveLayerIndex(0);
      setSelectedKeyPos(0);
      pushEvent(
        'SYNC',
        `读取键位完成：${snap.keymap.layers.length} 层，${snap.behaviors.length} 项 Behavior`
      );
      setStatusMessage(
        `已读取键位（${snap.keymap.layers.length} 个图层，${snap.behaviors.length} 项 Behavior）`
      );
    } catch (err) {
      const msg = err?.message || String(err);
      setStatusMessage(`读取键位失败：${msg}`);
      pushEvent('ERR', msg);
    } finally {
      setIsBusy(false);
    }
  }, [resolveActiveProtocol, isMock, savedSnapshot, pushEvent]);

  useEffect(() => {
    if (!isLive) return undefined;
    const proto = resolveActiveProtocol();
    if (!proto) return undefined;
    const unsub = proto.onNotification((evt) => {
      if (evt.event === 'lock_state_changed') {
        setHandshake((prev) => ({
          ...prev,
          lockState: evt.lockState,
          unlocked: Boolean(evt.unlocked),
        }));
        pushEvent(
          'NOTIFY',
          `收到固件锁定状态通知：${evt.unlocked ? '已解锁' : '已锁定'}`
        );
      } else if (evt.event === 'unsaved_changes_status_changed') {
        setHasUnsavedChanges(Boolean(evt.hasUnsavedChanges));
        pushEvent(
          'NOTIFY',
          `未保存更改状态变更：${evt.hasUnsavedChanges ? '存在未保存修改' : '已与固件一致'}`
        );
      }
    });
    unsubRef.current = unsub;
    loadSnapshotFromPort(proto);
    return () => {
      unsub?.();
      unsubRef.current = null;
    };
  }, [isLive, resolveActiveProtocol, pushEvent, loadSnapshotFromPort]);

  const handleRefreshHandshake = useCallback(async (override = {}) => {
    const proto =
      override && typeof override.probeHandshake === 'function'
        ? override
        : isLiveWebSerialPort(override)
          ? getOrCreateZmkProtocol(override)
          : resolveActiveProtocol(override);
    if (!proto || isMock) {
      setStatusMessage('当前为模拟预览模式，已展示 ZMK Studio 握手状态');
      pushEvent('DEMO', '执行模拟 RPC 握手：get_device_info + get_lock_state');
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const next = await proto.probeHandshake();
      const realBattery = await proto.readBatteryLevel().catch(() => null);
      if (realBattery !== null) setBatteryPercent(realBattery);
      setHandshake({
        verified: Boolean(next.verified),
        deviceName: next.deviceName || 'ZMK Keyboard',
        serialPresent: Boolean(next.serialPresent),
        lockState: next.lockState,
        unlocked: Boolean(next.unlocked),
        rpcLatencyMs: Number(next.rpcLatencyMs) || 0,
      });
      setStatusMessage(`握手成功（延迟 ${next.rpcLatencyMs} ms）`);
      pushEvent('RPC', `get_device_info -> ${next.deviceName} | lock=${next.lockState}`);
      await loadSnapshotFromPort(proto);
    } catch (err) {
      const msg = err?.message || String(err);
      setStatusMessage(`握手失败：${msg}`);
      pushEvent('ERR', msg);
    } finally {
      setIsBusy(false);
    }
  }, [resolveActiveProtocol, isMock, pushEvent, loadSnapshotFromPort]);

  const handleConnectSerial = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.serial?.requestPort) {
      setStatusMessage('当前环境不支持 WebSerial API');
      return;
    }
    setIsBusy(true);
    try {
      const port = await navigator.serial.requestPort({
        filters: [{ usbVendorId: 0x1d50, usbProductId: 0x615e }],
      });
      setBleDevice(null);
      setBatteryPercent(null);
      setSerialPort(port);
      pushEvent('PORT', '已授权 WebSerial 串口设备，正在执行 ZMK Studio 握手');
      await handleRefreshHandshake(port);
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        const msg = err?.message || String(err);
        setStatusMessage(`串口连接失败：${msg}`);
        pushEvent('ERR', msg);
      }
    } finally {
      setIsBusy(false);
    }
  }, [handleRefreshHandshake, pushEvent]);

  const handleConnectBle = useCallback(async () => {
    setIsBusy(true);
    try {
      const dev = await requestZmkBleDevice();
      setSerialPort(null);
      setBatteryPercent(null);
      setBleDevice(dev);
      pushEvent('BLE', `已选择蓝牙设备 ${dev.name || 'ZMK Keyboard'}，正在建立 GATT 连接`);
      const proto = getOrCreateZmkBleProtocol(dev);
      await handleRefreshHandshake(proto);
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        const msg = err?.message || String(err);
        setStatusMessage(`BLE 蓝牙连接失败：${msg}`);
        pushEvent('ERR', msg);
      }
    } finally {
      setIsBusy(false);
    }
  }, [handleRefreshHandshake, pushEvent]);

  const handleDisconnect = useCallback(async () => {
    if (!serialPort && !bleDevice) return;
    setIsBusy(true);
    try {
      if (bleDevice) {
        await disposeZmkBleProtocol(bleDevice);
        setBleDevice(null);
        setBatteryPercent(null);
        pushEvent('BLE', 'BLE GATT 连接已断开');
      }
      if (serialPort) {
        await disposeZmkProtocol(serialPort);
        setSerialPort(null);
        pushEvent('PORT', '串口连接已断开');
      }
      setHandshake((prev) => ({ ...prev, verified: false }));
      setStatusMessage('已安全释放设备连接句柄');
    } finally {
      setIsBusy(false);
    }
  }, [serialPort, bleDevice, pushEvent]);

  const handleSimulateUnlockNotification = useCallback(() => {
    const nextState = handshake.unlocked ? 'locked' : 'unlocked';
    const rawProto = encodeStudioResponseForTest({
      kind: 'notification',
      lockState: nextState,
    });
    const framed = encodeZmkFrame(rawProto);
    const parser = createZmkFrameParser((frame) => {
      const decoded = decodeStudioResponse(frame);
      if (decoded.kind === 'notification' && decoded.event === 'lock_state_changed') {
        setHandshake((prev) => ({
          ...prev,
          lockState: decoded.lockState,
          unlocked: Boolean(decoded.unlocked),
        }));
        pushEvent(
          'NOTIFY',
          `模拟帧解包完成（${framed.length}B）：lock_state_changed -> ${decoded.unlocked ? '已解锁' : '已锁定'}`
        );
      }
    });
    parser.feed(framed.subarray(0, 3));
    parser.feed(framed.subarray(3));
  }, [handshake.unlocked, pushEvent]);

  const handleSelectBehavior = useCallback((nextId) => {
    const id = Number(nextId) || 1;
    setDraftBehaviorId(id);
    const detail = behaviorsMap.get(id);
    const slots = inferBehaviorParamSlots(detail);
    if (slots.param1.kind === 'layer_id') {
      setDraftParam1(0);
    } else if (slots.param1.kind === 'hid_usage' && (draftParam1 >>> 16) === 0) {
      setDraftParam1(slots.kind === 'mt' ? 0x000700e1 : 0x00070004);
    } else if (slots.param1.kind === 'nil') {
      setDraftParam1(0);
    }
    if (slots.param2.kind === 'hid_usage' && (draftParam2 >>> 16) === 0) {
      setDraftParam2(0x0007002c);
    } else if (slots.param2.kind === 'nil') {
      setDraftParam2(0);
    }
  }, [behaviorsMap, draftParam1, draftParam2]);

  const handleApplyBinding = useCallback(async () => {
    if (!activeLayer) return;
    if (!handshake.unlocked) {
      setStatusMessage('设备处于锁定状态，请先按下物理按键 &studio_unlock 解锁后再写入');
      pushEvent('LOCK', '写入被拦截：需先解锁 ZMK Studio');
      return;
    }

    const nextBinding = {
      behaviorId: Number(draftBehaviorId) || 0,
      param1: paramSlots.param1.kind === 'nil' ? 0 : (Number(draftParam1) >>> 0),
      param2: paramSlots.param2.kind === 'nil' ? 0 : (Number(draftParam2) >>> 0),
    };

    if (selectedKeyPos === null || selectedKeyPos === undefined) {
      setStatusMessage('请先在上方键盘点击选择需要修改的按键');
      return;
    }
    const layerId = Number(activeLayer.id) || 0;
    const keyPosition = Number(selectedKeyPos) || 0;

    setIsBusy(true);
    try {
      if (isMock) {
        const reqBytes = encodeStudioKeymapRequest({
          requestId: 1,
          command: 'set_layer_binding',
          layerId,
          keyPosition,
          binding: nextBinding,
        });
        const framedLen = encodeZmkFrame(reqBytes).length;
        setKeymap((prev) => {
          const next = cloneKeymap(prev);
          const layer = next.layers[activeLayerIndex];
          if (layer && layer.bindings[keyPosition]) {
            layer.bindings[keyPosition] = nextBinding;
          }
          return next;
        });
        setHasUnsavedChanges(true);
        const fmt = formatZmkBinding(nextBinding, behaviorsMap, keymap.layers);
        setStatusMessage(`已模拟写入 L${layerId} #${keyPosition} -> ${fmt.title}（${framedLen}B 帧校验通过）`);
        pushEvent('DEMO', `set_layer_binding L${layerId}[${keyPosition}] -> ${fmt.title}`);
      } else if (isLive) {
        const proto = resolveActiveProtocol();
        if (!proto) throw new Error('未检测到可用连接句柄');
        await proto.setLayerBinding({ layerId, keyPosition, ...nextBinding });
        setKeymap((prev) => {
          const next = cloneKeymap(prev);
          const layer = next.layers[activeLayerIndex];
          if (layer && layer.bindings[keyPosition]) {
            layer.bindings[keyPosition] = nextBinding;
          }
          return next;
        });
        setHasUnsavedChanges(true);
        const fmt = formatZmkBinding(nextBinding, behaviorsMap, keymap.layers);
        setStatusMessage(`已写入 L${layerId} #${keyPosition} -> ${fmt.title}（尚未持久化）`);
        pushEvent('RPC', `set_layer_binding L${layerId}[${keyPosition}] -> ${fmt.title}`);
      }
    } catch (err) {
      const msg = err?.message || String(err);
      setStatusMessage(`写入失败：${msg}`);
      pushEvent('ERR', msg);
    } finally {
      setIsBusy(false);
    }
  }, [
    activeLayer,
    activeLayerIndex,
    behaviorsMap,
    draftBehaviorId,
    draftParam1,
    draftParam2,
    handshake.unlocked,
    isLive,
    isMock,
    keymap.layers,
    paramSlots.param1.kind,
    paramSlots.param2.kind,
    pushEvent,
    resolveActiveProtocol,
    selectedKeyPos,
  ]);

  const handleSaveChanges = useCallback(async () => {
    if (!handshake.unlocked) {
      setStatusMessage('设备处于锁定状态，请先解锁后再保存到固件');
      return;
    }
    setIsBusy(true);
    try {
      if (isMock) {
        setSavedSnapshot(cloneKeymap(keymap));
        setHasUnsavedChanges(false);
        setStatusMessage('已模拟执行 save_changes，键位更改已写入快照');
        pushEvent('DEMO', 'save_changes -> OK');
      } else if (isLive) {
        const proto = resolveActiveProtocol();
        if (!proto) throw new Error('未检测到可用连接句柄');
        await proto.saveChanges();
        setSavedSnapshot(cloneKeymap(keymap));
        setHasUnsavedChanges(false);
        setStatusMessage('已持久化保存到键盘固件 Flash');
        pushEvent('RPC', 'save_changes -> OK');
      }
    } catch (err) {
      const msg = err?.message || String(err);
      setStatusMessage(`保存失败：${msg}`);
      pushEvent('ERR', msg);
    } finally {
      setIsBusy(false);
    }
  }, [handshake.unlocked, isLive, isMock, keymap, pushEvent, resolveActiveProtocol]);

  const handleDiscardChanges = useCallback(async () => {
    setIsBusy(true);
    try {
      if (isMock) {
        const baseline = savedSnapshot || mockInitialRef.current?.keymap;
        if (baseline) setKeymap(cloneKeymap(baseline));
        setHasUnsavedChanges(false);
        setStatusMessage('已放弃未保存更改并恢复至上次保存快照');
        pushEvent('DEMO', 'discard_changes -> OK');
      } else if (isLive) {
        const proto = resolveActiveProtocol();
        if (!proto) throw new Error('未检测到可用连接句柄');
        await proto.discardChanges();
        await loadSnapshotFromPort(proto);
        setHasUnsavedChanges(false);
        setStatusMessage('已放弃未保存更改并重新从固件同步');
        pushEvent('RPC', 'discard_changes -> OK');
      }
    } catch (err) {
      const msg = err?.message || String(err);
      setStatusMessage(`放弃更改失败：${msg}`);
      pushEvent('ERR', msg);
    } finally {
      setIsBusy(false);
    }
  }, [isLive, isMock, loadSnapshotFromPort, pushEvent, resolveActiveProtocol, savedSnapshot]);

  const handleSwitchMockPreset = useCallback((nextPreset) => {
    const data = createMockZmkWorkspaceData(nextPreset);
    mockInitialRef.current = data;
    setMockPreset(nextPreset);
    setKeymap(cloneKeymap(data.keymap));
    setSavedSnapshot(cloneKeymap(data.keymap));
    setPhysicalLayouts(data.physicalLayouts);
    setBehaviors(data.behaviors);
    setActiveLayerIndex(0);
    setSelectedKeyPos(0);
    setHasUnsavedChanges(false);
    setStatusMessage(
      nextPreset === 'corne42'
        ? '已切换至 Corne 42 键人体工学分体示例配列'
        : '已切换至标准 65% (68 键) ANSI 示例配列'
    );
  }, []);

  const vidHex = `0x${(Number(summary.vendorId) || 0x1d50).toString(16).toUpperCase().padStart(4, '0')}`;
  const pidHex = `0x${(Number(summary.productId) || 0x615e).toString(16).toUpperCase().padStart(4, '0')}`;

  const injectedTabs = useMemo(() => {
    const raw = Array.isArray(featureSlots?.tabs)
      ? featureSlots.tabs
      : Array.isArray(featureSlots?.['device.tab'])
        ? featureSlots['device.tab']
        : [];
    return raw.filter((item) => item && (item.slotId || item.id || item.extensionId));
  }, [featureSlots]);

  const activeInjectedTab = useMemo(
    () =>
      injectedTabs.find(
        (item) => (item.slotId || item.id || item.extensionId) === activeTab
      ) || null,
    [injectedTabs, activeTab]
  );

  // 仅向 DriverWorkspaceShell 透传 device.topbar.badge，防止 device.tab / stage.overlay 触发非透传壳层并覆盖左侧导航栏
  const shellFeatureSlots = useMemo(
    () => ({
      topbarBadges: Array.isArray(featureSlots?.topbarBadges)
        ? featureSlots.topbarBadges
        : Array.isArray(featureSlots?.['device.topbar.badge'])
          ? featureSlots['device.topbar.badge']
          : [],
    }),
    [featureSlots]
  );

  const lastToastedRef = useRef('');
  useEffect(() => {
    if (!statusMessage || statusMessage === lastToastedRef.current) return;
    lastToastedRef.current = statusMessage;
    host?.toast?.({ message: statusMessage, type: 'info' });
  }, [statusMessage, host]);

  const handleQuickApplyBinding = useCallback(
    async (overrideBinding) => {
      if (!activeLayer || !handshake.unlocked) return false;
      if (selectedKeyPos === null || selectedKeyPos === undefined) {
        setStatusMessage('请先在上方键盘点击选择需要修改的按键');
        return false;
      }
      const layerId = Number(activeLayer.id) || 0;
      const keyPosition = Number(selectedKeyPos) || 0;
      setIsBusy(true);
      try {
        if (isMock) {
          const reqBytes = encodeStudioKeymapRequest({
            requestId: 1,
            command: 'set_layer_binding',
            layerId,
            keyPosition,
            binding: overrideBinding,
          });
          const framedLen = encodeZmkFrame(reqBytes).length;
          setKeymap((prev) => {
            const next = cloneKeymap(prev);
            const layer = next.layers[activeLayerIndex];
            if (layer && layer.bindings[keyPosition]) {
              layer.bindings[keyPosition] = overrideBinding;
            }
            return next;
          });
          setHasUnsavedChanges(true);
          const fmt = formatZmkBinding(overrideBinding, behaviorsMap, keymap.layers);
          setStatusMessage(`已模拟写入 L${layerId} #${keyPosition} -> ${fmt.title} (${framedLen}B)`);
          pushEvent('DEMO', `set_layer_binding L${layerId}[${keyPosition}] -> ${fmt.title}`);
          return true;
        }
        if (isLive) {
          const proto = resolveActiveProtocol();
          if (!proto) throw new Error('未检测到可用连接句柄');
          await proto.setLayerBinding({ layerId, keyPosition, ...overrideBinding });
          setKeymap((prev) => {
            const next = cloneKeymap(prev);
            const layer = next.layers[activeLayerIndex];
            if (layer && layer.bindings[keyPosition]) {
              layer.bindings[keyPosition] = overrideBinding;
            }
            return next;
          });
          setHasUnsavedChanges(true);
          const fmt = formatZmkBinding(overrideBinding, behaviorsMap, keymap.layers);
          setStatusMessage(`已写入 L${layerId} #${keyPosition} -> ${fmt.title}`);
          pushEvent('RPC', `set_layer_binding L${layerId}[${keyPosition}] -> ${fmt.title}`);
          return true;
        }
        return false;
      } catch (err) {
        const msg = err?.message || String(err);
        setStatusMessage(`写入失败：${msg}`);
        pushEvent('ERR', msg);
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [activeLayer, activeLayerIndex, behaviorsMap, handshake.unlocked, isLive, isMock, keymap.layers, pushEvent, resolveActiveProtocol, selectedKeyPos]
  );

  const zmkPickerCategories = useMemo(
    () => [
      { value: 'basic', label: '基础' },
      { value: 'special', label: '特殊' },
      { value: 'modifiers', label: '修饰键' },
      { value: 'media', label: '多媒体' },
      { value: 'layers', label: '图层切换' },
    ],
    []
  );

  const zmkPickerItems = useMemo(() => {
    const modsGroup = ZMK_KEYCODE_GROUPS.find((g) => g.id === 'modifiers')?.keys || [];
    const mediaGroup = ZMK_KEYCODE_GROUPS.find((g) => g.id === 'media')?.keys || [];
    const specialList = [
      { id: 'trans', label: 'TRANS', desc: '透明继承下层 (&trans)', kind: 'behavior', behaviorKind: 'trans' },
      { id: 'none', label: 'NONE', desc: '禁用此键位 (&none)', kind: 'behavior', behaviorKind: 'none' },
      { id: 'unlock', label: 'UNLOCK', desc: 'Studio 物理按键解锁 (&studio_unlock)', kind: 'behavior', behaviorKind: 'unlock' },
    ];
    const layerItems = (keymap.layers || []).flatMap((l) => [
      { id: `mo-${l.id}`, label: `MO(${l.id})`, desc: `瞬时切至 ${l.name || `L${l.id}`}`, kind: 'layer_op', op: 'mo', layerId: l.id },
      { id: `to-${l.id}`, label: `TO(${l.id})`, desc: `切换至 ${l.name || `L${l.id}`}`, kind: 'layer_op', op: 'to', layerId: l.id },
      { id: `tg-${l.id}`, label: `TG(${l.id})`, desc: `翻转 ${l.name || `L${l.id}`}`, kind: 'layer_op', op: 'tog', layerId: l.id },
    ]);
    return {
      special: specialList,
      modifiers: modsGroup.map((k) => ({ id: `mod-${k.value}`, label: k.shortLabel, desc: k.label, kind: 'usage', usage: k.value })),
      media: mediaGroup.map((k) => ({ id: `media-${k.value}`, label: k.shortLabel, desc: k.label, kind: 'usage', usage: k.value })),
      layers: layerItems,
    };
  }, [keymap.layers]);

  const findBehaviorByKind = useCallback(
    (targetKind) =>
      behaviors.find((b) => inferBehaviorParamSlots(b).kind === targetKind) || null,
    [behaviors]
  );

  const handleSelectZmkUsage = useCallback(
    (usage) => {
      const nextUsage = Number(usage) >>> 0;
      const kpBehavior = findBehaviorByKind('kp');
      const isKp = paramSlots.kind === 'kp';
      const isTwoParamHid = paramSlots.param1.kind === 'hid_usage' && paramSlots.param2.kind === 'hid_usage';
      if (isTwoParamHid) {
        if (activeParamTarget === 2) setDraftParam2(nextUsage);
        else setDraftParam1(nextUsage);
        return;
      }
      if (paramSlots.param2.kind === 'hid_usage') {
        setDraftParam2(nextUsage);
        return;
      }
      setDraftParam1(nextUsage);
      if (isKp && handshake.unlocked && kpBehavior) {
        handleQuickApplyBinding({ behaviorId: kpBehavior.id, param1: nextUsage, param2: 0 });
      }
    },
    [activeParamTarget, findBehaviorByKind, handleQuickApplyBinding, handshake.unlocked, paramSlots]
  );

  const handleSelectZmkCategoryItem = useCallback(
    (item) => {
      if (item.kind === 'usage') {
        handleSelectZmkUsage(item.usage);
        return;
      }
      if (item.kind === 'behavior') {
        const target = findBehaviorByKind(item.behaviorKind === 'unlock' ? 'studio_unlock' : item.behaviorKind);
        if (target) {
          setDraftBehaviorId(target.id);
          setDraftParam1(0);
          setDraftParam2(0);
          if (handshake.unlocked) {
            handleQuickApplyBinding({ behaviorId: target.id, param1: 0, param2: 0 });
          }
        }
        return;
      }
      if (item.kind === 'layer_op') {
        const target = findBehaviorByKind(item.op);
        if (target) {
          setDraftBehaviorId(target.id);
          setDraftParam1(item.layerId);
          setDraftParam2(0);
          if (handshake.unlocked) {
            handleQuickApplyBinding({ behaviorId: target.id, param1: item.layerId, param2: 0 });
          }
        }
      }
    },
    [findBehaviorByKind, handleQuickApplyBinding, handleSelectZmkUsage, handshake.unlocked]
  );

  const navItems = [
    { id: 'keymap', label: '键位与图层', Icon: Keyboard },
    { id: 'handshake', label: '设备握手与日志', Icon: ShieldCheck },
  ];

  return (
    <DriverWorkspaceShell
      deviceSummary={summary}
      tabs={[]}
      onBackHome={onBackHome || onBack}
      featureSlots={shellFeatureSlots}
      slotContext={{
        deviceKey: summary.deviceKey,
        deviceSummary: summary,
        host,
        capabilityBus: host?.capabilityBus,
        session,
      }}
    >
      <div
        data-testid="zmk-keyboard-workspace"
        className="app-body relative z-10 h-full w-full"
      >
        {/* 左侧同心悬浮导航栏（与星闪/迈从统一基座） */}
        <aside
          data-glass="panel"
          className="sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer"
        >
          {/* 顶部设备摘要状态卡 */}
          <div
            data-glass="subcard"
            className="device-card af-lg-subcard !h-auto !justify-start !overflow-visible z-30 p-3 rounded-[var(--radius-in-panel-12)] relative mb-3 theme-component-layer !cursor-default"
            style={{ borderRadius: 'var(--radius-in-panel-12, 10px)' }}
          >
            <div className="flex items-start justify-between w-full mb-1.5 gap-1.5">
              <div className="min-w-0">
                <span
                  className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] truncate block font-title"
                  title={handshake.deviceName}
                >
                  {handshake.deviceName}
                </span>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <Badge variant="accent" size="sm">
                    ZMK
                  </Badge>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                      handshake.unlocked
                        ? 'border-[var(--accent-color)]/40 bg-[var(--accent-soft)] text-[var(--accent-color)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {handshake.unlocked ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                    {handshake.unlocked ? '已解锁' : '已锁定'}
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-[var(--radius-control,8px)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                <Radio className="w-3.5 h-3.5" strokeWidth={1.85} />
              </span>
            </div>

            <div className="flex items-center justify-between w-full text-xs mb-2 gap-1.5">
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isLive ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span
                  className={`truncate font-semibold ${
                    isLive
                      ? 'text-emerald-500'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {isLive ? '已连接' : '模拟预览'}
                </span>
              </span>
              <BatteryPill
                hasBattery={batteryPercent !== null}
                percent={batteryPercent}
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] gap-1.5">
              <span className="font-mono text-[var(--text-secondary)] truncate">
                {vidHex}:{pidHex}
              </span>
              <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                {isBleLive ? 'BLE GATT' : 'WebSerial'}
              </span>
            </div>

            {hasUnsavedChanges && (
              <div className="mt-2 px-2 py-1 rounded-[var(--radius-control,8px)] border border-[var(--accent-color)]/45 bg-[var(--accent-soft)] text-[var(--accent-color)] text-[10.5px] font-semibold text-center">
                存在未保存的键位更改
              </div>
            )}
          </div>

          {/* 中部垂直功能导航 */}
          <div className="sidebar-scroll">
            <div className="nav-group">
              <div className="nav-group-title">功能配置</div>
              <div className="nav-list">
                {navItems.map(({ id, label, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-tab={id}
                      data-active={active ? 'true' : 'false'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                        setActiveTab(id);
                      }}
                      className={`nav-item af-sidebar-item af-press sidebar-slide ${
                        active ? 'active' : ''
                      }`}
                    >
                      <span className="nav-icon">
                        <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text">{label}</span>
                    </button>
                  );
                })}
                {injectedTabs.map((slotItem) => {
                  const tabId = slotItem.slotId || slotItem.id || slotItem.extensionId;
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      data-tab={tabId}
                      data-active={active ? 'true' : 'false'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                        setActiveTab(tabId);
                      }}
                      className={`nav-item af-sidebar-item af-press sidebar-slide ${
                        active ? 'active' : ''
                      }`}
                    >
                      <span className="nav-icon">
                        <Puzzle className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text">
                        {slotItem.label || slotItem.extensionId || tabId}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 侧栏底部操作按钮 */}
          <div className="sidebar-footer pt-2 flex flex-col gap-1.5">
            {hasUnsavedChanges && (
              <>
                <button
                  type="button"
                  disabled={isBusy || !handshake.unlocked}
                  onClick={handleSaveChanges}
                  className="af-press w-full h-9 px-3 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>保存到固件</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleDiscardChanges}
                  className="ghost-button af-press !h-9 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>放弃更改</span>
                </button>
              </>
            )}
            {!isLive && !isMock && (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleConnectSerial}
                  className="af-press w-full h-9 px-3 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Usb className="w-3.5 h-3.5" />
                  <span>连接串口</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleConnectBle}
                  className="ghost-button af-press !h-9 text-xs"
                >
                  <Bluetooth className="w-3.5 h-3.5" />
                  <span>蓝牙 BLE 直连</span>
                </button>
              </>
            )}
            {isLive && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDisconnect}
                className="ghost-button af-press !h-9 text-xs"
              >
                <span>{isBleLive ? '断开蓝牙' : '断开串口'}</span>
              </button>
            )}
            {statusMessage && (
              <div
                title={statusMessage}
                className="px-2 py-1 text-[10.5px] truncate border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                style={{ borderRadius: 'var(--radius-control-inner, 8px)' }}
              >
                {statusMessage}
              </div>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleRefreshHandshake()}
              className="ghost-button af-press !h-9 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
              <span>刷新握手</span>
            </button>
          </div>
        </aside>

        {/* 右侧主工作区：严格对齐星闪 5:5 常驻键盘舞台 + .af-page-spring-rise 底部面板 */}
        <main className="app-content theme-page-layer !overflow-hidden">
          {activeTab === 'keymap' && !activeInjectedTab && (
            <div className="keyboard-section-top flex gap-3 items-stretch flex-1 min-h-0 w-full relative z-0">
              <section
                data-glass="panel"
                className="panel-keyboard-stage af-lg-panel af-squircle rounded-[var(--radius-card)] flex-1 min-w-0 flex flex-col justify-between p-2.5 relative overflow-hidden"
              >
                {/* 舞台顶栏 */}
                <div className="flex items-center justify-between gap-2 px-1 pt-0.5 pb-1.5 shrink-0 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <span className="text-[13px] font-bold text-[var(--text-primary)] tracking-tight inline-flex items-center gap-1.5 shrink-0">
                      <Keyboard className="w-4 h-4 text-[var(--info-color,var(--accent-color))] shrink-0" />
                      <span>按键改键与图层设置</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-[var(--radius-pill,9999px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                      {!activeLayer
                        ? '未读取键位'
                        : selectedKeyPos === null || !activeBinding
                          ? '未选中按键 · 请点击上方键位'
                          : `已选中: L${activeLayer.id} #${selectedKeyPos} ${formatZmkBinding(activeBinding, behaviorsMap, keymap.layers).primary}`}
                    </span>
                    {activePhysicalLayout?.source === 'auto-detected' && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        {activePhysicalLayout.label || '自动识别'}
                      </Badge>
                    )}
                    {activePhysicalLayout?.name && activePhysicalLayout?.source !== 'auto-detected' && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        {activePhysicalLayout.name}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {isMock && (
                      <div className="inline-flex items-center rounded-[var(--radius-control,9px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5 gap-0.5">
                        {[
                          { id: 'ansi65', label: '常规 65%' },
                          { id: 'corne42', label: '分体 Corne' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSwitchMockPreset(opt.id)}
                            className={`px-2 py-0.5 rounded-[6px] text-[10.5px] font-semibold cursor-pointer ${
                              mockPreset === opt.id
                                ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => loadSnapshotFromPort()}
                      className="af-press px-2 py-1 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      重新读取键位
                    </button>
                  </div>
                </div>

                {/* 紧凑顶部提醒条（仅占 1 行，绝不挤压底部选键区） */}
                {!handshake.unlocked ? (
                  <div className="mb-1.5 px-2.5 py-1 rounded-[var(--radius-control,8px)] border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2 text-[11px] shrink-0">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        当前设备处于锁定态（只读）。如需写入键位或保存更改，请先在键盘按下 &amp;studio_unlock。
                      </span>
                    </span>
                    {isMock && (
                      <button
                        type="button"
                        onClick={handleSimulateUnlockNotification}
                        className="af-press shrink-0 px-2 py-0.5 rounded-[6px] border border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] text-[10.5px] font-semibold cursor-pointer"
                      >
                        模拟触发解锁
                      </button>
                    )}
                  </div>
                ) : hasUnsavedChanges ? (
                  <div className="mb-1.5 px-2.5 py-1 rounded-[var(--radius-control,8px)] border border-[var(--accent-color)]/35 bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center gap-1.5 text-[11px] shrink-0">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">存在未保存更改，写入仅暂存于运行内存；请点击右侧或左侧「保存到固件」持久化至 Flash。</span>
                  </div>
                ) : null}

                {/* 中央自适应物理键盘画布 */}
                <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
                  <ZmkResponsiveKeyboardCanvas
                    geometry={geometry}
                    activeLayer={activeLayer}
                    behaviorsMap={behaviorsMap}
                    layers={keymap.layers}
                    selectedKeyPos={selectedKeyPos}
                    onSelectKey={setSelectedKeyPos}
                  />
                </div>

                {/* 舞台底栏图例 */}
                <div className="flex items-center justify-between gap-2 px-1 pt-1.5 shrink-0 text-[11px] text-[var(--text-secondary)]">
                  <span className="truncate">
                    受无线续航限制不支持高帧率神光推流；点选上方键位后在下方切换 Behavior 或点选 104 键写入。
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent-soft)] border border-[var(--accent-color)]" />
                      <span>当前选中</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--surface-card)] border border-[var(--border-hairline)]" />
                      <span>默认键位</span>
                    </span>
                  </div>
                </div>
              </section>

              {/* 右侧 w-32 纵向图层导轨 */}
              <aside
                data-glass="panel"
                className="af-lg-panel af-squircle rounded-[var(--radius-card)] w-32 shrink-0 p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex flex-col gap-1.5 flex-1 justify-center overflow-y-auto custom-scrollbar">
                  <div className="text-[10.5px] font-semibold text-center pb-0.5 text-[var(--text-muted)]">
                    图层 ({activeLayerIndex + 1}/{Math.max(1, keymap.layers.length)})
                  </div>
                  {keymap.layers.length === 0 ? (
                    <div className="text-[10.5px] text-center text-[var(--text-muted)] py-2">暂无图层</div>
                  ) : (
                    keymap.layers.map((layer, idx) => {
                      const active = idx === activeLayerIndex;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => {
                            setActiveLayerIndex(idx);
                            setSelectedKeyPos(0);
                          }}
                          className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border cursor-pointer flex items-center justify-between gap-1 shrink-0"
                          style={{
                            background: active ? 'var(--accent-color)' : 'var(--surface-elevated)',
                            borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                            color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                          }}
                        >
                          <span className="truncate">{layer.name || `L${layer.id}`}</span>
                          <span className="font-mono text-[10px] opacity-80">L{layer.id}</span>
                        </button>
                      );
                    })
                  )}
                  {hasUnsavedChanges && handshake.unlocked && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleSaveChanges}
                      className="af-press w-full py-2 px-2 mt-1 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] cursor-pointer disabled:opacity-45"
                    >
                      保存到固件
                    </button>
                  )}
                </div>
                <div className="pt-1.5 border-t border-[var(--border-hairline)] text-center">
                  <div className="text-[10px] text-[var(--text-muted)]">总键数</div>
                  <div className="text-xs font-mono font-bold tabular-nums text-[var(--accent-color)]">
                    {activeLayer?.bindings?.length || 0} Keys
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* 下半工作区：星闪统一弹簧上浮过渡 */}
          <div
            key={activeInjectedTab ? activeTab : activeTab}
            className="af-page-spring-rise flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {activeInjectedTab && activeInjectedTab.Component ? (
              <section
                data-glass="panel"
                className="af-lg-panel af-squircle flex-1 min-h-0 overflow-hidden flex flex-col p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card)]"
                style={{ borderRadius: 'var(--radius-card, 18px)' }}
              >
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                  <activeInjectedTab.Component
                    deviceKey={summary.deviceKey}
                    deviceSummary={summary}
                    host={activeInjectedTab.host || host}
                    capabilityBus={host?.capabilityBus}
                    session={session}
                    slot={activeInjectedTab}
                  />
                </div>
              </section>
            ) : activeTab === 'keymap' ? (
              <SparkKeyPickerDeck
                testId="zmk-spark-key-picker"
                categories={zmkPickerCategories}
                categoryItems={zmkPickerItems}
                activeCategory={pickerCategory}
                onCategoryChange={setPickerCategory}
                disabled={isBusy}
                onSelectBasicKey={(k) => {
                  const usage = FULL_104_TO_ZMK_USAGE[k.id];
                  if (usage !== undefined) handleSelectZmkUsage(usage);
                }}
                onSelectCategoryItem={handleSelectZmkCategoryItem}
                extraHeaderRow={
                  <div className="flex items-center justify-between gap-2 w-full flex-wrap">
                    <div className="flex items-center gap-1 flex-wrap min-w-0">
                      <span className="text-[10.5px] font-semibold text-[var(--text-muted)] mr-0.5 shrink-0">
                        Behavior:
                      </span>
                      {behaviors.map((b) => {
                        const selected = Number(draftBehaviorId) === Number(b.id);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleSelectBehavior(b.id)}
                            className={`af-press px-2 py-0.5 rounded-[7px] text-[10.5px] font-semibold border cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                                : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {b.displayName}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {paramSlots.param1.kind === 'layer_id' && (
                        <div className="inline-flex items-center gap-1">
                          <span className="text-[10.5px] text-[var(--text-muted)]">目标层:</span>
                          {keymap.layers.map((layer) => (
                            <button
                              key={layer.id}
                              type="button"
                              onClick={() => setDraftParam1(Number(layer.id) || 0)}
                              className={`px-1.5 py-0.5 rounded-[6px] text-[10.5px] font-mono font-semibold border cursor-pointer ${
                                Number(draftParam1) === Number(layer.id)
                                  ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                              }`}
                            >
                              L{layer.id}
                            </button>
                          ))}
                        </div>
                      )}

                      {paramSlots.param1.kind === 'hid_usage' && paramSlots.param2.kind === 'hid_usage' && (
                        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
                          {[
                            { id: 1, label: '长按修饰' },
                            { id: 2, label: '短按键值' },
                          ].map((pt) => (
                            <button
                              key={pt.id}
                              type="button"
                              onClick={() => setActiveParamTarget(pt.id)}
                              className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold cursor-pointer"
                              style={{
                                background: activeParamTarget === pt.id ? 'var(--accent-color)' : 'transparent',
                                color: activeParamTarget === pt.id ? 'var(--accent-text)' : 'var(--text-muted)',
                              }}
                            >
                              {pt.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {(paramSlots.param1.kind === 'hid_usage' || paramSlots.param2.kind === 'hid_usage') && (
                        <input
                          type="text"
                          value={draftHexInput}
                          onChange={(e) => setDraftHexInput(e.target.value)}
                          onBlur={() => {
                            const parsed = parseZmkHidUsageHex(draftHexInput);
                            if (parsed !== null) handleSelectZmkUsage(parsed);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const parsed = parseZmkHidUsageHex(draftHexInput);
                              if (parsed !== null) handleSelectZmkUsage(parsed);
                            }
                          }}
                          placeholder="0x00070004"
                          className="w-24 px-2 h-7 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[10.5px] font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                        />
                      )}

                      <button
                        type="button"
                        disabled={isBusy || !handshake.unlocked}
                        onClick={handleApplyBinding}
                        className="af-press h-7 px-3 rounded-[7px] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11px] font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        写入此键位
                      </button>
                    </div>
                  </div>
                }
                hintText={
                  handshake.unlocked
                    ? 'Key Press 模式下点击下方 104 键即刻写入；复合 Behavior（LT / MT）配置参数后点「写入此键位」。'
                    : '设备处于锁定态（只读），点击上方「模拟触发解锁」或在键盘按下 &studio_unlock 后可写入。'
                }
                targetSummary={
                  activeLayer ? (
                    <span className="text-[var(--text-muted)]">
                      当前键位:{' '}
                      <strong className="text-[var(--accent-color)]">
                        {selectedKeyPos === null || !activeBinding
                          ? '未选中按键 · 请在上方键盘点击选择'
                          : `L${activeLayer.id} #${selectedKeyPos} ${formatZmkBinding(activeBinding, behaviorsMap, keymap.layers).primary}`}
                      </strong>
                    </span>
                  ) : null
                }
                footerHint="所有修改先写入固件运行内存，点击「保存到固件」后持久化写入 Flash"
                statusText={
                  !handshake.unlocked
                    ? '设备已锁定（只读）'
                    : hasUnsavedChanges
                      ? '存在未保存修改'
                      : '已与运行内存同步'
                }
                statusVariant={!handshake.unlocked ? 'warning' : hasUnsavedChanges ? 'warning' : 'success'}
              />
            ) : (
              <section
                data-glass="panel"
                className="af-lg-panel af-squircle flex-1 min-h-0 overflow-hidden flex flex-col p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card)]"
                style={{ borderRadius: 'var(--radius-card, 18px)' }}
              >
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-0.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
                    {[
                      { label: '连接通道', value: activeChannelLabel },
                      { label: '握手校验', value: handshake.verified ? '已通过' : '待握手' },
                      {
                        label: '序列号 / 电量',
                        value:
                          batteryPercent !== null
                            ? `真实 ${batteryPercent}%`
                            : handshake.serialPresent
                              ? '已脱敏 / 未上报电量'
                              : '未上报',
                      },
                      { label: 'RPC 往返延迟', value: handshake.rpcLatencyMs > 0 ? `${handshake.rpcLatencyMs} ms` : '-' },
                    ].map((item) => (
                      <div
                        key={item.label}
                        data-glass="subcard"
                        className="af-lg-subcard p-3.5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
                        style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
                      >
                        <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                        <div className="text-sm font-bold text-[var(--text-primary)] mt-1 font-mono tabular-nums">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch flex-1 min-h-0">
                    <section
                      className="lg:col-span-5 p-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2.5"
                      style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                        <ShieldCheck className="w-4 h-4 text-[var(--accent-color)]" />
                        <span>物理按键解锁引导 (&amp;studio_unlock)</span>
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                        为防止未授权修改键位，ZMK 固件默认处于锁定态。请在键盘上按下已绑定{' '}
                        <code className="px-1 py-0.5 rounded bg-[var(--surface-card)] text-[var(--text-primary)] font-mono">
                          &amp;studio_unlock
                        </code>{' '}
                        的组合键，工作台会通过串口或蓝牙异步通知实时切换为「已解锁」。
                      </p>
                      {isMock && (
                        <button
                          type="button"
                          onClick={handleSimulateUnlockNotification}
                          className="af-press w-full px-3 py-2 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--accent-color)] text-xs font-semibold cursor-pointer"
                        >
                          模拟触发 &amp;studio_unlock {handshake.unlocked ? '锁定' : '解锁'}通知
                        </button>
                      )}
                    </section>

                    <section
                      className="lg:col-span-7 p-4 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex flex-col gap-2 min-h-0 overflow-hidden"
                      style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
                    >
                      <div className="flex items-center justify-between shrink-0">
                        <span className="text-xs font-bold text-[var(--text-primary)]">RPC 通信与通知日志</span>
                        <span className="text-[10.5px] font-mono text-[var(--text-muted)]">{events.length} 条</span>
                      </div>
                      <div className="flex-1 min-h-[120px] overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                        {events.length === 0 ? (
                          <div className="py-6 text-center text-[11.5px] text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-[var(--radius-control,10px)]">
                            暂无通信事件。点击左侧「刷新握手」或执行改键即可查看实时记录。
                          </div>
                        ) : (
                          events.map((ev) => (
                            <div
                              key={ev.id}
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[11px] flex items-center gap-2"
                            >
                              <span className="font-mono text-[var(--text-muted)] shrink-0">{ev.ts}</span>
                              <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-bold text-[10px] shrink-0">
                                {ev.tag}
                              </span>
                              <span className="text-[var(--text-primary)] truncate">{ev.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              </section>
            )}
          </div>
        </main>
      </div>
    </DriverWorkspaceShell>
  );
}
