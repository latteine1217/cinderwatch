#!/usr/bin/env node
// 25 關戰役等價摘要（每關跑 300 s，每秒對完整 gameplay 狀態取 sha1）驗證與基準更新。
// 用法：node tests/digest.mjs [--update]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim } from '../tools/sim.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const BASELINE_PATH = path.join(TESTS_DIR, 'baselines', 'digest.txt');

const fmt = v => (typeof v === 'number' ? +v.toFixed(5) : v);

export function computeDigests() {
  const rows = [];
  for (let w = 0; w < 5; w++) {
    for (let s = 0; s < 5; s++) {
      const sim = createSim({ mode: 'campaign', world: w, stage: s, seed: 0 });
      const G = sim.G;
      const h = createHash('sha1');
      for (let t = 0; t < 300; t++) {
        sim.run(1);
        const st = [
          G.phase, G.k, G.gold, G.lives, G.slain, fmt(G.press), fmt(G.t),
          G.mons.map(m => [m.type, fmt(m.s), fmt(m.lat), fmt(m.hp), fmt(m.x), fmt(m.z), m.dead ? 1 : 0, fmt(m.prog)]),
          G.men.map(q => [fmt(q.x), fmt(q.z), fmt(q.hp), q.dead ? 1 : 0]),
          G.towers.map(o => [o.kind, o.lvl, o.state, fmt(o.cool || 0)]),
          G.zones ? G.zones.map(z => [fmt(z.x), fmt(z.z), fmt(z.t ?? z.life ?? 0)]) : 0,
          G.env ? [G.env.kind, G.env.on, fmt(G.env.t)] : 0,
        ];
        h.update(JSON.stringify(st));
      }
      const key = `w${w}-s${s}`;
      const line = `${key} ${h.digest('hex').slice(0, 16)} ${JSON.stringify(sim.fingerprint())}`;
      rows.push({ key, line });
    }
  }
  return rows;
}

function loadBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) return new Map();
  const map = new Map();
  for (const raw of fs.readFileSync(BASELINE_PATH, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const key = line.slice(0, line.indexOf(' '));
    map.set(key, line);
  }
  return map;
}

export function runDigest({ update = false } = {}) {
  const baseline = loadBaseline();
  const rows = computeDigests();
  let failures = 0;
  let changed = 0;

  for (const { key, line } of rows) {
    const expected = baseline.get(key);
    if (update) {
      if (expected !== line) {
        changed++;
        console.log(`UPDATE ${key}`);
        console.log(`  old: ${expected ?? '(missing)'}`);
        console.log(`  new: ${line}`);
      }
    } else if (expected !== line) {
      failures++;
      console.error(`FAIL   ${key}`);
      console.error(`  expected: ${expected ?? '(missing baseline)'}`);
      console.error(`  actual:   ${line}`);
    }
  }

  if (update) {
    fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
    fs.writeFileSync(BASELINE_PATH, rows.map(r => r.line).join('\n') + '\n', 'utf8');
    console.log(`digest baseline: ${changed}/${rows.length} changed -> ${path.relative(process.cwd(), BASELINE_PATH)}`);
    return { ok: true, changed, total: rows.length };
  }

  const passed = rows.length - failures;
  console.log(`digest: ${passed}/${rows.length} campaign stages passed`);
  return { ok: failures === 0, failures, total: rows.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const update = process.argv.includes('--update');
  const res = runDigest({ update });
  process.exit(res.ok ? 0 : 1);
}
