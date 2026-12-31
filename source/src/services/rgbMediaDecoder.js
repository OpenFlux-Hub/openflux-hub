/**
 * OpenFlux Hub 神光同步媒体图层解码与纯数学采样器
 *
 * 特性：
 * - 支持多帧 GIF / 动图 WebP（优先 ImageDecoder）与静态 PNG / JPG / WebP（Canvas 2D 回退）
 * - 生成两级输出：高清离屏 Canvas（用于 2D 舞台预览）与紧凑 RGBA 采样帧（用于真机 LED O(1) 实时采样）
 * - 纯函数部分（resolveMediaFrameIndex / mapMediaUv / sampleMediaAssetAt）完全零 DOM 依赖，可在 Node 单测直接运行
 */

export const MAX_MEDIA_FRAMES = 60;
export const MEDIA_SAMPLE_MAX_W = 120;
export const MEDIA_SAMPLE_MAX_H = 80;
export const MEDIA_PREVIEW_MAX_W = 320;
export const MEDIA_PERSIST_MAX_FILE_BYTES = 240 * 1024;
export const MEDIA_PERSIST_MAX_DATAURL_LEN = 350000;
export const MEDIA_IDB_DB_NAME = 'openflux-rgb-media-v1';
export const MEDIA_IDB_STORE_NAME = 'media_assets';
export const MEDIA_IDB_MAX_FILE_BYTES = 30 * 1024 * 1024;

let cachedMediaDbPromise = null;

function openMediaDb() {
  if (
    typeof globalThis === 'undefined' ||
    typeof globalThis.indexedDB === 'undefined' ||
    typeof globalThis.indexedDB.open !== 'function'
  ) {
    return Promise.resolve(null);
  }
  if (cachedMediaDbPromise) return cachedMediaDbPromise;
  cachedMediaDbPromise = new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(MEDIA_IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MEDIA_IDB_STORE_NAME)) {
          db.createObjectStore(MEDIA_IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        cachedMediaDbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        cachedMediaDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedMediaDbPromise = null;
      resolve(null);
    }
  });
  return cachedMediaDbPromise;
}

function getMediaStoreAdapter(storageOverride = null) {
  if (
    storageOverride &&
    typeof storageOverride.get === 'function' &&
    typeof storageOverride.set === 'function' &&
    typeof storageOverride.delete === 'function'
  ) {
    return {
      async put(key, value) {
        storageOverride.set(key, value);
        return true;
      },
      async get(key) {
        return storageOverride.has(key) ? storageOverride.get(key) : null;
      },
      async delete(key) {
        storageOverride.delete(key);
        return true;
      },
      async keys() {
        return typeof storageOverride.keys === 'function' ? [...storageOverride.keys()] : [];
      },
    };
  }

  return {
    async put(key, value) {
      const db = await openMediaDb();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(MEDIA_IDB_STORE_NAME, 'readwrite');
          tx.objectStore(MEDIA_IDB_STORE_NAME).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    },
    async get(key) {
      const db = await openMediaDb();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(MEDIA_IDB_STORE_NAME, 'readonly');
          const req = tx.objectStore(MEDIA_IDB_STORE_NAME).get(key);
          req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    },
    async delete(key) {
      const db = await openMediaDb();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(MEDIA_IDB_STORE_NAME, 'readwrite');
          tx.objectStore(MEDIA_IDB_STORE_NAME).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    },
    async keys() {
      const db = await openMediaDb();
      if (!db) return [];
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(MEDIA_IDB_STORE_NAME, 'readonly');
          const req = tx.objectStore(MEDIA_IDB_STORE_NAME).getAllKeys();
          req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result.map(String) : []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    },
  };
}

async function toFreshArrayBuffer(fileOrBuffer) {
  if (!fileOrBuffer) return null;
  if (fileOrBuffer instanceof ArrayBuffer) {
    return fileOrBuffer.slice(0);
  }
  if (ArrayBuffer.isView(fileOrBuffer)) {
    return fileOrBuffer.buffer.slice(
      fileOrBuffer.byteOffset,
      fileOrBuffer.byteOffset + fileOrBuffer.byteLength
    );
  }
  if (typeof fileOrBuffer.arrayBuffer === 'function') {
    const ab = await fileOrBuffer.arrayBuffer();
    return ab instanceof ArrayBuffer ? ab.slice(0) : null;
  }
  return null;
}

/**
 * 将动图/图片二进制数据持久化到 IndexedDB（最大 30MB，不存易失效的 File 句柄）
 */
export async function saveMediaBlobToStore(mediaId, fileOrBuffer, meta = {}, storageOverride = null) {
  if (!mediaId || typeof mediaId !== 'string') return false;
  try {
    const declaredSize = Number(fileOrBuffer?.size ?? fileOrBuffer?.byteLength ?? 0);
    if (declaredSize > MEDIA_IDB_MAX_FILE_BYTES) {
      return false;
    }
    const buffer = await toFreshArrayBuffer(fileOrBuffer);
    if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MEDIA_IDB_MAX_FILE_BYTES) {
      return false;
    }
    const store = getMediaStoreAdapter(storageOverride);
    const record = {
      id: mediaId,
      name: String(meta?.name || '媒体图层'),
      type: String(meta?.type || fileOrBuffer?.type || 'image/gif'),
      buffer,
      size: buffer.byteLength,
      savedAt: Date.now(),
    };
    return await store.put(mediaId, record);
  } catch {
    return false;
  }
}

/**
 * 从 IndexedDB 读取动图/图片二进制记录并还原 Blob
 */
export async function loadMediaBlobFromStore(mediaId, storageOverride = null) {
  if (!mediaId || typeof mediaId !== 'string') return null;
  try {
    const store = getMediaStoreAdapter(storageOverride);
    const record = await store.get(mediaId);
    if (!record || !record.buffer) return null;
    const rawBuf =
      record.buffer instanceof ArrayBuffer
        ? record.buffer
        : ArrayBuffer.isView(record.buffer)
          ? record.buffer.buffer.slice(
              record.buffer.byteOffset,
              record.buffer.byteOffset + record.buffer.byteLength
            )
          : null;
    if (!rawBuf || rawBuf.byteLength === 0) return null;
    const type = String(record.type || 'image/gif');
    const blob = typeof Blob !== 'undefined' ? new Blob([rawBuf], { type }) : null;
    return {
      id: mediaId,
      name: String(record.name || '媒体图层'),
      type,
      size: Number(record.size) || rawBuf.byteLength,
      buffer: rawBuf,
      blob,
    };
  } catch {
    return null;
  }
}

export async function deleteMediaBlobFromStore(mediaId, storageOverride = null) {
  if (!mediaId || typeof mediaId !== 'string') return false;
  try {
    const store = getMediaStoreAdapter(storageOverride);
    return await store.delete(mediaId);
  } catch {
    return false;
  }
}

export async function pruneOrphanMediaBlobs(activeMediaIds = [], storageOverride = null) {
  try {
    const keep = new Set(Array.isArray(activeMediaIds) ? activeMediaIds.filter(Boolean) : []);
    const store = getMediaStoreAdapter(storageOverride);
    const allKeys = await store.keys();
    let removed = 0;
    for (const key of allKeys) {
      if (!keep.has(key)) {
        await store.delete(key);
        removed += 1;
      }
    }
    return removed;
  } catch {
    return 0;
  }
}

export const MEDIA_FIT_OPTIONS = Object.freeze([
  { value: 'cover', label: '铺满裁剪' },
  { value: 'contain', label: '完整适应' },
  { value: 'stretch', label: '拉伸填充' },
]);

export const MEDIA_MOTION_OPTIONS = Object.freeze([
  { value: 'none', label: '原样' },
  { value: 'pan-x', label: '横向循环' },
  { value: 'pan-y', label: '纵向循环' },
  { value: 'zoom-pulse', label: '呼吸缩放' },
  { value: 'spin', label: '缓慢旋转' },
]);

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrap01(v) {
  return ((v % 1) + 1) % 1;
}

/**
 * 计算当前时间戳应渲染的动图帧索引
 */
export function resolveMediaFrameIndex(asset, timeSec, options = {}) {
  const frames = asset?.frames;
  if (!Array.isArray(frames) || frames.length <= 1) return 0;
  const playing = options.playing !== undefined ? Boolean(options.playing) : true;
  if (!playing) return 0;
  const rate = clamp(Number(options.playbackRate ?? 1) || 1, 0.25, 3.0);
  const totalSec =
    Number(asset.totalDurationSec) > 0
      ? Number(asset.totalDurationSec)
      : frames.reduce((acc, f) => acc + (Number(f?.durationSec) > 0 ? Number(f.durationSec) : 0.08), 0);
  if (totalSec <= 0) return 0;

  const elapsed = ((Number(timeSec || 0) * rate) % totalSec + totalSec) % totalSec;
  let acc = 0;
  for (let i = 0; i < frames.length; i += 1) {
    const start = Number.isFinite(Number(frames[i]?.startSec)) ? Number(frames[i].startSec) : acc;
    const dur = Number(frames[i]?.durationSec) > 0 ? Number(frames[i].durationSec) : 0.08;
    if (elapsed >= start && elapsed < start + dur) {
      return i;
    }
    acc = start + dur;
  }
  return frames.length - 1;
}

/**
 * 将图层归一化坐标 (u, v) 经动效变换与缩放适配模式映射到媒体贴图归一化坐标
 * 返回 null 表示 contain 留白区域（透明/黑）
 */
export function mapMediaUv(u, v, options = {}) {
  const fit = options.fit || 'cover';
  const motion = options.motion || 'none';
  const timeSec = Number(options.timeSec || 0);
  const rate = clamp(Number(options.playbackRate ?? 1) || 1, 0.25, 3.0);
  const naturalAspect = Number(options.naturalAspect) > 0 ? Number(options.naturalAspect) : 1.6;
  const layerAspect = Number(options.layerAspect) > 0 ? Number(options.layerAspect) : 1.6;
  const t = timeSec * rate;

  let sx = clamp(Number(u) || 0, 0, 1);
  let sy = clamp(Number(v) || 0, 0, 1);

  if (fit === 'cover') {
    if (naturalAspect > layerAspect) {
      const ratio = layerAspect / naturalAspect;
      sx = (sx - 0.5) * ratio + 0.5;
    } else if (naturalAspect < layerAspect) {
      const ratio = naturalAspect / layerAspect;
      sy = (sy - 0.5) * ratio + 0.5;
    }
  } else if (fit === 'contain') {
    if (naturalAspect > layerAspect) {
      const ratio = naturalAspect / layerAspect;
      sy = (sy - 0.5) * ratio + 0.5;
    } else if (naturalAspect < layerAspect) {
      const ratio = layerAspect / naturalAspect;
      sx = (sx - 0.5) * ratio + 0.5;
    }
  }

  if (motion === 'pan-x') {
    sx = wrap01(sx - t * 0.18);
  } else if (motion === 'pan-y') {
    sy = wrap01(sy - t * 0.18);
  } else if (motion === 'zoom-pulse') {
    const scale = 1 + 0.12 * Math.sin(t * 1.8);
    sx = (sx - 0.5) / scale + 0.5;
    sy = (sy - 0.5) / scale + 0.5;
  } else if (motion === 'spin') {
    const rad = ((t * 24) * Math.PI) / 180;
    const cos = Math.cos(-rad);
    const sin = Math.sin(-rad);
    const dx = sx - 0.5;
    const dy = sy - 0.5;
    sx = dx * cos - dy * sin + 0.5;
    sy = dx * sin + dy * cos + 0.5;
  }

  if (fit === 'contain' || motion === 'zoom-pulse' || motion === 'spin') {
    if (sx < 0 || sx > 1 || sy < 0 || sy > 1) return null;
  }

  return [clamp(sx, 0, 1), clamp(sy, 0, 1)];
}

/**
 * 纯函数采样媒体帧像素（供 Node 单测、真机矩阵推流与预览回退共用）
 */
export function sampleMediaAssetAt(asset, u, v, timeSec, layerConfig = {}) {
  if (!asset || !Array.isArray(asset.frames) || asset.frames.length === 0) {
    return [0, 0, 0];
  }
  const playing = layerConfig.mediaPlaying !== undefined ? Boolean(layerConfig.mediaPlaying) : true;
  const playbackRate = clamp(Number(layerConfig.mediaPlaybackRate ?? 1) || 1, 0.25, 3.0);
  const frameIdx = resolveMediaFrameIndex(asset, timeSec, { playing, playbackRate });
  const frame = asset.frames[frameIdx];
  if (!frame || !frame.rgba) return [0, 0, 0];

  const frameW = Math.max(1, Number(frame.width || asset.width) || 1);
  const frameH = Math.max(1, Number(frame.height || asset.height) || 1);
  const naturalAspect =
    Number(asset.naturalWidth) > 0 && Number(asset.naturalHeight) > 0
      ? Number(asset.naturalWidth) / Number(asset.naturalHeight)
      : frameW / frameH;
  const rectW = Number(layerConfig.rect?.w) > 0 ? Number(layerConfig.rect.w) : 1;
  const rectH = Number(layerConfig.rect?.h) > 0 ? Number(layerConfig.rect.h) : 1;
  const stageAspect = Number(layerConfig.stageAspect) > 0 ? Number(layerConfig.stageAspect) : 1.6;
  const layerAspect = (rectW * stageAspect) / Math.max(0.01, rectH);

  const mapped = mapMediaUv(u, v, {
    fit: layerConfig.mediaFit || 'cover',
    motion: layerConfig.mediaStaticMotion || 'none',
    timeSec,
    playbackRate,
    naturalAspect,
    layerAspect,
  });
  if (!mapped) return [0, 0, 0];

  const px = Math.min(frameW - 1, Math.max(0, Math.floor(mapped[0] * frameW)));
  const py = Math.min(frameH - 1, Math.max(0, Math.floor(mapped[1] * frameH)));
  const offset = (py * frameW + px) * 4;
  const a = frame.rgba[offset + 3] / 255;
  return [
    Math.round(frame.rgba[offset] * a),
    Math.round(frame.rgba[offset + 1] * a),
    Math.round(frame.rgba[offset + 2] * a),
  ];
}

function computeScaledDimensions(srcW, srcH, maxW, maxH) {
  const safeW = Math.max(1, Number(srcW) || 1);
  const safeH = Math.max(1, Number(srcH) || 1);
  const scale = Math.min(1, maxW / safeW, maxH / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined' || !blob) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

function makeThumbnailFromCanvas(sourceCanvas) {
  try {
    const thumb = document.createElement('canvas');
    thumb.width = 48;
    thumb.height = 30;
    const tctx = thumb.getContext('2d');
    if (!tctx) return '';
    const sw = sourceCanvas.width || 1;
    const sh = sourceCanvas.height || 1;
    const scale = Math.max(48 / sw, 30 / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    tctx.drawImage(sourceCanvas, (48 - dw) / 2, (30 - dh) / 2, dw, dh);
    return thumb.toDataURL('image/jpeg', 0.72);
  } catch {
    return '';
  }
}

function buildFrameRecord(source, naturalW, naturalH, durationSec, startSec) {
  const sampleDim = computeScaledDimensions(naturalW, naturalH, MEDIA_SAMPLE_MAX_W, MEDIA_SAMPLE_MAX_H);
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleDim.width;
  sampleCanvas.height = sampleDim.height;
  const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  sCtx.clearRect(0, 0, sampleDim.width, sampleDim.height);
  sCtx.drawImage(source, 0, 0, sampleDim.width, sampleDim.height);
  const imgData = sCtx.getImageData(0, 0, sampleDim.width, sampleDim.height);
  const rgba = new Uint8ClampedArray(imgData.data);

  const previewDim = computeScaledDimensions(
    naturalW,
    naturalH,
    MEDIA_PREVIEW_MAX_W,
    Math.round((MEDIA_PREVIEW_MAX_W * 3) / 4)
  );
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = previewDim.width;
  previewCanvas.height = previewDim.height;
  const pCtx = previewCanvas.getContext('2d');
  if (pCtx) {
    pCtx.clearRect(0, 0, previewDim.width, previewDim.height);
    pCtx.drawImage(source, 0, 0, previewDim.width, previewDim.height);
  }

  return {
    width: sampleDim.width,
    height: sampleDim.height,
    rgba,
    canvas: previewCanvas,
    durationSec,
    startSec,
  };
}

/**
 * 将本地 File/Blob 解码为多帧媒体资产（动图 GIF/WebP + 静态图片）
 */
export async function decodeMediaFileToAsset(file, options = {}) {
  if (!file) {
    throw new Error('未选择有效图片或动图文件');
  }
  if (typeof document === 'undefined') {
    throw new Error('当前环境不支持 Canvas 2D 媒体解码');
  }

  const assetId =
    options.id || `media-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const name = options.name || file.name || '媒体图层';
  const mimeType =
    options.type ||
    file.type ||
    (String(name).toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/png');

  let rawBuffer = null;
  if (typeof file.arrayBuffer === 'function') {
    try {
      const ab = await file.arrayBuffer();
      if (ab instanceof ArrayBuffer && ab.byteLength > 0) {
        rawBuffer = ab.slice(0);
      }
    } catch {
      rawBuffer = null;
    }
  } else if (file instanceof ArrayBuffer && file.byteLength > 0) {
    rawBuffer = file.slice(0);
  } else if (ArrayBuffer.isView(file) && file.byteLength > 0) {
    rawBuffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  }

  let persistDataUrl = '';
  if (options.skipPersistDataUrl !== true && Number(file.size || rawBuffer?.byteLength || 0) <= MEDIA_PERSIST_MAX_FILE_BYTES) {
    const rawUrl = await readBlobAsDataUrl(file);
    if (rawUrl && rawUrl.length <= MEDIA_PERSIST_MAX_DATAURL_LEN) {
      persistDataUrl = rawUrl;
    }
  }

  const frames = [];
  let naturalWidth = 1;
  let naturalHeight = 1;
  let totalDurationSec = 0;

  if (
    typeof globalThis.ImageDecoder === 'function' &&
    rawBuffer &&
    rawBuffer.byteLength > 0
  ) {
    try {
      const supported =
        typeof globalThis.ImageDecoder.isTypeSupported === 'function'
          ? await globalThis.ImageDecoder.isTypeSupported(mimeType)
          : true;

      if (supported) {
        const decoder = new globalThis.ImageDecoder({ data: rawBuffer.slice(0), type: mimeType });
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;
        const totalFrames = Math.max(1, Math.min(MAX_MEDIA_FRAMES, track?.frameCount || 1));

        for (let i = 0; i < totalFrames; i += 1) {
          const decoded = await decoder.decode({ frameIndex: i });
          const videoFrame = decoded.image;
          naturalWidth = videoFrame.displayWidth || videoFrame.codedWidth || naturalWidth;
          naturalHeight = videoFrame.displayHeight || videoFrame.codedHeight || naturalHeight;
          const durUs =
            typeof videoFrame.duration === 'number' && videoFrame.duration > 0
              ? videoFrame.duration
              : 80_000;
          const durationSec = Math.max(0.02, durUs / 1_000_000);
          frames.push(buildFrameRecord(videoFrame, naturalWidth, naturalHeight, durationSec, totalDurationSec));
          totalDurationSec += durationSec;
          videoFrame.close?.();
        }
        decoder.close?.();
      }
    } catch {
      frames.length = 0;
      totalDurationSec = 0;
    }
  }

  if (frames.length === 0) {
    if (typeof globalThis.createImageBitmap === 'function') {
      const bitmap = await globalThis.createImageBitmap(file);
      naturalWidth = bitmap.width || 1;
      naturalHeight = bitmap.height || 1;
      frames.push(buildFrameRecord(bitmap, naturalWidth, naturalHeight, 1.0, 0));
      totalDurationSec = 1.0;
      bitmap.close?.();
    } else {
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new window.Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('图片解码失败，请确认文件格式有效'));
          el.src = objectUrl;
        });
        naturalWidth = img.naturalWidth || img.width || 1;
        naturalHeight = img.naturalHeight || img.height || 1;
        frames.push(buildFrameRecord(img, naturalWidth, naturalHeight, 1.0, 0));
        totalDurationSec = 1.0;
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  const firstFrame = frames[0];
  const thumbnailUrl = firstFrame?.canvas ? makeThumbnailFromCanvas(firstFrame.canvas) : '';

  return {
    id: assetId,
    name,
    mimeType,
    rawBuffer,
    width: firstFrame?.width || 1,
    height: firstFrame?.height || 1,
    naturalWidth,
    naturalHeight,
    frameCount: frames.length,
    totalDurationSec: totalDurationSec || 1.0,
    frames,
    thumbnailUrl,
    persistDataUrl,
  };
}

/**
 * 从持久化 dataUrl 重新还原媒体资产（刷新后自动恢复小体积动图/图片层）
 */
export async function decodeDataUrlToAsset(dataUrl, meta = {}) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const resp = await fetch(dataUrl);
  const blob = await resp.blob();
  const asset = await decodeMediaFileToAsset(blob, {
    id: meta.id,
    name: meta.name || '媒体图层',
    skipPersistDataUrl: true,
  });
  asset.persistDataUrl = dataUrl;
  return asset;
}

/**
 * 统一恢复单个媒体图层：优先读取 IndexedDB 二进制源，其次回退 legacy mediaDataUrl（并顺带回填 IndexedDB）
 */
export async function hydrateMediaAssetFromStore(
  layer,
  {
    storageOverride = null,
    decodeBlob = decodeMediaFileToAsset,
    decodeDataUrl = decodeDataUrlToAsset,
  } = {}
) {
  if (!layer || typeof layer !== 'object' || !layer.mediaId) {
    return { status: 'none', source: 'none', asset: null };
  }

  const stored = await loadMediaBlobFromStore(layer.mediaId, storageOverride);
  if (stored && (stored.blob || stored.buffer)) {
    try {
      const asset = await decodeBlob(stored.blob || stored.buffer, {
        id: layer.mediaId,
        name: layer.mediaName || stored.name || layer.name || '媒体图层',
        type: stored.type,
        skipPersistDataUrl: true,
      });
      if (asset) {
        return { status: 'restored', source: 'idb', asset };
      }
    } catch {
      // 继续尝试 dataUrl 回退
    }
  }

  if (typeof layer.mediaDataUrl === 'string' && layer.mediaDataUrl) {
    try {
      const asset = await decodeDataUrl(layer.mediaDataUrl, {
        id: layer.mediaId,
        name: layer.mediaName || layer.name || '媒体图层',
      });
      if (asset) {
        if (asset.rawBuffer) {
          saveMediaBlobToStore(
            layer.mediaId,
            asset.rawBuffer,
            { name: asset.name, type: asset.mimeType || 'image/gif' },
            storageOverride
          ).catch(() => {});
        }
        return { status: 'restored', source: 'dataUrl', asset };
      }
    } catch {
      // 回退失败视为缺失
    }
  }

  return { status: 'missing', source: 'none', asset: null };
}
