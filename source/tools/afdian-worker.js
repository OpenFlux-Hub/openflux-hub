/**
 * Cloudflare Worker 免费版：爱发电赞助名录秒级 Webhook + 边缘缓存回传 API 模板
 *
 * 部署步骤（零服务器、免费额度足够个人开源项目使用）：
 * 1. 登录 Cloudflare Dashboard -> Workers & Pages -> 创建 Worker 并粘贴本文件
 * 2. 在 Worker Settings -> Variables & Secrets 添加：
 *    - AFDIAN_USER_ID      (Text)
 *    - AFDIAN_TOKEN        (Secret)
 *    - AFDIAN_CREATOR_URL  (Text, 可选，如 https://afdian.com/a/yourname)
 * 3. 可选：在爱发电开发者后台将 Webhook URL 指向 https://<你的Worker域名>/api/afdian-webhook
 * 4. 客户端只需请求 GET https://<你的Worker域名>/api/sponsors 即可获取脱敏赞助者名录
 */

const AFDIAN_API = 'https://afdian.com/api/open/query-sponsor';
const CACHE_TTL_SEC = 300;

async function md5Hex(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('MD5', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function normalizeList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, idx) => {
      const user = item?.user || {};
      const plan = Array.isArray(item?.sponsor_plans) ? item.sponsor_plans[0] : null;
      return {
        id: String(user.user_id || `afd_${idx + 1}`).slice(0, 48),
        name: String(user.name || '爱发电支持者').trim().slice(0, 32),
        avatar: typeof user.avatar === 'string' && /^https?:\/\//i.test(user.avatar) ? user.avatar : '',
        planName: String(plan?.name || '发电支持').trim().slice(0, 24),
        allSumAmount: Number(item?.all_sum_amount || 0),
        lastPayTime: Number(item?.last_pay_time || 0),
        sponsorCount: Math.max(1, Number(item?.sponsor_count || 1)),
      };
    })
    .sort((a, b) => b.allSumAmount - a.allSumAmount || b.lastPayTime - a.lastPayTime);
}

async function queryAfdian(env) {
  const ts = Math.floor(Date.now() / 1000);
  const params = JSON.stringify({ page: 1 });
  const sign = await md5Hex(`${env.AFDIAN_TOKEN}params${params}ts${ts}user_id${env.AFDIAN_USER_ID}`);
  const resp = await fetch(AFDIAN_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: env.AFDIAN_USER_ID, params, ts, sign }),
  });
  const json = await resp.json();
  if (json?.ec !== 200) {
    throw new Error(`Afdian ec=${json?.ec}`);
  }
  const sponsors = normalizeList(json?.data?.list || []);
  return {
    schemaVersion: 1,
    provider: 'afdian',
    status: sponsors.length > 0 ? 'live' : 'empty',
    creatorUrl: env.AFDIAN_CREATOR_URL || 'https://afdian.com',
    updatedAt: new Date().toISOString(),
    totalCount: sponsors.length,
    sponsors,
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const cacheKey = new Request(`${url.origin}/api/sponsors`, { method: 'GET' });
    const cache = caches.default;

    if (url.pathname === '/api/afdian-webhook' && request.method === 'POST') {
      ctx.waitUntil(cache.delete(cacheKey));
      return new Response(JSON.stringify({ ec: 200, em: '' }), {
        headers: { 'Content-Type': 'application/json', ...cors },
      });
    }

    if (url.pathname === '/api/sponsors' && request.method === 'GET') {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      if (!env.AFDIAN_USER_ID || !env.AFDIAN_TOKEN) {
        return new Response(
          JSON.stringify({
            schemaVersion: 1,
            provider: 'afdian',
            status: 'pending_config',
            creatorUrl: env.AFDIAN_CREATOR_URL || 'https://afdian.com',
            updatedAt: null,
            totalCount: 0,
            sponsors: [],
          }),
          { headers: { 'Content-Type': 'application/json', ...cors } }
        );
      }

      const payload = await queryAfdian(env);
      const response = new Response(JSON.stringify(payload), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${CACHE_TTL_SEC}`,
          ...cors,
        },
      });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }

    return new Response('Not Found', { status: 404, headers: cors });
  },
};
