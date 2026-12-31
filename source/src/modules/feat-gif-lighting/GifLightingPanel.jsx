import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  Film,
  HelpCircle,
  Layers,
  Maximize2,
  Monitor,
  PaintBucket,
  Paintbrush,
  Pause,
  Pencil,
  Pipette,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Modal,
  OptionChipGroup,
  SegmentedPill,
  SettingGroup,
  SettingRow,
  Slider,
  Switch,
  ToggleSetting,
} from '../../ui-kit/index.js';
import {
  GIF_LAYOUT_PRESETS,
  GIF_LIGHTING_PRESETS,
  MAX_GIF_SEQUENCES,
  RGB_LIVE_CAPABILITY_ID,
  applyBrightnessToRgbFrame,
  consumePendingGifAiRecipe,
  createBlankFrame,
  createCustomGifSequence,
  createDefaultGifLibrary,
  deleteFrameAt,
  deserializeGifLibraryFromBlob,
  downloadLayoutTemplatePng,
  downloadLayoutTemplateSvg,
  duplicateFrameAt,
  fillFrameColor,
  generateLayoutMaskSvg,
  generatePresetFrames,
  getGifStreamState,
  getPresetPhysicalLayout,
  moveFrame,
  normalizePhysicalLayout,
  paintKeyInFrame,
  registerGifLightingAiController,
  resizeRgbFrame,
  sampleRgbaToKeyRgb,
  serializeGifLibraryForBlob,
  setDeviceGifOverlaySource,
  startPersistentGifStream,
  stopPersistentGifStream,
  subscribeGifStreamState,
  updatePersistentGifStream,
} from './index.js';
import AlignedGifKeyboardCanvas from './AlignedGifKeyboardCanvas.jsx';
import ColorPickerPopover from './ColorPickerPopover.jsx';

function getHostServices() {
  return typeof globalThis !== 'undefined' ? globalThis.__OPENFLUX_HOST_SERVICES__ || null : null;
}

function getHostRgbSyncEngine() {
  return (
    getHostServices()?.rgbSyncEngine ||
    (typeof globalThis !== 'undefined' ? globalThis.__OPENFLUX_RGB_SYNC_ENGINE__ : null) ||
    null
  );
}

function getHostModuleRegistry() {
  return getHostServices()?.moduleRegistry || null;
}

function getHostAiGifKeyframeRecipes() {
  const recipes = getHostServices()?.aiLightingRecipe?.AI_GIF_KEYFRAME_RECIPES;
  return Array.isArray(recipes) ? recipes : [];
}

function callHostBuildGifKeyframeAiPrompt(styleHint, layout) {
  const fn = getHostServices()?.aiLightingRecipe?.buildGifKeyframeAiPrompt;
  if (typeof fn === 'function') return fn(styleHint, layout);
  return `请为键盘布局生成 GIF 关键帧灯效 JSON（风格：${styleHint || '自定义'}）。`;
}

function callHostValidateGifKeyframeRecipe(rawOrObj, layout) {
  const fn = getHostServices()?.aiLightingRecipe?.validateAndCompileGifKeyframeRecipe;
  if (typeof fn === 'function') return fn(rawOrObj, layout);
  return { ok: false, error: '当前宿主未提供 AI 关键帧校验服务' };
}

function callHostGetAiMcpStatus() {
  const fn = getHostServices()?.aiLightingBridge?.getAiMcpStatus;
  if (typeof fn === 'function') return fn();
  return Promise.resolve(null);
}

function callHostSubscribeAiMcpStatus(listener) {
  const fn = getHostServices()?.aiLightingBridge?.subscribeAiMcpStatus;
  if (typeof fn === 'function') return fn(listener);
  return () => {};
}

export { generatePresetFrames, sampleRgbaToKeyRgb, GIF_LIGHTING_PRESETS };

const BLOB_LIBRARY_KEY = 'custom-gif-lighting-library-v3';
const LEGACY_BLOB_ASSET_KEY = 'custom-gif-lighting-asset-v2';
const STORAGE_PREFS_KEY = 'gif-lighting-prefs-v2';
const MAX_IMPORT_FRAMES = 36;
const SAMPLE_CANVAS_W = 120;
const SAMPLE_CANVAS_H = 44;

const CREATE_FPS_OPTIONS = [
  { value: '6', label: '6 FPS' },
  { value: '10', label: '10 FPS' },
  { value: '15', label: '15 FPS' },
  { value: '24', label: '24 FPS' },
];

const CREATE_TEMPLATE_OPTIONS = [
  { value: 'blank', label: '空白画布' },
  { value: 'duplicate', label: '复制当前' },
  { value: 'heartbeat-ecg', label: '心电图' },
];

const SPEED_QUICK_OPTIONS = [
  { value: 0.5, label: '0.5x' },
  { value: 1.0, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2.0, label: '2x' },
];

const PAINT_SWATCHES = [
  '#38BDF8',
  '#22D3EE',
  '#34D399',
  '#A3E635',
  '#FACC15',
  '#FB923C',
  '#F43F5E',
  '#E879F9',
  '#818CF8',
  '#F4F4F5',
];

function resolveCapabilitiesClient(host, capClient, capabilityBus) {
  if (capClient && typeof capClient.acquireLease === 'function') return capClient;
  if (host?.capabilities && typeof host.capabilities.acquireLease === 'function') {
    return host.capabilities;
  }
  if (capabilityBus && typeof capabilityBus.acquireLease === 'function') {
    return capabilityBus;
  }
  return null;
}

function resolveRgbProvider(host, capClient, capabilityBus, deviceKey) {
  const client = resolveCapabilitiesClient(host, capClient, capabilityBus);
  if (!client || typeof client.getProvider !== 'function') return null;
  if (client.deviceKey || client.getProvider.length <= 1) {
    return client.getProvider(RGB_LIVE_CAPABILITY_ID);
  }
  if (deviceKey) {
    return client.getProvider(deviceKey, RGB_LIVE_CAPABILITY_ID);
  }
  return null;
}

function requestExclusiveRgbLease(client, deviceKey, options) {
  if (!client || typeof client.acquireLease !== 'function') {
    throw new Error('当前宿主未提供能力总线租约接口');
  }
  const isBusScoped =
    !client.deviceKey &&
    Boolean(deviceKey) &&
    ((typeof client.has === 'function' && client.has.length >= 2) ||
      typeof client.getCapabilities === 'function' ||
      client.acquireLease.length >= 2);

  if (isBusScoped) {
    return client.acquireLease(deviceKey, RGB_LIVE_CAPABILITY_ID, options);
  }
  return client.acquireLease(RGB_LIVE_CAPABILITY_ID, options);
}

/**
 * 利用浏览器 ImageDecoder（支持多帧 GIF/WebP）或 Canvas 2D 按物理配列坐标采样 RGBA 图像
 */
async function decodeImageFileToRgbFrames(file, layout) {
  if (!file) {
    throw new Error('未选择有效图片或 GIF 文件');
  }
  if (typeof document === 'undefined') {
    throw new Error('当前环境不支持 Canvas 2D 采样');
  }

  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_CANVAS_W;
  canvas.height = SAMPLE_CANVAS_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('无法初始化 Canvas 2D 渲染上下文');
  }

  const sampledFrames = [];
  let detectedFps = 12;
  const targetKeyCount = layout?.keys?.length || 68;

  if (
    typeof globalThis.ImageDecoder === 'function' &&
    typeof file.arrayBuffer === 'function'
  ) {
    try {
      const mimeType =
        file.type || (file.name?.toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/png');
      const supported =
        typeof globalThis.ImageDecoder.isTypeSupported === 'function'
          ? await globalThis.ImageDecoder.isTypeSupported(mimeType)
          : true;

      if (supported) {
        const buffer = await file.arrayBuffer();
        const decoder = new globalThis.ImageDecoder({ data: buffer, type: mimeType });
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;
        const totalFrames = Math.max(1, Math.min(MAX_IMPORT_FRAMES, track?.frameCount || 1));
        const durationsUs = [];

        for (let i = 0; i < totalFrames; i += 1) {
          const decoded = await decoder.decode({ frameIndex: i });
          const videoFrame = decoded.image;
          ctx.clearRect(0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
          ctx.drawImage(videoFrame, 0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
          const imageData = ctx.getImageData(0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
          sampledFrames.push(
            sampleRgbaToKeyRgb(imageData.data, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H, targetKeyCount, 100, layout)
          );
          if (typeof videoFrame.duration === 'number' && videoFrame.duration > 0) {
            durationsUs.push(videoFrame.duration);
          }
          videoFrame.close?.();
        }
        decoder.close?.();

        if (durationsUs.length > 0) {
          const avgUs = durationsUs.reduce((acc, v) => acc + v, 0) / durationsUs.length;
          detectedFps = Math.max(4, Math.min(30, Math.round(1_000_000 / Math.max(16_000, avgUs))));
        }

        if (sampledFrames.length > 0) {
          return { frames: sampledFrames, fps: detectedFps };
        }
      }
    } catch {
      // 回退至标准 Canvas 2D 单帧采样
    }
  }

  let sourceBitmap = null;
  if (typeof globalThis.createImageBitmap === 'function') {
    sourceBitmap = await globalThis.createImageBitmap(file);
    ctx.clearRect(0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
    ctx.drawImage(sourceBitmap, 0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
    sourceBitmap.close?.();
  } else {
    const objectUrl = URL.createObjectURL(file);
    try {
      await new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => {
          ctx.clearRect(0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
          ctx.drawImage(img, 0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
          resolve();
        };
        img.onerror = () => reject(new Error('图片解码失败，请确认文件格式有效'));
        img.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const imgData = ctx.getImageData(0, 0, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H);
  sampledFrames.push(
    sampleRgbaToKeyRgb(imgData.data, SAMPLE_CANVAS_W, SAMPLE_CANVAS_H, targetKeyCount, 100, layout)
  );
  return { frames: sampledFrames, fps: detectedFps };
}

function serializeAssetForBlob(asset) {
  return {
    name: asset.name,
    fps: asset.fps,
    keyCount: asset.keyCount,
    updatedAt: Date.now(),
    frames: asset.frames.map((frame) => Array.from(frame)),
  };
}

function deserializeAssetFromBlob(raw, targetKeyCount) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.frames) || raw.frames.length === 0) {
    return null;
  }
  const frames = raw.frames
    .map((arr) => {
      const bytes = arr instanceof Uint8Array ? arr : new Uint8Array(arr);
      return resizeRgbFrame(bytes, targetKeyCount);
    })
    .filter((f) => f.length === targetKeyCount * 3);

  if (frames.length === 0) return null;
  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '自定义动画',
    fps: typeof raw.fps === 'number' && raw.fps >= 1 ? raw.fps : 10,
    keyCount: targetKeyCount,
    frames,
  };
}

function buildFrameThumbnailStyle(frameRgb, brightness) {
  if (!(frameRgb instanceof Uint8Array) || frameRgb.length < 3) {
    return { backgroundColor: 'var(--surface-elevated)' };
  }
  const scaled = applyBrightnessToRgbFrame(frameRgb, brightness);
  const keyTotal = Math.floor(scaled.length / 3);
  const stops = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const idx = Math.min(keyTotal - 1, Math.floor(ratio * Math.max(0, keyTotal - 1))) * 3;
    return `rgb(${scaled[idx]}, ${scaled[idx + 1]}, ${scaled[idx + 2]})`;
  });
  return {
    backgroundImage: `linear-gradient(125deg, ${stops.join(', ')})`,
  };
}

/**
 * 舞台右上角悬浮状态卡 (`device.stage.overlay` 槽位 `gif-stream-badge`)
 */
export function GifStreamStageBadge({ deviceSummary }) {
  const deviceKey = deviceSummary?.deviceKey || '__default__';
  const [streamState, setStreamState] = useState(() => getGifStreamState(deviceKey));

  useEffect(() => {
    setStreamState(getGifStreamState(deviceKey));
    return subscribeGifStreamState((changedKey, nextState) => {
      if (changedKey === deviceKey) {
        setStreamState(nextState);
      }
    });
  }, [deviceKey]);

  if (!streamState.streaming) {
    return null;
  }

  const total = Math.max(1, streamState.frameCount || 1);
  const current = Math.min(total, (streamState.frameIndex || 0) + 1);
  const pct = Math.round((current / total) * 100);

  return (
    <div
      data-testid="gif-stream-stage-badge"
      className="af-lg-subcard flex flex-col gap-1.5 px-2.5 py-2 min-w-[200px] max-w-[248px] border border-[var(--border-hairline)] shadow-xl backdrop-blur-md"
      style={{
        borderRadius: 'var(--radius-subcard, 12px)',
        backgroundColor: 'var(--surface-card)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Film className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
          <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
            {streamState.assetLabel || 'GIF 实时输出'}
          </span>
        </div>
        <Badge variant="accent" dot size="sm" className="shrink-0">
          {streamState.fps} FPS
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="flex-1 h-1.5 overflow-hidden bg-[var(--surface-elevated)]"
          style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
        >
          <div
            className="h-full bg-[var(--accent-color)] transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-[10.5px] font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
          {current}/{total}
        </span>
        {typeof streamState.stopFn === 'function' && (
          <Button
            size="sm"
            variant="danger"
            icon={<Square className="w-2.5 h-2.5" strokeWidth={2} />}
            onClick={() => streamState.stopFn?.()}
            className="!px-2 !py-0.5 !h-6 !text-[10.5px] shrink-0"
          >
            停止
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * 紧凑横排单帧缩略卡（迷你物理配列色点）
 */
function MiniFrameChip({ frameRgb, layout, brightness, index, isCurrent, onSelect }) {
  const scaled = useMemo(
    () => applyBrightnessToRgbFrame(frameRgb, brightness),
    [frameRgb, brightness]
  );
  const totalW = Math.max(1, Number(layout?.width) || 15);
  const totalH = Math.max(1, Number(layout?.height) || 5);
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`选择第 ${index + 1} 帧`}
      aria-pressed={isCurrent}
      className={`group shrink-0 w-[68px] flex flex-col overflow-hidden border transition-[border-color,box-shadow] duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${
        isCurrent
          ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/45 bg-[var(--accent-soft)]'
          : 'border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] hover:border-[var(--accent-color)]/50'
      }`}
      style={{ borderRadius: 'var(--radius-control-inner, 8px)' }}
    >
      <div className="relative w-full h-[26px] overflow-hidden bg-[var(--surface-elevated)]">
        <svg viewBox={`0 0 ${totalW} ${totalH}`} className="w-full h-full block" preserveAspectRatio="xMidYMid meet">
          {keys.map((k, kIdx) => {
            const off = kIdx * 3;
            const r = scaled[off] || 0;
            const g = scaled[off + 1] || 0;
            const b = scaled[off + 2] || 0;
            return (
              <rect
                key={kIdx}
                x={k.x + 0.08}
                y={k.y + 0.08}
                width={Math.max(0.2, k.w - 0.16)}
                height={Math.max(0.2, k.h - 0.16)}
                rx={0.14}
                fill={r + g + b > 18 ? `rgb(${r},${g},${b})` : 'rgba(128,128,128,0.2)'}
              />
            );
          })}
        </svg>
      </div>
      <span
        className={`py-0.5 text-[10px] font-mono tabular-nums text-center leading-none border-t border-[var(--border-hairline)] ${
          isCurrent ? 'text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)]'
        }`}
      >
        #{index + 1}
      </span>
    </button>
  );
}

/**
 * GIF 实时灯效配置主面板 (`device.lighting.subtab` 槽位 `gif-lighting`)
 *
 * 布局重构目标：
 * - 严格基于真实物理配列渲染与采样（空格/Enter/Shift/方向键等宽键严格 1:1 对齐）
 * - 紧凑三栏横排 + 底部单行帧胶片，适配 5:5 下半区无需来回竖向滚动
 * - 支持手动新建空白帧、复制/排序/删除帧、直接在物理配列上逐键涂色/擦除/吸色
 * - 提供「放大编辑」弹窗工作台，轻松完成复杂多帧 GIF 创作与素材导入导出
 */
export function GifLightingPanel({
  deviceSummary = null,
  host = null,
  capClient = null,
  capabilityBus = null,
  physicalLayout = null,
  matrixData = null,
  spaceLedIndices = null,
  spaceLedCount = 0,
  onFramePreview = null,
}) {
  const deviceKey = deviceSummary?.deviceKey || '__default__';
  const fileInputRef = useRef(null);
  const jsonImportRef = useRef(null);

  const matrixMeta = useMemo(() => {
    const provider = resolveRgbProvider(host, capClient, capabilityBus, deviceKey);
    return typeof provider?.getMatrixMeta === 'function' ? provider.getMatrixMeta() : null;
  }, [host, capClient, capabilityBus, deviceKey]);

  const hardwareKeyCount = useMemo(() => {
    const resolved = Number(matrixMeta?.keyCount || deviceSummary?.keyCount || 68);
    return Number.isFinite(resolved) && resolved > 0 ? Math.trunc(resolved) : 68;
  }, [matrixMeta?.keyCount, deviceSummary?.keyCount]);

  const resolvedSpaceLedIndices = useMemo(() => {
    if (Array.isArray(spaceLedIndices) && spaceLedIndices.length >= 2) return spaceLedIndices;
    if (Array.isArray(matrixMeta?.spaceLedIndices) && matrixMeta.spaceLedIndices.length >= 2) {
      return matrixMeta.spaceLedIndices;
    }
    if (Array.isArray(deviceSummary?.spaceLedIndices) && deviceSummary.spaceLedIndices.length >= 2) {
      return deviceSummary.spaceLedIndices;
    }
    return [];
  }, [spaceLedIndices, matrixMeta?.spaceLedIndices, deviceSummary?.spaceLedIndices]);

  const resolvedSpaceLedCount = useMemo(
    () =>
      Math.max(
        resolvedSpaceLedIndices.length,
        Math.trunc(Number(spaceLedCount) || 0),
        Math.trunc(Number(matrixMeta?.spaceLedCount) || 0),
        Math.trunc(Number(deviceSummary?.spaceLedCount) || 0)
      ),
    [resolvedSpaceLedIndices.length, spaceLedCount, matrixMeta?.spaceLedCount, deviceSummary?.spaceLedCount]
  );

  const [layoutOverride, setLayoutOverride] = useState('auto');

  const hostLayoutRaw = physicalLayout || deviceSummary?.physicalLayout || null;

  const detectedHostLayout = useMemo(
    () =>
      hostLayoutRaw
        ? normalizePhysicalLayout(hostLayoutRaw, {
            keyCount: hardwareKeyCount,
            overrideId: 'auto',
            matrixData,
            spaceLedIndices: resolvedSpaceLedIndices,
            spaceLedCount: resolvedSpaceLedCount,
          })
        : null,
    [hostLayoutRaw, hardwareKeyCount, matrixData, resolvedSpaceLedIndices, resolvedSpaceLedCount]
  );

  // 宿主已正式检测到物理配列（真实布局/VIA定义/Vial LZMA/矩阵识别）时锁定真实配列，避免手动切换导致键位与帧长度错位
  const hasFormalLayout = Boolean(
    detectedHostLayout &&
      detectedHostLayout.keys.length > 0 &&
      detectedHostLayout.source !== 'auto-inferred' &&
      detectedHostLayout.source !== 'preset' &&
      detectedHostLayout.source !== 'default'
  );

  const resolvedLayout = useMemo(() => {
    if (hasFormalLayout && detectedHostLayout) {
      return detectedHostLayout;
    }
    return normalizePhysicalLayout(hostLayoutRaw, {
      keyCount: hardwareKeyCount,
      overrideId: layoutOverride,
      matrixData,
      spaceLedIndices: resolvedSpaceLedIndices,
      spaceLedCount: resolvedSpaceLedCount,
    });
  }, [
    hasFormalLayout,
    detectedHostLayout,
    hostLayoutRaw,
    hardwareKeyCount,
    layoutOverride,
    matrixData,
    resolvedSpaceLedIndices,
    resolvedSpaceLedCount,
  ]);

  const layoutSpaceMeta = useMemo(
    () => ({
      primaryKeyCount: resolvedLayout.primaryKeyCount || resolvedLayout.keys.length,
      spaceKeyFlatIndex: Number.isInteger(resolvedLayout.spaceKeyFlatIndex)
        ? resolvedLayout.spaceKeyFlatIndex
        : -1,
      spaceSubLedFlatIndices: Array.isArray(resolvedLayout.spaceSubLedFlatIndices)
        ? resolvedLayout.spaceSubLedFlatIndices
        : [],
      nonSpaceOrigIndices: Array.isArray(resolvedLayout.keys)
        ? resolvedLayout.keys
            .filter((k) => k && !k.isSpaceSubLed)
            .map((k) => (Number.isInteger(k.origFlatIndex) ? k.origFlatIndex : k.index))
        : [],
      spaceLedIndices: Array.isArray(resolvedLayout.spaceLedIndices)
        ? resolvedLayout.spaceLedIndices
        : resolvedSpaceLedIndices,
      spaceLedCount: Number(resolvedLayout.spaceLedCount || resolvedSpaceLedCount || 0),
    }),
    [resolvedLayout, resolvedSpaceLedIndices, resolvedSpaceLedCount]
  );

  const layoutKeyCount = resolvedLayout.keys.length;

  const [gifLibrary, setGifLibrary] = useState(() =>
    createDefaultGifLibrary(layoutKeyCount, resolvedLayout)
  );
  const [selectedSourceId, setSelectedSourceId] = useState('heartbeat-ecg');
  const [speed, setSpeed] = useState(1.0);
  const [brightness, setBrightness] = useState(85);
  const [loop, setLoop] = useState(true);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [activeFrameIdx, setActiveFrameIdx] = useState(() => {
    const existing = getGifStreamState(deviceKey);
    return existing.streaming ? existing.frameIndex || 0 : 0;
  });
  const [isStreaming, setIsStreaming] = useState(() => Boolean(getGifStreamState(deviceKey).streaming));
  const [isImporting, setIsImporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  // 新建/重命名多序列弹窗与顶部悬浮警示气泡
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createNameDraft, setCreateNameDraft] = useState('自定义灯效 1');
  const [createTemplate, setCreateTemplate] = useState('blank');
  const [createFps, setCreateFps] = useState('8');
  const [renameTargetId, setRenameTargetId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [usageTipOpen, setUsageTipOpen] = useState(false);
  const [usageTipPos, setUsageTipPos] = useState({ top: 64, left: 24 });
  const usageTipTriggerRef = useRef(null);
  const usageTipCloseTimerRef = useRef(null);

  // 手动逐帧绘画工具状态
  const [brushColor, setBrushColor] = useState('#38BDF8');
  const [hexDraft, setHexDraft] = useState('#38BDF8');
  const [activeTool, setActiveTool] = useState('paint'); // 'paint' | 'erase' | 'eyedropper'
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiStyleHint, setAiStyleHint] = useState('');
  const [aiJsonInput, setAiJsonInput] = useState('');
  const [aiErrors, setAiErrors] = useState([]);
  const [mcpInfo, setMcpInfo] = useState(null);
  const [rgbSyncBlendState, setRgbSyncBlendState] = useState(() => ({
    available: Boolean(getHostModuleRegistry()?.isEnabled?.('feat-rgb-sync')),
    running: Boolean(getHostRgbSyncEngine()?.getSnapshot?.().running),
    enabled: Boolean(getHostRgbSyncEngine()?.getLiveConfig?.().devicePrefs?.[deviceKey]?.gifOverlayEnabled),
  }));

  const leaseRef = useRef(null);
  const timerRef = useRef(null);
  const frameCursorRef = useRef(0);
  const framesRef = useRef([]);
  const brightnessRef = useRef(brightness);
  const loopRef = useRef(loop);
  const frameWriteInFlightRef = useRef(false);
  const consecutiveErrorsRef = useRef(0);
  const saveAssetTimerRef = useRef(null);
  const hydratedKeyRef = useRef('');
  const userTouchedSourceRef = useRef(false);

  brightnessRef.current = brightness;
  loopRef.current = loop;

  // 挂载时从 host.storage / host.blobStorage 恢复偏好与多序列库（自动兼容迁移旧版单条资产，允许空库）
  useEffect(() => {
    const hydrateToken = `${deviceKey}:${layoutKeyCount}`;
    if (hydratedKeyRef.current === hydrateToken) return undefined;
    hydratedKeyRef.current = hydrateToken;

    let alive = true;
    if (typeof host?.storage?.get === 'function') {
      host.storage
        .get(STORAGE_PREFS_KEY, null)
        .then((prefs) => {
          if (!alive || !prefs || typeof prefs !== 'object') return;
          if (!userTouchedSourceRef.current && typeof prefs.selectedSourceId === 'string') {
            setSelectedSourceId(prefs.selectedSourceId);
          }
          if (typeof prefs.layoutOverride === 'string') setLayoutOverride(prefs.layoutOverride);
          if (typeof prefs.speed === 'number' && prefs.speed >= 0.25 && prefs.speed <= 4.0) setSpeed(prefs.speed);
          if (typeof prefs.brightness === 'number' && prefs.brightness >= 0 && prefs.brightness <= 100) {
            setBrightness(prefs.brightness);
          }
          if (typeof prefs.loop === 'boolean') setLoop(prefs.loop);
          if (typeof prefs.brushColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(prefs.brushColor)) {
            setBrushColor(prefs.brushColor.toUpperCase());
            setHexDraft(prefs.brushColor.toUpperCase());
          }
        })
        .catch(() => {});
    }

    if (typeof host?.blobStorage?.get === 'function') {
      host.blobStorage
        .get(BLOB_LIBRARY_KEY)
        .then(async (rawV3) => {
          if (!alive || userTouchedSourceRef.current) return;
          const restoredV3 = deserializeGifLibraryFromBlob(rawV3, layoutKeyCount, resolvedLayout);
          if (restoredV3 !== null) {
            setGifLibrary(restoredV3);
            setSelectedSourceId((prev) =>
              restoredV3.some((s) => s.id === prev) ? prev : restoredV3[0]?.id || ''
            );
            return;
          }
          // 尝试迁移旧版 v2 单条自定义资产
          try {
            const legacyRaw = await host.blobStorage.get(LEGACY_BLOB_ASSET_KEY);
            if (!alive || userTouchedSourceRef.current) return;
            const migrated = deserializeGifLibraryFromBlob(legacyRaw, layoutKeyCount, resolvedLayout);
            if (migrated && migrated.length > 0) {
              setGifLibrary(migrated);
              setSelectedSourceId(migrated[migrated.length - 1].id);
            }
          } catch {
            // 忽略旧版读取异常
          }
        })
        .catch(() => {});
    }

    return () => {
      alive = false;
    };
  }, [deviceKey, host, layoutKeyCount, resolvedLayout]);

  // 真实物理配列切换时对齐已有序列帧长（默认未编辑过的心电图按真实配列重新采样）
  useEffect(() => {
    setGifLibrary((prev) => {
      if (!Array.isArray(prev) || prev.length === 0) return prev;
      let changed = false;
      const next = prev.map((item) => {
        if (item.keyCount === layoutKeyCount && item.frames.every((f) => f.length === layoutKeyCount * 3)) {
          return item;
        }
        changed = true;
        if (item.isDefaultSeed && item.id === 'heartbeat-ecg' && !item.edited) {
          return {
            ...item,
            keyCount: layoutKeyCount,
            frames: generatePresetFrames('heartbeat-ecg', layoutKeyCount, resolvedLayout),
          };
        }
        return {
          ...item,
          keyCount: layoutKeyCount,
          frames: item.frames.map((f) => resizeRgbFrame(f, layoutKeyCount)),
        };
      });
      return changed ? next : prev;
    });
  }, [layoutKeyCount, resolvedLayout]);

  useEffect(() => {
    if (typeof host?.storage?.set === 'function') {
      host.storage
        .set(STORAGE_PREFS_KEY, {
          selectedSourceId,
          layoutOverride,
          speed,
          brightness,
          loop,
          brushColor,
        })
        .catch(() => {});
    }
  }, [host, selectedSourceId, layoutOverride, speed, brightness, loop, brushColor]);

  const schedulePersistLibrary = useCallback(
    (nextLibrary) => {
      if (typeof host?.blobStorage?.put !== 'function') return;
      if (saveAssetTimerRef.current) clearTimeout(saveAssetTimerRef.current);
      saveAssetTimerRef.current = setTimeout(() => {
        host.blobStorage
          .put(BLOB_LIBRARY_KEY, serializeGifLibraryForBlob(nextLibrary))
          .catch(() => {});
      }, 220);
    },
    [host]
  );

  useEffect(
    () => () => {
      if (saveAssetTimerRef.current) clearTimeout(saveAssetTimerRef.current);
      if (usageTipCloseTimerRef.current) clearTimeout(usageTipCloseTimerRef.current);
    },
    []
  );

  const openUsageTip = useCallback(() => {
    if (usageTipCloseTimerRef.current) {
      clearTimeout(usageTipCloseTimerRef.current);
      usageTipCloseTimerRef.current = null;
    }
    const el = usageTipTriggerRef.current;
    if (el && typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      const cardW = 300;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const left = Math.max(12, Math.min(vw - cardW - 12, rect.left));
      const belowTop = rect.bottom + 8;
      const top = belowTop + 172 > vh ? Math.max(12, rect.top - 172) : belowTop;
      setUsageTipPos({ top, left });
    }
    setUsageTipOpen(true);
  }, []);

  const scheduleCloseUsageTip = useCallback(() => {
    if (usageTipCloseTimerRef.current) clearTimeout(usageTipCloseTimerRef.current);
    usageTipCloseTimerRef.current = setTimeout(() => {
      setUsageTipOpen(false);
    }, 160);
  }, []);

  useEffect(() => {
    if (!usageTipOpen || typeof window === 'undefined') return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setUsageTipOpen(false);
    };
    const onDocPointerDown = (e) => {
      if (usageTipTriggerRef.current && usageTipTriggerRef.current.contains(e.target)) return;
      const pop = document.querySelector('[data-testid="gif-usage-tip-popover"]');
      if (pop && pop.contains(e.target)) return;
      setUsageTipOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocPointerDown);
    };
  }, [usageTipOpen]);

  const activeSequence = useMemo(() => {
    if (gifLibrary.length === 0) return null;
    return gifLibrary.find((item) => item.id === selectedSourceId) || gifLibrary[0];
  }, [gifLibrary, selectedSourceId]);

  // 当前选中序列的帧数据（空库时返回单张空白帧保证画布安全渲染）
  const activeFrames = useMemo(() => {
    if (!activeSequence || !Array.isArray(activeSequence.frames) || activeSequence.frames.length === 0) {
      return [createBlankFrame(layoutKeyCount)];
    }
    return activeSequence.frames.map((frame) =>
      frame.length === layoutKeyCount * 3 ? frame : resizeRgbFrame(frame, layoutKeyCount)
    );
  }, [activeSequence, layoutKeyCount]);

  framesRef.current = activeFrames;

  const activeAssetLabel = activeSequence ? activeSequence.name : '未选中灯效';
  const baseFps = activeSequence ? activeSequence.fps : 8;
  const effectiveFps = Math.max(1, Math.min(60, Math.round(baseFps * speed)));

  const appendNewSequence = useCallback(
    (seqInput, { noticeMsg = '', openPaused = true } = {}) => {
      let created = null;
      let reachedLimit = false;
      userTouchedSourceRef.current = true;
      if (openPaused) setPreviewPlaying(false);
      setGifLibrary((prev) => {
        if (prev.length >= MAX_GIF_SEQUENCES) {
          reachedLimit = true;
          return prev;
        }
        created = createCustomGifSequence({
          ...seqInput,
          keyCount: layoutKeyCount,
        });
        const next = [...prev, created];
        schedulePersistLibrary(next);
        return next;
      });
      if (reachedLimit) {
        setStatusNotice({
          type: 'warning',
          message: `已达最多 ${MAX_GIF_SEQUENCES} 套灯效序列上限，请先删除不需要的序列后再新建`,
        });
        host?.toast?.warning?.(`最多支持保存 ${MAX_GIF_SEQUENCES} 套灯效序列`);
        return null;
      }
      if (created) {
        setSelectedSourceId(created.id);
        setActiveFrameIdx(0);
        frameCursorRef.current = 0;
        if (noticeMsg) {
          setStatusNotice({ type: 'info', message: noticeMsg });
        }
      }
      return created;
    },
    [layoutKeyCount, schedulePersistLibrary, host]
  );

  const applyCompiledAiAsset = useCallback(
    (compiledAsset) => {
      if (!compiledAsset || !Array.isArray(compiledAsset.frames) || compiledAsset.frames.length === 0) {
        return;
      }
      const seq = appendNewSequence(
        {
          name: compiledAsset.name || 'AI 逐键动画',
          fps: compiledAsset.fps || 12,
          frames: compiledAsset.frames.map((f) => resizeRgbFrame(f, layoutKeyCount)),
          edited: true,
        },
        {
          noticeMsg: `已新建 AI 逐键动画「${compiledAsset.name || 'AI 逐键动画'}」（${compiledAsset.frames.length} 帧），已暂停首帧方便逐键微调`,
        }
      );
      if (seq) {
        host?.toast?.success?.(`已新建 AI 灯效「${seq.name}」`);
      }
    },
    [appendNewSequence, layoutKeyCount, host]
  );

  const handleApplyGifAiJson = useCallback(
    (rawOrObj) => {
      const compiled = callHostValidateGifKeyframeRecipe(rawOrObj, resolvedLayout);
      if (!compiled.ok) {
        setAiErrors(compiled.errors);
        return false;
      }
      setAiErrors([]);
      applyCompiledAiAsset(compiled.asset);
      return true;
    },
    [resolvedLayout, applyCompiledAiAsset]
  );

  // 注册活跃 GIF 编辑器控制器供外部 MCP Agent 实时逐帧绘画
  useEffect(() => {
    const unregister = registerGifLightingAiController(deviceKey, {
      getState: () => ({
        deviceKey,
        layoutLabel: resolvedLayout.label,
        keyCount: layoutKeyCount,
        frameCount: framesRef.current.length,
        activeFrameIdx,
        fps: effectiveFps,
        streaming: isStreaming,
      }),
      getLayout: () => resolvedLayout,
      applyCompiledAsset: (asset) => {
        applyCompiledAiAsset(asset);
      },
      paintFrameSpec: (rgbFrame, targetIdx = -1) => {
        const resized = resizeRgbFrame(rgbFrame, layoutKeyCount);
        const curLen = framesRef.current.length;
        const resolvedIdx = targetIdx >= 0 && targetIdx < curLen ? targetIdx : curLen;
        userTouchedSourceRef.current = true;
        setPreviewPlaying(false);
        setGifLibrary((prev) => {
          if (prev.length === 0) {
            const created = createCustomGifSequence({
              name: 'AI 逐键创作',
              fps: 12,
              keyCount: layoutKeyCount,
              frames: [resized],
              edited: true,
            });
            setSelectedSourceId(created.id);
            schedulePersistLibrary([created]);
            return [created];
          }
          const targetSeqId = prev.some((s) => s.id === selectedSourceId) ? selectedSourceId : prev[0].id;
          const next = prev.map((s) => {
            if (s.id !== targetSeqId) return s;
            const nextFrames = s.frames.map((f) => resizeRgbFrame(f, layoutKeyCount));
            if (targetIdx >= 0 && targetIdx < nextFrames.length) {
              nextFrames[targetIdx] = resized;
            } else {
              nextFrames.push(resized);
            }
            return { ...s, keyCount: layoutKeyCount, frames: nextFrames, edited: true, updatedAt: Date.now() };
          });
          schedulePersistLibrary(next);
          return next;
        });
        setActiveFrameIdx(resolvedIdx);
        frameCursorRef.current = resolvedIdx;
        return resolvedIdx;
      },
    });
    const pending = consumePendingGifAiRecipe();
    if (pending) {
      handleApplyGifAiJson(pending);
    }
    return unregister;
  }, [
    deviceKey,
    resolvedLayout,
    layoutKeyCount,
    activeFrameIdx,
    effectiveFps,
    isStreaming,
    selectedSourceId,
    applyCompiledAiAsset,
    schedulePersistLibrary,
    handleApplyGifAiJson,
  ]);

  useEffect(() => {
    callHostGetAiMcpStatus().then(setMcpInfo).catch(() => {});
    return callHostSubscribeAiMcpStatus(setMcpInfo);
  }, []);

  useEffect(() => {
    if (activeFrameIdx >= activeFrames.length) {
      setActiveFrameIdx(0);
      frameCursorRef.current = 0;
    }
  }, [activeFrames.length, activeFrameIdx]);

  // 直接更新当前选中灯效序列；若列表为空则在画布涂色时自动新建首套自定义灯效
  const ensureEditableAsset = useCallback(
    (updater, { pausePreview = true } = {}) => {
      userTouchedSourceRef.current = true;
      if (pausePreview) setPreviewPlaying(false);
      setGifLibrary((prev) => {
        if (prev.length === 0) {
          const base = createCustomGifSequence({
            name: '自定义灯效 1',
            fps: 8,
            keyCount: layoutKeyCount,
            frames: [createBlankFrame(layoutKeyCount)],
            edited: true,
          });
          const updated = { ...updater(base), edited: true, updatedAt: Date.now() };
          setSelectedSourceId(updated.id);
          const next = [updated];
          schedulePersistLibrary(next);
          return next;
        }
        const targetId = prev.some((s) => s.id === selectedSourceId) ? selectedSourceId : prev[0].id;
        const next = prev.map((item) => {
          if (item.id !== targetId) return item;
          const baseAsset = {
            ...item,
            keyCount: layoutKeyCount,
            frames: item.frames.map((f) => resizeRgbFrame(f, layoutKeyCount)),
          };
          return {
            ...updater(baseAsset),
            edited: true,
            updatedAt: Date.now(),
          };
        });
        schedulePersistLibrary(next);
        return next;
      });
    },
    [selectedSourceId, layoutKeyCount, schedulePersistLibrary]
  );

  const handleOpenCreateSequenceModal = useCallback(() => {
    if (gifLibrary.length >= MAX_GIF_SEQUENCES) {
      setStatusNotice({
        type: 'warning',
        message: `已达最多 ${MAX_GIF_SEQUENCES} 套灯效序列上限，请先删除不需要的序列`,
      });
      host?.toast?.warning?.(`最多支持保存 ${MAX_GIF_SEQUENCES} 套灯效序列`);
      return;
    }
    const customCount = gifLibrary.filter((s) => !s.isDefaultSeed).length + 1;
    setCreateNameDraft(`自定义灯效 ${customCount}`);
    setCreateTemplate('blank');
    setCreateFps('8');
    setCreateModalOpen(true);
  }, [gifLibrary, host]);

  const handleConfirmCreateSequence = useCallback(() => {
    const cleanName = createNameDraft.trim() || `自定义灯效 ${gifLibrary.length + 1}`;
    const fpsNum = Math.max(1, Math.min(60, Math.round(Number(createFps) || 8)));
    let initialFrames = [createBlankFrame(layoutKeyCount)];
    let finalFps = fpsNum;
    if (createTemplate === 'duplicate' && activeSequence) {
      initialFrames = activeSequence.frames.map((f) => new Uint8Array(f));
      finalFps = activeSequence.fps || fpsNum;
    } else if (createTemplate === 'heartbeat-ecg') {
      initialFrames = generatePresetFrames('heartbeat-ecg', layoutKeyCount, resolvedLayout);
      finalFps = 12;
    }
    const created = appendNewSequence(
      {
        name: cleanName,
        fps: finalFps,
        frames: initialFrames,
        isDefaultSeed: false,
        edited: createTemplate !== 'heartbeat-ecg',
      },
      { noticeMsg: `已新建灯效序列「${cleanName}」，已暂停首帧方便绘制` }
    );
    if (created) {
      setCreateModalOpen(false);
      host?.toast?.success?.(`已新建「${created.name}」`);
    }
  }, [
    createNameDraft,
    createTemplate,
    createFps,
    gifLibrary.length,
    activeSequence,
    layoutKeyCount,
    resolvedLayout,
    appendNewSequence,
    host,
  ]);

  const handleOpenRenameModal = useCallback((seq) => {
    if (!seq) return;
    setRenameTargetId(seq.id);
    setRenameDraft(seq.name || '');
  }, []);

  const handleConfirmRename = useCallback(() => {
    if (!renameTargetId) return;
    const clean = renameDraft.trim().slice(0, 24);
    if (!clean) {
      host?.toast?.warning?.('灯效名称不能为空');
      return;
    }
    userTouchedSourceRef.current = true;
    setGifLibrary((prev) => {
      const next = prev.map((item) =>
        item.id === renameTargetId ? { ...item, name: clean, updatedAt: Date.now() } : item
      );
      schedulePersistLibrary(next);
      return next;
    });
    setRenameTargetId(null);
    host?.toast?.success?.(`已重命名为「${clean}」`);
  }, [renameTargetId, renameDraft, schedulePersistLibrary, host]);

  const handleDuplicateSequence = useCallback(
    (seq) => {
      if (!seq) return;
      const copyName = `${seq.name} 副本`.slice(0, 24);
      const created = appendNewSequence(
        {
          name: copyName,
          fps: seq.fps,
          frames: seq.frames.map((f) => new Uint8Array(f)),
          isDefaultSeed: false,
          edited: true,
        },
        { noticeMsg: `已复制生成新灯效「${copyName}」` }
      );
      if (created) {
        host?.toast?.success?.(`已复制「${created.name}」`);
      }
    },
    [appendNewSequence, host]
  );

  const handleDeleteSequence = useCallback(
    (seqId) => {
      if (!seqId) return;
      userTouchedSourceRef.current = true;
      const removing = gifLibrary.find((s) => s.id === seqId);
      const next = gifLibrary.filter((s) => s.id !== seqId);
      setGifLibrary(next);
      schedulePersistLibrary(next);
      if (selectedSourceId === seqId) {
        const nextActive = next[0] || null;
        setSelectedSourceId(nextActive?.id || '');
        setActiveFrameIdx(0);
        frameCursorRef.current = 0;
        if (!nextActive && isStreaming) {
          stopPersistentGifStream(deviceKey, {
            notice: { type: 'info', message: '已删除全部灯效序列，推流已停止' },
          });
          setIsStreaming(false);
        }
      }
      if (removing) {
        host?.toast?.info?.(`已删除灯效「${removing.name}」`);
      }
    },
    [gifLibrary, selectedSourceId, isStreaming, deviceKey, schedulePersistLibrary, host]
  );

  const handleRestoreDefaultSeed = useCallback(() => {
    const preset = GIF_LIGHTING_PRESETS[0];
    appendNewSequence(
      {
        id: gifLibrary.some((s) => s.id === preset.id) ? undefined : preset.id,
        name: preset.label,
        fps: preset.defaultFps,
        frames: generatePresetFrames(preset.id, layoutKeyCount, resolvedLayout),
        isDefaultSeed: true,
        edited: false,
      },
      { noticeMsg: '已恢复默认「心电图」序列' }
    );
  }, [appendNewSequence, gifLibrary, layoutKeyCount, resolvedLayout]);

  const handlePaintKeyAt = useCallback(
    (keyIdx) => {
      const targetFrameIdx = Math.max(0, Math.min(activeFrames.length - 1, activeFrameIdx));
      ensureEditableAsset((asset) => {
        const nextFrames = [...asset.frames];
        const safeIdx = Math.min(targetFrameIdx, nextFrames.length - 1);
        nextFrames[safeIdx] = paintKeyInFrame(nextFrames[safeIdx], keyIdx, brushColor);
        return { ...asset, frames: nextFrames };
      });
    },
    [activeFrames.length, activeFrameIdx, ensureEditableAsset, brushColor]
  );

  const handleEraseKeyAt = useCallback(
    (keyIdx) => {
      const targetFrameIdx = Math.max(0, Math.min(activeFrames.length - 1, activeFrameIdx));
      ensureEditableAsset((asset) => {
        const nextFrames = [...asset.frames];
        const safeIdx = Math.min(targetFrameIdx, nextFrames.length - 1);
        nextFrames[safeIdx] = paintKeyInFrame(nextFrames[safeIdx], keyIdx, '');
        return { ...asset, frames: nextFrames };
      });
    },
    [activeFrames.length, activeFrameIdx, ensureEditableAsset]
  );

  const handlePickColor = useCallback((hex) => {
    if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex)) {
      const upper = hex.toUpperCase();
      setBrushColor(upper);
      setHexDraft(upper);
      setActiveTool('paint');
    }
  }, []);

  const handleAddBlankFrame = useCallback(() => {
    const targetIdx = activeFrameIdx;
    if (gifLibrary.length === 0) {
      appendNewSequence(
        {
          name: '自定义灯效 1',
          fps: 8,
          frames: [createBlankFrame(layoutKeyCount)],
          edited: true,
        },
        { noticeMsg: '已新建空白灯效序列，点击键盘任意按键即可绘制第一帧' }
      );
      return;
    }
    ensureEditableAsset((asset) => {
      const blank = createBlankFrame(layoutKeyCount);
      const insertAt = Math.min(asset.frames.length, targetIdx + 1);
      const nextFrames = [
        ...asset.frames.slice(0, insertAt),
        blank,
        ...asset.frames.slice(insertAt),
      ];
      setActiveFrameIdx(insertAt);
      frameCursorRef.current = insertAt;
      return { ...asset, frames: nextFrames };
    });
  }, [activeFrameIdx, gifLibrary.length, appendNewSequence, ensureEditableAsset, layoutKeyCount]);

  const handleDuplicateFrame = useCallback(() => {
    const targetIdx = activeFrameIdx;
    ensureEditableAsset((asset) => {
      const { frames: nextFrames, nextIndex } = duplicateFrameAt(asset.frames, targetIdx);
      setActiveFrameIdx(nextIndex);
      frameCursorRef.current = nextIndex;
      return { ...asset, frames: nextFrames };
    });
  }, [activeFrameIdx, ensureEditableAsset]);

  const handleDeleteFrame = useCallback(() => {
    const targetIdx = activeFrameIdx;
    ensureEditableAsset((asset) => {
      const { frames: nextFrames, nextIndex } = deleteFrameAt(asset.frames, targetIdx);
      setActiveFrameIdx(nextIndex);
      frameCursorRef.current = nextIndex;
      return { ...asset, frames: nextFrames };
    });
  }, [activeFrameIdx, ensureEditableAsset]);

  const handleMoveFrame = useCallback(
    (delta) => {
      const targetIdx = activeFrameIdx;
      ensureEditableAsset((asset) => {
        const { frames: nextFrames, nextIndex } = moveFrame(asset.frames, targetIdx, targetIdx + delta);
        setActiveFrameIdx(nextIndex);
        frameCursorRef.current = nextIndex;
        return { ...asset, frames: nextFrames };
      });
    },
    [activeFrameIdx, ensureEditableAsset]
  );

  const handleFillCurrentFrame = useCallback(() => {
    const targetIdx = activeFrameIdx;
    ensureEditableAsset((asset) => {
      const nextFrames = [...asset.frames];
      const safeIdx = Math.min(targetIdx, nextFrames.length - 1);
      nextFrames[safeIdx] = fillFrameColor(nextFrames[safeIdx], brushColor);
      return { ...asset, frames: nextFrames };
    });
  }, [activeFrameIdx, ensureEditableAsset, brushColor]);

  const handleClearCurrentFrame = useCallback(() => {
    const targetIdx = activeFrameIdx;
    ensureEditableAsset((asset) => {
      const nextFrames = [...asset.frames];
      const safeIdx = Math.min(targetIdx, nextFrames.length - 1);
      nextFrames[safeIdx] = createBlankFrame(layoutKeyCount);
      return { ...asset, frames: nextFrames };
    });
  }, [activeFrameIdx, ensureEditableAsset, layoutKeyCount]);

  const handleExportJson = useCallback(() => {
    try {
      const payload = {
        schema: 'openflux-gif-lighting-v1',
        name: activeAssetLabel,
        layout: resolvedLayout.formFactor,
        keyCount: layoutKeyCount,
        fps: baseFps,
        frames: activeFrames.map((f) => Array.from(f)),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeAssetLabel.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.giflight.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      host?.toast?.success?.('已导出帧序列 JSON');
    } catch {
      host?.toast?.error?.('导出失败');
    }
  }, [activeAssetLabel, resolvedLayout.formFactor, layoutKeyCount, baseFps, activeFrames, host]);

  const handleImportJsonFile = useCallback(
    async (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const restored = deserializeAssetFromBlob(parsed, layoutKeyCount);
        if (!restored) throw new Error('JSON 缺少有效 frames 数组');
        const created = appendNewSequence(
          {
            name: restored.name,
            fps: restored.fps,
            frames: restored.frames,
            edited: true,
          },
          { noticeMsg: `已导入帧序列「${restored.name}」（${restored.frames.length} 帧）` }
        );
        if (created) {
          host?.toast?.success?.(`已导入 ${created.name} (${created.frames.length} 帧)`);
        }
      } catch (err) {
        setStatusNotice({ type: 'error', message: err?.message || '帧序列 JSON 导入失败' });
      }
    },
    [layoutKeyCount, appendNewSequence, host]
  );

  // 订阅模块级常驻推流状态：切页返回或被其他插件抢占时保持 UI 严格同步
  useEffect(() => {
    const syncState = (nextState) => {
      setIsStreaming(Boolean(nextState.streaming));
      if (nextState.streaming) {
        setActiveFrameIdx(nextState.frameIndex || 0);
        frameCursorRef.current = nextState.frameIndex || 0;
      } else if (nextState.revokedReason) {
        setStatusNotice({ type: 'warning', message: nextState.revokedReason });
      }
    };
    syncState(getGifStreamState(deviceKey));
    return subscribeGifStreamState((changedKey, nextState) => {
      if (changedKey === deviceKey) {
        syncState(nextState);
      }
    });
  }, [deviceKey]);

  const stopStreaming = useCallback(
    (options = {}) => {
      const { skipRelease = false, notice = null } = options;
      stopPersistentGifStream(deviceKey, { skipRelease, notice });
      setIsStreaming(false);
      if (notice) setStatusNotice(notice);
    },
    [deviceKey]
  );

  // 卸载面板时绝不中断后台常驻推流！仅在非推流状态下清理局部舞台预览
  useEffect(() => {
    return () => {
      if (typeof onFramePreview === 'function' && !getGifStreamState(deviceKey).streaming) {
        onFramePreview(null, null);
      }
    };
  }, [deviceKey, onFramePreview]);

  // 实时同步当前帧序列与参数到单设备 GIF 置顶层注册表（供神光同步透明背景混合实时采样）
  useEffect(() => {
    setDeviceGifOverlaySource(deviceKey, {
      frames: activeFrames,
      fps: effectiveFps,
      brightness,
      loop,
      assetLabel: activeAssetLabel,
      presetId: selectedSourceId,
      keyCount: layoutKeyCount,
      layoutMeta: layoutSpaceMeta,
    });
  }, [
    deviceKey,
    activeFrames,
    effectiveFps,
    brightness,
    loop,
    activeAssetLabel,
    selectedSourceId,
    layoutKeyCount,
    layoutSpaceMeta,
  ]);

  // 订阅神光同步引擎状态，追踪当前设备的「神光背景混合」开关
  useEffect(() => {
    const syncOverlayStatus = (snap) => {
      const available = Boolean(getHostModuleRegistry()?.isEnabled?.('feat-rgb-sync'));
      const curCfg = snap?.config || getHostRgbSyncEngine()?.getLiveConfig?.() || {};
      const enabled = Boolean(curCfg.devicePrefs?.[deviceKey]?.gifOverlayEnabled);
      setRgbSyncBlendState({
        available,
        running: Boolean(snap?.running),
        enabled,
      });
    };
    const hostEngine = getHostRgbSyncEngine();
    syncOverlayStatus(hostEngine?.getSnapshot?.());
    return hostEngine?.subscribe?.(syncOverlayStatus);
  }, [deviceKey]);

  const handleToggleRgbSyncBlend = useCallback(
    async (nextEnabled) => {
      setDeviceGifOverlaySource(deviceKey, {
        frames: activeFrames,
        fps: effectiveFps,
        brightness,
        loop,
        assetLabel: activeAssetLabel,
        presetId: selectedSourceId,
        keyCount: layoutKeyCount,
        layoutMeta: layoutSpaceMeta,
      });

      const hostEngine = getHostRgbSyncEngine();
      hostEngine?.updateDevicePref?.(deviceKey, {
        enabled: true,
        gifOverlayEnabled: Boolean(nextEnabled),
      });

      if (nextEnabled) {
        if (isStreaming) {
          stopStreaming();
        }
        const snap = hostEngine?.getSnapshot?.();
        if (!snap?.running && typeof hostEngine?.start === 'function') {
          try {
            await hostEngine.start();
          } catch {
            // 忽略无物理租约时的启动异常
          }
        }
        host?.toast?.success?.('已开启神光背景混合：空白键位由神光同步接管，GIF 图案置顶显示');
      } else {
        host?.toast?.info?.('已关闭神光背景混合，当前设备恢复纯神光同步');
      }
    },
    [
      deviceKey,
      activeFrames,
      effectiveFps,
      brightness,
      loop,
      activeAssetLabel,
      selectedSourceId,
      layoutKeyCount,
      layoutSpaceMeta,
      isStreaming,
      stopStreaming,
      host,
    ]
  );

  const handleOpenRgbSyncStudio = useCallback(() => {
    if (typeof window !== 'undefined') {
      const target = { tab: 'gif', deviceKey, ts: Date.now() };
      window.__openfluxPendingRgbSyncTarget = target;
      window.dispatchEvent(new CustomEvent('openflux:open-rgb-sync', { detail: target }));
    }
  }, [deviceKey]);

  // 推流运行中调整倍速 / 亮度 / 帧序列 / 循环 / 预设时无缝热更新后台推流引擎
  useEffect(() => {
    if (!isStreaming) return;
    updatePersistentGifStream(deviceKey, {
      frames: activeFrames,
      fps: effectiveFps,
      brightness,
      loop,
      hardwareKeyCount,
      layoutMeta: layoutSpaceMeta,
      presetId: selectedSourceId,
      assetLabel: activeAssetLabel,
    });
  }, [
    isStreaming,
    deviceKey,
    activeFrames,
    effectiveFps,
    brightness,
    loop,
    hardwareKeyCount,
    layoutSpaceMeta,
    selectedSourceId,
    activeAssetLabel,
  ]);

  const handleToggleStreaming = useCallback(async () => {
    if (isStreaming) {
      stopStreaming({
        notice: {
          type: 'info',
          message: '已停止推流，恢复板载灯效',
        },
      });
      host?.toast?.info?.('已停止 GIF 实时灯效输出');
      return;
    }

    const client = resolveCapabilitiesClient(host, capClient, capabilityBus);
    if (!client) {
      setStatusNotice({
        type: 'error',
        message: '未检测到可用能力总线 (cap:rgb.live-frame@1)',
      });
      return;
    }

    setStatusNotice(null);

    try {
      const lease = await requestExclusiveRgbLease(client, deviceKey, {
        owner: 'feat-gif-lighting',
        onRevoke: (evt) => {
          const nextOwner = evt?.nextOwner ? `（${evt.nextOwner}）` : '';
          stopPersistentGifStream(deviceKey, {
            skipRelease: true,
            notice: {
              type: 'warning',
              message: `灯效租约已被接管${nextOwner}，推流已停止`,
            },
          });
          host?.toast?.warning?.(`GIF 实时输出已被接管${nextOwner}`);
        },
      });

      startPersistentGifStream(deviceKey, {
        lease,
        frames: activeFrames,
        startIndex: activeFrameIdx % Math.max(1, activeFrames.length),
        fps: effectiveFps,
        brightness,
        loop,
        hardwareKeyCount,
        layoutMeta: layoutSpaceMeta,
        presetId: selectedSourceId,
        assetLabel: activeAssetLabel,
        onError: (err) => {
          setStatusNotice({
            type: 'warning',
            message: `实时帧下发异常（${err?.message || '请确认设备处于有线/在线控制通道'}）`,
          });
        },
      });
      setIsStreaming(true);
      setPreviewPlaying(true);
      host?.toast?.success?.(`已开启后台常驻推送「${activeAssetLabel}」`);
    } catch (err) {
      setStatusNotice({
        type: 'error',
        message: err?.message || '申请实时 RGB 独占租约失败',
      });
      host?.toast?.error?.('申请实时 RGB 独占租约失败');
    }
  }, [
    isStreaming,
    stopStreaming,
    host,
    capClient,
    capabilityBus,
    deviceKey,
    activeFrameIdx,
    activeFrames,
    effectiveFps,
    brightness,
    loop,
    hardwareKeyCount,
    selectedSourceId,
    activeAssetLabel,
  ]);

  // 非推流状态下的轻量界面预览轮播（不向硬件发包）
  useEffect(() => {
    if (isStreaming || !previewPlaying || activeFrames.length <= 1) return undefined;
    const previewMs = Math.max(55, Math.round(1000 / Math.max(2, effectiveFps)));
    const id = setInterval(() => {
      setActiveFrameIdx((prev) => {
        const next = prev + 1;
        if (next >= activeFrames.length) {
          return loop ? 0 : prev;
        }
        return next;
      });
    }, previewMs);
    return () => clearInterval(id);
  }, [isStreaming, previewPlaying, activeFrames.length, effectiveFps, loop]);

  const handleFileChange = useCallback(
    async (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      setIsImporting(true);
      setStatusNotice(null);
      try {
        const { frames, fps } = await decodeImageFileToRgbFrames(file, resolvedLayout);
        const created = appendNewSequence(
          {
            name: (file.name || '本地素材').replace(/\.[^.]+$/, ''),
            fps,
            frames,
            edited: true,
          },
          { noticeMsg: `已按 ${resolvedLayout.label} 采样导入「${file.name}」（${frames.length} 帧）` }
        );
        const sizeMb = file.size ? file.size / (1024 * 1024) : 0;
        if (sizeMb > 5) {
          setStatusNotice({
            type: 'warning',
            message: `素材体积约 ${sizeMb.toFixed(1)} MB（超过推荐 5 MB），可能会占用更多 CPU/GPU 或导致轻微丢帧`,
          });
        }
        if (created) {
          host?.toast?.success?.(`已按 ${resolvedLayout.label} 采样 ${created.name} (${frames.length} 帧)`);
        }
      } catch (err) {
        setStatusNotice({
          type: 'error',
          message: err?.message || '素材采样失败，请选择有效的 GIF / PNG / JPG / WebP',
        });
        host?.toast?.error?.('导入灯效素材失败');
      } finally {
        setIsImporting(false);
      }
    },
    [resolvedLayout, appendNewSequence, host]
  );

  const currentPreviewFrame = useMemo(() => {
    const raw = activeFrames[activeFrameIdx] || activeFrames[0];
    return applyBrightnessToRgbFrame(raw, brightness);
  }, [activeFrames, activeFrameIdx, brightness]);

  // 实时镜像当前预览帧到宿主顶部 50% 物理键盘舞台
  useEffect(() => {
    if (typeof onFramePreview === 'function') {
      onFramePreview(currentPreviewFrame, resolvedLayout);
    }
  }, [currentPreviewFrame, resolvedLayout, onFramePreview]);

  const handleHexDraftCommit = useCallback(() => {
    const cleaned = hexDraft.trim().startsWith('#') ? hexDraft.trim() : `#${hexDraft.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
      const upper = cleaned.toUpperCase();
      setBrushColor(upper);
      setHexDraft(upper);
    } else {
      setHexDraft(brushColor);
    }
  }, [hexDraft, brushColor]);

  const toolOptions = useMemo(
    () => [
      { value: 'paint', label: '画笔' },
      { value: 'erase', label: '橡皮' },
      { value: 'eyedropper', label: '吸色' },
    ],
    []
  );

  return (
    <div
      data-testid="feat-gif-lighting-panel"
      className="flex flex-col gap-2 w-full h-full min-h-0 overflow-hidden text-[var(--text-primary)]"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".gif,.png,.jpg,.jpeg,.webp,image/gif,image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
        aria-label="选择本地 GIF 或图片文件"
      />
      <input
        ref={jsonImportRef}
        type="file"
        accept=".json"
        onChange={handleImportJsonFile}
        className="hidden"
        aria-label="导入帧序列 JSON"
      />

      {/* 顶部单行控制条：标题 + 悬浮警示气泡 + 数量徽章 + 物理配列检测状态 + 放大编辑 + 实时推流 */}
      <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Film className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
          <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
            GIF 实时灯效
          </span>
          <button
            ref={usageTipTriggerRef}
            type="button"
            data-testid="gif-usage-tip-trigger"
            aria-label="GIF 灯效使用提示与性能建议"
            aria-expanded={usageTipOpen}
            onMouseEnter={openUsageTip}
            onMouseLeave={scheduleCloseUsageTip}
            onClick={() => (usageTipOpen ? setUsageTipOpen(false) : openUsageTip())}
            className="w-4.5 h-4.5 inline-flex items-center justify-center rounded-full text-amber-500 hover:bg-amber-500/15 cursor-pointer transition-colors shrink-0"
          >
            <AlertCircle className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
          <span
            data-testid="gif-header-count-badge"
            className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums font-semibold rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] shrink-0"
          >
            {gifLibrary.length}/{MAX_GIF_SEQUENCES}
          </span>
          <Badge variant="neutral" size="sm" className="font-mono whitespace-nowrap" data-testid="gif-detected-layout-badge">
            {resolvedLayout.spaceLedCount >= 2
              ? `${resolvedLayout.primaryKeyCount || layoutKeyCount}键 · ${layoutKeyCount}灯珠`
              : resolvedLayout.label}
          </Badge>
          {!hasFormalLayout && (
            <div
              data-testid="gif-layout-override-switcher"
              className="hidden lg:inline-flex items-center gap-0.5 p-0.5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
              style={{ borderRadius: '8px' }}
            >
              {GIF_LAYOUT_PRESETS.map((p) => {
                const active = layoutOverride === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLayoutOverride(p.id)}
                    title={`切换配列：${p.label}`}
                    className="px-1.5 py-0.5 text-[10px] font-medium cursor-pointer transition-colors"
                    style={{
                      borderRadius: '5px',
                      background: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-color)' : 'var(--text-muted)',
                    }}
                  >
                    {p.shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {rgbSyncBlendState.available && (
          <div
            data-testid="gif-rgb-sync-blend-bar"
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[var(--radius-control)] border shrink-0 whitespace-nowrap"
            style={{
              background: rgbSyncBlendState.enabled ? 'var(--accent-soft)' : 'var(--surface-elevated)',
              borderColor: rgbSyncBlendState.enabled ? 'var(--accent-color)' : 'var(--border-hairline)',
            }}
          >
            <Layers className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap">
              神光背景混合
            </span>
            <Switch
              data-testid="gif-rgb-sync-blend-toggle"
              checked={rgbSyncBlendState.enabled}
              onChange={handleToggleRgbSyncBlend}
              aria-label="神光背景混合"
            />
            <span className="w-px h-3.5 bg-[var(--border-hairline)] shrink-0" aria-hidden="true" />
            <button
              type="button"
              data-testid="gif-open-rgb-sync-btn"
              onClick={handleOpenRgbSyncStudio}
              title="前往神光同步右侧「GIF」面板进行混合模式、空白图层与抠图阈值详细设置"
              className="text-[11px] font-medium text-[var(--accent-color)] hover:underline cursor-pointer whitespace-nowrap"
            >
              详细设置
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <Badge
            variant={isStreaming ? 'success' : 'accent'}
            dot
            size="sm"
            className="font-mono tabular-nums"
          >
            {isStreaming ? `LIVE · ${effectiveFps} FPS` : `${effectiveFps} FPS`}
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            icon={<Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => setAiModalOpen(true)}
            data-testid="gif-ai-studio-btn"
          >
            AI 生成帧
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => setGuideModalOpen(true)}
            data-testid="gif-template-guide-btn"
          >
            模板说明
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => setEditorModalOpen(true)}
            data-testid="gif-expand-editor-btn"
          >
            放大编辑
          </Button>
          <Button
            size="sm"
            variant={isStreaming ? 'danger' : 'primary'}
            icon={
              isStreaming ? (
                <Square className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Play className="w-3.5 h-3.5" strokeWidth={2} />
              )
            }
            onClick={handleToggleStreaming}
            data-testid="gif-stream-toggle-btn"
          >
            {isStreaming ? '停止输出' : '开始实时输出'}
          </Button>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="flex items-center gap-2 px-2.5 py-1 text-[11px] shrink-0 border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] text-[var(--text-secondary)]"
          style={{ borderRadius: 'var(--radius-control-inner, 8px)' }}
        >
          <AlertCircle
            className={`w-3.5 h-3.5 shrink-0 ${
              statusNotice.type === 'error'
                ? 'text-[var(--error-color,#F04248)]'
                : statusNotice.type === 'warning'
                  ? 'text-amber-500'
                  : 'text-[var(--accent-color)]'
            }`}
            strokeWidth={1.75}
          />
          <span className="truncate">{statusNotice.message}</span>
        </div>
      )}

      {/* 核心横排三栏（适配 5:5 下半区高度，零竖向滚动） */}
      <div className="flex flex-col md:flex-row gap-2.5 flex-1 min-h-0 overflow-hidden">
        {/* 左栏：可滚动多序列灯效库（最多 30 套，支持自由新建/重命名/复制/整套删除） */}
        <div className="w-full md:w-[216px] xl:w-[236px] shrink-0 flex flex-col gap-1.5 min-h-0">
          <div className="flex items-center justify-between px-0.5 shrink-0">
            <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">
              灯效序列库
            </span>
            <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
              {gifLibrary.length}/{MAX_GIF_SEQUENCES}
            </span>
          </div>

          <div
            data-testid="gif-sequence-library-list"
            className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5"
          >
            {gifLibrary.length === 0 ? (
              <div className="h-full min-h-[112px] flex flex-col items-center justify-center gap-2 p-2.5 text-center border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/55 rounded-[var(--radius-control-inner,10px)]">
                <span className="text-[11px] text-[var(--text-muted)]">
                  当前暂无灯效序列
                </span>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <Button size="sm" variant="primary" icon={<Plus className="w-3 h-3" />} onClick={handleOpenCreateSequenceModal}>
                    新建灯效
                  </Button>
                  <Button size="sm" variant="secondary" onClick={handleRestoreDefaultSeed}>
                    恢复心电图
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="灯效序列列表">
                {gifLibrary.map((seq) => {
                  const selected = activeSequence?.id === seq.id;
                  return (
                    <div
                      key={seq.id}
                      data-testid={`gif-sequence-card-${seq.id}`}
                      className={`group relative flex flex-col h-[64px] overflow-hidden border transition-[border-color,box-shadow] duration-150 ${
                        selected
                          ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/40 bg-[var(--accent-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] hover:border-[var(--accent-color)]/50'
                      }`}
                      style={{ borderRadius: 'var(--radius-control-inner, 10px)' }}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          userTouchedSourceRef.current = true;
                          setSelectedSourceId(seq.id);
                          setActiveFrameIdx(0);
                          frameCursorRef.current = 0;
                        }}
                        className="flex flex-col flex-1 text-left cursor-pointer min-h-0"
                        title={`${seq.name} · ${seq.frames.length}帧 · ${seq.fps} FPS`}
                      >
                        <div
                          className="flex-1 min-h-[24px] w-full"
                          style={buildFrameThumbnailStyle(seq.frames[0], 100)}
                        />
                        <div className="flex items-center justify-between gap-1 px-1.5 py-1 bg-[var(--surface-card)]/85">
                          <span className="text-[10.5px] font-semibold text-[var(--text-primary)] truncate">
                            {seq.name}
                          </span>
                          <span className="text-[9px] font-mono text-[var(--text-muted)] shrink-0">
                            {seq.frames.length}帧
                          </span>
                        </div>
                      </button>

                      <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenRenameModal(seq);
                          }}
                          title="重命名序列"
                          aria-label={`重命名 ${seq.name}`}
                          className="w-4.5 h-4.5 inline-flex items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)]/95 text-[var(--text-secondary)] hover:text-[var(--accent-color)] cursor-pointer"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateSequence(seq);
                          }}
                          title="复制为新序列"
                          aria-label={`复制 ${seq.name}`}
                          className="w-4.5 h-4.5 inline-flex items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)]/95 text-[var(--text-secondary)] hover:text-[var(--accent-color)] cursor-pointer"
                        >
                          <Copy className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSequence(seq.id);
                          }}
                          title="删除整套序列"
                          aria-label={`删除 ${seq.name}`}
                          data-testid={`gif-delete-sequence-${seq.id}`}
                          className="w-4.5 h-4.5 inline-flex items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)]/95 text-[var(--text-muted)] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3 h-3" />}
              onClick={handleOpenCreateSequenceModal}
              className="flex-1 !px-2 !text-[11px]"
              data-testid="gif-new-blank-btn"
            >
              新建灯效
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<Upload className="w-3 h-3" />}
              onClick={() => fileInputRef.current?.click()}
              title={isImporting ? '采样中...' : '导入 GIF / PNG / JPG / WebP 作为新序列'}
              disabled={isImporting}
              className="!px-2"
            />
            <Button
              size="sm"
              variant="ghost"
              icon={<Download className="w-3 h-3" />}
              onClick={handleExportJson}
              title="导出当前序列 JSON"
              className="!px-2"
            />
          </div>
        </div>

        {/* 中栏：真实物理配列画布（点击/拖拽直接逐键上色，右键擦除） */}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5 min-h-0">
          <AlignedGifKeyboardCanvas
            layout={resolvedLayout}
            frameRgb={currentPreviewFrame}
            tool={activeTool}
            interactive
            showLabels
            maxUnitPx={32}
            minUnitPx={14}
            onPaintKey={handlePaintKeyAt}
            onEraseKey={handleEraseKeyAt}
            onPickColor={handlePickColor}
          />

          <div className="flex items-center justify-between gap-2 shrink-0 px-0.5 flex-wrap">
            <div className="flex items-center gap-1">
              {PAINT_SWATCHES.slice(0, 8).map((hex) => {
                const active = brushColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`选择画笔颜色 ${hex}`}
                    onClick={() => {
                      setBrushColor(hex);
                      setHexDraft(hex);
                      setActiveTool('paint');
                    }}
                    className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                      active ? 'scale-110 ring-2 ring-[var(--accent-color)]/60 border-[var(--text-primary)]' : 'border-[var(--border-hairline)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
              <ColorPickerPopover
                compact
                color={brushColor}
                onChange={(hex) => {
                  setBrushColor(hex);
                  setHexDraft(hex);
                  setActiveTool('paint');
                }}
                testId="gif-inline-color-picker-btn"
              />
            </div>

            <div className="flex items-center gap-1">
              {[
                { id: 'paint', label: '画笔', icon: Paintbrush },
                { id: 'erase', label: '擦除', icon: Eraser },
                { id: 'eyedropper', label: '吸色', icon: Pipette },
              ].map((item) => {
                const IconComp = item.icon;
                const active = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => setActiveTool(item.id)}
                    className="w-6 h-6 inline-flex items-center justify-center border cursor-pointer transition-colors"
                    style={{
                      borderRadius: '6px',
                      background: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                      borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent-color)' : 'var(--text-secondary)',
                    }}
                  >
                    <IconComp className="w-3 h-3" />
                  </button>
                );
              })}
              <button
                type="button"
                title={previewPlaying ? '暂停预览（方便单帧绘制）' : '继续播放预览'}
                onClick={() => setPreviewPlaying((v) => !v)}
                className="px-2 h-6 inline-flex items-center gap-1 text-[10.5px] font-medium border cursor-pointer transition-colors"
                style={{
                  borderRadius: '6px',
                  background: previewPlaying ? 'var(--surface-elevated)' : 'var(--accent-soft)',
                  borderColor: previewPlaying ? 'var(--border-hairline)' : 'var(--accent-color)',
                  color: previewPlaying ? 'var(--text-secondary)' : 'var(--accent-color)',
                }}
              >
                {previewPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{previewPlaying ? '暂停' : '播放'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 右栏：紧凑播放参数控制（严格适配 5:5 下半区高度，零竖向裁切） */}
        <SettingGroup
          variant="glass"
          padding="none"
          className="w-full md:w-[244px] xl:w-[268px] shrink-0 !p-2 !gap-1.5 justify-between overflow-hidden"
        >
          <div className="flex items-center justify-between gap-1 shrink-0 min-w-0">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
              快捷
            </span>
            <OptionChipGroup
              options={SPEED_QUICK_OPTIONS}
              value={speed}
              onChange={(val) => setSpeed(Number(val))}
              className="!gap-1 [&>div]:flex-nowrap [&_button]:!px-2 [&_button]:!py-0.5 [&_button]:!text-[10.5px]"
            />
          </div>

          <SettingRow
            label="倍速"
            className="!py-0 !gap-2"
            control={
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-[116px]">
                  <Slider
                    min={0.25}
                    max={4.0}
                    step={0.25}
                    value={speed}
                    onChange={(val) => setSpeed(Number(val))}
                    aria-label="播放倍速"
                  />
                </div>
                <span className="w-10 text-right text-[10.5px] font-mono tabular-nums text-[var(--text-secondary)]">
                  {speed.toFixed(2)}x
                </span>
              </div>
            }
          />

          <SettingRow
            label="亮度"
            className="!py-0 !gap-2"
            control={
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-[116px]">
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={brightness}
                    onChange={(val) => setBrightness(Math.round(Number(val)))}
                    aria-label="输出亮度"
                  />
                </div>
                <span className="w-10 text-right text-[10.5px] font-mono tabular-nums text-[var(--text-secondary)]">
                  {brightness}%
                </span>
              </div>
            }
          />

          <ToggleSetting
            label="循环播放"
            icon={<Repeat className="w-3.5 h-3.5" strokeWidth={1.75} />}
            checked={loop}
            onChange={setLoop}
            className="!py-0"
          />
        </SettingGroup>
      </div>

      {/* 底部单行帧胶片轨道 + 逐帧编辑快捷按钮 */}
      <div
        className="flex items-center gap-2 px-2 py-1.5 shrink-0 border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))]"
        style={{ borderRadius: 'var(--radius-control, 10px)' }}
      >
        <div className="flex flex-col gap-0.5 shrink-0 pr-1.5 border-r border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
              帧序列 ({activeFrameIdx + 1}/{activeFrames.length})
            </span>
            <button
              type="button"
              data-testid="gif-filmstrip-play-toggle"
              aria-pressed={previewPlaying}
              onClick={() => setPreviewPlaying((v) => !v)}
              title={previewPlaying ? '点击暂停预览，进入单帧编辑模式' : '点击循环播放预览所有帧'}
              className="inline-flex items-center gap-0.5 px-1.5 h-4 text-[9.5px] font-semibold border cursor-pointer transition-colors whitespace-nowrap"
              style={{
                borderRadius: '4px',
                background: previewPlaying ? 'var(--accent-soft)' : 'var(--surface-card)',
                borderColor: previewPlaying ? 'var(--accent-color)' : 'var(--border-hairline)',
                color: previewPlaying ? 'var(--accent-color)' : 'var(--text-secondary)',
              }}
            >
              {previewPlaying ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              <span>{previewPlaying ? '播放中' : '已暂停'}</span>
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleAddBlankFrame}
              title="在当前帧后新增空白帧"
              aria-label="新增空白帧"
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:border-[var(--accent-color)] cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleDuplicateFrame}
              title="复制当前帧"
              aria-label="复制当前帧"
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:border-[var(--accent-color)] cursor-pointer"
            >
              <Copy className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveFrame(-1)}
              disabled={activeFrameIdx <= 0}
              title="前移当前帧"
              aria-label="前移当前帧"
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveFrame(1)}
              disabled={activeFrameIdx >= activeFrames.length - 1}
              title="后移当前帧"
              aria-label="后移当前帧"
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleDeleteFrame}
              disabled={activeFrames.length <= 1}
              title="删除当前帧"
              aria-label="删除当前帧"
              className="w-5 h-5 inline-flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[#DC2626] dark:hover:text-[#F87171] disabled:opacity-35 cursor-pointer"
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        <div
          data-testid="gif-frame-thumbnail-grid"
          className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto custom-scrollbar pb-0.5"
        >
          {activeFrames.map((frameRgb, idx) => (
            <MiniFrameChip
              key={idx}
              frameRgb={frameRgb}
              layout={resolvedLayout}
              brightness={brightness}
              index={idx}
              isCurrent={idx === activeFrameIdx}
              onSelect={() => {
                setPreviewPlaying(false);
                setActiveFrameIdx(idx);
                frameCursorRef.current = idx;
              }}
            />
          ))}
        </div>
      </div>

      {/* 放大编辑器弹窗：宽敞物理配列逐键绘制工作台 */}
      <Modal
        open={editorModalOpen}
        onClose={() => setEditorModalOpen(false)}
        size="xl"
        title={`GIF 逐帧绘制工作台 · ${activeAssetLabel}`}
        subtitle={`已对齐物理配列：${resolvedLayout.label} · 点击或拖拽键帽上色，右键快速擦除`}
        bodyClassName="flex flex-col gap-3 !p-4 min-h-[500px] max-h-[78vh]"
        footer={
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                导入 GIF / 图片
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => jsonImportRef.current?.click()}
              >
                导入 JSON
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExportJson}
              >
                导出 JSON
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={isStreaming ? 'danger' : 'primary'}
                icon={isStreaming ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                onClick={handleToggleStreaming}
              >
                {isStreaming ? '停止输出' : '开始实时输出'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setEditorModalOpen(false)}>
                完成
              </Button>
            </div>
          </div>
        }
      >
        {/* 顶栏：配列切换 + 工具 + 调色盘 */}
        <div className="flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <SegmentedPill
              size="sm"
              value={activeTool}
              onChange={setActiveTool}
              options={toolOptions}
              ariaLabel="绘制工具"
            />
            <div className="flex items-center gap-1">
              {PAINT_SWATCHES.map((hex) => {
                const active = brushColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`画笔色 ${hex}`}
                    onClick={() => {
                      setBrushColor(hex);
                      setHexDraft(hex);
                      setActiveTool('paint');
                    }}
                    className={`w-6 h-6 rounded-full border cursor-pointer transition-transform ${
                      active ? 'scale-110 ring-2 ring-[var(--accent-color)]/60 border-[var(--text-primary)]' : 'border-[var(--border-hairline)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
            <ColorPickerPopover
              color={brushColor}
              onChange={(hex) => {
                setBrushColor(hex);
                setHexDraft(hex);
                setActiveTool('paint');
              }}
              testId="gif-modal-color-picker-btn"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              icon={<PaintBucket className="w-3.5 h-3.5" />}
              onClick={handleFillCurrentFrame}
            >
              整帧填充
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleClearCurrentFrame}
            >
              清空当前帧
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={previewPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              onClick={() => setPreviewPlaying((v) => !v)}
            >
              {previewPlaying ? '暂停预览' : '播放预览'}
            </Button>
          </div>
        </div>

        {/* 中央大图物理配列画布 */}
        <div className="flex flex-col flex-1 min-h-[300px] h-[340px] w-full">
          <AlignedGifKeyboardCanvas
            layout={resolvedLayout}
            frameRgb={currentPreviewFrame}
            tool={activeTool}
            interactive
            showLabels
            maxUnitPx={68}
            minUnitPx={24}
            onPaintKey={handlePaintKeyAt}
            onEraseKey={handleEraseKeyAt}
            onPickColor={handlePickColor}
            testId="gif-modal-keyboard-canvas"
          />
        </div>

        {/* 底部展开式帧时间轴 */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              帧时间轴 · 当前第 {activeFrameIdx + 1} / {activeFrames.length} 帧
            </span>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddBlankFrame}>
                新增空白帧
              </Button>
              <Button size="sm" variant="secondary" icon={<Copy className="w-3.5 h-3.5" />} onClick={handleDuplicateFrame}>
                复制帧
              </Button>
              <Button size="sm" variant="ghost" icon={<ChevronLeft className="w-3.5 h-3.5" />} disabled={activeFrameIdx <= 0} onClick={() => handleMoveFrame(-1)}>
                左移
              </Button>
              <Button size="sm" variant="ghost" icon={<ChevronRight className="w-3.5 h-3.5" />} disabled={activeFrameIdx >= activeFrames.length - 1} onClick={() => handleMoveFrame(1)}>
                右移
              </Button>
              <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5" />} disabled={activeFrames.length <= 1} onClick={handleDeleteFrame}>
                删除
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
            {activeFrames.map((frameRgb, idx) => (
              <MiniFrameChip
                key={idx}
                frameRgb={frameRgb}
                layout={resolvedLayout}
                brightness={brightness}
                index={idx}
                isCurrent={idx === activeFrameIdx}
                onSelect={() => {
                  setPreviewPlaying(false);
                  setActiveFrameIdx(idx);
                  frameCursorRef.current = idx;
                }}
              />
            ))}
          </div>
        </div>
      </Modal>

      {/* 模板导出与运行说明弹窗（动态按当前物理配列生成 PNG/SVG 蒙版，无需外部压缩包） */}
      <Modal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        size="lg"
        title="GIF 灯效配列模板与使用说明"
        subtitle={`当前物理配列：${resolvedLayout.label} · 无需下载外部 RAR / PSD，直接导出透明 PNG / SVG 蒙版套图`}
        bodyClassName="flex flex-col gap-4 !p-5 max-h-[78vh] overflow-y-auto custom-scrollbar"
        footer={
          <Button size="sm" variant="primary" onClick={() => setGuideModalOpen(false)}>
            知道了
          </Button>
        }
      >
        {/* 实时运算与后台保活提示卡 */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-2.5"
          data-testid="gif-guide-runtime-tips"
        >
          {[
            {
              icon: Monitor,
              title: '电脑端实时运算（非板载）',
              desc: 'GIF 灯效由电脑端实时运算并通过 USB / 2.4G 推送至硬件，不会写入键盘板载存储。',
            },
            {
              icon: Layers,
              title: '切页与后台常驻保活',
              desc: '点击「开始实时输出」后，切换到其他页面或最小化到后台/托盘仍会持续输出；点击「停止输出」或退出软件自动恢复板载灯效。',
            },
            {
              icon: AlertCircle,
              title: '连接模式建议',
              desc: '支持有线与 2.4G 无线模式；追求更低延迟与高帧率稳定性时，优先推荐使用有线直连。',
            },
            {
              icon: Film,
              title: '素材体积与帧率建议',
              desc: '建议 GIF 体积不超过 5 MB、帧率控制在 30 FPS 以内，避免占用过多 CPU/GPU 或产生卡顿丢帧。',
            },
          ].map((tip) => {
            const IconComp = tip.icon;
            return (
              <div
                key={tip.title}
                className="flex items-start gap-2.5 p-3 border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))]"
                style={{ borderRadius: 'var(--radius-control, 12px)' }}
              >
                <span
                  className="w-7 h-7 inline-flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-color)]"
                  style={{ borderRadius: '8px' }}
                >
                  <IconComp className="w-3.5 h-3.5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{tip.title}</div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)] mt-0.5">{tip.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* 当前检测配列实时蒙版预览与导出 */}
        <div
          className="flex flex-col gap-3 p-3.5 border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))]"
          style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                导出当前键盘配列蒙版（{resolvedLayout.label}）
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                导出透明背景 PNG 或矢量 SVG，直接拖入 PS / AE / Figma / 剪映对齐制作动图。
              </p>
            </div>
            <Badge variant="accent" size="sm" className="font-mono">
              {resolvedLayout.keys.length} Keys
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              className="flex flex-col gap-2 p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)]"
              style={{ borderRadius: '10px' }}
            >
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">纯键帽蒙版（Mask）</div>
              <div
                className="w-full h-24 flex items-center justify-center p-2 border border-dashed border-[var(--border-hairline)]"
                style={{
                  borderRadius: '8px',
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.14) 75%)',
                  backgroundSize: '12px 12px',
                  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                }}
              >
                <div
                  className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{
                    __html: generateLayoutMaskSvg(resolvedLayout, { mode: 'mask', unitPx: 40, paddingPx: 12, gapPx: 3 }),
                  }}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Download className="w-3 h-3" />}
                  onClick={() => {
                    downloadLayoutTemplatePng(resolvedLayout, resolvedLayout.formFactor, { mode: 'mask' });
                    host?.toast?.success?.('已导出 PNG 键位蒙版');
                  }}
                  className="flex-1"
                >
                  导出 PNG
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="w-3 h-3" />}
                  onClick={() => {
                    downloadLayoutTemplateSvg(resolvedLayout, resolvedLayout.formFactor, { mode: 'mask' });
                    host?.toast?.success?.('已导出 SVG 矢量蒙版');
                  }}
                  className="flex-1"
                >
                  导出 SVG
                </Button>
              </div>
            </div>

            <div
              className="flex flex-col gap-2 p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)]"
              style={{ borderRadius: '10px' }}
            >
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">带键名线框参考（Guide）</div>
              <div
                className="w-full h-24 flex items-center justify-center p-2 border border-dashed border-[var(--border-hairline)]"
                style={{
                  borderRadius: '8px',
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.14) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.14) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.14) 75%)',
                  backgroundSize: '12px 12px',
                  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                }}
              >
                <div
                  className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{
                    __html: generateLayoutMaskSvg(resolvedLayout, { mode: 'wireframe', showLabels: true, unitPx: 40, paddingPx: 12, gapPx: 3 }),
                  }}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Download className="w-3 h-3" />}
                  onClick={() => {
                    downloadLayoutTemplatePng(resolvedLayout, resolvedLayout.formFactor, { mode: 'wireframe', showLabels: true });
                    host?.toast?.success?.('已导出 PNG 线框参考图');
                  }}
                  className="flex-1"
                >
                  导出 PNG
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="w-3 h-3" />}
                  onClick={() => {
                    downloadLayoutTemplateSvg(resolvedLayout, resolvedLayout.formFactor, { mode: 'wireframe', showLabels: true });
                    host?.toast?.success?.('已导出 SVG 线框参考图');
                  }}
                  className="flex-1"
                >
                  导出 SVG
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* 标准常用配列模板库 */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">常用标准配列模板</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {GIF_LAYOUT_PRESETS.filter((p) => p.spec).map((preset) => {
              const presetLayout = getPresetPhysicalLayout(preset.id);
              if (!presetLayout) return null;
              return (
                <div
                  key={preset.id}
                  className="flex flex-col gap-1.5 p-2 border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))]"
                  style={{ borderRadius: '10px' }}
                >
                  <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                    {preset.shortLabel}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    {presetLayout.keys.length} Keys
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => downloadLayoutTemplatePng(presetLayout, preset.id, { mode: 'mask' })}
                      className="flex-1 py-1 text-[10px] font-medium border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] cursor-pointer"
                      style={{ borderRadius: '6px' }}
                    >
                      PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadLayoutTemplateSvg(presetLayout, preset.id, { mode: 'mask' })}
                      className="flex-1 py-1 text-[10px] font-medium border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] cursor-pointer"
                      style={{ borderRadius: '6px' }}
                    >
                      SVG
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3 步快速教程 */}
        <div
          className="flex flex-col gap-1.5 p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)]"
          style={{ borderRadius: '10px' }}
        >
          <div className="text-xs font-semibold text-[var(--text-primary)]">3 步制作对齐动图</div>
          <ol className="list-decimal list-inside text-[11px] leading-relaxed text-[var(--text-secondary)] space-y-1">
            <li>点击上方按钮导出当前键盘真实配列的 PNG 或 SVG 蒙版模板。</li>
            <li>在 PS / AE / Figma / 剪映等软件中将画面对齐键帽区域，导出体积不超过 5 MB、帧率不超过 30 FPS 的 GIF 或图片。</li>
            <li>返回本页点击「导入动图」，软件将自动按每颗按键的真实物理坐标 1:1 采样，也可直接在画布中暂停并逐帧微调。</li>
          </ol>
        </div>
      </Modal>

      {/* AI 逐键像素帧生成工坊弹窗 */}
      <Modal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title="AI 逐键像素帧工坊"
        data-testid="gif-ai-studio-modal"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge variant="neutral" size="sm" className="font-mono">
              目标配列：{resolvedLayout.label} · {layoutKeyCount} 键
            </Badge>
            <span className="text-[11px] text-[var(--text-muted)]">
              导入后默认暂停首帧，仍可逐格手动微调
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={aiStyleHint}
              onChange={(e) => setAiStyleHint(e.target.value)}
              placeholder="可选像素动画主题（如：心跳爱心、樱花飘落、雷电扫光）"
              className="flex-1 h-8 px-2.5 text-[11.5px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
              style={{ borderRadius: '8px' }}
            />
            <Button
              size="sm"
              variant="primary"
              icon={<Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
              data-testid="gif-copy-ai-prompt-btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    callHostBuildGifKeyframeAiPrompt(aiStyleHint, resolvedLayout)
                  );
                  setStatusNotice('已复制含当前物理配列键位表的 GIF 逐键 AI 提示词');
                } catch {
                  setStatusNotice('复制失败，请检查剪贴板权限');
                }
              }}
            >
              复制 GIF 逐键 AI 提示词
            </Button>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
              内置 AI 像素动画样板（一键载入）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {getHostAiGifKeyframeRecipes().map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAiJsonInput(JSON.stringify(item.recipe, null, 2));
                    if (handleApplyGifAiJson(item.recipe)) {
                      setAiModalOpen(false);
                    }
                  }}
                  className="text-left p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] transition-colors cursor-pointer space-y-1"
                  style={{ borderRadius: '10px' }}
                >
                  <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                    {item.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
              粘贴 AI 返回的 JSON 代码块
            </div>
            <textarea
              data-testid="gif-ai-json-input"
              rows={6}
              value={aiJsonInput}
              onChange={(e) => setAiJsonInput(e.target.value)}
              placeholder="在此粘贴 kind: 'gif-keyframe-animation' 的 JSON（支持 fill / 2D grid / keys 键名映射 / tweenSteps 自动补间）..."
              className="w-full p-2.5 text-[11px] font-mono border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)] resize-y"
              style={{ borderRadius: '8px' }}
            />
          </div>

          {aiErrors.length > 0 && (
            <div
              className="p-2.5 border border-rose-500/30 bg-rose-500/10 text-[11px] text-rose-600 dark:text-rose-400 space-y-1.5"
              style={{ borderRadius: '8px' }}
            >
              {aiErrors.map((err, idx) => (
                <div key={idx}>- {err}</div>
              ))}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `导入 GIF 逐键动画时校验未通过，请修复后重新输出一个合法的 \`\`\`json 代码块：\n${aiErrors.map((e) => `- ${e}`).join('\n')}`
                    );
                    setStatusNotice('已复制报错信息，可直接发回 AI 修复');
                  } catch {
                    // ignore
                  }
                }}
                className="px-2 py-1 text-[10.5px] font-medium border border-rose-500/30 bg-[var(--surface-card)] cursor-pointer"
                style={{ borderRadius: '6px' }}
              >
                复制报错发给 AI 修复
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)] flex-wrap">
            <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
              {mcpInfo?.running
                ? `MCP Agent 已在线 · ${mcpInfo.host}:${mcpInfo.port}`
                : '可在「神光同步 -> AI 创作」开启本地 MCP 直控'}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setAiModalOpen(false)}>
                取消
              </Button>
              <Button
                size="sm"
                variant="primary"
                data-testid="gif-apply-ai-json-btn"
                onClick={() => {
                  if (handleApplyGifAiJson(aiJsonInput)) {
                    setAiModalOpen(false);
                  }
                }}
              >
                校验并导入帧序列
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* 顶部悬浮警示/使用须知气泡（fixed 定位不挤压画布，不依赖 react-dom） */}
      {usageTipOpen && (
        <div
          role="tooltip"
          data-testid="gif-usage-tip-popover"
          onMouseEnter={() => {
            if (usageTipCloseTimerRef.current) {
              clearTimeout(usageTipCloseTimerRef.current);
              usageTipCloseTimerRef.current = null;
            }
          }}
          onMouseLeave={scheduleCloseUsageTip}
          style={{
            position: 'fixed',
            top: `${usageTipPos.top}px`,
            left: `${usageTipPos.left}px`,
            width: '300px',
            zIndex: 1200,
            borderRadius: 'var(--radius-card, 12px)',
          }}
          className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[11px] leading-relaxed text-[var(--text-secondary)] shadow-xl space-y-1.5"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>GIF 实时灯效使用说明 ({gifLibrary.length}/{MAX_GIF_SEQUENCES})</span>
          </div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>支持有线与无线 2.4G 模式，建议使用有线模式以获得更低延迟与更稳定的推流帧率。</li>
            <li>建议帧率控制在 30 FPS 以内，避免高占用或无线信道丢帧；实测输出会消耗少量 GPU/CPU 资源。</li>
            <li>当前桌面端支持切换页面或最小化后台常驻播放；关闭或停止输出后将自动恢复硬件板载灯效。</li>
            <li>最多可创建与管理 {MAX_GIF_SEQUENCES} 套独立灯效序列（含默认心电图均可重命名、复制或删除）。</li>
          </ol>
        </div>
      )}

      {/* 新建灯效序列弹窗（自定义名称 / 模板 / 初始帧率） */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        size="sm"
        title="新建 GIF 灯效序列"
        subtitle={`当前已创建 ${gifLibrary.length} / ${MAX_GIF_SEQUENCES} 套，支持自由命名与整套删除`}
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button size="sm" variant="secondary" onClick={() => setCreateModalOpen(false)}>
              取消
            </Button>
            <Button
              size="sm"
              variant="primary"
              data-testid="gif-create-sequence-confirm-btn"
              onClick={handleConfirmCreateSequence}
            >
              创建并编辑
            </Button>
          </div>
        }
      >
        <div className="space-y-3" data-testid="gif-create-sequence-modal">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              灯效名称
            </label>
            <Input
              value={createNameDraft}
              onChange={(e) => setCreateNameDraft(e.target.value)}
              maxLength={24}
              placeholder="例如：霓虹脉冲 / 爱心闪烁"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirmCreateSequence();
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              初始内容
            </label>
            <SegmentedPill
              size="sm"
              value={createTemplate}
              onChange={setCreateTemplate}
              options={CREATE_TEMPLATE_OPTIONS.filter(
                (opt) => opt.value !== 'duplicate' || Boolean(activeSequence)
              )}
              ariaLabel="新灯效初始内容"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              基础帧率
            </label>
            <SegmentedPill
              size="sm"
              value={createFps}
              onChange={setCreateFps}
              options={CREATE_FPS_OPTIONS}
              ariaLabel="基础帧率"
            />
          </div>
        </div>
      </Modal>

      {/* 重命名灯效序列弹窗 */}
      <Modal
        open={Boolean(renameTargetId)}
        onClose={() => setRenameTargetId(null)}
        size="sm"
        title="重命名灯效序列"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button size="sm" variant="secondary" onClick={() => setRenameTargetId(null)}>
              取消
            </Button>
            <Button size="sm" variant="primary" onClick={handleConfirmRename}>
              保存名称
            </Button>
          </div>
        }
      >
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            新名称
          </label>
          <Input
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            maxLength={24}
            placeholder="输入新的灯效名称"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleConfirmRename();
            }}
          />
        </div>
      </Modal>
    </div>
  );
}

export default GifLightingPanel;
