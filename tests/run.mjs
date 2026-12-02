#!/usr/bin/env node
// 單一測試入口：依序執行建置一致性、9 組指紋、5 支規則測試與 25 關戰役 digest。
// 用法：
//   node tests/run.mjs             執行全部 Node 端檢查
//   node tests/run.mjs --quick     略過耗時項目（s4-env、s5b-layout、s5c-layout、digest）
//   node tests/run.mjs --update    重寫基準（fingerprints.json、digest.txt）並印出差異摘要
//   node tests/run.mjs --browser   一併執行 headless Chrome 冒煙與指紋比對
//   node tests/run.mjs --only=a,b  只執行指定檢查；--skip=a,b 略過指定檢查（CI 用來拆平行 job）
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runFingerprints } from './fingerprints.mjs';
import { runDigest } from './digest.mjs';
import { runBrowserChecks } from './browser.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(TESTS_DIR);

const argv = process.argv.slice(2);
const listArg = (k) => { const a = argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1).split(',').filter(Boolean) : null; };
const only = listArg('--only'), skip = listArg('--skip') || [];
const args = new Set(argv.filter(a => !a.startsWith('--only=') && !a.startsWith('--skip=')));
if (args.has('--help') || args.has('-h')) {
  console.log(`Usage: node tests/run.mjs [options]

Options:
  --quick     Skip slow checks (s4-env, s5b-layout, s5c-layout, digest)
  --update    Rewrite baselines (tests/baselines/fingerprints.json, digest.txt) and print diff summary
  --browser   Also run headless Chrome smoke & fingerprint parity checks (tests/browser.mjs)
  --only=a,b  Run only the named checks
  --skip=a,b  Skip the named checks
  -h, --help  Show this help`);
  process.exit(0);
}

const KNOWN_FLAGS = new Set(['--quick', '--update', '--browser']);
for (const a of args) {
  if (!KNOWN_FLAGS.has(a)) {
    console.error(`Unknown option: ${a} (use --help for usage)`);
    process.exit(2);
  }
}

const quick = args.has('--quick');
const update = args.has('--update');
const withBrowser = args.has('--browser');

function checkBuild() {
  const indexPath = path.join(ROOT, 'index.html');
  const before = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null;

  const res = spawnSync('python3', [path.join(ROOT, 'tools', 'build.py')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (res.error || res.status !== 0) {
    console.error('FAIL build: python3 tools/build.py failed');
    if (res.stdout) console.error(res.stdout.trim());
    if (res.stderr) console.error(res.stderr.trim());
    return false;
  }
  process.stdout.write(res.stdout);

  const after = fs.readFileSync(indexPath, 'utf8');

  // 驗證腳本本體不含 </script（僅允許 shell.html 原有的兩個結尾標籤）
  const closingTags = after.match(/<\/script/gi) || [];
  if (closingTags.length !== 2) {
    console.error(`FAIL build: expected exactly 2 "</script" tags from shell.html, found ${closingTags.length}`);
    if (before !== null && after !== before) fs.writeFileSync(indexPath, before, 'utf8');
    return false;
  }

  // 逐字比對建置前後的 index.html，確認已提交產物與 src/ 一致；若不一致則還原檔案避免測試污染工作區
  if (before !== after) {
    if (before !== null) fs.writeFileSync(indexPath, before, 'utf8');
    console.error('FAIL build: index.html does not match output of "python3 tools/build.py"');
    console.error(`  expected (on disk): ${before ? before.length : 0} bytes`);
    console.error(`  actual (rebuilt):   ${after.length} bytes`);
    console.error('  hint: run "python3 tools/build.py" to update index.html');
    return false;
  }

  console.log('PASS build: index.html matches tools/build.py and contains no embedded </script');
  return true;
}

function runScript(relPath) {
  const res = spawnSync(process.execPath, [path.join(ROOT, relPath)], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  return !res.error && res.status === 0;
}

const checks = [
  { name: 'build', slow: false, run: () => checkBuild() },
  { name: 'fingerprints', slow: false, run: () => runFingerprints({ update }).ok },
  { name: 's3-traits', slow: false, run: () => runScript('tests/s3-traits.mjs') },
  { name: 's4-env', slow: true, run: () => runScript('tests/s4-env.mjs') },
  { name: 's4b-boss', slow: false, run: () => runScript('tests/s4b-boss.mjs') },
  { name: 's5a-paths', slow: false, run: () => runScript('tests/s5a-paths.mjs') },
  { name: 's5b-layout', slow: true, run: () => runScript('tests/s5b-layout.mjs') },
  { name: 's5c-layout', slow: true, run: () => runScript('tests/s5c-layout.mjs') },
  { name: 's6-towers', slow: false, run: () => runScript('tests/s6-towers.mjs') },
  { name: 's7-econ', slow: false, run: () => runScript('tests/s7-econ.mjs') },
  { name: 'digest', slow: true, run: () => runDigest({ update }).ok },
];
if (withBrowser) {
  checks.push({ name: 'browser', slow: false, run: () => runBrowserChecks().ok });
}
for (const n of [...(only || []), ...skip]) {
  if (!checks.some(c => c.name === n)) {
    console.error(`Unknown check: ${n} (known: ${checks.map(c => c.name).join(', ')})`);
    process.exit(2);
  }
}

const totalT0 = performance.now();
const summary = [];
let failed = 0;

for (const c of checks) {
  const why = quick && c.slow ? '--quick' : only && !only.includes(c.name) ? '--only' : skip.includes(c.name) ? '--skip' : null;
  if (why) {
    console.log(`\n=== ${c.name} (SKIPPED by ${why}) ===`);
    summary.push({ name: c.name, status: 'SKIP', sec: 0 });
    continue;
  }
  console.log(`\n=== ${c.name} ===`);
  const t0 = performance.now();
  let ok = false;
  try {
    ok = !!c.run();
  } catch (err) {
    console.error(err);
    ok = false;
  }
  const sec = (performance.now() - t0) / 1000;
  summary.push({ name: c.name, status: ok ? 'PASS' : 'FAIL', sec });
  if (!ok) failed++;
}

const totalSec = (performance.now() - totalT0) / 1000;
console.log('\n=== Summary ===');
for (const s of summary) {
  const dur = s.status === 'SKIP' ? '-' : `${s.sec.toFixed(2)}s`;
  console.log(`  ${s.status.padEnd(4)}  ${s.name.padEnd(14)}  ${dur}`);
}
console.log(`Total: ${totalSec.toFixed(2)}s (${failed === 0 ? 'ALL PASSED' : `${failed} FAILED`})`);
process.exit(failed === 0 ? 0 : 1);
