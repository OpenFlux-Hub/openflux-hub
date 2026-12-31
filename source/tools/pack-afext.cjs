#!/usr/bin/env node
'use strict';

/**
 * AstraFlux-HUB `.afext` Extension Packager CLI
 *
 * Usage:
 *   node tools/pack-afext.cjs <extDir> [outPath] [--key <privateKeyPemPath>] [--store]
 */

const fs = require('fs');
const path = require('path');
const { packExtensionDirectory } = require('../electron/extensionManager.js');

function printUsage() {
  process.stderr.write(
    'Usage: node tools/pack-afext.cjs <extDir> [outPath] [--key <privateKeyPemPath>] [--store]\n'
  );
}

function parseArgs(argv) {
  const positional = [];
  let keyPath = process.env.AFEXT_PRIVATE_KEY_PATH || null;
  let storeOnly = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      return { help: true };
    }
    if (arg === '--key' || arg === '-k') {
      keyPath = argv[i + 1] || null;
      i += 1;
      continue;
    }
    if (arg === '--store') {
      storeOnly = true;
      continue;
    }
    positional.push(arg);
  }

  return {
    help: false,
    extDir: positional[0] || null,
    outPath: positional[1] || null,
    keyPath,
    storeOnly,
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.extDir) {
    printUsage();
    process.exit(args.help ? 0 : 1);
  }

  let privateKeyPem = process.env.AFEXT_PRIVATE_KEY_PEM || null;
  if (!privateKeyPem && args.keyPath) {
    privateKeyPem = fs.readFileSync(path.resolve(args.keyPath), 'utf8');
  }

  try {
    const summary = packExtensionDirectory(args.extDir, args.outPath || undefined, {
      privateKeyPem,
      compress: !args.storeOnly,
    });
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } catch (err) {
    process.stderr.write(`pack-afext failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { parseArgs, main };
