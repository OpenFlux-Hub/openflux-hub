import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BatteryLow,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  CloudRain,
  Code2,
  Compass,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Fan,
  Film,
  Flame,
  FlipHorizontal2,
  FlipVertical2,
  Flower2,
  FolderOpen,
  Gamepad2,
  Gauge,
  Headphones,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  Layers,
  LayoutGrid,
  Mic,
  Monitor,
  Mouse,
  Music,
  Orbit,
  Palette,
  Pause,
  Pencil,
  Play,
  Plug,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Rewind,
  RotateCcw,
  Scissors,
  Search,
  Shield,
  Shuffle,
  Sliders,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Swords,
  Terminal,
  Trash2,
  Triangle,
  Upload,
  Volume2,
  Wand2,
  Waves,
  Webhook,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { Modal, Slider, Switch } from './ui';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { useToast } from './ToastProvider';
import { resolveRgbDeviceGeometry } from '../services/rgbDeviceLayouts.js';
import {
  MEDIA_FIT_OPTIONS,
  MEDIA_IDB_MAX_FILE_BYTES,
  MEDIA_MOTION_OPTIONS,
  decodeMediaFileToAsset,
  resolveMediaFrameIndex,
  saveMediaBlobToStore,
} from '../services/rgbMediaDecoder.js';
import {
  connectOpenRgb,
  disconnectOpenRgb,
  downloadOpenRgbRuntime,
  getOpenRgbBridgeState,
  launchAndConnectOpenRgb,
  openOpenRgbInstallFolder,
  openOpenRgbOfficialPage,
  pickLocalOpenRgbExe,
  refreshOpenRgbEnv,
  removeOpenRgbRuntime,
  resolveOpenRgbBridgeHint,
  subscribeOpenRgbBridge,
  tryAutoReconnectOpenRgb,
  validateOpenRgbEndpoint,
} from '../services/openrgbBridge.js';
import {
  RAZER_CHROMA_DEFAULT_ENDPOINT,
  RAZER_CHROMA_DEVICE_TYPES,
  connectRazerChroma,
  disconnectRazerChroma,
  getRazerChromaState,
  setRazerChromaDeviceTypes,
  subscribeRazerChroma,
} from '../services/razerChromaBridge.js';
import {
  RGB_NETWORK_PROTOCOLS,
  addRgbNetworkTarget,
  getRgbNetworkState,
  removeRgbNetworkTarget,
  subscribeRgbNetwork,
  toggleRgbNetworkTarget,
} from '../services/rgbNetworkBridge.js';
import {
  CALIBRATION_TEST_COLORS,
  COLOR_CALIBRATION_PRESETS,
  COLOR_CHANNEL_ORDERS,
  CUSTOM_SHADER_PATTERNS,
  DEFAULT_CANVAS_VIEWPORT,
  DEFAULT_CANVAS_CAROUSEL,
  DEFAULT_GIF_OVERLAY_OPTIONS,
  DIRECTION_OPTIONS,
  GIF_BLANK_LAYER_OPTIONS,
  GIF_SPACEBAR_MODE_OPTIONS,
  IDLE_ACTION_OPTIONS,
  IDLE_TIMEOUT_OPTIONS,
  INFINITE_CANVAS_MAX_ZOOM,
  INFINITE_CANVAS_MIN_ZOOM,
  LAYER_BLEND_OPTIONS,
  LOW_BATTERY_CRITICAL_THRESHOLDS,
  LOW_BATTERY_WARN_THRESHOLDS,
  MAX_COLOR_STOPS,
  MAX_CUSTOM_SCENES,
  MAX_EFFECT_LAYERS,
  MAX_LAYER_CAROUSEL_ITEMS,
  MUSIC_PROFILE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  RGB_EFFECT_PREVIEW_GRADIENTS,
  RGB_SYNC_EFFECTS,
  SCENE_KEY_EFFECTS,
  SEDENTARY_INTERVALS,
  buildLayerFromCarouselItem,
  clampPointToRotatedRect,
  computeProportionalResizeRect,
  computeZoomAtCursor,
  createDefaultColorCalibration,
  deviceLocalToWorld,
  evaluateCanvasColorAt,
  evaluateEffectLayerLocalColor,
  evaluateLayeredCanvasColorAt,
  normalizeCanvasCarouselConfig,
  normalizeCanvasViewport,
  normalizeGifOverlayOptions,
  normalizeIdlePowerConfig,
  normalizeKeyTriggerConfig,
  normalizeNotificationLightingConfig,
  normalizeScreenCrop,
  resolveAspectLockedDeviceRect,
  resolveCanvasCarouselEligibleScenes,
  resolveLayerCarouselState,
  rgbSyncEngine,
  sampleDeviceMatrixFrame,
} from '../services/rgbSyncEngine.js';
import ScreenCropSelector from './ScreenCropSelector.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import { retryImport, isChunkLoadError } from '../utils/lazyRetry.js';
import {
  AI_RGB_SYNC_RECIPES,
  AI_SINGLE_LAYER_RECIPES,
  buildRgbSyncAiPrompt,
  buildRgbSyncLayerAiPrompt,
  validateAndCompileRgbSyncRecipe,
} from '../services/aiLightingRecipe.js';
import {
  applyCompiledRgbSyncRecipe,
  configureAiMcp,
  getAiMcpStatus,
  subscribeAiMcpStatus,
} from '../services/aiLightingBridge.js';
import {
  RgbGpuLayerRenderer,
  canRenderLayerOnGpu,
} from '../services/rgbGpuRenderer.js';
import { stopPersistentGifStream } from '../services/gifLightingBridge.js';
import ColorPickerPopover from './ui/ColorPickerPopover.jsx';

function KeyTriggerRegionPad({
  keyTrigger,
  devices = [],
  onChange,
  selectedOnCanvas = false,
  onSelectOnCanvas = null,
}) {
  const padRef = useRef(null);
  const dragStateRef = useRef(null);
  const kt = normalizeKeyTriggerConfig(keyTrigger);
  const rg = kt.region;
  const rgRot = Number(rg.rotation) || 0;
  const enabledDevs = devices.filter((d) => d && d.enabled !== false);

  const getNormPoint = (ev) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return [
      Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height)),
    ];
  };

  const handlePadPointerDown = (ev) => {
    if (kt.originMode !== 'custom') return;
    const pt = getNormPoint(ev);
    if (!pt) return;
    ev.stopPropagation();
    try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
    dragStateRef.current = { kind: 'origin' };
    const [ox, oy] = kt.scopeMode === 'region'
      ? clampPointToRotatedRect(pt[0], pt[1], rg)
      : pt;
    onChange({ originX: Number(ox.toFixed(3)), originY: Number(oy.toFixed(3)) });
  };

  const handleRegionPointerDown = (ev, kind) => {
    ev.stopPropagation();
    const pt = getNormPoint(ev);
    if (!pt) return;
    try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
    dragStateRef.current = {
      kind,
      startX: pt[0],
      startY: pt[1],
      orig: { ...rg },
    };
  };

  const handlePointerMove = (ev) => {
    const ds = dragStateRef.current;
    if (!ds) return;
    const pt = getNormPoint(ev);
    if (!pt) return;
    if (ds.kind === 'origin') {
      const [ox, oy] = kt.scopeMode === 'region'
        ? clampPointToRotatedRect(pt[0], pt[1], rg)
        : pt;
      onChange({ originX: Number(ox.toFixed(3)), originY: Number(oy.toFixed(3)) });
      return;
    }
    if (ds.kind === 'move') {
      const dx = pt[0] - ds.startX;
      const dy = pt[1] - ds.startY;
      const nx = Math.max(-0.5, Math.min(1.5 - ds.orig.w, ds.orig.x + dx));
      const ny = Math.max(-0.5, Math.min(1.5 - ds.orig.h, ds.orig.y + dy));
      onChange({ region: { ...ds.orig, x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) } });
    } else if (ds.kind === 'resize') {
      const nw = Math.max(0.15, Math.min(1.5 - ds.orig.x, pt[0] - ds.orig.x));
      const nh = Math.max(0.15, Math.min(1.5 - ds.orig.y, pt[1] - ds.orig.y));
      onChange({ region: { ...ds.orig, w: Number(nw.toFixed(3)), h: Number(nh.toFixed(3)) } });
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const [markerX, markerY] =
    kt.originMode === 'center'
      ? (kt.scopeMode === 'region' ? [rg.x + rg.w * 0.5, rg.y + rg.h * 0.5] : [0.5, 0.5])
      : kt.scopeMode === 'region'
        ? clampPointToRotatedRect(kt.originX, kt.originY, rg)
        : [kt.originX, kt.originY];

  const dispLeft = Math.max(-35, Math.min(100, rg.x * 100));
  const dispTop = Math.max(-35, Math.min(100, rg.y * 100));
  const dispW = Math.max(10, Math.min(160, rg.w * 100));
  const dispH = Math.max(10, Math.min(160, rg.h * 100));

  return (
    <div data-testid="rgb-sync-key-region-editor" className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[10.5px] text-[var(--text-secondary)]">作用范围</span>
        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)]">
          {[
            { id: 'global', label: '全画布' },
            { id: 'region', label: '框选区域' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ scopeMode: opt.id })}
              className={`px-2 h-5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                kt.scopeMode === opt.id
                  ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] text-[var(--text-secondary)]">触发起点</span>
          {kt.originMode === 'keyPosition' && (
            <span className="text-[9.5px] text-cyan-500 font-medium">按物理键位映射</span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)]">
          {[
            { id: 'random', label: '区域随机' },
            { id: 'center', label: '区域中心' },
            { id: 'keyPosition', label: '跟随键位' },
            { id: 'custom', label: '自定义点' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ originMode: opt.id })}
              className={`h-6 rounded-[6px] text-[10px] font-medium cursor-pointer transition-colors ${
                kt.originMode === opt.id
                  ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={padRef}
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative h-[92px] w-full rounded-[var(--radius-control)] bg-[#111317] border border-white/10 overflow-hidden select-none touch-none ${
          kt.originMode === 'custom' ? 'cursor-crosshair' : 'cursor-default'
        }`}
        title={kt.originMode === 'custom' ? '点击或拖拽设置触发中心点' : '按键连击范围预览板'}
      >
        {enabledDevs.map((dev) => {
          const dr = dev.rect || { x: 0.2, y: 0.2, w: 0.5, h: 0.4 };
          return (
            <div
              key={dev.id}
              className="absolute border border-white/25 bg-white/8 rounded-[3px] pointer-events-none flex items-center justify-center"
              style={{
                left: `${dr.x * 100}%`,
                top: `${dr.y * 100}%`,
                width: `${dr.w * 100}%`,
                height: `${dr.h * 100}%`,
                transform: dr.rotation ? `rotate(${dr.rotation}deg)` : undefined,
                transformOrigin: 'center center',
              }}
            >
              <span className="text-[8.5px] text-white/55 truncate px-0.5">{dev.name}</span>
            </div>
          );
        })}

        {kt.scopeMode === 'region' && (
          <div
            onPointerDown={(ev) => handleRegionPointerDown(ev, 'move')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`absolute border border-dashed rounded-[4px] cursor-move ${
              selectedOnCanvas
                ? 'border-cyan-300 bg-cyan-400/18 shadow-[0_0_8px_rgba(34,211,238,0.45)]'
                : 'border-cyan-400 bg-cyan-400/12'
            }`}
            style={{
              left: `${dispLeft}%`,
              top: `${dispTop}%`,
              width: `${dispW}%`,
              height: `${dispH}%`,
              transform: rgRot ? `rotate(${rgRot}deg)` : undefined,
              transformOrigin: 'center center',
            }}
          >
            {kt.originMode === 'keyPosition' && (
              <>
                <span className="absolute left-0.5 top-0.5 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight pointer-events-none">Esc</span>
                <span className="absolute right-0.5 top-0.5 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight pointer-events-none">Del</span>
                <span className="absolute left-0.5 bottom-0.5 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight pointer-events-none">左Ctrl</span>
                <span className="absolute right-0.5 bottom-0.5 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight pointer-events-none">右Ctrl</span>
              </>
            )}
            <div
              onPointerDown={(ev) => handleRegionPointerDown(ev, 'resize')}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-tl-[3px] bg-cyan-400 cursor-nwse-resize"
              title="拖拽调整区域大小"
            />
          </div>
        )}

        {kt.scopeMode !== 'region' && kt.originMode === 'keyPosition' && (
          <div className="absolute inset-1.5 pointer-events-none">
            <span className="absolute left-0 top-0 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight">Esc</span>
            <span className="absolute right-0 top-0 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight">Del</span>
            <span className="absolute left-0 bottom-0 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight">左Ctrl</span>
            <span className="absolute right-0 bottom-0 px-1 rounded-[2px] bg-cyan-400/25 text-[7.5px] text-cyan-200 leading-tight">右Ctrl</span>
          </div>
        )}

        {(kt.originMode === 'center' || kt.originMode === 'custom') && (
          <div
            className="absolute w-3 h-3 rounded-full border-2 border-white bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)] pointer-events-none"
            style={{
              left: `${markerX * 100}%`,
              top: `${markerY * 100}%`,
              transform: 'translate(-50%, -50%)',
            }}
          />
        )}
      </div>

      {kt.originMode === 'keyPosition' && (
        <p className="text-[9.5px] leading-snug text-[var(--text-muted)]">
          按物理键位映射起点：Esc 左上 / Del 右上 / 左 Ctrl 左下 / 右 Ctrl 右下
        </p>
      )}

      {kt.scopeMode === 'region' && (
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            data-testid="rgb-sync-key-region-select-canvas"
            onClick={() => onSelectOnCanvas?.()}
            className={`flex-1 h-6 rounded-full text-[10px] font-medium border cursor-pointer transition-colors ${
              selectedOnCanvas
                ? 'bg-cyan-500/18 border-cyan-400/70 text-cyan-500'
                : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-cyan-400/50'
            }`}
          >
            {selectedOnCanvas ? '正在画布中调节蓝框' : '在画布中调节蓝框'}
          </button>
          {Math.abs(rgRot) > 0.1 && (
            <button
              type="button"
              onClick={() => onChange({ region: { ...rg, rotation: 0 } })}
              className="px-2 h-6 rounded-full text-[10px] font-mono tabular-nums bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              title="点击将蓝框角度归零"
            >
              {Math.round(rgRot)}° 归零
            </button>
          )}
        </div>
      )}

      {kt.scopeMode === 'region' && enabledDevs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[9.5px] text-[var(--text-muted)]">快捷框选:</span>
          {enabledDevs.slice(0, 4).map((dev) => (
            <button
              key={dev.id}
              type="button"
              onClick={() => {
                const dr = dev.rect || { x: 0.12, y: 0.15, w: 0.76, h: 0.7, rotation: 0 };
                onChange({
                  scopeMode: 'region',
                  region: {
                    x: Math.max(-2, Math.min(3, Number(dr.x) || 0)),
                    y: Math.max(-2, Math.min(3, Number(dr.y) || 0)),
                    w: Math.max(0.1, Math.min(3.5, Number(dr.w) || 0.5)),
                    h: Math.max(0.1, Math.min(3.5, Number(dr.h) || 0.4)),
                    rotation: Number(dr.rotation) || 0,
                  },
                });
                onSelectOnCanvas?.();
              }}
              className="px-2 h-5 rounded-full text-[9.5px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/60 cursor-pointer truncate max-w-[110px]"
            >
              {dev.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const EFFECT_ICON_MAP = {
  steady: Sun,
  breathing: Zap,
  aurora: Sparkles,
  expansion: Circle,
  wave: Waves,
  rainbow: Radio,
  'time-cycle': Clock,
  music: Music,
  screen: Monitor,
  'cyber-neon': Zap,
  lava: Flame,
  nebula: Orbit,
  meteor: Wand2,
  starfield: Star,
  fire: Flame,
  'rain-ripple': CloudRain,
  radar: Compass,
  'custom-shader': Sliders,
  media: Film,
  'sakura-drift': Flower2,
  'heartbeat-bloom': Heart,
  'ink-jiangnan': Wind,
  'frost-tide': Snowflake,
  'dual-slash': Scissors,
  'prism-triangle': Triangle,
  'blue-rose': Flower2,
  'ember-cat': Flame,
  'ai-procedural': Wand2,
};

const EFFECT_CATEGORY_TABS = [
  { id: 'all', label: '全部' },
  { id: 'favorites', label: '收藏' },
  { id: 'art', label: '艺术' },
  { id: 'vivid', label: '炫彩' },
  { id: 'basic', label: '基础' },
  { id: 'creative', label: '媒体/自定' },
];

const QUICK_EFFECT_IDS = ['aurora', 'sakura-drift', 'cyber-neon', 'music', 'screen', 'media'];

const NEW_LAYER_PRESETS = [
  { name: '赛博霓虹层', effectId: 'cyber-neon', blendMode: 'screen', opacity: 82, colors: ['#FF0080', '#7928CA', '#00E5FF'] },
  { name: '星云涡旋层', effectId: 'nebula', blendMode: 'screen', opacity: 85, colors: ['#1E1B4B', '#7C3AED', '#EC4899', '#38BDF8'] },
  { name: '流星雨叠层', effectId: 'meteor', blendMode: 'lighten', opacity: 90, colors: ['#38BDF8', '#A855F7', '#F472B6'] },
  { name: '熔岩流动层', effectId: 'lava', blendMode: 'overlay', opacity: 78, colors: ['#7F1D1D', '#EA580C', '#FDE047'] },
  { name: '极光星云层', effectId: 'aurora', blendMode: 'screen', opacity: 82, colors: ['#00E5FF', '#A855F7'] },
  { name: '自定义特效层', effectId: 'custom-shader', blendMode: 'screen', opacity: 84, colors: ['#22D3EE', '#8B5CF6', '#EC4899'] },
];

const QUICK_PALETTES = [
  { label: '红蓝频谱', colors: ['#EF4444', '#0EA5E9'] },
  { label: '极光青紫', colors: ['#00E5FF', '#3B82F6', '#A855F7'] },
  { label: '赛博霓虹', colors: ['#FF0080', '#7928CA', '#00E5FF'] },
  { label: '深空星云', colors: ['#1E1B4B', '#7C3AED', '#EC4899', '#38BDF8'] },
  { label: '熔岩赤焰', colors: ['#7F1D1D', '#DC2626', '#F97316', '#FDE047'] },
  { label: '森野极光', colors: ['#059669', '#10B981', '#06B6D4', '#A7F3D0'] },
  { label: '落日赤焰', colors: ['#FF3D3D', '#FF9E2C', '#F43F5E'] },
  { label: '极简冰白', colors: ['#F8FAFC', '#CBD5E1', '#94A3B8'] },
];

function drawMediaFrameOnLayer(ctx, frameCanvas, width, height, layer, timeSec) {
  const fit = layer.mediaFit || 'cover';
  const motion = layer.mediaStaticMotion || 'none';
  const rate = Math.max(0.25, Math.min(3.0, Number(layer.mediaPlaybackRate ?? 1) || 1));
  const t = timeSec * rate;
  const sw = Math.max(1, frameCanvas.width || 1);
  const sh = Math.max(1, frameCanvas.height || 1);

  let dw = width;
  let dh = height;
  if (fit === 'cover') {
    const scale = Math.max(width / sw, height / sh);
    dw = sw * scale;
    dh = sh * scale;
  } else if (fit === 'contain') {
    const scale = Math.min(width / sw, height / sh);
    dw = sw * scale;
    dh = sh * scale;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (motion === 'zoom-pulse') {
    const s = 1 + 0.12 * Math.sin(t * 1.8);
    ctx.scale(s, s);
  } else if (motion === 'spin') {
    ctx.rotate(((t * 24) * Math.PI) / 180);
  }

  if (motion === 'pan-x') {
    const shift = (((t * 0.18) % 1) + 1) % 1;
    const ox = -dw / 2 + shift * dw;
    ctx.drawImage(frameCanvas, ox, -dh / 2, dw, dh);
    ctx.drawImage(frameCanvas, ox - dw, -dh / 2, dw, dh);
    if (ox + dw < width / 2) {
      ctx.drawImage(frameCanvas, ox + dw, -dh / 2, dw, dh);
    }
  } else if (motion === 'pan-y') {
    const shift = (((t * 0.18) % 1) + 1) % 1;
    const oy = -dh / 2 + shift * dh;
    ctx.drawImage(frameCanvas, -dw / 2, oy, dw, dh);
    ctx.drawImage(frameCanvas, -dw / 2, oy - dh, dw, dh);
    if (oy + dh < height / 2) {
      ctx.drawImage(frameCanvas, -dw / 2, oy + dh, dw, dh);
    }
  } else {
    ctx.drawImage(frameCanvas, -dw / 2, -dh / 2, dw, dh);
  }

  const bright = Math.max(0, Math.min(1, Number(layer.brightness ?? 100) / 100));
  if (bright < 0.995) {
    ctx.fillStyle = `rgba(0,0,0,${(1 - bright).toFixed(3)})`;
    ctx.fillRect(-width, -height, width * 2, height * 2);
  }
  ctx.restore();
}

const HANDLE_CORNERS = ['tl', 'tr', 'br', 'bl'];

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(ctx, img, w, h) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function getDeviceCategoryIcon(category) {
  if (category === 'motherboard') return Cpu;
  if (category === 'cooler') return Snowflake;
  if (category === 'dock' || category === 'mouse') return Mouse;
  if (category === 'fan') return Fan;
  if (category === 'headset') return Headphones;
  if (category === 'speaker') return Volume2;
  if (category === 'gpu') return Monitor;
  if (category === 'ram') return Layers;
  if (category === 'strip') return Radio;
  return Keyboard;
}

function snapAngle(deg) {
  const targets = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const t of targets) {
    if (Math.abs(deg - t) <= 3.5) return t;
  }
  return Math.round(deg * 10) / 10;
}

/**
 * 局部变换坐标系辅助（与舞台缩放后的矩形像素几何完全对齐）
 */
function getRectMetricsPx(rect, stageW, stageH) {
  const safeRect = rect && typeof rect === 'object' ? rect : {};
  const rx = Number.isFinite(Number(safeRect.x)) ? Number(safeRect.x) : 0.08;
  const ry = Number.isFinite(Number(safeRect.y)) ? Number(safeRect.y) : 0.08;
  const rw = Number.isFinite(Number(safeRect.w)) ? Math.max(0.04, Number(safeRect.w)) : 0.84;
  const rh = Number.isFinite(Number(safeRect.h)) ? Math.max(0.04, Number(safeRect.h)) : 0.84;
  const x = rx * stageW;
  const y = ry * stageH;
  const w = rw * stageW;
  const h = rh * stageH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rotRad = ((Number(safeRect.rotation) || 0) * Math.PI) / 180;
  return { x, y, w, h, cx, cy, rotRad };
}

function getDeviceEffectiveRect(dev, stageW, stageH, geoOverride = null) {
  const geo = geoOverride || resolveRgbDeviceGeometry(dev);
  return resolveAspectLockedDeviceRect(dev.rect, geo, stageW / Math.max(1, stageH));
}

function toLocalPx(px, py, metrics) {
  const dx = px - metrics.cx;
  const dy = py - metrics.cy;
  const cos = Math.cos(-metrics.rotRad);
  const sin = Math.sin(-metrics.rotRad);
  return {
    lx: dx * cos - dy * sin,
    ly: dx * sin + dy * cos,
  };
}

function toWorldPx(lx, ly, metrics) {
  const cos = Math.cos(metrics.rotRad);
  const sin = Math.sin(metrics.rotRad);
  return {
    x: metrics.cx + (lx * cos - ly * sin),
    y: metrics.cy + (lx * sin + ly * cos),
  };
}

/**
 * 命中测试选中框的旋转把手与 4 个白色 L 形缩放把手
 */
function hitTestTransformHandles(px, py, rect, stageW, stageH) {
  const m = getRectMetricsPx(rect, stageW, stageH);
  const { lx, ly } = toLocalPx(px, py, m);
  const hw = m.w / 2;
  const hh = m.h / 2;

  // 右下角外侧旋转把手
  const rotCenterX = hw + 18;
  const rotCenterY = hh + 18;
  if (Math.hypot(lx - rotCenterX, ly - rotCenterY) <= 18) {
    return 'rotate';
  }

  // 四角 L 形缩放把手
  const cornerPts = {
    tl: [-hw, -hh],
    tr: [hw, -hh],
    br: [hw, hh],
    bl: [-hw, hh],
  };
  for (const key of HANDLE_CORNERS) {
    const [cx, cy] = cornerPts[key];
    if (Math.hypot(lx - cx, ly - cy) <= 16) {
      return `resize-${key}`;
    }
  }
  return null;
}

/**
 * 绘制参考图同款白色 L 形圆角缩放把手 + 右下角弯曲双箭头旋转把手
 */
function drawTransformHandles(ctx, w, h, isLayer = false) {
  const hw = w / 2;
  const hh = h / 2;
  const arm = Math.max(11, Math.min(20, Math.min(w, h) * 0.16));
  const r = Math.max(5, Math.min(10, arm * 0.52));

  ctx.save();
  // 外框细白描边
  drawRoundedRectPath(ctx, -hw, -hh, w, h, isLayer ? 12 : 9);
  ctx.strokeStyle = isLayer ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.88)';
  ctx.lineWidth = isLayer ? 2.2 : 1.6;
  ctx.stroke();

  // 4 个白色 L 形粗角标（带轻微暗色外描边提升亮底可读性）
  const corners = [
    { sx: -hw, sy: -hh, dx: 1, dy: 1 },
    { sx: hw, sy: -hh, dx: -1, dy: 1 },
    { sx: hw, sy: hh, dx: -1, dy: -1 },
    { sx: -hw, sy: hh, dx: 1, dy: -1 },
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [
    { color: 'rgba(15,23,42,0.45)', width: 7.5 },
    { color: '#FFFFFF', width: 4.5 },
  ]) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    for (const c of corners) {
      ctx.beginPath();
      ctx.moveTo(c.sx, c.sy + c.dy * arm);
      ctx.lineTo(c.sx, c.sy + c.dy * r);
      ctx.quadraticCurveTo(c.sx, c.sy, c.sx + c.dx * r, c.sy);
      ctx.lineTo(c.sx + c.dx * arm, c.sy);
      ctx.stroke();
    }
  }

  // 右下角外侧弯曲双箭头旋转把手
  const rx = hw + 17;
  const ry = hh + 17;
  ctx.translate(rx, ry);
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(17,19,23,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, -0.3, Math.PI * 0.65);
  ctx.stroke();
  // 箭头尖端
  ctx.beginPath();
  ctx.moveTo(5.6, -3.9);
  ctx.lineTo(6.3, -1.3);
  ctx.lineTo(8.5, -2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4.4, 4.9);
  ctx.lineTo(-2.6, 5.7);
  ctx.lineTo(-3.9, 7.6);
  ctx.stroke();

  ctx.restore();
}

/**
 * 渲染拟真立体 3D 质感外设（键盘 / 珠光白 MagDock / 氛围灯带与机箱生态外设）
 */
function drawRealisticDeviceBody(ctx, dev, geo, frame, w, h, isSelected, isSyncOn) {
  const hw = w / 2;
  const hh = h / 2;
  const dimmed = !isSyncOn;

  ctx.save();
  ctx.globalAlpha = dimmed ? 0.42 : 1;

  // 柔和投射环境阴影（双层半透绘制，避免高频 shadowBlur 触发 Skia 软件模糊停顿）
  const shadowR = dev.category === 'dock' ? Math.min(w, h) * 0.24 : 11;
  drawRoundedRectPath(ctx, -hw + 2, -hh + 10, w + 4, h + 4, shadowR + 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fill();
  drawRoundedRectPath(ctx, -hw + 2, -hh + 6, w, h, shadowR);
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.fill();

  if (dev.category === 'dock') {
    // 珠光白圆润 MagDock 磁吸底座（对齐参考图 1）
    const dockR = Math.min(w, h) * 0.28;
    // 底部外环 12 LED 实时溢彩光晕
    if (frame && geo?.leds?.length) {
      let avgR = 0;
      let avgG = 0;
      let avgB = 0;
      const n = geo.leds.length;
      for (let i = 0; i < n; i += 1) {
        const px = (geo.leds[i].u - 0.5) * w;
        const py = (geo.leds[i].v - 0.5) * h;
        const lr = frame[i * 3] ?? 220;
        const lg = frame[i * 3 + 1] ?? 230;
        const lb = frame[i * 3 + 2] ?? 255;
        avgR += lr;
        avgG += lg;
        avgB += lb;
        const ledR = Math.max(4, Math.min(w, h) * 0.085);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.22)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.58)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR, 0, Math.PI * 2);
        ctx.fill();
      }
      avgR = Math.round(avgR / n);
      avgG = Math.round(avgG / n);
      avgB = Math.round(avgB / n);
      drawRoundedRectPath(ctx, -hw, -hh, w, h, dockR);
      ctx.strokeStyle = `rgba(${avgR},${avgG},${avgB},0.55)`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // 顶部金属触点凹槽
    drawRoundedRectPath(ctx, -w * 0.24, -hh - h * 0.02, w * 0.48, h * 0.08, 4);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();

    // 珠光白 CNC 外壳主体
    drawRoundedRectPath(ctx, -hw, -hh, w, h, dockR);
    const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    bodyGrad.addColorStop(0, '#FFFFFF');
    bodyGrad.addColorStop(0.55, '#F1F5F9');
    bodyGrad.addColorStop(1, '#DCE2EA');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 顶部充电凹面圆弧高光
    drawRoundedRectPath(ctx, -hw + 5, -hh + 6, w - 10, h - 12, Math.max(4, dockR - 5));
    const innerGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    innerGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
    innerGrad.addColorStop(1, 'rgba(203,213,225,0.35)');
    ctx.fillStyle = innerGrad;
    ctx.fill();

    // 中心无线磁吸感应徽纹（纯矢量线条）
    ctx.save();
    ctx.strokeStyle = 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(-4, 1);
    ctx.lineTo(1, 1);
    ctx.lineTo(-2, 10);
    ctx.lineTo(5, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.stroke();
    for (const rOff of [10, 15]) {
      ctx.beginPath();
      ctx.arc(0, 0, rOff, -0.75, 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rOff, Math.PI - 0.75, Math.PI + 0.75);
      ctx.stroke();
    }
    ctx.restore();
  } else if (dev.category === 'strip') {
    // 深空灰金属氛围灯带
    const barR = Math.min(10, h * 0.3);
    drawRoundedRectPath(ctx, -hw, -hh, w, h, barR);
    const barGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    barGrad.addColorStop(0, '#E2E8F0');
    barGrad.addColorStop(0.16, '#334155');
    barGrad.addColorStop(0.5, '#0F172A');
    barGrad.addColorStop(0.84, '#1E293B');
    barGrad.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 内部哑光玻璃窗
    drawRoundedRectPath(ctx, -hw + 5, -hh + 4, w - 10, h - 8, Math.max(4, barR - 3));
    ctx.fillStyle = '#090B0E';
    ctx.fill();

    // 24 颗连续光珠映射
    if (geo?.leds?.length) {
      const count = geo.leds.length;
      const innerW = w - 18;
      const segW = innerW / count;
      for (let i = 0; i < count; i += 1) {
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        const lx = -hw + 9 + i * segW;
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.fillRect(lx, -hh + 8, Math.max(2, segW - 1), h - 16);
      }
      // 柔和顶面玻璃反射高光
      drawRoundedRectPath(ctx, -hw + 6, -hh + 5, w - 12, (h - 10) * 0.42, 3);
      const gloss = ctx.createLinearGradient(0, -hh + 5, 0, 0);
      gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fill();
    }

    // 两侧微弱金属箭头指示符
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k += 1) {
      const lx = -hw + 14 + k * 7;
      ctx.beginPath();
      ctx.moveTo(lx + 4, -5);
      ctx.lineTo(lx, 0);
      ctx.lineTo(lx + 4, 5);
      ctx.stroke();

      const rx = hw - 14 - k * 7;
      ctx.beginPath();
      ctx.moveTo(rx - 4, -5);
      ctx.lineTo(rx, 0);
      ctx.lineTo(rx - 4, 5);
      ctx.stroke();
    }
    ctx.restore();
  } else if (dev.category === 'motherboard') {
    drawRoundedRectPath(ctx, -hw, -hh, w, h, 8);
    const pcbGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    pcbGrad.addColorStop(0, '#141923');
    pcbGrad.addColorStop(1, '#0B0F17');
    ctx.fillStyle = pcbGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // I/O shroud & top VRM heatsink armor
    ctx.fillStyle = '#1E293B';
    drawRoundedRectPath(ctx, -hw + w * 0.06, -hh + h * 0.06, w * 0.16, h * 0.54, 4);
    ctx.fill();
    drawRoundedRectPath(ctx, -hw + w * 0.24, -hh + h * 0.06, w * 0.34, h * 0.12, 3);
    ctx.fill();

    // CPU socket outline
    ctx.strokeStyle = 'rgba(148,163,184,0.38)';
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, -hw + w * 0.32, -hh + h * 0.25, w * 0.26, h * 0.24, 3);
    ctx.stroke();

    // 4 vertical DIMM slot rails
    ctx.fillStyle = 'rgba(148,163,184,0.28)';
    for (let d = 0; d < 4; d += 1) {
      ctx.fillRect(-hw + w * (0.68 + d * 0.055), -hh + h * 0.18, Math.max(2, w * 0.028), h * 0.34);
    }

    // 2 horizontal PCIe slot bars
    ctx.fillStyle = 'rgba(148,163,184,0.36)';
    ctx.fillRect(-hw + w * 0.16, -hh + h * 0.62, w * 0.44, Math.max(3, h * 0.032));
    ctx.fillRect(-hw + w * 0.16, -hh + h * 0.74, w * 0.38, Math.max(3, h * 0.028));

    // PCH heatsink armor block
    ctx.fillStyle = '#1F2937';
    drawRoundedRectPath(ctx, -hw + w * 0.60, -hh + h * 0.64, w * 0.28, h * 0.22, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();

    if (geo?.leds?.length) {
      geo.leds.forEach((led, i) => {
        const px = (led.u - 0.5) * w;
        const py = (led.v - 0.5) * h;
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        const ledR = Math.max(2.2, Math.min(w, h) * 0.032);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.28)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.beginPath();
        ctx.arc(px, py, ledR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (dev.category === 'cooler') {
    const r = Math.min(w, h) * 0.44;
    drawRoundedRectPath(ctx, -hw, -hh, w, h, Math.min(w, h) * 0.24);
    const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    bodyGrad.addColorStop(0, '#273142');
    bodyGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(203,213,225,0.34)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = '#090D16';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (geo?.leds?.length) {
      geo.leds.forEach((led, i) => {
        const px = (led.u - 0.5) * w;
        const py = (led.v - 0.5) * h;
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        const ledR = Math.max(2.6, r * 0.11);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.26)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR * 1.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.beginPath();
        ctx.arc(px, py, ledR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (dev.category === 'fan') {
    const r = Math.min(w, h) * 0.44;
    drawRoundedRectPath(ctx, -hw, -hh, w, h, Math.min(w, h) * 0.16);
    ctx.fillStyle = '#181C24';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0F131A';
    ctx.fill();

    if (geo?.leds?.length) {
      geo.leds.forEach((led, i) => {
        const px = (led.u - 0.5) * w;
        const py = (led.v - 0.5) * h;
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        const ledR = Math.max(3, r * 0.12);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.26)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.beginPath();
        ctx.arc(px, py, ledR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#CBD5E1';
    ctx.fill();
  } else if (dev.category === 'ram') {
    drawRoundedRectPath(ctx, -hw, -hh, w, h, 6);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (geo?.leds?.length) {
      const n = geo.leds.length;
      const segH = (h - 10) / n;
      for (let i = 0; i < n; i += 1) {
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.fillRect(-hw + 4, -hh + 5 + i * segH, Math.max(4, w - 8), Math.max(2, segH - 1));
      }
    }
  } else if (dev.category === 'gpu') {
    drawRoundedRectPath(ctx, -hw, -hh, w, h, 9);
    const gpuGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    gpuGrad.addColorStop(0, '#334155');
    gpuGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = gpuGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (geo?.leds?.length) {
      const n = geo.leds.length;
      const segW = (w - 20) / n;
      for (let i = 0; i < n; i += 1) {
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.fillRect(-hw + 10 + i * segW, -hh + 6, Math.max(2, segW - 1), 6);
      }
    }
    for (const fx of [-w * 0.24, w * 0.24]) {
      ctx.beginPath();
      ctx.arc(fx, h * 0.14, Math.min(w, h) * 0.28, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(203,213,225,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (dev.category === 'speaker' || dev.category === 'headset' || dev.category === 'mouse') {
    drawRoundedRectPath(ctx, -hw, -hh, w, h, dev.category === 'mouse' ? Math.min(w, h) * 0.44 : 12);
    const bodyGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    bodyGrad.addColorStop(0, '#334155');
    bodyGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (geo?.leds?.length) {
      geo.leds.forEach((led, i) => {
        const px = (led.u - 0.5) * w;
        const py = (led.v - 0.5) * h;
        const lr = frame ? frame[i * 3] ?? 56 : 56;
        const lg = frame ? frame[i * 3 + 1] ?? 189 : 189;
        const lb = frame ? frame[i * 3 + 2] ?? 248 : 248;
        const ledR = Math.max(2.6, Math.min(w, h) * 0.06);
        ctx.fillStyle = `rgba(${lr},${lg},${lb},0.26)`;
        ctx.beginPath();
        ctx.arc(px, py, ledR * 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
        ctx.beginPath();
        ctx.arc(px, py, ledR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else {
    // 拟真 CNC 阳极银白金属外壳键盘（对齐参考图 1-4）
    const caseR = 9;
    drawRoundedRectPath(ctx, -hw, -hh, w, h, caseR);
    const caseGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    caseGrad.addColorStop(0, '#F1F5F9');
    caseGrad.addColorStop(0.28, '#DCE2E8');
    caseGrad.addColorStop(0.68, '#CBD5E1');
    caseGrad.addColorStop(1, '#AEB9C6');
    ctx.fillStyle = caseGrad;
    ctx.fill();

    // 金属 CNC 倒角亮边
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 顶部倒角高光棱线
    ctx.beginPath();
    ctx.moveTo(-hw + caseR, -hh + 1.5);
    ctx.lineTo(hw - caseR, -hh + 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 底部深色阳极底边厚度感
    drawRoundedRectPath(ctx, -hw + 1, hh - 6, w - 2, 6, 4);
    ctx.fillStyle = 'rgba(71,85,105,0.45)';
    ctx.fill();

    // 内沉式定位板凹槽（按真实左/右/顶/底灯带位置动态留边）
    const hasLeftStrip = Boolean(geo?.sideStrips?.some((s) => s.side === 'left'));
    const hasRightStrip = Boolean(geo?.sideStrips?.some((s) => s.side === 'right'));
    const hasTopStrip = Boolean(geo?.sideStrips?.some((s) => s.side === 'top'));
    const hasBottomStrip = Boolean(geo?.sideStrips?.some((s) => s.side === 'bottom'));
    const insetL = w * (hasLeftStrip ? 0.056 : 0.025);
    const insetR = w * (hasRightStrip ? 0.056 : 0.025);
    const insetT = h * (hasTopStrip ? 0.105 : 0.068);
    const insetB = h * (hasBottomStrip ? 0.115 : 0.064);
    drawRoundedRectPath(ctx, -hw + insetL, -hh + insetT, w - insetL - insetR, h - insetT - insetB, 4);
    ctx.fillStyle = '#0F131A';
    ctx.fill();

    // 真实交错键帽矩阵 + 立体微斜面 + 实时 RGB 光色（支持空格多灯珠独立横向渐变）
    if (geo?.type === 'keyboard' && geo.keys.length > 0) {
      const gap = Math.max(1.2, Math.min(2.6, w * 0.0055));
      const keyCount = geo.keys.length;
      const spaceSubLeds =
        Array.isArray(geo.spaceSubLeds) && geo.spaceSubLeds.length >= 2 ? geo.spaceSubLeds : null;
      const subFrame =
        spaceSubLeds &&
        frame?.subLedFrame instanceof Uint8Array &&
        frame.subLedFrame.length >= spaceSubLeds.length * 3
          ? frame.subLedFrame
          : null;
      const spaceKeyIdx = spaceSubLeds ? spaceSubLeds[0].keyFlatIndex : -1;

      for (let i = 0; i < keyCount; i += 1) {
        const k = geo.keys[i];
        const kx = -hw + k.x * w + gap * 0.5;
        const ky = -hh + k.y * h + gap * 0.5;
        const kw = Math.max(3, k.w * w - gap);
        const kh = Math.max(3, k.h * h - gap);
        const kr = frame ? frame[i * 3] ?? 226 : 226;
        const kg = frame ? frame[i * 3 + 1] ?? 232 : 232;
        const kb = frame ? frame[i * 3 + 2] ?? 240 : 240;
        let lum = kr * 0.299 + kg * 0.587 + kb * 0.114;

        if (subFrame && i === spaceKeyIdx) {
          const nSub = spaceSubLeds.length;
          const colors = [];
          let lumSum = 0;
          for (let j = 0; j < nSub; j += 1) {
            const sr = subFrame[j * 3] ?? kr;
            const sg = subFrame[j * 3 + 1] ?? kg;
            const sb = subFrame[j * 3 + 2] ?? kb;
            colors.push([sr, sg, sb]);
            lumSum += sr * 0.299 + sg * 0.587 + sb * 0.114;
          }
          lum = lumSum / Math.max(1, nSub);

          const haloGrad = ctx.createLinearGradient(kx, ky, kx + kw, ky);
          const bodyGrad = ctx.createLinearGradient(kx, ky, kx + kw, ky);
          haloGrad.addColorStop(0, `rgba(${colors[0][0]},${colors[0][1]},${colors[0][2]},0.52)`);
          bodyGrad.addColorStop(0, `rgb(${colors[0][0]},${colors[0][1]},${colors[0][2]})`);
          for (let j = 0; j < nSub; j += 1) {
            const stop = (j + 0.5) / nSub;
            const [sr, sg, sb] = colors[j];
            haloGrad.addColorStop(stop, `rgba(${sr},${sg},${sb},0.52)`);
            bodyGrad.addColorStop(stop, `rgb(${sr},${sg},${sb})`);
          }
          const lastC = colors[nSub - 1];
          haloGrad.addColorStop(1, `rgba(${lastC[0]},${lastC[1]},${lastC[2]},0.52)`);
          bodyGrad.addColorStop(1, `rgb(${lastC[0]},${lastC[1]},${lastC[2]})`);

          drawRoundedRectPath(ctx, kx - 0.5, ky - 0.5, kw + 1, kh + 1, 2.8);
          ctx.fillStyle = haloGrad;
          ctx.fill();

          drawRoundedRectPath(ctx, kx, ky, kw, kh, 2.4);
          ctx.fillStyle = bodyGrad;
          ctx.fill();

          const shadeGrad = ctx.createLinearGradient(kx, ky, kx, ky + kh);
          shadeGrad.addColorStop(0, 'rgba(255,255,255,0.14)');
          shadeGrad.addColorStop(1, 'rgba(0,0,0,0.2)');
          ctx.fillStyle = shadeGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 0.6;
          ctx.stroke();

          // 底部独立灯位微刻度，清晰体现空格 N 颗独立灯珠分区
          const segW = kw / nSub;
          const tickH = Math.max(1.2, Math.min(2.0, kh * 0.1));
          const tickY = ky + kh - tickH - 1.2;
          for (let j = 0; j < nSub; j += 1) {
            const [sr, sg, sb] = colors[j];
            const tw = Math.max(2, segW * 0.62);
            const tx = kx + j * segW + (segW - tw) * 0.5;
            ctx.fillStyle = `rgb(${Math.min(255, sr + 32)},${Math.min(255, sg + 32)},${Math.min(255, sb + 32)})`;
            drawRoundedRectPath(ctx, tx, tickY, tw, tickH, 0.8);
            ctx.fill();
          }
        } else {
          // 键缝微微发光底晕
          drawRoundedRectPath(ctx, kx - 0.5, ky - 0.5, kw + 1, kh + 1, 2.8);
          ctx.fillStyle = `rgba(${kr},${kg},${kb},0.48)`;
          ctx.fill();

          // 键帽本体（带轻微顶部高光渐变体现真实PBT键帽厚度）
          drawRoundedRectPath(ctx, kx, ky, kw, kh, 2.4);
          const keyGrad = ctx.createLinearGradient(kx, ky, kx, ky + kh);
          keyGrad.addColorStop(
            0,
            `rgb(${Math.min(255, kr + 18)},${Math.min(255, kg + 18)},${Math.min(255, kb + 18)})`
          );
          keyGrad.addColorStop(
            1,
            `rgb(${Math.max(0, kr - 22)},${Math.max(0, kg - 22)},${Math.max(0, kb - 22)})`
          );
          ctx.fillStyle = keyGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        // 可读键帽丝印字符
        if (kw >= 14 && kh >= 12 && k.label) {
          ctx.fillStyle = lum > 155 ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.86)';
          ctx.font = `600 ${Math.max(6, Math.min(8.5, Math.min(kw * 0.29, kh * 0.38)))}px "MiSans","Segoe UI",sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const shortLbl = k.label.length > 5 ? k.label.slice(0, 4) : k.label;
          ctx.fillText(shortLbl, kx + kw / 2, ky + kh / 2 + 0.3, kw - 3);
        }
      }

      // 左右独立侧翼光剑灯带（GT 75 左右各 10 颗共 20 颗真实 LED）
      if (dev.includeSideLights !== false && geo.sideStrips.length > 0) {
        for (let s = 0; s < geo.sideStrips.length; s += 1) {
          const seg = geo.sideStrips[s];
          const fIdx = (keyCount + s) * 3;
          const sr = frame && fIdx + 2 < frame.length ? frame[fIdx] : 180;
          const sg = frame && fIdx + 2 < frame.length ? frame[fIdx + 1] : 220;
          const sb = frame && fIdx + 2 < frame.length ? frame[fIdx + 2] : 255;
          const sx = -hw + seg.x * w;
          const sy = -hh + seg.y * h;
          const sw = Math.max(2.6, seg.w * w);
          const sh = Math.max(2.5, seg.h * h);
          // 轻量化双层半透光晕替代循环内 shadowBlur，大幅降低 Skia 合成开销
          ctx.fillStyle = `rgba(${sr},${sg},${sb},0.34)`;
          drawRoundedRectPath(ctx, sx - 2, sy - 2, sw + 4, sh + 4, 3);
          ctx.fill();
          ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
          drawRoundedRectPath(ctx, sx, sy, sw, sh, 1.8);
          ctx.fill();
        }
      }
    }
  }

  // 若未同步则显示浅色静音斜角提示
  if (dimmed) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    drawRoundedRectPath(ctx, -hw, -hh, w, h, 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  if (isSelected) {
    drawTransformHandles(ctx, w, h, false);
  }
}

/**
 * 在设备正上方水平绘制已绑定的游戏联动彩色标识（如橙色 CS2 小胶囊，不随设备旋转倒置）
 */
function drawFloatingDeviceGameBadges(ctx, dev, metrics) {
  const badges = Array.isArray(dev?.gameBadges) ? dev.gameBadges : [];
  if (badges.length === 0) return;

  const halfDiagY =
    Math.abs(Math.sin(metrics.rotRad)) * (metrics.w / 2) +
    Math.abs(Math.cos(metrics.rotRad)) * (metrics.h / 2);
  const by = metrics.cy - halfDiagY - 16;

  ctx.save();
  ctx.font = '600 10px "MiSans","Segoe UI",sans-serif';
  const shown = badges.slice(0, 2);
  const extraCount = badges.length - shown.length;
  const items = shown.map((b) => ({
    label: b.label || b.id || '游戏',
    color: b.color || '#F97316',
  }));
  if (extraCount > 0) {
    items.push({ label: `+${extraCount}`, color: '#94A3B8' });
  }

  const gap = 5;
  const padX = 7;
  const dotW = 9;
  const pillH = 19;
  const widths = items.map((it) => ctx.measureText(it.label).width + padX * 2 + dotW);
  const totalW = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, items.length - 1);
  let cursorX = metrics.cx - totalW / 2;

  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const pw = widths[i];
    drawRoundedRectPath(ctx, cursorX, by - pillH / 2, pw, pillH, pillH / 2);
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fill();
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 专属游戏色圆点
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(cursorX + padX + 2.5, by, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, cursorX + padX + dotW, by + 0.5);
    cursorX += pw + gap;
  }

  ctx.restore();
}

/**
 * 在设备下方绘制水平正向悬浮名称胶囊（不随设备倒置）
 */
function drawFloatingDeviceBadge(ctx, dev, metrics, isSelected) {
  const halfDiagY =
    Math.abs(Math.sin(metrics.rotRad)) * (metrics.w / 2) +
    Math.abs(Math.cos(metrics.rotRad)) * (metrics.h / 2);
  const bx = metrics.cx;
  const by = metrics.cy + halfDiagY + 18;
  const label = dev.name || dev.brand || '设备';

  ctx.save();
  ctx.font = '600 11.5px "MiSans","Segoe UI",sans-serif';
  const textW = ctx.measureText(label).width;
  const padX = 10;
  const iconW = 14;
  const pillW = textW + padX * 2 + iconW;
  const pillH = 24;

  ctx.shadowColor = 'rgba(0,0,0,0.34)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  drawRoundedRectPath(ctx, bx - pillW / 2, by - pillH / 2, pillW, pillH, 7);
  ctx.fillStyle = isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = isSelected ? 'rgba(15,23,42,0.25)' : 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 左侧迷你硬件几何图标
  const ix = bx - pillW / 2 + padX + 4;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.25;
  if (dev.category === 'dock') {
    drawRoundedRectPath(ctx, ix - 3.5, by - 5, 7, 10, 2);
    ctx.stroke();
  } else if (dev.category === 'strip') {
    drawRoundedRectPath(ctx, ix - 5, by - 2.5, 10, 5, 1.5);
    ctx.stroke();
  } else {
    drawRoundedRectPath(ctx, ix - 5, by - 3.5, 10, 7, 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ix - 3, by);
    ctx.lineTo(ix + 3, by);
    ctx.stroke();
  }

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx - pillW / 2 + padX + iconW, by + 0.5);
  ctx.restore();
}

/**
 * 底部同步设备卡片缩略图组件（微型矢量还原，风格一致）
 */
function DeviceThumbnail({ device }) {
  if (device.category === 'dock') {
    return (
      <div className="w-8 h-10 rounded-[9px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#DCE2EA] border border-slate-300/70 shadow-sm flex flex-col items-center justify-center relative">
        <div className="w-3.5 h-1 rounded-t bg-slate-300 -mt-1 mb-1.5" />
        <div className="w-3.5 h-3.5 rounded-full border border-slate-300/80 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
        </div>
      </div>
    );
  }
  if (device.category === 'strip') {
    return (
      <div className="w-16 h-4 rounded-[4px] bg-[#0F172A] border border-slate-400/80 shadow-sm flex items-center justify-between px-1.5">
        <span className="text-[7px] font-mono text-cyan-400">&lt;&lt;</span>
        <span className="flex-1 h-1.5 mx-1 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-rose-500 opacity-85" />
        <span className="text-[7px] font-mono text-rose-400">&gt;&gt;</span>
      </div>
    );
  }
  if (device.category === 'motherboard') {
    return (
      <div className="w-9 h-10 rounded-[5px] bg-[#141923] border border-slate-500/60 shadow-sm relative p-1 flex flex-col justify-between">
        <div className="flex items-start justify-between">
          <span className="w-1.5 h-5 rounded-[1px] bg-gradient-to-b from-cyan-400 to-blue-500" />
          <span className="w-3.5 h-3.5 rounded-[2px] border border-slate-400/50" />
          <span className="w-2 h-4 flex gap-[1px]">
            <span className="flex-1 bg-slate-500/60 rounded-[1px]" />
            <span className="flex-1 bg-slate-500/60 rounded-[1px]" />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="w-4 h-1 rounded-full bg-slate-400/60" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-purple-400 to-cyan-400 opacity-85" />
        </div>
      </div>
    );
  }
  if (device.category === 'cooler') {
    return (
      <div className="w-10 h-10 rounded-[10px] bg-[#141B29] border border-slate-500/60 shadow-sm flex items-center justify-center">
        <div className="w-7 h-7 rounded-full border-2 border-cyan-400/80 bg-[#090D16] flex items-center justify-center">
          <div className="w-3.5 h-3.5 rounded-full border border-purple-400/80" />
        </div>
      </div>
    );
  }
  if (device.category === 'fan') {
    return (
      <div className="w-10 h-10 rounded-[8px] bg-[#181C24] border border-slate-500/60 shadow-sm flex items-center justify-center">
        <div className="w-7 h-7 rounded-full border-2 border-cyan-400/80 flex items-center justify-center">
          <Fan className="w-3.5 h-3.5 text-slate-300" />
        </div>
      </div>
    );
  }
  if (device.category === 'ram') {
    return (
      <div className="w-3.5 h-10 rounded-[3px] bg-gradient-to-b from-cyan-400 via-blue-500 to-purple-500 border border-slate-400/70 shadow-sm" />
    );
  }
  if (device.category === 'gpu') {
    return (
      <div className="w-16 h-6 rounded-[4px] bg-[#1E293B] border border-slate-400/70 shadow-sm flex flex-col justify-between p-1">
        <div className="h-1 rounded-full bg-gradient-to-r from-cyan-400 via-purple-500 to-rose-500" />
        <div className="flex justify-around">
          <span className="w-2.5 h-2.5 rounded-full border border-slate-400/70" />
          <span className="w-2.5 h-2.5 rounded-full border border-slate-400/70" />
        </div>
      </div>
    );
  }
  if (device.category === 'speaker') {
    return (
      <div className="w-8 h-11 rounded-[6px] bg-[#1E293B] border border-slate-400/70 shadow-sm flex items-center justify-center">
        <div className="w-5 h-5 rounded-full border-2 border-cyan-400/80" />
      </div>
    );
  }
  if (device.category === 'headset') {
    return (
      <div className="w-10 h-10 rounded-[8px] bg-[#1E293B] border border-slate-400/70 shadow-sm flex items-center justify-center">
        <Headphones className="w-5 h-5 text-cyan-300" />
      </div>
    );
  }
  if (device.category === 'mouse') {
    return (
      <div className="w-7 h-11 rounded-full bg-[#1E293B] border border-slate-400/70 shadow-sm flex flex-col items-center pt-1.5 pb-1 justify-between">
        <div className="w-1 h-2.5 rounded-full bg-cyan-400" />
        <div className="w-4 h-1 rounded-full bg-purple-400/80" />
      </div>
    );
  }
  return (
    <div className="w-[74px] h-[34px] rounded-[5px] bg-gradient-to-b from-[#E2E8F0] to-[#B6C2CF] border border-slate-400/60 shadow-sm p-[3px] grid grid-rows-4 gap-[1.5px]">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex gap-[1.5px]">
          {Array.from({ length: row === 3 ? 6 : 11 }).map((_, col) => (
            <div
              key={col}
              className="flex-1 rounded-[1px] bg-white/90"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function RgbSyncWorkspace({
  open = true,
  onClose,
  presentation = 'page',
  isTrayBatteryPluginEnabled = false,
  onEnableTrayBatteryPlugin = null,
  isOpenRgbPluginEnabled = false,
  onEnableOpenRgbPlugin = null,
  isGifLightingPluginEnabled = false,
  onOpenDeviceGifEditor = null,
  isGameLinkagePluginEnabled = false,
  onEnableGameLinkagePlugin = null,
  isRazerChromaPluginEnabled = false,
  onEnableRazerChromaPlugin = null,
  isRgbNetworkPluginEnabled = false,
  onEnableRgbNetworkPlugin = null,
  onOpenMcpSettings = null,
}) {
  const { addToast } = useToast();
  const [snap, setSnap] = useState(() => rgbSyncEngine.getSnapshot());
  const [rightTab, setRightTab] = useState('resident'); // 'resident' | 'scene' | 'gif' | 'ai' | 'bridge'
  const rightTabRef = useRef(rightTab);
  rightTabRef.current = rightTab;
  const [selection, setSelection] = useState(null); // { kind: 'device' | 'layer', id: string } | null
  const [viewport, setViewport] = useState(() =>
    normalizeCanvasViewport(rgbSyncEngine.getSnapshot().config?.viewport || DEFAULT_CANVAS_VIEWPORT)
  );
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [trayOpen, setTrayOpen] = useState(true);
  const [editingSceneId, setEditingSceneId] = useState(null);
  const [editingSceneName, setEditingSceneName] = useState('');
  const [editingLayerId, setEditingLayerId] = useState(null);
  const [editingLayerName, setEditingLayerName] = useState('');
  const [effectCategory, setEffectCategory] = useState('all');
  const [captureBusy, setCaptureBusy] = useState(false);
  const [audioDeviceModalOpen, setAudioDeviceModalOpen] = useState(false);
  const [audioDevices, setAudioDevices] = useState({
    inputs: [],
    outputs: [],
    apps: [],
    nativeAvailable: false,
    processLoopbackSupported: false,
  });
  const [openRgbState, setOpenRgbState] = useState(() => getOpenRgbBridgeState());
  const [openRgbBusy, setOpenRgbBusy] = useState(false);
  const [openRgbPort, setOpenRgbPort] = useState(() => String(getOpenRgbBridgeState().port || 6742));
  const openRgbHint = useMemo(() => resolveOpenRgbBridgeHint(openRgbState), [openRgbState]);
  const [chromaState, setChromaState] = useState(() => getRazerChromaState());
  const [chromaBusy, setChromaBusy] = useState(false);
  const [netRgbState, setNetRgbState] = useState(() => getRgbNetworkState());
  const [netRgbProtocol, setNetRgbProtocol] = useState('ddp');
  const [netRgbHost, setNetRgbHost] = useState('');
  const [netRgbPort, setNetRgbPort] = useState('4048');
  const [netRgbLeds, setNetRgbLeds] = useState('30');
  const [netRgbName, setNetRgbName] = useState('');
  const [aiPromptMode, setAiPromptMode] = useState('layer');
  const [aiStyleHint, setAiStyleHint] = useState('');
  const [aiJsonInput, setAiJsonInput] = useState('');
  const [aiApplyMode, setAiApplyMode] = useState('add');
  const [aiErrors, setAiErrors] = useState([]);
  const [aiWarnings, setAiWarnings] = useState([]);
  const [mcpStatus, setMcpStatus] = useState({
    available: false,
    enabled: false,
    running: false,
    host: '127.0.0.1',
    port: 17420,
    endpointUrl: 'http://127.0.0.1:17420/mcp',
    httpConfigJson: '',
    stdioConfigJson: '',
    toolCount: 8,
    recentCalls: [],
    lastError: null,
  });
  const [mcpBusy, setMcpBusy] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryCategory, setGalleryCategory] = useState('all');
  const [galleryQuery, setGalleryQuery] = useState('');
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [calibrationScope, setCalibrationScope] = useState('__global__');
  const [displays, setDisplays] = useState([]);
  const [selectedDisplayId, setSelectedDisplayId] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareCodeDraft, setShareCodeDraft] = useState('');
  const [shareImportError, setShareImportError] = useState('');
  const [carouselLiveMap, setCarouselLiveMap] = useState({});
  const [canvasCarouselPopoverOpen, setCanvasCarouselPopoverOpen] = useState(false);
  const [canvasCarouselStatus, setCanvasCarouselStatus] = useState({
    enabled: false,
    paused: false,
    eligibleCount: 0,
    remainingSec: 12,
    activeSceneId: null,
  });
  const [editingCarouselItemId, setEditingCarouselItemId] = useState(null);
  const canvasCarouselPopoverRef = useRef(null);
  const [gameLinkPanelRetryKey, setGameLinkPanelRetryKey] = useState(0);
  const LazyGameLinkagePanel = useMemo(
    () => React.lazy(() => retryImport(() => import('./GameLinkagePanel.jsx'))),
    [gameLinkPanelRetryKey]
  );
  const [gameLinkStatus, setGameLinkStatus] = useState({
    cs2: { enabled: false, running: false, installed: false, cfgDir: null, port: 17421, active: false },
    dota2: { enabled: false, running: false, installed: false, cfgDir: null, port: 17422, active: false },
    lol: { enabled: false, connected: false, pollMs: 1000 },
    warthunder: { enabled: false, connected: false, port: 8111 },
    forza: { enabled: false, running: false, port: 17423, active: false },
    ets2: { enabled: false, connected: false, port: 25555 },
  });

  const copyPlainText = useCallback(
    async (text, successMsg) => {
      try {
        await navigator.clipboard.writeText(text);
        addToast({ message: successMsg, type: 'success' });
      } catch {
        addToast({ message: '剪贴板写入失败，请手动选中复制', type: 'warning' });
      }
    },
    [addToast]
  );

  const handleApplyAiRecipeText = useCallback(
    (rawOrObj, modeOverride = null) => {
      const compiled = validateAndCompileRgbSyncRecipe(rawOrObj);
      if (!compiled.ok) {
        setAiErrors(compiled.errors);
        setAiWarnings([]);
        addToast({ message: 'AI 配方校验未通过，请查看错误提示或一键复制发给 AI 修复', type: 'warning' });
        return false;
      }
      try {
        const applied = applyCompiledRgbSyncRecipe(compiled.recipe, modeOverride || aiApplyMode);
        setAiErrors([]);
        setAiWarnings(compiled.warnings || []);
        const nextSnap = rgbSyncEngine.getSnapshot();
        if (nextSnap.config.activeLayerId) {
          setSelection({ kind: 'layer', id: nextSnap.config.activeLayerId });
        }
        addToast({
          message:
            applied.mode === 'update-active'
              ? `已用「${compiled.recipe.name}」更新当前图层`
              : applied.mode === 'add'
                ? `已新增单层动效「${compiled.recipe.name}」（共 ${applied.layerCount} 层）`
                : `已应用配方「${compiled.recipe.name}」（${applied.layerCount} 层）`,
          type: 'success',
        });
        return true;
      } catch (err) {
        setAiErrors([err?.message || '应用配方失败']);
        return false;
      }
    },
    [aiApplyMode, addToast]
  );

  const handleToggleMcpServer = useCallback(
    async (nextEnabled) => {
      if (mcpBusy) return;
      setMcpBusy(true);
      try {
        const next = await configureAiMcp({ enabled: Boolean(nextEnabled) });
        setMcpStatus(next);
        addToast({
          message: next.running
            ? `已开启本地 MCP 服务 (${next.host}:${next.port})`
            : '已关闭本地 MCP 服务',
          type: next.running ? 'success' : 'info',
        });
      } catch (err) {
        addToast({ message: err?.message || '切换本地 MCP 服务失败', type: 'warning' });
      } finally {
        setMcpBusy(false);
      }
    },
    [mcpBusy, addToast]
  );

  const handleRotateMcpToken = useCallback(async () => {
    if (mcpBusy) return;
    setMcpBusy(true);
    try {
      const next = await configureAiMcp({ rotateToken: true });
      setMcpStatus(next);
      addToast({ message: '已重置 MCP 访问密钥，请重新复制配置到外部 Agent', type: 'success' });
    } catch (err) {
      addToast({ message: err?.message || '重置密钥失败', type: 'warning' });
    } finally {
      setMcpBusy(false);
    }
  }, [mcpBusy, addToast]);

  const handleOpenRgbAction = useCallback(
    async (action = 'toggle') => {
      if (action === 'open-official') {
        await openOpenRgbOfficialPage();
        return;
      }
      if (action === 'open-folder') {
        const res = await openOpenRgbInstallFolder();
        if (!res?.ok) {
          addToast({ message: res?.error || '无法打开安装目录', type: 'warning' });
        }
        return;
      }
      if (action === 'pick') {
        setOpenRgbBusy(true);
        try {
          const res = await pickLocalOpenRgbExe();
          if (!res?.canceled && res?.env?.installed) {
            addToast({ message: '已关联本地 OpenRGB 程序，可点击「启动服务并连接」', type: 'success' });
          }
        } catch (err) {
          addToast({ message: err?.message || '选择 OpenRGB.exe 失败', type: 'warning' });
        } finally {
          setOpenRgbBusy(false);
        }
        return;
      }
      if (action === 'download') {
        setOpenRgbBusy(true);
        setRightTab('bridge');
        try {
          const res = await downloadOpenRgbRuntime();
          addToast({
            message: `已从官方拉取 OpenRGB v${res?.version || '1.1'} 至软件同目录，点击「启动服务并连接」即可接入硬件`,
            type: 'success',
          });
        } catch (err) {
          addToast({
            message: err?.message || '自动下载 OpenRGB 失败，可点击「打开官网下载」手动获取',
            type: 'warning',
          });
        } finally {
          setOpenRgbBusy(false);
        }
        return;
      }
      if (action === 'remove' || action === 'unlink') {
        setOpenRgbBusy(true);
        try {
          await removeOpenRgbRuntime({ clearCustomOnly: action === 'unlink' });
          addToast({
            message:
              action === 'unlink'
                ? '已取消本机 OpenRGB 关联（未删除你的原始程序）'
                : '已删除软件同目录下的 OpenRGB 运行包',
            type: 'info',
          });
        } catch (err) {
          addToast({ message: err?.message || '操作失败，请关闭 OpenRGB 后重试', type: 'warning' });
        } finally {
          setOpenRgbBusy(false);
        }
        return;
      }
      if (action === 'launch' || action === 'launch-admin') {
        const endpoint = validateOpenRgbEndpoint('127.0.0.1', Number(openRgbPort) || 6742);
        if (!endpoint.ok) {
          addToast({ message: endpoint.error, type: 'warning' });
          setRightTab('bridge');
          return;
        }
        setOpenRgbBusy(true);
        setRightTab('bridge');
        try {
          addToast({
            message:
              action === 'launch-admin'
                ? '正在以管理员身份启动 OpenRGB 并等待服务就绪...'
                : '正在后台启动 OpenRGB SDK 服务并自动连接...',
            type: 'info',
          });
          const next = await launchAndConnectOpenRgb({
            host: endpoint.host,
            port: endpoint.port,
            asAdmin: action === 'launch-admin',
          });
          addToast({
            message: `OpenRGB 已启动并连接，发现 ${next.controllers.length} 台设备`,
            type: next.controllers.length > 0 ? 'success' : 'info',
          });
        } catch (err) {
          addToast({
            message: err?.message || '启动 OpenRGB 服务失败',
            type: 'warning',
          });
        } finally {
          setOpenRgbBusy(false);
        }
        return;
      }

      const shouldDisconnect = action === 'disconnect' || (action === 'toggle' && openRgbState.connected);
      if (shouldDisconnect) {
        setOpenRgbBusy(true);
        try {
          await disconnectOpenRgb();
          addToast({ message: '已断开 OpenRGB 本机桥接', type: 'info' });
        } finally {
          setOpenRgbBusy(false);
        }
        return;
      }
      const endpoint = validateOpenRgbEndpoint('127.0.0.1', Number(openRgbPort) || 6742);
      if (!endpoint.ok) {
        addToast({ message: endpoint.error, type: 'warning' });
        setRightTab('bridge');
        return;
      }
      setOpenRgbBusy(true);
      try {
        const next = await connectOpenRgb({ host: endpoint.host, port: endpoint.port });
        addToast({
          message: `已连接 OpenRGB，发现 ${next.controllers.length} 台 PC/桌面设备`,
          type: next.controllers.length > 0 ? 'success' : 'info',
        });
        if (next.controllers.length === 0) {
          setRightTab('bridge');
        }
      } catch (err) {
        const msg = err?.message || '';
        const isRefused = /ECONNREFUSED|超时|timeout|refused/i.test(msg);
        if (isRefused && openRgbState.env?.installed) {
          try {
            addToast({ message: '正在后台启动 OpenRGB SDK 服务并自动连接...', type: 'info' });
            const next = await launchAndConnectOpenRgb({ host: endpoint.host, port: endpoint.port });
            addToast({
              message: `OpenRGB 已启动并连接，发现 ${next.controllers.length} 台设备`,
              type: next.controllers.length > 0 ? 'success' : 'info',
            });
            if (next.controllers.length === 0) setRightTab('bridge');
          } catch (launchErr) {
            addToast({ message: launchErr?.message || '自动启动 OpenRGB 失败', type: 'warning' });
            setRightTab('bridge');
          }
        } else if (isRefused && openRgbState.env?.checked && !openRgbState.env.installed) {
          addToast({
            message: '本机未检测到 OpenRGB，请在右侧面板一键下载安装或指定已有程序',
            type: 'warning',
          });
          setRightTab('bridge');
        } else {
          addToast({
            message: msg || `未检测到 OpenRGB SDK Server (${endpoint.host}:${endpoint.port})`,
            type: 'warning',
          });
          setRightTab('bridge');
        }
      } finally {
        setOpenRgbBusy(false);
      }
    },
    [openRgbState.connected, openRgbState.env, openRgbPort, addToast]
  );
  const [draggingDeviceId, setDraggingDeviceId] = useState(null);
  const [dragOverDeviceId, setDragOverDeviceId] = useState(null);
  const [draggingLayerToken, setDraggingLayerToken] = useState(null);
  const [dragOverLayerToken, setDragOverLayerToken] = useState(null);
  const [backdropSelected, setBackdropSelected] = useState(false);
  const [gpuBackendInfo, setGpuBackendInfo] = useState({
    active: false,
    backend: 'cpu',
    renderer: '',
  });

  const refreshDisplays = useCallback(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (typeof api?.screenSyncListDisplays !== 'function') return;
    api.screenSyncListDisplays().then((res) => {
      if (res?.ok && Array.isArray(res.displays)) {
        setDisplays(res.displays);
        setSelectedDisplayId((prev) => prev || res.selectedId || res.displays[0]?.id || null);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    refreshOpenRgbEnv();
    if (isOpenRgbPluginEnabled) {
      tryAutoReconnectOpenRgb();
    }
    const unsubOpenRgb = subscribeOpenRgbBridge(setOpenRgbState);
    const unsubChroma = subscribeRazerChroma(setChromaState);
    const unsubNetRgb = subscribeRgbNetwork(setNetRgbState);
    getAiMcpStatus().then(setMcpStatus).catch(() => {});
    const unsubMcp = subscribeAiMcpStatus(setMcpStatus);

    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    refreshDisplays();

    return () => {
      unsubOpenRgb();
      unsubChroma();
      unsubNetRgb();
      unsubMcp();
    };
  }, []);

  // 仅当「游戏安全联动扩展」子插件已安装并启用时拉取/订阅游戏遥测状态（未启用零 IPC 轮询）
  useEffect(() => {
    if (!isGameLinkagePluginEnabled) return undefined;
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    let unsubGameStatus = null;
    if (typeof api?.gameLinkStatus === 'function') {
      api.gameLinkStatus().then((st) => {
        if (st) setGameLinkStatus(st);
      }).catch(() => {});
    }
    if (typeof api?.onGameLinkStatusChange === 'function') {
      unsubGameStatus = api.onGameLinkStatusChange((st) => {
        if (st) setGameLinkStatus(st);
      });
    }
    return () => {
      unsubGameStatus?.();
    };
  }, [isGameLinkagePluginEnabled]);

  const audioMeterBarsRef = useRef([]);

  const canvasRef = useRef(null);
  const stageBoxRef = useRef(null);
  const stageSizeRef = useRef({ width: 800, height: 500 });
  const gpuRendererRef = useRef(null);
  const effectBufferCanvasRef = useRef(null);
  const effectImageDataRef = useRef(null);
  const overlayBufferCanvasRef = useRef(null);
  const overlayImageDataRef = useRef(null);
  const cpuLayerCacheRef = useRef(new Map());
  const mediaThumbImgCacheRef = useRef(new Map());
  const bgImageRef = useRef(null);
  const bgFileInputRef = useRef(null);
  const mediaFileInputRef = useRef(null);
  const mediaTargetLayerIdRef = useRef(null);
  const newLayerCursorRef = useRef(0);
  const sampleKeyIdxRef = useRef(0);
  const dragRef = useRef(null);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const spacePressedRef = useRef(false);
  const viewportSaveTimerRef = useRef(null);
  const lastSceneIdRef = useRef(snap.config?.activeSceneId);

  const scheduleViewportPersist = useCallback((nextVp, immediate = false) => {
    if (viewportSaveTimerRef.current) {
      clearTimeout(viewportSaveTimerRef.current);
      viewportSaveTimerRef.current = null;
    }
    if (immediate) {
      rgbSyncEngine.updateViewport(nextVp);
      return;
    }
    viewportSaveTimerRef.current = setTimeout(() => {
      viewportSaveTimerRef.current = null;
      rgbSyncEngine.updateViewport(viewportRef.current);
    }, 180);
  }, []);

  const commitViewport = useCallback(
    (nextVp, immediate = false) => {
      const normalized = normalizeCanvasViewport(nextVp);
      viewportRef.current = normalized;
      setViewport(normalized);
      scheduleViewportPersist(normalized, immediate);
    },
    [scheduleViewportPersist]
  );

  useEffect(() => () => {
    if (viewportSaveTimerRef.current) {
      clearTimeout(viewportSaveTimerRef.current);
      viewportSaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    setSnap(rgbSyncEngine.getSnapshot());
    return rgbSyncEngine.subscribe((next) => setSnap(next));
  }, []);

  const config = snap.config;
  const scenes = Array.isArray(config.scenes) ? config.scenes : [];
  const effectLayers = Array.isArray(config.effectLayers) ? config.effectLayers : [];
  const canvasCarousel = normalizeCanvasCarouselConfig(config.canvasCarousel || DEFAULT_CANVAS_CAROUSEL);
  const canvasCarouselEligible = resolveCanvasCarouselEligibleScenes(scenes, canvasCarousel);
  const hasAnyCarouselLayer = effectLayers.some(
    (l) => l && l.visible !== false && l.carousel?.enabled && Array.isArray(l.carousel.items) && l.carousel.items.length > 0
  );

  // 点击外部或按 Escape 自动关闭画布轮播悬浮弹窗
  useEffect(() => {
    if (!canvasCarouselPopoverOpen) return undefined;
    const onPointerDown = (e) => {
      if (canvasCarouselPopoverRef.current && !canvasCarouselPopoverRef.current.contains(e.target)) {
        setCanvasCarouselPopoverOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCanvasCarouselPopoverOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [canvasCarouselPopoverOpen]);

  // 轻量 500ms 轮询（绝不在 rAF 中 setState）：同步单图层轮播当前条目与画布轮播倒计时
  useEffect(() => {
    if (!hasAnyCarouselLayer && !canvasCarousel.enabled) {
      setCarouselLiveMap((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return undefined;
    }
    const tick = () => {
      const cur = rgbSyncEngine.getSnapshot();
      const timeSec = cur.running ? rgbSyncEngine._getTimeSec() : Date.now() / 1000;
      const nextMap = {};
      for (const l of cur.config.effectLayers || []) {
        if (!l?.carousel?.enabled || !l.carousel.items?.length) continue;
        const st = resolveLayerCarouselState(l, timeSec);
        if (st?.active && st.currentItem) {
          nextMap[l.id] = {
            itemId: st.currentItem.id,
            itemName: st.currentItem.name,
            index: st.currentIndex,
            total: st.totalCount,
          };
        }
      }
      setCarouselLiveMap(nextMap);
      if (cur.config.canvasCarousel?.enabled) {
        setCanvasCarouselStatus(rgbSyncEngine.getCanvasCarouselRuntimeStatus());
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [hasAnyCarouselLayer, canvasCarousel.enabled, canvasCarousel.paused, canvasCarousel.intervalSec, config.activeSceneId]);

  const handleExportShareCode = useCallback(async () => {
    try {
      const code = rgbSyncEngine.exportActiveSceneShareCode();
      await copyPlainText(code, '已复制 OFXFX1 离线分享码，可直接发给好友导入还原');
    } catch (err) {
      addToast({ message: err?.message || '导出分享码失败', type: 'warning' });
    }
  }, [copyPlainText, addToast]);

  const handleImportShareCode = useCallback(
    (createNewScene = true) => {
      const res = rgbSyncEngine.importOfflineShareCode(shareCodeDraft, { createNewScene });
      if (!res.ok) {
        setShareImportError(res.error || '导入失败');
        return;
      }
      setShareImportError('');
      setShareCodeDraft('');
      setShareModalOpen(false);
      addToast({
        message: `已导入「${res.sceneName}」（${res.layerCount} 层${res.layerShowEnabled ? ' · 含轮播配置' : ''}）`,
        type: 'success',
      });
    },
    [shareCodeDraft, addToast]
  );
  const activeLayer =
    effectLayers.find((l) => l.id === config.activeLayerId) || effectLayers[0] || null;
  const activeLayerCarouselItems =
    activeLayer && activeLayer.effectId !== 'media' && Array.isArray(activeLayer.carousel?.items)
      ? activeLayer.carousel.items
      : [];
  const isCarouselLayer = Boolean(
    activeLayer &&
      activeLayer.effectId !== 'media' &&
      activeLayer.carousel?.enabled &&
      activeLayerCarouselItems.length > 0
  );
  const editingCarouselItem = isCarouselLayer
    ? activeLayerCarouselItems.find((it) => it.id === editingCarouselItemId) ||
      activeLayerCarouselItems[0] ||
      null
    : null;
  const inspectedEffect = isCarouselLayer && editingCarouselItem ? editingCarouselItem : activeLayer;
  const updateInspectedEffect = useCallback(
    (patch) => {
      if (!activeLayer) return;
      if (isCarouselLayer && editingCarouselItem) {
        rgbSyncEngine.updateLayerCarouselItem(activeLayer.id, editingCarouselItem.id, patch);
      } else {
        rgbSyncEngine.updateEffectLayer(activeLayer.id, patch);
      }
    },
    [activeLayer, isCarouselLayer, editingCarouselItem]
  );

  // 切换选中图层或删减轮播条目时，自动对齐当前正在编辑的轮播条目 ID
  useEffect(() => {
    if (!isCarouselLayer) {
      if (editingCarouselItemId !== null) setEditingCarouselItemId(null);
      return;
    }
    if (!activeLayerCarouselItems.some((it) => it.id === editingCarouselItemId)) {
      setEditingCarouselItemId(activeLayerCarouselItems[0]?.id || null);
    }
  }, [activeLayer?.id, isCarouselLayer, activeLayerCarouselItems, editingCarouselItemId]);

  const activeScene =
    scenes.find((s) => s.id === config.activeSceneId) || scenes[0] || null;
  const sceneLighting = config.sceneLighting || {
    enabled: false,
    keyTrigger: { enabled: true, style: 'ripple', colorMode: 'rainbow', colors: ['#00E5FF', '#A855F7'] },
    notifications: { enabled: true, apps: [] },
    sedentary: { enabled: false, intervalMin: 60, color: '#F472B6' },
  };
  const layerVis = useMemo(
    () => ({
      backdrop: config.layerVisibility?.backdrop !== false,
      effect: config.layerVisibility?.effect !== false,
      devices: config.layerVisibility?.devices !== false,
    }),
    [config.layerVisibility]
  );

  // 切换不同无限画布时恢复各自独立视角，并清理失效的图层选中态
  useEffect(() => {
    if (lastSceneIdRef.current !== config.activeSceneId) {
      lastSceneIdRef.current = config.activeSceneId;
      const nextVp = normalizeCanvasViewport(config.viewport || DEFAULT_CANVAS_VIEWPORT);
      viewportRef.current = nextVp;
      setViewport(nextVp);
      if (
        selectionRef.current?.kind === 'layer' &&
        !effectLayers.some((l) => l.id === selectionRef.current?.id)
      ) {
        setSelection(activeLayer?.id ? { kind: 'layer', id: activeLayer.id } : null);
      }
    }
  }, [config.activeSceneId, config.viewport, effectLayers, activeLayer?.id]);

  // 标准专业画布快捷键：Space 抓手平移、Esc 取消选中、Alt/Ctrl+0 复位、Alt/Ctrl+± 缩放
  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const isEditable = (target) => {
      const tag = target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);
    };
    const handleKeyDown = (e) => {
      if (isEditable(e.target)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!spacePressedRef.current) {
          spacePressedRef.current = true;
          setSpacePressed(true);
        }
        return;
      }
      if (e.key === 'Escape') {
        setSelection(null);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if (e.key === '0') {
          e.preventDefault();
          commitViewport(DEFAULT_CANVAS_VIEWPORT, true);
        } else if (e.key === '=' || e.key === '+' || e.key === '-') {
          e.preventDefault();
          const box = stageBoxRef.current;
          const rect = box ? box.getBoundingClientRect() : { width: 800, height: 500 };
          const delta = e.key === '-' ? 1 / 1.15 : 1.15;
          const next = computeZoomAtCursor({
            viewport: viewportRef.current,
            cursorX: rect.width / 2,
            cursorY: rect.height / 2,
            viewWidth: rect.width,
            viewHeight: rect.height,
            nextZoom: viewportRef.current.zoom * delta,
          });
          commitViewport(next, true);
        }
      }
    };
    const handleKeyUp = (e) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
    };
    const handleBlur = () => {
      spacePressedRef.current = false;
      setSpacePressed(false);
      setIsPanning(false);
      dragRef.current = null;
    };
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: true });
    window.addEventListener('blur', handleBlur, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [open, commitViewport]);

  // 非被动 wheel 监听：Alt/Ctrl+滚轮以光标为锚点缩放，普通滚轮/Shift+滚轮平移无限画布
  useEffect(() => {
    if (!open) return undefined;
    const box = stageBoxRef.current;
    if (!box) return undefined;
    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cur = viewportRef.current;
      if (e.altKey || e.ctrlKey || e.metaKey) {
        const rect = box.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * 0.0018);
        const next = computeZoomAtCursor({
          viewport: cur,
          cursorX: e.clientX - rect.left,
          cursorY: e.clientY - rect.top,
          viewWidth: rect.width,
          viewHeight: rect.height,
          nextZoom: cur.zoom * factor,
        });
        commitViewport(next, false);
        return;
      }
      if (e.shiftKey) {
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        commitViewport({ ...cur, panX: cur.panX - dx }, false);
        return;
      }
      commitViewport(
        {
          ...cur,
          panX: cur.panX - e.deltaX,
          panY: cur.panY - e.deltaY,
        },
        false
      );
    };
    box.addEventListener('wheel', handleWheel, { passive: false });
    return () => box.removeEventListener('wheel', handleWheel);
  }, [open, commitViewport]);

  // 若当前选中的设备被取消同步，自动清除其在画布上的选中框
  useEffect(() => {
    if (selection?.kind === 'device') {
      const target = snap.devices.find((d) => d.id === selection.id);
      if (!target || target.enabled === false) {
        setSelection(null);
      }
    }
  }, [selection, snap.devices]);

  useEffect(() => {
    if (!isGifLightingPluginEnabled && rightTab === 'gif') {
      setRightTab('resident');
    }
  }, [isGifLightingPluginEnabled, rightTab]);

  // 响应从 GIF 编辑器顶部「详细设置」跳转，自动切至右侧「GIF」面板并定位当前键盘
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const applyPendingTarget = (rawTarget) => {
      const target = rawTarget || window.__openfluxPendingRgbSyncTarget;
      if (!target || typeof target !== 'object') return;
      if (target.ts && Date.now() - target.ts > 10000) {
        window.__openfluxPendingRgbSyncTarget = null;
        return;
      }
      if (target.tab === 'gif' && isGifLightingPluginEnabled) {
        setRightTab('gif');
      }
      if (target.deviceKey) {
        const list = snapRef.current?.devices || [];
        const matched = list.find(
          (d) => d && (d.deviceKey === target.deviceKey || d.id === target.deviceKey)
        );
        if (matched) {
          if (!matched.enabled) {
            rgbSyncEngine.updateDevicePref(matched.id, { enabled: true });
          }
          setSelection({ kind: 'device', id: matched.id });
        }
      }
      window.__openfluxPendingRgbSyncTarget = null;
    };
    if (open) {
      applyPendingTarget(null);
    }
    const onOpenEvent = (ev) => {
      if (ev?.detail) applyPendingTarget(ev.detail);
    };
    window.addEventListener('openflux:open-rgb-sync', onOpenEvent);
    return () => window.removeEventListener('openflux:open-rgb-sync', onOpenEvent);
  }, [open, isGifLightingPluginEnabled]);

  useEffect(() => {
    rgbSyncEngine.setWorkspaceOpen(open);
    return () => {
      rgbSyncEngine.setWorkspaceOpen(false);
    };
  }, [open]);

  const refreshAudioDevices = useCallback(async () => {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (typeof api?.nativeDaemonAudioList === 'function') {
      try {
        const nativeRes = await api.nativeDaemonAudioList();
        if (nativeRes?.ok) {
          setAudioDevices({
            inputs: (nativeRes.inputs || []).map((d) => ({
              deviceId: d.id,
              label: d.name,
              isDefault: Boolean(d.isDefault),
            })),
            outputs: (nativeRes.outputs || []).map((d) => ({
              deviceId: d.id,
              label: d.name,
              isDefault: Boolean(d.isDefault),
            })),
            apps: Array.isArray(nativeRes.apps) ? nativeRes.apps : [],
            nativeAvailable: true,
            processLoopbackSupported: Boolean(nativeRes.processLoopbackSupported),
          });
          return;
        }
      } catch {
        // fall through to browser device enumeration
      }
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      setAudioDevices({ inputs: [], outputs: [], apps: [], nativeAvailable: false, processLoopbackSupported: false });
      return;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const rawInputs = list.filter((d) => d && d.kind === 'audioinput');
      const seenInputLabels = new Set();
      const inputs = [];
      for (const item of rawInputs) {
        if (item.deviceId === 'default' || item.deviceId === 'communications') continue;
        const label = String(item.label || '').trim() || `音频输入设备 ${inputs.length + 1}`;
        if (seenInputLabels.has(label)) continue;
        seenInputLabels.add(label);
        inputs.push({ deviceId: item.deviceId, label });
      }
      const rawOutputs = list.filter((d) => d && d.kind === 'audiooutput');
      const seenOutputLabels = new Set();
      const outputs = [];
      for (const item of rawOutputs) {
        if (item.deviceId === 'default' || item.deviceId === 'communications') continue;
        const label = String(item.label || '').trim() || `音频输出设备 ${outputs.length + 1}`;
        if (seenOutputLabels.has(label)) continue;
        seenOutputLabels.add(label);
        outputs.push({ deviceId: item.deviceId, label });
      }
      setAudioDevices({ inputs, outputs, apps: [], nativeAvailable: false, processLoopbackSupported: false });
    } catch {
      setAudioDevices({ inputs: [], outputs: [], apps: [], nativeAvailable: false, processLoopbackSupported: false });
    }
  }, []);

  useEffect(() => {
    if (!audioDeviceModalOpen) return undefined;
    refreshAudioDevices();
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (md && typeof md.addEventListener === 'function') {
      md.addEventListener('devicechange', refreshAudioDevices);
      return () => md.removeEventListener('devicechange', refreshAudioDevices);
    }
    return undefined;
  }, [audioDeviceModalOpen, refreshAudioDevices]);

  // 自动从 IndexedDB / 持久化缓存还原媒体图层资产（重启软件后无需重复导入）
  useEffect(() => {
    if (!open || effectLayers.length === 0) return undefined;
    rgbSyncEngine.hydrateActiveMediaAssets(effectLayers).catch(() => {});
    return undefined;
  }, [open, effectLayers]);

  // 初始化默认选中主灯效层，方便立刻感受 4 角缩放 + 旋转把手
  useEffect(() => {
    if (!selection && activeLayer?.id) {
      setSelection({ kind: 'layer', id: activeLayer.id });
    }
  }, [selection, activeLayer?.id]);

  // 缓存本地上传的桌面背景图
  useEffect(() => {
    const url = config.backdropImageUrl;
    if (!url || typeof Image === 'undefined') {
      bgImageRef.current = null;
      return undefined;
    }
    const img = new Image();
    img.onload = () => {
      bgImageRef.current = img;
    };
    img.onerror = () => {
      bgImageRef.current = null;
    };
    img.src = url;
    return undefined;
  }, [config.backdropImageUrl]);

  // 核心 WebGL GPU 加速 + 自适应帧率 (拖拽 60fps / 常态 30fps) 三层叠加渲染管线
  useEffect(() => {
    if (!open) return undefined;
    const gpuRenderer = new RgbGpuLayerRenderer(192, 120);
    gpuRendererRef.current = gpuRenderer;
    setGpuBackendInfo(gpuRenderer.getBackendInfo());

    const boxInit = stageBoxRef.current;
    if (boxInit) {
      const r = boxInit.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        stageSizeRef.current = { width: Math.max(360, Math.floor(r.width)), height: Math.max(240, Math.floor(r.height)) };
      }
    }
    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && boxInit) {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cr = entry.contentRect;
          if (cr && cr.width > 0 && cr.height > 0) {
            stageSizeRef.current = {
              width: Math.max(360, Math.floor(cr.width)),
              height: Math.max(240, Math.floor(cr.height)),
            };
          }
        }
      });
      resizeObserver.observe(boxInit);
    }

    let rafId = 0;
    let lastDrawMs = 0;
    const baseStartMs = Date.now();
    const cpuLayerCache = cpuLayerCacheRef.current;

    const drawFrame = (nowMs) => {
      rafId = window.requestAnimationFrame(drawFrame);
      const isInteracting = Boolean(dragRef.current);
      const minInterval = isInteracting ? 16 : 33;
      if (nowMs - lastDrawMs < minInterval) return;
      lastDrawMs = nowMs;

      const canvas = canvasRef.current;
      const box = stageBoxRef.current;
      if (!canvas || !box) return;

      const width = stageSizeRef.current.width || 800;
      const height = stageSizeRef.current.height || 500;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const cur = snapRef.current;
      // 直接读取实时瞬态配置，保证拖拽/缩放/旋转零 React 重渲染且 60fps 零延迟跟手
      const liveCfg = rgbSyncEngine.getLiveConfig() || cur.config;
      const curCfg = liveCfg;
      const curSel = selectionRef.current;
      const vp = viewportRef.current || DEFAULT_CANVAS_VIEWPORT;
      const zoom = vp.zoom || 1;
      const panX = vp.panX || 0;
      const panY = vp.panY || 0;
      const timeSec = cur.running
        ? rgbSyncEngine._getTimeSec()
        : (Date.now() - baseStartMs) / 1000;
      if (!cur.running && (cur.realAudioActive || cur.realScreenActive)) {
        rgbSyncEngine.sampleLiveSourcesNow();
      }
      const runtimeCtx = rgbSyncEngine.getRuntimeContext();
      // 零 React 重渲染更新右侧 16 段实时频谱条（仅在音频条挂载时执行）
      if (audioMeterBarsRef.current.length > 0) {
        const bands = runtimeCtx.audioBands;
        for (let bi = 0; bi < audioMeterBarsRef.current.length; bi += 1) {
          const el = audioMeterBarsRef.current[bi];
          if (!el) continue;
          const level =
            bands && bi < bands.length
              ? Math.max(0.08, Math.min(1, bands[bi]))
              : Math.max(
                  0.1,
                  Math.min(1, 0.24 + 0.56 * Math.abs(Math.sin(timeSec * 2.6 + bi * 0.55)))
                );
          el.style.transform = `scaleY(${level.toFixed(3)})`;
        }
      }
      const vis = {
        backdrop: curCfg.layerVisibility?.backdrop !== false,
        effect: curCfg.layerVisibility?.effect !== false,
        devices: curCfg.layerVisibility?.devices !== false,
      };

      // 无限画布视口变换（支持自由平移 + 以任意位置为锚点缩放）
      const stageW = width * zoom;
      const stageH = height * zoom;
      rgbSyncEngine.setStageAspect(width / Math.max(1, height));
      const offsetX = width / 2 + panX - stageW / 2;
      const offsetY = height / 2 + panY - stageH / 2;

      // --- Layer 0: 无限建筑暗场点阵背景层 (#111317) ---
      ctx.fillStyle = '#111317';
      ctx.fillRect(0, 0, width, height);

      const backdropZ = Math.max(
        0,
        Math.min(
          Array.isArray(curCfg.effectLayers) ? curCfg.effectLayers.length : 0,
          Number(curCfg.backdropZIndex ?? 0)
        )
      );
      const backdropAlpha = Math.max(0, Math.min(1, Number(curCfg.backdropOpacity ?? 72) / 100));
      const drawBackdropLayer = () => {
        if (!vis.backdrop) return;
        if (bgImageRef.current) {
          ctx.save();
          ctx.globalAlpha = backdropAlpha;
          drawCoverImage(ctx, bgImageRef.current, width, height);
          ctx.fillStyle = 'rgba(17,19,23,0.28)';
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        } else {
          // 自适应无限点阵 + 极淡原点十字辅助线
          let step = 24 * zoom;
          while (step < 14) step *= 2;
          while (step > 48) step /= 2;
          const startX = ((offsetX % step) + step) % step;
          const startY = ((offsetY % step) + step) % step;
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          for (let gx = startX; gx < width; gx += step) {
            for (let gy = startY; gy < height; gy += step) {
              ctx.fillRect(gx, gy, 1.35, 1.35);
            }
          }
          const worldCx = offsetX + stageW * 0.5;
          const worldCy = offsetY + stageH * 0.5;
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(worldCx - 16, worldCy);
          ctx.lineTo(worldCx + 16, worldCy);
          ctx.moveTo(worldCx, worldCy - 16);
          ctx.lineTo(worldCx, worldCy + 16);
          ctx.stroke();
        }
      };

      if (backdropZ === 0) {
        drawBackdropLayer();
      }

      ctx.save();
      ctx.translate(offsetX, offsetY);

      // --- Layer 1..K: WebGL GPU 优先 + 自适应 CPU 回退多灯效层 ---
      const layers = Array.isArray(curCfg.effectLayers) ? curCfg.effectLayers : [];
      if (vis.effect && layers.length > 0) {
        const useGpu = gpuRenderer.isAvailable();
        let cpuLayerCount = 0;
        for (let li = 0; li < layers.length; li += 1) {
          const lyr = layers[li];
          if (!lyr || lyr.visible === false || lyr.effectId === 'media') continue;
          if (!useGpu || !canRenderLayerOnGpu(lyr)) cpuLayerCount += 1;
        }
        const bw = cpuLayerCount >= 5 ? 52 : cpuLayerCount >= 3 ? 68 : 88;
        const bh = cpuLayerCount >= 5 ? 32 : cpuLayerCount >= 3 ? 42 : 55;
        const cpuCtxNoRipples = runtimeCtx.ripples ? { ...runtimeCtx, ripples: null } : runtimeCtx;
        const drawSingleEffectLayer = (targetLayer, drawAlpha, drawCompositeOp, cacheKeySuffix = '') => {
          const m = getRectMetricsPx(targetLayer.rect, stageW, stageH);
          const mediaAsset =
            targetLayer.effectId === 'media' && targetLayer.mediaId
              ? rgbSyncEngine.getMediaAsset(targetLayer.mediaId)
              : null;
          const mediaFrameIdx = mediaAsset
            ? resolveMediaFrameIndex(mediaAsset, timeSec, {
                playing: targetLayer.mediaPlaying !== false,
                playbackRate: targetLayer.mediaPlaybackRate ?? 1.0,
              })
            : 0;
          const mediaFrameCanvas = mediaAsset?.frames?.[mediaFrameIdx]?.canvas || null;

          if (mediaFrameCanvas) {
            ctx.save();
            ctx.translate(m.cx, m.cy);
            ctx.rotate(m.rotRad);
            ctx.globalAlpha = drawAlpha;
            ctx.globalCompositeOperation = drawCompositeOp;
            drawRoundedRectPath(ctx, -m.w / 2, -m.h / 2, m.w, m.h, 12);
            ctx.clip();
            drawMediaFrameOnLayer(ctx, mediaFrameCanvas, m.w, m.h, targetLayer, timeSec);
            ctx.restore();
            return;
          }
          if (targetLayer.effectId === 'media') {
            ctx.save();
            ctx.translate(m.cx, m.cy);
            ctx.rotate(m.rotRad);
            ctx.globalAlpha = drawAlpha;
            drawRoundedRectPath(ctx, -m.w / 2, -m.h / 2, m.w, m.h, 12);
            ctx.clip();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.fillRect(-m.w / 2, -m.h / 2, m.w, m.h);

            const thumbUrl = targetLayer.mediaThumbnailUrl;
            if (thumbUrl && typeof Image !== 'undefined') {
              let thumbImg = mediaThumbImgCacheRef.current.get(thumbUrl);
              if (!thumbImg) {
                thumbImg = new Image();
                thumbImg.src = thumbUrl;
                mediaThumbImgCacheRef.current.set(thumbUrl, thumbImg);
              }
              if (thumbImg.complete && thumbImg.naturalWidth > 0) {
                ctx.save();
                ctx.globalAlpha = 0.42;
                const scale = Math.max(m.w / thumbImg.naturalWidth, m.h / thumbImg.naturalHeight);
                const dw = thumbImg.naturalWidth * scale;
                const dh = thumbImg.naturalHeight * scale;
                ctx.drawImage(thumbImg, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              }
            }

            const isMissing = rgbSyncEngine.isMediaAssetMissing(targetLayer.mediaId);
            const tipText = isMissing ? '旧版缓存缺失 · 请在右侧重新导入' : '正在恢复动图帧...';
            ctx.font = '600 12px "MiSans", "Noto Sans SC", system-ui, sans-serif';
            const textW = ctx.measureText(tipText).width;
            const pillW = Math.min(m.w - 16, textW + 24);
            const pillH = 26;
            if (pillW > 40 && m.h > 44) {
              drawRoundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 13);
              ctx.fillStyle = isMissing ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.78)';
              ctx.fill();
              ctx.strokeStyle = isMissing ? 'rgba(251, 191, 36, 0.65)' : 'rgba(255, 255, 255, 0.18)';
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = isMissing ? '#fef3c7' : '#e2e8f0';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(tipText, 0, 0.5, pillW - 16);
            }
            ctx.restore();
            return;
          }

          const gpuCanvas =
            useGpu && canRenderLayerOnGpu(targetLayer)
              ? gpuRenderer.renderLayer(targetLayer, timeSec, cpuCtxNoRipples)
              : null;

          if (gpuCanvas) {
            ctx.save();
            ctx.translate(m.cx, m.cy);
            ctx.rotate(m.rotRad);
            ctx.globalAlpha = drawAlpha;
            ctx.globalCompositeOperation = drawCompositeOp;
            drawRoundedRectPath(ctx, -m.w / 2, -m.h / 2, m.w, m.h, 12);
            ctx.clip();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(gpuCanvas, -m.w / 2, -m.h / 2, m.w, m.h);
            ctx.restore();
          } else if (typeof document !== 'undefined') {
            const cacheKey = `${targetLayer.id}${cacheKeySuffix}`;
            let cachedEntry = cpuLayerCache.get(cacheKey);
            const needsNewBuffer =
              !cachedEntry || cachedEntry.bw !== bw || cachedEntry.bh !== bh;
            const shouldRedraw =
              needsNewBuffer ||
              !isInteracting ||
              nowMs - cachedEntry.updatedAt >= 50 ||
              cachedEntry.effectId !== targetLayer.effectId;

            if (needsNewBuffer) {
              const c = document.createElement('canvas');
              c.width = bw;
              c.height = bh;
              const cCtx = c.getContext('2d');
              cachedEntry = {
                canvas: c,
                ctx: cCtx,
                imgData: cCtx ? cCtx.createImageData(bw, bh) : null,
                bw,
                bh,
                updatedAt: 0,
                effectId: targetLayer.effectId,
              };
              cpuLayerCache.set(cacheKey, cachedEntry);
            }

            if (cachedEntry.ctx && cachedEntry.imgData && shouldRedraw) {
              const data = cachedEntry.imgData.data;
              const isTransparentEffect =
                targetLayer.effectId === 'music' &&
                !targetLayer.musicFloorEnabled &&
                ['spectrum', 'heart', 'star', 'current', 'laser', 'matrix'].includes(
                  targetLayer.musicStyle || 'spectrum'
                );
              for (let gy = 0; gy < bh; gy += 1) {
                const lv = (gy + 0.5) / bh;
                for (let gx = 0; gx < bw; gx += 1) {
                  const lu = (gx + 0.5) / bw;
                  const [r, g, b] = evaluateEffectLayerLocalColor(
                    lu,
                    lv,
                    timeSec,
                    targetLayer,
                    cpuCtxNoRipples
                  );
                  const p = (gy * bw + gx) * 4;
                  data[p] = r;
                  data[p + 1] = g;
                  data[p + 2] = b;
                  data[p + 3] = isTransparentEffect
                    ? Math.min(255, Math.round(Math.max(r, g, b) * 1.4))
                    : 255;
                }
              }
              cachedEntry.ctx.putImageData(cachedEntry.imgData, 0, 0);
              cachedEntry.updatedAt = nowMs;
              cachedEntry.effectId = targetLayer.effectId;
            }

            if (cachedEntry.canvas) {
              ctx.save();
              ctx.translate(m.cx, m.cy);
              ctx.rotate(m.rotRad);
              ctx.globalAlpha = drawAlpha;
              ctx.globalCompositeOperation = drawCompositeOp;
              drawRoundedRectPath(ctx, -m.w / 2, -m.h / 2, m.w, m.h, 12);
              ctx.clip();
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(cachedEntry.canvas, -m.w / 2, -m.h / 2, m.w, m.h);
              ctx.restore();
            }
          }
        };

        // 画布轮播过渡：先以 (1 - weight) 淡出旧画布图层，再以 weight 淡入当前画布
        const canvasTransition = rgbSyncEngine.getCanvasTransitionState(timeSec);
        const incomingWeight = canvasTransition?.active ? canvasTransition.weight : 1;
        if (canvasTransition?.active && Array.isArray(canvasTransition.fromConfig?.effectLayers)) {
          const outWeight = Math.max(0, 1 - canvasTransition.weight);
          const outOpacityMul = (canvasTransition.fromConfig.effectLayerOpacity ?? 100) / 100;
          if (outWeight > 0.01) {
            for (const outLayer of canvasTransition.fromConfig.effectLayers) {
              if (!outLayer || outLayer.visible === false) continue;
              const baseAlpha = Math.max(0, Math.min(1, ((outLayer.opacity ?? 100) / 100) * outOpacityMul * outWeight));
              if (outLayer.carousel?.enabled && outLayer.carousel.items?.length > 0) {
                const ost = resolveLayerCarouselState(outLayer, timeSec);
                if (ost?.active && ost.currentItem) {
                  drawSingleEffectLayer(buildLayerFromCarouselItem(outLayer, ost.currentItem), baseAlpha, 'screen', `:out:${ost.currentItem.id}`);
                }
              } else {
                drawSingleEffectLayer(outLayer, baseAlpha, 'screen', ':out');
              }
            }
          }
        }

        for (let li = 0; li < layers.length; li += 1) {
          const layer = layers[li];
          if (layer && layer.visible !== false) {
            const m = getRectMetricsPx(layer.rect, stageW, stageH);
            const alpha = Math.max(
              0,
              Math.min(
                1,
                ((layer.opacity ?? 100) / 100) * ((curCfg.effectLayerOpacity ?? 100) / 100) * incomingWeight
              )
            );
            const compositeOp =
              layer.blendMode === 'lighten'
                ? 'lighten'
                : layer.blendMode === 'multiply'
                  ? 'multiply'
                  : layer.blendMode === 'overlay'
                    ? 'overlay'
                    : layer.blendMode === 'normal'
                      ? 'source-over'
                      : 'screen';

            // 单图层轮播：固定框体内按条目顺序/随机平滑淡变，完全不影响其他同级图层
            if (layer.carousel?.enabled && Array.isArray(layer.carousel.items) && layer.carousel.items.length > 0) {
              const st = resolveLayerCarouselState(layer, timeSec);
              if (st?.active && st.currentItem) {
                const curVirtual = buildLayerFromCarouselItem(layer, st.currentItem);
                if (st.crossfading && st.nextItem && st.blendWeight > 0.001) {
                  const nextVirtual = buildLayerFromCarouselItem(layer, st.nextItem);
                  drawSingleEffectLayer(curVirtual, alpha * (1 - st.blendWeight), compositeOp, `:${st.currentItem.id}`);
                  drawSingleEffectLayer(nextVirtual, alpha * st.blendWeight, 'lighter', `:${st.nextItem.id}`);
                } else {
                  drawSingleEffectLayer(curVirtual, alpha, compositeOp, `:${st.currentItem.id}`);
                }
              }
            } else {
              drawSingleEffectLayer(layer, alpha, compositeOp);
            }

            if (curSel?.kind === 'layer' && curSel.id === layer.id) {
              ctx.save();
              ctx.translate(m.cx, m.cy);
              ctx.rotate(m.rotRad);
              drawTransformHandles(ctx, m.w, m.h, true);
              ctx.restore();
            }
          }

          if (backdropZ === li + 1 && vis.backdrop && bgImageRef.current) {
            ctx.save();
            ctx.translate(-offsetX, -offsetY);
            drawBackdropLayer();
            ctx.restore();
          }
        }
        // 清理已删除图层的 CPU 离屏缓存
        if (cpuLayerCache.size > layers.length * 3 + 6) {
          const aliveIds = new Set(layers.map((l) => l?.id).filter(Boolean));
          for (const key of cpuLayerCache.keys()) {
            const baseId = key.split(':')[0];
            if (!aliveIds.has(baseId)) cpuLayerCache.delete(key);
          }
        }
      } else if (backdropZ > 0) {
        ctx.save();
        ctx.translate(-offsetX, -offsetY);
        drawBackdropLayer();
        ctx.restore();
      }

      // --- 场景联动 / Agent 状态全幅预览覆盖（游戏联动改为精准绑定在对应设备上） ---
      const hasAgentFx = runtimeCtx.agentStatus && runtimeCtx.agentStatus.state && runtimeCtx.agentStatus.state !== 'idle';
      if (
        runtimeCtx.notificationPulse ||
        runtimeCtx.sedentaryPulse ||
        runtimeCtx.lowBatteryPulse ||
        hasAgentFx ||
        (runtimeCtx.ripples && runtimeCtx.ripples.length > 0)
      ) {
        const bw = 64;
        const bh = 40;
        if (!overlayBufferCanvasRef.current && typeof document !== 'undefined') {
          const oc = document.createElement('canvas');
          oc.width = bw;
          oc.height = bh;
          overlayBufferCanvasRef.current = oc;
        }
        const fxCanvas = overlayBufferCanvasRef.current;
        if (fxCanvas) {
          const fxCtx = fxCanvas.getContext('2d');
          if (fxCtx) {
            if (!overlayImageDataRef.current || overlayImageDataRef.current.width !== bw || overlayImageDataRef.current.height !== bh) {
              overlayImageDataRef.current = fxCtx.createImageData(bw, bh);
            }
            const img = overlayImageDataRef.current;
            const d = img.data;
            let hasAny = false;
            const uMin = -offsetX / Math.max(1, stageW);
            const uMax = (width - offsetX) / Math.max(1, stageW);
            const vMin = -offsetY / Math.max(1, stageH);
            const vMax = (height - offsetY) / Math.max(1, stageH);
            for (let gy = 0; gy < bh; gy += 1) {
              const v = vMin + ((gy + 0.5) / bh) * (vMax - vMin);
              for (let gx = 0; gx < bw; gx += 1) {
                const u = uMin + ((gx + 0.5) / bw) * (uMax - uMin);
                const [r, g, b] = evaluateLayeredCanvasColorAt(
                  u,
                  v,
                  timeSec,
                  { effectLayers: [] },
                  runtimeCtx
                );
                const maxC = Math.max(r, g, b);
                if (maxC > 2) hasAny = true;
                const p = (gy * bw + gx) * 4;
                d[p] = r;
                d[p + 1] = g;
                d[p + 2] = b;
                d[p + 3] = Math.min(255, Math.round(maxC * 0.92));
              }
            }
            if (hasAny) {
              fxCtx.putImageData(img, 0, 0);
              ctx.save();
              ctx.globalCompositeOperation = 'screen';
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(fxCanvas, -offsetX, -offsetY, width, height);
              ctx.restore();
            }
          }
        }
      }

      // --- Layer TOP: 拟真 3D 质感外设层（读取实时瞬态设备位置） ---
      if (vis.devices) {
        const badgeQueue = [];
        const livePrefs = curCfg.devicePrefs || {};
        const enabledDevices = cur.devices.filter((dev) => dev.enabled !== false);
        for (const dev of enabledDevices) {
          const liveDev = livePrefs[dev.id]?.rect
            ? { ...dev, rect: livePrefs[dev.id].rect }
            : dev;
          const geo = resolveRgbDeviceGeometry(liveDev);
          const effRect = getDeviceEffectiveRect(liveDev, stageW, stageH, geo);
          const m = getRectMetricsPx(effRect, stageW, stageH);
          const frame = cur.running
            ? rgbSyncEngine.getLatestDeviceFrame(liveDev.id) ||
              sampleDeviceMatrixFrame(liveDev, timeSec, curCfg, runtimeCtx)
            : sampleDeviceMatrixFrame(liveDev, timeSec, curCfg, runtimeCtx);
          const isSelected = curSel?.kind === 'device' && curSel.id === liveDev.id;

          ctx.save();
          ctx.translate(m.cx, m.cy);
          ctx.rotate(m.rotRad);
          drawRealisticDeviceBody(ctx, liveDev, geo, frame, m.w, m.h, isSelected, true);
          ctx.restore();

          badgeQueue.push({ dev: liveDev, metrics: m, isSelected });
        }

        // 所有设备顶部游戏彩色标识与底部名称胶囊统一在最顶层水平绘制
        for (const item of badgeQueue) {
          drawFloatingDeviceGameBadges(ctx, item.dev, item.metrics);
          drawFloatingDeviceBadge(ctx, item.dev, item.metrics, item.isSelected);
        }
      }

      // 场景「按键灯效」设为框选区域时，在主舞台绘制可拖拽/缩放/旋转的虚线蓝框与起点
      const curKt = curCfg?.sceneLighting?.keyTrigger;
      const showKeyRegion = Boolean(
        curCfg?.sceneLighting?.enabled &&
          curKt?.enabled &&
          curKt?.scopeMode === 'region' &&
          curKt?.region &&
          (rightTabRef.current === 'scene' || curSel?.kind === 'keyTriggerRegion')
      );
      if (showKeyRegion) {
        const rg = curKt.region;
        const m = getRectMetricsPx(rg, stageW, stageH);
        const isRegionSel = curSel?.kind === 'keyTriggerRegion';
        ctx.save();
        ctx.translate(m.cx, m.cy);
        ctx.rotate(m.rotRad);
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = isRegionSel ? 'rgba(103, 232, 249, 0.98)' : 'rgba(34, 211, 238, 0.85)';
        ctx.lineWidth = isRegionSel ? 2.2 : 1.6;
        ctx.fillStyle = isRegionSel ? 'rgba(34, 211, 238, 0.12)' : 'rgba(34, 211, 238, 0.08)';
        drawRoundedRectPath(ctx, -m.w / 2, -m.h / 2, m.w, m.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        const rotLabel = Math.abs(Number(rg.rotation) || 0) > 0.1 ? ` · ${Math.round(rg.rotation)}°` : '';
        ctx.font = '600 10.5px "MiSans", "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(165, 243, 252, 0.96)';
        ctx.fillText(`按键连击范围${rotLabel}`, -m.w / 2 + 8, -m.h / 2 + 15);
        if (curKt.originMode === 'keyPosition') {
          ctx.font = '500 9.5px "MiSans", "Noto Sans SC", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(165, 243, 252, 0.72)';
          ctx.fillText('Esc', -m.w / 2 + 8, -m.h / 2 + 30);
          const delW = ctx.measureText('Del').width;
          ctx.fillText('Del', m.w / 2 - delW - 8, -m.h / 2 + 15);
          ctx.fillText('左Ctrl', -m.w / 2 + 8, m.h / 2 - 8);
          const rCtrlW = ctx.measureText('右Ctrl').width;
          ctx.fillText('右Ctrl', m.w / 2 - rCtrlW - 8, m.h / 2 - 8);
        }
        if (isRegionSel) {
          drawTransformHandles(ctx, m.w, m.h, true);
        }
        ctx.restore();

        if (curKt.originMode === 'center' || curKt.originMode === 'custom') {
          const [ox, oy] =
            curKt.originMode === 'center'
              ? [rg.x + rg.w * 0.5, rg.y + rg.h * 0.5]
              : clampPointToRotatedRect(curKt.originX ?? 0.5, curKt.originY ?? 0.5, rg);
          const mx = ox * stageW;
          const my = oy * stageH;
          ctx.save();
          if (curKt.originMode === 'custom') {
            ctx.beginPath();
            ctx.arc(mx, my, 10, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(103, 232, 249, 0.7)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#22D3EE';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      gpuRenderer.dispose();
      gpuRendererRef.current = null;
      cpuLayerCache.clear();
    };
  }, [open]);

  // 指针坐标转换为无限画布世界逻辑像素
  const getStageCoords = (e) => {
    const box = stageBoxRef.current;
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    const vp = viewportRef.current || DEFAULT_CANVAS_VIEWPORT;
    const zoom = vp.zoom || 1;
    const stageW = rect.width * zoom;
    const stageH = rect.height * zoom;
    const offsetX = rect.width / 2 + (vp.panX || 0) - stageW / 2;
    const offsetY = rect.height / 2 + (vp.panY || 0) - stageH / 2;
    return {
      px: e.clientX - rect.left - offsetX,
      py: e.clientY - rect.top - offsetY,
      stageW,
      stageH,
      u: (e.clientX - rect.left - offsetX) / Math.max(1, stageW),
      v: (e.clientY - rect.top - offsetY) / Math.max(1, stageH),
    };
  };

  const handleCanvasPointerDown = (e) => {
    const vp = viewportRef.current || DEFAULT_CANVAS_VIEWPORT;
    // 中键拖拽或按住空格抓手拖拽：直接平移无限画布
    if (e.button === 1 || spacePressedRef.current) {
      e.preventDefault();
      dragRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: vp.panX || 0,
        startPanY: vp.panY || 0,
      };
      setIsPanning(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    const pos = getStageCoords(e);
    if (!pos) return;
    const { px, py, stageW, stageH } = pos;
    const cur = snapRef.current;
    const liveCfg = rgbSyncEngine.getLiveConfig() || cur.config;
    const curSel = selectionRef.current;
    const layers = Array.isArray(liveCfg.effectLayers) ? liveCfg.effectLayers : [];
    const liveKt = liveCfg?.sceneLighting?.keyTrigger;
    const canInteractKeyRegion = Boolean(
      liveCfg?.sceneLighting?.enabled &&
        liveKt?.enabled &&
        liveKt?.scopeMode === 'region' &&
        liveKt?.region &&
        (rightTabRef.current === 'scene' || curSel?.kind === 'keyTriggerRegion')
    );

    // 1. 优先命中当前选中对象的 4 角缩放把手或旋转把手
    if (curSel) {
      let targetRect = null;
      let targetId = curSel.id;
      if (curSel.kind === 'keyTriggerRegion' && canInteractKeyRegion) {
        targetRect = { rotation: 0, ...liveKt.region };
        targetId = 'keyTriggerRegion';
      } else if (curSel.kind === 'device') {
        const target = cur.devices.find((d) => d.id === curSel.id && d.enabled !== false);
        if (target) targetRect = getDeviceEffectiveRect(target, stageW, stageH);
      } else {
        const target = layers.find((l) => l.id === curSel.id);
        if (target) targetRect = target.rect;
      }
      if (targetRect) {
        const hit = hitTestTransformHandles(px, py, targetRect, stageW, stageH);
        if (hit) {
          const m = getRectMetricsPx(targetRect, stageW, stageH);
          const startAngle = (Math.atan2(py - m.cy, px - m.cx) * 180) / Math.PI;
          dragRef.current = {
            mode: hit,
            kind: curSel.kind,
            id: targetId,
            startPx: px,
            startPy: py,
            startRect: { rotation: 0, ...targetRect },
            startAngle,
            metrics: m,
          };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          return;
        }
      }
    }

    // 1.5 自定义触发起点圆点支持直接在主画布拖拽
    if (canInteractKeyRegion && liveKt.originMode === 'custom') {
      const [ox, oy] = clampPointToRotatedRect(liveKt.originX ?? 0.5, liveKt.originY ?? 0.5, liveKt.region);
      if (Math.hypot(px - ox * stageW, py - oy * stageH) <= 13) {
        setSelection({ kind: 'keyTriggerRegion', id: 'keyTriggerRegion' });
        dragRef.current = {
          mode: 'key-origin',
          kind: 'keyTriggerRegion',
          id: 'keyTriggerRegion',
          region: { rotation: 0, ...liveKt.region },
        };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        return;
      }
    }

    // 1.8 「按键连击范围」边框或左上角标题栏优先于设备命中，防止键盘遮挡导致无法选中蓝框
    if (canInteractKeyRegion) {
      const rgRect = { rotation: 0, ...liveKt.region };
      const rm = getRectMetricsPx(rgRect, stageW, stageH);
      const { lx, ly } = toLocalPx(px, py, rm);
      const hw = rm.w / 2;
      const hh = rm.h / 2;
      const insideExpanded = Math.abs(lx) <= hw + 10 && Math.abs(ly) <= hh + 10;
      const nearBorder = insideExpanded && (Math.abs(Math.abs(lx) - hw) <= 12 || Math.abs(Math.abs(ly) - hh) <= 12);
      const onLabel = lx >= -hw && lx <= -hw + 130 && ly >= -hh && ly <= -hh + 26;
      if (nearBorder || onLabel) {
        setSelection({ kind: 'keyTriggerRegion', id: 'keyTriggerRegion' });
        dragRef.current = {
          mode: 'move',
          kind: 'keyTriggerRegion',
          id: 'keyTriggerRegion',
          startPx: px,
          startPy: py,
          startRect: rgRect,
          metrics: rm,
        };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        return;
      }
    }

    // 2. 命中已同步设备本体（顶层优先，未勾选设备不参与命中）
    if (layerVis.devices) {
      for (let i = cur.devices.length - 1; i >= 0; i -= 1) {
        const dev = cur.devices[i];
        if (dev.enabled === false) continue;
        const effRect = getDeviceEffectiveRect(dev, stageW, stageH);
        const m = getRectMetricsPx(effRect, stageW, stageH);
        const { lx, ly } = toLocalPx(px, py, m);
        if (Math.abs(lx) <= m.w / 2 && Math.abs(ly) <= m.h / 2) {
          setSelection({ kind: 'device', id: dev.id });
          dragRef.current = {
            mode: 'move',
            kind: 'device',
            id: dev.id,
            startPx: px,
            startPy: py,
            startRect: { rotation: 0, ...effRect },
            metrics: m,
          };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          return;
        }
      }
    }

    // 2.5 「按键连击范围」内部空白区域：选中并拖拽蓝框（优先于底层普通灯效层）
    if (canInteractKeyRegion) {
      const rgRect = { rotation: 0, ...liveKt.region };
      const rm = getRectMetricsPx(rgRect, stageW, stageH);
      const { lx, ly } = toLocalPx(px, py, rm);
      if (Math.abs(lx) <= rm.w / 2 && Math.abs(ly) <= rm.h / 2) {
        setSelection({ kind: 'keyTriggerRegion', id: 'keyTriggerRegion' });
        dragRef.current = {
          mode: 'move',
          kind: 'keyTriggerRegion',
          id: 'keyTriggerRegion',
          startPx: px,
          startPy: py,
          startRect: rgRect,
          metrics: rm,
        };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        return;
      }
    }

    // 3. 命中灯效层本体（自顶层向下）
    if (layerVis.effect) {
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        const layer = layers[i];
        if (!layer || layer.visible === false) continue;
        const m = getRectMetricsPx(layer.rect, stageW, stageH);
        const { lx, ly } = toLocalPx(px, py, m);
        if (Math.abs(lx) <= m.w / 2 && Math.abs(ly) <= m.h / 2) {
          setSelection({ kind: 'layer', id: layer.id });
          rgbSyncEngine.setActiveLayer(layer.id);
          dragRef.current = {
            mode: 'move',
            kind: 'layer',
            id: layer.id,
            startPx: px,
            startPy: py,
            startRect: { rotation: 0, ...layer.rect },
            metrics: m,
          };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          return;
        }
      }
    }

    // 4. 空白无限画布：轻点取消选中，拖拽平移视口（绝不弹出蓝框闪屏）
    dragRef.current = {
      mode: 'pan-maybe',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: vp.panX || 0,
      startPanY: vp.panY || 0,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleCanvasPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.mode === 'pan' || drag.mode === 'pan-maybe') {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      if (drag.mode === 'pan-maybe' && !drag.moved) {
        if (Math.hypot(dx, dy) <= 3) return;
        drag.moved = true;
        setIsPanning(true);
      }
      commitViewport(
        {
          ...viewportRef.current,
          panX: drag.startPanX + dx,
          panY: drag.startPanY + dy,
        },
        false
      );
      return;
    }

    const pos = getStageCoords(e);
    if (!pos) return;
    const { px, py, stageW, stageH, u, v } = pos;
    if (drag.mode === 'key-origin') {
      const [ox, oy] = clampPointToRotatedRect(u, v, drag.region);
      drag.dirty = true;
      rgbSyncEngine.updateKeyTriggerOriginTransient(Number(ox.toFixed(3)), Number(oy.toFixed(3)));
      return;
    }
    const sr = drag.startRect;
    let nextRect = null;

    if (drag.mode === 'move') {
      const dx = (px - drag.startPx) / Math.max(1, stageW);
      const dy = (py - drag.startPy) / Math.max(1, stageH);
      nextRect = {
        ...sr,
        x: Math.max(-4.0, Math.min(5.0, Number((sr.x + dx).toFixed(4)))),
        y: Math.max(-4.0, Math.min(5.0, Number((sr.y + dy).toFixed(4)))),
      };
    } else if (drag.mode === 'rotate') {
      const angleNow = (Math.atan2(py - drag.metrics.cy, px - drag.metrics.cx) * 180) / Math.PI;
      const delta = angleNow - drag.startAngle;
      let nextRot = (Number(sr.rotation) || 0) + delta;
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      nextRect = { ...sr, rotation: snapAngle(nextRot) };
    } else if (drag.mode.startsWith('resize-')) {
      const corner = drag.mode.replace('resize-', '');
      const local = toLocalPx(px, py, drag.metrics);
      if (drag.kind === 'device') {
        // 设备严格锁定原始宽高比等比缩放，防止变形
        nextRect = computeProportionalResizeRect(sr, local, corner, drag.metrics, stageW, stageH);
      } else {
        const minW = 0.08;
        const minH = 0.08;
        const hw0 = drag.metrics.w / 2;
        const hh0 = drag.metrics.h / 2;

        const anchorX = corner.includes('l') ? hw0 : -hw0;
        const anchorY = corner.includes('t') ? hh0 : -hh0;

        const rawW = corner.includes('l') ? anchorX - local.lx : local.lx - anchorX;
        const rawH = corner.includes('t') ? anchorY - local.ly : local.ly - anchorY;
        const newWPx = Math.max(minW * stageW, Math.min(3.5 * stageW, rawW));
        const newHPx = Math.max(minH * stageH, Math.min(3.5 * stageH, rawH));

        const nextCenterLocalX = corner.includes('l') ? anchorX - newWPx / 2 : anchorX + newWPx / 2;
        const nextCenterLocalY = corner.includes('t') ? anchorY - newHPx / 2 : anchorY + newHPx / 2;
        const worldCenter = toWorldPx(nextCenterLocalX, nextCenterLocalY, drag.metrics);

        const newW = newWPx / Math.max(1, stageW);
        const newH = newHPx / Math.max(1, stageH);
        nextRect = {
          ...sr,
          x: Number((worldCenter.x / Math.max(1, stageW) - newW / 2).toFixed(4)),
          y: Number((worldCenter.y / Math.max(1, stageH) - newH / 2).toFixed(4)),
          w: Number(newW.toFixed(4)),
          h: Number(newH.toFixed(4)),
        };
      }
    }

    if (!nextRect) return;
    drag.dirty = true;
    // 拖拽期间仅做瞬态内存更新（零 localStorage 序列化、零 React 重渲染）
    if (drag.kind === 'device') {
      rgbSyncEngine.updateDeviceRectTransient(drag.id, nextRect);
    } else if (drag.kind === 'keyTriggerRegion') {
      rgbSyncEngine.updateKeyTriggerRegionTransient(nextRect);
    } else {
      rgbSyncEngine.updateEffectLayerRectTransient(drag.id, nextRect);
    }
  };

  const handleCanvasPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.dirty) {
      rgbSyncEngine.commitTransientLayout();
    }
    if (drag?.mode === 'pan-maybe' && !drag.moved) {
      setSelection(null);
    } else if (drag?.mode === 'pan' || drag?.mode === 'pan-maybe') {
      scheduleViewportPersist(viewportRef.current, true);
    }
    setIsPanning(false);
  };

  // --- 图层、配色与背景上传 ---
  const handleToggleLayerVisibility = (key) => {
    rgbSyncEngine.updateConfig({
      layerVisibility: { ...layerVis, [key]: !layerVis[key] },
    });
  };

  const handleBackdropFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast({ message: '请选择 JPG、PNG 或 WebP 图片文件', type: 'warning' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      rgbSyncEngine.updateConfig({
        backdropImageUrl: dataUrl,
        layerVisibility: { ...layerVis, backdrop: true },
      });
      addToast({ message: '已导入桌面底图', type: 'success' });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectAudioCaptureDevice = async ({ mode, deviceId, deviceLabel, targetPid = 0, targetApp = '' }) => {
    if (captureBusy) return;
    setCaptureBusy(true);
    try {
      rgbSyncEngine.setAudioCapturePreference({
        auto: true,
        mode,
        deviceId: deviceId || 'default',
        deviceLabel:
          deviceLabel ||
          (mode === 'app'
            ? targetApp || `PID ${targetPid}`
            : mode === 'system'
              ? '默认（跟随系统）'
              : '默认麦克风'),
        targetPid,
        targetApp,
      });
      await rgbSyncEngine.retryAutoAudioCapture();
      setAudioDeviceModalOpen(false);
      addToast({
        message: `已切换音频捕捉源：${
          deviceLabel ||
          (mode === 'app'
            ? targetApp || `PID ${targetPid}`
            : mode === 'system'
              ? '默认（跟随系统）'
              : '默认麦克风')
        }`,
        type: 'success',
      });
    } catch (err) {
      addToast({
        message: err?.message || '切换音频采集设备失败',
        type: 'warning',
      });
    } finally {
      setCaptureBusy(false);
    }
  };

  const handleToggleScreenCapture = async () => {
    if (captureBusy) return;
    setCaptureBusy(true);
    try {
      if (snap.realScreenActive) {
        rgbSyncEngine.stopRealScreenCapture();
        addToast({ message: '已关闭实时屏幕取样', type: 'info' });
      } else {
        await rgbSyncEngine.startRealScreenCapture();
        addToast({ message: '已开启实时屏幕色彩同步', type: 'success' });
      }
    } catch (err) {
      addToast({
        message: err?.message || '屏幕捕获已取消，已保持模拟氛围场',
        type: 'warning',
      });
    } finally {
      setCaptureBusy(false);
    }
  };

  const handleUpdateLayerColor = (idx, hex) => {
    if (!inspectedEffect) return;
    const next = [...(inspectedEffect.colors || ['#EF4444', '#0EA5E9'])];
    next[idx] = hex;
    updateInspectedEffect({ colors: next });
  };

  const handleAddLayerColor = () => {
    if (!inspectedEffect) return;
    const list = [...(inspectedEffect.colors || ['#EF4444', '#0EA5E9'])];
    if (list.length >= MAX_COLOR_STOPS) return;
    const palette = ['#22C55E', '#A855F7', '#F59E0B', '#EC4899', '#38BDF8'];
    list.push(palette[list.length % palette.length]);
    updateInspectedEffect({ colors: list });
  };

  const handleRemoveLayerColor = (idx) => {
    if (!inspectedEffect) return;
    const list = [...(inspectedEffect.colors || [])];
    if (list.length <= 1) return;
    list.splice(idx, 1);
    updateInspectedEffect({ colors: list });
  };

  const handleAddCarouselLayer = () => {
    const created = rgbSyncEngine.addCarouselLayer();
    if (!created) {
      addToast({ message: `最多支持叠加 ${MAX_EFFECT_LAYERS} 个灯效层`, type: 'warning' });
      return;
    }
    setBackdropSelected(false);
    setSelection({ kind: 'layer', id: created.id });
    setEditingCarouselItemId(created.carousel?.items?.[0]?.id || null);
    setRightTab('resident');
    addToast({ message: '已新增轮播图层（固定框体内按时间轮播多款特效）', type: 'success' });
  };

  const handleAddEffectLayer = () => {
    const preset = NEW_LAYER_PRESETS[newLayerCursorRef.current % NEW_LAYER_PRESETS.length];
    newLayerCursorRef.current += 1;
    const created = rgbSyncEngine.addEffectLayer({
      name: preset.name,
      effectId: preset.effectId,
      blendMode: preset.blendMode,
      opacity: preset.opacity,
      colorMode: 'multi',
      colors: [...preset.colors],
    });
    if (!created) {
      addToast({ message: `最多支持叠加 ${MAX_EFFECT_LAYERS} 个灯效层`, type: 'warning' });
      return;
    }
    setBackdropSelected(false);
    setSelection({ kind: 'layer', id: created.id });
    setRightTab('resident');
  };

  const handleOpenMediaPicker = (targetLayerId = null) => {
    mediaTargetLayerIdRef.current = targetLayerId;
    if (mediaFileInputRef.current) {
      mediaFileInputRef.current.value = '';
      mediaFileInputRef.current.click();
    }
  };

  const handleMediaLayerFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(gif|png|jpe?g|webp)$/i.test(file.name || '')) {
      addToast({ message: '请选择 GIF 动图、PNG、JPG 或 WebP 图片文件', type: 'warning' });
      return;
    }
    const targetId = mediaTargetLayerIdRef.current;
    mediaTargetLayerIdRef.current = null;
    try {
      const asset = await decodeMediaFileToAsset(file);
      const cleanName = String(file.name || '动图图层').replace(/\.[^.]+$/, '').slice(0, 18) || '动图图层';
      const savedToIdb = await saveMediaBlobToStore(asset.id, asset.rawBuffer || file, {
        name: file.name || cleanName,
        type: asset.mimeType || file.type || 'image/gif',
      });
      rgbSyncEngine.registerMediaAsset(asset.id, asset);
      const patch = {
        effectId: 'media',
        mediaId: asset.id,
        mediaName: file.name || cleanName,
        mediaDataUrl: asset.persistDataUrl || '',
        mediaThumbnailUrl: asset.thumbnailUrl || '',
        mediaFrameCount: asset.frameCount,
        mediaPlaying: true,
        mediaPlaybackRate: 1.0,
        mediaFit: 'cover',
        mediaStaticMotion: 'none',
      };
      if (targetId && effectLayers.some((l) => l.id === targetId)) {
        rgbSyncEngine.updateEffectLayer(targetId, patch);
        setBackdropSelected(false);
        setSelection({ kind: 'layer', id: targetId });
        setRightTab('resident');
      } else {
        const created = rgbSyncEngine.addEffectLayer({
          name: cleanName,
          blendMode: 'screen',
          opacity: 92,
          ...patch,
        });
        if (!created) {
          addToast({ message: `最多支持叠加 ${MAX_EFFECT_LAYERS} 个灯效层`, type: 'warning' });
          return;
        }
        setBackdropSelected(false);
        setSelection({ kind: 'layer', id: created.id });
        setRightTab('resident');
      }
      const sizeNote =
        !savedToIdb && !asset.persistDataUrl && Number(file.size || 0) > MEDIA_IDB_MAX_FILE_BYTES
          ? '（超过 30MB 的文件仅在当前会话生效，重启后需重新导入）'
          : '';
      addToast({
        message:
          (asset.frameCount > 1
            ? `已导入动图图层「${cleanName}」（${asset.frameCount} 帧）`
            : `已导入图片图层「${cleanName}」`) + sizeNote,
        type: 'success',
      });
    } catch (err) {
      addToast({
        message: err?.message || '动图或图片解码失败，请更换文件重试',
        type: 'warning',
      });
    }
  };

  const handleDuplicateLayer = (layerId) => {
    const cloned = rgbSyncEngine.duplicateEffectLayer(layerId);
    if (!cloned) {
      addToast({ message: `最多支持叠加 ${MAX_EFFECT_LAYERS} 个灯效层`, type: 'warning' });
      return;
    }
    setBackdropSelected(false);
    setSelection({ kind: 'layer', id: cloned.id });
    setRightTab('resident');
  };

  const startRenameLayer = (layer) => {
    setEditingLayerId(layer.id);
    setEditingLayerName(layer.name || '灯效层');
  };

  const commitRenameLayer = () => {
    if (editingLayerId && editingLayerName.trim()) {
      rgbSyncEngine.updateEffectLayer(editingLayerId, { name: editingLayerName.trim().slice(0, 24) });
    }
    setEditingLayerId(null);
  };

  const handleCreateScene = () => {
    const created = rgbSyncEngine.createScene();
    if (!created) {
      addToast({ message: `画布数量已达上限 (${MAX_CUSTOM_SCENES})`, type: 'warning' });
      return;
    }
    addToast({ message: `已创建画布「${created.name}」`, type: 'success' });
  };

  const startRenameScene = (sc) => {
    setEditingSceneId(sc.id);
    setEditingSceneName(sc.name);
  };

  const commitRenameScene = () => {
    if (editingSceneId && editingSceneName.trim()) {
      rgbSyncEngine.renameScene(editingSceneId, editingSceneName.trim());
    }
    setEditingSceneId(null);
  };

  const handleToggleAllDevices = () => {
    const allOn = snap.devices.length > 0 && snap.devices.every((d) => d.enabled);
    const nextPrefs = { ...(config.devicePrefs || {}) };
    for (const dev of snap.devices) {
      nextPrefs[dev.id] = { ...(nextPrefs[dev.id] || {}), enabled: !allOn };
    }
    rgbSyncEngine.updateConfig({ devicePrefs: nextPrefs });
  };

  if (!open) return null;

  const enabledDevicesCount = snap.devices.filter((d) => d.enabled !== false).length;
  const allDevicesEnabled = snap.devices.length > 0 && enabledDevicesCount === snap.devices.length;
  const currentEffectId = inspectedEffect?.effectId || 'wave';
  const currentEffectMeta =
    RGB_SYNC_EFFECTS.find((e) => e.id === currentEffectId) || RGB_SYNC_EFFECTS[0];
  const visibleEffects =
    effectCategory === 'all'
      ? RGB_SYNC_EFFECTS
      : RGB_SYNC_EFFECTS.filter((e) => e.group === effectCategory);
  const layerColors = Array.isArray(inspectedEffect?.colors) && inspectedEffect.colors.length > 0
    ? inspectedEffect.colors
    : ['#EF4444', '#0EA5E9'];
  const gradientCss =
    layerColors.length === 1
      ? layerColors[0]
      : `linear-gradient(90deg, ${layerColors.join(', ')})`;

  const selectedLabel =
    selection?.kind === 'device'
      ? snap.devices.find((d) => d.id === selection.id)?.name || '设备'
      : selection?.kind === 'keyTriggerRegion'
        ? '按键连击范围'
        : selection?.kind === 'layer'
          ? effectLayers.find((l) => l.id === selection.id)?.name || '灯效层'
          : null;

  const handleUpdateNotifApp = (appId, patch) => {
    const apps = (sceneLighting.notifications?.apps || []).map((app) =>
      app.id === appId ? { ...app, ...patch } : app
    );
    rgbSyncEngine.updateSceneLighting({
      notifications: { ...sceneLighting.notifications, apps },
    });
  };

  return (
    <div
      data-presentation={presentation}
      data-testid="rgb-sync-workspace"
      className="relative z-10 flex-1 min-h-0 flex gap-3.5 px-4 pb-4 pt-2 overflow-visible select-none"
    >
      {/* 隐藏动图/图片图层文件选择器 */}
      <input
        ref={mediaFileInputRef}
        type="file"
        accept="image/gif,image/png,image/jpeg,image/webp,image/*"
        onChange={handleMediaLayerFileChange}
        className="hidden"
      />

      {/* 左侧栏：统一软件玻璃导轨 + 总开关卡片 + 全高度画布图层栈 */}
      <aside
        data-glass="panel"
        className="sidebar af-lg-panel af-squircle !m-0 rounded-[var(--radius-panel)] theme-component-layer !w-[216px] xl:!w-[244px] 2xl:!w-[260px] shrink-0 min-h-0 flex flex-col gap-3 p-3.5 overflow-hidden"
      >
        <div className="af-lg-subcard rounded-[var(--radius-in-panel-12)] p-2.5 bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] space-y-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              data-testid="rgb-sync-back-btn"
              className="w-8 h-8 rounded-[var(--radius-control)] inline-flex items-center justify-center bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-color)] transition-colors cursor-pointer shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
              title="返回上一页"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                神光同步
              </h1>
            </div>
            <Switch
              data-testid="rgb-sync-master-toggle"
              checked={snap.running}
              onChange={(checked) => {
                if (checked) rgbSyncEngine.start();
                else rgbSyncEngine.stop();
              }}
              aria-label="神光同步总开关"
            />
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            同步多台设备与自定义叠层灯效，关闭或卸载插件后自动恢复板载灯光且零后台占用。
          </p>
        </div>

        {/* 全高度画布图层栈（多画布统一迁移至舞台顶部标签栏，消除左右重复） */}
        <div
          data-testid="rgb-sync-layer-bar"
          className="flex-1 min-h-0 flex flex-col rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)] p-2.5 gap-2"
        >
          <div className="flex items-center justify-between shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
              <Layers className="w-3.5 h-3.5 text-[var(--accent-color)]" />
              画布图层
            </span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
              {effectLayers.length}/{MAX_EFFECT_LAYERS}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 shrink-0">
            <button
              type="button"
              data-testid="rgb-sync-add-effect-layer"
              onClick={handleAddEffectLayer}
              disabled={effectLayers.length >= MAX_EFFECT_LAYERS}
              className="h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)]/35 hover:text-[var(--accent-color)] text-[var(--text-primary)] text-[10.5px] font-medium inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45"
              title="新增可叠加程序化灯效层"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span>灯效</span>
            </button>
            <button
              type="button"
              data-testid="rgb-sync-add-carousel-layer"
              onClick={handleAddCarouselLayer}
              disabled={effectLayers.length >= MAX_EFFECT_LAYERS}
              className="h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)]/35 hover:text-[var(--accent-color)] text-[var(--text-primary)] text-[10.5px] font-medium inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45"
              title="新增固定框体内自动轮播多款特效的单图层"
            >
              <Repeat className="w-3 h-3 shrink-0" />
              <span>轮播层</span>
            </button>
            <button
              type="button"
              data-testid="rgb-sync-add-media-layer"
              onClick={() => handleOpenMediaPicker(null)}
              disabled={effectLayers.length >= MAX_EFFECT_LAYERS}
              className="h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)]/35 hover:text-[var(--accent-color)] text-[var(--text-primary)] text-[10.5px] font-medium inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45"
              title="导入 GIF 动图或静态图片作为叠加层"
            >
              <Film className="w-3 h-3 shrink-0" />
              <span>动图</span>
            </button>
          </div>

          {/* 固定顶层：已勾选设备投影层 */}

          {config.soloLayerId && (
            <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-[var(--radius-control)] bg-amber-500/15 border border-amber-500/35 text-[10.5px] text-amber-700 dark:text-amber-300 shrink-0">
              <span className="truncate font-medium">正在独奏预览单层</span>
              <button
                type="button"
                onClick={() => rgbSyncEngine.toggleSoloLayer(null)}
                className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                退出
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-1.5 text-[11px] px-2 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium truncate">
              <Keyboard className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
              <span className="truncate">设备层 (顶层)</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                {enabledDevicesCount}/{snap.devices.length} 台
              </span>
              <button
                type="button"
                onClick={() => handleToggleLayerVisibility('devices')}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                title="显隐设备层"
              >
                {layerVis.devices ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* 可拖拽排序的动效/灯效/底图统一图层栈 */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
            {(() => {
              const clampedBgZ = Math.max(
                0,
                Math.min(effectLayers.length, Number(config.backdropZIndex ?? 0))
              );
              const combined = [];
              for (let i = 0; i < effectLayers.length; i += 1) {
                if (clampedBgZ === i) {
                  combined.push({ kind: 'backdrop', token: '__backdrop__', z: i });
                }
                combined.push({ kind: 'effect', token: effectLayers[i].id, layer: effectLayers[i], z: i });
              }
              if (clampedBgZ >= effectLayers.length) {
                combined.push({ kind: 'backdrop', token: '__backdrop__', z: effectLayers.length });
              }
              return combined.reverse().map((item) => {
                const isDragOver = dragOverLayerToken === item.token && draggingLayerToken !== item.token;
                if (item.kind === 'backdrop') {
                  return (
                    <div
                      key="__backdrop__"
                      draggable
                      onDragStart={() => setDraggingLayerToken('__backdrop__')}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverLayerToken('__backdrop__');
                      }}
                      onDragLeave={() => {
                        if (dragOverLayerToken === '__backdrop__') setDragOverLayerToken(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggingLayerToken && draggingLayerToken !== '__backdrop__') {
                          const targetIdx = effectLayers.findIndex((l) => l.id === draggingLayerToken);
                          if (targetIdx !== -1) rgbSyncEngine.setBackdropZIndex(targetIdx);
                        }
                        setDraggingLayerToken(null);
                        setDragOverLayerToken(null);
                      }}
                      onDragEnd={() => {
                        setDraggingLayerToken(null);
                        setDragOverLayerToken(null);
                      }}
                      onClick={() => setBackdropSelected((v) => !v)}
                      className={`flex items-center justify-between gap-1.5 text-[11px] px-2 py-1.5 rounded-[var(--radius-control)] border cursor-grab active:cursor-grabbing transition-colors ${
                        backdropSelected
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/35 text-[var(--accent-color)]'
                          : 'bg-[var(--surface-card)]/75 border-dashed border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      } ${isDragOver ? 'ring-1 ring-[var(--accent-color)]' : ''}`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate flex-1">
                        <span className="w-6 h-5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] inline-flex items-center justify-center shrink-0">
                          <ImageIcon className="w-3 h-3" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">背景底图层</span>
                          <span className="block text-[9.5px] text-[var(--text-muted)]">
                            {config.backdropImageUrl ? `不透明 ${Number(config.backdropOpacity ?? 72)}%` : '暗场点阵背景'}
                          </span>
                        </span>
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rgbSyncEngine.reorderBackdropLayer('up');
                          }}
                          className="p-0.5 hover:opacity-80 cursor-pointer"
                          title="上移背景层"
                        >
                          <ArrowUp className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rgbSyncEngine.reorderBackdropLayer('down');
                          }}
                          className="p-0.5 hover:opacity-80 cursor-pointer"
                          title="下移背景层"
                        >
                          <ArrowDown className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLayerVisibility('backdrop');
                          }}
                          className="p-0.5 hover:opacity-80 cursor-pointer"
                          title={layerVis.backdrop ? '隐藏背景层' : '显示背景层'}
                        >
                          {layerVis.backdrop ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  );
                }

                const layer = item.layer;
                const selected = selection?.kind === 'layer' && selection.id === layer.id;
                const isEditing = editingLayerId === layer.id;
                const effMeta = RGB_SYNC_EFFECTS.find((e) => e.id === layer.effectId);
                const blendMeta = LAYER_BLEND_OPTIONS.find((b) => b.value === (layer.blendMode || 'screen'));
                const isMedia = layer.effectId === 'media';
                const layerHasCarousel = Boolean(
                  !isMedia &&
                    layer.carousel?.enabled &&
                    Array.isArray(layer.carousel.items) &&
                    layer.carousel.items.length > 0
                );
                const liveCarousel = layerHasCarousel ? carouselLiveMap[layer.id] : null;
                const swatchBg =
                  layer.colorMode === 'rainbow'
                    ? 'linear-gradient(135deg, #FF3B30, #FDE047, #22C55E, #0EA5E9, #A855F7)'
                    : Array.isArray(layer.colors) && layer.colors.length > 1
                      ? `linear-gradient(135deg, ${layer.colors.slice(0, 3).join(',')})`
                      : layer.colors?.[0] || '#0EA5E9';
                const subLabel = isMedia
                  ? layer.mediaFrameCount > 1
                    ? `GIF · ${layer.mediaFrameCount}帧`
                    : '图片层'
                  : layerHasCarousel
                    ? liveCarousel
                      ? `轮播: ${liveCarousel.itemName} (${liveCarousel.index + 1}/${liveCarousel.total})`
                      : `轮播 · ${layer.carousel.items.length}项`
                    : effMeta?.shortLabel || '灯效';

                return (
                  <div
                    key={layer.id}
                    draggable={!isEditing}
                    onDragStart={() => setDraggingLayerToken(layer.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverLayerToken(layer.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverLayerToken === layer.id) setDragOverLayerToken(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingLayerToken === '__backdrop__') {
                        rgbSyncEngine.setBackdropZIndex(item.z + 1);
                      } else if (draggingLayerToken && draggingLayerToken !== layer.id) {
                        rgbSyncEngine.moveEffectLayer(draggingLayerToken, layer.id);
                      }
                      setDraggingLayerToken(null);
                      setDragOverLayerToken(null);
                    }}
                    onDragEnd={() => {
                      setDraggingLayerToken(null);
                      setDragOverLayerToken(null);
                    }}
                    onClick={() => {
                      setBackdropSelected(false);
                      setSelection({ kind: 'layer', id: layer.id });
                      rgbSyncEngine.setActiveLayer(layer.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startRenameLayer(layer);
                    }}
                    className={`group flex items-center justify-between gap-1.5 text-[11px] px-2 py-1.5 rounded-[var(--radius-control)] border cursor-grab active:cursor-grabbing transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/40 text-[var(--text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.06)]'
                        : 'bg-[var(--surface-card)]/90 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-color)]'
                    } ${layer.visible === false ? 'opacity-55' : ''} ${isDragOver ? 'ring-1 ring-[var(--accent-color)]' : ''}`}
                  >
                    {/* 缩略图 / 色带预览块 */}
                    {isMedia && layer.mediaThumbnailUrl ? (
                      <img
                        src={layer.mediaThumbnailUrl}
                        alt=""
                        className="w-7 h-5 rounded-[4px] object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <span
                        className="w-7 h-5 rounded-[4px] border border-black/10 shrink-0 inline-flex items-center justify-center"
                        style={isMedia ? undefined : { background: swatchBg }}
                      >
                        {isMedia && <Film className="w-3 h-3 text-[var(--text-muted)]" />}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          autoFocus
                          value={editingLayerName}
                          onChange={(e) => setEditingLayerName(e.target.value)}
                          onBlur={commitRenameLayer}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRenameLayer();
                            if (e.key === 'Escape') setEditingLayerId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full text-[11px] px-1 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--accent-color)] text-[var(--text-primary)] outline-none"
                        />
                      ) : (
                        <>
                          <span className="block truncate font-medium text-[var(--text-primary)]">
                            {layer.name}
                          </span>
                          <span className="flex items-center gap-1 min-w-0 text-[9.5px] text-[var(--text-muted)] font-mono tabular-nums">
                            {layerHasCarousel && (
                              <span className="px-1 py-0.2 rounded text-[8.5px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-color)] shrink-0 leading-tight font-sans">
                                轮播·{layer.carousel.items.length}
                              </span>
                            )}
                            <span className="truncate">
                              {subLabel} · {blendMeta?.label || '滤色'} · {layer.opacity ?? 100}%
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startRenameLayer(layer);
                          }}
                          className="p-0.5 opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)] cursor-pointer transition-opacity"
                          title="重命名图层"
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          disabled={effectLayers.length >= MAX_EFFECT_LAYERS}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateLayer(layer.id);
                          }}
                          className="p-0.5 opacity-0 group-hover:opacity-100 hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer transition-opacity"
                          title="复制图层"
                        >
                          <Copy className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          data-testid="rgb-sync-solo-layer-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            rgbSyncEngine.toggleSoloLayer(layer.id);
                          }}
                          className={`w-4 h-4 rounded-[4px] text-[9.5px] font-bold inline-flex items-center justify-center cursor-pointer transition-colors ${
                            config.soloLayerId === layer.id
                              ? 'bg-amber-500 text-white'
                              : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                          }`}
                          title={config.soloLayerId === layer.id ? '退出独奏预览' : '独奏预览当前层 (Solo)'}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rgbSyncEngine.updateEffectLayer(layer.id, { visible: layer.visible === false });
                          }}
                          className="p-0.5 hover:opacity-80 cursor-pointer"
                          title={layer.visible === false ? '显示图层' : '隐藏图层'}
                        >
                          {layer.visible === false ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                        {effectLayers.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              rgbSyncEngine.removeEffectLayer(layer.id);
                            }}
                            className="p-0.5 text-rose-500 hover:opacity-80 cursor-pointer"
                            title="删除图层"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>

          {backdropSelected && (
            <div className="px-1 pt-0.5 space-y-1 shrink-0">
              <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                <span>底图不透明度</span>
                <span className="font-mono tabular-nums">{Number(config.backdropOpacity ?? 72)}%</span>
              </div>
              <Slider
                min={0}
                max={100}
                step={1}
                value={Number(config.backdropOpacity ?? 72)}
                onChange={(val) => rgbSyncEngine.updateConfig({ backdropOpacity: Number(val) })}
              />
            </div>
          )}

          <div className="flex items-center gap-1 pt-0.5 shrink-0">
            <input
              ref={bgFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleBackdropFileChange}
              className="hidden"
            />
            <button
              type="button"
              data-testid="rgb-sync-upload-backdrop"
              onClick={() => bgFileInputRef.current?.click()}
              className="flex-1 h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-color)] text-[11px] font-medium text-[var(--text-secondary)] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>{config.backdropImageUrl ? '更换底图' : '导入底图'}</span>
            </button>
            {config.backdropImageUrl && (
              <button
                type="button"
                onClick={() => rgbSyncEngine.updateConfig({ backdropImageUrl: '' })}
                className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-rose-500 inline-flex items-center justify-center cursor-pointer"
                title="清除底图"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div
            data-testid="rgb-sync-share-code-bar"
            className="grid grid-cols-2 gap-1 pt-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="rgb-sync-export-share-btn"
              onClick={handleExportShareCode}
              className="h-6 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title="将当前画布灯效与轮播配置导出为 OFXFX1 离线分享码"
            >
              <Copy className="w-2.5 h-2.5" />
              <span>导出分享码</span>
            </button>
            <button
              type="button"
              data-testid="rgb-sync-import-share-btn"
              onClick={() => {
                setShareImportError('');
                setShareModalOpen(true);
              }}
              className="h-6 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title="粘贴 OFXFX1 离线分享码还原整套灯效图层"
            >
              <Download className="w-2.5 h-2.5" />
              <span>导入分享码</span>
            </button>
          </div>
        </div>
      </aside>

      {/* 中央主舞台：顶部画布标签栏 + 无限 2D 暗场点阵画布 + 底部同步设备托盘 */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-visible">
        {/* 舞台顶部多画布管理栏（唯一画布入口：切换 / 新建 / 内联重命名 / 复制 / 删除） */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-0.5 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <div
              data-testid="rgb-sync-canvas-tabs"
              className="no-scrollbar flex items-center gap-1.5 min-w-0 overflow-x-auto pr-1"
            >
              {scenes.map((sc) => {
                const active = sc.id === config.activeSceneId;
                const isEditing = editingSceneId === sc.id;
                return (
                  <div
                    key={sc.id}
                    onClick={() => !isEditing && rgbSyncEngine.applyScene(sc.id)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startRenameScene(sc);
                    }}
                    className={`h-7 px-2.5 rounded-[var(--radius-pill)] text-[11.5px] font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--border-color)]'
                    }`}
                  >
                    {isEditing ? (
                      <input
                        autoFocus
                        value={editingSceneName}
                        onChange={(e) => setEditingSceneName(e.target.value)}
                        onBlur={commitRenameScene}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRenameScene();
                          if (e.key === 'Escape') setEditingSceneId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-[88px] text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface-card)] text-[var(--text-primary)] outline-none"
                      />
                    ) : (
                      <span className="truncate max-w-[116px]">{sc.name}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              data-testid="rgb-sync-new-scene"
              onClick={handleCreateScene}
              disabled={scenes.length >= MAX_CUSTOM_SCENES}
              className="h-7 px-2.5 rounded-[var(--radius-pill)] bg-[var(--surface-elevated)] border border-dashed border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:border-[var(--accent-color)]/45 inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-45"
              title="新建独立无限画布"
            >
              <Plus className="w-3 h-3" />
              <span>新建画布</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0 relative" ref={canvasCarouselPopoverRef}>
            <button
              type="button"
              data-testid="rgb-sync-canvas-carousel-btn"
              onClick={() => setCanvasCarouselPopoverOpen((v) => !v)}
              className={`h-7 px-2.5 rounded-[var(--radius-pill)] text-[11px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                canvasCarousel.enabled
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                  : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--border-color)]'
              }`}
              title="在多张画布之间按顺序或随机自动平滑轮播"
            >
              {canvasCarousel.enabled && !canvasCarousel.paused ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] animate-pulse shrink-0" />
              ) : (
                <Repeat className="w-3 h-3 shrink-0" />
              )}
              <span>
                {canvasCarouselStatus.countdownSec > 0
                  ? `倒数 ${canvasCarouselStatus.countdownSec}s`
                  : canvasCarousel.enabled
                    ? canvasCarousel.paused
                      ? '画布轮播 · 暂停'
                      : canvasCarouselStatus.waitingForAudio
                        ? '等待音乐'
                        : `轮播中 · ${canvasCarouselStatus.remainingSec}s`
                    : '画布轮播'}
              </span>
            </button>

            {canvasCarouselPopoverOpen && (
              <div
                data-testid="rgb-sync-canvas-carousel-popover"
                className="absolute right-0 top-9 z-40 w-[304px] rounded-[var(--radius-card)] bg-[var(--surface-glass-card,var(--surface-card))] border border-[var(--border-hairline)] shadow-xl p-3 space-y-2.5"
                style={{
                  backdropFilter: 'var(--glass-backdrop, blur(18px))',
                  WebkitBackdropFilter: 'var(--glass-backdrop, blur(18px))',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Repeat className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                    <span className="text-[12px] font-semibold text-[var(--text-primary)]">画布轮播</span>
                    <span className="text-[10px] text-[var(--text-muted)] truncate">多画布自动切换</span>
                  </div>
                  <Switch
                    size="sm"
                    data-testid="rgb-sync-canvas-carousel-toggle"
                    checked={canvasCarousel.enabled}
                    onChange={(checked) => rgbSyncEngine.updateCanvasCarousel({ enabled: checked })}
                    ariaLabel="开启画布轮播"
                  />
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--border-hairline)]">
                  <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
                    {[
                      { id: 'sequence', label: '顺序' },
                      { id: 'shuffle', label: '随机' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => rgbSyncEngine.updateCanvasCarousel({ order: opt.id })}
                        className={`px-2.5 h-6 rounded-[6px] text-[10.5px] font-medium cursor-pointer transition-colors ${
                          canvasCarousel.order === opt.id
                            ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => rgbSyncEngine.updateCanvasCarousel({ paused: !canvasCarousel.paused })}
                      className="h-6 px-2 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] inline-flex items-center gap-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title={canvasCarousel.paused ? '继续轮播' : '暂停轮播'}
                    >
                      {canvasCarousel.paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                      <span>{canvasCarousel.paused ? '继续' : '暂停'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => rgbSyncEngine.advanceCanvasCarousel(1)}
                      disabled={canvasCarouselEligible.length < 2}
                      className="w-6 h-6 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
                      title="立即切换下一张画布"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                      <span>单画布停留</span>
                      <span className="font-mono tabular-nums">{canvasCarousel.intervalSec}s</span>
                    </div>
                    <Slider
                      min={3}
                      max={120}
                      step={1}
                      value={canvasCarousel.intervalSec}
                      onChange={(val) => rgbSyncEngine.updateCanvasCarousel({ intervalSec: Number(val) })}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                      <span>画布淡变</span>
                      <span className="font-mono tabular-nums">{canvasCarousel.transitionSec}s</span>
                    </div>
                    <Slider
                      min={0}
                      max={Math.max(0.4, Math.min(3, Number((canvasCarousel.intervalSec * 0.45).toFixed(1))))}
                      step={0.2}
                      value={canvasCarousel.transitionSec}
                      onChange={(val) => rgbSyncEngine.updateCanvasCarousel({ transitionSec: Number(val) })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-[var(--text-secondary)]">
                      参与轮播的画布 ({canvasCarouselEligible.length}/{scenes.length})
                    </span>
                    {canvasCarousel.sceneIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => rgbSyncEngine.updateCanvasCarousel({ sceneIds: [] })}
                        className="text-[10px] text-[var(--accent-color)] hover:underline cursor-pointer"
                      >
                        全部参与
                      </button>
                    )}
                  </div>
                  <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1 pr-0.5">
                    {scenes.map((sc) => {
                      const included =
                        canvasCarousel.sceneIds.length === 0 || canvasCarousel.sceneIds.includes(sc.id);
                      const isCurrent = sc.id === config.activeSceneId;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => rgbSyncEngine.toggleCanvasCarouselScene(sc.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--radius-control)] border text-left text-[11px] transition-colors cursor-pointer ${
                            included
                              ? 'bg-[var(--accent-soft)]/70 border-[var(--accent-color)]/35 text-[var(--text-primary)]'
                              : 'bg-[var(--surface-elevated)]/60 border-[var(--border-hairline)] text-[var(--text-muted)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center shrink-0 ${
                                included
                                  ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-[var(--accent-text)]'
                                  : 'bg-[var(--surface-card)] border-[var(--border-hairline)]'
                              }`}
                            >
                              {included && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                            </span>
                            <span className="truncate font-medium">{sc.name}</span>
                          </span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[9.5px] font-medium text-[var(--accent-color)] shrink-0">
                              当前
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {canvasCarouselEligible.length < 2 && (
                    <p className="text-[10px] text-amber-600 dark:text-amber-400 leading-snug">
                      至少需要勾选 2 张画布才会自动切换。
                    </p>
                  )}
                </div>

                {/* 音乐节拍联动与 3 秒倒数同步起播 */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-[var(--text-secondary)]">等音乐响起再轮播</span>
                    <Switch
                      size="sm"
                      checked={Boolean(canvasCarousel.waitForAudio)}
                      onChange={(checked) => rgbSyncEngine.updateCanvasCarousel({ waitForAudio: checked })}
                      ariaLabel="等音乐响起再轮播"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-[var(--text-secondary)]">鼓点节拍自动切段</span>
                    <Switch
                      size="sm"
                      checked={Boolean(canvasCarousel.beatAdvance)}
                      onChange={(checked) => rgbSyncEngine.updateCanvasCarousel({ beatAdvance: checked })}
                      ariaLabel="鼓点节拍自动切段"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                      <span>音画延迟校准</span>
                      <button
                        type="button"
                        onClick={() => rgbSyncEngine.updateCanvasCarousel({ audioDelayMs: 0 })}
                        className="font-mono tabular-nums text-[var(--text-primary)] hover:text-[var(--accent-color)] cursor-pointer"
                        title="点击重置为 0ms"
                      >
                        {(canvasCarousel.audioDelayMs || 0) > 0 ? '+' : ''}
                        {canvasCarousel.audioDelayMs || 0}ms
                      </button>
                    </div>
                    <Slider
                      min={-1000}
                      max={1000}
                      step={25}
                      value={canvasCarousel.audioDelayMs || 0}
                      onChange={(val) => rgbSyncEngine.updateCanvasCarousel({ audioDelayMs: Number(val) })}
                    />
                  </div>
                  <button
                    type="button"
                    data-testid="rgb-sync-carousel-countdown-btn"
                    onClick={() => {
                      if (canvasCarouselStatus.countdownSec > 0) {
                        rgbSyncEngine.cancelCanvasCarouselCountdown();
                      } else {
                        rgbSyncEngine.triggerCanvasCarouselSyncStart(3);
                      }
                    }}
                    className={`w-full h-7 rounded-full text-[10.5px] font-medium border cursor-pointer transition-colors ${
                      canvasCarouselStatus.countdownSec > 0
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40'
                        : 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/35 hover:brightness-95'
                    }`}
                  >
                    {canvasCarouselStatus.countdownSec > 0
                      ? `取消倒数 (${canvasCarouselStatus.countdownSec}s)`
                      : '3 秒倒数同步起播'}
                  </button>
                </div>
              </div>
            )}

            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums bg-[var(--surface-elevated)] text-[var(--text-muted)]">
              {scenes.length}/{MAX_CUSTOM_SCENES}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold ${
                snap.running
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-muted)]'
              }`}
            >
              {snap.running ? '推流中' : '待机'}
            </span>
            {activeScene && (
              <>
                <button
                  type="button"
                  onClick={() => startRenameScene(activeScene)}
                  className="w-7 h-7 rounded-[var(--radius-control)] inline-flex items-center justify-center hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  title="重命名当前画布"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={scenes.length >= MAX_CUSTOM_SCENES}
                  onClick={() => {
                    const copy = rgbSyncEngine.duplicateScene(activeScene.id);
                    if (copy) {
                      rgbSyncEngine.applyScene(copy.id);
                      addToast({ message: `已复制画布「${copy.name}」`, type: 'success' });
                    }
                  }}
                  className="w-7 h-7 rounded-[var(--radius-control)] inline-flex items-center justify-center hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                  title="复制当前画布"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      rgbSyncEngine.deleteScene(activeScene.id);
                      addToast({ message: `已删除画布「${activeScene.name}」`, type: 'info' });
                    }}
                    className="w-7 h-7 rounded-[var(--radius-control)] inline-flex items-center justify-center hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    title="删除当前画布"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* 无限 2D 暗场点阵多图层自由变换画布 */}
        <div
          ref={stageBoxRef}
          data-testid="rgb-sync-canvas"
          className="relative flex-1 min-h-[260px] rounded-[var(--radius-card)] overflow-hidden bg-[#111317] border border-white/10 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.28)] outline-none focus:outline-none"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className={`w-full h-full block touch-none outline-none focus:outline-none ${
              isPanning ? 'cursor-grabbing' : spacePressed ? 'cursor-grab' : 'cursor-default'
            }`}
          />

          {canvasCarouselStatus.countdownSec > 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <div className="px-7 py-5 rounded-3xl bg-black/70 backdrop-blur-xl border border-white/15 shadow-2xl flex flex-col items-center gap-1 text-white">
                <span className="text-5xl font-bold font-mono tabular-nums leading-none text-cyan-300">
                  {canvasCarouselStatus.countdownSec}
                </span>
                <span className="text-[11px] text-white/80">多设备同步起播准备中</span>
              </div>
            </div>
          )}

          {/* 右上角深色半透缩放与重置布局控制胶囊 + 真实 GPU 渲染状态徽标 */}
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <div
              data-testid="rgb-gpu-backend-badge"
              className="h-8 px-2.5 rounded-full bg-black/55 backdrop-blur-md border border-white/12 text-white/90 flex items-center gap-1.5 text-[11px] font-medium select-none"
              title={
                gpuBackendInfo.active
                  ? `实时着色器后端: ${gpuBackendInfo.backend.toUpperCase()}${gpuBackendInfo.renderer ? ` (${gpuBackendInfo.renderer})` : ''}`
                  : '当前环境未启用 WebGL，已自动回退到优化 CPU 缓冲渲染'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  gpuBackendInfo.active ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>{gpuBackendInfo.active ? 'GPU 加速' : 'CPU 兼容'}</span>
            </div>
            <div className="h-8 px-2 rounded-full bg-black/55 backdrop-blur-md border border-white/12 text-white flex items-center gap-1.5 text-[11.5px] font-mono tabular-nums">
              <button
                type="button"
                onClick={() => {
                  const box = stageBoxRef.current;
                  const rect = box ? box.getBoundingClientRect() : { width: 800, height: 500 };
                  commitViewport(
                    computeZoomAtCursor({
                      viewport: viewportRef.current,
                      cursorX: rect.width / 2,
                      cursorY: rect.height / 2,
                      viewWidth: rect.width,
                      viewHeight: rect.height,
                      nextZoom: Math.max(INFINITE_CANVAS_MIN_ZOOM, viewportRef.current.zoom / 1.15),
                    }),
                    true
                  );
                }}
                className="w-5 h-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                title="缩小画布 (Alt/Ctrl + 滚轮)"
              >
                -
              </button>
              <span className="min-w-[42px] text-center">{Math.round(viewport.zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => {
                  const box = stageBoxRef.current;
                  const rect = box ? box.getBoundingClientRect() : { width: 800, height: 500 };
                  commitViewport(
                    computeZoomAtCursor({
                      viewport: viewportRef.current,
                      cursorX: rect.width / 2,
                      cursorY: rect.height / 2,
                      viewWidth: rect.width,
                      viewHeight: rect.height,
                      nextZoom: Math.min(INFINITE_CANVAS_MAX_ZOOM, viewportRef.current.zoom * 1.15),
                    }),
                    true
                  );
                }}
                className="w-5 h-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                title="放大画布 (Alt/Ctrl + 滚轮)"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => commitViewport(DEFAULT_CANVAS_VIEWPORT, true)}
                className="px-1.5 h-5 rounded-full hover:bg-white/15 text-[11px] font-sans cursor-pointer"
                title="复位视图缩放与平移 (Alt/Ctrl + 0)"
              >
                复位
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                rgbSyncEngine.resetLayout();
                commitViewport(DEFAULT_CANVAS_VIEWPORT, true);
                addToast({ message: '已重置当前画布设备与灯效层布局', type: 'info' });
              }}
              className="h-8 px-3 rounded-full bg-black/55 backdrop-blur-md border border-white/12 text-white hover:bg-white/20 text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>重置布局</span>
            </button>
          </div>

          {/* 未勾选任何同步设备时的轻量化空态提示 */}
          {enabledDevicesCount === 0 && (
            <div
              data-testid="rgb-sync-empty-devices-hint"
              className="pointer-events-none absolute inset-x-0 bottom-12 flex justify-center px-4"
            >
              <div className="px-3.5 py-1.5 rounded-full bg-black/58 backdrop-blur-md border border-white/15 text-[11.5px] text-white/90 shadow-lg">
                在下方勾选同步设备以加入当前画布调位
              </div>
            </div>
          )}

          {/* 左下角轻量化操作提示胶囊 */}
          <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/48 backdrop-blur-md border border-white/10 text-[10.5px] text-white/75">
            {spacePressed
              ? '抓手模式：按住左键拖动平移无限画布'
              : '空格+拖拽 / 空白处拖拽平移 · Alt/Ctrl+滚轮缩放 · 四角缩放 / 右下角旋转'}
          </div>
        </div>

        {/* 底部可折叠同步设备托盘 */}
        <section
          data-glass="panel"
          className="af-lg-card af-squircle rounded-[var(--radius-card)] theme-component-layer shrink-0 px-3.5 py-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">同步设备</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                已选 {enabledDevicesCount}/{snap.devices.length}
              </span>
              <button
                type="button"
                onClick={handleToggleAllDevices}
                className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border inline-flex items-center justify-center transition-colors ${
                    allDevicesEnabled
                      ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--surface-card)]'
                      : 'border-[var(--border-color)]'
                  }`}
                >
                  {allDevicesEnabled && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                </span>
                <span>全部同步</span>
              </button>
              <button
                type="button"
                data-testid="rgb-sync-openrgb-btn"
                disabled={openRgbBusy}
                onClick={() => handleOpenRgbAction('toggle')}
                className={`h-6 px-2 rounded-full border text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
                  openRgbState.connected
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-400'
                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                }`}
                title="连接本机 OpenRGB SDK Server (127.0.0.1:6742) 以接管主板、内存、显卡、水冷、风扇等设备"
              >
                <Plug className="w-3 h-3" />
                <span>
                  {openRgbBusy
                    ? '连接中...'
                    : openRgbState.connected
                      ? `OpenRGB 已连 · ${openRgbState.controllers.length} 台`
                      : `连接 OpenRGB (:${openRgbPort || 6742})`}
                </span>
              </button>
              <button
                type="button"
                data-testid="rgb-sync-openrgb-guide-btn"
                onClick={() => setRightTab('bridge')}
                className={`h-6 px-2 rounded-full border text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  rightTab === 'bridge'
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/45 text-[var(--accent-color)]'
                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="查看 OpenRGB 连接引导、设备分区与 SMBus 冲突排查"
              >
                <HelpCircle className="w-3 h-3" />
                <span>引导</span>
              </button>
              <label className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSimulatedDevices !== false}
                  onChange={(e) => rgbSyncEngine.updateConfig({ showSimulatedDevices: e.target.checked })}
                  className="accent-[var(--accent-color)]"
                />
                <span>模拟演示外设</span>
              </label>
              <button
                type="button"
                data-testid="rgb-sync-open-calibration-btn"
                onClick={() => setCalibrationOpen(true)}
                className="h-6 px-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                title="颜色校正（预设 / 通道顺序 / 鲜艳度 / R-G-B 增益 / 推纯色）与异步性能设置"
              >
                <Palette className="w-3 h-3 shrink-0" />
                <span>颜色校正</span>
              </button>
              <span className="hidden xl:inline text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                左右拖动卡片调整叠放层级
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTrayOpen((v) => !v)}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span>{trayOpen ? '收起' : '展开'}</span>
              {trayOpen ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronUp className="w-3.5 h-3.5 shrink-0" />}
            </button>
          </div>

          {trayOpen && (
            <div className="mt-2.5 flex items-stretch gap-2.5 overflow-x-auto pt-1 pb-1.5 px-0.5 -mx-0.5">
              {snap.devices.map((dev, devIdx) => {
                const Icon = getDeviceCategoryIcon(dev.category);
                const selected = selection?.kind === 'device' && selection.id === dev.id;
                const hasSideLights = Number(dev.matrix?.sideLightCount || 0) > 0;
                const isDragOver = dragOverDeviceId === dev.id && draggingDeviceId !== dev.id;
                return (
                  <div
                    key={dev.id}
                    draggable
                    data-testid={`rgb-device-card-${dev.id}`}
                    onDragStart={() => setDraggingDeviceId(dev.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverDeviceId(dev.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverDeviceId === dev.id) setDragOverDeviceId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingDeviceId && draggingDeviceId !== dev.id) {
                        rgbSyncEngine.moveDeviceOrder(draggingDeviceId, dev.id);
                      }
                      setDraggingDeviceId(null);
                      setDragOverDeviceId(null);
                    }}
                    onDragEnd={() => {
                      setDraggingDeviceId(null);
                      setDragOverDeviceId(null);
                    }}
                    onClick={() => {
                      if (!dev.enabled) {
                        rgbSyncEngine.updateDevicePref(dev.id, { enabled: true });
                      }
                      setSelection({ kind: 'device', id: dev.id });
                    }}
                    className={`relative w-[116px] shrink-0 rounded-[var(--radius-control)] border p-2 flex flex-col items-center justify-between gap-1 transition-all cursor-grab active:cursor-grabbing ${
                      !dev.enabled
                        ? 'opacity-70 bg-[var(--surface-elevated)]/65 border-dashed border-[var(--border-hairline)] hover:opacity-100 hover:border-[var(--accent-color)]/40'
                        : selected
                          ? 'bg-[var(--surface-card)] border-[var(--text-primary)]/45 ring-1 ring-[var(--text-primary)]/18 shadow-[0_4px_12px_rgba(15,23,42,0.10)]'
                          : 'bg-[var(--surface-elevated)]/90 border-[var(--border-hairline)] shadow-[0_1px_4px_rgba(15,23,42,0.05)] hover:border-[var(--border-color)]'
                    } ${isDragOver ? 'ring-2 ring-[var(--accent-color)]' : ''}`}
                  >
                    {/* 左上角深色圆形同步开关徽章 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const nextEnabled = !dev.enabled;
                        rgbSyncEngine.updateDevicePref(dev.id, { enabled: nextEnabled });
                        if (!nextEnabled && selection?.kind === 'device' && selection.id === dev.id) {
                          setSelection(null);
                        }
                      }}
                      className={`absolute top-1.5 left-1.5 w-4 h-4 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                        dev.enabled
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'bg-[var(--surface-card)] border border-[var(--border-color)] text-transparent'
                      }`}
                      title={dev.enabled ? '暂停同步并移出画布' : '加入同步并显示在画布'}
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    </button>

                    <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5">
                      {dev.enabled ? (
                        <span className="px-1 rounded text-[8.5px] font-mono bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] text-[var(--text-muted)]">
                          L{devIdx + 1}
                        </span>
                      ) : (
                        <span className="px-1 rounded text-[8.5px] bg-[var(--surface-card)]/90 border border-dashed border-[var(--border-hairline)] text-[var(--text-muted)]">
                          未入画布
                        </span>
                      )}
                      {dev.isSimulated ? (
                        <span className="px-1 rounded text-[9px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400">
                          {dev.pluginSource === 'openrgb'
                            ? 'OpenRGB 模拟'
                            : dev.pluginSource === 'razer-chroma'
                              ? 'Chroma 模拟'
                              : dev.pluginSource === 'rgb-network'
                                ? '局域网模拟'
                                : '模拟'}
                        </span>
                      ) : (
                        <span className="px-1 rounded text-[9px] font-semibold bg-emerald-500/15 text-emerald-500">
                          {dev.deviceKey?.startsWith('openrgb:') ? 'PC' : '真机'}
                        </span>
                      )}
                    </span>

                    <div className="mt-4 h-[46px] flex items-center justify-center">
                      <DeviceThumbnail device={dev} />
                    </div>

                    <div className="w-full flex items-center justify-center gap-1 min-w-0">
                      <Icon className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                      <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                        {dev.name}
                      </span>
                    </div>

                    {Array.isArray(dev.gameBadges) && dev.gameBadges.length > 0 && (
                      <div className="flex flex-wrap items-center justify-center gap-1 w-full">
                        {dev.gameBadges.slice(0, 2).map((badge) => (
                          <button
                            key={`${badge.kind}:${badge.id}`}
                            type="button"
                            data-testid={`device-game-badge-${dev.id}-${badge.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (badge.kind === 'safe') {
                                rgbSyncEngine.bindDeviceGameLinkage(dev.id, { safeGame: null });
                              } else {
                                rgbSyncEngine.bindDeviceGameLinkage(dev.id, {
                                  gameId: badge.id,
                                  enabled: false,
                                });
                              }
                              addToast({
                                message: `已从「${dev.name}」解绑「${badge.label}」`,
                                type: 'info',
                              });
                            }}
                            title={`点击解绑「${badge.label}」`}
                            style={{ borderColor: badge.color, color: badge.color }}
                            className="h-4 px-1.5 rounded-full border bg-[var(--surface-card)]/90 text-[9px] font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-80 max-w-full"
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: badge.color }}
                            />
                            <span className="truncate max-w-[72px]">{badge.label}</span>
                            <span className="opacity-65">×</span>
                          </button>
                        ))}
                        {dev.gameBadges.length > 2 && (
                          <span className="text-[9px] text-[var(--text-muted)]">
                            +{dev.gameBadges.length - 2}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-1 w-full">
                      {selected && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={devIdx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              rgbSyncEngine.reorderDevice(dev.id, 'left');
                            }}
                            className="w-4 h-4 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                            title="下移设备图层"
                          >
                            <ArrowLeft className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            disabled={devIdx === snap.devices.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              rgbSyncEngine.reorderDevice(dev.id, 'right');
                            }}
                            className="w-4 h-4 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
                            title="上移设备图层"
                          >
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      )}
                      {hasSideLights && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rgbSyncEngine.updateDevicePref(dev.id, {
                              includeSideLights: dev.includeSideLights === false,
                            });
                          }}
                          className={`text-[9.5px] px-1.5 py-0.5 rounded-full cursor-pointer border ${
                            dev.includeSideLights !== false
                              ? 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                              : 'bg-transparent border-[var(--border-hairline)]/60 text-[var(--text-muted)]'
                          }`}
                        >
                          侧灯: {dev.includeSideLights !== false ? '开' : '关'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* 右侧双标签属性检视器（四边留出充足阴影呼吸空间） */}
      <aside className="w-[288px] xl:w-[324px] 2xl:w-[348px] shrink-0 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden -mx-3 -my-3 px-3 py-3">
        <div
          data-glass="panel"
          className="af-lg-card af-squircle rounded-[var(--radius-card)] theme-component-layer p-3.5 space-y-3.5"
        >
          {/* 顶部分栏切换：常驻 | 场景 | GIF(插件) | AI 创作 | OpenRGB */}
          <SegmentedPill
            size="sm"
            fullWidth
            value={rightTab}
            onChange={setRightTab}
            className="w-full [&>button]:flex-1 [&>button]:px-1.5 [&>button]:text-[10.5px]"
            options={[
              { value: 'resident', label: '常驻' },
              { value: 'scene', label: '场景' },
              ...(isGifLightingPluginEnabled ? [{ value: 'gif', label: 'GIF' }] : []),
              { value: 'ai', label: 'AI 创作' },
              { value: 'bridge', label: 'OpenRGB' },
            ]}
          />

          {rightTab === 'resident' && activeLayer && (
            <div className="space-y-3.5">
              {/* 多灯效层快速参数条 */}
              <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 p-2.5 space-y-2 border border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                    当前层: {activeLayer.name}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => rgbSyncEngine.reorderEffectLayer(activeLayer.id, 'up')}
                      className="p-1 rounded hover:bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="上移图层"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rgbSyncEngine.reorderEffectLayer(activeLayer.id, 'down')}
                      className="p-1 rounded hover:bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="下移图层"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {LAYER_BLEND_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        rgbSyncEngine.updateEffectLayer(activeLayer.id, { blendMode: opt.value })
                      }
                      className={`h-6 rounded-[var(--radius-control)] text-[10px] font-medium transition-colors cursor-pointer truncate px-0.5 ${
                        (activeLayer.blendMode || 'screen') === opt.value
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      title={`混合模式: ${opt.label}`}
                    >
                      {opt.label === '正片叠底' ? '叠底' : opt.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                    <span>图层不透明度</span>
                    <span className="font-mono tabular-nums">{activeLayer.opacity ?? 100}%</span>
                  </div>
                  <Slider
                    min={10}
                    max={100}
                    step={1}
                    value={activeLayer.opacity ?? 100}
                    onChange={(val) =>
                      rgbSyncEngine.updateEffectLayer(activeLayer.id, { opacity: Number(val) })
                    }
                  />
                </div>
              </div>

              {/* 单图层轮播：固定框体与混合属性，仅按时间顺序切换框内特效 */}
              {activeLayer.effectId !== 'media' && (() => {
                const carouselCfg = activeLayer.carousel || {
                  enabled: false,
                  order: 'sequence',
                  transitionSec: 1.0,
                  paused: false,
                  items: [],
                };
                const liveInfo = carouselLiveMap[activeLayer.id];
                const editingIdx = Math.max(
                  0,
                  activeLayerCarouselItems.findIndex((it) => it.id === editingCarouselItem?.id)
                );
                return (
                  <div
                    data-testid="rgb-sync-layer-carousel-card"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Repeat className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                          单图层轮播
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                          固定框内切换
                        </span>
                      </div>
                      <Switch
                        size="sm"
                        data-testid="rgb-sync-layer-carousel-toggle"
                        checked={Boolean(carouselCfg.enabled)}
                        onChange={(checked) => {
                          const next = rgbSyncEngine.updateLayerCarousel(activeLayer.id, { enabled: checked });
                          if (checked && next?.items?.length) {
                            setEditingCarouselItemId(next.items[0].id);
                          }
                        }}
                        ariaLabel="开启单图层轮播"
                      />
                    </div>

                    {carouselCfg.enabled && (
                      <div className="space-y-2 pt-1.5 border-t border-[var(--border-hairline)]">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                            {[
                              { id: 'sequence', label: '顺序' },
                              { id: 'shuffle', label: '随机' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => rgbSyncEngine.updateLayerCarousel(activeLayer.id, { order: opt.id })}
                                className={`px-2 h-5 rounded-[6px] text-[10px] font-medium cursor-pointer transition-colors ${
                                  carouselCfg.order === opt.id
                                    ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                rgbSyncEngine.updateLayerCarousel(activeLayer.id, { paused: !carouselCfg.paused })
                              }
                              className="w-6 h-5 rounded-[6px] bg-[var(--surface-card)] border border-[var(--border-hairline)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                              title={carouselCfg.paused ? '继续轮播' : '暂停轮播'}
                            >
                              {carouselCfg.paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => rgbSyncEngine.advanceLayerCarousel(activeLayer.id, 1)}
                              className="w-6 h-5 rounded-[6px] bg-[var(--surface-card)] border border-[var(--border-hairline)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="切换到下一项"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                            <span>淡变过渡</span>
                            <span className="font-mono tabular-nums">{Number(carouselCfg.transitionSec ?? 1.0)}s</span>
                          </div>
                          <Slider
                            min={0}
                            max={4}
                            step={0.2}
                            value={Number(carouselCfg.transitionSec ?? 1.0)}
                            onChange={(val) =>
                              rgbSyncEngine.updateLayerCarousel(activeLayer.id, { transitionSec: Number(val) })
                            }
                          />
                        </div>

                        <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                          {activeLayerCarouselItems.map((it, idx) => {
                            const selected = editingCarouselItem?.id === it.id;
                            const isPlaying = liveInfo?.itemId === it.id;
                            const swatch =
                              it.colorMode === 'rainbow'
                                ? 'linear-gradient(135deg,#FF3B30,#FDE047,#22C55E,#0EA5E9,#A855F7)'
                                : Array.isArray(it.colors) && it.colors.length > 1
                                  ? `linear-gradient(135deg,${it.colors.slice(0, 3).join(',')})`
                                  : it.colors?.[0] || '#0EA5E9';
                            return (
                              <div
                                key={it.id}
                                onClick={() => setEditingCarouselItemId(it.id)}
                                className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-[var(--radius-control)] border cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/50'
                                    : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/30'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                  <span className="text-[9.5px] font-mono text-[var(--text-muted)] shrink-0 w-4">
                                    #{idx + 1}
                                  </span>
                                  <span
                                    className="w-4 h-3.5 rounded-[3px] border border-black/10 shrink-0"
                                    style={{ background: swatch }}
                                  />
                                  <span className="text-[10.5px] font-medium text-[var(--text-primary)] truncate">
                                    {it.name}
                                  </span>
                                  {isPlaying && (
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                                      title="正在播放"
                                    />
                                  )}
                                </div>
                                <div
                                  className="flex items-center gap-0.5 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="number"
                                    min={2}
                                    max={120}
                                    value={it.durationSec}
                                    onChange={(e) =>
                                      rgbSyncEngine.updateLayerCarouselItem(activeLayer.id, it.id, {
                                        durationSec: Number(e.target.value) || 8,
                                      })
                                    }
                                    className="w-10 h-5 px-1 text-[10px] font-mono text-center rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                                    title="停留时长（秒）"
                                  />
                                  <span className="text-[9.5px] text-[var(--text-muted)] mr-0.5">s</span>
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => rgbSyncEngine.moveLayerCarouselItem(activeLayer.id, it.id, -1)}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                                    title="上移"
                                  >
                                    <ArrowUp className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === activeLayerCarouselItems.length - 1}
                                    onClick={() => rgbSyncEngine.moveLayerCarouselItem(activeLayer.id, it.id, 1)}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                                    title="下移"
                                  >
                                    <ArrowDown className="w-2.5 h-2.5" />
                                  </button>
                                  {activeLayerCarouselItems.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => rgbSyncEngine.removeLayerCarouselItem(activeLayer.id, it.id)}
                                      className="p-0.5 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                      title="移除此项"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          data-testid="rgb-sync-add-carousel-item"
                          disabled={activeLayerCarouselItems.length >= MAX_LAYER_CAROUSEL_ITEMS}
                          onClick={() => {
                            const created = rgbSyncEngine.addLayerCarouselItem(activeLayer.id);
                            if (created) setEditingCarouselItemId(created.id);
                          }}
                          className="w-full h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-dashed border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 hover:text-[var(--accent-color)] text-[10.5px] font-medium text-[var(--text-secondary)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-45"
                        >
                          <Plus className="w-3 h-3" />
                          <span>添加轮播特效 ({activeLayerCarouselItems.length}/{MAX_LAYER_CAROUSEL_ITEMS})</span>
                        </button>

                        {editingCarouselItem && (
                          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)]/70 border border-[var(--accent-color)]/25 text-[10px]">
                            <span className="truncate text-[var(--text-primary)] font-medium">
                              正在编辑第 #{editingIdx + 1} 项：{editingCarouselItem.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                rgbSyncEngine.jumpLayerCarouselToIndex(activeLayer.id, editingIdx, { pause: true })
                              }
                              className="text-[var(--accent-color)] font-semibold hover:underline shrink-0 cursor-pointer"
                            >
                              立即预览此项
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 精简当前特效预览卡 + 宽敞 4 列图库弹窗入口（解放右侧拥挤） */}
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 p-2 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)]">
                  <div
                    className="w-12 h-9 rounded-[8px] border border-white/15 shrink-0 flex items-center justify-center shadow-inner"
                    style={{
                      background:
                        RGB_EFFECT_PREVIEW_GRADIENTS[currentEffectId] ||
                        'linear-gradient(135deg,#00E5FF,#A855F7)',
                    }}
                  >
                    {(() => {
                      const CurIcon = EFFECT_ICON_MAP[currentEffectId] || Sparkles;
                      return <CurIcon className="w-4 h-4 text-white drop-shadow" strokeWidth={2} />;
                    })()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                      {currentEffectMeta.label}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                      {currentEffectMeta.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      data-testid="rgb-sync-favorite-effect-btn"
                      onClick={() => rgbSyncEngine.toggleFavoriteEffect(currentEffectId)}
                      className={`w-6 h-6 rounded-[6px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                        (config.favoriteEffects || []).includes(currentEffectId)
                          ? 'text-amber-500 bg-amber-500/15'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]'
                      }`}
                      title={(config.favoriteEffects || []).includes(currentEffectId) ? '取消收藏' : '收藏此特效'}
                    >
                      <Star
                        className="w-3.5 h-3.5"
                        fill={(config.favoriteEffects || []).includes(currentEffectId) ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCarouselLayer) {
                          const pool = RGB_SYNC_EFFECTS.filter((e) => e.id !== 'media');
                          const idx = Math.max(0, pool.findIndex((e) => e.id === currentEffectId));
                          const picked = pool[(idx - 1 + pool.length) % pool.length];
                          if (picked) updateInspectedEffect({ effectId: picked.id });
                        } else {
                          rgbSyncEngine.stepEffect(activeLayer.id, -1);
                        }
                      }}
                      className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer transition-colors"
                      title="上一款特效"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCarouselLayer) {
                          const pool = RGB_SYNC_EFFECTS.filter((e) => e.id !== 'media');
                          const idx = Math.max(0, pool.findIndex((e) => e.id === currentEffectId));
                          const picked = pool[(idx + 1) % pool.length];
                          if (picked) updateInspectedEffect({ effectId: picked.id });
                        } else {
                          rgbSyncEngine.stepEffect(activeLayer.id, 1);
                        }
                      }}
                      className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer transition-colors"
                      title="下一款特效"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="rgb-sync-random-effect-btn"
                      onClick={() => {
                        if (isCarouselLayer) {
                          const pool = RGB_SYNC_EFFECTS.filter((e) => e.id !== 'media' && e.id !== currentEffectId);
                          const picked = pool[Math.floor(Math.random() * pool.length)];
                          if (picked) {
                            updateInspectedEffect({ effectId: picked.id });
                            addToast({ message: `已随机切换为「${picked.label}」`, type: 'info' });
                          }
                        } else {
                          const picked = rgbSyncEngine.pickRandomEffect(activeLayer.id);
                          if (picked) addToast({ message: `已随机切换为「${picked.label}」`, type: 'info' });
                        }
                      }}
                      className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer transition-colors"
                      title="随机换一款特效"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 单层变换快捷栏（通用：程序化 / 艺术 / 动图 / 自定义着色器） */}
                <div data-testid="rgb-sync-layer-transforms" className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      rgbSyncEngine.updateEffectLayer(activeLayer.id, { flipX: !activeLayer.flipX })
                    }
                    className={`h-7 rounded-[var(--radius-control)] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      activeLayer.flipX
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/45 text-[var(--accent-color)]'
                        : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3 h-3 shrink-0" />
                    <span>左右翻转</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      rgbSyncEngine.updateEffectLayer(activeLayer.id, { flipY: !activeLayer.flipY })
                    }
                    className={`h-7 rounded-[var(--radius-control)] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      activeLayer.flipY
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/45 text-[var(--accent-color)]'
                        : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <FlipVertical2 className="w-3 h-3 shrink-0" />
                    <span>上下翻转</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      rgbSyncEngine.updateEffectLayer(activeLayer.id, { reverseTime: !activeLayer.reverseTime })
                    }
                    className={`h-7 rounded-[var(--radius-control)] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      activeLayer.reverseTime
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/45 text-[var(--accent-color)]'
                        : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Rewind className="w-3 h-3 shrink-0" />
                    <span>倒放</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="rgb-sync-open-gallery-btn"
                  onClick={() => setGalleryOpen(true)}
                  className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--text-primary)] text-[var(--surface-card)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>浏览全部 {RGB_SYNC_EFFECTS.length} 款特效图库</span>
                </button>

                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_EFFECT_IDS.map((eid) => {
                    const eff = RGB_SYNC_EFFECTS.find((item) => item.id === eid);
                    if (!eff) return null;
                    const Icon = EFFECT_ICON_MAP[eff.id] || Sparkles;
                    const active = currentEffectId === eff.id;
                    return (
                      <button
                        key={eff.id}
                        type="button"
                        onClick={() => updateInspectedEffect({ effectId: eff.id })}
                        title={eff.description}
                        className={`h-[46px] rounded-[var(--radius-control)] flex flex-col items-center justify-center gap-0.5 border transition-all cursor-pointer px-1 ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45 shadow-sm'
                            : 'bg-[var(--surface-elevated)]/80 text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="text-[10px] font-medium truncate max-w-full">{eff.shortLabel || eff.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 动图 GIF / 静态图片叠加层专属控制面板 */}
              {currentEffectId === 'media' && (() => {
                const liveAsset = activeLayer.mediaId ? rgbSyncEngine.getMediaAsset(activeLayer.mediaId) : null;
                const frameCount = liveAsset?.frameCount || Number(activeLayer.mediaFrameCount || 0);
                const isMissingMedia = Boolean(
                  activeLayer.mediaId &&
                    !liveAsset &&
                    rgbSyncEngine.isMediaAssetMissing(activeLayer.mediaId)
                );
                return (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2">
                      {isMissingMedia && (
                        <div
                          data-testid="rgb-sync-media-missing-notice"
                          className="rounded-[8px] px-2.5 py-2 bg-amber-500/12 border border-amber-500/35 text-[10.5px] leading-relaxed text-amber-700 dark:text-amber-200"
                        >
                          该旧版动图在升级前未保存源文件缓存。请点击下方「重新导入」选择一次原文件，之后将永久存入本地 IndexedDB，重启不再变黑。
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        {activeLayer.mediaThumbnailUrl ? (
                          <img
                            src={activeLayer.mediaThumbnailUrl}
                            alt=""
                            className="w-11 h-7 rounded-[5px] object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-7 rounded-[5px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                            <Film className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-medium text-[var(--text-primary)] truncate">
                            {activeLayer.mediaName || '尚未导入动图或图片'}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] font-mono">
                            {frameCount > 1
                              ? `GIF 动图 · ${frameCount} 帧`
                              : frameCount === 1
                                ? '静态图片 · 1 帧'
                                : '支持 GIF / PNG / JPG / WebP'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="rgb-sync-media-import-btn"
                          onClick={() => handleOpenMediaPicker(activeLayer.id)}
                          className="flex-1 h-8 rounded-[var(--radius-control)] bg-[var(--text-primary)] text-[var(--surface-card)] hover:opacity-90 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {isMissingMedia
                              ? '重新导入动图 / 图片'
                              : activeLayer.mediaId
                                ? '更换动图 / 图片'
                                : '导入动图 / 图片'}
                          </span>
                        </button>
                        {frameCount > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateEffectLayer(activeLayer.id, {
                                mediaPlaying: activeLayer.mediaPlaying === false,
                              })
                            }
                            className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] inline-flex items-center justify-center hover:bg-[var(--accent-soft)] cursor-pointer"
                            title={activeLayer.mediaPlaying === false ? '继续播放' : '暂停在首帧'}
                          >
                            {activeLayer.mediaPlaying === false ? (
                              <Play className="w-3.5 h-3.5" />
                            ) : (
                              <Pause className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {frameCount > 1 && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                          <span>播放倍速</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {Number(activeLayer.mediaPlaybackRate ?? 1).toFixed(2)}x
                          </span>
                        </div>
                        <Slider
                          min={0.25}
                          max={3.0}
                          step={0.05}
                          value={Number(activeLayer.mediaPlaybackRate ?? 1)}
                          onChange={(val) =>
                            rgbSyncEngine.updateEffectLayer(activeLayer.id, {
                              mediaPlaybackRate: Number(val),
                            })
                          }
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">适配方式</span>
                      <div className="grid grid-cols-3 gap-1">
                        {MEDIA_FIT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateEffectLayer(activeLayer.id, { mediaFit: opt.value })
                            }
                            className={`h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                              (activeLayer.mediaFit || 'cover') === opt.value
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">动态运镜</span>
                      <div className="flex flex-wrap gap-1">
                        {MEDIA_MOTION_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateEffectLayer(activeLayer.id, {
                                mediaStaticMotion: opt.value,
                              })
                            }
                            className={`px-2.5 h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                              (activeLayer.mediaStaticMotion || 'none') === opt.value
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* AI 自创单图层原语动效摘要卡 */}
              {currentEffectId === 'ai-procedural' && (() => {
                const spec = inspectedEffect.proceduralSpec;
                const prims = Array.isArray(spec?.primitives) ? spec.primitives : [];
                const uniqueTypes = [...new Set(prims.map((p) => p.type).filter(Boolean))];
                return (
                  <div
                    data-testid="rgb-sync-procedural-summary"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
                        <Wand2 className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                        AI 自创原语动效
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                        {prims.length > 0 ? `${prims.length} 原语` : '默认极光双波'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(uniqueTypes.length > 0 ? uniqueTypes : ['wave', 'sparkle']).map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded-[5px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10px] font-mono text-[var(--text-secondary)]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAiPromptMode('layer');
                        setAiApplyMode('update-active');
                        setRightTab('ai');
                      }}
                      className="w-full h-7 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer transition-colors"
                    >
                      前往 AI 创作编辑 / 重新生成此层
                    </button>
                  </div>
                );
              })()}

              {/* 自定义特效层专属参数面板 */}
              {currentEffectId === 'custom-shader' && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[var(--text-secondary)]">波形形态</span>
                    <div className="grid grid-cols-3 gap-1">
                      {CUSTOM_SHADER_PATTERNS.map((pat) => (
                        <button
                          key={pat.value}
                          type="button"
                          onClick={() =>
                            updateInspectedEffect({
                              customPattern: pat.value,
                            })
                          }
                          className={`h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                            (inspectedEffect.customPattern || 'linear') === pat.value
                              ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>渐变角度</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {Math.round(Number(inspectedEffect.customAngle ?? 35))} deg
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={360}
                      step={5}
                      value={Number(inspectedEffect.customAngle ?? 35)}
                      onChange={(val) =>
                        updateInspectedEffect({ customAngle: Number(val) })
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>纹理密度</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {Number(inspectedEffect.customScale ?? 1.4).toFixed(1)}x
                      </span>
                    </div>
                    <Slider
                      min={0.5}
                      max={4.0}
                      step={0.1}
                      value={Number(inspectedEffect.customScale ?? 1.4)}
                      onChange={(val) =>
                        updateInspectedEffect({ customScale: Number(val) })
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>边缘柔和度</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {Math.round(Number(inspectedEffect.customSoftness ?? 60))}%
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      value={Number(inspectedEffect.customSoftness ?? 60)}
                      onChange={(val) =>
                        updateInspectedEffect({
                          customSoftness: Number(val),
                        })
                      }
                    />
                  </div>
                </div>
              )}

              {/* 音乐律动 14 种风格 + 系统内录 (WASAPI) / 麦克风双源采集 + 16段频谱 + AGC 灵敏度 */}
              {currentEffectId === 'music' && (
                <div className="space-y-2.5 pt-1 border-t border-[var(--border-hairline)]">
                  <div className="grid grid-cols-5 gap-1">
                    {MUSIC_STYLE_OPTIONS.map((st) => {
                      const active = (inspectedEffect.musicStyle || 'spectrum') === st.value;
                      return (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() =>
                            updateInspectedEffect({ musicStyle: st.value })
                          }
                          className={`h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 16 段实时频谱条（由主绘制循环 rAF 直接更新 transform，零 React 重渲染开销） */}
                  <div
                    data-testid="rgb-sync-audio-meter"
                    className="h-9 px-2 py-1.5 rounded-[var(--radius-control)] bg-[#111317] border border-white/10 flex items-end gap-[3px]"
                  >
                    {Array.from({ length: 16 }).map((_, bi) => (
                      <div
                        key={bi}
                        ref={(el) => {
                          audioMeterBarsRef.current[bi] = el;
                        }}
                        style={{ transform: 'scaleY(0.18)', transformOrigin: 'bottom center' }}
                        className={`flex-1 h-full rounded-[1.5px] transition-none ${
                          snap.realAudioActive
                            ? 'bg-gradient-to-t from-emerald-500 via-cyan-400 to-sky-300'
                            : 'bg-gradient-to-t from-slate-500 via-slate-400 to-slate-200'
                        }`}
                      />
                    ))}
                  </div>

                  {/* 自动音频捕捉卡片（无需每次手动点内录，支持切换跟随系统 / 物理麦克风输入设备） */}
                  <div
                    data-testid="rgb-sync-audio-capture-card"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          音频捕捉
                        </span>
                        <span
                          className={`text-[9.5px] px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                            snap.realAudioActive
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          {snap.realAudioActive
                            ? snap.audioSourceMode === 'mic'
                              ? '自动采集中 · 麦克风'
                              : '自动采集中 · 系统内录'
                            : config.audioCaptureAuto === false
                              ? '已关闭自动采集'
                              : '模拟律动待机'}
                        </span>
                      </div>
                      <Switch
                        size="sm"
                        data-testid="rgb-sync-audio-auto-toggle"
                        checked={config.audioCaptureAuto !== false}
                        onChange={(checked) => {
                          rgbSyncEngine.setAudioCapturePreference({ auto: checked });
                        }}
                        aria-label="自动采集音频"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-[var(--text-secondary)] shrink-0">
                        捕捉设备
                      </span>
                      <button
                        type="button"
                        data-testid="rgb-sync-audio-device-btn"
                        onClick={() => setAudioDeviceModalOpen(true)}
                        className="max-w-[188px] h-7 px-2.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/60 text-[10.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        title="点击切换系统内录或指定麦克风输入设备"
                      >
                        {config.audioCaptureMode === 'mic' ? (
                          <Mic className="w-3 h-3 shrink-0 text-[var(--accent-color)]" />
                        ) : (
                          <Volume2 className="w-3 h-3 shrink-0 text-[var(--accent-color)]" />
                        )}
                        <span className="truncate">
                          {config.audioCaptureDeviceLabel || '默认（跟随系统）'}
                        </span>
                        <ChevronRight className="w-3 h-3 shrink-0 text-[var(--text-muted)]" />
                      </button>
                    </div>

                    {config.audioCaptureAuto !== false && !snap.realAudioActive && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)] text-[10px]">
                        <span className="text-[var(--text-muted)] truncate">
                          {snap.audioCaptureError || '切到桌面端自动开启无感内录，也可立即触发'}
                        </span>
                        <button
                          type="button"
                          disabled={captureBusy}
                          onClick={async () => {
                            setCaptureBusy(true);
                            try {
                              await rgbSyncEngine.retryAutoAudioCapture();
                            } finally {
                              setCaptureBusy(false);
                            }
                          }}
                          className="shrink-0 text-[var(--accent-color)] font-medium hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {snap.audioCaptureError ? '重试采集' : '立即开启'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>音频灵敏度 (AGC)</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {inspectedEffect.musicSensitivity ?? 100}%
                      </span>
                    </div>
                    <Slider
                      min={30}
                      max={220}
                      step={5}
                      value={inspectedEffect.musicSensitivity ?? 100}
                      onChange={(val) =>
                        updateInspectedEffect({
                          musicSensitivity: Number(val),
                        })
                      }
                    />
                  </div>

                  {/* 律动风格三档预设 + 缓动阻尼 */}
                  <div data-testid="rgb-sync-music-profiles" className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                      <span>律动风格</span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {inspectedEffect.musicProfile === 'soft'
                          ? '起伏平缓柔和'
                          : inspectedEffect.musicProfile === 'intense'
                            ? '鼓点冲击更强'
                            : '均衡标准响应'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {MUSIC_PROFILE_OPTIONS.map((prof) => {
                        const active = (inspectedEffect.musicProfile || 'standard') === prof.value;
                        return (
                          <button
                            key={prof.value}
                            type="button"
                            onClick={() =>
                              updateInspectedEffect({
                                musicProfile: prof.value,
                              })
                            }
                            className={`h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {prof.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>缓动阻尼</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {inspectedEffect.musicSmoothing ?? 45}%
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={95}
                      step={5}
                      value={inspectedEffect.musicSmoothing ?? 45}
                      onChange={(val) =>
                        updateInspectedEffect({
                          musicSmoothing: Number(val),
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                      <span>左右声道分离</span>
                      <Switch
                        size="sm"
                        checked={Boolean(inspectedEffect.musicStereoSplit)}
                        onChange={(checked) =>
                          updateInspectedEffect({
                            musicStereoSplit: checked,
                          })
                        }
                        aria-label="左右声道分离"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                      <span>放音乐自动切入</span>
                      <Switch
                        size="sm"
                        checked={Boolean(config.autoMusicSwitch)}
                        onChange={(checked) =>
                          rgbSyncEngine.updateConfig({ autoMusicSwitch: checked })
                        }
                        aria-label="放音乐自动切入"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                        <span>静音底色托底</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={inspectedEffect.musicFloorColor || '#1E3A8A'}
                            onChange={(e) =>
                              updateInspectedEffect({
                                musicFloorColor: e.target.value,
                              })
                            }
                            className="w-4 h-4 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                          />
                          <Switch
                            size="sm"
                            checked={Boolean(inspectedEffect.musicFloorEnabled)}
                            onChange={(checked) =>
                              updateInspectedEffect({
                                musicFloorEnabled: checked,
                              })
                            }
                            aria-label="静音底色托底"
                          />
                        </div>
                      </div>
                      {inspectedEffect.musicFloorEnabled && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px] text-[var(--text-muted)]">
                            <span>底色不透明度</span>
                            <span className="font-mono tabular-nums">
                              {inspectedEffect.musicFloorOpacity ?? 25}%
                            </span>
                          </div>
                          <Slider
                            min={0}
                            max={70}
                            step={5}
                            value={inspectedEffect.musicFloorOpacity ?? 25}
                            onChange={(val) =>
                              updateInspectedEffect({
                                musicFloorOpacity: Number(val),
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 屏幕取样：交互式显示器框选 / 画幅比例锁定 / 多屏切换 */}
              {currentEffectId === 'screen' && (
                <ScreenCropSelector
                  crop={inspectedEffect.screenCrop}
                  screenZone={inspectedEffect.screenZone || 'custom'}
                  displays={displays}
                  selectedDisplayId={selectedDisplayId}
                  realScreenActive={snap.realScreenActive}
                  screenEngineBackend={snap.screenEngineBackend}
                  onChangeCrop={(nextCrop) =>
                    updateInspectedEffect({
                      screenZone: 'custom',
                      screenCrop: normalizeScreenCrop(nextCrop),
                    })
                  }
                  onSelectDisplay={async (dispId) => {
                    const dispIdx = displays.findIndex((d) => d.id === dispId);
                    const target = dispIdx >= 0 ? displays[dispIdx] : null;
                    setSelectedDisplayId(dispId);
                    rgbSyncEngine.setScreenDisplayIndex(
                      Number.isFinite(Number(target?.displayIndex)) ? target.displayIndex : Math.max(0, dispIdx)
                    );
                    await window.electronAPI?.screenSyncSelectDisplay?.(dispId);
                    if (snap.realScreenActive) {
                      try {
                        await rgbSyncEngine.startRealScreenCapture({
                          displayIndex: Number.isFinite(Number(target?.displayIndex))
                            ? target.displayIndex
                            : Math.max(0, dispIdx),
                        });
                      } catch {
                        // 用户取消或切屏失败时保留现状
                      }
                    }
                    if (target) {
                      addToast({ message: `已切换采集屏：${target.name}`, type: 'info' });
                    }
                  }}
                  onRefreshDisplays={refreshDisplays}
                  onToggleCapture={handleToggleScreenCapture}
                />
              )}

              {/* 昼夜时间循环 */}
              {currentEffectId === 'time-cycle' && (
                <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] text-[var(--text-secondary)]">跟随系统时间</span>
                    <Switch
                      checked={inspectedEffect.followSystemTime !== false}
                      onChange={(checked) =>
                        updateInspectedEffect({ followSystemTime: checked })
                      }
                    />
                  </div>
                  {inspectedEffect.followSystemTime === false && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>预览时段</span>
                        <span className="font-mono tabular-nums">{inspectedEffect.previewHour ?? 19}:00</span>
                      </div>
                      <Slider
                        min={0}
                        max={23}
                        step={1}
                        value={inspectedEffect.previewHour ?? 19}
                        onChange={(val) =>
                          updateInspectedEffect({ previewHour: Number(val) })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 灯效配置 */}
              <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {isCarouselLayer && editingCarouselItem
                    ? `灯效配置 · ${editingCarouselItem.name}`
                    : '灯效配置'}
                </h3>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11.5px] text-[var(--text-secondary)]">
                    <span>亮度</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {inspectedEffect.brightness ?? 100}%
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={inspectedEffect.brightness ?? 100}
                    onChange={(val) =>
                      updateInspectedEffect({ brightness: Number(val) })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11.5px] text-[var(--text-secondary)]">
                    <span>饱和度</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {inspectedEffect.saturation ?? 100}%
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={150}
                    step={5}
                    value={inspectedEffect.saturation ?? 100}
                    onChange={(val) =>
                      updateInspectedEffect({ saturation: Number(val) })
                    }
                  />
                </div>

                {currentEffectMeta.supportsSpeed && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px] text-[var(--text-secondary)]">
                      <span>速度</span>
                      <span className="font-mono tabular-nums text-[var(--text-primary)]">
                        {inspectedEffect.speed ?? 3} 档
                      </span>
                    </div>
                    <Slider
                      min={1}
                      max={5}
                      step={1}
                      value={inspectedEffect.speed ?? 3}
                      onChange={(val) =>
                        updateInspectedEffect({ speed: Number(val) })
                      }
                    />
                  </div>
                )}

                {currentEffectMeta.supportsDirection && (
                  <div className="space-y-1.5">
                    <span className="text-[11.5px] text-[var(--text-secondary)]">方向</span>
                    <div className="grid grid-cols-3 gap-1">
                      {DIRECTION_OPTIONS.map((dir) => (
                        <button
                          key={dir.value}
                          type="button"
                          onClick={() =>
                            updateInspectedEffect({ direction: dir.value })
                          }
                          className={`h-7 rounded-[var(--radius-pill)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                            (inspectedEffect.direction || 'right') === dir.value
                              ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {currentEffectMeta.supportsColorMode && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'rainbow', label: '七彩' },
                        { id: 'multi', label: '渐变' },
                        { id: 'solid', label: '单色' },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            updateInspectedEffect({ colorMode: mode.id })
                          }
                          className={`px-3 h-7 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer transition-colors ${
                            (inspectedEffect.colorMode || 'rainbow') === mode.id
                              ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    {/* 多停靠点渐变条 + 颜色 2/7 添加删除 */}
                    {(inspectedEffect.colorMode || 'rainbow') !== 'rainbow' && (
                      <div className="space-y-2">
                        {(inspectedEffect.colorMode || 'multi') === 'multi' && (
                          <div
                            className="h-3.5 rounded-full border border-black/10 relative"
                            style={{ background: gradientCss }}
                          >
                            {layerColors.map((hex, i) => {
                              const pct =
                                layerColors.length === 1 ? 50 : (i / (layerColors.length - 1)) * 100;
                              return (
                                <span
                                  key={`${hex}-${i}`}
                                  style={{ left: `${pct}%`, backgroundColor: hex }}
                                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full border-2 border-white shadow"
                                />
                              );
                            })}
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            颜色 ({layerColors.length}/{MAX_COLOR_STOPS})
                          </span>
                          {(inspectedEffect.colorMode || 'multi') === 'multi' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isCarouselLayer) {
                                    const rev = [...layerColors].reverse();
                                    if (rev.length >= 2) updateInspectedEffect({ colors: rev });
                                  } else {
                                    rgbSyncEngine.reverseLayerColors(activeLayer.id);
                                  }
                                }}
                                disabled={layerColors.length < 2}
                                className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
                                title="反转色标顺序"
                              >
                                反转
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isCarouselLayer) {
                                    updateInspectedEffect({ colors: ['#00E5FF', '#3B82F6', '#A855F7'] });
                                  } else {
                                    rgbSyncEngine.resetLayerColors(activeLayer.id);
                                  }
                                }}
                                className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                title="恢复默认配色"
                              >
                                默认
                              </button>
                              <button
                                type="button"
                                onClick={handleAddLayerColor}
                                disabled={layerColors.length >= MAX_COLOR_STOPS}
                                className="text-[11px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-color)] cursor-pointer disabled:opacity-40"
                              >
                                + 添加
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {(inspectedEffect.colorMode === 'solid' ? layerColors.slice(0, 1) : layerColors).map(
                            (hex, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)]"
                              >
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  颜色{idx + 1}
                                </span>
                                <div className="flex items-center gap-2">
                                  <ColorPickerPopover
                                    compact
                                    color={hex}
                                    onChange={(nextHex) => handleUpdateLayerColor(idx, nextHex)}
                                    testId={`rgb-layer-color-stop-${idx}`}
                                  />
                                  {inspectedEffect.colorMode !== 'solid' && layerColors.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveLayerColor(idx)}
                                      className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                      title="删除色标"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )
                          )}
                        </div>

                        {inspectedEffect.colorMode === 'multi' && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {QUICK_PALETTES.map((pal) => (
                              <button
                                key={pal.label}
                                type="button"
                                onClick={() =>
                                  updateInspectedEffect({
                                    colors: [...pal.colors],
                                  })
                                }
                                className="h-6 px-2 rounded-full bg-[var(--surface-elevated)] text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ background: `linear-gradient(135deg, ${pal.colors.join(',')})` }}
                                />
                                <span>{pal.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 专属 GIF 置顶叠加与混合自定义标签页（插件启用时显示） */}
          {rightTab === 'gif' && isGifLightingPluginEnabled && (() => {
            const keyboardDevices = snap.devices.filter((d) => d && d.category === 'keyboard');
            const selectedCanvasDevice =
              selection?.kind === 'device'
                ? snap.devices.find((d) => d && d.id === selection.id) || null
                : null;
            const activeGifDevice =
              selectedCanvasDevice && selectedCanvasDevice.category === 'keyboard'
                ? selectedCanvasDevice
                : null;
            const gifEnabledKeyboards = keyboardDevices.filter((d) => Boolean(d.gifOverlayEnabled));
            const gifOpts = normalizeGifOverlayOptions(activeGifDevice?.gifOverlayOptions);
            const patchGifOpts = (patch) => {
              if (!activeGifDevice) return;
              rgbSyncEngine.updateDevicePref(activeGifDevice.id, {
                gifOverlayOptions: { ...gifOpts, ...patch },
              });
            };
            const blankPresets = ['#0F172A', '#1E1B4B', '#064E3B', '#3B0764', '#450A0A', '#18181B'];
            return (
              <div className="space-y-3" data-testid="rgb-sync-gif-tab-panel">
                <div className="flex items-start justify-between gap-2 pb-1">
                  <div>
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">GIF 叠加</h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      管理键盘逐键 GIF 置顶层、空白图层处理与混合模式
                    </p>
                  </div>
                  <Film className="w-4 h-4 text-[var(--accent-color)] shrink-0 mt-0.5" strokeWidth={1.75} />
                </div>

                {keyboardDevices.length === 0 ? (
                  <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-4 text-center space-y-1.5">
                    <Keyboard className="w-5 h-5 text-[var(--text-muted)] mx-auto" strokeWidth={1.6} />
                    <div className="text-[11.5px] font-medium text-[var(--text-primary)]">暂无支持 GIF 叠加的键盘</div>
                    <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                      接入兼容键盘或开启底部模拟演示外设后，即可在此配置单设备 GIF 置顶混合参数。
                    </p>
                  </div>
                ) : !activeGifDevice ? (
                  <div
                    data-testid="rgb-sync-gif-select-prompt"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-4 text-center space-y-2.5"
                  >
                    <Keyboard className="w-5 h-5 text-[var(--text-muted)] mx-auto" strokeWidth={1.6} />
                    <div className="space-y-1">
                      <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                        {selectedCanvasDevice
                          ? `当前选中「${selectedCanvasDevice.name}」不是键盘`
                          : '请先在下方「同步设备」选中一台键盘'}
                      </div>
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                        {selectedCanvasDevice
                          ? '请在下方「同步设备」或画布中点击选中一台键盘后再调节 GIF 叠加设置。'
                          : '点击底部「同步设备」卡片或画布中的键盘本体后，即可在此开启并调节该键盘的 GIF 叠加、空白背景融合与混合模式。'}
                      </p>
                    </div>
                    {gifEnabledKeyboards.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5 text-left">
                        <div className="text-[10px] font-medium text-[var(--text-secondary)]">
                          已开启 GIF 的键盘
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {gifEnabledKeyboards.map((dev) => (
                            <button
                              key={dev.id}
                              type="button"
                              onClick={() => {
                                if (!dev.enabled) {
                                  rgbSyncEngine.updateDevicePref(dev.id, { enabled: true });
                                }
                                setSelection({ kind: 'device', id: dev.id });
                              }}
                              className="px-2.5 h-6 rounded-full text-[10.5px] border bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                              <span className="max-w-[140px] truncate">{dev.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* 当前选中键盘总开关与编辑器跳转 */}
                        <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                                {activeGifDevice.name}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                                {activeGifDevice.gifOverlayEnabled
                                  ? `当前源：${activeGifDevice.gifOverlayLabel || '默认预设'}`
                                  : '开启后置顶叠加逐键 GIF（自动解除游戏联动）'}
                              </div>
                            </div>
                            <Switch
                              data-testid={`device-gif-overlay-toggle-${activeGifDevice.id}`}
                              checked={Boolean(activeGifDevice.gifOverlayEnabled)}
                              onChange={(nextEnabled) => {
                                const hadGames =
                                  Array.isArray(activeGifDevice.gameBadges) &&
                                  activeGifDevice.gameBadges.length > 0;
                                if (nextEnabled && !activeGifDevice.isSimulated) {
                                  stopPersistentGifStream(activeGifDevice.deviceKey || activeGifDevice.id, {
                                    skipRelease: false,
                                  });
                                }
                                rgbSyncEngine.updateDevicePref(activeGifDevice.id, {
                                  enabled: nextEnabled ? true : activeGifDevice.enabled,
                                  gifOverlayEnabled: nextEnabled,
                                });
                                addToast({
                                  message: nextEnabled
                                    ? hadGames
                                      ? `已开启「${activeGifDevice.name}」GIF 置顶叠加，并自动解除冲突的游戏联动`
                                      : `已开启「${activeGifDevice.name}」GIF 置顶叠加`
                                    : `已关闭「${activeGifDevice.name}」GIF 置顶叠加`,
                                  type: 'info',
                                });
                              }}
                              aria-label="GIF 置顶叠加开关"
                            />
                          </div>

                          {!activeGifDevice.isSimulated && typeof onOpenDeviceGifEditor === 'function' && (
                            <button
                              type="button"
                              data-testid={`device-gif-edit-btn-${activeGifDevice.id}`}
                              onClick={() => onOpenDeviceGifEditor(activeGifDevice)}
                              className="w-full h-8 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/60 text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>进入 GIF 逐键编辑器</span>
                            </button>
                          )}
                        </div>

                        {/* 混合模式与图层强度 */}
                        <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2.5">
                          <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                            混合模式与图层强度
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {LAYER_BLEND_OPTIONS.map((opt) => {
                              const active = gifOpts.blendMode === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  data-testid={`gif-overlay-blend-${opt.value}`}
                                  onClick={() => patchGifOpts({ blendMode: opt.value })}
                                  className={`h-7 rounded-[7px] text-[10px] border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                                      : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-[var(--text-secondary)]">GIF 不透明度</span>
                              <span className="font-mono text-[var(--text-primary)]">{gifOpts.opacity}%</span>
                            </div>
                            <Slider
                              min={10}
                              max={100}
                              step={1}
                              value={gifOpts.opacity}
                              onChange={(val) => patchGifOpts({ opacity: Number(val) })}
                              aria-label="GIF 不透明度"
                            />
                          </div>

                          <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-[var(--text-secondary)]">播放倍速</span>
                              <span className="font-mono text-[var(--text-primary)]">{gifOpts.playbackRate.toFixed(2)}x</span>
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {[0.5, 1, 1.5, 2].map((rate) => {
                                const active = Math.abs(gifOpts.playbackRate - rate) < 0.02;
                                return (
                                  <button
                                    key={rate}
                                    type="button"
                                    onClick={() => patchGifOpts({ playbackRate: rate })}
                                    className={`h-6 rounded-[6px] text-[10px] border cursor-pointer transition-colors ${
                                      active
                                        ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/60 font-medium'
                                        : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {rate}x
                                  </button>
                                );
                              })}
                            </div>
                            <Slider
                              min={0.25}
                              max={3}
                              step={0.05}
                              value={gifOpts.playbackRate}
                              onChange={(val) => patchGifOpts({ playbackRate: Number(val) })}
                              aria-label="GIF 播放倍速"
                            />
                          </div>
                        </div>

                        {/* 空白图层与底层融合 */}
                        <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2.5">
                          <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                            空白图层与底层融合
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {GIF_BLANK_LAYER_OPTIONS.map((opt) => {
                              const active = gifOpts.blankLayerMode === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  data-testid={`gif-overlay-blank-mode-${opt.value}`}
                                  onClick={() => patchGifOpts({ blankLayerMode: opt.value })}
                                  title={opt.description}
                                  className={`px-2 py-1.5 rounded-[8px] text-left border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/60 text-[var(--text-primary)]'
                                      : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  <div className="text-[10.5px] font-medium">{opt.label}</div>
                                </button>
                              );
                            })}
                          </div>

                          {gifOpts.blankLayerMode === 'custom-color' && (
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[10.5px] text-[var(--text-secondary)]">空白底色</span>
                              <div className="flex items-center gap-1.5">
                                {blankPresets.map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() => patchGifOpts({ blankColor: hex })}
                                    title={hex}
                                    className={`w-4 h-4 rounded-full border cursor-pointer ${
                                      gifOpts.blankColor === hex
                                        ? 'ring-2 ring-[var(--accent-color)] border-white'
                                        : 'border-white/25'
                                    }`}
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          {(gifOpts.blankLayerMode === 'rgb-sync' ||
                            gifOpts.blankLayerMode === 'dim-rgb-sync') && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10.5px]">
                                <span className="text-[var(--text-secondary)]">底层神光亮度</span>
                                <span className="font-mono text-[var(--text-primary)]">{gifOpts.bgBrightness}%</span>
                              </div>
                              <Slider
                                min={10}
                                max={100}
                                step={1}
                                value={gifOpts.bgBrightness}
                                onChange={(val) => patchGifOpts({ bgBrightness: Number(val) })}
                                aria-label="底层神光亮度"
                              />
                            </div>
                          )}

                          <div className="space-y-1 pt-1 border-t border-[var(--border-hairline)]">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-[var(--text-secondary)]">暗底抠图阈值</span>
                              <span className="font-mono text-[var(--text-primary)]">{gifOpts.blankThreshold}</span>
                            </div>
                            <Slider
                              min={0}
                              max={60}
                              step={1}
                              value={gifOpts.blankThreshold}
                              onChange={(val) => patchGifOpts({ blankThreshold: Number(val) })}
                              aria-label="暗底抠图阈值"
                            />
                            <p className="text-[9.5px] text-[var(--text-muted)] leading-relaxed">
                              将 GIF 中亮度不超过该阈值的暗底键位视作空白透明，透出神光背景。
                            </p>
                          </div>
                        </div>

                        {/* 高级自定义 */}
                        <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-2.5 space-y-2.5">
                          <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                            高级自定义
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10.5px] font-medium text-[var(--text-primary)]">
                                反相镂空蒙版
                              </div>
                              <div className="text-[9.5px] text-[var(--text-muted)]">
                                仅在 GIF 绘制区域镂空透出神光底层
                              </div>
                            </div>
                            <Switch
                              data-testid="gif-overlay-invert-mask-toggle"
                              checked={Boolean(gifOpts.invertMask)}
                              onChange={(checked) => patchGifOpts({ invertMask: checked })}
                              aria-label="反相镂空蒙版"
                            />
                          </div>

                          <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                            <div className="text-[10.5px] text-[var(--text-secondary)]">大键空格多灯珠策略</div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {GIF_SPACEBAR_MODE_OPTIONS.map((opt) => {
                                const active = gifOpts.spacebarMode === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => patchGifOpts({ spacebarMode: opt.value })}
                                    className={`h-7 rounded-[7px] text-[10.5px] border cursor-pointer transition-colors ${
                                      active
                                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                                        : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateDevicePref(activeGifDevice.id, {
                                gifOverlayOptions: { ...DEFAULT_GIF_OVERLAY_OPTIONS },
                              })
                            }
                            className="w-full h-7 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>重置默认混合参数</span>
                          </button>
                        </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* 场景灯光标签页（精确对齐参考图 3） */}
          {rightTab === 'scene' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2 pb-1">
                <div>
                  <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">场景灯光</h3>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    在指定互动场景中触发联动光效
                  </p>
                </div>
                <Switch
                  data-testid="rgb-sync-scene-master"
                  checked={Boolean(sceneLighting.enabled)}
                  onChange={(checked) =>
                    rgbSyncEngine.updateSceneLighting({ enabled: checked })
                  }
                />
              </div>

              {/* 卡片 1：按键灯效（支持小调色板单/多色渐变 + 迷你框选区域/起点 + 速度/范围） */}
              {(() => {
                const kt = normalizeKeyTriggerConfig(sceneLighting.keyTrigger);
                const patchKt = (patch) =>
                  rgbSyncEngine.updateSceneLighting({
                    keyTrigger: { ...kt, ...patch },
                  });
                const ktGradCss =
                  kt.colors.length >= 2
                    ? `linear-gradient(90deg, ${kt.colors.join(', ')})`
                    : kt.colors[0] || '#00E5FF';
                const extraPalette = ['#22D3EE', '#A855F7', '#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#FB923C'];
                return (
                  <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">按键灯效</div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">按下按键时触发</div>
                      </div>
                      <Switch
                        checked={Boolean(kt.enabled)}
                        onChange={(checked) => patchKt({ enabled: checked })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {SCENE_KEY_EFFECTS.map((st) => {
                        const active = kt.style === st.id;
                        const StIcon =
                          st.id === 'heartbeat'
                            ? Heart
                            : st.id === 'aurora-touch'
                              ? Sparkles
                              : st.id === 'ghost'
                                ? Layers
                                : Radio;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              rgbSyncEngine.updateSceneLighting({
                                enabled: true,
                                keyTrigger: { ...kt, enabled: true, style: st.id },
                              });
                              rgbSyncEngine.triggerKeyEffect(null, null, st.id);
                            }}
                            className={`h-[52px] rounded-[var(--radius-control)] flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent'
                                : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <StIcon className="w-4 h-4" strokeWidth={1.75} />
                            <span className="text-[11px] font-medium">{st.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'rainbow', label: '七彩' },
                          { id: 'solid', label: '单色' },
                          { id: 'multi', label: '多色' },
                        ].map((cm) => (
                          <button
                            key={cm.id}
                            type="button"
                            onClick={() => patchKt({ colorMode: cm.id })}
                            className={`px-2.5 h-6 rounded-full text-[10.5px] font-medium cursor-pointer ${
                              kt.colorMode === cm.id
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                : 'bg-[var(--surface-card)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {cm.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (kt.originMode === 'keyPosition') {
                            const sampleCodes = ['Escape', 'Delete', 'ControlLeft', 'ControlRight', 'KeyW', 'Space'];
                            const code = sampleCodes[sampleKeyIdxRef.current % sampleCodes.length];
                            sampleKeyIdxRef.current += 1;
                            rgbSyncEngine.triggerKeyEffect(null, null, null, code);
                            return;
                          }
                          rgbSyncEngine.triggerKeyEffect();
                        }}
                        className="px-2.5 h-6 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] text-[10.5px] font-medium cursor-pointer"
                      >
                        试触发
                      </button>
                    </div>

                    {/* 紧凑浮层调色板（单色 / 多色渐变色标增删） */}
                    {kt.colorMode !== 'rainbow' && (
                      <div
                        data-testid="rgb-sync-key-color-editor"
                        className="space-y-2 pt-1.5 border-t border-[var(--border-hairline)]"
                      >
                        {kt.colorMode === 'solid' ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] text-[var(--text-secondary)]">触发颜色</span>
                            <div className="flex items-center gap-1.5">
                              {['#00E5FF', '#A855F7', '#F43F5E', '#22C55E', '#FACC15'].map((sw) => (
                                <button
                                  key={sw}
                                  type="button"
                                  onClick={() => patchKt({ colors: [sw, ...kt.colors.slice(1)] })}
                                  className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                                    kt.colors[0] === sw
                                      ? 'ring-2 ring-[var(--accent-color)] border-white'
                                      : 'border-white/25'
                                  }`}
                                  style={{ backgroundColor: sw }}
                                  aria-label={`触发色 ${sw}`}
                                />
                              ))}
                              <ColorPickerPopover
                                compact
                                color={kt.colors[0]}
                                onChange={(hex) => patchKt({ colors: [hex, ...kt.colors.slice(1)] })}
                                testId="rgb-key-solid-picker"
                              />
                            </div>
                          </div>
                        ) : (
                          <>
                            <div
                              className="h-3 rounded-full border border-black/10 relative"
                              style={{ background: ktGradCss }}
                            >
                              {kt.colors.map((hex, i) => {
                                const pct =
                                  kt.colors.length === 1 ? 50 : (i / (kt.colors.length - 1)) * 100;
                                return (
                                  <span
                                    key={`${hex}-${i}`}
                                    style={{ left: `${pct}%`, backgroundColor: hex }}
                                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow"
                                  />
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10.5px] text-[var(--text-secondary)]">
                                渐变色标 ({kt.colors.length}/{MAX_COLOR_STOPS})
                              </span>
                              <button
                                type="button"
                                disabled={kt.colors.length >= MAX_COLOR_STOPS}
                                onClick={() => {
                                  const nextHex = extraPalette[kt.colors.length % extraPalette.length];
                                  patchKt({ colors: [...kt.colors, nextHex] });
                                }}
                                className="text-[10.5px] font-medium text-[var(--accent-color)] hover:underline cursor-pointer disabled:opacity-40"
                              >
                                + 添加
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {kt.colors.map((hex, idx) => (
                                <div
                                  key={`${idx}-${hex}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)]"
                                >
                                  <ColorPickerPopover
                                    compact
                                    color={hex}
                                    onChange={(nextHex) => {
                                      const nextColors = [...kt.colors];
                                      nextColors[idx] = nextHex;
                                      patchKt({ colors: nextColors });
                                    }}
                                    testId={`rgb-key-multi-stop-${idx}`}
                                  />
                                  {kt.colors.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        patchKt({ colors: kt.colors.filter((_, i) => i !== idx) })
                                      }
                                      className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer p-0.5"
                                      title="删除色标"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* 迷你框选区域与中心触发点调节板 */}
                    <KeyTriggerRegionPad
                      keyTrigger={kt}
                      devices={snap.devices}
                      onChange={patchKt}
                      selectedOnCanvas={selection?.kind === 'keyTriggerRegion'}
                      onSelectOnCanvas={() => setSelection({ kind: 'keyTriggerRegion', id: 'keyTriggerRegion' })}
                    />

                    {/* 按键触发包络：扩散速度 / 扩散范围 / 亮起过渡 / 熄灭拖尾 / 底层压暗 */}
                    <div data-testid="rgb-sync-key-envelope" className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>扩散速度</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {kt.speed.toFixed(1)}x
                          </span>
                        </div>
                        <Slider
                          min={0.4}
                          max={2.5}
                          step={0.1}
                          value={kt.speed}
                          onChange={(val) => patchKt({ speed: Number(val) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>扩散范围</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {kt.radius}%
                          </span>
                        </div>
                        <Slider
                          min={20}
                          max={150}
                          step={5}
                          value={kt.radius}
                          onChange={(val) => patchKt({ radius: Number(val) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>亮起过渡</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {kt.attackSec.toFixed(2)}s
                          </span>
                        </div>
                        <Slider
                          min={0.02}
                          max={0.4}
                          step={0.02}
                          value={kt.attackSec}
                          onChange={(val) => patchKt({ attackSec: Number(val) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>熄灭拖尾</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {kt.releaseSec.toFixed(2)}s
                          </span>
                        </div>
                        <Slider
                          min={0.2}
                          max={2.0}
                          step={0.05}
                          value={kt.releaseSec}
                          onChange={(val) => patchKt({ releaseSec: Number(val) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>触发压暗底层</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {kt.backgroundDim}%
                          </span>
                        </div>
                        <Slider
                          min={0}
                          max={80}
                          step={5}
                          value={kt.backgroundDim}
                          onChange={(val) => patchKt({ backgroundDim: Number(val) })}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 卡片 2：消息通知闪烁提醒（默认闪 2 下，可调次数/速度/时长） */}
              {(() => {
                const notifCfg = normalizeNotificationLightingConfig(sceneLighting.notifications);
                const patchNotif = (patch) =>
                  rgbSyncEngine.updateSceneLighting({
                    notifications: { ...notifCfg, ...patch },
                  });
                return (
                  <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1 text-[12.5px] font-semibold text-[var(--text-primary)]">
                          <Bell className="w-3.5 h-3.5" />
                          <span>消息通知</span>
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">
                          新消息闪烁 {notifCfg.flashCount} 次提醒（点击可预览）
                        </div>
                      </div>
                      <Switch
                        checked={Boolean(notifCfg.enabled)}
                        onChange={(checked) => patchNotif({ enabled: checked })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {(notifCfg.apps || []).map((app) => (
                        <div
                          key={app.id}
                          onClick={() => {
                            rgbSyncEngine.triggerNotificationFlash(app.id);
                            addToast({
                              message: `已预览「${app.label}」通知闪烁 ${notifCfg.flashCount} 次`,
                              type: 'info',
                            });
                          }}
                          className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 cursor-pointer transition-colors"
                        >
                          <span className="text-[11.5px] font-medium text-[var(--text-primary)] truncate">
                            {app.label}
                          </span>
                          <div onClick={(e) => e.stopPropagation()}>
                            <ColorPickerPopover
                              compact
                              color={app.color}
                              onChange={(nextHex) => handleUpdateNotifApp(app.id, { color: nextHex })}
                              testId={`rgb-notif-color-${app.id}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      data-testid="rgb-sync-notif-controls"
                      className="space-y-2 pt-2 border-t border-[var(--border-hairline)]"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10.5px] text-[var(--text-secondary)]">闪烁次数</span>
                        <div className="inline-flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => patchNotif({ flashCount: cnt })}
                              className={`w-7 h-6 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${
                                notifCfg.flashCount === cnt
                                  ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                                  : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {cnt}次
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>闪烁速度</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {notifCfg.flashSpeed.toFixed(1)}x
                          </span>
                        </div>
                        <Slider
                          min={0.5}
                          max={2.5}
                          step={0.1}
                          value={notifCfg.flashSpeed}
                          onChange={(val) => patchNotif({ flashSpeed: Number(val) })}
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>提醒时长</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {notifCfg.flashDuration.toFixed(1)}s
                          </span>
                        </div>
                        <Slider
                          min={0.6}
                          max={5.0}
                          step={0.1}
                          value={notifCfg.flashDuration}
                          onChange={(val) => patchNotif({ flashDuration: Number(val) })}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 卡片 3：久坐提醒 */}
              <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">久坐提醒</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">
                      达到预设时间后波浪光效提醒
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(sceneLighting.sedentary?.enabled)}
                    onChange={(checked) =>
                      rgbSyncEngine.updateSceneLighting({
                        sedentary: { ...sceneLighting.sedentary, enabled: checked },
                      })
                    }
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {SEDENTARY_INTERVALS.map((min) => {
                    const active = (sceneLighting.sedentary?.intervalMin || 60) === min;
                    return (
                      <button
                        key={min}
                        type="button"
                        onClick={() =>
                          rgbSyncEngine.updateSceneLighting({
                            sedentary: { ...sceneLighting.sedentary, intervalMin: min },
                          })
                        }
                        className={`h-8 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                            : 'bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {min}分钟
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span>波浪色</span>
                    <input
                      type="color"
                      value={sceneLighting.sedentary?.color || '#F472B6'}
                      onChange={(e) =>
                        rgbSyncEngine.updateSceneLighting({
                          sedentary: { ...sceneLighting.sedentary, color: e.target.value },
                        })
                      }
                      className="w-5 h-5 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="rgb-sync-test-sedentary"
                    onClick={() => {
                      rgbSyncEngine.triggerSedentaryWave();
                      addToast({ message: '已预览久坐提醒柔和双波浪', type: 'info' });
                    }}
                    className="px-2.5 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] text-[11px] font-medium cursor-pointer"
                  >
                    预览提醒波浪
                  </button>
                </div>
              </div>

              {/* 卡片 3.5：无线外设低电量联动提示 */}
              <div
                data-testid="rgb-sync-low-battery-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      <BatteryLow className="w-3.5 h-3.5 text-amber-500" />
                      <span>低电量联动提示</span>
                    </div>
                    <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                      无线外设电量偏低时叠加橙/红脉冲灯效并发送提醒
                    </p>
                  </div>
                  <Switch
                    checked={sceneLighting.lowBattery?.enabled !== false}
                    onChange={(checked) =>
                      rgbSyncEngine.updateSceneLighting({
                        lowBattery: {
                          ...(sceneLighting.lowBattery || {}),
                          enabled: checked,
                        },
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                    <span>低电阈值</span>
                    <div className="flex items-center gap-1">
                      {LOW_BATTERY_WARN_THRESHOLDS.map((pct) => {
                        const active = (sceneLighting.lowBattery?.warnThreshold ?? 20) === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateSceneLighting({
                                lowBattery: {
                                  ...(sceneLighting.lowBattery || {}),
                                  warnThreshold: pct,
                                },
                              })
                            }
                            className={`px-2 py-0.5 rounded-full text-[10.5px] border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-[var(--accent-text)] font-semibold'
                                : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {pct}%
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                    <span>极低阈值</span>
                    <div className="flex items-center gap-1">
                      {LOW_BATTERY_CRITICAL_THRESHOLDS.map((pct) => {
                        const active = (sceneLighting.lowBattery?.criticalThreshold ?? 10) === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() =>
                              rgbSyncEngine.updateSceneLighting({
                                lowBattery: {
                                  ...(sceneLighting.lowBattery || {}),
                                  criticalThreshold: pct,
                                },
                              })
                            }
                            className={`px-2 py-0.5 rounded-full text-[10.5px] border cursor-pointer transition-colors ${
                              active
                                ? 'bg-red-500 border-red-500 text-white font-semibold'
                                : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {pct}%
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2.5 text-[10.5px] text-[var(--text-secondary)]">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <span>低电色</span>
                      <input
                        type="color"
                        value={sceneLighting.lowBattery?.warnColor || '#F97316'}
                        onChange={(e) =>
                          rgbSyncEngine.updateSceneLighting({
                            lowBattery: {
                              ...(sceneLighting.lowBattery || {}),
                              warnColor: e.target.value,
                            },
                          })
                        }
                        className="w-4 h-4 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <span>警示色</span>
                      <input
                        type="color"
                        value={sceneLighting.lowBattery?.criticalColor || '#EF4444'}
                        onChange={(e) =>
                          rgbSyncEngine.updateSceneLighting({
                            lowBattery: {
                              ...(sceneLighting.lowBattery || {}),
                              criticalColor: e.target.value,
                            },
                          })
                        }
                        className="w-4 h-4 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="rgb-sync-test-low-battery-warn"
                    onClick={() => {
                      rgbSyncEngine.triggerLowBatteryAlert({
                        deviceName: '演示无线外设',
                        percent: sceneLighting.lowBattery?.warnThreshold ?? 20,
                        severity: 'warn',
                        preview: true,
                      });
                      addToast({ message: '已预览低电量橙色呼吸联动灯效', type: 'warning' });
                    }}
                    className="h-7 px-2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 text-[10.5px] font-medium whitespace-nowrap cursor-pointer hover:bg-amber-500/25 transition-colors"
                  >
                    测试低电提醒
                  </button>
                  <button
                    type="button"
                    data-testid="rgb-sync-test-low-battery-critical"
                    onClick={() => {
                      rgbSyncEngine.triggerLowBatteryAlert({
                        deviceName: '演示无线外设',
                        percent: sceneLighting.lowBattery?.criticalThreshold ?? 10,
                        severity: 'critical',
                        preview: true,
                      });
                      addToast({ message: '已预览极低电量红色双心跳警告', type: 'error' });
                    }}
                    className="h-7 px-2 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/25 text-[10.5px] font-medium whitespace-nowrap cursor-pointer hover:bg-red-500/25 transition-colors"
                  >
                    测试极低电警告
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)]">
                  <span className="truncate">
                    {isTrayBatteryPluginEnabled
                      ? '任务栏电量插件已启用，自动监测低电'
                      : '需启用「任务栏电量与低电联动」插件以自动监测'}
                  </span>
                  {!isTrayBatteryPluginEnabled && typeof onEnableTrayBatteryPlugin === 'function' && (
                    <button
                      type="button"
                      onClick={() => onEnableTrayBatteryPlugin()}
                      className="text-[var(--accent-color)] font-semibold whitespace-nowrap shrink-0 hover:underline cursor-pointer"
                    >
                      一键启用
                    </button>
                  )}
                </div>
              </div>

              {/* 卡片 3.5：闲置时钟与无线省电休眠 */}
              {(() => {
                const idleCfg = normalizeIdlePowerConfig(sceneLighting.idlePower);
                const idleRt = snap.idlePowerRuntime || { active: false, action: 'none', reason: 'disabled', idleSeconds: 0, preview: false };
                const patchIdle = (patch) =>
                  rgbSyncEngine.updateSceneLighting({
                    idlePower: { ...idleCfg, ...patch },
                  });
                return (
                  <div
                    data-testid="rgb-sync-idle-power-card"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                          <Clock className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                          <span>闲置时钟与无线省电</span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          离机自动降频息灯或切换表盘时钟
                        </div>
                      </div>
                      <Switch
                        size="sm"
                        data-testid="rgb-sync-idle-power-toggle"
                        checked={idleCfg.enabled}
                        onChange={(checked) => patchIdle({ enabled: checked })}
                        ariaLabel="开启闲置时钟与无线省电"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                        <span>闲置触发时长</span>
                        <span className="font-mono tabular-nums text-[var(--text-muted)]">
                          当前闲置 {idleRt.idleSeconds}s
                        </span>
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {IDLE_TIMEOUT_OPTIONS.map((min) => (
                          <button
                            key={min}
                            type="button"
                            onClick={() => patchIdle({ idleMinutes: min })}
                            className={`h-6 rounded-[6px] text-[10px] font-medium border cursor-pointer transition-colors ${
                              idleCfg.idleMinutes === min
                                ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent'
                                : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {min}分
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {IDLE_ACTION_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchIdle({ action: opt.id })}
                          className={`h-7 rounded-[var(--radius-control)] text-[10.5px] font-medium border cursor-pointer transition-colors ${
                            idleCfg.action === opt.id
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                              : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {idleCfg.action === 'dim-throttle' && (
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>省电亮度</span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {idleCfg.dimBrightnessPct}%
                          </span>
                        </div>
                        <Slider
                          min={5}
                          max={60}
                          step={5}
                          value={idleCfg.dimBrightnessPct}
                          onChange={(val) => patchIdle({ dimBrightnessPct: Number(val) })}
                        />
                      </div>
                    )}

                    {idleCfg.action === 'clock' && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        {[
                          { key: 'clockHourColor', label: '时针' },
                          { key: 'clockMinuteColor', label: '分针' },
                          { key: 'clockSecondColor', label: '秒针' },
                        ].map((item) => (
                          <div key={item.key} className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-secondary)]">
                            <span>{item.label}</span>
                            <ColorPickerPopover
                              compact
                              color={idleCfg[item.key]}
                              onChange={(hex) => patchIdle({ [item.key]: hex })}
                              testId={`rgb-idle-${item.key}`}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                        <span>有线设备保持常亮</span>
                        <Switch
                          size="sm"
                          checked={idleCfg.wiredKeepAwake}
                          onChange={(checked) => patchIdle({ wiredKeepAwake: checked })}
                          ariaLabel="有线设备保持常亮"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                        <span>音乐播放时不休眠</span>
                        <Switch
                          size="sm"
                          checked={idleCfg.pauseIdleOnAudio}
                          onChange={(checked) => patchIdle({ pauseIdleOnAudio: checked })}
                          ariaLabel="音乐播放时不休眠"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="rgb-sync-idle-power-preview-btn"
                      onClick={() => rgbSyncEngine.setIdlePowerPreview(!idleRt.preview)}
                      className={`w-full h-7 rounded-full text-[10.5px] font-medium border cursor-pointer transition-colors ${
                        idleRt.preview
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {idleRt.preview ? '退出待机预览' : '预览待机效果'}
                    </button>
                  </div>
                );
              })()}

              {/* 卡片 4：AI Agent 状态联动（叠加显示，不替换主灯效） */}
              <div
                data-testid="rgb-sync-agent-linkage-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      <Webhook className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>Agent 状态联动</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      跟随 Claude / Codex 任务状态叠层提醒
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(config.agentLinkEnabled)}
                    onChange={(checked) => {
                      rgbSyncEngine.updateConfig({ agentLinkEnabled: checked });
                      if (checked && !mcpStatus.running) {
                        handleToggleMcpServer(true);
                      }
                    }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'working', label: '工作中' },
                    { id: 'waiting', label: '等确认' },
                    { id: 'done', label: '已完成' },
                    { id: 'error', label: '出错' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        rgbSyncEngine.setAgentStatus(st.id, 'preview', true);
                        addToast({ message: `正在预览 Agent「${st.label}」叠加灯效`, type: 'info' });
                      }}
                      className="h-6 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!mcpStatus.agentHooks?.claudeCodeHooksJson}
                    onClick={() =>
                      copyPlainText(
                        mcpStatus.agentHooks?.claudeCodeHooksJson || '',
                        '已复制 Claude Code 状态钩子配置 JSON'
                      )
                    }
                    className="h-6 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-45"
                  >
                    复制 Claude 钩子
                  </button>
                  <button
                    type="button"
                    disabled={!mcpStatus.agentHooks?.curlCommand}
                    onClick={() =>
                      copyPlainText(
                        mcpStatus.agentHooks?.curlCommand || '',
                        '已复制 Curl 状态触发命令'
                      )
                    }
                    className="h-6 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-45"
                  >
                    复制 Curl 命令
                  </button>
                </div>
              </div>

              {/* 卡片 5：游戏安全联动子插件（按需懒加载，停用零端口占用） */}
              {!isGameLinkagePluginEnabled ? (
                <div
                  data-testid="rgb-sync-game-linkage-plugin-gate"
                  className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                        <Gamepad2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        <span>游戏安全联动扩展</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-medium bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                        可选子插件
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--text-secondary)] leading-relaxed">
                      作为神光同步的独立子插件按需加载，不占用核心体积；启用后支持 CS2 / Dota 2 / LOL / 战雷 / Forza 官方零内存遥测与 8 款反作弊安全声光方案，停用即关闭全部监听端口。
                    </p>
                  </div>
                  {typeof onEnableGameLinkagePlugin === 'function' && (
                    <button
                      type="button"
                      data-testid="rgb-sync-enable-game-linkage-plugin-btn"
                      onClick={() => onEnableGameLinkagePlugin()}
                      className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>安装并启用游戏联动子插件</span>
                    </button>
                  )}
                </div>
              ) : (
                <ErrorBoundary
                  variant="card"
                  resetKey={`${isGameLinkagePluginEnabled}-${gameLinkPanelRetryKey}-${rightTab}`}
                  title="游戏安全联动子插件加载异常"
                  onReset={() => setGameLinkPanelRetryKey((k) => k + 1)}
                  onError={(err) => {
                    addToast?.({
                      message: isChunkLoadError(err)
                        ? '游戏联动子插件分包加载失败（若刚覆盖更新 app.asar，请彻底退出托盘后重启软件）'
                        : `游戏联动子插件异常：${err?.message || '未知错误'}`,
                      type: 'error',
                    });
                  }}
                >
                  <React.Suspense
                    fallback={
                      <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 text-[11px] text-[var(--text-muted)] text-center">
                        正在加载游戏安全联动子插件...
                      </div>
                    }
                  >
                    <LazyGameLinkagePanel
                      devices={snap.devices}
                      selectedDeviceId={selection?.kind === 'device' ? selection.id : null}
                      onSelectDevice={(id) => setSelection({ kind: 'device', id })}
                      gameLinkStatus={gameLinkStatus}
                      setGameLinkStatus={setGameLinkStatus}
                      gameLinkBindings={config.gameLinkBindings}
                      gameDemoActive={snap.gameDemoActive}
                      addToast={addToast}
                      copyPlainText={copyPlainText}
                    />
                  </React.Suspense>
                </ErrorBoundary>
              )}
            </div>
          )}
          {rightTab === 'ai' && (
            <div className="space-y-3" data-testid="rgb-sync-ai-panel">
              {/* 卡片 1：AI 灯效提示词工坊与内置灵感样板 */}
              <div
                data-testid="rgb-sync-ai-prompt-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                    AI 灯效提示词工坊
                  </span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">FX v1</span>
                </div>

                <div
                  data-testid="rgb-sync-ai-prompt-mode"
                  className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)]"
                >
                  {[
                    { id: 'layer', label: '单层自创动效' },
                    { id: 'scene', label: '整板多图层' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`rgb-sync-ai-mode-${tab.id}`}
                      onClick={() => {
                        setAiPromptMode(tab.id);
                        setAiApplyMode(tab.id === 'layer' ? 'add' : 'replace');
                      }}
                      className={`h-6 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                        aiPromptMode === tab.id
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                  {aiPromptMode === 'layer'
                    ? '用 10 种声明式原语（波浪/光球/星环/旋涡/爱心/星尘等）从零编写单个动态灯效层，零 JS 脚本风险。'
                    : '复制多叠层规范提示词发给任意 AI，让它为你编排整板多图层配色与光轨，一键导入画布。'}
                </p>
                <input
                  type="text"
                  value={aiStyleHint}
                  onChange={(e) => setAiStyleHint(e.target.value)}
                  placeholder={
                    aiPromptMode === 'layer'
                      ? '描述单个动效（如：双轨青紫光球+脉冲星环）'
                      : '可选风格描述（如：冰川赛博、雨夜霓虹）'
                  }
                  className="w-full h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
                />
                <button
                  type="button"
                  data-testid="rgb-sync-copy-ai-prompt-btn"
                  onClick={() =>
                    aiPromptMode === 'layer'
                      ? copyPlainText(
                          buildRgbSyncLayerAiPrompt(aiStyleHint),
                          '已复制 AI 单层动效提示词（10 种原语规范 + 3 个完整示例）'
                        )
                      : copyPlainText(
                          buildRgbSyncAiPrompt(aiStyleHint),
                          '已复制 AI 多图层灯效提示词，可直接粘贴给任意 AI 生成 JSON'
                        )
                  }
                  className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--text-primary)] text-[var(--surface-card)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {aiPromptMode === 'layer' ? '复制 AI 单层动效提示词' : '复制 AI 多图层提示词'}
                  </span>
                </button>

                <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                  <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                    {aiPromptMode === 'layer'
                      ? '单层自创动效样板（新增单层不覆盖现有层）'
                      : '多图层灵感样板（一键试玩）'}
                  </div>
                  <div className="space-y-1">
                    {aiPromptMode === 'layer'
                      ? AI_SINGLE_LAYER_RECIPES.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`rgb-sync-ai-layer-sample-${item.id}`}
                            onClick={() => {
                              setAiJsonInput(JSON.stringify(item.recipe, null, 2));
                              handleApplyAiRecipeText(item.recipe, 'add');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                                {item.label}
                              </span>
                              <span className="text-[9.5px] font-mono text-[var(--text-muted)]">
                                {item.recipe.layer.proceduralSpec.primitives.length} 原语
                              </span>
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.description}
                            </div>
                          </button>
                        ))
                      : AI_RGB_SYNC_RECIPES.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setAiJsonInput(JSON.stringify(item.recipe, null, 2));
                              handleApplyAiRecipeText(item.recipe, 'replace');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                                {item.label}
                              </span>
                              <span className="text-[9.5px] font-mono text-[var(--text-muted)]">
                                {item.recipe.layers.length} 层
                              </span>
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.description}
                            </div>
                          </button>
                        ))}
                  </div>
                </div>
              </div>

              {/* 卡片 2：粘贴 AI 返回的 JSON 并校验应用 */}
              <div
                data-testid="rgb-sync-ai-import-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                    <Code2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                    导入 AI JSON 配方
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { id: 'update-active', label: '更新当前层' },
                    { id: 'add', label: '新增单层' },
                    { id: 'replace', label: '替换叠层' },
                    { id: 'new-canvas', label: '新建画布' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`rgb-sync-ai-apply-mode-${m.id}`}
                      onClick={() => setAiApplyMode(m.id)}
                      className={`h-6 rounded-[var(--radius-control)] text-[10.5px] font-medium cursor-pointer transition-colors ${
                        aiApplyMode === m.id
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <textarea
                  data-testid="rgb-sync-ai-json-input"
                  rows={5}
                  value={aiJsonInput}
                  onChange={(e) => setAiJsonInput(e.target.value)}
                  placeholder="在此粘贴 AI 返回的 ```json 代码块（支持 OpenFlux FX v1 单层自创动效 rgb-sync-layer 与多叠层 rgb-sync-scene）..."
                  className="w-full p-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)] resize-y"
                />
                <button
                  type="button"
                  data-testid="rgb-sync-apply-ai-json-btn"
                  onClick={() => handleApplyAiRecipeText(aiJsonInput, aiApplyMode)}
                  className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>校验并应用到画布</span>
                </button>

                {aiWarnings.length > 0 && (
                  <div className="rounded-[var(--radius-control)] bg-amber-500/10 border border-amber-500/30 p-2 space-y-0.5 text-[10.5px] text-amber-600 dark:text-amber-400">
                    {aiWarnings.map((w, idx) => (
                      <div key={idx}>{w}</div>
                    ))}
                  </div>
                )}

                {aiErrors.length > 0 && (
                  <div className="rounded-[var(--radius-control)] bg-rose-500/10 border border-rose-500/30 p-2 space-y-1.5">
                    <div className="space-y-0.5 text-[10.5px] text-rose-600 dark:text-rose-400 leading-relaxed">
                      {aiErrors.map((err, idx) => (
                        <div key={idx}>- {err}</div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyPlainText(
                          `导入 OpenFlux Hub 时校验未通过，请逐条修复并重新输出一个合法的 \`\`\`json 代码块：\n${aiErrors.map((e) => `- ${e}`).join('\n')}`,
                          '已复制报错信息，可直接发回 AI 自动修复'
                        )
                      }
                      className="w-full h-6 rounded bg-[var(--surface-card)] border border-rose-500/30 text-[10px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      复制报错发给 AI 修复
                    </button>
                  </div>
                )}
              </div>

              {/* 卡片 3：本地 MCP Server 接入外部 Agent */}
              <div
                data-testid="rgb-sync-mcp-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      <Bot className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                      <span>外部 Agent / MCP 直控</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                      {mcpStatus.running
                        ? `运行中 · ${mcpStatus.host}:${mcpStatus.port} · ${mcpStatus.toolCount || 11} 工具`
                        : mcpStatus.available === false
                          ? '桌面客户端内可开启'
                          : '已关闭（仅监听 127.0.0.1）'}
                    </div>
                  </div>
                  <Switch
                    data-testid="rgb-sync-mcp-toggle"
                    checked={Boolean(mcpStatus.running)}
                    disabled={mcpBusy || mcpStatus.available === false}
                    onChange={handleToggleMcpServer}
                    aria-label="开启本地 MCP 服务"
                  />
                </div>

                <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                  与「软件设置 -&gt; AI 与 MCP」共享同一本地回环服务；开启后，Antigravity / Codex / Cursor / Claude / DeepSeek 客户端等 Agent 可直接调节键盘配色、神光同步叠层与 GIF 逐键像素帧。
                </p>

                {typeof onOpenMcpSettings === 'function' && (
                  <button
                    type="button"
                    data-testid="rgb-sync-open-mcp-settings-btn"
                    onClick={() => onOpenMcpSettings()}
                    className="w-full h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Bot className="w-3 h-3 text-[var(--accent-color)] shrink-0" />
                    <span>管理全部 MCP 厂商设置</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="rgb-sync-copy-mcp-ai-prompt-btn"
                  onClick={() => {
                    const fallbackPrompt = [
                      '请帮我把本地运行的 OpenFlux Hub 灯光 MCP 服务接入你当前的 MCP 配置中，并在接入完成后调用 get_lighting_state 验证连通性。',
                      '',
                      '监听地址：http://127.0.0.1:17420/mcp（严格仅本机回环）',
                      '完整配置说明与工具清单见云端文档：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md',
                      'OpenFlux FX v1 灯效提示词规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md',
                      '（请在 OpenFlux Hub 客户端「神光同步 -> AI 创作」开启 MCP 服务后再复制带真实 Token 的提示词）',
                    ].join('\n');
                    copyPlainText(
                      mcpStatus.aiSetupPrompt || fallbackPrompt,
                      mcpStatus.aiSetupPrompt
                        ? '已复制 AI 自动接入 MCP 提示词（含本机地址、Token 与配置 JSON）'
                        : '已复制 MCP 接入提示词模板（请在客户端开启 MCP 后重复制以填入真实 Token）'
                    );
                  }}
                  className="w-full h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11px] font-semibold hover:opacity-92 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>一键复制发给 AI（自动接入 MCP）</span>
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="rgb-sync-copy-mcp-http-btn"
                    disabled={!mcpStatus.httpConfigJson}
                    onClick={() =>
                      copyPlainText(
                        mcpStatus.httpConfigJson,
                        '已复制 HTTP MCP 配置 JSON（含 Bearer Token）'
                      )
                    }
                    className="h-7 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <Copy className="w-3 h-3" />
                    <span>复制 HTTP 配置</span>
                  </button>
                  <button
                    type="button"
                    data-testid="rgb-sync-copy-mcp-stdio-btn"
                    disabled={!mcpStatus.stdioConfigJson}
                    onClick={() =>
                      copyPlainText(
                        mcpStatus.stdioConfigJson,
                        '已复制 Stdio MCP 配置 JSON（自动指向本地代理脚本）'
                      )
                    }
                    className="h-7 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <Terminal className="w-3 h-3" />
                    <span>复制 Stdio 配置</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                  <span>严格回环鉴权保护</span>
                  <button
                    type="button"
                    disabled={mcpBusy || mcpStatus.available === false}
                    onClick={handleRotateMcpToken}
                    className="hover:text-[var(--accent-color)] cursor-pointer disabled:opacity-45"
                  >
                    重置密钥
                  </button>
                </div>

                {Array.isArray(mcpStatus.recentCalls) && mcpStatus.recentCalls.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-[var(--border-hairline)] max-h-[84px] overflow-y-auto custom-scrollbar">
                    {mcpStatus.recentCalls.slice(0, 4).map((call, idx) => (
                      <div
                        key={`${call.at}-${idx}`}
                        className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--text-muted)]"
                      >
                        <span className="truncate text-[var(--text-secondary)]">{call.tool}</span>
                        <span className={call.ok ? 'text-emerald-500 shrink-0' : 'text-rose-500 shrink-0'}>
                          {call.ok ? 'OK' : 'ERR'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {rightTab === 'bridge' && !isOpenRgbPluginEnabled && (
            <div
              data-testid="rgb-sync-openrgb-plugin-gate"
              className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3.5 space-y-3"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
                  <Plug className="w-4 h-4 text-[var(--accent-color)]" />
                  <span>OpenRGB 机箱神光桥接</span>
                </div>
                <span className="inline-block ml-1.5 px-1.5 py-0.5 rounded text-[9.5px] font-medium bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                  可选插件
                </span>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed pt-1">
                  软件本体保持纯空壳，绝不内置任何 OpenRGB 二进制。启用该独立插件后，可自动检索并连接电脑已有 OpenRGB，或按需从官网链接拉取便携版至软件同目录（extensions-runtime/openrgb），并在扩展中心随时开关、更新或删除。
                </p>
              </div>
              {typeof onEnableOpenRgbPlugin === 'function' && (
                <button
                  type="button"
                  data-testid="rgb-sync-enable-openrgb-plugin-btn"
                  onClick={() => onEnableOpenRgbPlugin()}
                  className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity"
                >
                  <Plug className="w-3.5 h-3.5" />
                  <span>安装并启用 OpenRGB 插件</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleOpenRgbAction('open-official')}
                className="w-full h-7 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>先了解 OpenRGB 官网</span>
              </button>
            </div>
          )}

          {rightTab === 'bridge' && isOpenRgbPluginEnabled && (
            <div className="space-y-3" data-testid="rgb-sync-openrgb-guide-card">
              {/* 状态与回环连接卡片 */}
              <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                        openRgbHint.status === 'connected'
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)]'
                          : openRgbHint.status === 'error' || openRgbHint.status === 'connected_empty'
                            ? 'bg-amber-500'
                            : 'bg-[var(--text-muted)]/50'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[var(--text-primary)] leading-snug">
                        {openRgbHint.headline}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                        {openRgbHint.detail}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-0.5">
                  <div className="flex-1 h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                    <span>127.0.0.1</span>
                    <span className="text-[9.5px] text-[var(--text-muted)]/80">仅回环</span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={openRgbPort}
                    onChange={(e) => setOpenRgbPort(e.target.value)}
                    disabled={openRgbBusy || openRgbState.connected}
                    aria-label="OpenRGB SDK 端口"
                    className="w-[74px] h-8 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11.5px] font-mono text-[var(--text-primary)] text-center outline-none focus:border-[var(--accent-color)] disabled:opacity-55"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="rgb-sync-openrgb-retry-btn"
                    disabled={openRgbBusy}
                    onClick={() => handleOpenRgbAction('connect')}
                    className="flex-1 h-8 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${openRgbBusy ? 'animate-spin' : ''}`} />
                    <span>
                      {openRgbBusy
                        ? '连接中...'
                        : openRgbState.connected
                          ? '重新扫描'
                          : '连接 / 重试'}
                    </span>
                  </button>
                  {openRgbState.connected && (
                    <button
                      type="button"
                      disabled={openRgbBusy}
                      onClick={() => handleOpenRgbAction('disconnect')}
                      className="h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11.5px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      断开
                    </button>
                  )}
                </div>
              </div>

              {/* OpenRGB 运行环境探测、一键下载与自动启动卡片 */}
              {(() => {
                const env = openRgbState.env || {};
                const dl = env.downloadState || {};
                const isDownloading = dl.phase === 'downloading' || dl.phase === 'extracting';
                const recVer = env.recommendedVersion || '1.1';
                const sourceBadge = env.installed
                  ? env.source === 'managed'
                    ? env.storageLocation === 'appdata'
                      ? `已就绪 · 旧目录${env.installedVersion ? ` v${env.installedVersion}` : ''}`
                      : `已就绪 · 同目录${env.installedVersion ? ` v${env.installedVersion}` : ''}`
                    : env.source === 'custom'
                      ? '已就绪 · 本机关联'
                      : '已就绪 · 本机已装'
                  : `未安装 · 官方 v${recVer}`;
                const dlMb = (Number(dl.downloadedBytes || 0) / (1024 * 1024)).toFixed(1);
                const totalMb =
                  Number(dl.totalBytes || 0) > 0
                    ? (Number(dl.totalBytes) / (1024 * 1024)).toFixed(1)
                    : '22.0';
                return (
                  <div
                    data-testid="rgb-sync-openrgb-runtime-card"
                    className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        OpenRGB 运行环境
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium shrink-0 ${
                          env.installed
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sourceBadge}
                      </span>
                    </div>

                    {isDownloading && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px] text-[var(--text-secondary)]">
                          <span>
                            {dl.phase === 'extracting'
                              ? '正在解压安装 OpenRGB...'
                              : `正在下载官方 v${dl.version || recVer}`}
                          </span>
                          <span className="font-mono tabular-nums">
                            {dl.phase === 'extracting' ? '95%' : `${dl.percent || 0}% (${dlMb}/${totalMb} MB)`}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--surface-card)] overflow-hidden border border-[var(--border-hairline)]">
                          <div
                            className="h-full bg-[var(--accent-color)] transition-all duration-150"
                            style={{ width: `${Math.max(4, Math.min(100, dl.phase === 'extracting' ? 95 : dl.percent || 0))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {!env.installed ? (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          data-testid="rgb-sync-openrgb-download-btn"
                          disabled={openRgbBusy || isDownloading}
                          onClick={() => handleOpenRgbAction('download')}
                          className="w-full h-8 px-3 rounded-[var(--radius-control)] bg-[var(--text-primary)] text-[var(--surface-card)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92 transition-opacity disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="whitespace-nowrap">
                            {isDownloading
                              ? '正在下载安装...'
                              : `一键下载安装 v${recVer} (~22 MB)`}
                          </span>
                        </button>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-testid="rgb-sync-openrgb-pick-btn"
                            disabled={openRgbBusy || isDownloading}
                            onClick={() => handleOpenRgbAction('pick')}
                            className="h-7 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>指定已有程序</span>
                          </button>
                          <button
                            type="button"
                            data-testid="rgb-sync-openrgb-official-btn"
                            onClick={() => handleOpenRgbAction('open-official')}
                            className="h-7 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>打开官网下载</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                          <span
                            className="text-[10px] font-mono text-[var(--text-muted)] truncate flex-1"
                            title={env.exePath || ''}
                          >
                            {env.exePath || 'OpenRGB.exe'}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenRgbAction('open-folder')}
                              className="p-1 rounded hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="打开安装目录"
                            >
                              <FolderOpen className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenRgbAction('pick')}
                              className="p-1 rounded hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="更换 OpenRGB.exe 路径"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-testid="rgb-sync-openrgb-launch-btn"
                            disabled={openRgbBusy || isDownloading}
                            onClick={() => handleOpenRgbAction('launch')}
                            className="h-8 px-2 rounded-[var(--radius-control)] bg-[var(--text-primary)] text-[var(--surface-card)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-92 disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" />
                            <span>启动服务并连接</span>
                          </button>
                          <button
                            type="button"
                            data-testid="rgb-sync-openrgb-launch-admin-btn"
                            disabled={openRgbBusy || isDownloading}
                            onClick={() => handleOpenRgbAction('launch-admin')}
                            className="h-8 px-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/40 text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            title="首次扫描主板与内存 SMBus/I2C 时建议以管理员权限启动"
                          >
                            <Shield className="w-3 h-3 text-amber-500" />
                            <span>管理员启动</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-0.5 text-[10.5px] gap-2 flex-wrap">
                          <button
                            type="button"
                            disabled={openRgbBusy || isDownloading}
                            onClick={() => handleOpenRgbAction('download')}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-color)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                          >
                            <Download className="w-2.5 h-2.5" />
                            <span>更新/重下 v{recVer}</span>
                          </button>
                          {(env.source === 'managed' || env.source === 'custom') && (
                            <button
                              type="button"
                              data-testid="rgb-sync-openrgb-remove-btn"
                              disabled={openRgbBusy || isDownloading}
                              onClick={() =>
                                handleOpenRgbAction(env.source === 'custom' ? 'unlink' : 'remove')
                              }
                              className="text-rose-500/85 hover:text-rose-500 inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              <span>{env.source === 'custom' ? '取消关联' : '删除运行包'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenRgbAction('open-official')}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-color)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            <span>打开官网</span>
                          </button>
                        </div>
                        <p className="text-[9.5px] text-[var(--text-muted)] leading-snug">
                          软件本体零内置，官方便携包默认按需拉取至软件同目录（extensions-runtime/openrgb）。
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 已发现控制器与分区列表 / 3 步快速开始 */}
              <div
                data-testid="rgb-sync-openrgb-controllers"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    {openRgbState.controllers.length > 0
                      ? `已枚举硬件 (${openRgbState.controllers.length})`
                      : '3 步接入机箱硬件'}
                  </span>
                  {openRgbState.controllers.length > 0 && (
                    <span className="text-[10px] text-[var(--text-muted)]">点击在画布选中</span>
                  )}
                </div>

                {openRgbState.controllers.length > 0 ? (
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto custom-scrollbar pr-0.5">
                    {openRgbState.controllers.map((ctrl) => {
                      const devKey = `openrgb:${ctrl.index}`;
                      const Icon = getDeviceCategoryIcon(ctrl.category);
                      const isSel = selection?.kind === 'device' && selection.id === devKey;
                      return (
                        <button
                          key={devKey}
                          type="button"
                          onClick={() => setSelection({ kind: 'device', id: devKey })}
                          className={`w-full text-left p-2 rounded-[var(--radius-control)] border transition-colors cursor-pointer space-y-1.5 ${
                            isSel
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/45'
                              : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <Icon className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                              <span className="text-[11.5px] font-medium text-[var(--text-primary)] truncate">
                                {ctrl.name}
                              </span>
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[9.5px] font-medium text-[var(--text-secondary)] shrink-0">
                              {ctrl.typeLabel || 'RGB'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                            <span className="truncate">{ctrl.vendor || 'OpenRGB'} · {ctrl.ledCount} LED</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium shrink-0 ${
                                ctrl.directModeSupported
                                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {ctrl.directModeSupported ? 'Direct' : 'Custom'}
                            </span>
                          </div>
                          {Array.isArray(ctrl.zones) && ctrl.zones.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {ctrl.zones.map((z, zIdx) => (
                                <span
                                  key={`${devKey}-z-${zIdx}`}
                                  className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[9.5px] font-mono text-[var(--text-secondary)]"
                                >
                                  {z.name} · {z.ledCount}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <ol className="space-y-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed list-decimal list-inside">
                    <li>安装并启动 OpenRGB（Windows 建议首次以管理员身份运行）。</li>
                    <li>切到「SDK Server」标签页，保持 127.0.0.1:6742 并点击 Start Server。</li>
                    <li>点击上方「连接 / 重试」，主板、内存、显卡、水冷与风扇将自动加入 2D 画布。</li>
                  </ol>
                )}
              </div>

              {/* SMBus / I2C 冲突排查卡片 */}
              <div
                data-testid="rgb-sync-openrgb-conflict-tips"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>常见冲突与排查建议</span>
                </div>
                <div className="space-y-2">
                  {openRgbHint.conflictTips.map((tip) => (
                    <div
                      key={tip.id}
                      className="rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-2 space-y-0.5"
                    >
                      <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                        {tip.title}
                      </div>
                      <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
                        {tip.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 生态扩展桥接：雷蛇 Chroma REST 与局域网灯具 DDP / E1.31 / Govee / Yeelight */}
          {rightTab === 'bridge' && (
            <div className="space-y-3 mt-3 pt-3 border-t border-[var(--border-hairline)]">
              {/* Razer Chroma REST 本机桥接 */}
              <div
                data-testid="rgb-sync-razer-chroma-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          chromaState.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/45'
                        }`}
                      />
                      <span>雷蛇 Chroma 灯光桥接</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      仅连接本机 {RAZER_CHROMA_DEFAULT_ENDPOINT}
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9.5px] font-medium bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                    可选插件
                  </span>
                </div>

                {!isRazerChromaPluginEnabled ? (
                  typeof onEnableRazerChromaPlugin === 'function' && (
                    <button
                      type="button"
                      data-testid="rgb-sync-enable-razer-chroma-btn"
                      onClick={() => onEnableRazerChromaPlugin()}
                      className="w-full h-7 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      安装并启用雷蛇 Chroma 插件
                    </button>
                  )
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {RAZER_CHROMA_DEVICE_TYPES.map((dt) => {
                        const selected = chromaState.deviceTypes.includes(dt.id);
                        return (
                          <button
                            key={dt.id}
                            type="button"
                            onClick={() => {
                              const next = selected
                                ? chromaState.deviceTypes.filter((id) => id !== dt.id)
                                : [...chromaState.deviceTypes, dt.id];
                              setRazerChromaDeviceTypes(next);
                            }}
                            className={`px-2 h-6 rounded-full text-[10px] font-medium border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                                : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                            }`}
                          >
                            {dt.label}
                          </button>
                        );
                      })}
                    </div>
                    {chromaState.lastError && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 leading-snug">
                        {chromaState.lastError}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={chromaBusy}
                      onClick={async () => {
                        setChromaBusy(true);
                        try {
                          if (chromaState.connected) {
                            await disconnectRazerChroma();
                            addToast({ message: '已断开雷蛇 Chroma 本机桥接', type: 'info' });
                          } else {
                            const res = await connectRazerChroma();
                            addToast({
                              message: res.ok ? '已连接雷蛇 Chroma SDK' : (res.error || '连接失败'),
                              type: res.ok ? 'success' : 'warning',
                            });
                          }
                        } finally {
                          setChromaBusy(false);
                        }
                      }}
                      className={`w-full h-7 rounded-[var(--radius-control)] text-[11px] font-medium border cursor-pointer transition-colors disabled:opacity-50 ${
                        chromaState.connected
                          ? 'bg-rose-500/12 text-rose-500 border-rose-500/30 hover:bg-rose-500/20'
                          : 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent'
                      }`}
                    >
                      {chromaBusy ? '处理中...' : chromaState.connected ? '断开雷蛇 Chroma' : '连接雷蛇 Chroma'}
                    </button>
                  </>
                )}
              </div>

              {/* 局域网灯具与 DDP / E1.31 桥接 */}
              <div
                data-testid="rgb-sync-rgb-network-card"
                className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                      局域网灯具与 DDP / E1.31
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      支持 WLED / Govee / Yeelight（仅私有局域网 IP）
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded text-[9.5px] font-medium bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                    可选插件
                  </span>
                </div>

                {!isRgbNetworkPluginEnabled ? (
                  typeof onEnableRgbNetworkPlugin === 'function' && (
                    <button
                      type="button"
                      data-testid="rgb-sync-enable-rgb-network-btn"
                      onClick={() => onEnableRgbNetworkPlugin()}
                      className="w-full h-7 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      安装并启用局域网灯具插件
                    </button>
                  )
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-1">
                      {RGB_NETWORK_PROTOCOLS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setNetRgbProtocol(p.id);
                            setNetRgbPort(String(p.defaultPort));
                          }}
                          className={`h-6 rounded-[6px] text-[10px] font-medium border cursor-pointer transition-colors ${
                            netRgbProtocol === p.id
                              ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent'
                              : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={netRgbName}
                        onChange={(e) => setNetRgbName(e.target.value)}
                        placeholder="名称（可选）"
                        className="h-7 px-2 text-[10.5px] bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                      />
                      <input
                        type="text"
                        value={netRgbHost}
                        onChange={(e) => setNetRgbHost(e.target.value)}
                        placeholder="192.168.1.50"
                        className="h-7 px-2 text-[10.5px] font-mono bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={netRgbPort}
                        onChange={(e) => setNetRgbPort(e.target.value)}
                        placeholder="端口"
                        className="w-20 h-7 px-2 text-[10.5px] font-mono bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                      />
                      {(netRgbProtocol === 'ddp' || netRgbProtocol === 'e131') && (
                        <input
                          type="number"
                          value={netRgbLeds}
                          onChange={(e) => setNetRgbLeds(e.target.value)}
                          placeholder="灯珠数"
                          className="w-20 h-7 px-2 text-[10.5px] font-mono bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const res = addRgbNetworkTarget({
                            name: netRgbName,
                            protocol: netRgbProtocol,
                            host: netRgbHost,
                            port: Number(netRgbPort),
                            ledCount: Number(netRgbLeds),
                          });
                          if (res.ok) {
                            setNetRgbHost('');
                            setNetRgbName('');
                            addToast({ message: `已添加局域网灯具「${res.target.name}」`, type: 'success' });
                          } else {
                            addToast({ message: res.error || '添加失败', type: 'warning' });
                          }
                        }}
                        className="flex-1 h-7 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/35 text-[10.5px] font-medium cursor-pointer"
                      >
                        添加设备
                      </button>
                    </div>
                    {netRgbState.lastError && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 leading-snug">
                        {netRgbState.lastError}
                      </p>
                    )}
                    {netRgbState.targets.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[var(--border-hairline)]">
                        {netRgbState.targets.map((tgt) => (
                          <div
                            key={tgt.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px]"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[var(--text-primary)] truncate">{tgt.name}</div>
                              <div className="font-mono text-[9.5px] text-[var(--text-muted)]">
                                {tgt.protocol.toUpperCase()} · {tgt.host}:{tgt.port}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Switch
                                size="sm"
                                checked={tgt.enabled}
                                onChange={(checked) => toggleRgbNetworkTarget(tgt.id, checked)}
                                ariaLabel={`启用 ${tgt.name}`}
                              />
                              <button
                                type="button"
                                onClick={() => removeRgbNetworkTarget(tgt.id)}
                                className="p-0.5 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                title="移除设备"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* 宽敞 4 列特效图库弹窗（解放右侧栏拥挤） */}
      <Modal
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title={`特效图库 (${RGB_SYNC_EFFECTS.length})`}
        subtitle="按风格浏览与搜索全部程序化、艺术主题、自定义波形与动图叠加特效"
        size="xl"
        data-testid="rgb-sync-effect-gallery-modal"
      >
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {EFFECT_CATEGORY_TABS.map((cat) => {
                const favList = Array.isArray(config.favoriteEffects) ? config.favoriteEffects : [];
                const count =
                  cat.id === 'all'
                    ? RGB_SYNC_EFFECTS.length
                    : cat.id === 'favorites'
                      ? RGB_SYNC_EFFECTS.filter((e) => favList.includes(e.id)).length
                      : RGB_SYNC_EFFECTS.filter((e) => e.group === cat.id).length;
                const active = galleryCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setGalleryCategory(cat.id)}
                    className={`h-7 px-3 rounded-[var(--radius-pill)] text-[11.5px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {cat.label} ({count})
                  </button>
                );
              })}
            </div>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={galleryQuery}
                onChange={(e) => setGalleryQuery(e.target.value)}
                placeholder="搜索特效名称或描述..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[58vh] overflow-y-auto custom-scrollbar pr-1">
            {RGB_SYNC_EFFECTS.filter((eff) => {
              const favList = Array.isArray(config.favoriteEffects) ? config.favoriteEffects : [];
              if (galleryCategory === 'favorites' && !favList.includes(eff.id)) return false;
              if (galleryCategory !== 'all' && galleryCategory !== 'favorites' && eff.group !== galleryCategory) return false;
              const q = galleryQuery.trim().toLowerCase();
              if (!q) return true;
              return (
                eff.label.toLowerCase().includes(q) ||
                eff.description.toLowerCase().includes(q) ||
                eff.id.toLowerCase().includes(q)
              );
            }).map((eff) => {
              const Icon = EFFECT_ICON_MAP[eff.id] || Sparkles;
              const active = currentEffectId === eff.id;
              const isFav = (config.favoriteEffects || []).includes(eff.id);
              return (
                <div
                  key={eff.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (activeLayer) {
                      updateInspectedEffect({ effectId: eff.id });
                    }
                    setGalleryOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (activeLayer) {
                        updateInspectedEffect({ effectId: eff.id });
                      }
                      setGalleryOpen(false);
                    }
                  }}
                  className={`text-left rounded-[var(--radius-card)] overflow-hidden border transition-all cursor-pointer group ${
                    active
                      ? 'border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/25 bg-[var(--surface-card)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 hover:border-[var(--accent-color)]/45'
                  }`}
                >
                  <div
                    className="h-20 relative flex items-center justify-center"
                    style={{
                      background:
                        RGB_EFFECT_PREVIEW_GRADIENTS[eff.id] ||
                        'linear-gradient(135deg,#00E5FF,#A855F7)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rgbSyncEngine.toggleFavoriteEffect(eff.id);
                      }}
                      className={`absolute top-2 left-2 w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isFav
                          ? 'bg-black/55 text-amber-400'
                          : 'bg-black/35 text-white/75 hover:text-amber-300'
                      }`}
                      title={isFav ? '取消收藏' : '收藏此特效'}
                    >
                      <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                    <Icon className="w-6 h-6 text-white/95 drop-shadow-md transition-transform group-hover:scale-110" strokeWidth={1.75} />
                    {active && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-black/60 text-white text-[9.5px] font-medium">
                        当前使用
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 space-y-0.5">
                    <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                      {eff.label}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] line-clamp-2 leading-snug">
                      {eff.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* 颜色校正与设备性能弹窗 */}
      <Modal
        open={calibrationOpen}
        onClose={() => {
          rgbSyncEngine.setCalibrationTestColor(null);
          setCalibrationOpen(false);
        }}
        title="颜色校正与设备性能"
        subtitle="对齐不同轴体/灯珠偏色，并可按设备或全局独立配置 RGB 增益、通道顺序与同步帧率"
        size="lg"
        data-testid="rgb-sync-calibration-modal"
      >
        {(() => {
          const targetDevId = calibrationScope === '__global__' ? null : calibrationScope;
          const targetDev = targetDevId ? snap.devices.find((d) => d.id === targetDevId) : null;
          const cal = {
            ...createDefaultColorCalibration(),
            ...((targetDev?.colorCalibration || config.colorCalibration) || {}),
          };
          const updateCal = (patch) => rgbSyncEngine.updateColorCalibration(patch, targetDevId);
          return (
            <div className="space-y-4">
              {/* 作用域选择 */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCalibrationScope('__global__')}
                  className={`h-7 px-3 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer ${
                    calibrationScope === '__global__'
                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  全局默认
                </button>
                {snap.devices
                  .filter((d) => d.enabled !== false)
                  .map((dev) => (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => setCalibrationScope(dev.id)}
                      className={`h-7 px-3 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer ${
                        calibrationScope === dev.id
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {dev.name}
                    </button>
                  ))}
              </div>

              {/* 5 套快捷预设 */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">校正预设</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {COLOR_CALIBRATION_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        updateCal({
                          vibrance: p.vibrance,
                          rGain: p.rGain,
                          gGain: p.gGain,
                          bGain: p.bGain,
                          darkCorrection: p.darkCorrection,
                        })
                      }
                      className="h-8 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 颜色通道顺序 */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                  颜色通道顺序（若设置红却亮绿可在此切换）
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {COLOR_CHANNEL_ORDERS.map((ord) => (
                    <button
                      key={ord}
                      type="button"
                      onClick={() => updateCal({ channelOrder: ord })}
                      className={`h-7 rounded-[var(--radius-control)] text-[11px] font-mono font-semibold cursor-pointer ${
                        (cal.channelOrder || 'RGB') === ord
                          ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                      }`}
                    >
                      {ord}
                    </button>
                  ))}
                </div>
              </div>

              {/* 鲜艳度与 R/G/B 增益 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] p-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                    <span>鲜艳度（保护白平衡）</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">{cal.vibrance}%</span>
                  </div>
                  <Slider min={0} max={100} step={1} value={cal.vibrance} onChange={(v) => updateCal({ vibrance: Number(v) })} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11.5px] font-medium text-[var(--text-primary)]">暗部校正 (Gamma)</div>
                    <div className="text-[10px] text-[var(--text-muted)]">压暗极低亮度避免灯珠发粉发白</div>
                  </div>
                  <Switch checked={Boolean(cal.darkCorrection)} onChange={(v) => updateCal({ darkCorrection: v })} />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-rose-500">
                    <span>R 红通道增益</span>
                    <span className="font-mono tabular-nums">{cal.rGain}%</span>
                  </div>
                  <Slider min={20} max={120} step={1} value={cal.rGain} onChange={(v) => updateCal({ rGain: Number(v) })} />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-emerald-500">
                    <span>G 绿通道增益</span>
                    <span className="font-mono tabular-nums">{cal.gGain}%</span>
                  </div>
                  <Slider min={20} max={120} step={1} value={cal.gGain} onChange={(v) => updateCal({ gGain: Number(v) })} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex justify-between text-[11px] text-sky-500">
                    <span>B 蓝通道增益</span>
                    <span className="font-mono tabular-nums">{cal.bGain}%</span>
                  </div>
                  <Slider min={20} max={120} step={1} value={cal.bGain} onChange={(v) => updateCal({ bGain: Number(v) })} />
                </div>
              </div>

              {/* 推纯色看效果 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                    推纯色校色预览（关闭弹窗自动恢复）
                  </span>
                  {snap.calibrationTestColor && (
                    <button
                      type="button"
                      onClick={() => rgbSyncEngine.setCalibrationTestColor(null)}
                      className="text-[10.5px] text-[var(--accent-color)] cursor-pointer"
                    >
                      退出纯色测试
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {CALIBRATION_TEST_COLORS.map((tc) => {
                    const active = snap.calibrationTestColor === tc.hex;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() =>
                          rgbSyncEngine.setCalibrationTestColor(active ? null : tc.hex)
                        }
                        className={`h-8 rounded-[var(--radius-control)] border inline-flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/30 bg-[var(--surface-card)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: tc.hex }}
                        />
                        <span>{tc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 帧率与异步性能控制 */}
              <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
                  <Gauge className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                  <span>设备性能与异步优化</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-secondary)]">全局同步帧率上限</span>
                  <div className="flex items-center gap-1">
                    {[15, 20, 24, 30].map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => rgbSyncEngine.updateConfig({ fpsCap: fps })}
                        className={`px-2.5 h-7 rounded-[var(--radius-control)] text-[10.5px] font-mono font-semibold cursor-pointer ${
                          Number(config.fpsCap || 24) === fps
                            ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                            : 'bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium text-[var(--text-primary)]">异步非阻塞推流队列</div>
                    <div className="text-[10px] text-[var(--text-muted)]">单台慢速设备不拖慢其余高速设备帧率</div>
                  </div>
                  <Switch
                    checked={config.asyncDispatch !== false}
                    onChange={(v) => rgbSyncEngine.updateConfig({ asyncDispatch: v })}
                  />
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* 离线分享码导入弹窗（OFXFX1 纯声明式 JSON，零脚本风险） */}
      <Modal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="导入 OFXFX1 离线分享码"
        size="md"
      >
        <div data-testid="rgb-sync-share-import-modal" className="space-y-3">
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            粘贴好友分享的 <span className="font-mono text-[var(--text-primary)]">OFXFX1:...</span> 离线分享码或纯声明式 JSON，无需联网或登录即可还原整套灯效图层与轮播配置（安全拦截一切 JS 脚本）。
          </p>
          <textarea
            value={shareCodeDraft}
            onChange={(e) => {
              setShareCodeDraft(e.target.value);
              if (shareImportError) setShareImportError('');
            }}
            placeholder="OFXFX1:..."
            rows={5}
            className="w-full rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] p-2.5 text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] resize-none custom-scrollbar"
          />
          {shareImportError && (
            <div className="p-2 rounded-[var(--radius-control)] bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-600 dark:text-rose-400">
              {shareImportError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleImportShareCode(false)}
              className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer"
            >
              覆盖当前画布
            </button>
            <button
              type="button"
              onClick={() => handleImportShareCode(true)}
              className="af-press h-8 px-3.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11px] font-semibold hover:opacity-92 cursor-pointer"
            >
              作为新画布导入
            </button>
          </div>
        </div>
      </Modal>

      {/* 音频捕捉设备选择弹窗（默认无感 WASAPI 系统内录 + 全部真实麦克风/立体声混音输入） */}
      <Modal
        open={audioDeviceModalOpen}
        onClose={() => setAudioDeviceModalOpen(false)}
        title="选择音频捕捉设备"
        size="md"
      >
        <div data-testid="rgb-sync-audio-device-modal" className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                data-testid="rgb-sync-audio-backend-badge"
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${
                  audioDevices.nativeAvailable
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                }`}
              >
                {audioDevices.nativeAvailable ? 'Rust 原生 WASAPI' : '浏览器 WebRTC 降级'}
              </span>
              <span className="truncate">选择后自动采集并记住偏好，空闲自动休眠。</span>
            </div>
            <button
              type="button"
              onClick={refreshAudioDevices}
              className="shrink-0 h-7 px-2.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>刷新</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="rgb-sync-audio-system"
              disabled={captureBusy}
              onClick={() =>
                handleSelectAudioCaptureDevice({
                  mode: 'system',
                  deviceId: 'default',
                  deviceLabel: '默认（跟随系统）',
                })
              }
              className={`p-3 rounded-[var(--radius-in-panel-12)] border text-left transition-colors cursor-pointer ${
                (config.audioCaptureMode || 'system') === 'system'
                  ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                  <span>默认（跟随系统）</span>
                </div>
                {(config.audioCaptureMode || 'system') === 'system' && (
                  <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                )}
              </div>
              <p className="text-[10.5px] text-[var(--text-muted)] mt-1 leading-relaxed">
                WASAPI 系统内录 · 自动跟随 Windows 默认输出设备，无弹窗免手动点内录
              </p>
            </button>

            <button
              type="button"
              data-testid="rgb-sync-audio-mic"
              disabled={captureBusy}
              onClick={() =>
                handleSelectAudioCaptureDevice({
                  mode: 'mic',
                  deviceId: 'default',
                  deviceLabel: '默认麦克风',
                })
              }
              className={`p-3 rounded-[var(--radius-in-panel-12)] border text-left transition-colors cursor-pointer ${
                config.audioCaptureMode === 'mic' &&
                (config.audioCaptureDeviceId || 'default') === 'default'
                  ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                  <Mic className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                  <span>默认麦克风</span>
                </div>
                {config.audioCaptureMode === 'mic' &&
                  (config.audioCaptureDeviceId || 'default') === 'default' && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  )}
              </div>
              <p className="text-[10.5px] text-[var(--text-muted)] mt-1 leading-relaxed">
                跟随系统默认输入设备（已关闭语音降噪与自动增益，保留音乐全频段）
              </p>
            </button>

            {audioDevices.inputs.map((dev) => {
              const selected =
                config.audioCaptureMode === 'mic' && config.audioCaptureDeviceId === dev.deviceId;
              return (
                <button
                  key={dev.deviceId}
                  type="button"
                  disabled={captureBusy}
                  onClick={() =>
                    handleSelectAudioCaptureDevice({
                      mode: 'mic',
                      deviceId: dev.deviceId,
                      deviceLabel: dev.label,
                    })
                  }
                  className={`p-3 rounded-[var(--radius-in-panel-12)] border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] font-medium text-[var(--text-primary)]">
                      <Mic className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                      <span className="truncate">{dev.label}</span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />}
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] mt-1">
                    物理输入 / 立体声混音（原始音乐采样）
                  </p>
                </button>
              );
            })}
          </div>

          {audioDevices.nativeAvailable && audioDevices.outputs.length > 0 && (
            <div data-testid="rgb-sync-native-outputs" className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)] p-2.5 space-y-2">
              <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                指定播放设备直接内录（支持非默认扬声器 / 耳机）
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {audioDevices.outputs.map((out) => {
                  const selected =
                    config.audioCaptureMode === 'system' && config.audioCaptureDeviceId === out.deviceId;
                  return (
                    <button
                      key={out.deviceId}
                      type="button"
                      disabled={captureBusy}
                      onClick={() =>
                        handleSelectAudioCaptureDevice({
                          mode: 'system',
                          deviceId: out.deviceId,
                          deviceLabel: out.label,
                        })
                      }
                      className={`px-2.5 py-2 rounded-[var(--radius-control)] border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)]/45'
                      }`}
                    >
                      <span className="truncate text-[11px] font-medium text-[var(--text-primary)]">
                        {out.label}
                        {out.isDefault ? '（默认）' : ''}
                      </span>
                      {selected && <Check className="w-3 h-3 text-[var(--accent-color)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {audioDevices.nativeAvailable && audioDevices.processLoopbackSupported && (
            <div data-testid="rgb-sync-native-apps" className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  只跟随指定软件声音（Process Loopback 按 PID 单独内录）
                </span>
                <span className="text-[9.5px] font-mono text-[var(--text-muted)]">
                  {audioDevices.apps.length} 个会话
                </span>
              </div>
              {audioDevices.apps.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto custom-scrollbar">
                  {audioDevices.apps.map((appItem) => {
                    const selected =
                      config.audioCaptureMode === 'app' && Number(config.audioCaptureTargetPid) === Number(appItem.pid);
                    return (
                      <button
                        key={appItem.pid}
                        type="button"
                        disabled={captureBusy}
                        onClick={() =>
                          handleSelectAudioCaptureDevice({
                            mode: 'app',
                            deviceId: 'default',
                            deviceLabel: `仅跟随 ${appItem.displayName}`,
                            targetPid: appItem.pid,
                            targetApp: appItem.displayName,
                          })
                        }
                        className={`px-2.5 py-2 rounded-[var(--radius-control)] border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)]/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)] truncate">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                appItem.active ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'
                              }`}
                            />
                            <span className="truncate">{appItem.displayName}</span>
                          </div>
                          <div className="text-[9.5px] font-mono text-[var(--text-muted)] truncate">
                            {appItem.exeName} · PID {appItem.pid}
                          </div>
                        </div>
                        {selected && <Check className="w-3 h-3 text-[var(--accent-color)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[10.5px] text-[var(--text-muted)] py-2 text-center">
                  当前未检测到正在出声的桌面软件，打开播放器后点击右上角「刷新」即可。
                </div>
              )}
            </div>
          )}

          {!audioDevices.nativeAvailable && audioDevices.outputs.length > 0 && (
            <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)] p-2.5 space-y-1.5">
              <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                已检测到的系统播放设备（跟随 Windows 默认输出）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {audioDevices.outputs.map((out) => (
                  <span
                    key={out.deviceId}
                    className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]"
                  >
                    {out.label}
                  </span>
                ))}
              </div>
              <p className="text-[9.5px] text-[var(--text-muted)] leading-relaxed">
                当前 Chromium 浏览器预览下自动跟随系统默认输出；在 OpenFlux Hub 桌面客户端内将自动启用 Rust 原生 WASAPI，支持任意扬声器与按软件 PID 单独内录。
              </p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
