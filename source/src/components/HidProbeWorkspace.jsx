import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Copy,
  Cpu,
  Download,
  FileJson,
  Globe,
  Play,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  UploadCloud,
  Usb,
  Wifi,
} from 'lucide-react';
import { Button, Badge } from './ui/index.js';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { useToast } from './ToastProvider';
import {
  buildAiReadyProbeReport,
  buildMockMchoseSpecialKeyProbeResult,
  buildMockProbeDevices,
  computePacketDiff,
  createProbeAuditTrail,
  evaluateProbeSafety,
  formatHex2,
  generateProbeReportId,
  generateWebDriverShimScript,
  getActiveProbeUploadEndpoint,
  isMchoseKeyboardProbeTarget,
  normalizeHidDescriptor,
  normalizeSerialDescriptor,
  runMchoseSpecialKeyProbe,
  uploadProbeReport,
} from '../services/hidProbeService.js';
import {
  buildMockSparklinkDeepProbeResult,
  isSparklinkProbeTarget,
  runSparklinkDeepProbe,
} from '../services/sparklinkDeepProbeService.js';

const ACTION_TAGS = [
  { id: 'key', label: '常规按键' },
  { id: 'dpi', label: 'DPI 切换' },
  { id: 'light', label: '灯效切换' },
  { id: 'profile', label: '板载槽位' },
  { id: 'wake', label: '休眠唤醒' },
];

const TIER_BADGE_MAP = {
  L1: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  L2: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
  L3: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

const ROLE_ICON_MAP = {
  dongle: Wifi,
  companion: Radio,
  primary: Usb,
};

function formatReportSummary(list) {
  if (!Array.isArray(list) || list.length === 0) return '-';
  return list.map((r) => `${r.reportIdHex} / ${r.byteLength}B`).join(', ');
}

export default function HidProbeWorkspace({ appVersion = '1.3.1' }) {
  const { addToast } = useToast();
  const [reportId] = useState(() => generateProbeReportId());
  const [devices, setDevices] = useState([]);
  const [serialPorts, setSerialPorts] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'diff' | 'checklist' | 'audit'
  const [isScanning, setIsScanning] = useState(false);

  // 官方网页驱动无真机模拟档案选项
  const [webDriverMeta, setWebDriverMeta] = useState({
    hasOfficialWebDriver: false,
    officialWebDriverUrl: '',
    reportedBrand: '',
    reportedModel: '',
  });

  // 云端脱敏回传状态 (Stage 5G-2 · 脱敏告知书 + 回传单号回执)
  const [uploadConsent, setUploadConsent] = useState(false);
  const [submitterName, setSubmitterName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [lastUploadResult, setLastUploadResult] = useState(null);

  // 星闪 0xFFB0 深度适配与轴体库采集状态（智能分流：仅对星闪设备显示与回传）
  const [sparklinkDeepMap, setSparklinkDeepMap] = useState({});
  const [isDeepProbing, setIsDeepProbing] = useState(false);
  const [deepProbeProgress, setDeepProbeProgress] = useState({ pct: 0, msg: '' });

  // 迈从特殊按键 / 旋钮键阵探测与人工补充申报状态
  const [mchoseSpecialProbeMap, setMchoseSpecialProbeMap] = useState({});
  const [isMchoseProbing, setIsMchoseProbing] = useState(false);
  const [mchoseProbeProgress, setMchoseProbeProgress] = useState({ pct: 0, msg: '' });
  const [specialDeclOpen, setSpecialDeclOpen] = useState(false);
  const [specialControlTypes, setSpecialControlTypes] = useState([]);
  const [specialLocationNote, setSpecialLocationNote] = useState('');

  // Live inputreport capture state (read-only on non-system vendor interface)
  const [isCapturing, setIsCapturing] = useState(false);
  const [actionTag, setActionTag] = useState('key');
  const [diffTraces, setDiffTraces] = useState([]);
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const [hardwareChecklist, setHardwareChecklist] = useState({
    connectionStable: 'untested',
    keyFeedback: 'untested',
    lightingStatus: 'untested',
    wakeBehavior: 'untested',
    notes: '',
  });

  const auditTrailRef = useRef(null);
  if (!auditTrailRef.current) {
    auditTrailRef.current = createProbeAuditTrail();
  }
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditStats, setAuditStats] = useState({ total: 0, blockedCount: 0 });

  const rawDeviceMapRef = useRef(new Map());
  const activeHandleRef = useRef(null);
  const activeListenerRef = useRef(null);
  const lastFrameRef = useRef(null);
  const mockSeqRef = useRef(0);

  const syncAudit = useCallback(() => {
    setAuditEntries(auditTrailRef.current.getEntries());
    setAuditStats(auditTrailRef.current.getStats());
  }, []);

  const appendAudit = useCallback(
    (type, summary, options = {}) => {
      auditTrailRef.current.record(type, summary, options);
      syncAudit();
    },
    [syncAudit]
  );

  const stopCapture = useCallback(async () => {
    const dev = activeHandleRef.current;
    const listener = activeListenerRef.current;
    activeHandleRef.current = null;
    activeListenerRef.current = null;
    if (dev && listener && typeof dev.removeEventListener === 'function') {
      try {
        dev.removeEventListener('inputreport', listener);
      } catch {
        // ignore listener cleanup errors
      }
    }
    if (dev && dev.opened && typeof dev.close === 'function') {
      try {
        await dev.close();
      } catch {
        // ignore close errors
      }
    }
    setIsCapturing(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCapture();
    };
  }, [stopCapture]);

  const selectedDevice = devices[selectedIdx] || null;
  const selectedDeviceKey = selectedDevice
    ? `${selectedDevice.vendorIdHex}:${selectedDevice.productIdHex}`
    : '';
  const isSelectedSparklink = useMemo(
    () => isSparklinkProbeTarget(selectedDevice),
    [selectedDevice]
  );
  const isSelectedMchose = useMemo(
    () => isMchoseKeyboardProbeTarget(selectedDevice),
    [selectedDevice]
  );
  const activeSparklinkDeep = isSelectedSparklink && selectedDeviceKey
    ? sparklinkDeepMap[selectedDeviceKey] || null
    : null;
  const activeMchoseSpecialProbe = isSelectedMchose && selectedDeviceKey
    ? mchoseSpecialProbeMap[selectedDeviceKey] || null
    : null;

  const SPECIAL_CONTROL_TYPE_OPTIONS = useMemo(
    () => [
      { id: 'dual-click-side-key', label: '侧边多功能键 (单/双击)' },
      { id: 'volume-knob', label: '音量旋钮 / 编码器' },
      { id: 'roller-wheel', label: '多媒体滚轮' },
      { id: 'wheel-mode-key', label: '独立滚轮切换键' },
      { id: 'profile-switch', label: '独立切配置拨片/键' },
      { id: 'other-special', label: '其他特殊物理键' },
    ],
    []
  );

  const handleToggleSpecialControlType = useCallback((typeId) => {
    setSpecialControlTypes((prev) =>
      prev.includes(typeId) ? prev.filter((id) => id !== typeId) : [...prev, typeId]
    );
  }, []);

  const handleRunMchoseSpecialProbe = useCallback(async () => {
    if (!selectedDevice || !isSelectedMchose) {
      addToast?.({ message: '当前设备不是迈从键盘，无需执行特殊键阵探测', type: 'warning' });
      return;
    }
    setIsMchoseProbing(true);
    setMchoseProbeProgress({ pct: 10, msg: '正在准备迈从特殊按键只读探测...' });
    try {
      const protoFamily =
        String(selectedDevice?.triage?.matchedProtocol || '').toLowerCase() === 'mchose-qhw'
          ? 'qhw'
          : 'glw';
      let res;
      if (selectedDevice.isMock) {
        setMchoseProbeProgress({ pct: 60, msg: '正在生成脱敏特殊键阵模拟结果...' });
        res = buildMockMchoseSpecialKeyProbeResult(selectedDevice);
      } else {
        const rawDev = rawDeviceMapRef.current.get(selectedDevice._sig);
        if (!rawDev) {
          throw new Error('未找到真实 WebHID 设备句柄，请先重新扫描 WebHID');
        }
        res = await runMchoseSpecialKeyProbe({
          hidDevice: rawDev,
          protocolFamily: protoFamily,
          onProgress: (pct, msg) => setMchoseProbeProgress({ pct, msg }),
        });
      }
      setMchoseSpecialProbeMap((prev) => ({ ...prev, [selectedDeviceKey]: res }));
      setMchoseProbeProgress({
        pct: 100,
        msg: res.supported
          ? `探测完成：发现 ${res.detectedControls?.length || 0} 组候选特殊键 / ${res.specialSlots?.length || 0} 个特殊槽位`
          : res.reason || '当前协议建议填写人工申报',
      });
      appendAudit(
        'mchose-special-probe',
        `完成 ${selectedDeviceKey} 迈从特殊键阵只读探测：${res.detectedControls?.length || 0} 组候选`
      );
      addToast?.({
        message: res.supported
          ? `已探测到 ${res.detectedControls?.length || 0} 组候选特殊键`
          : '已切换人工申报提示',
        type: res.supported ? 'success' : 'warning',
      });
    } catch (err) {
      const msg = err?.message || String(err);
      setMchoseProbeProgress({ pct: 0, msg: `探测失败：${msg}` });
      appendAudit('mchose-special-error', `迈从特殊键阵探测失败: ${msg}`);
      addToast?.({ message: `探测失败：${msg}`, type: 'error' });
    } finally {
      setIsMchoseProbing(false);
    }
  }, [selectedDevice, isSelectedMchose, selectedDeviceKey, appendAudit, addToast]);

  const handleScanWebHid = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      appendAudit('scan-error', '当前环境不支持 WebHID API', { blocked: false });
      addToast?.({ message: '当前环境不支持 WebHID 扫描', type: 'warning' });
      return;
    }
    setIsScanning(true);
    try {
      let picked = [];
      try {
        picked = await navigator.hid.requestDevice({ filters: [] });
      } catch {
        // 用户取消选择时继续枚举已授权设备
      }
      const authorized = await navigator.hid.getDevices();
      const merged = [];
      const seen = new Set();
      rawDeviceMapRef.current.clear();

      for (const raw of [...(picked || []), ...(authorized || [])]) {
        if (!raw) continue;
        const sig = [
          raw.vendorId,
          raw.productId,
          raw.productName || '',
          (raw.collections || []).map((c) => `${c.usagePage}:${c.usage}`).join(','),
        ].join('|');
        if (seen.has(sig)) continue;
        seen.add(sig);
        const norm = normalizeHidDescriptor(raw);
        merged.push(norm);
        rawDeviceMapRef.current.set(sig, raw);
        norm._sig = sig;
      }

      setDevices(merged);
      setSelectedIdx(0);
      appendAudit('scan-webhid', `完成 WebHID 只读扫描，共枚举 ${merged.length} 项描述符`);
      addToast?.({
        message: merged.length > 0 ? `已扫描到 ${merged.length} 项 WebHID 描述符` : '未发现已授权 WebHID 设备',
        type: merged.length > 0 ? 'success' : 'info',
      });
    } catch (err) {
      appendAudit('scan-error', `WebHID 扫描受限: ${err?.message || String(err)}`);
      addToast?.({ message: `扫描失败：${err?.message || String(err)}`, type: 'error' });
    } finally {
      setIsScanning(false);
    }
  }, [appendAudit, addToast]);

  const handleScanSerial = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.serial) {
      appendAudit('scan-serial', '当前环境不支持 WebSerial API（ZMK 串口探测跳过）');
      addToast?.({ message: '当前环境不支持 WebSerial API', type: 'info' });
      return;
    }
    try {
      let ports = [];
      if (typeof navigator.serial.getPorts === 'function') {
        ports = await navigator.serial.getPorts();
      }
      const normalized = ports.map((p) =>
        normalizeSerialDescriptor(typeof p?.getInfo === 'function' ? p.getInfo() : {})
      );
      setSerialPorts(normalized);
      appendAudit('scan-serial', `完成 WebSerial 枚举，共发现 ${normalized.length} 个已授权串口`);
      addToast?.({
        message: normalized.length > 0 ? `发现 ${normalized.length} 个已授权串口设备` : '未发现已授权串口设备',
        type: 'info',
      });
    } catch (err) {
      appendAudit('scan-serial-error', `WebSerial 枚举异常: ${err?.message || String(err)}`);
      addToast?.({ message: `串口检测失败：${err?.message || String(err)}`, type: 'error' });
    }
  }, [appendAudit, addToast]);

  const handleLoadMock = useCallback(() => {
    void stopCapture();
    const samples = buildMockProbeDevices();
    setDevices(samples);
    setSerialPorts([]);
    setSelectedIdx(0);
    setDiffTraces([]);
    lastFrameRef.current = null;
    appendAudit('load-mock', `已载入 ${samples.length} 台纯 WebHID 脱敏模拟样本（不混入串口）`);
    addToast?.({ message: `已载入 ${samples.length} 台 WebHID 模拟样本`, type: 'success' });
  }, [stopCapture, appendAudit, addToast]);

  const handleToggleCapture = useCallback(async () => {
    if (isCapturing) {
      await stopCapture();
      appendAudit('capture-stop', '已停止只读 inputreport 差分监听并释放设备句柄');
      return;
    }
    if (!selectedDevice) {
      addToast?.({ message: '请先选择一台待探测设备', type: 'warning' });
      return;
    }

    const usableCol = selectedDevice.usableChannels?.[0] || null;
    if (!usableCol) {
      const check = evaluateProbeSafety({
        usagePage: selectedDevice.collections?.[0]?.usagePage ?? 0x0001,
        usage: selectedDevice.collections?.[0]?.usage ?? 0x0006,
      });
      appendAudit('capture-blocked', check.reason, { blocked: true });
      addToast?.({ message: '该设备无可用非系统输入控制通道，已安全拦截', type: 'warning' });
      return;
    }

    const safety = evaluateProbeSafety({ usagePage: usableCol.usagePage, usage: usableCol.usage });
    if (!safety.allowed) {
      appendAudit('capture-blocked', safety.reason, { blocked: true });
      addToast?.({ message: safety.reason, type: 'error' });
      return;
    }

    if (selectedDevice.isMock) {
      setIsCapturing(true);
      appendAudit('capture-start', `模拟模式：已在 ${usableCol.usagePageHex}:${usableCol.usageHex} 开启只读差分监听`);
      return;
    }

    const rawDev = rawDeviceMapRef.current.get(selectedDevice._sig);
    if (!rawDev) {
      addToast?.({ message: '未找到真实 WebHID 句柄，请重新扫描设备', type: 'warning' });
      return;
    }

    try {
      if (!rawDev.opened) {
        await rawDev.open();
      }
      const listener = (event) => {
        const dv = event?.data;
        if (!dv) return;
        const nextBytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength).slice();
        const prevBytes = lastFrameRef.current || new Uint8Array(nextBytes.length);
        const diff = computePacketDiff(prevBytes, nextBytes);
        lastFrameRef.current = nextBytes;
        if (diff.changedCount > 0) {
          const entry = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            deviceKey: `${selectedDevice.vendorIdHex}:${selectedDevice.productIdHex}`,
            reportIdHex: formatHex2(event.reportId || 0),
            actionTag,
            changedCount: diff.changedCount,
            changes: diff.changes.slice(0, 12),
            nextHex: diff.nextHex.slice(0, 96),
          };
          setDiffTraces((prev) => [entry, ...prev].slice(0, 40));
        }
      };
      rawDev.addEventListener('inputreport', listener);
      activeHandleRef.current = rawDev;
      activeListenerRef.current = listener;
      setIsCapturing(true);
      appendAudit('capture-start', `已在只读通道 ${usableCol.usagePageHex}:${usableCol.usageHex} 启动监听`);
    } catch (err) {
      appendAudit('capture-error', `打开设备失败: ${err?.message || String(err)}`);
      addToast?.({ message: `无法打开通道：${err?.message || String(err)}`, type: 'error' });
    }
  }, [isCapturing, stopCapture, selectedDevice, actionTag, appendAudit, addToast]);

  const handleSimulateDiffFrame = useCallback(() => {
    mockSeqRef.current += 1;
    const seq = mockSeqRef.current;
    const prev = lastFrameRef.current || new Uint8Array([0x04, 0x00, 0x50, 0x01, 0x00, 0x00, 0x00, 0x00]);
    const next = prev.slice();
    next[2] = (0x50 + seq * 7) & 0xff;
    next[4] = seq % 4;
    const diff = computePacketDiff(prev, next);
    lastFrameRef.current = next;
    setDiffTraces((old) =>
      [
        {
          id: `mock-${Date.now()}-${seq}`,
          timestamp: new Date().toISOString(),
          deviceKey: selectedDevice
            ? `${selectedDevice.vendorIdHex}:${selectedDevice.productIdHex}`
            : '0x3837:0x3020',
          reportIdHex: '0x00',
          actionTag,
          changedCount: diff.changedCount,
          changes: diff.changes,
          nextHex: diff.nextHex,
        },
        ...old,
      ].slice(0, 40)
    );
  }, [selectedDevice, actionTag]);

  const handleVerifySafetyGuards = useCallback(() => {
    const r1 = evaluateProbeSafety({ usagePage: 0x0001, usage: 0x0006 });
    const r2 = evaluateProbeSafety({ opName: 'enterBootloader' });
    const r3 = evaluateProbeSafety({ payload: new Uint8Array([0x55, 0xaa, 0xdf, 0x00]) });
    appendAudit('safety-self-test', r1.reason, { blocked: !r1.allowed, details: { ruleId: r1.ruleId } });
    appendAudit('safety-self-test', r2.reason, { blocked: !r2.allowed, details: { ruleId: r2.ruleId } });
    appendAudit('safety-self-test', r3.reason, { blocked: !r3.allowed, details: { ruleId: r3.ruleId } });
    addToast?.({ message: '已完成 3 项安全拦截自检并写入审计记录', type: 'success' });
  }, [appendAudit, addToast]);

  const handleRunSparklinkDeepProbe = useCallback(async () => {
    if (!selectedDevice || !isSelectedSparklink) {
      addToast?.({ message: '当前设备不是星闪 0xFFB0 设备，无需深度采集', type: 'warning' });
      return;
    }
    setIsDeepProbing(true);
    setDeepProbeProgress({ pct: 5, msg: '正在准备星闪 0xFFB0 只读深度采集...' });
    try {
      let res;
      if (selectedDevice.isMock) {
        setDeepProbeProgress({ pct: 60, msg: '正在生成脱敏星闪 PCB 与轴体库模拟样本...' });
        res = buildMockSparklinkDeepProbeResult(selectedDevice);
      } else {
        const rawDev = rawDeviceMapRef.current.get(selectedDevice._sig);
        if (!rawDev) {
          throw new Error('未找到真实 WebHID 设备句柄，请先重新扫描 WebHID');
        }
        res = await runSparklinkDeepProbe({
          hidDevice: rawDev,
          brand: webDriverMeta.reportedBrand || '',
          model: webDriverMeta.reportedModel || selectedDevice.productName || '',
          onProgress: (pct, msg) => setDeepProbeProgress({ pct, msg }),
        });
      }
      setSparklinkDeepMap((prev) => ({ ...prev, [selectedDeviceKey]: res }));
      setDeepProbeProgress({ pct: 100, msg: res.offlineAxisFallback ? '采集完成（离线未拉取到远端轴体库）' : '星闪深度采集完成（已脱敏）' });
      appendAudit(
        'sparklink-deep-probe',
        `完成 ${selectedDeviceKey} 星闪深度采集：${res.summary.keyCount} 键 / ${res.summary.totalLeds} 灯 / ${res.summary.switchCount} 款轴体`
      );
      addToast?.({
        message: res.offlineAxisFallback
          ? `已采集 ${res.summary.keyCount} 键 PCB 结构（离线暂未获取远端轴体库）`
          : `深度采集完成：${res.summary.keyCount} 键 / ${res.summary.switchCount} 款认证轴体`,
        type: res.offlineAxisFallback ? 'warning' : 'success',
      });
    } catch (err) {
      const msg = err?.message || String(err);
      setDeepProbeProgress({ pct: 0, msg: `采集失败：${msg}` });
      appendAudit('sparklink-deep-error', `星闪深度采集失败: ${msg}`);
      addToast?.({ message: `深度采集失败：${msg}`, type: 'error' });
    } finally {
      setIsDeepProbing(false);
    }
  }, [selectedDevice, isSelectedSparklink, selectedDeviceKey, webDriverMeta.reportedBrand, webDriverMeta.reportedModel, appendAudit, addToast]);

  const handleDownloadSparklinkJson = useCallback((kind) => {
    if (!activeSparklinkDeep) return;
    const isPcb = kind === 'pcb';
    const payload = isPcb ? activeSparklinkDeep.pcbAdapter : activeSparklinkDeep.axisCatalog;
    if (!payload) return;
    const safeModel = String(selectedDevice?.productName || 'SparkLink')
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .slice(0, 32);
    const vHex = selectedDevice?.vendorIdHex || '0x1CA6';
    const pHex = selectedDevice?.productIdHex || '0x0000';
    const fileName = isPcb
      ? `PCB_适配文件_${safeModel}_${vHex}_${pHex}.json`
      : `AXIS_轴体库_${safeModel}_${vHex}_${pHex}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendAudit('export-sparklink', `已单独导出 ${fileName}`);
    addToast?.({ message: `已导出 ${fileName}`, type: 'success' });
  }, [activeSparklinkDeep, selectedDevice, appendAudit, addToast]);

  const buildReport = useCallback(
    (compact = false) =>
      buildAiReadyProbeReport({
        reportId,
        appVersion,
        devices: isSelectedSparklink && selectedDevice ? [selectedDevice] : devices,
        serialPorts: isSelectedSparklink ? [] : serialPorts,
        diffTraces,
        hardwareChecklist,
        auditEntries,
        webDriverMeta: isSelectedSparklink ? null : webDriverMeta,
        sparklinkDeepData: activeSparklinkDeep,
        mchoseSpecialProbe: activeMchoseSpecialProbe,
        specialHardwareDeclaration:
          specialControlTypes.length > 0 || specialLocationNote.trim()
            ? {
                controlTypes: specialControlTypes,
                locationNote: specialLocationNote.trim(),
              }
            : null,
        submitterName,
        compact,
      }),
    [
      reportId,
      appVersion,
      devices,
      selectedDevice,
      isSelectedSparklink,
      serialPorts,
      diffTraces,
      hardwareChecklist,
      auditEntries,
      webDriverMeta,
      activeSparklinkDeep,
      activeMchoseSpecialProbe,
      specialControlTypes,
      specialLocationNote,
      submitterName,
    ]
  );

  const jsonPreviewText = useMemo(
    () => (showJsonPreview ? JSON.stringify(buildReport(false), null, 2) : ''),
    [showJsonPreview, buildReport]
  );

  const handleCopyAiReport = useCallback(async () => {
    const payload = JSON.stringify(buildReport(true), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      addToast?.({ message: '已复制脱敏 AI-Ready 诊断 JSON', type: 'success' });
    } catch {
      addToast?.({ message: '复制失败，请使用「导出 JSON」', type: 'warning' });
    }
  }, [buildReport, addToast]);

  const handleExportReport = useCallback(() => {
    const payload = JSON.stringify(buildReport(false), null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openflux-probe-${reportId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendAudit('export-json', `已导出脱敏诊断包 openflux-probe-${reportId}.json`);
    addToast?.({ message: `已导出 openflux-probe-${reportId}.json`, type: 'success' });
  }, [buildReport, reportId, appendAudit, addToast]);

  const handleCopyShimScript = useCallback(async () => {
    if (!selectedDevice) {
      addToast?.({ message: '请先选择一台 WebHID 设备', type: 'warning' });
      return;
    }
    const script = generateWebDriverShimScript(selectedDevice, {
      ...webDriverMeta,
      hasOfficialWebDriver: true,
    });
    try {
      await navigator.clipboard.writeText(script);
      appendAudit('export-shim', `已复制 ${selectedDevice.vendorIdHex}:${selectedDevice.productIdHex} 虚拟 WebHID 模拟脚本`);
      addToast?.({ message: '已复制 DevTools 虚拟 WebHID 模拟脚本', type: 'success' });
    } catch {
      addToast?.({ message: '复制失败，请使用「下载模拟脚本 (.js)」', type: 'warning' });
    }
  }, [selectedDevice, webDriverMeta, appendAudit, addToast]);

  const handleDownloadShimScript = useCallback(() => {
    if (!selectedDevice) {
      addToast?.({ message: '请先选择一台 WebHID 设备', type: 'warning' });
      return;
    }
    const script = generateWebDriverShimScript(selectedDevice, {
      ...webDriverMeta,
      hasOfficialWebDriver: true,
    });
    const vid = selectedDevice.vendorId.toString(16).padStart(4, '0');
    const pid = selectedDevice.productId.toString(16).padStart(4, '0');
    const fileName = `openflux-mock-${vid}-${pid}.js`;
    const blob = new Blob([script], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendAudit('export-shim', `已下载虚拟 WebHID 模拟脚本 ${fileName}`);
    addToast?.({ message: `已下载 ${fileName}`, type: 'success' });
  }, [selectedDevice, webDriverMeta, appendAudit, addToast]);

  const handleCopyReportId = useCallback(async (idOverride = null) => {
    const targetId = typeof idOverride === 'string' && idOverride ? idOverride : reportId;
    try {
      await navigator.clipboard.writeText(targetId);
      addToast?.({ message: `已复制报告编号 ${targetId}`, type: 'success' });
    } catch {
      // ignore
    }
  }, [reportId, addToast]);

  const handleCopyGroupFeedback = useCallback(async () => {
    const rid = lastUploadResult?.reportId || reportId;
    const modelLabel = [webDriverMeta.reportedBrand, webDriverMeta.reportedModel || selectedDevice?.productName]
      .filter(Boolean)
      .join(' ') || '未知外设';
    const kindLabel = activeSparklinkDeep
      ? '星闪 PCB+轴体深采'
      : !isSelectedSparklink && webDriverMeta.hasOfficialWebDriver
        ? '网页驱动模拟档案'
        : '通用外设指纹';
    const parts = [`【OpenFlux 硬件探测回传】单号：${rid}`, `类型：${kindLabel}`];
    const cleanName = submitterName.trim();
    if (cleanName) parts.push(`提交人：${cleanName}`);
    parts.push(`设备：${modelLabel}`);
    if (specialControlTypes.length > 0 || specialLocationNote.trim()) {
      parts.push(`特殊按键申报：${specialControlTypes.length}项`);
    }
    if (activeMchoseSpecialProbe?.supported) {
      parts.push(`键阵特殊槽位：${activeMchoseSpecialProbe.specialSlots?.length || 0}个`);
    }
    const text = parts.join(' | ');
    try {
      await navigator.clipboard.writeText(text);
      addToast?.({ message: '已复制群内反馈文本，直接粘贴发群即可', type: 'success' });
    } catch {
      addToast?.({ message: '复制失败，请手动复制单号', type: 'warning' });
    }
  }, [
    lastUploadResult,
    reportId,
    webDriverMeta,
    selectedDevice,
    activeSparklinkDeep,
    isSelectedSparklink,
    submitterName,
    specialControlTypes,
    specialLocationNote,
    activeMchoseSpecialProbe,
    addToast,
  ]);

  const handleUploadCloud = useCallback(async () => {
    if (devices.length === 0 && serialPorts.length === 0) {
      addToast?.({ message: '请先扫描设备或载入样本后再回传', type: 'warning' });
      return;
    }
    setIsUploading(true);
    try {
      const report = buildReport(false);
      const endpointUrl = getActiveProbeUploadEndpoint();
      const res = await uploadProbeReport({
        report,
        endpointUrl,
        consentConfirmed: uploadConsent,
      });
      if (res.ok) {
        setLastUploadResult(res);
        appendAudit('cloud-upload', `已脱敏回传给开发者，回传单号 ${res.reportId} (${Math.ceil(res.sizeBytes / 1024)} KB)`);
        addToast?.({ message: `回传成功，单号：${res.reportId}`, type: 'success' });
      } else {
        appendAudit('cloud-upload-failed', `回传未完成: ${res.error}`);
        addToast?.({ message: res.error || '回传失败，请稍后重试', type: 'error' });
      }
    } finally {
      setIsUploading(false);
    }
  }, [devices.length, serialPorts.length, buildReport, uploadConsent, appendAudit, addToast]);

  return (
    <div data-testid="hid-probe-workspace" className="mx-auto w-full max-w-5xl space-y-3.5 af-page-crossfade">
      {/* 顶部标题与工具栏 */}
      <div className="af-lg-card p-3.5 rounded-[var(--radius-card,16px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[var(--radius-control,10px)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                  通用外设与接收器探测 (5G-1)
                </h2>
                <button
                  type="button"
                  onClick={handleCopyReportId}
                  title="点击复制报告编号"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <span>{reportId}</span>
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                只读采集 WebHID 完整描述符（VID / PID / Collections / Reports），支持导出无真机网页驱动模拟档案与 DevTools 注入脚本。
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <Button size="sm" variant="primary" disabled={isScanning} icon={<Search className="w-3.5 h-3.5" />} onClick={handleScanWebHid}>
              {isScanning ? '扫描中...' : '扫描 WebHID'}
            </Button>
            <Button size="sm" variant="secondary" icon={<Usb className="w-3.5 h-3.5" />} onClick={handleScanSerial}>
              检测串口
            </Button>
            <Button size="sm" variant="secondary" onClick={handleLoadMock}>
              HID 模拟样本
            </Button>
            <Button size="sm" variant="secondary" icon={<Copy className="w-3.5 h-3.5" />} onClick={handleCopyAiReport} disabled={devices.length === 0 && serialPorts.length === 0}>
              复制 AI 包
            </Button>
            <Button size="sm" variant="soft" icon={<Download className="w-3.5 h-3.5" />} onClick={handleExportReport} disabled={devices.length === 0 && serialPorts.length === 0}>
              导出 JSON
            </Button>
          </div>
        </div>
      </div>

      {/* 主工作区：左侧设备列表 + 右侧分诊/监听/核验/审计 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <div className="lg:col-span-4 af-lg-card p-3 rounded-[var(--radius-card,16px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[var(--text-primary)]">WebHID 设备</span>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">{devices.length} 项</span>
          </div>

          {devices.length === 0 ? (
            <div className="py-8 px-3 text-center space-y-1.5 border border-dashed border-[var(--border-hairline)] rounded-[var(--radius-control,10px)]">
              <p className="text-xs text-[var(--text-secondary)]">暂无已探测 WebHID 设备</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                点击「扫描 WebHID」授权外设，或点击「HID 模拟样本」预览结构。
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto custom-scrollbar pr-0.5">
              {devices.map((dev, idx) => {
                const RoleIcon = ROLE_ICON_MAP[dev.deviceRole] || Usb;
                const active = idx === selectedIdx;
                const tierCls = TIER_BADGE_MAP[dev.triage.tier] || TIER_BADGE_MAP.L3;
                return (
                  <button
                    key={`${dev.vendorIdHex}-${dev.productIdHex}-${idx}`}
                    type="button"
                    onClick={() => {
                      void stopCapture();
                      lastFrameRef.current = null;
                      setSelectedIdx(idx);
                    }}
                    className={`w-full text-left p-2.5 rounded-[var(--radius-control,10px)] border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/55'
                        : 'bg-[var(--surface-elevated)]/70 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <RoleIcon className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {dev.productName}
                        </span>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${tierCls}`}>
                        {dev.triage.tier}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[10.5px] text-[var(--text-muted)] font-mono">
                      <span>{dev.vendorIdHex}:{dev.productIdHex}</span>
                      <span>{dev.deviceRoleLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {serialPorts.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[var(--text-primary)]">WebSerial 串口（独立检测）</span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">{serialPorts.length} 项</span>
              </div>
              {serialPorts.map((port, sIdx) => (
                <div
                  key={`serial-${port.vendorIdHex}-${port.productIdHex}-${sIdx}`}
                  className="p-2.5 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{port.productName}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${TIER_BADGE_MAP.L1}`}>
                      L1
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] mt-1 font-mono">
                    {port.vendorIdHex}:{port.productIdHex} · ZMK 串口候选
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 af-lg-card p-3.5 rounded-[var(--radius-card,16px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedPill
              size="sm"
              ariaLabel="探测视图切换"
              value={subTab}
              onChange={setSubTab}
              options={[
                { value: 'overview', label: '概览与模拟档案' },
                { value: 'diff', label: '实时差分监听' },
                { value: 'checklist', label: '实物核验' },
                { value: 'audit', label: '安全审计与 JSON' },
              ]}
            />
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              只读保护已开启
            </span>
          </div>

          {subTab === 'overview' && (
            selectedDevice ? (
              <div className="space-y-3">
                {/* 清晰结构化硬件指纹摘要卡 */}
                <div className="p-3 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--text-primary)] truncate">{selectedDevice.productName}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{selectedDevice.triage.summary}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${TIER_BADGE_MAP[selectedDevice.triage.tier]}`}>
                      {selectedDevice.triage.tier} · {selectedDevice.triage.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { label: 'Vendor ID', value: selectedDevice.vendorIdHex, mono: true },
                      { label: 'Product ID', value: selectedDevice.productIdHex, mono: true },
                      { label: '设备角色', value: selectedDevice.deviceRoleLabel, mono: false },
                      { label: '可用控制通道', value: `${selectedDevice.usableChannels.length} 个`, mono: true },
                      { label: '已隔离输入/非控', value: `${selectedDevice.blockedChannels.length} 个`, mono: true },
                      { label: '序列号状态', value: selectedDevice.serialInfo.isPlaceholder ? '占位/无SN' : '已脱敏', mono: false },
                    ].map((cell) => (
                      <div
                        key={cell.label}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)]"
                      >
                        <div className="text-[10px] text-[var(--text-muted)]">{cell.label}</div>
                        <div className={`text-xs font-semibold text-[var(--text-primary)] mt-0.5 ${cell.mono ? 'font-mono tabular-nums' : ''}`}>
                          {cell.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-[11.5px] text-[var(--text-primary)] bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 space-y-0.5">
                    <div><span className="text-[var(--text-muted)]">建议动作：</span>{selectedDevice.triage.nextAction}</div>
                    {selectedDevice.triage.recommendedMode && (
                      <div><span className="text-[var(--text-muted)]">推荐接入模式：</span><span className="font-mono">{selectedDevice.triage.recommendedMode}</span></div>
                    )}
                  </div>
                </div>

                {/* 智能分流：星闪 0xFFB0 设备专属深度采集卡片 vs 其他外设网页驱动模拟卡片 */}
                {isSelectedSparklink ? (
                  <div
                    data-testid="probe-sparklink-deep-card"
                    className="p-3 rounded-[var(--radius-control,10px)] border border-emerald-500/35 bg-emerald-500/8 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)]">
                            星闪 0xFFB0 深度适配与轴体库采集
                          </div>
                          <div className="text-[10.5px] text-[var(--text-secondary)]">
                            已识别为星闪方案设备，只读直采矩阵、灯珠拓扑、固件参数与认证轴体库（自动剔除真实序列号）。
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        data-testid="probe-sparklink-deep-btn"
                        disabled={isDeepProbing}
                        icon={<Cpu className="w-3.5 h-3.5" />}
                        onClick={handleRunSparklinkDeepProbe}
                      >
                        {isDeepProbing ? '采集中...' : activeSparklinkDeep ? '重新深度采集' : '采集星闪 PCB + 轴体库'}
                      </Button>
                    </div>

                    {(isDeepProbing || deepProbeProgress.msg) && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[var(--surface-card)] overflow-hidden border border-[var(--border-hairline)]">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-200"
                            style={{ width: `${Math.max(0, Math.min(100, deepProbeProgress.pct))}%` }}
                          />
                        </div>
                        <div className="text-[10.5px] text-[var(--text-secondary)]">{deepProbeProgress.msg}</div>
                      </div>
                    )}

                    {activeSparklinkDeep && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { label: '物理按键', value: `${activeSparklinkDeep.summary.keyCount} 键` },
                            { label: '推导配列', value: activeSparklinkDeep.summary.layoutName },
                            { label: '灯珠总数', value: `${activeSparklinkDeep.summary.totalLeds} 颗` },
                            { label: '认证轴体', value: `${activeSparklinkDeep.summary.switchCount} 款` },
                          ].map((cell) => (
                            <div
                              key={cell.label}
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)]"
                            >
                              <div className="text-[10px] text-[var(--text-muted)]">{cell.label}</div>
                              <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">{cell.value}</div>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10.5px] text-emerald-700 dark:text-emerald-300 font-medium">
                            {activeSparklinkDeep.offlineAxisFallback
                              ? '离线降级：仅包含 PCB 结构（已脱敏，未含 SN）'
                              : '已就绪：点击下方回传将一并打包 PCB 与轴体库（零真实序列号）'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button size="sm" variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleDownloadSparklinkJson('pcb')}>
                              导出 PCB JSON
                            </Button>
                            <Button size="sm" variant="soft" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleDownloadSparklinkJson('axis')}>
                              导出轴体 JSON
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-[var(--radius-control,10px)] border border-[var(--accent-color)]/30 bg-[var(--accent-soft)]/35 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          data-testid="probe-has-webdriver-checkbox"
                          checked={webDriverMeta.hasOfficialWebDriver}
                          onChange={(e) =>
                            setWebDriverMeta((prev) => ({
                              ...prev,
                              hasOfficialWebDriver: e.target.checked,
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[var(--accent-color)] cursor-pointer"
                        />
                        <Globe className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        <span>该设备有官方网页驱动（导出时附带完整无真机 WebHID 模拟档案）</span>
                      </label>
                    </div>

                    {webDriverMeta.hasOfficialWebDriver && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={webDriverMeta.reportedBrand}
                          onChange={(e) => setWebDriverMeta((prev) => ({ ...prev, reportedBrand: e.target.value }))}
                          placeholder="品牌名称（选填）"
                          className="px-2.5 py-1.5 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                        />
                        <input
                          type="text"
                          value={webDriverMeta.reportedModel}
                          onChange={(e) => setWebDriverMeta((prev) => ({ ...prev, reportedModel: e.target.value }))}
                          placeholder="完整型号（选填）"
                          className="px-2.5 py-1.5 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                        />
                        <input
                          type="url"
                          value={webDriverMeta.officialWebDriverUrl}
                          onChange={(e) => setWebDriverMeta((prev) => ({ ...prev, officialWebDriverUrl: e.target.value }))}
                          placeholder="网页驱动网址 https://..."
                          className="px-2.5 py-1.5 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        无真机时，把模拟脚本粘贴到目标网页驱动 DevTools 控制台即可虚拟连接并记录全部 TX 报文（不含真实序列号）。
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button size="sm" variant="secondary" icon={<Code2 className="w-3.5 h-3.5" />} onClick={handleCopyShimScript}>
                          复制模拟脚本
                        </Button>
                        <Button size="sm" variant="soft" icon={<Download className="w-3.5 h-3.5" />} onClick={handleDownloadShimScript}>
                          下载 .js
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 迈从特殊按键 / 旋钮键阵只读探测与人工补充申报 */}
                {isSelectedMchose && (
                  <div
                    data-testid="probe-mchose-special-card"
                    className="p-3 rounded-[var(--radius-control,10px)] border border-[var(--accent-color)]/30 bg-[var(--accent-soft)]/30 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-bold text-[var(--text-primary)]">
                          迈从特殊按键 / 旋钮键阵探测（只读）
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          自动扫描 GLW 键阵中超出常规矩阵的多功能键、双击槽位、静音滚轮与旋钮通道，便于快速完成新机型适配。
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        loading={isMchoseProbing}
                        data-testid="probe-mchose-special-btn"
                        icon={<Search className="w-3.5 h-3.5" />}
                        onClick={handleRunMchoseSpecialProbe}
                      >
                        {isMchoseProbing ? '探测中...' : '探测特殊按键'}
                      </Button>
                    </div>
                    {mchoseProbeProgress.msg && (
                      <div className="text-[11px] text-[var(--text-secondary)] font-mono">
                        {mchoseProbeProgress.msg}
                      </div>
                    )}
                    {activeMchoseSpecialProbe?.supported && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(activeMchoseSpecialProbe.detectedControls || []).map((ctrl) => (
                          <span
                            key={ctrl.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border border-[var(--accent-color)]/30 bg-[var(--surface-card)] text-[var(--text-primary)]"
                          >
                            {ctrl.title} ({(ctrl.slots || []).map((s) => `${s.label}#${s.keyIndex}`).join(' / ')})
                          </span>
                        ))}
                        {(activeMchoseSpecialProbe.detectedControls || []).length === 0 && (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            未发现已知签名特殊槽位，共扫描 {activeMchoseSpecialProbe.specialSlots?.length || 0} 个扩展槽位。
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div
                  data-testid="probe-special-declaration-card"
                  className="p-3 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      特殊物理按键 / 旋钮补充申报（选填）
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setSpecialDeclOpen((v) => !v)}
                    >
                      {specialDeclOpen ? '收起' : specialControlTypes.length > 0 || specialLocationNote.trim() ? '已填写' : '展开申报'}
                    </Button>
                  </div>
                  {specialDeclOpen && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        若该设备配有未自动适配的侧边键、旋钮或滚轮，请勾选类型并简述位置与触发方式，回传后可直接用于手动精准适配。
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {SPECIAL_CONTROL_TYPE_OPTIONS.map((opt) => {
                          const active = specialControlTypes.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleToggleSpecialControlType(opt.id)}
                              className={`af-press px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                                active
                                  ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent-color)]/60'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        maxLength={300}
                        data-testid="probe-special-location-input"
                        value={specialLocationNote}
                        onChange={(e) => setSpecialLocationNote(e.target.value)}
                        placeholder="位置与行为备注，例如：左侧边上方多功能键（单击切配置/双击开驱动）；右上角滚轮按下静音"
                        className="w-full px-2.5 py-1.5 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                      />
                    </div>
                  )}
                </div>

                {/* 只读脱敏回传告知书与单号回执卡 (Stage 5G-2 · 不暴露服务器真实地址) */}
                <div
                  data-testid="probe-upload-notice"
                  className="p-3.5 rounded-[var(--radius-control,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>回传前须知与隐私保护说明</span>
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      回传完成后将生成专属单号，发至交流群即可定位处理
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      {
                        step: '1. 关闭冲突驱动',
                        desc: '请先退出厂商官方驱动或网页驱动，防止接口被独占导致信息不全。',
                      },
                      {
                        step: '2. 仅只读脱敏采集',
                        desc: '绝不改键或刷写固件，自动剥离真实序列号、本机路径与系统输入页。',
                      },
                      {
                        step: '3. 凭回传单号跟进',
                        desc: '数据直达开发者诊断暂存库，把回传单号发至交流群即可对应认领。',
                      },
                    ].map((card) => (
                      <div
                        key={card.step}
                        className="p-2.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-1"
                      >
                        <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                          {card.step}
                        </div>
                        <p className="text-[10.5px] leading-relaxed text-[var(--text-secondary)]">
                          {card.desc}
                        </p>
                      </div>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      data-testid="probe-upload-consent"
                      checked={uploadConsent}
                      onChange={(e) => setUploadConsent(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[var(--accent-color)] cursor-pointer"
                    />
                    <span>我已阅读上述告知书，确认报告已脱敏，同意提交给开发者用于设备适配排查</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      data-testid="probe-submitter-input"
                      value={submitterName}
                      onChange={(e) => setSubmitterName(e.target.value)}
                      placeholder="群昵称 / 称呼（选填，便于群内对应认领）"
                      className="flex-1 min-w-[220px] px-2.5 py-1.5 rounded-[var(--radius-control,8px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      data-testid="probe-upload-btn"
                      disabled={!uploadConsent || isUploading || (devices.length === 0 && serialPorts.length === 0)}
                      icon={<UploadCloud className="w-3.5 h-3.5" />}
                      onClick={handleUploadCloud}
                    >
                      {isUploading ? '回传中...' : '一键脱敏回传给开发者'}
                    </Button>
                  </div>

                  {lastUploadResult?.reportId && (
                    <div
                      data-testid="probe-upload-receipt"
                      className="p-3 rounded-[var(--radius-control-inner,10px)] border border-emerald-500/30 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          <span>回传成功，请将以下专属单号发至交流群：</span>
                        </div>
                        <div className="text-[15px] font-mono font-bold tracking-wide text-[var(--text-primary)]">
                          {lastUploadResult.reportId}
                        </div>
                        <p className="text-[10.5px] text-[var(--text-secondary)]">
                          无需手动发送 JSON 文件，开发者凭此单号即可在本地工作台拉取对应报告。
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Copy className="w-3.5 h-3.5" />}
                          onClick={() => handleCopyReportId(lastUploadResult.reportId)}
                        >
                          复制单号
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<ClipboardCheck className="w-3.5 h-3.5" />}
                          onClick={handleCopyGroupFeedback}
                        >
                          复制群内反馈文本
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 结构化 HID 接口与报文结构表 */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    HID 接口与报文结构明细（{selectedDevice.collections.length} 项）
                  </div>
                  <div className="overflow-x-auto rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)]">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-[var(--surface-elevated)] text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">UsagePage</th>
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">Usage</th>
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">通道状态</th>
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">IN (RID/长度)</th>
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">OUT (RID/长度)</th>
                          <th className="py-1.5 px-2.5 font-semibold whitespace-nowrap">FEATURE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDevice.collections.map((col) => (
                          <tr
                            key={col.index}
                            className="border-b last:border-b-0 border-[var(--border-hairline)] bg-[var(--surface-card)]"
                          >
                            <td className="py-1.5 px-2.5 font-mono font-semibold text-[var(--text-primary)] whitespace-nowrap">{col.usagePageHex}</td>
                            <td className="py-1.5 px-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{col.usageHex}</td>
                            <td className="py-1.5 px-2.5 whitespace-nowrap">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                  col.allowed
                                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                    : col.channelKind === 'system-input'
                                      ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                      : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                }`}
                              >
                                {col.allowed ? '可用控制' : col.channelKind === 'system-input' ? '系统输入(隔离)' : '媒体/非控'}
                              </span>
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{formatReportSummary(col.inputReports)}</td>
                            <td className="py-1.5 px-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{formatReportSummary(col.outputReports)}</td>
                            <td className="py-1.5 px-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{formatReportSummary(col.featureReports)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                请先在左侧选择一台 WebHID 设备，或点击顶部「扫描 WebHID」/「HID 模拟样本」。
              </div>
            )
          )}

          {subTab === 'diff' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {ACTION_TAGS.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setActionTag(tag.id)}
                      className={`px-2 py-1 rounded-[var(--radius-control,8px)] text-[11px] font-medium border cursor-pointer ${
                        actionTag === tag.id
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {selectedDevice?.isMock && isCapturing && (
                    <Button size="sm" variant="secondary" icon={<Activity className="w-3.5 h-3.5" />} onClick={handleSimulateDiffFrame}>
                      模拟触发帧
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={isCapturing ? 'soft' : 'primary'}
                    icon={isCapturing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    onClick={handleToggleCapture}
                  >
                    {isCapturing ? '停止监听' : '开始只读监听'}
                  </Button>
                </div>
              </div>

              <div className="max-h-[340px] overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                {diffTraces.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-[var(--radius-control,10px)]">
                    尚未捕获到报文变化。开启只读监听后按压外设按键或点击切换开关即可实时高亮变化字节。
                  </div>
                ) : (
                  diffTraces.map((tr) => (
                    <div
                      key={tr.id}
                      className="p-2.5 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--text-muted)]">
                        <span>{tr.deviceKey} · RID {tr.reportIdHex} · {tr.actionTag}</span>
                        <span>变化 {tr.changedCount} 字节</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {tr.changes.map((c) => (
                          <span
                            key={c.offset}
                            className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] text-[10px] font-mono font-semibold"
                          >
                            [{c.offset}] {c.prevHex} → {c.nextHex}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {subTab === 'checklist' && (
            <div className="space-y-3">
              {[
                { key: 'connectionStable', label: '连接与识别稳定性', options: ['正常', '偶发断连', '未识别'] },
                { key: 'keyFeedback', label: '按键反馈与矩阵', options: ['正常', '键位错位', '无响应'] },
                { key: 'lightingStatus', label: '背光与侧翼/顶部灯带', options: ['正常', '偏色/未亮', '不适用'] },
                { key: 'wakeBehavior', label: '2.4G 休眠与唤醒', options: ['正常', '需重插拔', '不适用'] },
              ].map((item) => (
                <div
                  key={item.key}
                  className="p-2.5 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</span>
                  <div className="flex items-center gap-1.5">
                    {item.options.map((opt) => {
                      const active = hardwareChecklist[item.key] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setHardwareChecklist((prev) => ({ ...prev, [item.key]: opt }))}
                          className={`px-2.5 py-1 rounded-[var(--radius-control,8px)] text-[11px] font-medium border cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                              : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                  补充现象说明（导出时会自动剔除本机路径）
                </label>
                <textarea
                  rows={3}
                  value={hardwareChecklist.notes}
                  onChange={(e) => setHardwareChecklist((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="例如：插入接收器后鼠标休眠 5 分钟无法自动唤醒，或某组灯珠显示异常..."
                  className="w-full rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            </div>
          )}

          {subTab === 'audit' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="neutral">记录 {auditStats.total} 条</Badge>
                  <Badge variant="neutral">已拦截 {auditStats.blockedCount} 次</Badge>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400">
                    <Check className="w-3 h-3" /> 零真实序列号
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400">
                    <Check className="w-3 h-3" /> 零本机路径
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="secondary" icon={<ShieldAlert className="w-3.5 h-3.5" />} onClick={handleVerifySafetyGuards}>
                    验证安全拦截
                  </Button>
                  <Button size="sm" variant="secondary" icon={<FileJson className="w-3.5 h-3.5" />} onClick={() => setShowJsonPreview((v) => !v)}>
                    {showJsonPreview ? '收起 JSON' : '预览 JSON'}
                  </Button>
                </div>
              </div>

              <div className="max-h-[200px] overflow-y-auto custom-scrollbar space-y-1 pr-0.5">
                {auditEntries.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-[var(--radius-control,10px)]">
                    暂无审计事件。扫描设备或点击「验证安全拦截」即可生成带时间戳的不可变审计记录。
                  </div>
                ) : (
                  auditEntries.slice().reverse().map((e) => (
                    <div
                      key={e.id}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 flex items-start gap-2 text-[11px]"
                    >
                      {e.blocked ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[var(--text-primary)] break-words">{e.summary}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">
                          {e.timestamp} · {e.type}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {showJsonPreview && (
                <pre className="p-2.5 rounded-[var(--radius-control,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[10.5px] font-mono text-[var(--text-secondary)] max-h-[240px] overflow-auto custom-scrollbar whitespace-pre-wrap break-all">
                  {jsonPreviewText}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
