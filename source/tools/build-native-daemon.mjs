import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.resolve(__dirname, '..');
const crateDir = path.join(sourceRoot, 'native', 'openflux-daemon');
const outDir = path.join(sourceRoot, 'electron', 'bin');
const outExe = path.join(outDir, 'openflux-daemon.exe');
// Use an ASCII-only target dir so MinGW/GNU ld works even when the repo path contains CJK chars.
const targetDir = process.env.OPENFLUX_DAEMON_TARGET_DIR || path.join(os.tmpdir(), 'openflux-daemon-target');

function hasGnuToolchain() {
  try {
    const out = execSync('rustup toolchain list', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.includes('stable-x86_64-pc-windows-gnu');
  } catch {
    return false;
  }
}

const useGnu = hasGnuToolchain();
const cargoCmd = useGnu
  ? `cargo +stable-x86_64-pc-windows-gnu build --release --offline --target-dir "${targetDir}"`
  : `cargo build --release --offline --target-dir "${targetDir}"`;

console.log(`[build-native-daemon] Running: ${cargoCmd}`);
execSync(cargoCmd, { cwd: crateDir, stdio: 'inherit' });

const builtExe = path.join(targetDir, 'release', 'openflux-daemon.exe');
if (!fs.existsSync(builtExe)) {
  throw new Error(`Expected built daemon binary not found: ${builtExe}`);
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(builtExe, outExe);

const buf = fs.readFileSync(outExe);
const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
console.log(
  `[build-native-daemon] Ready: ${outExe} (${(buf.length / 1024).toFixed(1)} KB, sha256=${sha256.slice(0, 16)}...)`
);
