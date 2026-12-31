import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHostServices } from '../../src/shell/HostServices.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('HostServices.toast unwraps object-style { message, type } payloads so ToastProvider never receives a nested object', () => {
  const received = [];
  const host = createHostServices(
    'mchose-mouse',
    { id: 'mchose-mouse', permissions: ['notify'] },
    { toast: (payload) => received.push(payload) }
  );

  host.toast({ message: 'MCHOSE A5 V3 Ultra+ 已连接', type: 'success', duration: 2500 });
  host.toast.error({ message: '写入失败', type: 'error' });
  host.toast('普通文本提示', { type: 'info' });

  assert.equal(received.length, 3);
  assert.equal(typeof received[0].message, 'string');
  assert.equal(received[0].message, 'MCHOSE A5 V3 Ultra+ 已连接');
  assert.equal(received[0].type, 'success');
  assert.equal(received[0].duration, 2500);

  assert.equal(typeof received[1].message, 'string');
  assert.equal(received[1].message, '写入失败');
  assert.equal(received[1].type, 'error');

  assert.equal(received[2].message, '普通文本提示');
  assert.equal(received[2].type, 'info');
});

test('ToastProvider defensively unwraps nested message objects to prevent React error #31', () => {
  const toastSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/ToastProvider.jsx'), 'utf8');
  assert.ok(toastSrc.includes('while (cur && typeof cur === \'object\''), 'ToastProvider must recursively unwrap nested message objects');
  assert.ok(toastSrc.includes("if (typeof message !== 'string')"), 'ToastProvider must coerce non-string toast messages safely');
});
