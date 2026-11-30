#!/usr/bin/env node
// Headless Chrome 冒煙測試與瀏覽器／Node 指紋一致性比對。
// 預設執行 seed=4&ff=60&manual=1 與 seed=4&board=1&ff=60&manual=1；加上 --all 可跑全部 9 組指紋。
// 用法：node tests/browser.mjs [--all]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CASES, EXPRESSIONS, computeNodeFingerprint, loadBaseline } from './fingerprints.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(TESTS_DIR);
const CDP_PATH = path.join(ROOT, 'tools', 'cdp.js');

const SMOKE_CASES = CASES.slice(0, 2); // seed=4&ff=60&manual=1 與 seed=4&board=1&ff=60&manual=1

export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const candidates = process.platform === 'darwin'
    ? [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
      ]
    : [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/snap/bin/chromium',
      ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  const names = process.platform === 'darwin'
    ? ['google-chrome', 'chromium']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  for (const name of names) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

export function runBrowserChecks({ all = false } = {}) {
  const chrome = findChrome();
  if (!chrome) {
    console.error('FAIL browser: Chrome/Chromium not found. Set CHROME=/path/to/chrome.');
    return { ok: false, failures: 1, total: 0 };
  }
  console.log(`Using Chrome: ${chrome}`);

  const baseline = loadBaseline();
  const selected = all ? CASES : SMOKE_CASES;
  let failures = 0;

  for (const item of selected) {
    const expr = EXPRESSIONS[item.name];
    const t0 = performance.now();
    const res = spawnSync(
      process.execPath,
      [CDP_PATH, item.hash, 'wait:300', `eval:${expr}`],
      {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 90000,
        env: { ...process.env, CHROME: chrome },
      },
    );
    const sec = ((performance.now() - t0) / 1000).toFixed(2);
    const combined = (res.stdout || '') + (res.stderr || '');

    if (res.error || res.status !== 0) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — cdp.js exited with ${res.status ?? res.error?.message}`);
      if (combined.trim()) console.error(combined.trim());
      continue;
    }

    if (/\[EXCEPTION\]/.test(combined)) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — browser [EXCEPTION] detected`);
      console.error(combined.trim());
      continue;
    }

    const match = res.stdout.match(/^eval> (.*)$/m);
    if (!match) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — missing eval> output`);
      console.error(combined.trim());
      continue;
    }

    let browserFp;
    try {
      browserFp = JSON.parse(match[1]);
      if (typeof browserFp !== 'string' || !Array.isArray(JSON.parse(browserFp))) {
        throw new Error('unexpected fingerprint payload');
      }
    } catch (err) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — invalid eval> JSON: ${err.message}`);
      console.error(`  raw: ${match[1]}`);
      continue;
    }

    const nodeFp = computeNodeFingerprint(item);
    const expected = baseline.get(`${item.name}:${item.hash}`);

    if (browserFp !== nodeFp) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — browser != Node`);
      console.error(`  browser: ${browserFp}`);
      console.error(`  node:    ${nodeFp}`);
      continue;
    }

    if (expected && browserFp !== expected) {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash} (${sec}s) — browser != baseline`);
      console.error(`  expected: ${expected}`);
      console.error(`  actual:   ${browserFp}`);
      continue;
    }

    console.log(`PASS   [${item.name}] ${item.hash} (${sec}s) ${browserFp}`);
  }

  const passed = selected.length - failures;
  console.log(`browser: ${passed}/${selected.length} passed`);
  return { ok: failures === 0, failures, total: selected.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const all = process.argv.includes('--all');
  const res = runBrowserChecks({ all });
  process.exit(res.ok ? 0 : 1);
}
