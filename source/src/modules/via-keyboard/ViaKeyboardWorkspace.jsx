import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Film,
  Grid,
  Keyboard,
  Layers,
  Lock,
  Play,
  Plus,
  Puzzle,
  RefreshCw,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Unlock,
  Upload,
  Zap,
} from 'lucide-react';
import {
  Badge,
  DriverWorkspaceShell,
  SegmentedPill,
  Slider,
  SparkKeyPickerDeck,
  Switch,
} from '../../ui-kit/index.js';
import PhysicalKeyboardCanvas from './ui/PhysicalKeyboardCanvas.jsx';
import ViaQmkSettingsPanel from './ui/ViaQmkSettingsPanel.jsx';
import ViaMatrixTesterPanel from './ui/ViaMatrixTesterPanel.jsx';
import {
  DEFAULT_ANSI_65_KLE_LAYOUT,
  FULL_104_TO_QMK_CODE,
  QMK_KEYCODE_PRESETS,
  QMK_QSID_WIDTH_MAP,
  QMK_RGB_MATRIX_EFFECTS,
  VIA_LAYOUT_PRESETS,
  VIAL_ALT_REPEAT_OPTION,
  VIAL_KEY_OVERRIDE_OPTION,
  VIAL_MOD_BITS,
  clearViaDefinitionForVidPid,
  createDemoQmkSettingsState,
  createDemoViaAdvancedData,
  decodeQmkKeycode,
  encodeQmkKeycode,
  encodeViaMacroBuffer,
  getOrCreateViaProtocol,
  getViaPresetPhysicalLayout,
  inferViaPhysicalLayout,
  loadViaDefinitionForVidPid,
  parseKleKeymapLayout,
  parseViaDefinitionSummary,
  qmkHsvToRgb,
  saveViaDefinitionForVidPid,
} from './protocol/ViaProtocol.js';
import { isLiveViaHidDevice } from './protocol/ViaTransport.js';

function buildDemoMatrix(rows = 5, cols = 15) {
  const sampleRow0 = [0x29, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x2d, 0x2e, 0x2a, 0x4a];
  const sampleRow1 = [0x2b, 0x14, 0x1a, 0x08, 0x15, 0x17, 0x1c, 0x18, 0x0c, 0x12, 0x13, 0x2f, 0x30, 0x31, 0x4b];
  const sampleRow2 = [0x39, 0x04, 0x16, 0x07, 0x09, 0x0a, 0x0b, 0x0d, 0x0e, 0x0f, 0x33, 0x34, 0x00, 0x28, 0x4e];
  const sampleRow3 = [0xe1, 0x00, 0x1d, 0x1b, 0x06, 0x19, 0x05, 0x11, 0x10, 0x36, 0x37, 0x38, 0xe5, 0x52, 0x4d];
  const sampleRow4 = [0xe0, 0xe3, 0xe2, 0x00, 0x00, 0x2c, 0x00, 0x00, 0xe6, 0x5221, 0xe4, 0x50, 0x51, 0x4f, 0x00];
  const rowsData = [sampleRow0, sampleRow1, sampleRow2, sampleRow3, sampleRow4];

  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) => {
      const kc = rowsData[r]?.[c] ?? 0x0000;
      return {
        row: r,
        col: c,
        keycode: kc,
        label: decodeQmkKeycode(kc),
      };
    })
  );
}

export default function ViaKeyboardWorkspace({
  deviceSummary,
  session,
  onBack,
  onBackHome,
  featureSlots = null,
  host = null,
}) {
  const summary = deviceSummary || session?.deviceSummary || {};
  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    summary?.hidDevice ||
    summary?.rawDevice ||
    null;
  const isLive = isLiveViaHidDevice(hidDevice) && !summary.isMock;

  const [activeTab, setActiveTab] = useState('matrix'); // 'matrix' | 'rgb' | 'macros' | 'vial_dynamic' | 'info'
  const [handshake, setHandshake] = useState(() => ({
    verified: Boolean(summary.verified),
    protocolFamily: summary.protocolFamily || 'via',
    protocolVersion: summary.protocolVersion ?? (summary.isMock ? 12 : 0),
    layerCount: summary.layerCount ?? (summary.isMock ? 4 : 0),
    macroCount: summary.macroCount ?? (summary.isMock ? 16 : 0),
    macroBufferSize: summary.macroBufferSize ?? (summary.isMock ? 512 : 0),
    isVial: Boolean(summary.isVial || summary.protocolFamily === 'vial'),
    vialProtocol: summary.vialProtocol ?? (summary.isMock ? 6 : 0),
    keyboardUidHex: summary.keyboardUidHex || (summary.isMock ? '4A1B2C3D5E6F7788' : ''),
    unlockStatus: summary.unlockStatus || { unlocked: false, inProgress: false },
  }));
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedLayer, setSelectedLayer] = useState(0);
  const [cachedDefRecord] = useState(() =>
    loadViaDefinitionForVidPid(summary.vendorId, summary.productId)
  );
  const [matrixDims, setMatrixDims] = useState(() =>
    cachedDefRecord?.summary
      ? { rows: cachedDefRecord.summary.rows, cols: cachedDefRecord.summary.cols }
      : { rows: 5, cols: 15 }
  );
  const [viaDefInfo, setViaDefInfo] = useState(() => cachedDefRecord?.summary || null);
  const [defSource, setDefSource] = useState(() => (cachedDefRecord ? 'cached' : 'default'));
  const [matrixData, setMatrixData] = useState(() =>
    summary.isMock
      ? buildDemoMatrix(
          cachedDefRecord?.summary?.rows || 5,
          cachedDefRecord?.summary?.cols || 15
        )
      : []
  );
  const [selectedCell, setSelectedCell] = useState(null); // { row, col, keycode, label }
  const [matrixViewMode, setMatrixViewMode] = useState('physical'); // 'physical' | 'matrix'
  const [layoutOverride, setLayoutOverride] = useState('auto'); // 'auto' | 'ansi60' | 'ansi65' | 'ansi75' | 'tkl80'
  const [pickerCategory, setPickerCategory] = useState('basic');
  const [rgbSubTab, setRgbSubTab] = useState('onboard'); // 'onboard' | 'gif'
  const [gifPreviewFrame, setGifPreviewFrame] = useState(null);
  const [isMatrixTesting, setIsMatrixTesting] = useState(false);
  const [activeKeySet, setActiveKeySet] = useState(() => new Set());
  const [testedKeySet, setTestedKeySet] = useState(() => new Set());
  const [matrixTestEvents, setMatrixTestEvents] = useState([]);
  const [matrixTestError, setMatrixTestError] = useState('');
  const matrixPollTimerRef = useRef(null);
  const isMountedRef = useRef(true);
  const [qmkSettings, setQmkSettings] = useState(() =>
    summary.isMock ? createDemoQmkSettingsState() : {}
  );
  const [qmkSavedSnapshot, setQmkSavedSnapshot] = useState(() =>
    summary.isMock ? createDemoQmkSettingsState() : {}
  );
  const [supportedQsids, setSupportedQsids] = useState(null);
  const [presetGroupIdx, setPresetGroupIdx] = useState(0);
  const [customKeyInput, setCustomKeyInput] = useState(() => (summary.isMock ? '0x0029' : ''));
  const [rgbState, setRgbState] = useState(() =>
    summary.isMock
      ? { brightness: 180, effect: 12, speed: 128, hue: 140, sat: 255 }
      : { brightness: null, effect: null, speed: null, hue: null, sat: null }
  );

  const demoAdvancedRef = useRef(null);
  if (summary.isMock && !demoAdvancedRef.current) {
    demoAdvancedRef.current = createDemoViaAdvancedData(
      summary.macroCount ?? 16,
      summary.macroBufferSize ?? 512
    );
  }
  const [macros, setMacros] = useState(() =>
    summary.isMock ? demoAdvancedRef.current.macros : []
  );
  const [selectedMacroIdx, setSelectedMacroIdx] = useState(0);
  const [macroBufferSize, setMacroBufferSize] = useState(
    () => Number(summary.macroBufferSize) || 512
  );
  const [dynamicCounts, setDynamicCounts] = useState(() =>
    summary.isMock
      ? demoAdvancedRef.current.counts
      : { tapDanceCount: 0, comboCount: 0, keyOverrideCount: 0, altRepeatKeyCount: 0 }
  );
  const [tapDances, setTapDances] = useState(() =>
    summary.isMock ? demoAdvancedRef.current.tapDances : []
  );
  const [combos, setCombos] = useState(() =>
    summary.isMock ? demoAdvancedRef.current.combos : []
  );
  const [keyOverrides, setKeyOverrides] = useState(() =>
    summary.isMock ? demoAdvancedRef.current.keyOverrides : []
  );
  const [altRepeatKeys, setAltRepeatKeys] = useState(() =>
    summary.isMock ? demoAdvancedRef.current.altRepeatKeys : []
  );
  const [dynamicSubTab, setDynamicSubTab] = useState('tap_dance');
  const [selectedTdIdx, setSelectedTdIdx] = useState(0);
  const [selectedComboIdx, setSelectedComboIdx] = useState(0);
  const [selectedKoIdx, setSelectedKoIdx] = useState(0);
  const [selectedArIdx, setSelectedArIdx] = useState(0);
  const [tdDraft, setTdDraft] = useState(() =>
    summary.isMock && demoAdvancedRef.current?.tapDances?.[0]
      ? {
          onTap: decodeQmkKeycode(demoAdvancedRef.current.tapDances[0].onTap || 0),
          onHold: decodeQmkKeycode(demoAdvancedRef.current.tapDances[0].onHold || 0),
          onDoubleTap: decodeQmkKeycode(demoAdvancedRef.current.tapDances[0].onDoubleTap || 0),
          onTapHold: decodeQmkKeycode(demoAdvancedRef.current.tapDances[0].onTapHold || 0),
          tappingTerm: Number(demoAdvancedRef.current.tapDances[0].tappingTerm) || 200,
        }
      : {
          onTap: 'NO',
          onHold: 'NO',
          onDoubleTap: 'NO',
          onTapHold: 'NO',
          tappingTerm: 200,
        }
  );
  const [comboDraft, setComboDraft] = useState(() =>
    summary.isMock && demoAdvancedRef.current?.combos?.[0]
      ? {
          keys: [0, 1, 2, 3].map((i) =>
            decodeQmkKeycode(demoAdvancedRef.current.combos[0].keys?.[i] || 0)
          ),
          output: decodeQmkKeycode(demoAdvancedRef.current.combos[0].output || 0),
        }
      : {
          keys: ['NO', 'NO', 'NO', 'NO'],
          output: 'NO',
        }
  );
  const [koDraft, setKoDraft] = useState(() =>
    summary.isMock && demoAdvancedRef.current.keyOverrides[0]
      ? {
          trigger: decodeQmkKeycode(demoAdvancedRef.current.keyOverrides[0].trigger),
          replacement: decodeQmkKeycode(demoAdvancedRef.current.keyOverrides[0].replacement),
          layersHex: `0x${demoAdvancedRef.current.keyOverrides[0].layers.toString(16).toUpperCase().padStart(4, '0')}`,
          triggerMods: demoAdvancedRef.current.keyOverrides[0].triggerMods,
          negativeModMask: demoAdvancedRef.current.keyOverrides[0].negativeModMask,
          suppressedMods: demoAdvancedRef.current.keyOverrides[0].suppressedMods,
          options: demoAdvancedRef.current.keyOverrides[0].options,
        }
      : {
          trigger: 'NO',
          replacement: 'NO',
          layersHex: '0xFFFF',
          triggerMods: 0,
          negativeModMask: 0,
          suppressedMods: 0,
          options: 0x07,
        }
  );
  const [arDraft, setArDraft] = useState(() =>
    summary.isMock && demoAdvancedRef.current.altRepeatKeys[0]
      ? {
          keycode: decodeQmkKeycode(demoAdvancedRef.current.altRepeatKeys[0].keycode),
          altKeycode: decodeQmkKeycode(demoAdvancedRef.current.altRepeatKeys[0].altKeycode),
          allowedMods: demoAdvancedRef.current.altRepeatKeys[0].allowedMods,
          options: demoAdvancedRef.current.altRepeatKeys[0].options,
        }
      : {
          keycode: 'NO',
          altKeycode: 'NO',
          allowedMods: 0,
          options: 0,
        }
  );
  const [activeDynamicTarget, setActiveDynamicTarget] = useState({ kind: 'td', field: 'onTap', keyIdx: 0 });
  const paletteRef = useRef(null);
  const isDraggingPaletteRef = useRef(false);
  const isDraggingHueRef = useRef(false);

  const applyDynamicQuickKey = useCallback((keyLabel) => {
    const t = activeDynamicTarget;
    if (t.kind === 'td') {
      setTdDraft((prev) => ({ ...prev, [t.field]: keyLabel }));
    } else if (t.kind === 'combo') {
      if (t.field === 'output') {
        setComboDraft((prev) => ({ ...prev, output: keyLabel }));
      } else {
        setComboDraft((prev) => {
          const next = [...prev.keys];
          next[t.keyIdx || 0] = keyLabel;
          return { ...prev, keys: next };
        });
      }
    } else if (t.kind === 'ko') {
      setKoDraft((prev) => ({ ...prev, [t.field]: keyLabel }));
    } else if (t.kind === 'ar') {
      setArDraft((prev) => ({ ...prev, [t.field]: keyLabel }));
    }
  }, [activeDynamicTarget]);

  const updateSvFromPaletteEvent = useCallback((ev) => {
    const el = paletteRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    const nextSat = Math.round(nx * 255);
    const nextVal = Math.round((1 - ny) * 255);
    setRgbState((prev) => ({ ...prev, sat: nextSat, brightness: nextVal }));
  }, []);

  const fileInputRef = useRef(null);

  const vidHex = `0x${(Number(summary.vendorId) || 0).toString(16).toUpperCase().padStart(4, '0')}`;
  const pidHex = `0x${(Number(summary.productId) || 0).toString(16).toUpperCase().padStart(4, '0')}`;

  const layerOptions = useMemo(() => {
    const count = Math.max(1, Math.min(16, Number(handshake.layerCount) || 4));
    return Array.from({ length: count }, (_, i) => i);
  }, [handshake.layerCount]);

  const handleRefreshHandshake = useCallback(async () => {
    if (!isLive) {
      setStatusMessage('当前为模拟预览模式，已显示 Vial v6 示例握手参数');
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const next = await proto.probeHandshake();
      setHandshake(next);
      setStatusMessage(
        next.isVial
          ? `握手成功：Vial v${next.vialProtocol} / VIA v${next.protocolVersion}`
          : `握手成功：VIA v${next.protocolVersion}`
      );
    } catch (err) {
      setStatusMessage(err?.message || String(err));
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice]);

  const handleReadMatrix = useCallback(async () => {
    if (!isLive) {
      setMatrixData(buildDemoMatrix(matrixDims.rows, matrixDims.cols));
      setStatusMessage(`已加载 Layer ${selectedLayer} 演示键码矩阵`);
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const data = await proto.readLayerMatrix(selectedLayer, matrixDims.rows, matrixDims.cols);
      setMatrixData(data);
      setStatusMessage(`已只读读取 Layer ${selectedLayer} (${matrixDims.rows}x${matrixDims.cols})`);
    } catch (err) {
      setStatusMessage(err?.message || String(err));
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice, selectedLayer, matrixDims]);

  const handleReadRgb = useCallback(async () => {
    if (!isLive) {
      setRgbState({ brightness: 180, effect: 12, speed: 128, hue: 140, sat: 255 });
      setStatusMessage('当前为模拟模式，展示示例 RGB Matrix 参数');
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const st = await proto.readRgbMatrixState();
      setRgbState(st);
      setStatusMessage('已刷新 QMK RGB Matrix 状态 (0x08)');
    } catch (err) {
      setStatusMessage(err?.message || String(err));
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice]);

  const handleWriteRgb = useCallback(
    async (saveToEeprom = false) => {
      const payload = {
        effect: rgbState.effect ?? 1,
        brightness: rgbState.brightness ?? 180,
        speed: rgbState.speed ?? 128,
        hue: rgbState.hue ?? 140,
        sat: rgbState.sat ?? 255,
        save: saveToEeprom,
      };
      if (!isLive) {
        setRgbState(payload);
        setStatusMessage(
          saveToEeprom
            ? '演示模式：已模拟保存 QMK RGB Matrix 到板载 (0x09)'
            : '演示模式：已模拟应用 QMK RGB Matrix 参数 (0x07)'
        );
        return;
      }
      setIsBusy(true);
      setStatusMessage('');
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        await proto.writeRgbMatrixState(payload);
        setStatusMessage(
          saveToEeprom
            ? '已应用并保存 RGB Matrix 参数到板载 EEPROM (0x07/0x09)'
            : '已应用 RGB Matrix 参数 (0x07)，如需断电保留请点击保存到板载'
        );
      } catch (err) {
        setStatusMessage(err?.message || 'RGB Matrix 写入失败');
      } finally {
        setIsBusy(false);
      }
    },
    [isLive, hidDevice, rgbState]
  );

  const handleImportViaJson = useCallback(async (ev) => {
    const file = ev.target?.files?.[0];
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const saved = saveViaDefinitionForVidPid(summary.vendorId, summary.productId, parsed);
      const info = saved?.summary || parseViaDefinitionSummary(parsed);
      setViaDefInfo(info);
      setDefSource('imported');
      setMatrixDims({ rows: info.rows, cols: info.cols });
      setStatusMessage(`已导入并缓存 VIA 定义：${info.name} (${info.rows}x${info.cols})`);
    } catch (err) {
      setStatusMessage(err?.message || 'VIA JSON 解析失败');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [summary.vendorId, summary.productId]);

  const handleLoadVialDefinition = useCallback(async () => {
    if (!isLive) {
      const demoDef = {
        name: 'CustomQMK 75 (Vial LZMA Demo)',
        vendorId: vidHex,
        productId: pidHex,
        matrix: { rows: 5, cols: 15 },
        lighting: 'qmk_rgb_matrix',
      };
      const saved = saveViaDefinitionForVidPid(summary.vendorId, summary.productId, demoDef);
      setViaDefInfo(saved?.summary || parseViaDefinitionSummary(demoDef));
      setDefSource('vial-lzma');
      setMatrixDims({ rows: 5, cols: 15 });
      setMatrixData(buildDemoMatrix(5, 15));
      setStatusMessage('演示模式：已加载并缓存 Vial 固件定义 (5x15)');
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const { rawDef, summary: info, compressedBytes } = await proto.readVialDefinition();
      saveViaDefinitionForVidPid(summary.vendorId, summary.productId, rawDef);
      setViaDefInfo(info);
      setDefSource('vial-lzma');
      setMatrixDims({ rows: info.rows, cols: info.cols });
      const data = await proto.readLayerMatrix(selectedLayer, info.rows, info.cols);
      setMatrixData(data);
      setStatusMessage(`已从固件解压 Vial 定义 (${compressedBytes}B LZMA)：${info.name} (${info.rows}x${info.cols})`);
    } catch (err) {
      setStatusMessage(err?.message || 'Vial 固件定义读取失败');
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice, vidHex, pidHex, summary.vendorId, summary.productId, selectedLayer]);

  const handleClearCachedDef = useCallback(() => {
    clearViaDefinitionForVidPid(summary.vendorId, summary.productId);
    setViaDefInfo(null);
    setDefSource('default');
    setStatusMessage('已清除本地缓存的 VIA/Vial 定义');
  }, [summary.vendorId, summary.productId]);

  const macroUsage = useMemo(() => {
    const count = macros.length || Number(handshake.macroCount) || 16;
    const size = Math.max(1, Number(macroBufferSize || handshake.macroBufferSize) || 512);
    return encodeViaMacroBuffer(macros, count, size);
  }, [macros, handshake.macroCount, handshake.macroBufferSize, macroBufferSize]);

  const syncTdDraftFromEntry = useCallback((entry) => {
    if (!entry) return;
    setTdDraft({
      onTap: decodeQmkKeycode(entry.onTap || 0),
      onHold: decodeQmkKeycode(entry.onHold || 0),
      onDoubleTap: decodeQmkKeycode(entry.onDoubleTap || 0),
      onTapHold: decodeQmkKeycode(entry.onTapHold || 0),
      tappingTerm: Number(entry.tappingTerm) || 200,
    });
  }, []);

  const syncComboDraftFromEntry = useCallback((entry) => {
    if (!entry) return;
    const keys = Array.isArray(entry.keys) ? entry.keys : [0, 0, 0, 0];
    setComboDraft({
      keys: [0, 1, 2, 3].map((i) => decodeQmkKeycode(keys[i] || 0)),
      output: decodeQmkKeycode(entry.output || 0),
    });
  }, []);

  const syncKoDraftFromEntry = useCallback((entry) => {
    if (!entry) return;
    setKoDraft({
      trigger: decodeQmkKeycode(entry.trigger || 0),
      replacement: decodeQmkKeycode(entry.replacement || 0),
      layersHex: `0x${((Number(entry.layers ?? 0xffff)) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`,
      triggerMods: Number(entry.triggerMods) || 0,
      negativeModMask: Number(entry.negativeModMask) || 0,
      suppressedMods: Number(entry.suppressedMods) || 0,
      options: Number(entry.options) || 0,
    });
  }, []);

  const syncArDraftFromEntry = useCallback((entry) => {
    if (!entry) return;
    setArDraft({
      keycode: decodeQmkKeycode(entry.keycode || 0),
      altKeycode: decodeQmkKeycode(entry.altKeycode || 0),
      allowedMods: Number(entry.allowedMods) || 0,
      options: Number(entry.options) || 0,
    });
  }, []);

  const handleReadMacros = useCallback(async () => {
    if (!isLive) {
      const demo = createDemoViaAdvancedData(
        handshake.macroCount || 16,
        handshake.macroBufferSize || 512
      );
      setMacros(demo.macros);
      setMacroBufferSize(demo.macroBufferSize);
      setStatusMessage(`演示模式：已加载 ${demo.macros.length} 个宏槽位 (${demo.usedBytes}/${demo.macroBufferSize}B)`);
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const res = await proto.readMacroBuffer({
        macroCount: handshake.macroCount,
        macroBufferSize: handshake.macroBufferSize,
      });
      setMacros(res.macros);
      setMacroBufferSize(res.bufferSize);
      setStatusMessage(`已读取宏缓冲 (0x0E)：${res.usedBytes}/${res.bufferSize} 字节`);
    } catch (err) {
      setStatusMessage(err?.message || '读取宏缓冲失败');
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice, handshake.macroCount, handshake.macroBufferSize]);

  const handleWriteMacros = useCallback(async () => {
    const count = macros.length || handshake.macroCount || 16;
    const bufSize = macroBufferSize || handshake.macroBufferSize || 512;
    const encoded = encodeViaMacroBuffer(macros, count, bufSize);
    if (encoded.overflow) {
      setStatusMessage(`宏缓冲超出上限 (${encoded.usedBytes}/${encoded.bufferSize}B)，请删减部分步骤`);
      return;
    }
    if (!isLive) {
      setStatusMessage(`演示模式：宏缓冲编码校验通过 (${encoded.usedBytes}/${encoded.bufferSize}B)`);
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const res = await proto.writeMacroBuffer(macros, {
        macroCount: count,
        macroBufferSize: bufSize,
      });
      setStatusMessage(`已写入宏缓冲 (0x0F)：${res.usedBytes}/${res.bufferSize} 字节`);
    } catch (err) {
      setStatusMessage(err?.message || '写入宏缓冲失败');
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice, macros, macroBufferSize, handshake.macroCount, handshake.macroBufferSize]);

  const handleUpdateMacroAction = useCallback((actionIdx, patch) => {
    setMacros((prev) =>
      prev.map((actions, idx) =>
        idx !== selectedMacroIdx
          ? actions
          : actions.map((act, aIdx) => (aIdx === actionIdx ? { ...act, ...patch } : act))
      )
    );
  }, [selectedMacroIdx]);

  const handleMoveMacroAction = useCallback((actionIdx, dir) => {
    setMacros((prev) =>
      prev.map((actions, idx) => {
        if (idx !== selectedMacroIdx) return actions;
        const target = actionIdx + dir;
        if (target < 0 || target >= actions.length) return actions;
        const copy = [...actions];
        const tmp = copy[actionIdx];
        copy[actionIdx] = copy[target];
        copy[target] = tmp;
        return copy;
      })
    );
  }, [selectedMacroIdx]);

  const handleDeleteMacroAction = useCallback((actionIdx) => {
    setMacros((prev) =>
      prev.map((actions, idx) =>
        idx !== selectedMacroIdx ? actions : actions.filter((_, aIdx) => aIdx !== actionIdx)
      )
    );
  }, [selectedMacroIdx]);

  const handleAddMacroAction = useCallback((type) => {
    const newAction =
      type === 'text'
        ? { type: 'text', value: '' }
        : type === 'delay'
          ? { type: 'delay', ms: 50 }
          : { type, keycode: 0x0004 };
    setMacros((prev) => {
      const base = prev.length > 0 ? prev : Array.from({ length: handshake.macroCount || 16 }, () => []);
      return base.map((actions, idx) => (idx === selectedMacroIdx ? [...actions, newAction] : actions));
    });
  }, [selectedMacroIdx, handshake.macroCount]);

  const defaultPhysicalLayout = useMemo(() => {
    const parsed = parseKleKeymapLayout(DEFAULT_ANSI_65_KLE_LAYOUT);
    return parsed
      ? { ...parsed, formFactor: 'ansi65', label: '65% ANSI (68键)', source: 'default' }
      : null;
  }, []);

  const activePhysicalLayout = useMemo(() => {
    if (viaDefInfo?.physicalLayout) {
      return {
        ...viaDefInfo.physicalLayout,
        label: viaDefInfo.name || '已导入 KLE 定义',
        source: defSource,
      };
    }
    if (layoutOverride !== 'auto') {
      const preset = getViaPresetPhysicalLayout(layoutOverride);
      if (preset) return preset;
    }
    if (matrixData.length > 0) {
      const inferred = inferViaPhysicalLayout(matrixData, matrixDims.rows, matrixDims.cols);
      if (inferred) return inferred;
    }
    return summary.isMock ? defaultPhysicalLayout : null;
  }, [viaDefInfo, defSource, layoutOverride, matrixData, matrixDims, summary.isMock, defaultPhysicalLayout]);

  const activeKeyCount = useMemo(() => {
    if (activePhysicalLayout?.keys?.length) return activePhysicalLayout.keys.length;
    return Math.max(0, matrixDims.rows * matrixDims.cols);
  }, [activePhysicalLayout, matrixDims]);

  const lightingSubTabs = useMemo(() => {
    const raw = Array.isArray(featureSlots?.subTabs)
      ? featureSlots.subTabs
      : Array.isArray(featureSlots?.['device.lighting.subtab'])
        ? featureSlots['device.lighting.subtab']
        : [];
    return raw.filter((item) => item && item.Component);
  }, [featureSlots]);

  const handleAddMacroPresetShortcut = useCallback((steps) => {
    setMacros((prev) => {
      const base = prev.length > 0 ? prev : Array.from({ length: handshake.macroCount || 16 }, () => []);
      return base.map((actions, idx) => (idx === selectedMacroIdx ? [...actions, ...steps] : actions));
    });
  }, [selectedMacroIdx, handshake.macroCount]);

  const handleClearCurrentMacro = useCallback(() => {
    setMacros((prev) => prev.map((actions, idx) => (idx === selectedMacroIdx ? [] : actions)));
  }, [selectedMacroIdx]);

  const handleReadVialDynamic = useCallback(async () => {
    if (!handshake.isVial) {
      setStatusMessage('当前设备为标准 VIA 固件，不支持 Vial 动态条目');
      return;
    }
    if (!isLive) {
      const demo = createDemoViaAdvancedData(
        handshake.macroCount || 16,
        handshake.macroBufferSize || 512
      );
      setDynamicCounts(demo.counts);
      setTapDances(demo.tapDances);
      setCombos(demo.combos);
      setKeyOverrides(demo.keyOverrides);
      setAltRepeatKeys(demo.altRepeatKeys);
      syncTdDraftFromEntry(demo.tapDances[selectedTdIdx] || demo.tapDances[0]);
      syncComboDraftFromEntry(demo.combos[selectedComboIdx] || demo.combos[0]);
      syncKoDraftFromEntry(demo.keyOverrides[selectedKoIdx] || demo.keyOverrides[0]);
      syncArDraftFromEntry(demo.altRepeatKeys[selectedArIdx] || demo.altRepeatKeys[0]);
      setStatusMessage(
        `演示模式：已加载 TD x${demo.tapDances.length} · Combo x${demo.combos.length} · KO x${demo.keyOverrides.length} · AR x${demo.altRepeatKeys.length}`
      );
      return;
    }
    setIsBusy(true);
    setStatusMessage('');
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      const res = await proto.loadVialDynamicEntries();
      setDynamicCounts(res.counts);
      setTapDances(res.tapDances);
      setCombos(res.combos);
      setKeyOverrides(res.keyOverrides || []);
      setAltRepeatKeys(res.altRepeatKeys || []);
      if (res.tapDances[selectedTdIdx]) syncTdDraftFromEntry(res.tapDances[selectedTdIdx]);
      else if (res.tapDances[0]) syncTdDraftFromEntry(res.tapDances[0]);
      if (res.combos[selectedComboIdx]) syncComboDraftFromEntry(res.combos[selectedComboIdx]);
      else if (res.combos[0]) syncComboDraftFromEntry(res.combos[0]);
      if (res.keyOverrides?.[selectedKoIdx]) syncKoDraftFromEntry(res.keyOverrides[selectedKoIdx]);
      else if (res.keyOverrides?.[0]) syncKoDraftFromEntry(res.keyOverrides[0]);
      if (res.altRepeatKeys?.[selectedArIdx]) syncArDraftFromEntry(res.altRepeatKeys[selectedArIdx]);
      else if (res.altRepeatKeys?.[0]) syncArDraftFromEntry(res.altRepeatKeys[0]);
      setStatusMessage(
        `已读取 Vial 动态条目：TD x${res.tapDances.length} · Combo x${res.combos.length} · KO x${(res.keyOverrides || []).length} · AR x${(res.altRepeatKeys || []).length}`
      );
    } catch (err) {
      setStatusMessage(err?.message || '读取 Vial 动态条目失败');
    } finally {
      setIsBusy(false);
    }
  }, [
    handshake.isVial,
    handshake.macroCount,
    handshake.macroBufferSize,
    isLive,
    hidDevice,
    selectedTdIdx,
    selectedComboIdx,
    selectedKoIdx,
    selectedArIdx,
    syncTdDraftFromEntry,
    syncComboDraftFromEntry,
    syncKoDraftFromEntry,
    syncArDraftFromEntry,
  ]);

  const handleSaveTapDance = useCallback(async () => {
    let entry;
    try {
      entry = {
        index: selectedTdIdx,
        onTap: encodeQmkKeycode(tdDraft.onTap || 'NO'),
        onHold: encodeQmkKeycode(tdDraft.onHold || 'NO'),
        onDoubleTap: encodeQmkKeycode(tdDraft.onDoubleTap || 'NO'),
        onTapHold: encodeQmkKeycode(tdDraft.onTapHold || 'NO'),
        tappingTerm: Math.max(0, Math.min(2000, Math.round(Number(tdDraft.tappingTerm) || 200))),
      };
    } catch (err) {
      setStatusMessage(err?.message || 'Tap Dance 键码解析失败');
      return;
    }

    if (isLive) {
      setIsBusy(true);
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        await proto.writeTapDanceEntry(selectedTdIdx, entry);
      } catch (err) {
        setStatusMessage(err?.message || 'Tap Dance 写入失败');
        setIsBusy(false);
        return;
      } finally {
        setIsBusy(false);
      }
    }

    setTapDances((prev) =>
      prev.map((item, idx) => (idx === selectedTdIdx ? entry : item))
    );
    setStatusMessage(`${isLive ? '已写入' : '演示已更新'} TD(${selectedTdIdx})`);
  }, [selectedTdIdx, tdDraft, isLive, hidDevice]);

  const handleSaveCombo = useCallback(async () => {
    let entry;
    try {
      entry = {
        index: selectedComboIdx,
        keys: [0, 1, 2, 3].map((i) => encodeQmkKeycode(comboDraft.keys[i] || 'NO')),
        output: encodeQmkKeycode(comboDraft.output || 'NO'),
      };
    } catch (err) {
      setStatusMessage(err?.message || 'Combo 键码解析失败');
      return;
    }

    if (isLive) {
      setIsBusy(true);
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        await proto.writeComboEntry(selectedComboIdx, entry);
      } catch (err) {
        setStatusMessage(err?.message || 'Combo 写入失败');
        setIsBusy(false);
        return;
      } finally {
        setIsBusy(false);
      }
    }

    setCombos((prev) =>
      prev.map((item, idx) => (idx === selectedComboIdx ? entry : item))
    );
    setStatusMessage(`${isLive ? '已写入' : '演示已更新'} Combo ${selectedComboIdx}`);
  }, [selectedComboIdx, comboDraft, isLive, hidDevice]);

  const handleSaveKeyOverride = useCallback(async () => {
    let entry;
    try {
      const layersVal = parseInt(String(koDraft.layersHex || '0xFFFF').replace(/^0x/i, ''), 16);
      entry = {
        index: selectedKoIdx,
        trigger: encodeQmkKeycode(koDraft.trigger || 'NO'),
        replacement: encodeQmkKeycode(koDraft.replacement || 'NO'),
        layers: Number.isFinite(layersVal) ? (layersVal & 0xffff) : 0xffff,
        triggerMods: (Number(koDraft.triggerMods) || 0) & 0xff,
        negativeModMask: (Number(koDraft.negativeModMask) || 0) & 0xff,
        suppressedMods: (Number(koDraft.suppressedMods) || 0) & 0xff,
        options: (Number(koDraft.options) || 0) & 0xff,
      };
    } catch (err) {
      setStatusMessage(err?.message || 'Key Override 参数解析失败');
      return;
    }

    if (isLive) {
      setIsBusy(true);
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        await proto.writeKeyOverrideEntry(selectedKoIdx, entry);
      } catch (err) {
        setStatusMessage(err?.message || 'Key Override 写入失败');
        setIsBusy(false);
        return;
      } finally {
        setIsBusy(false);
      }
    }

    setKeyOverrides((prev) =>
      prev.map((item, idx) => (idx === selectedKoIdx ? entry : item))
    );
    setStatusMessage(`${isLive ? '已写入' : '演示已更新'} Key Override #${selectedKoIdx}`);
  }, [selectedKoIdx, koDraft, isLive, hidDevice]);

  const handleSaveAltRepeat = useCallback(async () => {
    let entry;
    try {
      entry = {
        index: selectedArIdx,
        keycode: encodeQmkKeycode(arDraft.keycode || 'NO'),
        altKeycode: encodeQmkKeycode(arDraft.altKeycode || 'NO'),
        allowedMods: (Number(arDraft.allowedMods) || 0) & 0xff,
        options: (Number(arDraft.options) || 0) & 0xff,
      };
    } catch (err) {
      setStatusMessage(err?.message || 'Alt Repeat Key 参数解析失败');
      return;
    }

    if (isLive) {
      setIsBusy(true);
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        await proto.writeAltRepeatKeyEntry(selectedArIdx, entry);
      } catch (err) {
        setStatusMessage(err?.message || 'Alt Repeat Key 写入失败');
        setIsBusy(false);
        return;
      } finally {
        setIsBusy(false);
      }
    }

    setAltRepeatKeys((prev) =>
      prev.map((item, idx) => (idx === selectedArIdx ? entry : item))
    );
    setStatusMessage(`${isLive ? '已写入' : '演示已更新'} Alt Repeat #${selectedArIdx}`);
  }, [selectedArIdx, arDraft, isLive, hidDevice]);

  const handleApplyKeycode = useCallback(
    async (inputCode) => {
      if (!selectedCell) {
        setStatusMessage('请先在矩阵中点击需要修改的键位');
        return;
      }
      let nextKc;
      try {
        nextKc = encodeQmkKeycode(inputCode);
      } catch (err) {
        setStatusMessage(err?.message || '无效的 QMK 键码');
        return;
      }
      const nextLabel = decodeQmkKeycode(nextKc);
      if (isLive) {
        setIsBusy(true);
        try {
          const proto = getOrCreateViaProtocol(hidDevice);
          await proto.writeKeycode(selectedLayer, selectedCell.row, selectedCell.col, nextKc);
        } catch (err) {
          setStatusMessage(err?.message || '写入键码失败');
          setIsBusy(false);
          return;
        } finally {
          setIsBusy(false);
        }
      }
      setMatrixData((prev) =>
        prev.map((row, rIdx) =>
          rIdx !== selectedCell.row
            ? row
            : row.map((cell) =>
                cell.col === selectedCell.col
                  ? { ...cell, keycode: nextKc, label: nextLabel }
                  : cell
              )
        )
      );
      setSelectedCell((prev) => (prev ? { ...prev, keycode: nextKc, label: nextLabel } : prev));
      setCustomKeyInput(`0x${nextKc.toString(16).toUpperCase().padStart(4, '0')}`);
      setStatusMessage(
        `${isLive ? '已写入' : '演示已更新'} L${selectedLayer} [${selectedCell.row},${selectedCell.col}] -> ${nextLabel} (0x${nextKc.toString(16).toUpperCase().padStart(4, '0')})`
      );
    },
    [selectedCell, isLive, hidDevice, selectedLayer]
  );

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

  const handleSaveQmkSettings = useCallback(async () => {
    if (!isLive) {
      setQmkSavedSnapshot({ ...qmkSettings });
      setStatusMessage('演示已保存 QMK 设置至模拟快照');
      return;
    }
    setIsBusy(true);
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      for (const [k, v] of Object.entries(qmkSettings)) {
        const qsid = Number(k);
        const width = QMK_QSID_WIDTH_MAP[qsid];
        if (!width) continue;
        if ((Number(v) || 0) !== (Number(qmkSavedSnapshot[qsid]) || 0)) {
          await proto.writeQmkSetting(qsid, v, width);
        }
      }
      setQmkSavedSnapshot({ ...qmkSettings });
      setStatusMessage('已将 QMK 设置写入键盘 EEPROM');
    } catch (err) {
      setStatusMessage(err?.message || '写入 QMK 设置失败');
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice, qmkSettings, qmkSavedSnapshot]);

  const handleResetQmkSettings = useCallback(async () => {
    if (!isLive) {
      const defaults = createDemoQmkSettingsState();
      setQmkSettings(defaults);
      setQmkSavedSnapshot(defaults);
      setStatusMessage('演示已将 QMK 设置重置为默认值');
      return;
    }
    setIsBusy(true);
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      await proto.resetQmkSettings();
      const loaded = await proto.readAllQmkSettings();
      setSupportedQsids(loaded.supportedQsids);
      setQmkSettings(loaded.values);
      setQmkSavedSnapshot(loaded.values);
      setStatusMessage('已重置并重新读取 QMK 固件设置');
    } catch (err) {
      setStatusMessage(err?.message || '重置 QMK 设置失败');
    } finally {
      setIsBusy(false);
    }
  }, [isLive, hidDevice]);

  useEffect(() => {
    if (activeTab !== 'qmk_settings' || !isLive || !handshake.isVial) return;
    if (Object.keys(qmkSavedSnapshot).length > 0) return;
    let cancelled = false;
    (async () => {
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        const loaded = await proto.readAllQmkSettings();
        if (!cancelled) {
          setSupportedQsids(loaded.supportedQsids);
          setQmkSettings(loaded.values);
          setQmkSavedSnapshot(loaded.values);
        }
      } catch (err) {
        if (!cancelled) setStatusMessage(err?.message || '读取 QMK 设置失败');
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, isLive, handshake.isVial, hidDevice, qmkSavedSnapshot]);

  // ── 开关矩阵测试生命周期（严格遵循后台零空载原则：切页/停止/卸载立即释放轮询） ──
  const DEMO_CODE_TO_POS = useMemo(
    () => ({
      Escape: '0,0', Digit1: '0,1', Digit2: '0,2', Digit3: '0,3', Digit4: '0,4',
      Digit5: '0,5', Digit6: '0,6', Digit7: '0,7', Digit8: '0,8', Digit9: '0,9',
      Digit0: '0,10', Minus: '0,11', Equal: '0,12', Backspace: '0,13', Home: '0,14',
      Tab: '1,0', KeyQ: '1,1', KeyW: '1,2', KeyE: '1,3', KeyR: '1,4',
      KeyT: '1,5', KeyY: '1,6', KeyU: '1,7', KeyI: '1,8', KeyO: '1,9',
      KeyP: '1,10', BracketLeft: '1,11', BracketRight: '1,12', Backslash: '1,13', PageUp: '1,14',
      CapsLock: '2,0', KeyA: '2,1', KeyS: '2,2', KeyD: '2,3', KeyF: '2,4',
      KeyG: '2,5', KeyH: '2,6', KeyJ: '2,7', KeyK: '2,8', KeyL: '2,9',
      Semicolon: '2,10', Quote: '2,11', Enter: '2,13', PageDown: '2,14',
      ShiftLeft: '3,0', KeyZ: '3,2', KeyX: '3,3', KeyC: '3,4', KeyV: '3,5',
      KeyB: '3,6', KeyN: '3,7', KeyM: '3,8', Comma: '3,9', Period: '3,10',
      Slash: '3,11', ShiftRight: '3,12', ArrowUp: '3,13', End: '3,14',
      ControlLeft: '4,0', MetaLeft: '4,1', AltLeft: '4,2', Space: '4,5',
      AltRight: '4,8', ContextMenu: '4,9', ControlRight: '4,10',
      ArrowLeft: '4,11', ArrowDown: '4,12', ArrowRight: '4,13',
    }),
    []
  );

  const recordMatrixPress = useCallback(
    (keysIterable) => {
      const list = Array.from(keysIterable);
      if (list.length === 0) return;
      setTestedKeySet((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const k of list) {
          if (!next.has(k)) {
            next.add(k);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setMatrixTestEvents((prev) => {
        const added = list.map((pos) => {
          const [r, c] = pos.split(',').map(Number);
          const cell = matrixData?.[r]?.[c];
          return {
            id: `${Date.now()}-${pos}-${Math.random().toString(36).slice(2, 5)}`,
            pos,
            label: cell?.label || `[${pos}]`,
          };
        });
        return [...added, ...prev].slice(0, 14);
      });
    },
    [matrixData]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (matrixPollTimerRef.current) {
        clearTimeout(matrixPollTimerRef.current);
        matrixPollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'matrix_test' && isMatrixTesting) {
      setIsMatrixTesting(false);
      setActiveKeySet(new Set());
    }
  }, [activeTab, isMatrixTesting]);

  useEffect(() => {
    if (activeTab !== 'matrix_test' || !isMatrixTesting || !isLive || !hidDevice) return undefined;
    let cancelled = false;
    setMatrixTestError('');

    const pollOnce = async () => {
      if (cancelled || !isMountedRef.current) return;
      try {
        const proto = getOrCreateViaProtocol(hidDevice);
        const pressed = await proto.readSwitchMatrixState(matrixDims.rows, matrixDims.cols);
        if (cancelled || !isMountedRef.current) return;
        setActiveKeySet(pressed);
        if (pressed.size > 0) recordMatrixPress(pressed);
      } catch (err) {
        if (!cancelled && isMountedRef.current) {
          setMatrixTestError(err?.message || '读取矩阵通断状态失败');
          setIsMatrixTesting(false);
        }
        return;
      }
      if (!cancelled && isMountedRef.current) {
        matrixPollTimerRef.current = setTimeout(pollOnce, 45);
      }
    };

    pollOnce();
    return () => {
      cancelled = true;
      if (matrixPollTimerRef.current) {
        clearTimeout(matrixPollTimerRef.current);
        matrixPollTimerRef.current = null;
      }
      setActiveKeySet(new Set());
    };
  }, [activeTab, isMatrixTesting, isLive, hidDevice, matrixDims.rows, matrixDims.cols, recordMatrixPress]);

  useEffect(() => {
    if (activeTab !== 'matrix_test' || !isMatrixTesting || isLive || typeof window === 'undefined') {
      return undefined;
    }
    const onDown = (e) => {
      const pos = DEMO_CODE_TO_POS[e.code];
      if (!pos) return;
      e.preventDefault();
      setActiveKeySet((prev) => {
        const next = new Set(prev);
        next.add(pos);
        return next;
      });
      recordMatrixPress([pos]);
    };
    const onUp = (e) => {
      const pos = DEMO_CODE_TO_POS[e.code];
      if (!pos) return;
      setActiveKeySet((prev) => {
        const next = new Set(prev);
        next.delete(pos);
        return next;
      });
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      setActiveKeySet(new Set());
    };
  }, [activeTab, isMatrixTesting, isLive, DEMO_CODE_TO_POS, recordMatrixPress]);

  const handleClearMatrixTest = useCallback(() => {
    setTestedKeySet(new Set());
    setActiveKeySet(new Set());
    setMatrixTestEvents([]);
    setMatrixTestError('');
  }, []);

  const handleMockMatrixKeyClick = useCallback(
    (cell) => {
      if (!isMatrixTesting || isLive) return;
      const pos = `${cell.row},${cell.col}`;
      setActiveKeySet(new Set([pos]));
      recordMatrixPress([pos]);
      setTimeout(() => {
        if (isMountedRef.current) {
          setActiveKeySet((prev) => {
            const next = new Set(prev);
            next.delete(pos);
            return next;
          });
        }
      }, 220);
    },
    [isMatrixTesting, isLive, recordMatrixPress]
  );

  // ── 星闪公共 104 键选键底座分类字典 ──
  const viaPickerCategories = useMemo(
    () => [
      { value: 'basic', label: '基础' },
      { value: 'special', label: '特殊' },
      { value: 'media', label: '多媒体' },
      { value: 'lighting', label: '灯效' },
      { value: 'layer', label: '层切换' },
      { value: 'macro', label: '宏' },
      ...(handshake.isVial ? [{ value: 'vial', label: 'Vial' }] : []),
    ],
    [handshake.isVial]
  );

  useEffect(() => {
    if (pickerCategory === 'vial' && !handshake.isVial) {
      setPickerCategory('basic');
    }
  }, [pickerCategory, handshake.isVial]);

  const viaPickerItems = useMemo(() => {
    const macroTotal = Math.max(8, Math.min(32, Number(handshake.macroCount) || 16));
    const macroCodes = Array.from({ length: macroTotal }, (_, i) => `M${i}`);
    const tdTotal = Math.max(8, Math.min(32, Number(dynamicCounts.tapDanceCount) || 8));
    const vialCodes = [
      ...Array.from({ length: tdTotal }, (_, i) => `TD(${i})`),
      'REP',
      'AREP',
    ];
    return {
      special: ['NO', 'TRNS', 'Esc', 'Ent', 'Bksp', 'Tab', 'Spc', 'Caps', 'Ins', 'Del', 'Home', 'End', 'PgUp', 'PgDn', 'PrSc', 'ScLk', 'Paus', 'App'].map(
        (code) => ({ id: code, label: code, code, desc: `写入 ${code}` })
      ),
      media: ['Mute', 'Vol-', 'Vol+', 'Prev', 'Play', 'Next'].map(
        (code) => ({ id: code, label: code, code, desc: `媒体键 ${code}` })
      ),
      lighting: ['RGBTog', 'RGBMod', 'RGBHui', 'RGBSai', 'RGBVai', 'RGBSpi'].map(
        (code) => ({ id: code, label: code, code, desc: `RGB 控制 ${code}` })
      ),
      layer: ['MO(0)', 'MO(1)', 'MO(2)', 'MO(3)', 'TG(0)', 'TG(1)', 'TG(2)', 'TG(3)', 'LT(1,Spc)', 'LT(2,Ent)'].map(
        (code) => ({ id: code, label: code, code, desc: `层切换 ${code}` })
      ),
      macro: macroCodes.map((code) => ({ id: code, label: code, code, desc: `宏槽位 ${code}` })),
      vial: vialCodes.map((code) => ({
        id: code,
        label: code,
        code,
        desc: code.startsWith('TD(') ? `Vial 点按/长按 ${code}` : `Vial 重复键 ${code}`,
      })),
    };
  }, [handshake.macroCount, dynamicCounts.tapDanceCount]);

  const navItems = [
    { id: 'matrix', label: '层矩阵与改键', icon: Grid },
    { id: 'rgb', label: 'RGB Matrix 灯效', icon: Sparkles },
    { id: 'macros', label: '宏指令', icon: Terminal },
    ...(handshake.isVial
      ? [{ id: 'qmk_settings', label: 'QMK 设置', icon: Sliders }]
      : []),
    { id: 'vial_dynamic', label: 'Vial 高级动态键', icon: Layers },
    { id: 'matrix_test', label: '矩阵测试', icon: Activity },
    { id: 'info', label: '固件与协议信息', icon: Cpu },
  ];

  const showKeyboardStage = ['matrix', 'rgb', 'matrix_test'].includes(activeTab);
  const deviceTitle = summary.displayName || viaDefInfo?.name || 'VIA / Vial 键盘';

  const curHue = rgbState.hue ?? 140;
  const curSat = rgbState.sat ?? 255;
  const curVal = rgbState.brightness ?? 180;
  const curEffect = rgbState.effect ?? 12;
  const curSpeed = rgbState.speed ?? 128;
  const rgbPreviewObj = qmkHsvToRgb(curHue, curSat, curVal);
  const rgbPreviewColor = `rgb(${rgbPreviewObj.r}, ${rgbPreviewObj.g}, ${rgbPreviewObj.b})`;
  const rgbPreviewHex = `#${rgbPreviewObj.r.toString(16).padStart(2, '0')}${rgbPreviewObj.g.toString(16).padStart(2, '0')}${rgbPreviewObj.b.toString(16).padStart(2, '0')}`.toUpperCase();
  const hueDeg = Math.round((curHue / 255) * 360);
  const pickerX = Math.max(0, Math.min(100, (curSat / 255) * 100));
  const pickerY = Math.max(0, Math.min(100, (1 - curVal / 255) * 100));
  const activeGifSubTab = lightingSubTabs[0] || null;
  const showingGifSubTab = Boolean(activeGifSubTab && rgbSubTab === 'gif');
  const rgbColorPresets = [
    { label: '紫罗兰', hue: 198, sat: 255 },
    { label: '玫粉', hue: 235, sat: 245 },
    { label: '正红', hue: 0, sat: 255 },
    { label: '暖橙', hue: 22, sat: 255 },
    { label: '明黄', hue: 42, sat: 255 },
    { label: '翠绿', hue: 85, sat: 255 },
    { label: '晴蓝', hue: 145, sat: 255 },
    { label: '纯白', hue: 0, sat: 0 },
  ];

  const effectAccentGradient = (id) => {
    if (id === 0) return 'linear-gradient(90deg, var(--border-hairline), var(--border-hairline))';
    const hueA = (id * 29) % 360;
    const hueB = (hueA + 68) % 360;
    return `linear-gradient(90deg, hsl(${hueA}, 85%, 56%), hsl(${hueB}, 85%, 56%))`;
  };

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
        data-testid="via-keyboard-workspace"
        className="app-body relative z-10 h-full w-full"
        style={{ color: 'var(--text-primary)' }}
      >
        {/* 左侧同心悬浮导航栏（与星闪/迈从统一基座） */}
        <aside
          data-glass="panel"
          className="sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer"
        >
          <div
            data-glass="subcard"
            className="device-card af-lg-subcard !h-auto !justify-start !overflow-visible z-30 p-3 rounded-[var(--radius-in-panel-12)] relative mb-3 theme-component-layer !cursor-default"
            style={{ borderRadius: 'var(--radius-in-panel-12, 10px)' }}
          >
            <div className="flex items-start justify-between w-full mb-1.5 gap-1.5">
              <div className="min-w-0">
                <span
                  className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] truncate block font-title"
                  title={deviceTitle}
                >
                  {deviceTitle}
                </span>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <Badge variant="accent" size="sm">
                    {handshake.isVial
                      ? `VIAL v${handshake.vialProtocol}`
                      : `VIA v${handshake.protocolVersion || '?'}`}
                  </Badge>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    v0.4.0
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-[var(--radius-control,8px)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                <Grid className="w-3.5 h-3.5" strokeWidth={1.85} />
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
              <span className="font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-semibold text-[var(--text-secondary)] shrink-0">
                {handshake.layerCount || 0} 层
              </span>
            </div>

            <div className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] gap-1.5">
              <span className="font-mono text-[var(--text-secondary)] truncate">
                {vidHex}:{pidHex}
              </span>
              <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                Raw HID
              </span>
            </div>
          </div>

          <div className="sidebar-scroll">
            <div className="nav-group">
              <div className="nav-group-title">功能配置</div>
              <div className="nav-list">
                {navItems.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-tab={tab.id}
                      data-active={active ? 'true' : 'false'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                        setActiveTab(tab.id);
                      }}
                      className={`nav-item af-sidebar-item af-press sidebar-slide ${
                        active ? 'active' : ''
                      }`}
                    >
                      <span className="nav-icon">
                        <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text">{tab.label}</span>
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

          <div className="sidebar-footer pt-2 flex flex-col gap-1.5">
            {statusMessage && (
              <div
                title={statusMessage}
                className="px-2 py-1 text-[10.5px] truncate border"
                style={{
                  background: 'var(--surface-elevated)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control-inner, 8px)',
                  color: 'var(--text-muted)',
                }}
              >
                {statusMessage}
              </div>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRefreshHandshake}
              className="ghost-button af-press !h-9 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
              <span>重新握手</span>
            </button>
          </div>
        </aside>

        {/* 右侧主工作区：严格对齐星闪 5:5 常驻键盘舞台 + .af-page-spring-rise 底部面板 */}
        <main className="app-content theme-page-layer !overflow-hidden">
          {showKeyboardStage && (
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
                      <span>
                        {activeTab === 'rgb'
                          ? 'RGB Matrix 灯光设置'
                          : activeTab === 'matrix_test'
                            ? '开关矩阵实时测试'
                            : '按键改键设置'}
                      </span>
                    </span>

                    {activeTab === 'matrix' && (
                      <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-[var(--radius-pill,9999px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                        {selectedCell
                          ? `已选中: L${selectedLayer} [${selectedCell.row},${selectedCell.col}] ${selectedCell.label}`
                          : '未选中按键'}
                      </span>
                    )}
                    {activeTab === 'rgb' && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-[var(--radius-pill,9999px)] border border-[var(--accent-color)]/25 bg-[var(--accent-soft)] text-[var(--accent-color)]">
                        主键盘背光 · RGB Matrix (#{curEffect})
                      </span>
                    )}
                    {activeTab === 'matrix_test' && (
                      <Badge variant={isMatrixTesting ? 'success' : 'neutral'} size="sm" className="font-mono tabular-nums">
                        {isMatrixTesting ? '检测中' : '待机'} · {testedKeySet.size} / {activeKeyCount} 键
                      </Badge>
                    )}

                    {activePhysicalLayout?.source === 'auto-detected' && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        自动识别: {activePhysicalLayout.label}
                      </Badge>
                    )}
                    {viaDefInfo && activePhysicalLayout?.source !== 'auto-detected' && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        {defSource === 'vial-lzma' ? 'Vial LZMA' : 'VIA JSON'}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={handleImportViaJson}
                    />
                    {activeTab === 'matrix' && activePhysicalLayout && (
                      <div
                        className="inline-flex items-center p-0.5 border gap-0.5"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 9px)',
                        }}
                      >
                        {[
                          { id: 'physical', label: '物理配列' },
                          { id: 'matrix', label: '原始矩阵' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMatrixViewMode(m.id)}
                            className="px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                            style={{
                              borderRadius: '6px',
                              background: matrixViewMode === m.id ? 'var(--accent-color)' : 'transparent',
                              color: matrixViewMode === m.id ? 'var(--accent-text)' : 'var(--text-secondary)',
                            }}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    )}
                    {activeTab === 'matrix' && !viaDefInfo && (
                      <div className="hidden xl:inline-flex items-center gap-0.5 p-0.5 border rounded-[var(--radius-control,9px)] bg-[var(--surface-elevated)] border-[var(--border-hairline)]">
                        {VIA_LAYOUT_PRESETS.slice(0, 4).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setLayoutOverride(p.id)}
                            className="px-1.5 py-0.5 text-[10.5px] font-medium rounded-[5px] cursor-pointer"
                            style={{
                              background: layoutOverride === p.id ? 'var(--accent-soft)' : 'transparent',
                              color: layoutOverride === p.id ? 'var(--accent-color)' : 'var(--text-muted)',
                            }}
                            title={`切换为 ${p.label}`}
                          >
                            {p.id === 'auto' ? '自动' : p.id.replace('ansi', '') + '%'}
                          </button>
                        ))}
                      </div>
                    )}
                    {activeTab === 'matrix' && handshake.isVial && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleLoadVialDefinition}
                        className="af-press px-2 py-1 text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 8px)',
                          color: 'var(--text-primary)',
                        }}
                        title="从固件解压读取 Vial LZMA 物理配列定义"
                      >
                        <Cpu className="w-3 h-3" />
                        <span>Vial 定义</span>
                      </button>
                    )}
                    {activeTab === 'matrix' && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="af-press px-2 py-1 text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 8px)',
                          color: 'var(--text-primary)',
                        }}
                        title="导入厂商提供的 VIA JSON 配列定义"
                      >
                        <Upload className="w-3 h-3" />
                        <span>导入 JSON</span>
                      </button>
                    )}
                    {activeTab === 'matrix' && viaDefInfo && (
                      <button
                        type="button"
                        onClick={handleClearCachedDef}
                        title={`当前定义来源：${defSource}，点击清除本地缓存`}
                        className="af-press p-1 border cursor-pointer"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 8px)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 紧凑顶部提醒条（仅在锁定态或自动检测提示时占 1 行） */}
                {isLive && handshake.isVial && !handshake.unlockStatus?.unlocked && (
                  <div className="mb-1.5 px-2.5 py-1 border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 rounded-[var(--radius-control,8px)] text-[11px] flex items-center gap-1.5 shrink-0">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">当前 Vial 键盘处于锁定态，部分固件写入键位前需按机身物理组合键解锁。</span>
                  </div>
                )}
                {!(isLive && handshake.isVial && !handshake.unlockStatus?.unlocked) &&
                  activeTab === 'matrix' &&
                  activePhysicalLayout?.source === 'auto-detected' &&
                  !summary.isMock && (
                    <div className="mb-1.5 px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] rounded-[var(--radius-control,8px)] text-[11px] flex items-center justify-between gap-2 shrink-0">
                      <span className="truncate">
                        已根据矩阵键位自动识别为 {activePhysicalLayout.label}；如需厂商精确键帽位置，可点击右上角「导入 JSON」。
                      </span>
                    </div>
                  )}

                {/* 中央常驻自适应键盘画布（切页保持挂载，不重新卸载闪烁） */}
                <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
                  {matrixData.length === 0 ? (
                    <div
                      className="w-full h-full flex items-center justify-center text-xs border border-dashed"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        borderRadius: 'var(--radius-control, 10px)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      点击右侧「读取当前层」通过 Raw HID 0x12 / 0x04 读取矩阵键码。
                    </div>
                  ) : activeTab === 'matrix' && matrixViewMode === 'matrix' ? (
                    <div
                      className="w-full h-full overflow-auto custom-scrollbar p-2.5 border rounded-[var(--radius-control,10px)] flex items-center justify-center"
                      style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="inline-flex flex-col gap-1">
                        {matrixData.map((row, rIdx) => (
                          <div key={rIdx} className="flex items-center gap-1">
                            <span className="w-6 text-[10px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                              R{rIdx}
                            </span>
                            {row.map((cell) => {
                              const isSelected =
                                selectedCell &&
                                selectedCell.row === cell.row &&
                                selectedCell.col === cell.col;
                              return (
                                <button
                                  key={`${cell.row}-${cell.col}`}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCell(cell);
                                    setCustomKeyInput(`0x${cell.keycode.toString(16).toUpperCase().padStart(4, '0')}`);
                                  }}
                                  title={`[${cell.row},${cell.col}] 0x${cell.keycode.toString(16).toUpperCase().padStart(4, '0')}`}
                                  className="w-11 h-8 border flex items-center justify-center text-[10px] font-mono shrink-0 cursor-pointer"
                                  style={{
                                    background: isSelected ? 'var(--accent-soft)' : 'var(--surface-card)',
                                    borderColor: isSelected ? 'var(--accent-color)' : 'var(--border-hairline)',
                                    borderRadius: '6px',
                                    color: isSelected ? 'var(--accent-color)' : 'var(--text-primary)',
                                  }}
                                >
                                  <span className="font-semibold truncate max-w-full px-0.5">{cell.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <PhysicalKeyboardCanvas
                      physicalLayout={activePhysicalLayout || defaultPhysicalLayout}
                      matrixData={matrixData}
                      selectedCell={selectedCell}
                      selectedLayer={selectedLayer}
                      mode={activeTab === 'rgb' ? 'rgb' : activeTab === 'matrix_test' ? 'matrix_test' : 'remap'}
                      rgbPreview={
                        activeTab === 'rgb'
                          ? { effect: curEffect, hue: curHue, sat: curSat, brightness: curVal }
                          : null
                      }
                      perKeyRgbFrame={activeTab === 'rgb' && showingGifSubTab ? gifPreviewFrame : null}
                      activeKeySet={activeTab === 'matrix_test' ? activeKeySet : null}
                      testedKeySet={activeTab === 'matrix_test' ? testedKeySet : null}
                      onSelectCell={
                        activeTab === 'matrix'
                          ? (cell) => {
                              setSelectedCell(cell);
                              setCustomKeyInput(`0x${(cell.keycode || 0).toString(16).toUpperCase().padStart(4, '0')}`);
                            }
                          : activeTab === 'matrix_test' && !isLive
                            ? handleMockMatrixKeyClick
                            : null
                      }
                      onResetCell={
                        activeTab === 'matrix'
                          ? (cell) => {
                              setSelectedCell(cell);
                              handleApplyKeycode('TRNS');
                            }
                          : null
                      }
                    />
                  )}
                </div>

                {/* 舞台底栏图例（对齐星闪底部说明条） */}
                <div className="flex items-center justify-between gap-2 px-1 pt-1.5 shrink-0 text-[11px] text-[var(--text-secondary)]">
                  <span className="truncate">
                    {activeTab === 'rgb'
                      ? showingGifSubTab
                        ? `GIF 实时配列预览 · 上方物理键盘与下方画布已 1:1 同步`
                        : `实时着色预览 · 亮度 ${Math.round((curVal / 255) * 100)}% · 速度 ${Math.round((curSpeed / 255) * 100)}% · HEX ${rgbPreviewHex}`
                      : activeTab === 'matrix_test'
                        ? isLive
                          ? '点击右侧「开始检测」后按压键盘实体按键检测矩阵导通'
                          : '点击右侧「开始检测」后可按实体键盘或点击上方键帽模拟触发'
                        : '提示：在上方点选键位后，点击下方 104 键或功能键即可替换；右键键帽设为穿透键。'}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {activeTab === 'matrix_test' ? (
                      <>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent-color)]" />
                          <span>按住</span>
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500/35 border border-emerald-500/70" />
                          <span>已测通</span>
                        </span>
                      </>
                    ) : activeTab === 'matrix' ? (
                      <>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent-soft)] border border-[var(--accent-color)]" />
                          <span>当前选中</span>
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--surface-card)] border border-[var(--border-hairline)]" />
                          <span>默认键位</span>
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* 右侧 w-32 快捷控制栏（严格复刻星闪/迈从右侧纵向导轨） */}
              <aside
                data-glass="panel"
                className="af-lg-panel af-squircle rounded-[var(--radius-card)] w-32 shrink-0 p-2.5 flex flex-col justify-between gap-2"
              >
                {activeTab === 'matrix' && (
                  <>
                    <div className="flex flex-col gap-1.5 flex-1 justify-center overflow-y-auto custom-scrollbar">
                      <div className="text-[10.5px] font-semibold text-center pb-0.5" style={{ color: 'var(--text-muted)' }}>
                        图层 ({selectedLayer + 1}/{layerOptions.length})
                      </div>
                      {layerOptions.map((layer) => {
                        const active = selectedLayer === layer;
                        return (
                          <button
                            key={layer}
                            type="button"
                            onClick={() => setSelectedLayer(layer)}
                            className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border cursor-pointer flex items-center justify-between gap-1 shrink-0"
                            style={{
                              background: active ? 'var(--accent-color)' : 'var(--surface-elevated)',
                              borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                              color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                            }}
                          >
                            <span className="truncate">{layer === 0 ? '主层' : `Fn 层 ${layer}`}</span>
                            <span className="font-mono text-[10px] opacity-80">L{layer}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleReadMatrix}
                        className="af-press w-full py-2 px-2 mt-1 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:border-[var(--accent-color)] cursor-pointer disabled:opacity-45"
                      >
                        读取当前层
                      </button>
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-hairline)] text-center">
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>总键数</div>
                      <div className="text-xs font-mono font-bold tabular-nums" style={{ color: 'var(--accent-color)' }}>
                        {activeKeyCount} Keys
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'rgb' && (
                  <>
                    <div className="flex flex-col gap-1.5 flex-1 justify-center">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleWriteRgb(false)}
                        className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border cursor-pointer disabled:opacity-45"
                        style={{
                          background: 'var(--accent-color)',
                          borderColor: 'var(--accent-color)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        应用灯光
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleWriteRgb(true)}
                        className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-color)] cursor-pointer disabled:opacity-45"
                      >
                        保存到板载
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleReadRgb}
                        className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-45"
                      >
                        刷新状态
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setRgbState((prev) => ({ ...prev, effect: 0 }))}
                        className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-rose-500 hover:border-rose-500/40 cursor-pointer disabled:opacity-45"
                      >
                        关闭灯光
                      </button>
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-hairline)] text-center">
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>当前灯效</div>
                      <div className="text-xs font-mono font-bold tabular-nums" style={{ color: 'var(--accent-color)' }}>
                        #{curEffect} · {Math.round((curVal / 255) * 100)}%
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'matrix_test' && (
                  <>
                    <div className="flex flex-col gap-2 flex-1 justify-center">
                      <button
                        type="button"
                        onClick={() => setIsMatrixTesting((prev) => !prev)}
                        className="af-press w-full py-2.5 px-2 text-xs font-semibold rounded-[var(--radius-control)] border cursor-pointer inline-flex items-center justify-center gap-1"
                        style={{
                          background: isMatrixTesting ? 'var(--surface-elevated)' : 'var(--accent-color)',
                          borderColor: isMatrixTesting ? 'var(--border-hairline)' : 'var(--accent-color)',
                          color: isMatrixTesting ? 'var(--text-primary)' : 'var(--accent-text)',
                        }}
                      >
                        {isMatrixTesting ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isMatrixTesting ? '停止检测' : '开始检测'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearMatrixTest}
                        className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        清空记录
                      </button>
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-hairline)] text-center">
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>已测通</div>
                      <div className="text-xs font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {testedKeySet.size} / {activeKeyCount}
                      </div>
                    </div>
                  </>
                )}
              </aside>
            </div>
          )}

          {/* 下半工作区：星闪统一弹簧上浮过渡 */}
          <div
            key={activeTab}
            className="af-page-spring-rise flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {activeTab === 'matrix' && (
              <SparkKeyPickerDeck
                testId="via-ansi-keycode-picker"
                categories={viaPickerCategories}
                categoryItems={viaPickerItems}
                activeCategory={pickerCategory}
                onCategoryChange={setPickerCategory}
                disabled={isBusy}
                onSelectBasicKey={(k) => {
                  const qmkCode = FULL_104_TO_QMK_CODE[k.id];
                  if (qmkCode !== undefined) {
                    handleApplyKeycode(qmkCode);
                  }
                }}
                onSelectCategoryItem={(item) => handleApplyKeycode(item.code || item.label)}
                extraHeaderRow={
                  <div className="flex items-center justify-between gap-2 w-full flex-wrap">
                    <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                      自定义 QMK / Hex 键码直写 (0x05)：
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customKeyInput}
                        onChange={(e) => setCustomKeyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleApplyKeycode(customKeyInput);
                        }}
                        placeholder="如 A / MO(1) / 0x0029"
                        className="w-44 px-2.5 h-7 text-xs font-mono border outline-none"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control-inner, 8px)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApplyKeycode(customKeyInput)}
                        className="af-press h-7 px-3 text-xs font-semibold border cursor-pointer disabled:opacity-45 whitespace-nowrap"
                        style={{
                          background: 'var(--accent-color)',
                          borderColor: 'var(--accent-color)',
                          borderRadius: 'var(--radius-control-inner, 8px)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        写入键码
                      </button>
                    </div>
                  </div>
                }
                targetSummary={
                  selectedCell ? (
                    <span style={{ color: 'var(--text-muted)' }}>
                      当前键位:{' '}
                      <strong style={{ color: 'var(--accent-color)' }}>
                        L{selectedLayer} [{selectedCell.row},{selectedCell.col}] {selectedCell.label}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      提示：尚未在上方选中按键
                    </span>
                  )
                }
                footerHint="支持 QMK / VIA / Vial 全键码映射，可结合右上角切换自动识别或导入 JSON 配列"
                statusText={isLive ? '改键映射已实时同步至键盘' : '模拟预览 · 实时写入演示矩阵'}
                statusVariant={isLive ? 'success' : 'neutral'}
              />
            )}

            {activeTab === 'rgb' && (
              <div className="panel-operation-lighting flex flex-col gap-2 flex-1 select-none h-full min-h-0 overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-1 shrink-0">
                  <SegmentedPill
                    size="sm"
                    value={showingGifSubTab ? 'gif' : 'onboard'}
                    onChange={(val) => setRgbSubTab(val)}
                    ariaLabel="灯光子页切换"
                    options={[
                      { value: 'onboard', label: '主键盘 RGB Matrix' },
                      ...(activeGifSubTab
                        ? [{
                            value: 'gif',
                            label: activeGifSubTab.label || 'GIF 实时灯效',
                            buttonProps: { 'data-testid': 'via-lighting-gif-subtab' },
                          }]
                        : []),
                    ]}
                  />
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    通道 0x03 · QMK RGB Matrix (0x07 / 0x08 / 0x09)
                  </span>
                </div>

                <div className="panel-operation af-lg-panel af-squircle flex-1 min-h-0 overflow-hidden flex flex-col justify-between !p-3">
                  {showingGifSubTab ? (
                    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                      <activeGifSubTab.Component
                        deviceKey={summary.deviceKey}
                        deviceSummary={summary}
                        host={activeGifSubTab.host || host}
                        capabilityBus={host?.capabilityBus}
                        session={session}
                        slot={activeGifSubTab}
                        physicalLayout={activePhysicalLayout || defaultPhysicalLayout}
                        matrixData={matrixData}
                        onFramePreview={setGifPreviewFrame}
                      />
                    </div>
                  ) : (
                    <div className="operation-columns flex-1 min-h-0 h-full">
                      {/* 左列：2D SV 调色板 + 色相横条 + RGB/HEX + 快捷色点 */}
                      <div className="col flex flex-col justify-between h-full min-h-0 overflow-y-auto custom-scrollbar pr-1 gap-2">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span>单色 / 调色盘</span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                              <span
                                className="w-3.5 h-3.5 rounded-full border inline-block"
                                style={{ background: rgbPreviewColor, borderColor: 'var(--border-hairline)' }}
                              />
                              {rgbPreviewHex}
                            </span>
                          </div>

                          <div
                            ref={paletteRef}
                            role="application"
                            aria-label="SV 二维调色板"
                            onPointerDown={(ev) => {
                              isDraggingPaletteRef.current = true;
                              try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
                              updateSvFromPaletteEvent(ev);
                            }}
                            onPointerMove={(ev) => {
                              if (isDraggingPaletteRef.current) updateSvFromPaletteEvent(ev);
                            }}
                            onPointerUp={() => { isDraggingPaletteRef.current = false; }}
                            onPointerCancel={() => { isDraggingPaletteRef.current = false; }}
                            className="relative w-full h-24 rounded-[var(--radius-control,10px)] overflow-hidden cursor-crosshair select-none isolate touch-none"
                            style={{
                              backgroundColor: `hsl(${hueDeg}, 100%, 50%)`,
                            }}
                          >
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-[1px]"
                              style={{
                                backgroundImage:
                                  'linear-gradient(to top, #000000 0%, rgba(0, 0, 0, 0) 100%), linear-gradient(to right, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%)',
                                backgroundRepeat: 'no-repeat',
                                backgroundSize: '100% 100%',
                              }}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
                            />
                            <div
                              className="absolute w-3.5 h-3.5 rounded-full border-2 pointer-events-none z-10 shadow-md ring-1 ring-black/30"
                              style={{
                                left: `clamp(7px, ${pickerX}%, calc(100% - 7px))`,
                                top: `clamp(7px, ${pickerY}%, calc(100% - 7px))`,
                                transform: 'translate(-50%, -50%)',
                                borderColor: 'rgba(255,255,255,0.95)',
                                backgroundColor: rgbPreviewColor,
                              }}
                            />
                          </div>

                          <div
                            role="slider"
                            aria-label="色相条"
                            aria-valuemin={0}
                            aria-valuemax={255}
                            aria-valuenow={curHue}
                            tabIndex={0}
                            onPointerDown={(ev) => {
                              isDraggingHueRef.current = true;
                              try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
                              const rect = ev.currentTarget.getBoundingClientRect();
                              if (rect.width <= 0) return;
                              const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
                              setRgbState((prev) => ({ ...prev, hue: Math.round(nx * 255) }));
                            }}
                            onPointerMove={(ev) => {
                              if (!isDraggingHueRef.current) return;
                              const rect = ev.currentTarget.getBoundingClientRect();
                              if (rect.width <= 0) return;
                              const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
                              setRgbState((prev) => ({ ...prev, hue: Math.round(nx * 255) }));
                            }}
                            onPointerUp={() => { isDraggingHueRef.current = false; }}
                            onPointerCancel={() => { isDraggingHueRef.current = false; }}
                            className="relative w-full h-3 rounded-full cursor-pointer select-none touch-none"
                            style={{
                              background:
                                'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                              backgroundRepeat: 'no-repeat',
                            }}
                          >
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/12 dark:ring-white/15"
                            />
                            <span
                              className="absolute top-1/2 w-3.5 h-3.5 rounded-full border-2 pointer-events-none shadow-md ring-1 ring-black/30"
                              style={{
                                left: `clamp(7px, ${(curHue / 255) * 100}%, calc(100% - 7px))`,
                                transform: 'translate(-50%, -50%)',
                                borderColor: 'rgba(255,255,255,0.95)',
                                backgroundColor: `hsl(${hueDeg}, 100%, 50%)`,
                              }}
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                            {[
                              { label: 'R', val: rgbPreviewObj.r },
                              { label: 'G', val: rgbPreviewObj.g },
                              { label: 'B', val: rgbPreviewObj.b },
                            ].map((ch) => (
                              <div
                                key={ch.label}
                                className="px-2 py-1 border flex items-center justify-between"
                                style={{
                                  background: 'var(--surface-elevated)',
                                  borderColor: 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 8px)',
                                }}
                              >
                                <span style={{ color: 'var(--text-muted)' }}>{ch.label}</span>
                                <span className="font-semibold">{ch.val}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[var(--border-hairline)]">
                          {rgbColorPresets.map((preset) => {
                            const pr = qmkHsvToRgb(preset.hue, preset.sat, 235);
                            const active = Math.abs(curHue - preset.hue) <= 4 && Math.abs(curSat - preset.sat) <= 8;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                title={preset.label}
                                aria-label={preset.label}
                                onClick={() =>
                                  setRgbState((prev) => ({
                                    ...prev,
                                    hue: preset.hue,
                                    sat: preset.sat,
                                    brightness: Math.max(prev.brightness ?? 180, 180),
                                  }))
                                }
                                className="af-press w-6 h-6 rounded-full border-2 cursor-pointer"
                                style={{
                                  background: `rgb(${pr.r}, ${pr.g}, ${pr.b})`,
                                  borderColor: active ? 'var(--text-primary)' : 'var(--border-hairline)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {/* 中列：4 列灯光效果卡片网格 */}
                      <div className="col flex flex-col gap-2 h-full min-h-0 overflow-y-auto custom-scrollbar pr-1">
                        <div className="flex items-center justify-between gap-2 shrink-0">
                          <span className="text-xs font-semibold">灯光效果（#{curEffect}）</span>
                          <label className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            <span>索引</span>
                            <input
                              type="number"
                              min={0}
                              max={255}
                              value={curEffect}
                              onChange={(e) =>
                                setRgbState((prev) => ({
                                  ...prev,
                                  effect: Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                                }))
                              }
                              className="w-14 px-1.5 py-0.5 text-xs font-mono border outline-none"
                              style={{
                                background: 'var(--surface-elevated)',
                                borderColor: 'var(--border-hairline)',
                                borderRadius: '6px',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 content-start">
                          {QMK_RGB_MATRIX_EFFECTS.map((ef) => {
                            const active = curEffect === ef.id;
                            const body = (ef.label.split(' · ')[1] || ef.label);
                            const pIdx = body.indexOf('(');
                            const cnName = pIdx >= 0 ? body.slice(0, pIdx).trim() : body;
                            return (
                              <button
                                key={ef.id}
                                type="button"
                                onClick={() => setRgbState((prev) => ({ ...prev, effect: ef.id }))}
                                className="af-press px-2 py-2 border text-center flex flex-col items-center justify-between gap-1 cursor-pointer"
                                style={{
                                  background: active ? 'var(--accent-color)' : 'var(--surface-elevated)',
                                  borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 9px)',
                                  color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                                }}
                                title={ef.label}
                              >
                                <span className="text-[11px] font-semibold truncate max-w-full">{cnName}</span>
                                <div
                                  className="h-1 w-full rounded-full"
                                  style={{ background: active ? 'rgba(255,255,255,0.65)' : effectAccentGradient(ef.id) }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 右列：星闪全局滑块调节 */}
                      <div className="col flex flex-col justify-between gap-2.5 h-full min-h-0 overflow-y-auto custom-scrollbar pr-1">
                        <div className="space-y-3">
                          <span className="text-xs font-semibold block">参数调节</span>
                          {[
                            { key: 'brightness', label: '亮度', value: curVal, display: `${Math.round((curVal / 255) * 100)}%` },
                            { key: 'sat', label: '饱和度', value: curSat, display: `${Math.round((curSat / 255) * 100)}%` },
                            { key: 'speed', label: '光效速度', value: curSpeed, display: `${Math.round((curSpeed / 255) * 100)}%` },
                            { key: 'hue', label: '色相 (Hue)', value: curHue, display: `${hueDeg} deg` },
                          ].map((ctrl) => (
                            <Slider
                              key={ctrl.key}
                              min={0}
                              max={255}
                              step={1}
                              value={ctrl.value}
                              label={ctrl.label}
                              valueDisplay={ctrl.display}
                              data-testid={`via-rgb-slider-${ctrl.key}`}
                              onChange={(nextVal) =>
                                setRgbState((prev) => ({
                                  ...prev,
                                  [ctrl.key]: nextVal,
                                }))
                              }
                            />
                          ))}
                        </div>

                        <div
                          className="p-2.5 border text-[11px] leading-relaxed"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-control-inner, 9px)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          若写入后仍未亮灯，请按机身背光总开关（Fn + Q / RGB_TOG）。如需断电保留请点击右侧「保存到板载」。
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'matrix_test' && (
              <ViaMatrixTesterPanel
                isTesting={isMatrixTesting}
                testedCount={testedKeySet.size}
                totalKeys={activeKeyCount}
                recentEvents={matrixTestEvents}
                errorMsg={matrixTestError}
                isLive={isLive}
                onToggleTesting={() => setIsMatrixTesting((prev) => !prev)}
                onClear={handleClearMatrixTest}
              />
            )}

            {/* 非键盘舞台全高卡片页：严格锁高 overflow-hidden + 内列滚动，彻底消除底边框溢出裁剪 */}
            {!showKeyboardStage && (
              <section
                data-glass="panel"
                className="af-lg-panel af-squircle flex-1 min-h-0 overflow-hidden flex flex-col p-4 border"
                style={{
                  background: 'var(--surface-glass-card)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-card, 18px)',
                }}
              >
                {activeInjectedTab && activeInjectedTab.Component && (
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
                )}

                {activeTab === 'qmk_settings' && (
                  <ViaQmkSettingsPanel
                    settings={qmkSettings}
                    savedSettings={qmkSavedSnapshot}
                    supportedQsids={supportedQsids}
                    isBusy={isBusy}
                    onChangeSetting={(qsid, nextVal) =>
                      setQmkSettings((prev) => ({ ...prev, [qsid]: nextVal }))
                    }
                    onSave={handleSaveQmkSettings}
                    onRevert={() => {
                      setQmkSettings({ ...qmkSavedSnapshot });
                      setStatusMessage('已撤销未保存的 QMK 设置更改');
                    }}
                    onResetDefaults={handleResetQmkSettings}
                  />
                )}

                {activeTab === 'macros' && (
                  <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-3 flex-wrap text-xs">
                        <span style={{ color: 'var(--text-secondary)' }}>
                          宏缓冲用量：
                          <span
                            className="ml-1 font-mono font-semibold"
                            style={{ color: macroUsage.overflow ? 'rgb(239, 68, 68)' : 'var(--text-primary)' }}
                          >
                            {macroUsage.usedBytes} / {macroUsage.bufferSize} B
                          </span>
                        </span>
                        <div
                          className="w-40 h-2 rounded-full overflow-hidden border"
                          style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border-hairline)' }}
                        >
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.min(100, Math.round((macroUsage.usedBytes / Math.max(1, macroUsage.bufferSize)) * 100))}%`,
                              background: macroUsage.overflow ? 'rgb(239, 68, 68)' : 'var(--accent-color)',
                            }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleReadMacros}
                        className="af-press px-2.5 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 10px)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        读取宏缓冲 (0x0E)
                      </button>
                    </div>

                    {macros.length === 0 ? (
                      <div
                        className="flex-1 flex items-center justify-center py-12 text-center text-xs border border-dashed"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-subcard, 14px)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        点击「读取宏缓冲 (0x0E)」加载键盘动态宏槽位，支持文本、Tap / Down / Up 按键与毫秒延时。
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
                        {/* 左栏：满高内部滚动槽位列表 */}
                        <div
                          className="lg:col-span-3 min-h-0 h-full p-2.5 border flex flex-col gap-1.5 overflow-y-auto custom-scrollbar"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-subcard, 14px)',
                          }}
                        >
                          <div className="text-[11px] font-semibold px-1.5 pb-1 shrink-0" style={{ color: 'var(--text-muted)' }}>
                            宏槽位 ({macros.length})
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
                            {macros.map((actions, idx) => {
                              const active = idx === selectedMacroIdx;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedMacroIdx(idx)}
                                  className="af-press px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                                  style={{
                                    background: active ? 'var(--accent-soft)' : 'var(--surface-card)',
                                    borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                                    borderRadius: 'var(--radius-control-inner, 9px)',
                                    color: active ? 'var(--accent-color)' : 'var(--text-primary)',
                                  }}
                                >
                                  <span className="font-mono font-bold">M{idx}</span>
                                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {actions.length > 0 ? `${actions.length} 步` : '空'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 中栏：纵向时间轴 + 固定底栏 */}
                        <div
                          className="lg:col-span-6 min-h-0 h-full p-3.5 border flex flex-col justify-between gap-2.5 overflow-hidden"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-subcard, 14px)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)] shrink-0">
                            <div>
                              <span className="text-sm font-bold font-mono">M{selectedMacroIdx}</span>
                              <span className="ml-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                {(macros[selectedMacroIdx] || []).length} 个事件步骤
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={handleClearCurrentMacro}
                              className="af-press px-2.5 py-1 text-[11px] border cursor-pointer"
                              style={{
                                background: 'var(--surface-card)',
                                borderColor: 'var(--border-hairline)',
                                borderRadius: 'var(--radius-control-inner, 7px)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              清空当前宏
                            </button>
                          </div>

                          <div className="flex-1 min-h-0 space-y-2 overflow-y-auto custom-scrollbar pr-0.5">
                            {(macros[selectedMacroIdx] || []).length === 0 ? (
                              <div
                                className="h-full min-h-[160px] flex items-center justify-center text-center text-xs border border-dashed"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control, 10px)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                当前宏为空，请从右侧「插入事件」或快捷键预设添加步骤。
                              </div>
                            ) : (
                              (macros[selectedMacroIdx] || []).map((act, aIdx) => (
                                <div
                                  key={aIdx}
                                  className="px-3 py-2 border flex flex-wrap items-center gap-2 text-xs"
                                  style={{
                                    background: 'var(--surface-card)',
                                    borderColor: 'var(--border-hairline)',
                                    borderRadius: 'var(--radius-control-inner, 9px)',
                                  }}
                                >
                                  <span className="w-6 text-[10.5px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                                    #{aIdx + 1}
                                  </span>
                                  <span
                                    className="w-12 text-[10.5px] font-mono font-bold shrink-0 px-1.5 py-0.5 rounded text-center"
                                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)' }}
                                  >
                                    {act.type === 'text' ? '文本' : act.type === 'delay' ? '延时' : act.type === 'tap' ? '短按' : act.type === 'down' ? '按下' : '松开'}
                                  </span>
                                  {act.type === 'text' && (
                                    <input
                                      type="text"
                                      value={act.value || ''}
                                      onChange={(e) => handleUpdateMacroAction(aIdx, { value: e.target.value })}
                                      placeholder="仅支持 ASCII 可打印字符"
                                      className="flex-1 min-w-[140px] px-2 py-1 text-xs font-mono border outline-none"
                                      style={{
                                        background: 'var(--surface-elevated)',
                                        borderColor: 'var(--border-hairline)',
                                        borderRadius: '6px',
                                        color: 'var(--text-primary)',
                                      }}
                                    />
                                  )}
                                  {act.type === 'delay' && (
                                    <div className="flex-1 flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min={0}
                                        max={65024}
                                        value={act.ms ?? 0}
                                        onChange={(e) =>
                                          handleUpdateMacroAction(aIdx, {
                                            ms: Math.max(0, Math.min(65024, Number(e.target.value) || 0)),
                                          })
                                        }
                                        className="w-24 px-2 py-1 text-xs font-mono border outline-none"
                                        style={{
                                          background: 'var(--surface-elevated)',
                                          borderColor: 'var(--border-hairline)',
                                          borderRadius: '6px',
                                          color: 'var(--text-primary)',
                                        }}
                                      />
                                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>ms</span>
                                    </div>
                                  )}
                                  {(act.type === 'tap' || act.type === 'down' || act.type === 'up') && (
                                    <input
                                      type="text"
                                      defaultValue={decodeQmkKeycode(act.keycode || 0)}
                                      onBlur={(e) => {
                                        try {
                                          handleUpdateMacroAction(aIdx, { keycode: encodeQmkKeycode(e.target.value) });
                                        } catch {
                                          e.target.value = decodeQmkKeycode(act.keycode || 0);
                                        }
                                      }}
                                      placeholder="如 A / LCtl / Ent"
                                      className="flex-1 min-w-[120px] px-2 py-1 text-xs font-mono border outline-none"
                                      style={{
                                        background: 'var(--surface-elevated)',
                                        borderColor: 'var(--border-hairline)',
                                        borderRadius: '6px',
                                        color: 'var(--text-primary)',
                                      }}
                                    />
                                  )}
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveMacroAction(aIdx, -1)}
                                      className="p-1 border cursor-pointer"
                                      style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border-hairline)', borderRadius: '6px' }}
                                      title="上移"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveMacroAction(aIdx, 1)}
                                      className="p-1 border cursor-pointer"
                                      style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border-hairline)', borderRadius: '6px' }}
                                      title="下移"
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMacroAction(aIdx)}
                                      className="p-1 border cursor-pointer"
                                      style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border-hairline)', borderRadius: '6px', color: 'var(--text-muted)' }}
                                      title="删除"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
                            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                              NUL 无零延时编码 · {macroUsage.usedBytes}/{macroUsage.bufferSize}B
                            </span>
                            <button
                              type="button"
                              disabled={isBusy || macroUsage.overflow}
                              onClick={handleWriteMacros}
                              className="af-press px-4 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                              style={{
                                background: 'var(--accent-color)',
                                borderColor: 'var(--accent-color)',
                                borderRadius: 'var(--radius-control, 10px)',
                                color: 'var(--accent-text)',
                              }}
                            >
                              写入宏缓冲 (0x0F)
                            </button>
                          </div>
                        </div>

                        {/* 右栏：插入事件 + 快捷模板 */}
                        <div
                          className="lg:col-span-3 min-h-0 h-full p-3.5 border flex flex-col gap-3.5 overflow-y-auto custom-scrollbar"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-subcard, 14px)',
                          }}
                        >
                          <div className="space-y-2">
                            <div className="text-xs font-bold pb-1.5 border-b border-[var(--border-hairline)]">插入事件</div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {[
                                { type: 'text', label: '文本' },
                                { type: 'tap', label: '短按' },
                                { type: 'down', label: '按下' },
                                { type: 'up', label: '松开' },
                                { type: 'delay', label: '延时' },
                              ].map((btn) => (
                                <button
                                  key={btn.type}
                                  type="button"
                                  onClick={() => handleAddMacroAction(btn.type)}
                                  className={`af-press px-2.5 py-2 text-[11px] font-semibold border inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer hover:border-[var(--accent-color)] ${
                                    btn.type === 'text' ? 'col-span-2' : ''
                                  }`}
                                  style={{
                                    background: 'var(--surface-card)',
                                    borderColor: 'var(--border-hairline)',
                                    borderRadius: 'var(--radius-control-inner, 8px)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>{btn.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                            <div className="text-xs font-bold flex items-center gap-1.5">
                              <Zap className="w-3.5 h-3.5" style={{ color: 'var(--accent-color)' }} />
                              <span>常用组合模板</span>
                            </div>
                            <div className="flex flex-col gap-1.5">
                              {[
                                { label: '复制 (Ctrl + C)', steps: [{ type: 'down', keycode: 0x00e0 }, { type: 'tap', keycode: 0x0006 }, { type: 'up', keycode: 0x00e0 }] },
                                { label: '粘贴 (Ctrl + V)', steps: [{ type: 'down', keycode: 0x00e0 }, { type: 'tap', keycode: 0x0019 }, { type: 'up', keycode: 0x00e0 }] },
                                { label: '切换窗口 (Alt + Tab)', steps: [{ type: 'down', keycode: 0x00e2 }, { type: 'tap', keycode: 0x002b }, { type: 'up', keycode: 0x00e2 }] },
                              ].map((tpl) => (
                                <button
                                  key={tpl.label}
                                  type="button"
                                  onClick={() => handleAddMacroPresetShortcut(tpl.steps)}
                                  className="af-press px-2.5 py-2 text-[11px] font-medium border text-left cursor-pointer hover:border-[var(--accent-color)]"
                                  style={{
                                    background: 'var(--surface-card)',
                                    borderColor: 'var(--border-hairline)',
                                    borderRadius: 'var(--radius-control-inner, 8px)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  + {tpl.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'vial_dynamic' && (
                  <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
                    {!handshake.isVial ? (
                      <div
                        className="p-4 border text-xs leading-relaxed"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 10px)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Tap Dance 与 Combo 为 Vial 固件动态条目能力（0xFE 0x0D）。当前设备识别为标准 VIA 固件，请使用「层矩阵与改键」与「宏指令」标签页。
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                          <SegmentedPill
                            size="sm"
                            value={dynamicSubTab}
                            onChange={(val) => {
                              setDynamicSubTab(val);
                              if (val === 'tap_dance') setActiveDynamicTarget({ kind: 'td', field: 'onTap', keyIdx: 0 });
                              else if (val === 'combo') setActiveDynamicTarget({ kind: 'combo', field: 'key', keyIdx: 0 });
                              else if (val === 'key_override') setActiveDynamicTarget({ kind: 'ko', field: 'trigger', keyIdx: 0 });
                              else if (val === 'alt_repeat') setActiveDynamicTarget({ kind: 'ar', field: 'keycode', keyIdx: 0 });
                            }}
                            ariaLabel="Vial 动态键类型"
                            options={[
                              { value: 'tap_dance', label: `Tap Dance (${dynamicCounts.tapDanceCount})` },
                              { value: 'combo', label: `Combo (${dynamicCounts.comboCount})` },
                              { value: 'key_override', label: `Key Override (${dynamicCounts.keyOverrideCount || 0})` },
                              { value: 'alt_repeat', label: `Alt Repeat (${dynamicCounts.altRepeatKeyCount || 0})` },
                            ]}
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={handleReadVialDynamic}
                            className="af-press px-3 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                            style={{
                              background: 'var(--surface-elevated)',
                              borderColor: 'var(--border-hairline)',
                              borderRadius: 'var(--radius-control, 10px)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            读取动态条目 (0xFE 0x0D)
                          </button>
                        </div>

                        {/* 主体双栏锁高内部滚动 */}
                        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                          {/* 左栏：槽位列表 */}
                          <div
                            className="lg:col-span-4 min-h-0 h-full p-2.5 border flex flex-col gap-1.5 overflow-y-auto custom-scrollbar"
                            style={{
                              background: 'var(--surface-elevated)',
                              borderColor: 'var(--border-hairline)',
                              borderRadius: 'var(--radius-subcard, 14px)',
                            }}
                          >
                            {dynamicSubTab === 'tap_dance' && tapDances.map((td, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => { setSelectedTdIdx(idx); syncTdDraftFromEntry(td); }}
                                className="px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                                style={{
                                  background: idx === selectedTdIdx ? 'var(--accent-soft)' : 'var(--surface-card)',
                                  borderColor: idx === selectedTdIdx ? 'var(--accent-color)' : 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 9px)',
                                  color: idx === selectedTdIdx ? 'var(--accent-color)' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-mono font-bold">TD({idx})</span>
                                <span className="font-mono text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                                  {td.onTap ? `${decodeQmkKeycode(td.onTap)} / ${decodeQmkKeycode(td.onHold)}` : '空'}
                                </span>
                              </button>
                            ))}
                            {dynamicSubTab === 'combo' && combos.map((cb, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => { setSelectedComboIdx(idx); syncComboDraftFromEntry(cb); }}
                                className="px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                                style={{
                                  background: idx === selectedComboIdx ? 'var(--accent-soft)' : 'var(--surface-card)',
                                  borderColor: idx === selectedComboIdx ? 'var(--accent-color)' : 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 9px)',
                                  color: idx === selectedComboIdx ? 'var(--accent-color)' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-mono font-bold">Combo {idx}</span>
                                <span className="font-mono text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                                  {cb.output ? decodeQmkKeycode(cb.output) : '空'}
                                </span>
                              </button>
                            ))}
                            {dynamicSubTab === 'key_override' && keyOverrides.map((ko, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => { setSelectedKoIdx(idx); syncKoDraftFromEntry(ko); }}
                                className="px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                                style={{
                                  background: idx === selectedKoIdx ? 'var(--accent-soft)' : 'var(--surface-card)',
                                  borderColor: idx === selectedKoIdx ? 'var(--accent-color)' : 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 9px)',
                                  color: idx === selectedKoIdx ? 'var(--accent-color)' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-mono font-bold">KO {idx}</span>
                                <span className="font-mono text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                                  {ko.trigger ? `${decodeQmkKeycode(ko.trigger)} -> ${decodeQmkKeycode(ko.replacement)}` : '空'}
                                  {Boolean(ko.options & VIAL_KEY_OVERRIDE_OPTION.ENABLED) ? ' · 开' : ' · 关'}
                                </span>
                              </button>
                            ))}
                            {dynamicSubTab === 'alt_repeat' && altRepeatKeys.map((ar, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => { setSelectedArIdx(idx); syncArDraftFromEntry(ar); }}
                                className="px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                                style={{
                                  background: idx === selectedArIdx ? 'var(--accent-soft)' : 'var(--surface-card)',
                                  borderColor: idx === selectedArIdx ? 'var(--accent-color)' : 'var(--border-hairline)',
                                  borderRadius: 'var(--radius-control-inner, 9px)',
                                  color: idx === selectedArIdx ? 'var(--accent-color)' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-mono font-bold">AR {idx}</span>
                                <span className="font-mono text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                                  {ar.keycode ? `${decodeQmkKeycode(ar.keycode)} <-> ${decodeQmkKeycode(ar.altKeycode)}` : '空'}
                                  {Boolean(ar.options & VIAL_ALT_REPEAT_OPTION.ENABLED) ? ' · 开' : ' · 关'}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* 右栏：编辑器内部滚动 */}
                          <div
                            className="lg:col-span-8 min-h-0 h-full p-4 border flex flex-col gap-3 overflow-y-auto custom-scrollbar"
                            style={{
                              background: 'var(--surface-elevated)',
                              borderColor: 'var(--border-hairline)',
                              borderRadius: 'var(--radius-subcard, 14px)',
                            }}
                          >
                            {dynamicSubTab === 'tap_dance' && (
                              <>
                                <div className="flex items-center justify-between gap-2 shrink-0">
                                  <span className="text-xs font-bold font-mono">编辑 TD({selectedTdIdx})</span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={handleSaveTapDance}
                                    className="px-3 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                                    style={{ background: 'var(--accent-color)', borderColor: 'var(--accent-color)', borderRadius: '8px', color: 'var(--accent-text)' }}
                                  >
                                    写入槽位 (0xFE 0x0D 0x02)
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {[
                                    { key: 'onTap', label: '单击 (On Tap)' },
                                    { key: 'onHold', label: '长按 (On Hold)' },
                                    { key: 'onDoubleTap', label: '双击 (On Double Tap)' },
                                    { key: 'onTapHold', label: '双击长按 (On Tap-Hold)' },
                                  ].map((field) => (
                                    <label key={field.key} className="space-y-1 block">
                                      <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{field.label}</span>
                                      <input
                                        type="text"
                                        value={tdDraft[field.key]}
                                        onFocus={() => setActiveDynamicTarget({ kind: 'td', field: field.key, keyIdx: 0 })}
                                        onChange={(e) => setTdDraft((prev) => ({ ...prev, [field.key]: e.target.value }))}
                                        placeholder="如 Esc / LCtl / MO(1)"
                                        className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                        style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                      />
                                    </label>
                                  ))}
                                </div>
                                <div className="max-w-xs">
                                  <Slider
                                    min={50}
                                    max={1000}
                                    step={10}
                                    value={Number(tdDraft.tappingTerm) || 200}
                                    label="判定时间 (Tapping Term)"
                                    valueDisplay={`${Number(tdDraft.tappingTerm) || 200} ms`}
                                    onChange={(nextVal) => setTdDraft((prev) => ({ ...prev, tappingTerm: nextVal }))}
                                  />
                                </div>
                              </>
                            )}

                            {dynamicSubTab === 'combo' && (
                              <>
                                <div className="flex items-center justify-between gap-2 shrink-0">
                                  <span className="text-xs font-bold font-mono">编辑 Combo {selectedComboIdx}</span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={handleSaveCombo}
                                    className="px-3 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                                    style={{ background: 'var(--accent-color)', borderColor: 'var(--accent-color)', borderRadius: '8px', color: 'var(--accent-text)' }}
                                  >
                                    写入槽位 (0xFE 0x0D 0x04)
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  {[0, 1, 2, 3].map((kIdx) => (
                                    <label key={kIdx} className="space-y-1 block">
                                      <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>触发键 {kIdx + 1}</span>
                                      <input
                                        type="text"
                                        value={comboDraft.keys[kIdx] || 'NO'}
                                        onFocus={() => setActiveDynamicTarget({ kind: 'combo', field: 'key', keyIdx: kIdx })}
                                        onChange={(e) =>
                                          setComboDraft((prev) => {
                                            const next = [...prev.keys];
                                            next[kIdx] = e.target.value;
                                            return { ...prev, keys: next };
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                        style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                      />
                                    </label>
                                  ))}
                                </div>
                                <label className="space-y-1 block max-w-xs">
                                  <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>输出键码 (Output)</span>
                                  <input
                                    type="text"
                                    value={comboDraft.output}
                                    onFocus={() => setActiveDynamicTarget({ kind: 'combo', field: 'output', keyIdx: 0 })}
                                    onChange={(e) => setComboDraft((prev) => ({ ...prev, output: e.target.value }))}
                                    className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                    style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                  />
                                </label>
                              </>
                            )}

                            {dynamicSubTab === 'key_override' && (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-xs font-bold font-mono">编辑 Key Override #{selectedKoIdx}</span>
                                    <Switch
                                      size="sm"
                                      checked={Boolean(koDraft.options & VIAL_KEY_OVERRIDE_OPTION.ENABLED)}
                                      onChange={(nextChecked) =>
                                        setKoDraft((prev) => ({
                                          ...prev,
                                          options: nextChecked
                                            ? prev.options | VIAL_KEY_OVERRIDE_OPTION.ENABLED
                                            : prev.options & ~VIAL_KEY_OVERRIDE_OPTION.ENABLED,
                                        }))
                                      }
                                    />
                                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                      {(koDraft.options & VIAL_KEY_OVERRIDE_OPTION.ENABLED) ? '已启用' : '已禁用'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={handleSaveKeyOverride}
                                    className="px-3 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                                    style={{ background: 'var(--accent-color)', borderColor: 'var(--accent-color)', borderRadius: '8px', color: 'var(--accent-text)' }}
                                  >
                                    写入槽位 (0xFE 0x0D 0x06)
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <label className="space-y-1 block">
                                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>触发键 (Trigger)</span>
                                    <input
                                      type="text"
                                      value={koDraft.trigger}
                                      onFocus={() => setActiveDynamicTarget({ kind: 'ko', field: 'trigger', keyIdx: 0 })}
                                      onChange={(e) => setKoDraft((prev) => ({ ...prev, trigger: e.target.value }))}
                                      className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                      style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                    />
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>替换键 (Replacement)</span>
                                    <input
                                      type="text"
                                      value={koDraft.replacement}
                                      onFocus={() => setActiveDynamicTarget({ kind: 'ko', field: 'replacement', keyIdx: 0 })}
                                      onChange={(e) => setKoDraft((prev) => ({ ...prev, replacement: e.target.value }))}
                                      className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                      style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                    />
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>生效层掩码</span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="text"
                                        value={koDraft.layersHex}
                                        onChange={(e) => setKoDraft((prev) => ({ ...prev, layersHex: e.target.value }))}
                                        className="flex-1 min-w-0 px-2 py-1.5 text-xs font-mono border outline-none"
                                        style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setKoDraft((prev) => ({ ...prev, layersHex: '0xFFFF' }))}
                                        className="px-2 py-1.5 text-[10px] border cursor-pointer shrink-0"
                                        style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '6px' }}
                                      >
                                        全层
                                      </button>
                                    </div>
                                  </label>
                                </div>
                                {[
                                  { field: 'triggerMods', label: '触发修饰键 (Trigger Mods)' },
                                  { field: 'suppressedMods', label: '抑制修饰键 (Suppressed Mods)' },
                                  { field: 'negativeModMask', label: '排除修饰键 (Negative Mods)' },
                                ].map((row) => (
                                  <div key={row.field} className="space-y-1.5">
                                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{row.label}</div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                      {VIAL_MOD_BITS.map((m) => {
                                        const on = Boolean(koDraft[row.field] & m.bit);
                                        return (
                                          <button
                                            key={m.bit}
                                            type="button"
                                            onClick={() => setKoDraft((prev) => ({ ...prev, [row.field]: prev[row.field] ^ m.bit }))}
                                            className="af-press px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer"
                                            style={{
                                              borderRadius: '8px',
                                              background: on ? 'var(--accent-soft)' : 'var(--surface-card)',
                                              borderColor: on ? 'var(--accent-color)' : 'var(--border-hairline)',
                                              color: on ? 'var(--accent-color)' : 'var(--text-secondary)',
                                            }}
                                          >
                                            {m.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </>
                            )}

                            {dynamicSubTab === 'alt_repeat' && (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                                  <span className="text-xs font-bold font-mono">编辑 Alt Repeat #{selectedArIdx}</span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={handleSaveAltRepeat}
                                    className="px-3 py-1.5 text-xs font-semibold border cursor-pointer disabled:opacity-50"
                                    style={{ background: 'var(--accent-color)', borderColor: 'var(--accent-color)', borderRadius: '8px', color: 'var(--accent-text)' }}
                                  >
                                    写入槽位 (0xFE 0x0D 0x08)
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <label className="space-y-1 block">
                                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>上一按键 (Keycode)</span>
                                    <input
                                      type="text"
                                      value={arDraft.keycode}
                                      onFocus={() => setActiveDynamicTarget({ kind: 'ar', field: 'keycode', keyIdx: 0 })}
                                      onChange={(e) => setArDraft((prev) => ({ ...prev, keycode: e.target.value }))}
                                      className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                      style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                    />
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>反向输出 (Alt Keycode)</span>
                                    <input
                                      type="text"
                                      value={arDraft.altKeycode}
                                      onFocus={() => setActiveDynamicTarget({ kind: 'ar', field: 'altKeycode', keyIdx: 0 })}
                                      onChange={(e) => setArDraft((prev) => ({ ...prev, altKeycode: e.target.value }))}
                                      className="w-full px-2.5 py-1.5 text-xs font-mono border outline-none"
                                      style={{ background: 'var(--surface-card)', borderColor: 'var(--border-hairline)', borderRadius: '8px', color: 'var(--text-primary)' }}
                                    />
                                  </label>
                                </div>
                                <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                                  {[
                                    { bit: VIAL_ALT_REPEAT_OPTION.ENABLED, label: '启用此规则' },
                                    { bit: VIAL_ALT_REPEAT_OPTION.BIDIRECTIONAL, label: '双向替代互逆' },
                                    { bit: VIAL_ALT_REPEAT_OPTION.IGNORE_MOD_HANDEDNESS, label: '忽略修饰键的左右区别' },
                                  ].map((opt) => {
                                    const on = Boolean(arDraft.options & opt.bit);
                                    return (
                                      <div key={opt.bit} className="py-2 flex items-center justify-between gap-3">
                                        <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{opt.label}</span>
                                        <Switch
                                          size="sm"
                                          checked={on}
                                          onChange={(nextChecked) =>
                                            setArDraft((prev) => ({
                                              ...prev,
                                              options: nextChecked ? prev.options | opt.bit : prev.options & ~opt.bit,
                                            }))
                                          }
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="space-y-1.5">
                                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>允许的修饰键 (Allowed Mods)</div>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                    {VIAL_MOD_BITS.map((m) => {
                                      const on = Boolean(arDraft.allowedMods & m.bit);
                                      return (
                                        <button
                                          key={m.bit}
                                          type="button"
                                          onClick={() => setArDraft((prev) => ({ ...prev, allowedMods: prev.allowedMods ^ m.bit }))}
                                          className="af-press px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer"
                                          style={{
                                            borderRadius: '8px',
                                            background: on ? 'var(--accent-soft)' : 'var(--surface-card)',
                                            borderColor: on ? 'var(--accent-color)' : 'var(--border-hairline)',
                                            color: on ? 'var(--accent-color)' : 'var(--text-secondary)',
                                          }}
                                        >
                                          {m.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {/* 底部紧凑快捷 QMK 键码条 */}
                        <div
                          className="shrink-0 p-2.5 border flex flex-col gap-2"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-subcard, 12px)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-semibold">快捷 QMK 键码填充</span>
                            <div className="flex items-center gap-1 flex-wrap">
                              {QMK_KEYCODE_PRESETS.map((grp, idx) => (
                                <button
                                  key={grp.group}
                                  type="button"
                                  onClick={() => setPresetGroupIdx(idx)}
                                  className="px-2 py-0.5 text-[10.5px] font-medium border cursor-pointer"
                                  style={{
                                    borderRadius: '999px',
                                    background: presetGroupIdx === idx ? 'var(--accent-color)' : 'var(--surface-card)',
                                    borderColor: presetGroupIdx === idx ? 'var(--accent-color)' : 'var(--border-hairline)',
                                    color: presetGroupIdx === idx ? 'var(--accent-text)' : 'var(--text-secondary)',
                                  }}
                                >
                                  {grp.group}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                            {(QMK_KEYCODE_PRESETS[presetGroupIdx]?.keys || []).map((keyLabel) => (
                              <button
                                key={keyLabel}
                                type="button"
                                onClick={() => applyDynamicQuickKey(keyLabel)}
                                className="px-2 py-1 text-[10.5px] font-mono border shrink-0 cursor-pointer hover:border-[var(--accent-color)]"
                                style={{
                                  background: 'var(--surface-card)',
                                  borderColor: 'var(--border-hairline)',
                                  borderRadius: '6px',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {keyLabel}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {activeTab === 'info' && (
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 flex flex-col gap-3.5">
                    <div
                      className="p-3.5 border flex flex-wrap items-center justify-between gap-2.5 shrink-0"
                      style={{
                        background: 'var(--surface-elevated)',
                        borderColor: 'var(--accent-color)',
                        borderRadius: 'var(--radius-subcard, 14px)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-color)' }} />
                        <div>
                          <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            {handshake.isVial ? 'Vial / VIA 设备就绪' : 'VIA 设备就绪'}
                          </div>
                          <div className="text-[11.5px]" style={{ color: 'var(--text-secondary)' }}>
                            {deviceTitle} · Raw HID 0xFF60:0x0061 (32B)
                          </div>
                        </div>
                      </div>
                      {handshake.isVial && (
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-semibold text-xs font-mono"
                          style={{
                            background: 'var(--surface-card)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {handshake.unlockStatus?.unlocked ? (
                            <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                          )}
                          <span>{handshake.unlockStatus?.unlocked ? '已解锁' : '锁定态'}</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                      {[
                        { label: '协议族', value: handshake.isVial ? 'Vial (兼容 VIA)' : '标准 VIA' },
                        { label: 'VIA 协议版本', value: `v${handshake.protocolVersion || 0}` },
                        { label: '动态键位层数', value: `${handshake.layerCount || 0} 层` },
                        { label: '宏数量 / 缓冲', value: `${handshake.macroCount} / ${handshake.macroBufferSize}B` },
                      ].map((cell) => (
                        <div
                          key={cell.label}
                          className="p-3.5 border"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-subcard, 14px)',
                          }}
                        >
                          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{cell.label}</div>
                          <div className="text-base font-mono font-bold mt-1">{cell.value}</div>
                        </div>
                      ))}
                    </div>

                    <div
                      className="p-4 border flex flex-col gap-3"
                      style={{
                        background: 'var(--surface-elevated)',
                        borderColor: 'var(--border-hairline)',
                        borderRadius: 'var(--radius-subcard, 14px)',
                      }}
                    >
                      <div className="text-xs font-bold pb-2 border-b border-[var(--border-hairline)]">协议版本与物理配列元数据</div>
                      <div className="divide-y divide-[var(--border-hairline)] text-xs">
                        {[
                          { k: '设备 VID : PID', v: `${vidHex} : ${pidHex}` },
                          {
                            k: '物理配列来源',
                            v: activePhysicalLayout
                              ? `${activePhysicalLayout.label || 'KLE'}（${activePhysicalLayout.source} · ${activePhysicalLayout.keys.length} 键）`
                              : '未载入 KLE 定义',
                          },
                          { k: '矩阵规格', v: `${matrixDims.rows} 行 x ${matrixDims.cols} 列` },
                          { k: 'Vial 协议 / UID', v: handshake.isVial ? `v${handshake.vialProtocol} · ${handshake.keyboardUidHex || 'N/A'}` : '非 Vial 固件' },
                          { k: '灯光协议通道', v: 'QMK RGB Matrix (0x07 / 0x08 / 0x09 · 通道 0x03)' },
                          { k: '神光同步接口', v: 'cap:rgb.live-frame@1 (限频 <= 20 FPS)' },
                        ].map((row) => (
                          <div key={row.k} className="py-2.5 flex items-center justify-between gap-4">
                            <span style={{ color: 'var(--text-muted)' }}>{row.k}</span>
                            <span className="font-mono font-semibold text-right" style={{ color: 'var(--text-primary)' }}>{row.v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>
    </DriverWorkspaceShell>
  );
}
