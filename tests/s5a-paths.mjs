#!/usr/bin/env node
// S5a 多路線介面自測。用法：node tests/s5a-paths.mjs
import assert from 'node:assert/strict';
import { createSim } from '../tools/sim.mjs';

const dt = 1 / 30;
const ok = (name, detail) => console.log(`PASS ${name}${detail ? ' :: ' + detail : ''}`);

// 幫戰場手動加上第二條路線（將 route0 複製並沿法線平移 shift，可選擇不同長度）
function addTestRoute(B, { shiftX = 4.0, shiftZ = 4.0, trimTail = 0, caveIdx = 0 } = {}) {
  const r0 = B.paths[0], n1 = r0.n - trimTail;
  const px = new Float32Array(n1), pz = new Float32Array(n1), py = new Float32Array(n1);
  const tx = new Float32Array(n1), tz = new Float32Array(n1);
  const ax = new Float32Array(n1), az = new Float32Array(n1);
  for (let i = 0; i < n1; i++) {
    px[i] = r0.px[i] + shiftX; pz[i] = r0.pz[i] + shiftZ; py[i] = r0.py[i];
    tx[i] = r0.tx[i]; tz[i] = r0.tz[i];
    ax[i] = r0.ax[i] + shiftX; az[i] = r0.az[i] + shiftZ;
  }
  const L1 = (n1 - 1) * 0.3;
  const r1 = { id: 1, caveIdx, n: n1, L: L1, px, pz, py, tx, tz, ax, az, drawFrom: 0, drawTo: n1 - 1 };
  B.paths.push(r1);
  B.maxL = Math.max(...B.paths.map(r => r.L));
  return r1;
}

function quiet(sim) {
  const G = sim.G;
  for (const m of G.mons) m.dead = true;
  G.mons.length = 0; G.queue = []; G.spawning = false; G.nextIn = 1e9; G.bossWave = false;
}

// === 1. 資料結構與 non-enumerable 別名 ===
{
  const sim = createSim({ seed: 4, ai: false });
  const B = sim.G.B;
  assert.equal(B.paths.length, 1);
  assert.equal(B.caves.length, 1);
  assert.equal(B.bridges.length, 1);
  assert.equal(B.crosses.length, 1);
  assert.equal(B.maxL, B.paths[0].L);
  assert.equal(B.px, B.paths[0].px);
  assert.equal(B.L, B.paths[0].L);
  assert.equal(B.cave, B.caves[0]);
  assert.equal(B.bridge, B.bridges[0]);
  assert.equal(B.cross, B.crosses[0]);
  const keys = new Set(Object.keys(B));
  for (const alias of ['px', 'pz', 'py', 'tx', 'tz', 'ax', 'az', 'n', 'L', 'cave', 'bridge', 'cross', 'ci0', 'wlc']) {
    assert.ok(!keys.has(alias), `alias B.${alias} must be non-enumerable`);
  }
  ok('資料結構與 non-enumerable 別名', `paths=${B.paths.length}, caves=${B.caves.length}, 14 個別名均為 non-enumerable`);
}

// === 2. pathAt / pathNear 與地面／飛行怪沿路線 1 移動，以及統一進度 ===
{
  const sim = createSim({ seed: 4, ai: false }); quiet(sim);
  const B = sim.G.B, r0 = B.paths[0];
  const r1 = addTestRoute(B, { shiftX: 5.0, shiftZ: 3.0, trimTail: 40 }); // r1 較短 12 格
  B.caves.push({ x: B.caves[0].x + 5.0, y: B.caves[0].y, z: B.caves[0].z + 3.0, s: B.caves[0].s, side: '-x' });
  r1.caveIdx = 1;

  const p0 = sim.pathAt(B, 15, {}, 0);
  const p1 = sim.pathAt(B, 15, {}, 1);
  assert.ok(Math.abs((p1.x - p0.x) - 5.0) < 1e-5, `pathAt(1) x offset (${p1.x - p0.x})`);
  assert.ok(Math.abs((p1.z - p0.z) - 3.0) < 1e-5, `pathAt(1) z offset (${p1.z - p0.z})`);

  const q1 = sim.pathNear(B, p1.x, p1.z, 15, 14, 1);
  assert.equal(q1.pi, 1);
  assert.ok(Math.abs(q1.s - 15) < 0.05 && Math.abs(q1.lat) < 0.05, `pathNear(1): s=${q1.s} lat=${q1.lat}`);

  const m0 = sim.spawnMonster('skel', { pi: 0, s: 15, lat: 0 });
  const m1 = sim.spawnMonster('skel', { pi: 1, s: 15, lat: 0 });
  m0.spdMul = m1.spdMul = 1;
  assert.equal(m0.pi, 0);
  assert.equal(m1.pi, 1);
  assert.ok(Math.abs((m1.x - m0.x) - 5.0) < 1e-5 && Math.abs((m1.z - m0.z) - 3.0) < 1e-5, 'spawnMonster pi=1 at route 1');

  sim.run(2.0);
  const exp1 = sim.pathAt(B, m1.s, {}, 1);
  assert.ok(Math.hypot(m1.x - exp1.x, m1.z - exp1.z) < 0.2, `m1 follows route 1 (${m1.x.toFixed(2)},${m1.z.toFixed(2)} vs ${exp1.x.toFixed(2)},${exp1.z.toFixed(2)})`);
  // 統一進度：r1 剩餘距離較短，m1.prog 應大於同 s 的 m0.prog
  const wantProg1 = 1 - Math.max(0, Math.min(1, (r1.L - m1.s) / B.maxL));
  assert.ok(Math.abs(m1.prog - wantProg1) < 1e-6, `unified prog ${m1.prog} vs ${wantProg1}`);
  assert.ok(m1.prog > m0.prog, `shorter route at same s has higher prog (${m1.prog.toFixed(3)} > ${m0.prog.toFixed(3)})`);

  // 飛怪從 cave 1 出發並沿 r1.ax/az 飛行
  const b1 = sim.spawnMonster('bat', { pi: 1 });
  assert.equal(b1.pi, 1);
  assert.ok(Math.hypot(b1.x - B.caves[1].x, b1.z - B.caves[1].z) < 2.0, 'bat pi=1 spawns at cave 1');
  sim.run(1.5);
  const wantBatProg = (1 - Math.max(0, Math.min(1, (r1.L - b1.s) / B.maxL))) * 0.98;
  assert.ok(Math.abs(b1.prog - wantBatProg) < 1e-6, `bat unified prog ${b1.prog} vs ${wantBatProg}`);
  ok('地面／飛行怪沿路線 1 移動與統一進度', `r0.L=${r0.L.toFixed(1)}, r1.L=${r1.L.toFixed(1)}, m0.prog=${m0.prog.toFixed(3)}, m1.prog=${m1.prog.toFixed(3)}`);
}

// === 3. 子怪繼承 pi（split、flying split、summon、revive） ===
{
  const sim = createSim({ seed: 4, ai: false }); quiet(sim);
  addTestRoute(sim.G.B, { shiftX: 5.0, shiftZ: 3.0 });

  // split (ground)
  const sl = sim.spawnMonster('slime', { pi: 1, s: 18, lat: 0 }); sl.vis = true;
  sim.hitMonster(sl, 9999, 'bolt', 0, 0, null);
  const slKids = sim.G.mons.filter(m => m.type === 'slimelet' && !m.dead);
  assert.equal(slKids.length, 2);
  assert.ok(slKids.every(k => k.pi === 1), 'slime split inherits pi=1');

  // split (flying)
  const mf = sim.spawnMonster('marshfly', { pi: 1, s: 20, x: sl.x, y: 3, z: sl.z }); mf.vis = true;
  sim.hitMonster(mf, 9999, 'bolt', 0, 0, null);
  const mfKids = sim.G.mons.filter(m => m.type === 'wisp' && !m.dead);
  assert.equal(mfKids.length, 2);
  assert.ok(mfKids.every(k => k.pi === 1), 'marshfly split inherits pi=1');

  // summon
  const nc = sim.spawnMonster('necro', { pi: 1, s: 24, lat: 0 }); nc.vis = true; nc.sumT = 0.02;
  let sumKids = null;
  for (let i = 0; i < 5; i++) {
    const ev = sim.step(dt).find(e => e.type === 'summon' && e.m === nc);
    if (ev) { sumKids = ev.kids; break; }
  }
  assert.ok(sumKids && sumKids.length === 2, 'necro summoned 2 skels');
  assert.ok(sumKids.every(k => k.pi === 1), 'summon kids inherit pi=1');

  // revive
  const rv = sim.spawnMonster('revenant', { pi: 1, s: 28, lat: 0 }); rv.vis = true;
  sim.hitMonster(rv, 9999, 'bolt', 0, 0, null);
  assert.equal(rv.pi, 1);
  sim.run(2.6);
  assert.equal(rv.pi, 1);
  assert.ok(rv.hp > 0 && !rv.dead, 'revenant revived on pi=1');
  ok('子怪繼承 pi', 'slime(2)、marshfly(2)、necro(2)、revenant(revive) 全部維持 pi=1');
}

// === 4. 不同 pi 的怪不會互相跟車，同 pi 會跟車 ===
{
  // 同 pi：快怪（rat）在慢怪（golem）後面，應該減速跟車
  const simSame = createSim({ seed: 4, ai: false }); quiet(simSame);
  addTestRoute(simSame.G.B, { shiftX: 5.0, shiftZ: 5.0 });
  const slow0 = simSame.spawnMonster('golem', { pi: 0, s: 15.0, lat: 0 }); slow0.spdMul = 1;
  const fast0 = simSame.spawnMonster('rat', { pi: 0, s: 14.1, lat: 0 }); fast0.spdMul = 1;
  simSame.step(dt);
  const vfSame = fast0.vf;

  // 不同 pi：同樣 s=15.0 與 s=14.1，但分別在 pi=0 與 pi=1，rat 不應減速
  const simDiff = createSim({ seed: 4, ai: false }); quiet(simDiff);
  addTestRoute(simDiff.G.B, { shiftX: 5.0, shiftZ: 5.0 });
  const slowD = simDiff.spawnMonster('golem', { pi: 0, s: 15.0, lat: 0 }); slowD.spdMul = 1;
  const fastD = simDiff.spawnMonster('rat', { pi: 1, s: 14.1, lat: 0 }); fastD.spdMul = 1;
  simDiff.step(dt);
  const vfDiff = fastD.vf;

  assert.ok(vfSame < fast0.def.spd * 0.7, `same pi should slow down (${vfSame.toFixed(3)} vs ${fast0.def.spd.toFixed(3)})`);
  assert.ok(Math.abs(vfDiff - fastD.def.spd) < 1e-5, `different pi should NOT slow down (${vfDiff.toFixed(3)} vs ${fastD.def.spd.toFixed(3)})`);
  ok('跨路線不互相跟車', `同 pi rat vf=${vfSame.toFixed(3)}（減速），不同 pi rat vf=${vfDiff.toFixed(3)}（全速 ${fastD.def.spd.toFixed(3)}）`);
}

// === 5. 多路 aura 世界距離 + 步兵世界距離攔截 + envRoad(s, pi) ===
{
  const sim = createSim({ mode: 'campaign', world: 2, stage: 1, ai: false }); quiet(sim);
  const B = sim.G.B;
  addTestRoute(B, { shiftX: 6.0, shiftZ: 6.0 });
  // aura：同 s 但距離 8.5 格（> 3.4），多路下不應加速
  const dr = sim.spawnMonster('drummer', { pi: 0, s: 15, lat: 0 }); dr.vis = true;
  const farM = sim.spawnMonster('skel', { pi: 1, s: 15, lat: 0 }); farM.vis = true;
  const nearM = sim.spawnMonster('skel', { pi: 0, s: 16, lat: 0 }); nearM.vis = true;
  sim.step(dt);
  assert.equal(nearM.haste, 0.3, 'same-route near monster receives aura');
  assert.equal(farM.haste, 0, 'far monster on route 1 with same s does NOT receive aura');

  // envRoad：為路線 1 補建 E.roads[1] 並驗證獨立查詢
  sim.G.env.roads.push(new Uint8Array(B.paths[1].n).fill(2));
  const dryIdx = sim.G.env.roads[0].findIndex((v, i) => v === 0 && i > 10);
  assert.equal(sim.envRoad(dryIdx * 0.3, 0), 0);
  assert.equal(sim.envRoad(dryIdx * 0.3, 1), 2);
  assert.equal(sim.envInMud(dryIdx * 0.3, 0), false);
  assert.equal(sim.envInMud(dryIdx * 0.3, 1), true);
  ok('多路 aura 與 envRoad(s, pi)', `nearM.haste=${nearM.haste}, farM.haste=${farM.haste}, envInMud(0)=false / envInMud(1)=true`);
}

// === 6. mirrorBoard 對兩條路線都正確交換，且漏登記時會 throw ===
{
  const sim0 = createSim({ seed: 4, board: 0, ai: false });
  const sim1 = createSim({ seed: 4, board: 1, ai: false });
  const B0 = sim0.G.B, B1 = sim1.G.B;
  assert.equal(B0.mirrored, false);
  assert.equal(B1.mirrored, true);

  // 比對內建 route0 鏡像：B1.paths[0].px[i] === B0.paths[0].pz[i]
  for (let i = 0; i < B0.paths[0].n; i++) {
    assert.equal(B1.paths[0].px[i], B0.paths[0].pz[i]);
    assert.equal(B1.paths[0].pz[i], B0.paths[0].px[i]);
    assert.equal(B1.paths[0].tx[i], B0.paths[0].tz[i]);
    assert.equal(B1.paths[0].tz[i], B0.paths[0].tx[i]);
  }
  assert.equal(B1.caves[0].x, B0.caves[0].z);
  assert.equal(B1.caves[0].z, B0.caves[0].x);
  assert.equal(B1.bridges[0].x, B0.bridges[0].z);
  assert.equal(B1.bridges[0].z, B0.bridges[0].x);

  // 構造含 2 條路線與 2 個洞穴的合成 B，驗證 mirrorBoard 同時交換兩條路線
  const rA = { n: 2, px: new Float32Array([1, 2]), pz: new Float32Array([10, 20]), tx: new Float32Array([0.6, 0.8]), tz: new Float32Array([0.8, 0.6]) };
  const rB = { n: 2, px: new Float32Array([3, 4]), pz: new Float32Array([30, 40]), tx: new Float32Array([1, 0]), tz: new Float32Array([0, 1]) };
  const fakeB = {
    mirrored: true,
    paths: [rA, rB],
    caves: [{ x: -14.5, z: 2.5 }, { x: -5.0, z: -14.5 }],
    mreg: [['paths', 'paths'], ['a', 'caves']],
  };
  sim1.mirrorBoard(fakeB);
  assert.deepEqual(Array.from(rA.px), [10, 20]);
  assert.deepEqual(Array.from(rA.pz), [1, 2]);
  assert.deepEqual(Array.from(rB.px), [30, 40]);
  assert.deepEqual(Array.from(rB.pz), [3, 4]);
  assert.deepEqual(Array.from(rB.tx), [0, 1]);
  assert.deepEqual(Array.from(rB.tz), [1, 0]);
  assert.deepEqual(fakeB.caves, [{ x: 2.5, z: -14.5 }, { x: -14.5, z: -5.0 }]);

  // 漏登記 'paths' 時應 throw（即使 mirrored === false 也 fail-fast）
  assert.throws(() => sim0.mirrorBoard({ mirrored: false, paths: [rA], mreg: [] }), /B\.paths/);
  // 漏登記 'caves' 時應 throw
  assert.throws(() => sim0.mirrorBoard({ mirrored: false, paths: [rA], caves: [{ x: 1, z: 2 }], mreg: [['paths', 'paths']] }), /B\.caves/);
  ok('mirrorBoard 雙路線交換與 fail-fast', '兩條路線與雙洞穴正確 x↔z 交換；漏登記 paths/caves 皆拋出錯誤');
}

console.log('\nALL S5A MULTI-PATH CHECKS PASSED');
