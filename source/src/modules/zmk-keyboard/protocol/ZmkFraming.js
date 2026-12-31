/**
 * ZMK Studio Serial Framing Codec (SoF 0xAB / Esc 0xAC / EoF 0xAD)
 *
 * Pure JS zero-dependency framing layer matching ZMK Studio RPC transport specification.
 */

export const ZMK_FRAME_SOF = 0xab;
export const ZMK_FRAME_ESC = 0xac;
export const ZMK_FRAME_EOF = 0xad;
export const ZMK_MAX_FRAME_BYTES = 65536;

function needsEscape(byte) {
  return byte === ZMK_FRAME_SOF || byte === ZMK_FRAME_ESC || byte === ZMK_FRAME_EOF;
}

/**
 * Encode a raw Protobuf payload into a framed ZMK Studio packet.
 * @param {Uint8Array|number[]} payloadBytes
 * @returns {Uint8Array}
 */
export function encodeZmkFrame(payloadBytes) {
  const src =
    payloadBytes instanceof Uint8Array
      ? payloadBytes
      : Uint8Array.from(Array.isArray(payloadBytes) ? payloadBytes : []);

  if (src.length > ZMK_MAX_FRAME_BYTES) {
    throw new RangeError(`ZMK frame payload exceeds limit (${src.length} > ${ZMK_MAX_FRAME_BYTES})`);
  }

  let extra = 0;
  for (let i = 0; i < src.length; i += 1) {
    if (needsEscape(src[i])) extra += 1;
  }

  const out = new Uint8Array(2 + src.length + extra);
  let pos = 0;
  out[pos++] = ZMK_FRAME_SOF;
  for (let i = 0; i < src.length; i += 1) {
    const b = src[i];
    if (needsEscape(b)) {
      out[pos++] = ZMK_FRAME_ESC;
    }
    out[pos++] = b;
  }
  out[pos++] = ZMK_FRAME_EOF;
  return out;
}

/**
 * Create a streaming state-machine parser for incoming ZMK Studio byte chunks.
 * Resilient to arbitrary fragmentation, coalesced frames, leading noise, and oversize frames.
 *
 * @param {(frame: Uint8Array) => void} onFrame
 * @param {{ maxBytes?: number, onError?: (err: Error) => void }} [options]
 */
export function createZmkFrameParser(onFrame, options = {}) {
  const maxBytes =
    typeof options.maxBytes === 'number' && options.maxBytes > 0
      ? Math.floor(options.maxBytes)
      : ZMK_MAX_FRAME_BYTES;
  const onError = typeof options.onError === 'function' ? options.onError : null;

  let state = 'idle'; // 'idle' | 'inFrame' | 'escaped'
  let buffer = [];

  const reset = () => {
    state = 'idle';
    buffer = [];
  };

  const emitError = (err) => {
    reset();
    if (onError) onError(err);
  };

  const pushByte = (byte) => {
    if (buffer.length >= maxBytes) {
      emitError(new RangeError(`ZMK incoming frame exceeded ${maxBytes} bytes`));
      return false;
    }
    buffer.push(byte);
    return true;
  };

  const feed = (chunk) => {
    if (!chunk) return;
    const bytes =
      chunk instanceof Uint8Array
        ? chunk
        : ArrayBuffer.isView(chunk)
          ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
          : Uint8Array.from(Array.isArray(chunk) ? chunk : []);

    for (let i = 0; i < bytes.length; i += 1) {
      const b = bytes[i];

      if (state === 'idle') {
        if (b === ZMK_FRAME_SOF) {
          buffer = [];
          state = 'inFrame';
        }
        continue;
      }

      if (state === 'escaped') {
        if (!pushByte(b)) continue;
        state = 'inFrame';
        continue;
      }

      // state === 'inFrame'
      if (b === ZMK_FRAME_ESC) {
        state = 'escaped';
        continue;
      }
      if (b === ZMK_FRAME_SOF) {
        // Re-sync cleanly on unexpected start-of-frame marker
        buffer = [];
        state = 'inFrame';
        continue;
      }
      if (b === ZMK_FRAME_EOF) {
        const frame = Uint8Array.from(buffer);
        reset();
        if (typeof onFrame === 'function') {
          onFrame(frame);
        }
        continue;
      }

      pushByte(b);
    }
  };

  return { feed, reset };
}
