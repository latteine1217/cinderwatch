#!/usr/bin/env node
// 9 組行為指紋（3 核心 + 2 全怪物擴充 + 4 Boss 波）Node 端驗證與基準更新。
// 用法：node tests/fingerprints.mjs [--update]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim } from '../tools/sim.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const BASELINE_PATH = path.join(TESTS_DIR, 'baselines', 'fingerprints.json');

export const EXPRESSIONS = {
  FP: 'JSON.stringify([__cw.G.phase,__cw.G.lives,__cw.G.gold,__cw.G.slain,__cw.G.towers.map(t=>t.kind+t.lvl).join(","),__cw.G.mons.length,__cw.G.B.mirrored])',
  EXT: '(()=>{const W=__cw;W.build(0,"archer",2);W.build(1,"spire",2);W.build(2,"bombard",2);W.build(3,"guard",2);const ts=Object.keys(W.MON);let s=2;for(const t of ts){W.spawnMonster(t,{s:s,lat:0});s+=.9}for(let i=0;i<1200;i++)W.tick(1/30,false);const G=W.G;const st=G.mons.filter(m=>!m.dead).map(m=>m.type+":"+m.s.toFixed(3)+":"+m.lat.toFixed(3)+":"+m.hp.toFixed(2)+":"+(m.sumN||0)).join("|");let k=0;for(const c of st)k=(k*31+c.charCodeAt(0))>>>0;return JSON.stringify([G.phase,G.lives,G.gold,G.slain,G.mons.filter(m=>!m.dead).length,G.towers.map(t=>t.stun>0?1:0).join(""),k])})()',
  BOSS: 'JSON.stringify([__cw.G.phase,__cw.G.lives,__cw.G.gold,__cw.G.slain,__cw.G.mons.filter(m=>!m.dead).map(m=>m.type).join(","),__cw.G.mons.filter(m=>m.def.boss).map(m=>[m.type,+m.s.toFixed(3),+m.hp.toFixed(2),m.sumN])])',
};

export const CASES = [
  { name: 'FP', hash: 'seed=4&ff=60&manual=1' },
  { name: 'FP', hash: 'seed=4&board=1&ff=60&manual=1' },
  { name: 'FP', hash: 'seed=7&biome=frost&ff=120&manual=1' },
  { name: 'EXT', hash: 'seed=4&ff=3&manual=1' },
  { name: 'EXT', hash: 'seed=7&biome=frost&ff=3&manual=1' },
  { name: 'BOSS', hash: 'seed=4&biome=frost&k=4&ff=85&manual=1' },
  { name: 'BOSS', hash: 'seed=4&biome=fen&k=4&ff=85&manual=1' },
  { name: 'BOSS', hash: 'seed=4&biome=dunes&k=4&ff=85&manual=1' },
  { name: 'BOSS', hash: 'seed=4&biome=ember&k=4&ff=85&manual=1' },
];

export function loadBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) return new Map();
  const rows = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  return new Map(rows.map(r => [`${r.name}:${r.hash}`, r.expected]));
}

export function computeNodeFingerprint({ name, hash }) {
  const params = new URLSearchParams(hash);
  const opts = { seed: +params.get('seed') };
  if (params.has('board')) opts.board = +params.get('board');
  if (params.has('biome')) opts.biome = params.get('biome');
  if (params.has('k')) opts.k = +params.get('k');
  const sim = createSim(opts);
  sim.run(+params.get('ff'));
  if (name === 'FP') return sim.fingerprint();
  if (name === 'BOSS') return sim.bossFingerprint();
  if (name === 'EXT') {
    sim.build(0, 'archer', 2);
    sim.build(1, 'spire', 2);
    sim.build(2, 'bombard', 2);
    sim.build(3, 'guard', 2);
    let s = 2;
    for (const t of Object.keys(sim.MON)) {
      sim.spawnMonster(t, { s, lat: 0 });
      s += 0.9;
    }
    for (let i = 0; i < 1200; i++) sim.step(1 / 30);
    const G = sim.G;
    const st = G.mons
      .filter(m => !m.dead)
      .map(m => `${m.type}:${m.s.toFixed(3)}:${m.lat.toFixed(3)}:${m.hp.toFixed(2)}:${m.sumN || 0}`)
      .join('|');
    let h = 0;
    for (const c of st) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return JSON.stringify([
      G.phase, G.lives, G.gold, G.slain,
      G.mons.filter(m => !m.dead).length,
      G.towers.map(t => (t.stun > 0 ? 1 : 0)).join(''),
      h,
    ]);
  }
  throw new Error(`Unknown fingerprint type: ${name}`);
}

export function runFingerprints({ update = false } = {}) {
  const baseline = loadBaseline();
  const next = [];
  let failures = 0;
  let changed = 0;

  for (const item of CASES) {
    const key = `${item.name}:${item.hash}`;
    const expected = baseline.get(key);
    const actual = computeNodeFingerprint(item);
    next.push({ name: item.name, hash: item.hash, expected: actual });

    if (update) {
      if (expected !== actual) {
        changed++;
        console.log(`UPDATE [${item.name}] ${item.hash}`);
        console.log(`  old: ${expected ?? '(missing)'}`);
        console.log(`  new: ${actual}`);
      } else {
        console.log(`SAME   [${item.name}] ${item.hash}`);
      }
    } else if (expected === actual) {
      console.log(`PASS   [${item.name}] ${item.hash}`);
    } else {
      failures++;
      console.error(`FAIL   [${item.name}] ${item.hash}`);
      console.error(`  expected: ${expected ?? '(missing baseline)'}`);
      console.error(`  actual:   ${actual}`);
    }
  }

  if (update) {
    fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8');
    console.log(`fingerprints baseline: ${changed}/${CASES.length} changed -> ${path.relative(process.cwd(), BASELINE_PATH)}`);
    return { ok: true, changed, total: CASES.length };
  }

  const passed = CASES.length - failures;
  console.log(`fingerprints: ${passed}/${CASES.length} passed`);
  return { ok: failures === 0, failures, total: CASES.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const update = process.argv.includes('--update');
  const res = runFingerprints({ update });
  process.exit(res.ok ? 0 : 1);
}
