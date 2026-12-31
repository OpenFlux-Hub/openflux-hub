import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  connectRazerChroma,
  disconnectRazerChroma,
  isChromaLoopbackUrl,
  packRgbFrameToChromaPayload,
  rgbToChromaBgrInt,
} from '../../src/services/razerChromaBridge.js';
import {
  addRgbNetworkTarget,
  disconnectAllRgbNetwork,
  isValidPrivateLanIp,
  removeRgbNetworkTarget,
  validateRgbNetworkTarget,
} from '../../src/services/rgbNetworkBridge.js';
import featRazerChromaModule from '../../src/modules/feat-razer-chroma/index.js';
import featRgbNetworkModule from '../../src/modules/feat-rgb-network/index.js';
import { BUILTIN_MODULES, OPTIONAL_STORE_MODULES } from '../../src/modules/index.js';
import { capabilityBus } from '../../src/shell/CapabilityBus.js';
import { RGB_SYNC_CAPABILITY_ID } from '../../src/services/rgbSyncEngine.js';

const require = createRequire(import.meta.url);
const {
  buildDdpPacket,
  buildE131Packet,
  buildGoveeColorCommand,
  buildYeelightRgbCommand,
  isPrivateLanIp,
} = require('../../electron/rgbNetworkClient.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../..', 'src');

test('razerChromaBridge enforces loopback SSRF guard, packs BGR frames, and runs mock REST handshake/teardown', async () => {
  assert.equal(isChromaLoopbackUrl('http://127.0.0.1:54235/razer/chromasdk'), true);
  assert.equal(isChromaLoopbackUrl('http://localhost:54235/razer/chromasdk'), true);
  assert.equal(isChromaLoopbackUrl('https://evil.example.com/razer/chromasdk'), false);
  assert.equal(isChromaLoopbackUrl('http://192.168.1.20:54235/razer/chromasdk'), false);

  assert.equal(rgbToChromaBgrInt(0x11, 0x22, 0x33), 0x332211);
  const kbPayload = packRgbFrameToChromaPayload('keyboard', new Uint8Array([255, 0, 0, 0, 255, 0]));
  assert.equal(kbPayload.effect, 'CHROMA_CUSTOM');
  assert.equal(kbPayload.param.length, 6);
  assert.equal(kbPayload.param[0].length, 22);
  assert.equal(kbPayload.param[0][0], 0x0000ff);
  assert.equal(kbPayload.param[0][1], 0x00ff00);

  const mousePayload = packRgbFrameToChromaPayload('mouse', new Uint8Array([0, 0, 255]));
  assert.equal(mousePayload.effect, 'CHROMA_CUSTOM2');
  assert.equal(mousePayload.param.length, 9);
  assert.equal(mousePayload.param[0].length, 7);

  const requests = [];
  const mockFetch = async (url, init = {}) => {
    requests.push({ url, method: init.method || 'GET', body: init.body });
    if (init.method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ uri: 'http://127.0.0.1:54235/chromasdk/session-1' }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ result: 0 }) };
  };

  // Reject remote SSRF endpoint without calling fetch
  const blocked = await connectRazerChroma({ endpoint: 'http://8.8.8.8:54235/razer/chromasdk', fetchImpl: mockFetch });
  assert.equal(blocked.ok, false);
  assert.equal(requests.length, 0);

  // Full loopback handshake + frame push + DELETE teardown
  const res = await connectRazerChroma({
    endpoint: 'http://127.0.0.1:54235/razer/chromasdk',
    deviceTypes: ['keyboard'],
    fetchImpl: mockFetch,
  });
  assert.equal(res.ok, true);
  assert.equal(requests[0].method, 'POST');
  const provider = capabilityBus.getProvider('chroma:keyboard', RGB_SYNC_CAPABILITY_ID);
  assert.ok(provider, 'chroma:keyboard must be registered on capabilityBus');
  await provider.writeLiveRgbFrame(new Uint8Array([255, 128, 0]));
  assert.ok(requests.some((r) => r.method === 'PUT' && r.url.endsWith('/keyboard')));

  await disconnectRazerChroma({ fetchImpl: mockFetch });
  assert.ok(requests.some((r) => r.method === 'DELETE' && r.url.endsWith('/session-1')));
  assert.equal(capabilityBus.getProvider('chroma:keyboard', RGB_SYNC_CAPABILITY_ID), null);
});

test('rgbNetworkClient and rgbNetworkBridge enforce private LAN IPs and encode DDP/E1.31/Govee/Yeelight packets', () => {
  for (const okIp of ['127.0.0.1', '10.0.0.5', '172.16.0.10', '172.31.255.1', '192.168.1.50']) {
    assert.equal(isPrivateLanIp(okIp), true, `${okIp} should be allowed`);
    assert.equal(isValidPrivateLanIp(okIp), true, `${okIp} should be allowed in renderer validator`);
  }
  for (const badIp of ['8.8.8.8', '1.1.1.1', '172.32.0.1', 'example.com', '']) {
    assert.equal(isPrivateLanIp(badIp), false, `${badIp} must be rejected`);
    assert.equal(isValidPrivateLanIp(badIp), false, `${badIp} must be rejected in renderer validator`);
  }

  const ddp = buildDdpPacket(Buffer.from([255, 0, 128, 0, 255, 64]), 0, 3);
  assert.equal(ddp[0], 0x41);
  assert.equal(ddp[1], 3);
  assert.equal(ddp.readUInt16BE(8), 6);
  assert.deepEqual(Array.from(ddp.subarray(10)), [255, 0, 128, 0, 255, 64]);

  const e131 = buildE131Packet(Buffer.from([10, 20, 30]), 2, 7);
  assert.equal(e131.subarray(4, 13).toString('ascii'), 'ASC-E1.17');
  assert.equal(e131.readUInt16BE(113), 2);
  assert.equal(e131[111], 7);
  assert.equal(e131[125], 0x00);
  assert.deepEqual(Array.from(e131.subarray(126)), [10, 20, 30]);

  const govee = JSON.parse(buildGoveeColorCommand(12, 34, 56).toString('utf8'));
  assert.equal(govee.msg.cmd, 'colorwc');
  assert.deepEqual(govee.msg.data.color, { r: 12, g: 34, b: 56 });

  const yeelightRaw = buildYeelightRgbCommand(255, 0, 16, 5).toString('utf8');
  assert.ok(yeelightRaw.endsWith('\r\n'));
  const yeelight = JSON.parse(yeelightRaw.trim());
  assert.equal(yeelight.method, 'set_rgb');
  assert.equal(yeelight.params[0], 0xff0010);

  assert.equal(validateRgbNetworkTarget({ protocol: 'ddp', host: '8.8.8.8' }).ok, false);
  const added = addRgbNetworkTarget({ name: '桌后灯带', protocol: 'ddp', host: '192.168.1.88', port: 4048, ledCount: 60 });
  assert.equal(added.ok, true);
  assert.ok(capabilityBus.getProvider(`netrgb:${added.target.id}`, RGB_SYNC_CAPABILITY_ID));
  removeRgbNetworkTarget(added.target.id);
  disconnectAllRgbNetwork();
  assert.equal(capabilityBus.getProvider(`netrgb:${added.target.id}`, RGB_SYNC_CAPABILITY_ID), null);
});

test('feat-razer-chroma and feat-rgb-network satisfy SDK v1 optional plugin and zero-emoji contracts', () => {
  assert.equal(BUILTIN_MODULES.length, 4);
  assert.ok(OPTIONAL_STORE_MODULES.some((m) => m.manifest.id === 'feat-razer-chroma'));
  assert.ok(OPTIONAL_STORE_MODULES.some((m) => m.manifest.id === 'feat-rgb-network'));
  assert.equal(featRazerChromaModule.manifest.sdkApiVersion, 1);
  assert.equal(featRgbNetworkModule.manifest.sdkApiVersion, 1);

  for (const rel of [
    'services/razerChromaBridge.js',
    'services/rgbNetworkBridge.js',
    'modules/feat-razer-chroma/index.js',
    'modules/feat-rgb-network/index.js',
  ]) {
    const src = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
    assert.equal(/\p{Extended_Pictographic}/u.test(src), false, `Zero-emoji violation in ${rel}`);
  }
});
