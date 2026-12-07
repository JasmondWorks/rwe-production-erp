#!/usr/bin/env node
/**
 * Pre-commit malware / injection scanner.
 *
 * Introduced after supply-chain and editor-injection attacks that append a
 * payload to a build config — postcss.config.mjs being the usual target,
 * because almost nobody reads it and it executes on every build.
 *
 * Scans every STAGED file (the staged blob, not the working tree, so a clean
 * file on disk cannot hide a dirty index) for:
 *   - obfuscated payloads: long base64/hex blobs, escape-sequence runs,
 *     String.fromCharCode chains, decode-and-run pipelines
 *   - crypto-miner and wallet/RPC loaders
 *   - excessive whitespace padding used to push code off-screen
 *
 * Guarded config files are held to a stricter standard — in those, any of
 * child_process, eval/new Function, a network call, a filesystem write, or
 * growth beyond the reviewed baseline is refused outright.
 *
 * This file exempts itself from the content scans: it necessarily contains
 * every string it looks for. It is deliberately small and meant to be read in
 * review.
 *
 * Usage:  node scripts/check-injection.mjs [--all] [--baseline]
 *   --all       scan tracked files instead of the staged set
 *   --baseline  rewrite scripts/config-baseline.json from current sizes
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';

const REPO_ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim();

const BASELINE_PATH = join(REPO_ROOT, 'scripts', 'config-baseline.json');
const SELF = 'scripts/check-injection.mjs';

/**
 * The scanner and its test suite necessarily contain every string they search
 * for, so they are exempt from the content scans. Both are small and meant to
 * be read in review — that review is what protects them, not the scanner.
 */
const SELF_EXEMPT = new Set([SELF, 'scripts/check-injection.test.mjs']);

/**
 * Config files that execute during build or lint. Matched by basename so the
 * rule applies at any depth, and kept listed even when absent from the repo —
 * an injection attack's first move is to CREATE postcss.config.mjs.
 */
const GUARDED_CONFIGS = new Set([
  'postcss.config.mjs',
  'postcss.config.js',
  'postcss.config.cjs',
  'next.config.ts',
  'next.config.js',
  'next.config.mjs',
  'tailwind.config.ts',
  'tailwind.config.js',
  'eslint.config.mjs',
  'eslint.config.js',
  'vite.config.ts',
  'svelte.config.js',
]);

/** A guarded config may grow by at most this much beyond its baseline, in bytes. */
const MAX_CONFIG_GROWTH = 500;

/** Binaries are skipped for content; lockfiles are too noisy to scan. */
const SKIP_CONTENT =
  /\.(png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|eot|pdf|zip|gz|mp4|webm|wasm)$/i;
const LOCKFILES = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$/;

// ---------------------------------------------------------------------------
// Detectors
// ---------------------------------------------------------------------------

/** Refused anywhere in the repository. */
const MALWARE_RULES = [
  {
    id: 'crypto-miner',
    why: 'Crypto-miner loader',
    re: /\b(coinhive|cryptonight|cryptoloot|jsecoin|webminepool|minergate|xmrig|nicehash|deepminer)\b/i,
  },
  {
    id: 'stratum-pool',
    why: 'Mining pool endpoint',
    re: /stratum\+(tcp|ssl):\/\//i,
  },
  {
    id: 'wallet-exfil',
    why: 'Wallet or seed-phrase exfiltration',
    re: /\b(mnemonic|seed\s*phrase|privateKey|private_key|keystore)\b[\s\S]{0,120}?\b(fetch|axios|XMLHttpRequest|post)\b/i,
  },
  {
    id: 'rpc-loader',
    why: 'Wallet RPC / transaction loader',
    re: /\b(eth_sendTransaction|eth_sendRawTransaction|personal_sign|wallet_switchEthereumChain|signTransaction)\b/,
  },
  {
    id: 'decode-and-run',
    why: 'Decoded string handed to an executor',
    re: /\b(atob|Buffer\s*\.\s*from|unescape|decodeURIComponent)\s*\([\s\S]{0,200}?\b(eval|Function|execSync|exec|spawnSync|spawn|runInThisContext|runInNewContext)\b/,
  },
  {
    id: 'charcode-chain',
    why: 'String.fromCharCode obfuscation chain',
    // Six or more comma-separated codes is a payload, not a legitimate call.
    re: /fromCharCode\s*\(\s*(?:0x[0-9a-f]{1,4}|\d{1,4})\s*(?:,\s*(?:0x[0-9a-f]{1,4}|\d{1,4})\s*){5,}\)/i,
  },
  {
    id: 'escape-run',
    why: 'Long hex/unicode escape run (obfuscated string)',
    re: /(?:\\x[0-9a-f]{2}){24,}|(?:\\u[0-9a-f]{4}){20,}/i,
  },
  {
    id: 'base64-blob',
    why: 'Long base64 blob',
    // 240+ base64 characters on one line. Real code wraps; payloads do not.
    re: /['"`][A-Za-z0-9+/]{240,}={0,2}['"`]/,
  },
  {
    id: 'hex-blob',
    why: 'Long hex blob',
    re: /['"`](?:[0-9a-f]{2}){160,}['"`]/i,
  },
  {
    id: 'remote-pipe-shell',
    why: 'Remote script piped to a shell',
    re: /\b(curl|wget)\b[^\n|]{0,120}\|\s*(ba|z|k)?sh\b/i,
  },
  {
    id: 'env-exfil',
    why: 'Credential or environment read alongside a network call',
    re: /(\bprocess\.env\b|\.ssh\/|\.aws\/credentials|\.npmrc|id_rsa)[\s\S]{0,160}?\b(fetch|axios|XMLHttpRequest|net\.connect|https?\.request)\b/,
  },
];

/** Additionally refused inside guarded config files. */
const CONFIG_RULES = [
  {
    id: 'config-child-process',
    why: 'child_process in a build config',
    re: /\b(child_process)\b|\b(execSync|spawnSync|execFileSync|execFile|spawn|fork)\s*\(/,
  },
  {
    id: 'config-dynamic-eval',
    why: 'Dynamic code execution in a build config',
    re: /\beval\s*\(|\bnew\s+Function\s*\(|\bvm\s*\.\s*runIn\w+\s*\(/,
  },
  {
    id: 'config-network',
    why: 'Network call in a build config',
    // Client libraries must be matched in an IMPORT position, not merely
    // mentioned: an eslint config that forbids axios has to name axios, and
    // flagging that is a false positive.
    re: /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(|(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*)['"](?:axios|got|undici|node-fetch|superagent|(?:node:)?(?:http|https|net|dgram|tls))['"]|\b(https?|net|dgram|tls)\s*\.\s*(request|get|connect|createConnection)\s*\(/,
  },
  {
    id: 'config-fs-write',
    why: 'Filesystem write in a build config',
    re: /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|rmSync|unlinkSync|rename)\s*\(/,
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function stagedFiles() {
  return git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function trackedFiles() {
  return git(['ls-files'])
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The staged blob, so a tidy working tree cannot mask a dirty index. */
function stagedContent(path) {
  try {
    return execFileSync('git', ['show', `:${path}`], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

function workingContent(path) {
  const full = join(REPO_ROOT, path);
  return existsSync(full) ? readFileSync(full, 'utf8') : null;
}

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length;
}

function readBaseline() {
  if (!existsSync(BASELINE_PATH)) return {};
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')).configs ?? {};
  } catch {
    return {};
  }
}

/**
 * Padding check: a payload is often pushed far right or far down the file so a
 * casual glance shows nothing. Normal indentation never reaches these depths.
 */
function findPadding(content) {
  const findings = [];

  const indent = /^[ \t]{200,}\S/m.exec(content);
  if (indent) {
    findings.push({
      why: 'Line indented past 200 columns (code hidden off-screen)',
      rule: 'padding-indent',
      line: lineOf(content, indent.index),
    });
  }

  const trailing = /[ \t]{200,}$/m.exec(content);
  if (trailing) {
    findings.push({
      why: 'Over 200 characters of trailing whitespace',
      rule: 'padding-trailing',
      line: lineOf(content, trailing.index),
    });
  }

  const blanks = /(?:\r?\n[ \t]*){120,}\r?\n[ \t]*\S/.exec(content);
  if (blanks) {
    findings.push({
      why: 'Over 120 blank lines before further content (payload hidden below)',
      rule: 'padding-blanks',
      line: lineOf(content, blanks.index),
    });
  }

  return findings;
}

function scanContent(path, content) {
  const findings = [];
  const isGuardedConfig = GUARDED_CONFIGS.has(basename(path));
  const rules = isGuardedConfig ? [...MALWARE_RULES, ...CONFIG_RULES] : MALWARE_RULES;

  for (const rule of rules) {
    const match = rule.re.exec(content);
    if (match) {
      findings.push({
        why: rule.why,
        rule: rule.id,
        line: lineOf(content, match.index),
        excerpt: match[0].replace(/\s+/g, ' ').slice(0, 90),
      });
    }
  }

  findings.push(...findPadding(content));
  return findings;
}

/**
 * Size rule for guarded configs.
 *
 * Measures growth against a reviewed baseline rather than absolute size: this
 * repo's eslint configs are legitimately over 2 KB, while the attack being
 * defended against is a payload APPENDED to a config. 500 bytes of injected
 * code is caught either way, and a brand-new oversized config is refused.
 */
function scanConfigSize(path, content, baseline) {
  const bytes = Buffer.byteLength(content, 'utf8');
  const approved = baseline[path];

  if (approved === undefined) {
    if (bytes > MAX_CONFIG_GROWTH) {
      return [
        {
          why:
            `New guarded config is ${bytes} B, over the ${MAX_CONFIG_GROWTH} B limit for an ` +
            `unreviewed config. If legitimate, review it and run: node ${SELF} --baseline`,
          rule: 'config-new-oversized',
          line: 1,
        },
      ];
    }
    return [];
  }

  const growth = bytes - approved;
  if (growth > MAX_CONFIG_GROWTH) {
    return [
      {
        why:
          `Grew ${growth} B beyond its reviewed baseline of ${approved} B ` +
          `(limit ${MAX_CONFIG_GROWTH} B). If legitimate, review it and run: node ${SELF} --baseline`,
        rule: 'config-growth',
        line: 1,
      },
    ];
  }

  return [];
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const args = new Set(process.argv.slice(2));

if (args.has('--baseline')) {
  const configs = {};
  for (const path of trackedFiles()) {
    if (!GUARDED_CONFIGS.has(basename(path))) continue;
    const content = workingContent(path);
    if (content !== null) configs[path] = Buffer.byteLength(content, 'utf8');
  }

  const payload = {
    _comment:
      'Reviewed sizes of build configs, in bytes. Regenerate with: node scripts/check-injection.mjs --baseline. A diff here means a config changed size — read the diff before accepting it.',
    configs,
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);

  console.log(`Baseline written for ${Object.keys(configs).length} config file(s):`);
  for (const [path, bytes] of Object.entries(configs)) {
    console.log(`  ${path}  ${bytes} B`);
  }
  process.exit(0);
}

const useAll = args.has('--all');
const files = useAll ? trackedFiles() : stagedFiles();

if (files.length === 0) {
  process.exit(0);
}

const baseline = readBaseline();
const problems = [];
let scanned = 0;

for (const path of files) {
  if (SELF_EXEMPT.has(path)) continue;
  if (LOCKFILES.test(path)) continue;
  if (SKIP_CONTENT.test(path)) continue;

  const content = useAll ? workingContent(path) : stagedContent(path);
  if (content === null) continue;

  // A NUL byte means binary; git would not treat it as text either.
  if (content.includes('\u0000')) continue;

  scanned += 1;

  const findings = [];
  if (GUARDED_CONFIGS.has(basename(path))) {
    findings.push(...scanConfigSize(path, content, baseline));
  }
  findings.push(...scanContent(path, content));

  if (findings.length > 0) problems.push({ path, findings });
}

if (problems.length === 0) {
  console.log(`injection scan: ${scanned} file(s) clean`);
  process.exit(0);
}

const useColour = process.stderr.isTTY;
const red = (s) => (useColour ? `\u001b[31m${s}\u001b[0m` : s);
const bold = (s) => (useColour ? `\u001b[1m${s}\u001b[0m` : s);

console.error(red(bold('\nCOMMIT BLOCKED — possible injected payload\n')));

for (const { path, findings } of problems) {
  console.error(bold(path));
  for (const finding of findings) {
    console.error(`  line ${finding.line}: ${finding.why} [${finding.rule}]`);
    if (finding.excerpt) console.error(`    ${finding.excerpt}`);
  }
  console.error('');
}

console.error(
  'Read the flagged lines yourself before concluding this is a false positive.\n' +
    'To override a single commit: git commit --no-verify\n' +
    'Do not disable .githooks.\n',
);

process.exit(1);
