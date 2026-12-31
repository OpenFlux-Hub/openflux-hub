/**
 * 纯 JavaScript LZMA1 (FORMAT_ALONE) 解压器
 *
 * 用于解压 Vial 固件通过 Raw HID 0xFE 0x01 / 0xFE 0x02 返回的内嵌定义 JSON。
 * - 零第三方依赖、零原生二进制、无动态脚本执行
 * - 严格防护头部损坏、参数越界与解压炸弹（maxOutputBytes）
 */

const NUM_STATES = 12;
const NUM_POS_STATES_MAX = 16;
const NUM_LEN_TO_POS_STATES = 4;
const END_POS_MODEL_INDEX = 14;
const NUM_FULL_DISTANCES = 1 << (END_POS_MODEL_INDEX >> 1);
const ALIGN_BITS = 4;
const MATCH_MIN_LEN = 2;
const LOW_LEN_BITS = 3;
const MID_LEN_BITS = 3;
const HIGH_LEN_BITS = 8;
const BIT_MODEL_TOTAL = 1 << 11;
const PROB_INIT = BIT_MODEL_TOTAL >>> 1;
const MOVE_BITS = 5;
const TOP_VALUE = 1 << 24;

function initProbs(size) {
  const arr = new Uint16Array(size);
  arr.fill(PROB_INIT);
  return arr;
}

class RangeDecoder {
  constructor(bytes, offset) {
    this.bytes = bytes;
    this.pos = offset;
    this.range = 0xffffffff;
    this.code = 0;
    if (bytes.length - offset < 5) {
      throw new Error('LZMA 数据流不完整（缺少 Range Decoder 初始字节）');
    }
    // First byte is ignored in LZMA stream spec
    this.pos += 1;
    for (let i = 0; i < 4; i += 1) {
      this.code = ((this.code << 8) | this.readByte()) >>> 0;
    }
  }

  readByte() {
    if (this.pos >= this.bytes.length) return 0;
    const b = this.bytes[this.pos];
    this.pos += 1;
    return b;
  }

  normalize() {
    if ((this.range >>> 0) < TOP_VALUE) {
      this.range = (this.range << 8) >>> 0;
      this.code = ((this.code << 8) | this.readByte()) >>> 0;
    }
  }

  decodeBit(probs, index) {
    const prob = probs[index];
    const bound = ((this.range >>> 11) * prob) >>> 0;
    let bit;
    if ((this.code >>> 0) < bound) {
      this.range = bound;
      probs[index] = prob + ((BIT_MODEL_TOTAL - prob) >>> MOVE_BITS);
      bit = 0;
    } else {
      this.range = (this.range - bound) >>> 0;
      this.code = (this.code - bound) >>> 0;
      probs[index] = prob - (prob >>> MOVE_BITS);
      bit = 1;
    }
    this.normalize();
    return bit;
  }

  decodeDirectBits(numBits) {
    let result = 0;
    for (let i = numBits; i > 0; i -= 1) {
      this.range = this.range >>> 1;
      const t = ((this.code - this.range) >>> 31) ^ 1;
      if (t) {
        this.code = (this.code - this.range) >>> 0;
      }
      result = (result << 1) | t;
      this.normalize();
    }
    return result >>> 0;
  }

  decodeBitTree(probs, offset, numBits) {
    let m = 1;
    for (let i = 0; i < numBits; i += 1) {
      m = (m << 1) | this.decodeBit(probs, offset + m);
    }
    return m - (1 << numBits);
  }

  decodeBitTreeReverse(probs, offset, numBits) {
    let m = 1;
    let symbol = 0;
    for (let i = 0; i < numBits; i += 1) {
      const bit = this.decodeBit(probs, offset + m);
      m = (m << 1) | bit;
      symbol |= bit << i;
    }
    return symbol;
  }
}

class LenDecoder {
  constructor() {
    this.choice = initProbs(2);
    this.low = initProbs(NUM_POS_STATES_MAX * (1 << LOW_LEN_BITS));
    this.mid = initProbs(NUM_POS_STATES_MAX * (1 << MID_LEN_BITS));
    this.high = initProbs(1 << HIGH_LEN_BITS);
  }

  decode(rc, posState) {
    if (rc.decodeBit(this.choice, 0) === 0) {
      return rc.decodeBitTree(this.low, posState << LOW_LEN_BITS, LOW_LEN_BITS);
    }
    if (rc.decodeBit(this.choice, 1) === 0) {
      return (
        (1 << LOW_LEN_BITS) +
        rc.decodeBitTree(this.mid, posState << MID_LEN_BITS, MID_LEN_BITS)
      );
    }
    return (
      (1 << LOW_LEN_BITS) +
      (1 << MID_LEN_BITS) +
      rc.decodeBitTree(this.high, 0, HIGH_LEN_BITS)
    );
  }
}

function updateStateLit(state) {
  if (state < 4) return 0;
  if (state < 10) return state - 3;
  return state - 6;
}

function updateStateMatch(state) {
  return state < 7 ? 7 : 10;
}

function updateStateRep(state) {
  return state < 7 ? 8 : 11;
}

function updateStateShortRep(state) {
  return state < 7 ? 9 : 11;
}

/**
 * 解压 LZMA1 FORMAT_ALONE 字节流
 * @param {Uint8Array|ArrayBuffer} input
 * @param {{ maxOutputBytes?: number }} [options]
 * @returns {Uint8Array}
 */
export function decompressLzma(input, { maxOutputBytes = 256 * 1024 } = {}) {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : ArrayBuffer.isView(input)
          ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
          : null;

  if (!bytes || bytes.length < 13) {
    throw new Error('LZMA 数据头无效（长度不足 13 字节）');
  }

  const propByte = bytes[0];
  if (propByte >= 9 * 5 * 5) {
    throw new Error(`LZMA 属性字节越界: ${propByte}`);
  }
  const lc = propByte % 9;
  const rem = Math.floor(propByte / 9);
  const lp = rem % 5;
  const pb = Math.floor(rem / 5);
  if (lc > 8 || lp > 4 || pb > 4) {
    throw new Error('LZMA 参数 (lc/lp/pb) 非法');
  }

  // Parse 8-byte little-endian uncompressed size (0xFFFFFFFFFFFFFFFF = unknown / EOS)
  let outSizeLow = 0;
  let outSizeHigh = 0;
  for (let i = 0; i < 4; i += 1) {
    outSizeLow |= bytes[5 + i] << (i * 8);
    outSizeHigh |= bytes[9 + i] << (i * 8);
  }
  outSizeLow >>>= 0;
  outSizeHigh >>>= 0;
  const sizeKnown = !(outSizeLow === 0xffffffff && outSizeHigh === 0xffffffff);
  let targetSize = -1;
  if (sizeKnown) {
    if (outSizeHigh !== 0 || outSizeLow > maxOutputBytes) {
      throw new Error(`LZMA 目标解压体积超过安全上限 (${maxOutputBytes} 字节)`);
    }
    targetSize = outSizeLow;
  }

  const rc = new RangeDecoder(bytes, 13);

  const isMatch = initProbs(NUM_STATES * NUM_POS_STATES_MAX);
  const isRep = initProbs(NUM_STATES);
  const isRepG0 = initProbs(NUM_STATES);
  const isRepG1 = initProbs(NUM_STATES);
  const isRepG2 = initProbs(NUM_STATES);
  const isRep0Long = initProbs(NUM_STATES * NUM_POS_STATES_MAX);
  const posSlotDecoders = Array.from({ length: NUM_LEN_TO_POS_STATES }, () => initProbs(64));
  const posDecoders = initProbs(115);
  const alignDecoder = initProbs(1 << ALIGN_BITS);
  const litProbs = initProbs((0x300) << (lc + lp));
  const lenDecoder = new LenDecoder();
  const repLenDecoder = new LenDecoder();

  const lpMask = (1 << lp) - 1;
  const pbMask = (1 << pb) - 1;

  const out = [];
  let state = 0;
  let rep0 = 0;
  let rep1 = 0;
  let rep2 = 0;
  let rep3 = 0;
  let prevByte = 0;

  while (targetSize < 0 || out.length < targetSize) {
    const posState = out.length & pbMask;
    const statePos = (state << 4) + posState;

    if (rc.decodeBit(isMatch, statePos) === 0) {
      const litState = ((out.length & lpMask) << lc) + (prevByte >>> (8 - lc));
      const base = litState * 0x300;
      let symbol = 1;
      if (state >= 7) {
        const matchIdx = out.length - rep0 - 1;
        let matchByte = matchIdx >= 0 ? out[matchIdx] : 0;
        do {
          const matchBit = (matchByte >>> 7) & 1;
          matchByte = (matchByte << 1) & 0xff;
          const bit = rc.decodeBit(litProbs, base + ((1 + matchBit) << 8) + symbol);
          symbol = (symbol << 1) | bit;
          if (matchBit !== bit) break;
        } while (symbol < 0x100);
      }
      while (symbol < 0x100) {
        symbol = (symbol << 1) | rc.decodeBit(litProbs, base + symbol);
      }
      prevByte = symbol & 0xff;
      out.push(prevByte);
      if (out.length > maxOutputBytes) {
        throw new Error(`LZMA 解压输出超出安全上限 (${maxOutputBytes} 字节)`);
      }
      state = updateStateLit(state);
    } else {
      let len;
      if (rc.decodeBit(isRep, state) === 1) {
        if (rc.decodeBit(isRepG0, state) === 0) {
          if (rc.decodeBit(isRep0Long, statePos) === 0) {
            state = updateStateShortRep(state);
            const idx = out.length - rep0 - 1;
            if (idx < 0) throw new Error('LZMA 流损坏：ShortRep 偏移越界');
            prevByte = out[idx];
            out.push(prevByte);
            if (out.length > maxOutputBytes) {
              throw new Error(`LZMA 解压输出超出安全上限 (${maxOutputBytes} 字节)`);
            }
            continue;
          }
        } else {
          let dist;
          if (rc.decodeBit(isRepG1, state) === 0) {
            dist = rep1;
          } else {
            if (rc.decodeBit(isRepG2, state) === 0) {
              dist = rep2;
            } else {
              dist = rep3;
              rep3 = rep2;
            }
            rep2 = rep1;
          }
          rep1 = rep0;
          rep0 = dist;
        }
        len = repLenDecoder.decode(rc, posState) + MATCH_MIN_LEN;
        state = updateStateRep(state);
      } else {
        rep3 = rep2;
        rep2 = rep1;
        rep1 = rep0;
        len = lenDecoder.decode(rc, posState) + MATCH_MIN_LEN;
        state = updateStateMatch(state);

        const lenToPos = Math.min(len - MATCH_MIN_LEN, NUM_LEN_TO_POS_STATES - 1);
        const posSlot = rc.decodeBitTree(posSlotDecoders[lenToPos], 0, 6);
        if (posSlot >= 4) {
          const numDirectBits = (posSlot >>> 1) - 1;
          let dist = (2 | (posSlot & 1)) << numDirectBits;
          if (posSlot < END_POS_MODEL_INDEX) {
            dist += rc.decodeBitTreeReverse(
              posDecoders,
              dist - posSlot,
              numDirectBits
            );
          } else {
            dist += rc.decodeDirectBits(numDirectBits - ALIGN_BITS) << ALIGN_BITS;
            dist += rc.decodeBitTreeReverse(alignDecoder, 0, ALIGN_BITS);
          }
          rep0 = dist >>> 0;
          if (rep0 === 0xffffffff) {
            // End-of-stream marker
            break;
          }
        } else {
          rep0 = posSlot;
        }
      }

      if (rep0 >= out.length) {
        throw new Error(`LZMA 流损坏：字典回溯距离越界 (${rep0} >= ${out.length})`);
      }
      if (out.length + len > maxOutputBytes) {
        throw new Error(`LZMA 解压输出超出安全上限 (${maxOutputBytes} 字节)`);
      }
      for (let i = 0; i < len; i += 1) {
        const b = out[out.length - rep0 - 1];
        out.push(b);
      }
      prevByte = out[out.length - 1];
    }
  }

  return Uint8Array.from(out);
}

/**
 * 解压 Vial 固件 LZMA 定义并解析为 UTF-8 JSON 对象
 * @param {Uint8Array|ArrayBuffer} compressedBytes
 * @returns {object}
 */
export function parseVialDefinitionJson(compressedBytes) {
  const plainBytes = decompressLzma(compressedBytes, { maxOutputBytes: 256 * 1024 });
  const text = new TextDecoder('utf-8', { fatal: false }).decode(plainBytes);
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Vial 解压后的定义 JSON 必须是对象');
  }
  return parsed;
}
