/**
 * OpenFlux Hub — 零依赖本地 MCP Stdio 代理脚本
 *
 * 供 Cursor / Antigravity / Claude Desktop / Windsurf / Cline 等外部 Agent 通过 stdio 启动，
 * 并将 JSON-RPC 2.0 请求转发至本机回环地址 http://127.0.0.1:17420/mcp（严格禁止非回环地址）。
 *
 * 环境变量：
 * - OPENFLUX_MCP_URL   默认 http://127.0.0.1:17420/mcp
 * - OPENFLUX_MCP_TOKEN 在 OpenFlux Hub「神光同步 -> AI 创作 -> 外部 Agent / MCP」中复制
 */

import readline from 'node:readline';

const endpointRaw = process.env.OPENFLUX_MCP_URL || 'http://127.0.0.1:17420/mcp';
const token = process.env.OPENFLUX_MCP_TOKEN || '';

function isLoopbackUrl(raw) {
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (host === '127.0.0.1' || host === 'localhost' || host === '::1')
    );
  } catch {
    return false;
  }
}

function writeJsonRpc(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

if (!isLoopbackUrl(endpointRaw)) {
  process.stderr.write(`[openflux-mcp] Refused non-loopback endpoint: ${endpointRaw}\n`);
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

async function handleLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return;

  let reqObj;
  try {
    reqObj = JSON.parse(trimmed);
  } catch {
    writeJsonRpc({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON-RPC message' },
    });
    return;
  }

  const hasId = Object.prototype.hasOwnProperty.call(reqObj, 'id') && reqObj.id !== undefined;

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const resp = await fetch(endpointRaw, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqObj),
      signal: AbortSignal.timeout(10000),
    });

    if (resp.status === 204 || !hasId) {
      return;
    }

    const text = await resp.text();
    if (!resp.ok) {
      writeJsonRpc({
        jsonrpc: '2.0',
        id: reqObj.id,
        error: {
          code: -32000,
          message:
            resp.status === 401
              ? 'OpenFlux Hub MCP Token 校验失败，请在软件内重新复制配置'
              : `OpenFlux Hub MCP 返回 HTTP ${resp.status}: ${text.slice(0, 200)}`,
        },
      });
      return;
    }

    if (text.trim()) {
      process.stdout.write(`${text.trim()}\n`);
    }
  } catch (err) {
    if (!hasId) return;
    writeJsonRpc({
      jsonrpc: '2.0',
      id: reqObj.id,
      error: {
        code: -32000,
        message: `无法连接 OpenFlux Hub 本地 MCP 服务 (${endpointRaw})，请确认软件已打开且已开启「外部 Agent / MCP 直控」。详情: ${err?.message || err}`,
      },
    });
  }
}

rl.on('line', (line) => {
  handleLine(line).catch(() => {});
});
