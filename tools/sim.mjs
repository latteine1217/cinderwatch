#!/usr/bin/env node
// 無瀏覽器戰鬥模擬 harness：以 Node 載入 three 與模擬端 src/*.js，供指紋比對與規則測試使用。
// 用法：node tools/sim.mjs <seed> <秒數> [--board=N] [--biome=NAME] [--k=N] [--level=N] [--boss] [--ext]
// 模式選項：--mode= --world= --stage= --diff= --ai=0 --cleared= --unlocked= --stagesCleared= --towers= --retry --trace --layout
// 戰役長局：node tools/sim.mjs 0 900 --mode=campaign --world=2 --stage=3 --trace
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import * as THREE from '../vendor/three.module.min.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SIM_PREFIX = /^(00|10|29|30|31|32|33|60|61|62|6[3-9])-.*\.js$/;
const SIM_FILES = fs.readdirSync(path.join(ROOT, 'src')).filter(f => SIM_PREFIX.test(f)).sort();

export function createSim(opts = {}) {
  const simOpts = {
    seed: opts.seed !== undefined ? +opts.seed : opts.mode === 'title' ? undefined : 4,
    board: opts.board !== undefined ? +opts.board : 0,
    level: opts.level !== undefined ? +opts.level : 0,
    biome: opts.biome,
    k: opts.k !== undefined ? +opts.k : 0,
    mode: opts.mode, world: opts.world, stage: opts.stage, diff: opts.diff,
    ai: opts.ai, cleared: opts.cleared, unlocked: opts.unlocked, stagesCleared: opts.stagesCleared, towers: opts.towers, retry: !!opts.retry, trace: opts.trace,
  };
  const parts = SIM_FILES.map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'));

  // 模擬本身不需要任何瀏覽器物件；只給 buildBoard 的 mesh 建構留 2 行最小 MAT stub。
  const boot = `
MAT.world = new THREE.MeshBasicMaterial();
MAT.inst = MAT.world; MAT.water = MAT.world; MAT.dark = MAT.world; MAT.caster = MAT.world; MAT.fall = MAT.world;
function traceBoard() {
  return [G.world, G.stage, G.level, G.B.seed, G.B.mirrored, G.B.bio.key, G.press];
}
function traceEvents(events, prev) {
  for (const e of events) {
    if (e.type === 'stageClear') console.log(JSON.stringify([e, prev]));
    else if (e.type === 'stageRetry') console.log(JSON.stringify([e, traceBoard()]));
    else if (e.type === 'wave') console.log(JSON.stringify([{ type: e.type, k: G.k, maxK: G.maxK, boss: e.boss, bossName: e.bossName }, traceBoard()]));
    else if (e.type === 'phase') console.log(JSON.stringify([{ type: e.type, phase: e.phase }, traceBoard()]));
    else if (e.type === 'envStorm' || e.type === 'envRift') console.log(JSON.stringify([{ type: e.type, kind: G.env.kind, on: e.on, t: +e.t.toFixed(4), k: G.k, s: e.s, n: e.kids ? e.kids.length : e.burned.length }, traceBoard()]));
  }
}
simInit(OPTS);
if (OPTS.trace) traceEvents(EV);
EV.length = 0;
function step(rdt) {
  if (OPTS.retry && G.mode === 'campaign' && G.phase === 'defeat' && G.manual) retryStage();
  const prev = OPTS.trace && traceBoard();
  simStep(rdt);
  const out = EV.slice(); EV.length = 0;
  if (OPTS.trace) traceEvents(out, prev);
  return out;
}
function run(sec, hz = 30) {
  const n = Math.round(sec * hz), dt = 1 / hz;
  for (let i = 0; i < n; i++) step(dt);
}
function build(i, kind, lvl) {
  const pad = G.B.pads[i]; if (!pad || pad.tower) return;
  G.gold += 999; const t = buildTower(pad, kind, false);
  for (let j = 0; j < 90; j++) step(1 / 30);
  for (let l = 0; l < (lvl || 0); l++) { G.gold += 999; upgradeTower(t); for (let j = 0; j < 90; j++) step(1 / 30); }
  return t.kind + t.lvl;
}
function fingerprint() {
  return JSON.stringify([G.phase, G.lives, G.gold, G.slain, G.towers.map(t => t.kind + t.lvl).join(','), G.mons.length, G.B.mirrored]);
}
function bossFingerprint() {
  return JSON.stringify([G.phase, G.lives, G.gold, G.slain, G.mons.filter(m => !m.dead).map(m => m.type).join(','), G.mons.filter(m => m.def.boss).map(m => [m.type, +m.s.toFixed(3), +m.hp.toFixed(2), m.sumN])]);
}
return { G, EV, MON, BOSS_EX, TOWER, TOWER_KINDS, AI, STAGE_SPECS, genLayout, buildBoard, step, run, build, buildTower, upgradeTower, sellTower, callWaveEarly, castSpell, setManual, setPhase, startGame, retryStage, spawnMonster, hitMonster, slowMonster, fingerprint, bossFingerprint,
  campHp, campGold, availTowers, towerAvailable, auraRate, inRevealAura, envRule, envTip, envIs, envRoad, envInMud, envArchDmg, envSpireJump, envRate, envRange, envSpd, envManHurt, envWarm, envHotPads, envStatus, envForceStorm, strike, pathAt, pathNear, mirrorBoard };
`;

  const code = `(function(THREE, OPTS){\n'use strict';\n${parts.join('\n')}\n${boot}\n})`;
  const ctx = {
    console, Math, Array, Object, Set, Map, Float32Array, Uint16Array, Uint8Array, Int32Array,
    Error, JSON, isFinite, Number, String, location: { hash: '' },
  };
  return vm.runInNewContext(code, ctx)(THREE, simOpts);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pos = [], fl = {};
  for (const a of process.argv.slice(2)) {
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); fl[k] = v === undefined ? true : v; }
    else pos.push(a);
  }
  const seed = pos[0] !== undefined ? +pos[0] : undefined;
  const sec = pos[1] !== undefined ? +pos[1] : 60;
  const sim = createSim({ seed, board: fl.board, biome: fl.biome, k: fl.k, level: fl.level,
    mode: fl.mode, world: fl.world, stage: fl.stage, diff: fl.diff, ai: fl.ai !== '0', cleared: fl.cleared, unlocked: fl.unlocked ? fl.unlocked.split(',').map(Number) : undefined, stagesCleared: fl.stagesCleared, towers: fl.towers, retry: fl.retry, trace: fl.trace });
  if (fl.layout) {
    const B = sim.G.B, front = B.pads.filter(p => p.rel < .5).length, ls = B.paths.map(r => +r.L.toFixed(1));
    console.log(JSON.stringify([sim.G.stage, ls, B.pads.length, front, B.pads.length - front]));
    process.exit(0);
  }
  sim.run(sec);
  if (fl.ext) {
    sim.build(0, 'archer', 2); sim.build(1, 'spire', 2); sim.build(2, 'bombard', 2); sim.build(3, 'guard', 2);
    let s = 2; for (const t of Object.keys(sim.MON)) { sim.spawnMonster(t, { s, lat: 0 }); s += .9; }
    for (let i = 0; i < 1200; i++) sim.step(1 / 30);
    const G = sim.G;
    const st = G.mons.filter(m => !m.dead).map(m => m.type + ':' + m.s.toFixed(3) + ':' + m.lat.toFixed(3) + ':' + m.hp.toFixed(2) + ':' + (m.sumN || 0)).join('|');
    let h = 0; for (const c of st) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    console.log(JSON.stringify([G.phase, G.lives, G.gold, G.slain, G.mons.filter(m => !m.dead).length, G.towers.map(t => t.stun > 0 ? 1 : 0).join(''), h]));
  } else if (fl.boss) {
    console.log(sim.bossFingerprint());
  } else {
    console.log(sim.fingerprint());
  }
}
