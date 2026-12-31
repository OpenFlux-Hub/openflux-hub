/**
 * 爱发电 (Afdian) 赞助者名录零服务器同步脚本（供 GitHub Actions / 本地手动执行）
 *
 * 环境变量：
 * - AFDIAN_USER_ID      (必填) 爱发电创作者 user_id
 * - AFDIAN_TOKEN        (必填) 爱发电开放平台 API Token（仅存放于 Actions Secrets，严禁提交仓库）
 * - AFDIAN_CREATOR_URL  (可选) 爱发电创作者主页 URL，如 https://afdian.com/a/kutaze
 * - AFDIAN_OUTPUT_PATH  (可选) 输出 JSON 路径，默认 ../../software/sponsors.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const AFDIAN_QUERY_SPONSOR_URL = 'https://afdian.com/api/open/query-sponsor';
const DEFAULT_OUTPUT_PATH = path.resolve(__dirname, '../../software/sponsors.json');

/**
 * 严格按爱发电官方规范计算 32 位小写 MD5 签名：
 * md5(token + "params" + paramsStr + "ts" + ts + "user_id" + userId)
 */
export function buildAfdianSign({ token, userId, params, ts }) {
  const paramsStr = typeof params === 'string' ? params : JSON.stringify(params || {});
  const raw = `${String(token || '')}params${paramsStr}ts${String(ts)}user_id${String(userId || '')}`;
  return crypto.createHash('md5').update(raw, 'utf8').digest('hex');
}

/**
 * 脱敏归一化爱发电赞助记录（严格剔除邮箱/手机/地址/订单明细等隐私字段）
 */
export function normalizeAfdianSponsors(rawList = []) {
  if (!Array.isArray(rawList)) return [];
  const list = rawList
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const user = item.user && typeof item.user === 'object' ? item.user : {};
      const plans = Array.isArray(item.sponsor_plans) ? item.sponsor_plans : [];
      const primaryPlan = plans[0] && typeof plans[0] === 'object' ? plans[0] : {};
      const name = String(user.name || item.name || '爱发电支持者').trim().slice(0, 32);
      const avatar =
        typeof user.avatar === 'string' && /^https?:\/\//i.test(user.avatar) ? user.avatar : '';
      const allSumAmount = Number(item.all_sum_amount ?? item.allSumAmount ?? 0);
      const lastPayTime = Number(item.last_pay_time ?? item.lastPayTime ?? 0);
      const sponsorCount = Math.max(1, Number(item.sponsor_count ?? item.sponsorCount ?? 1) || 1);
      return {
        id: String(user.user_id || item.id || `afd_${idx + 1}`).slice(0, 48),
        name,
        avatar,
        channel: 'afdian',
        planName: String(primaryPlan.name || item.planName || '发电支持').trim().slice(0, 24),
        allSumAmount: Number.isFinite(allSumAmount) ? Number(allSumAmount.toFixed(2)) : 0,
        lastPayTime: Number.isFinite(lastPayTime) && lastPayTime > 0 ? lastPayTime : 0,
        sponsorCount,
        pinned: false,
      };
    });

  list.sort((a, b) => {
    if (b.allSumAmount !== a.allSumAmount) return b.allSumAmount - a.allSumAmount;
    return b.lastPayTime - a.lastPayTime;
  });
  return list;
}

export async function fetchAllAfdianSponsors({ userId, token, maxPages = 10 }) {
  const collected = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const ts = Math.floor(Date.now() / 1000);
    const paramsStr = JSON.stringify({ page });
    const sign = buildAfdianSign({ token, userId, params: paramsStr, ts });

    const res = await fetch(AFDIAN_QUERY_SPONSOR_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        params: paramsStr,
        ts,
        sign,
      }),
    });
    if (!res.ok) {
      throw new Error(`Afdian API HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json?.ec !== 200) {
      throw new Error(`Afdian API error ec=${json?.ec} em=${json?.em || ''}`);
    }
    const pageList = json?.data?.list;
    if (!Array.isArray(pageList) || pageList.length === 0) break;
    collected.push(...pageList);

    const totalPage = Number(json?.data?.total_page || 1);
    if (page >= totalPage) break;
  }
  return normalizeAfdianSponsors(collected);
}

async function runCli() {
  const userId = String(process.env.AFDIAN_USER_ID || '').trim();
  const token = String(process.env.AFDIAN_TOKEN || '').trim();
  const creatorUrl = String(process.env.AFDIAN_CREATOR_URL || 'https://afdian.com').trim();
  const outPath = process.env.AFDIAN_OUTPUT_PATH
    ? path.resolve(process.env.AFDIAN_OUTPUT_PATH)
    : DEFAULT_OUTPUT_PATH;

  if (!userId || !token) {
    console.log('[afdian-sync] AFDIAN_USER_ID or AFDIAN_TOKEN not set; skipping sync.');
    return;
  }

  const afdianSponsors = await fetchAllAfdianSponsors({ userId, token });
  const manualPath = process.env.MANUAL_SPONSORS_PATH
    ? path.resolve(process.env.MANUAL_SPONSORS_PATH)
    : path.resolve(__dirname, '../../software/manual-sponsors.json');
  let mergedSponsors = afdianSponsors;
  if (fs.existsSync(manualPath)) {
    try {
      const { mergeSponsors, normalizeManualSponsors } = await import(
        '../../server-afdian/afdian-server.mjs'
      );
      const rawManual = JSON.parse(fs.readFileSync(manualPath, 'utf8'));
      const manualSponsors = normalizeManualSponsors(rawManual);
      mergedSponsors = mergeSponsors(afdianSponsors, manualSponsors);
    } catch (err) {
      console.warn('[afdian-sync] Failed to load manual sponsors:', err?.message || err);
    }
  }
  const counts = {
    total: mergedSponsors.length,
    afdian: mergedSponsors.filter((sp) => (sp.channel || 'afdian') === 'afdian').length,
    manual: mergedSponsors.filter((sp) => sp.channel && sp.channel !== 'afdian').length,
    wechat: mergedSponsors.filter((sp) => sp.channel === 'wechat').length,
  };
  const payload = {
    schemaVersion: 1,
    provider: 'afdian',
    status: mergedSponsors.length > 0 ? 'live' : 'empty',
    creatorUrl,
    updatedAt: new Date().toISOString(),
    totalCount: mergedSponsors.length,
    counts,
    sponsors: mergedSponsors,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[afdian-sync] Synced ${mergedSponsors.length} sponsor(s) -> ${outPath}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runCli().catch((err) => {
    console.error('[afdian-sync] Failed:', err?.message || err);
    process.exit(1);
  });
}
