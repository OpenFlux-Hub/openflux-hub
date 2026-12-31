import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const ORG = (process.env.GITHUB_ORG || 'OpenFlux-Hub').trim();
const JSON_URL = `https://raw.githubusercontent.com/${ORG}/.github/main/profile/org-contributors.json`;
const RAW_AVATAR_BASE = `https://raw.githubusercontent.com/${ORG}/.github/main/profile/avatars`;
const START_MARKER = '<!-- ORG-CONTRIBUTORS:START -->';
const END_MARKER = '<!-- ORG-CONTRIBUTORS:END -->';
const MAX_PER_LINE = 10;

function escapeAttr(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function safeFileSlug(login) {
  return String(login)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-');
}

function buildReadmeBlock(contributors, eol) {
  const lines = ['<div align="center">'];
  for (let i = 0; i < contributors.length; i += MAX_PER_LINE) {
    const row = contributors.slice(i, i + MAX_PER_LINE);
    const tags = row.map((c) => {
      const login = String(c.login || '').trim();
      const slug = safeFileSlug(login);
      const href =
        typeof c.htmlUrl === 'string' && /^https:\/\//i.test(c.htmlUrl.trim())
          ? c.htmlUrl.trim()
          : `https://github.com/${encodeURIComponent(login)}`;
      const contributions = Math.max(0, Number.parseInt(c.contributions, 10) || 0);
      const repoCount = Math.max(1, Number.parseInt(c.repoCount, 10) || 1);
      const tooltip = `@${login} · ${contributions} 次提交 · ${repoCount} 个仓库`;
      return `<a href="${escapeAttr(href)}" title="${escapeAttr(tooltip)}" target="_blank" rel="noopener noreferrer"><img src="${RAW_AVATAR_BASE}/${slug}.svg" width="56" height="56" alt="${escapeAttr(`@${login}`)}" /></a>`;
    });
    lines.push(`  ${tags.join('&nbsp;')}`);
    if (i + MAX_PER_LINE < contributors.length) {
      lines.push('  <br/>');
    }
  }
  lines.push('</div>');
  return lines.join(eol);
}

async function main() {
  const res = await fetch(JSON_URL, {
    headers: { 'User-Agent': `${ORG}-readme-contributors-sync/1.0` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${JSON_URL}: HTTP ${res.status}`);
  }
  const data = await res.json();
  const contributors = Array.isArray(data?.contributors)
    ? data.contributors.filter((c) => c && typeof c.login === 'string' && c.login.trim())
    : [];
  if (contributors.length === 0) {
    throw new Error('No contributors found in org-contributors.json; aborting.');
  }

  const readme = fs.readFileSync(README_PATH, 'utf8');
  const startIdx = readme.indexOf(START_MARKER);
  const endIdx = readme.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing ${START_MARKER} / ${END_MARKER} markers in README.md`);
  }

  const eol = readme.includes('\r\n') ? '\r\n' : '\n';
  const replacement = `${START_MARKER}${eol}${buildReadmeBlock(contributors, eol)}${eol}${END_MARKER}`;
  const updated = `${readme.slice(0, startIdx)}${replacement}${readme.slice(endIdx + END_MARKER.length)}`;
  if (updated !== readme) {
    fs.writeFileSync(README_PATH, updated, 'utf8');
    console.log(`Updated README.md with ${contributors.length} org contributors.`);
  } else {
    console.log(`README.md contributors block already up to date (${contributors.length} contributors).`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
