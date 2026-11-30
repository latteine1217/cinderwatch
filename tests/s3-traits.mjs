#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createSim } from '../tools/sim.mjs';

function makeCleanSim(opts = {}) {
  const sim = createSim(Object.assign({ seed: 4, biome: 'ashen', ai: false }, opts));
  sim.setManual(true);
  // 清掉開局怪並拉長下一波等待，確保單元測試獨立
  for (const m of sim.G.mons) m.dead = true;
  sim.G.nextIn = 9999;
  sim.step(1 / 30);
  return sim;
}

// 1. shield：吸收傷害、weak 1.5 倍、免疫減速、破盾事件、回盾
{
  const sim = makeCleanSim({ biome: 'frost' });
  const m = sim.spawnMonster('rimeguard', { s: 12, lat: 0 });
  const sh0 = m.sh;
  assert.ok(Math.abs(sh0 - m.maxHp * 0.45) < 1e-6, 'initial shield = maxHp * 0.45');

  // 有護盾時免疫 slowMonster
  sim.slowMonster(m, 0.5, 4);
  assert.equal(m.slowF, 0, 'shield blocks slowMonster');

  // 一般傷害（bolt）1.0x 由盾吸收，hp 不扣
  sim.hitMonster(m, 10, 'bolt', 0, 0, null);
  assert.ok(Math.abs(m.sh - (sh0 - 10)) < 1e-6, 'non-weak damage absorbed 1x');
  assert.equal(m.hp, m.maxHp, 'hp untouched while shield holds');

  // weak 傷害（arrow）1.5x 對盾生效
  const shBeforeWeak = m.sh;
  sim.hitMonster(m, 10, 'arrow', 0, 0, null);
  assert.ok(Math.abs(m.sh - (shBeforeWeak - 15)) < 1e-6, 'weak arrow deals 1.5x to shield');
  assert.equal(m.hp, m.maxHp, 'hp still untouched');

  // 超過 delay (6s) 沒受擊後每秒回復 10% 盾量
  const shBeforeRegen = m.sh;
  sim.run(5.5);
  assert.equal(m.sh, shBeforeRegen, 'no regen before delay');
  sim.run(1.5); // 總計 7.0s，回復約 1.0s => ~10% maxSh
  assert.ok(m.sh > shBeforeRegen + m.maxSh * 0.08 && m.sh < shBeforeRegen + m.maxSh * 0.14, `shield regen ~10%/s (got ${m.sh - shBeforeRegen} vs ${m.maxSh * 0.1})`);

  // 打爆護盾應發出 shieldBreak 並允許減速，溢出傷害扣到 hp
  const m2 = sim.spawnMonster('anubis', { s: 14, lat: 0 });
  const need = m2.sh;
  sim.hitMonster(m2, need / 1.5 + 20, 'bolt', 0, 0, null); // anubis weak='bolt'
  const evs = sim.step(1 / 30);
  assert.equal(m2.sh, 0, 'shield broken');
  assert.ok(Math.abs(m2.hp - (m2.maxHp - 20)) < 1e-4, `overflow damage applied to hp (${m2.hp} vs ${m2.maxHp - 20})`);
  assert.ok(evs.some(e => e.type === 'shieldBreak' && e.m === m2), 'shieldBreak event emitted');
  sim.slowMonster(m2, 0.5, 4);
  assert.ok(m2.slowF > 0, 'slow works after shield breaks');
  console.log('PASS shield');
}

// 2. hex：塔冷卻／充能變慢，女妖離開後恢復
{
  const sim = makeCleanSim({ biome: 'ashen' });
  sim.build(0, 'bombard', 0);
  sim.build(1, 'spire', 0);
  const t0 = sim.G.towers[0];
  const t1 = sim.G.towers[1];
  t0.cool = 2.0;

  // 在 t0 旁生成 banshee（半徑 4.5）
  const b = sim.spawnMonster('banshee', { s: 10, x: t0.x + 1.0, y: t0.y + 2.0, z: t0.z + 1.0 });
  let hexEv = false;
  for (let i = 0; i < 10; i++) {
    const evs = sim.step(1 / 30);
    if (evs.some(e => e.type === 'hex')) hexEv = true;
  }
  assert.ok(hexEv, 'hex event emitted');
  assert.ok(t0.hexT > 1.0, 'tower hexT set');
  assert.equal(t0.hexMul, 0.72, 'tower hexMul = 0.72');

  // 測量 0.3s 內 bombard 冷卻推進量應約為 0.3 * 0.72 = 0.216（而非 0.3）
  b.dead = true; // 先移除 banshee，但 t0.hexT 仍有 >1.5s
  sim.step(1 / 30);
  t0.cool = 2.0;
  for (let i = 0; i < 9; i++) sim.step(1 / 30); // 0.3s
  const coolDropHex = 2.0 - t0.cool;
  assert.ok(coolDropHex < 0.25 && coolDropHex > 0.19, `hexed cool drop ~0.216 (got ${coolDropHex.toFixed(4)})`);

  // 等 hexT 歸零後恢復 1.0
  sim.run(2.2);
  assert.equal(t0.hexT, 0, 'hexT expired');
  assert.equal(t0.hexMul, 1, 'hexMul restored to 1');
  t0.cool = 2.0;
  for (let i = 0; i < 9; i++) sim.step(1 / 30); // 0.3s
  const coolDropNorm = 2.0 - t0.cool;
  assert.ok(Math.abs(coolDropNorm - 0.3) < 1e-4, `restored cool drop = 0.3 (got ${coolDropNorm.toFixed(4)})`);
  assert.ok(t1 !== null, 'second tower ok');
  console.log('PASS hex');
}

// 3. burrow：潛行加速、免疫 arrow/bolt/sword、archer 跳過但 bombard 可瞄、blast 1.25x 並震出
{
  const sim = makeCleanSim({ biome: 'dunes' });
  const m = sim.spawnMonster('sandwurm', { s: 10, lat: 0 });
  m.vis = true;
  assert.equal(m.burrowed, false, 'starts above ground');

  // 推進超過 up (3.2s) 進入潛行
  let downEv = false;
  for (let i = 0; i < 105; i++) { // 3.5s
    const evs = sim.step(1 / 30);
    if (evs.some(e => e.type === 'burrow' && e.down)) downEv = true;
  }
  assert.ok(downEv && m.burrowed, 'sandwurm burrowed after 3.2s');

  // 潛行中免疫 arrow / bolt / sword
  const hp0 = m.hp;
  assert.equal(sim.hitMonster(m, 30, 'arrow', 0, 0, null), false, 'immune to arrow');
  assert.equal(sim.hitMonster(m, 30, 'bolt', 0, 0, null), false, 'immune to bolt');
  assert.equal(sim.hitMonster(m, 30, 'sword', 0, 0, null), false, 'immune to sword');
  assert.equal(m.hp, hp0, 'hp unchanged after immune hits');

  // 潛行中 archer 不射擊，bombard 會瞄準開砲
  // 找一個距離 m 適當的 pad（介於 bombard minRange 2.3 與 archer range 6.2 之間）
  const padIdx = sim.G.B.pads.findIndex(p => { const d = Math.hypot(p.x - m.x, p.z - m.z); return d > 2.5 && d < 6.0; });
  assert.ok(padIdx >= 0, 'found nearby pad');
  // 為了穩定測試，把 sandwurm 移到 pad0 射程內且剛潛行
  const sim2 = makeCleanSim({ biome: 'dunes' });
  sim2.build(0, 'archer', 0);
  sim2.build(1, 'bombard', 0);
  const ta = sim2.G.towers[0], tb = sim2.G.towers[1];
  const sw = sim2.spawnMonster('sandwurm', { s: tb.pad.s, lat: 0 });
  sw.vis = true; sw.burT = 3.3; sw.burrowed = true;
  // 確認 archer 不會向潛行怪發箭（把 sw 放在 archer 射程內）
  const sw2 = sim2.spawnMonster('sandwurm', { s: ta.pad.s, lat: 0 });
  sw2.vis = true; sw2.burT = 3.3; sw2.burrowed = true;
  ta.archers[0].cool = 0; ta.archers[0].draw = 1;
  sim2.step(1 / 30);
  assert.equal(sim2.G.arrows.length, 0, 'archer skips burrowed sandwurm');

  // 受到 blast 傷害 1.25x 並立刻震出地面、重置計時
  const hpBeforeBlast = m.hp;
  sim.hitMonster(m, 40, 'blast', 0, 0, null);
  const evs = sim.step(1 / 30);
  assert.equal(m.burrowed, false, 'blast forces unburrow');
  assert.ok(m.burT < 0.2, `burrow timer reset (got ${m.burT.toFixed(3)})`);
  assert.ok(Math.abs(m.hp - (hpBeforeBlast - 50)) < 1e-4, `blast deals 1.25x (${hpBeforeBlast - m.hp} vs 50)`);
  assert.ok(evs.some(e => e.type === 'burrow' && !e.down && e.forced), 'forced unburrow event emitted');
  console.log('PASS burrow');
}

// 4. hazard：死亡留下毒區、扣步兵血、蟲類加速 20%、上限 16、crumble 清空
{
  const sim = makeCleanSim({ biome: 'fen' });
  sim.build(0, 'guard', 0);
  sim.run(1.5); // 等步兵走到路上就位
  assert.ok(sim.G.men.length > 0, 'footman spawned');
  const f = sim.G.men[0];

  // 在步兵腳下擊殺 plaguebearer
  const pb = sim.spawnMonster('plaguebearer', { s: f.s, lat: f.lat });
  pb.vis = true;
  sim.hitMonster(pb, 9999, 'bolt', 0, 0, null);
  const evs = sim.step(1 / 30);
  assert.ok(evs.some(e => e.type === 'zone'), 'zone event emitted');
  assert.equal(sim.G.zones.length, 1, '1 zone active');

  // 在毒區內生成一隻 spider，確認 zHaste = 0.2 且步兵持續扣血
  const sp = sim.spawnMonster('spider', { s: f.s, lat: f.lat });
  sp.vis = true;
  const fHp0 = f.hp;
  sim.run(1.0);
  assert.ok(f.hp < fHp0 - 5.5, `footman took poison dps (lost ${(fHp0 - f.hp).toFixed(2)})`);
  assert.ok(sp.zHaste === 0.2 || sp.s > f.s + 1.5, 'spider hastened by poison zone');

  // 上限 16 取代最舊者
  const oldest = sim.G.zones[0];
  for (let i = 0; i < 18; i++) {
    const p = sim.spawnMonster('plaguebearer', { s: 8 + i * 0.5, lat: 0 });
    p.vis = true;
    sim.hitMonster(p, 9999, 'bolt', 0, 0, null);
  }
  assert.equal(sim.G.zones.length, 16, 'zones capped at 16');
  assert.ok(!sim.G.zones.includes(oldest), 'oldest zone evicted');

  // crumble 清空 zones
  sim.setPhase('crumble');
  assert.equal(sim.G.zones.length, 0, 'crumble clears zones');
  console.log('PASS hazard');
}

// 5. revive：首次歸零倒地不可選為目標與不移動、delay 後以 45% 復活、最多復活一次
{
  const sim = makeCleanSim({ biome: 'ashen' });
  sim.build(0, 'archer', 0);
  const ta = sim.G.towers[0];
  const r = sim.spawnMonster('revenant', { s: ta.pad.s, lat: 0 });
  r.vis = true;

  // 第一次打死 -> 倒地
  sim.hitMonster(r, 9999, 'bolt', 0, 0, null);
  assert.equal(r.dead, false, 'not dead on first lethal hit');
  assert.equal(r.hp, 0, 'hp is 0 while down');
  assert.ok(r.downT > 2.0, `downT set (${r.downT})`);
  const sDown = r.s;

  // 倒地期間不可被選為目標、不移動、免疫攻擊
  ta.archers[0].cool = 0; ta.archers[0].draw = 1;
  sim.run(1.0);
  assert.equal(sim.G.arrows.length, 0, 'archer does not target downed revenant');
  assert.equal(r.s, sDown, 'downed revenant does not move');
  assert.equal(sim.hitMonster(r, 50, 'blast', 0, 0, null), false, 'downed revenant ignores hits');

  // 再過 1.6s（總計 2.6s > 2.4s）復活，血量為 45% maxHp
  let revEv = false;
  for (let i = 0; i < 48; i++) {
    const evs = sim.step(1 / 30);
    if (evs.some(e => e.type === 'revive' && e.m === r)) revEv = true;
  }
  assert.ok(revEv, 'revive event emitted');
  assert.equal(r.downT, 0, 'no longer down');
  assert.ok(Math.abs(r.hp - r.maxHp * 0.45) < 1e-4, `revived with 45% hp (${r.hp} vs ${r.maxHp * 0.45})`);

  // 第二次打死 -> 真正死亡，不再復活
  sim.hitMonster(r, 9999, 'bolt', 0, 0, null);
  assert.equal(r.dead, true, 'second lethal hit kills permanently');
  console.log('PASS revive');
}

// 6. charge：週期衝鋒加速，撞擋路步兵造成額外傷害與擊退
{
  const sim = makeCleanSim({ biome: 'frost' });
  const fh = sim.spawnMonster('frosthound', { s: 8, lat: 0 });
  fh.vis = true;
  const baseSpd = fh.def.spd * fh.spdMul;

  // 推進到首次衝鋒（chgT = 5.5 * 0.35 = 1.925s）
  let chgEv = false, maxVf = 0;
  for (let i = 0; i < 75; i++) { // 2.5s
    const evs = sim.step(1 / 30);
    if (evs.some(e => e.type === 'charge' && e.m === fh)) chgEv = true;
    if (fh.chg > 0) maxVf = Math.max(maxVf, fh.vf);
  }
  assert.ok(chgEv, 'charge event emitted');
  assert.ok(maxVf > baseSpd * 1.5, `charge speed boost (${maxVf.toFixed(2)} vs base ${baseSpd.toFixed(2)})`);

  // 衝鋒撞上擋路步兵：額外傷害與擊退
  const sim2 = makeCleanSim({ biome: 'frost' });
  sim2.build(0, 'guard', 0);
  sim2.run(1.5);
  const f = sim2.G.men[0];
  const fHp0 = f.hp;
  const fx0 = f.x, fz0 = f.z;
  const fh2 = sim2.spawnMonster('frosthound', { s: Math.max(1, f.s - 1.6), lat: f.lat });
  fh2.vis = true;
  fh2.chg = 1.4; fh2.chgHit = false;
  let hitEv = false, kbDist = 0;
  for (let i = 0; i < 45; i++) {
    const px = f.x, pz = f.z;
    const evs = sim2.step(1 / 30);
    if (evs.some(e => e.type === 'chargeHit' && e.m === fh2)) { hitEv = true; kbDist = Math.hypot(f.x - px, f.z - pz); break; }
  }
  assert.ok(hitEv, 'chargeHit event emitted on footman impact');
  assert.ok(f.hp <= fHp0 - Math.round(fh2.def.dmg * 1.25), `footman took charge impact damage (${fHp0 - f.hp})`);
  assert.ok(kbDist > 0.2, `footman knocked back by charge (${kbDist.toFixed(3)})`);
  console.log('PASS charge');
}

console.log('ALL 6 TRAITS PASSED');
