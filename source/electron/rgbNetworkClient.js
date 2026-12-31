/**
 * OpenFlux Hub — 局域网灯具与 DDP / E1.31 传输客户端（Main Process / CommonJS）
 *
 * 严格安全边界：
 * - 仅允许连接本机回环或私有局域网 IPv4（127.0.0.1 / 10.0.0.0/8 / 172.16.0.0/12 / 192.168.0.0/16）
 * - 零公网发包、零外部云端依赖、单次连接超时 1200ms
 */

const dgram = require('node:dgram');
const net = require('node:net');

const RGB_NETWORK_DEFAULT_PORTS = Object.freeze({
  ddp: 4048,
  e131: 5568,
  govee: 4003,
  yeelight: 55443,
});

const E131_CID = Buffer.from('4f70656e466c75784875625247423031', 'hex'); // 16-byte fixed CID

function isPrivateLanIp(host) {
  const s = String(host || '').trim();
  const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const octets = m.slice(1).map((n) => Number(n));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function buildDdpPacket(rgbBytes, offset = 0, seq = 1) {
  const src = Buffer.isBuffer(rgbBytes) ? rgbBytes : Buffer.from(rgbBytes || []);
  const maxBytes = Math.min(src.length, 1440);
  const dataLen = maxBytes - (maxBytes % 3);
  const pkt = Buffer.alloc(10 + dataLen);
  pkt[0] = 0x41; // version 1 + push flag
  pkt[1] = seq & 0x0f;
  pkt[2] = 0x0b; // RGB 24-bit unsigned
  pkt[3] = 0x01; // default output ID
  pkt.writeUInt32BE(Number(offset) >>> 0, 4);
  pkt.writeUInt16BE(dataLen, 8);
  if (dataLen > 0) {
    src.copy(pkt, 10, 0, dataLen);
  }
  return pkt;
}

function buildE131Packet(rgbBytes, universe = 1, seq = 1) {
  const src = Buffer.isBuffer(rgbBytes) ? rgbBytes : Buffer.from(rgbBytes || []);
  const dmxLen = Math.min(src.length, 510); // max 170 RGB pixels per universe
  const propCount = 1 + dmxLen; // start code + channels
  const pkt = Buffer.alloc(126 + dmxLen);

  // Root Layer (38 bytes)
  pkt.writeUInt16BE(0x0010, 0); // preamble size
  pkt.writeUInt16BE(0x0000, 2); // post-amble size
  Buffer.from('ASC-E1.17\0\0\0', 'ascii').copy(pkt, 4);
  pkt.writeUInt16BE(0x7000 | (110 + dmxLen), 16); // flags + length
  pkt.writeUInt32BE(0x00000004, 18); // VECTOR_ROOT_E131_DATA
  E131_CID.copy(pkt, 22);

  // Framing Layer (77 bytes)
  pkt.writeUInt16BE(0x7000 | (77 + dmxLen), 38);
  pkt.writeUInt32BE(0x00000002, 40); // VECTOR_E131_DATA_PACKET
  Buffer.from('OpenFlux Hub', 'ascii').copy(pkt, 44);
  pkt[108] = 100; // priority
  pkt.writeUInt16BE(0, 109); // sync address
  pkt[111] = seq & 0xff;
  pkt[112] = 0; // options
  pkt.writeUInt16BE(Math.max(1, Math.min(63999, Number(universe) || 1)), 113);

  // DMP Layer (11 bytes + dmx data)
  pkt.writeUInt16BE(0x7000 | (11 + dmxLen), 115);
  pkt[117] = 0x02; // VECTOR_DMP_SET_PROPERTY
  pkt[118] = 0xa1; // address type & data type
  pkt.writeUInt16BE(0, 119); // first property address
  pkt.writeUInt16BE(1, 121); // address increment
  pkt.writeUInt16BE(propCount, 123);
  pkt[125] = 0x00; // DMX512 start code
  if (dmxLen > 0) {
    src.copy(pkt, 126, 0, dmxLen);
  }
  return pkt;
}

function buildGoveeColorCommand(r, g, b) {
  return Buffer.from(
    JSON.stringify({
      msg: {
        cmd: 'colorwc',
        data: {
          color: { r: r & 255, g: g & 255, b: b & 255 },
          colorTemInKelvin: 0,
        },
      },
    }),
    'utf8'
  );
}

function buildYeelightRgbCommand(r, g, b, id = 1) {
  const rgbInt = ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
  return Buffer.from(
    `${JSON.stringify({ id, method: 'set_rgb', params: [rgbInt, 'smooth', 120] })}\r\n`,
    'utf8'
  );
}

function averageRgb(buf) {
  const count = Math.floor(buf.length / 3);
  if (count <= 0) return [0, 0, 0];
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < count; i += 1) {
    r += buf[i * 3];
    g += buf[i * 3 + 1];
    b += buf[i * 3 + 2];
  }
  return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
}

function createRgbNetworkManager() {
  let udpSocket = null;
  let seq = 1;
  const tcpSockets = new Map(); // host:port -> net.Socket

  const ensureUdp = () => {
    if (!udpSocket) {
      udpSocket = dgram.createSocket('udp4');
      udpSocket.on('error', () => {
        try {
          udpSocket.close();
        } catch {
          // ignore
        }
        udpSocket = null;
      });
    }
    return udpSocket;
  };

  const sendYeelightTcp = (host, port, payload) =>
    new Promise((resolve) => {
      const key = `${host}:${port}`;
      let sock = tcpSockets.get(key);
      if (sock && !sock.destroyed && sock.writable) {
        sock.write(payload, () => resolve({ ok: true }));
        return;
      }
      sock = net.createConnection({ host, port });
      sock.setTimeout(1200);
      tcpSockets.set(key, sock);
      const cleanup = () => {
        if (tcpSockets.get(key) === sock) tcpSockets.delete(key);
        try {
          sock.destroy();
        } catch {
          // ignore
        }
      };
      sock.once('connect', () => {
        sock.write(payload, () => resolve({ ok: true }));
      });
      sock.once('timeout', () => {
        cleanup();
        resolve({ ok: false, error: 'Yeelight 连接超时' });
      });
      sock.once('error', (err) => {
        cleanup();
        resolve({ ok: false, error: err?.message || 'Yeelight 连接失败' });
      });
      sock.once('close', () => {
        if (tcpSockets.get(key) === sock) tcpSockets.delete(key);
      });
    });

  const sendFrame = async ({ protocol, host, port, universe = 1, rgb = [] } = {}) => {
    const cleanHost = String(host || '').trim();
    if (!isPrivateLanIp(cleanHost)) {
      return { ok: false, error: '出于安全限制，仅允许发送至私有局域网或本机 IPv4 地址' };
    }
    const proto = String(protocol || 'ddp').toLowerCase();
    const defaultPort = RGB_NETWORK_DEFAULT_PORTS[proto] || 4048;
    const safePort = Number.isInteger(Number(port)) && Number(port) >= 1 && Number(port) <= 65535
      ? Number(port)
      : defaultPort;
    const rgbBuf = Buffer.isBuffer(rgb) ? rgb : Buffer.from(Array.isArray(rgb) ? rgb : []);
    if (rgbBuf.length < 3) return { ok: false, error: 'Empty RGB frame' };

    seq = (seq + 1) & 0xff;
    if (proto === 'yeelight') {
      const [r, g, b] = averageRgb(rgbBuf);
      return sendYeelightTcp(cleanHost, safePort, buildYeelightRgbCommand(r, g, b, seq || 1));
    }

    let pkt;
    if (proto === 'e131') {
      pkt = buildE131Packet(rgbBuf, universe, seq);
    } else if (proto === 'govee') {
      const [r, g, b] = averageRgb(rgbBuf);
      pkt = buildGoveeColorCommand(r, g, b);
    } else {
      pkt = buildDdpPacket(rgbBuf, 0, seq);
    }

    return new Promise((resolve) => {
      try {
        const sock = ensureUdp();
        sock.send(pkt, 0, pkt.length, safePort, cleanHost, (err) => {
          if (err) resolve({ ok: false, error: err.message });
          else resolve({ ok: true });
        });
      } catch (err) {
        resolve({ ok: false, error: err?.message || String(err) });
      }
    });
  };

  const stopAll = () => {
    if (udpSocket) {
      try {
        udpSocket.close();
      } catch {
        // ignore
      }
      udpSocket = null;
    }
    for (const sock of tcpSockets.values()) {
      try {
        sock.destroy();
      } catch {
        // ignore
      }
    }
    tcpSockets.clear();
    return { ok: true };
  };

  return {
    sendFrame,
    stopAll,
  };
}

module.exports = {
  RGB_NETWORK_DEFAULT_PORTS,
  isPrivateLanIp,
  buildDdpPacket,
  buildE131Packet,
  buildGoveeColorCommand,
  buildYeelightRgbCommand,
  createRgbNetworkManager,
};
