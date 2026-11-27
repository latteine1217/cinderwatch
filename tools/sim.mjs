#!/usr/bin/env node
// 無瀏覽器戰鬥模擬 harness：以 Node 載入 three 與模擬端 src/*.js，供指紋比對與規則測試使用。
// 用法：node tools/sim.mjs <seed> <秒數> [--board=N] [--biome=NAME] [--k=N] [--level=N] [--boss] [--ext]
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import * as THREE from '../vendor/three.module.min.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SIM_FILES = [
  '00-util.js', '10-gfx.js', '29-biome.js', '30-layout.js', '31-terrain.js',
  '32-props.js', '33-flora.js', '60-towers.js', '61-monsters.js', '62-game.js',
  '63-tower-archer.js', '64-tower-bombard.js', '65-tower-spire.js', '66-tower-guard.js',
];

export function createSim(opts = {}) {
  const seed = opts.seed !== undefined ? +opts.seed : 4;
  const board = opts.board !== undefined ? +opts.board : 0;
  const level = opts.level !== undefined ? +opts.level : 0;
  const biome = opts.biome;
  const k = opts.k !== undefined ? +opts.k : 0;
  const parts = SIM_FILES.map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'));

  // 模擬本身不需要任何瀏覽器物件；只給 buildBoard 的 mesh 建構留 3 行最小 MAT stub。
  const boot = `
MAT.world = new THREE.MeshBasicMaterial();
MAT.inst = MAT.world; MAT.water = MAT.world; MAT.dark = MAT.world; MAT.caster = MAT.world; MAT.fall = MAT.world;
G.boardSeed = ${seed}; G.boardIndex = ${board}; G.level = ${level};
{
  const bio = ${JSON.stringify(biome)};
  const bi = bio === undefined ? -1 : BIOMES.findIndex(b => b.key === bio || b.name.toLowerCase() === String(bio).toLowerCase());
  BIOME.start = (bi >= 0 ? bi : bio !== undefined && isFinite(+bio) ? +bio : 0) - G.boardIndex;
}
G.B = buildBoard(G.boardSeed++, G.boardIndex++);
beginBattle(true); EV.length = 0;
if (${k}) G.k = ${k};
function step(rdt) {
  EV.length = 0;
  simStep(rdt);
  return EV.slice();
}
function run(sec, hz = 30) {
  const n = Math.round(sec * hz), dt = 1 / hz;
  for (let i = 0; i < n; i++) step(dt);
}
function build(i, kind, lvl) {
  const pad = G.B.pads[i]; if (pad.tower) return;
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
return { G, EV, MON, TOWER, TOWER_KINDS, AI, step, run, build, buildTower, upgradeTower, sellTower, callWaveEarly, setManual, setPhase, spawnMonster, hitMonster, fingerprint, bossFingerprint };
`;

  const code = `(function(THREE){\n'use strict';\n${parts.join('\n')}\n${boot}\n})`;
  const ctx = {
    console, Math, Array, Object, Set, Map, Float32Array, Uint16Array, Uint8Array, Int32Array,
    Error, JSON, isFinite, Number, String, location: { hash: '' },
  };
  return vm.runInNewContext(code, ctx)(THREE);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pos = [], fl = {};
  for (const a of process.argv.slice(2)) {
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); fl[k] = v === undefined ? true : v; }
    else pos.push(a);
  }
  const seed = pos[0] !== undefined ? +pos[0] : 4;
  const sec = pos[1] !== undefined ? +pos[1] : 60;
  const sim = createSim({ seed, board: fl.board, biome: fl.biome, k: fl.k, level: fl.level });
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
