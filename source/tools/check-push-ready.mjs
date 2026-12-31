/**
 * OpenFlux Hub - 本地推送前安全与身份自检工具 (只读体检，零副作用)
 *
 * 用法：
 *   node source/tools/check-push-ready.mjs
 *   node source/tools/check-push-ready.mjs --strict   # 存在风险项时以退出码 1 结束
 *
 * 检查内容：
 *   1. 本地 Git user.name / user.email 是否仍为旧占位身份或非 GitHub noreply 邮箱
 *   2. origin 远程地址是否指向 OpenFlux-Hub/openflux-hub 且不含内嵌凭证
 *   3. 当前工作区/暂存区变更是否包含敏感扩展名、大文件 (>20 MB)、禁止目录或临时截图
 *   4. 暂存区文本变更是否疑似包含私钥头、明文 Token 或 Emoji（仅报路径与类别，不回显密钥内容）
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const STRICT = process.argv.includes('--strict');

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const BLOCKED_EXTS = new Set(['.pem', '.key', '.pfx', '.p12', '.exe', '.msi', '.zip', '.7z', '.dmg', '.node', '.dll']);
const BLOCKED_PREFIXES = ['installers/', '软件本体/', '软件本体(beta)/', 'source/public/exe/', '.env'];
const WARN_NAME_PATTERNS = [/^QQ_\d{4}-\d{2}-\d{2}_/i, /\.log$/i, /\.bak$/i];

const SECRET_RULES = [
  { label: '私钥文件头', regex: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/ },
  { label: 'GitHub 经典 PAT', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'GitHub Fine-grained PAT', regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
];
const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
const TEXT_EXTS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.json', '.md', '.yml', '.yaml', '.css', '.html', '.txt', '.toml', '.rs']);

function runGit(args, trim = true) {
  try {
    const out = execFileSync('git', args, { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return trim ? out.trim() : out.replace(/\r?\n$/, '');
  } catch {
    return '';
  }
}

const errors = [];
const warnings = [];
const oks = [];

function ok(msg) { oks.push(msg); }
function warn(msg) { warnings.push(msg); }
function fail(msg) { errors.push(msg); }

// 1. 检查 Git 身份
const userName = runGit(['config', '--local', 'user.name']) || runGit(['config', '--global', 'user.name']);
const userEmail = runGit(['config', '--local', 'user.email']) || runGit(['config', '--global', 'user.email']);
const branch = runGit(['branch', '--show-current']);

if (!userName || !userEmail) {
  fail('Git 提交身份未配置，请设置 user.name 与 GitHub noreply user.email');
} else if (/astraflux/i.test(userName) || /astraflux\.org$/i.test(userEmail)) {
  warn(`当前 Git 身份仍为旧占位值：${userName} <${userEmail}>，建议配置本人的 GitHub 用户名与 noreply 邮箱以记录个人贡献`);
} else if (/anthropic\.com$/i.test(userEmail) || /^claude$/i.test(userName)) {
  fail(`禁止将主提交身份设为第三方 AI 身份：${userName} <${userEmail}>`);
} else if (/@users\.noreply\.github\.com$/i.test(userEmail)) {
  ok(`Git 身份已使用隐私 noreply 邮箱：${userName} <${userEmail}>`);
} else {
  warn(`当前 Git 邮箱未使用 GitHub noreply：${userName} <${userEmail}>（公开仓库建议切换为 noreply 保护隐私）`);
}

if (branch) {
  ok(`当前分支：${branch}`);
}

// 2. 检查 origin 远程地址
const originUrl = runGit(['remote', 'get-url', 'origin']);
if (!originUrl) {
  warn('未检测到 origin 远程仓库');
} else if (/:\/\/[^/@]+@/.test(originUrl)) {
  fail('origin 远程 URL 中包含内嵌凭证/Token，请立即移除并改用 Git Credential Manager 或 SSH');
} else if (/github\.com[/:]OpenFlux-Hub\/openflux-hub(?:\.git)?$/i.test(originUrl)) {
  ok(`origin 指向官方主仓：${originUrl}`);
} else {
  warn(`origin 指向非常规地址：${originUrl}`);
}

// 3. 检查工作区与暂存区文件
const statusRaw = runGit(['status', '--porcelain', '-uall'], false);
const lines = statusRaw ? statusRaw.split(/\r?\n/).filter(Boolean) : [];
const stagedFiles = [];

for (const line of lines) {
  const code = line.slice(0, 2);
  let relPath = line.slice(3).trim();
  if (relPath.startsWith('"') && relPath.endsWith('"')) {
    try {
      relPath = JSON.parse(relPath);
    } catch {
      relPath = relPath.slice(1, -1);
    }
  }
  const arrowIdx = relPath.lastIndexOf(' -> ');
  if (arrowIdx !== -1) relPath = relPath.slice(arrowIdx + 4);
  const norm = relPath.replace(/\\/g, '/');
  const absPath = path.join(ROOT_DIR, relPath);
  const ext = path.extname(norm).toLowerCase();
  const baseName = path.basename(norm);
  const isStaged = code[0] !== ' ' && code[0] !== '?' && code[0] !== 'D';

  if (isStaged) stagedFiles.push({ norm, absPath, ext });

  if (BLOCKED_PREFIXES.some((prefix) => norm === prefix || norm.startsWith(prefix))) {
    const msg = `禁止提交路径：${norm}`;
    if (isStaged) fail(msg);
    else warn(`${msg}（当前未暂存，切勿 git add）`);
    continue;
  }

  if (BLOCKED_EXTS.has(ext)) {
    const msg = `敏感/二进制扩展名文件：${norm}`;
    if (isStaged) fail(msg);
    else warn(`${msg}（当前未暂存，切勿 git add）`);
    continue;
  }

  if (WARN_NAME_PATTERNS.some((re) => re.test(baseName))) {
    const msg = `疑似临时/调试文件：${norm}`;
    if (isStaged) fail(msg);
    else warn(`${msg}（当前未暂存）`);
  }

  if (fs.existsSync(absPath)) {
    const stat = fs.statSync(absPath);
    if (stat.isFile() && stat.size > MAX_FILE_BYTES) {
      const mb = (stat.size / (1024 * 1024)).toFixed(1);
      const msg = `超大文件（${mb} MB > 20 MB）：${norm}`;
      if (isStaged) fail(msg);
      else warn(`${msg}（安装包/压缩包应走 Release）`);
    }
  }
}

// 4. 扫描暂存区文本新增内容
if (stagedFiles.length === 0) {
  ok('暂存区为空（无待提交文件）');
} else {
  ok(`暂存区文件数：${stagedFiles.length}`);
  for (const item of stagedFiles) {
    if (!TEXT_EXTS.has(item.ext) || !fs.existsSync(item.absPath)) continue;
    const diff = runGit(['diff', '--cached', '--unified=0', '--', item.norm]);
    if (!diff) continue;
    const addedLines = diff
      .split(/\r?\n/)
      .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
      .map((l) => l.slice(1))
      .join('\n');

    for (const rule of SECRET_RULES) {
      if (rule.regex.test(addedLines)) {
        fail(`暂存区疑似包含${rule.label}：${item.norm}（已隐去内容）`);
      }
    }
    if (EMOJI_REGEX.test(addedLines)) {
      fail(`暂存区新增内容包含 Emoji：${item.norm}`);
    }
  }
}

// 输出摘要
console.log('=== OpenFlux Hub 推送前安全与身份自检 ===');
for (const m of oks) console.log(`[OK]   ${m}`);
for (const m of warnings) console.log(`[WARN] ${m}`);
for (const m of errors) console.log(`[FAIL] ${m}`);

console.log(`\n汇总：OK=${oks.length}, WARN=${warnings.length}, FAIL=${errors.length}`);
if (errors.length > 0 && STRICT) {
  process.exit(1);
}
if (errors.length > 0) {
  console.log('提示：存在阻断项，请修复后再提交/推送（加 --strict 可在 CI/Hook 中直接拦截）。');
}
