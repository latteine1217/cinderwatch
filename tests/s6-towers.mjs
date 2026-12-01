#!/usr/bin/env node
// S6 新塔單元測試：brazier（射速加成與取最高、暴風雪豁免、ghost/burrow 顯形）、
// ballista（射程、DPS 區間、無視 armor、boss/shield ×1.4、可對空）、解鎖門檻與建造拒絕。
import assert from 'node:assert/strict';
import { createSim } from '../tools/sim.mjs';

function ok(name, detail) { console.log(`PASS ${name} :: ${detail}`); }

function clearMons(sim) {
  for (const m of sim.G.mons) { m.dead = true; m.alive = false; }
  sim.G.mons.length = 0;
  sim.G.queue.length = 0;
  sim.G.spawning = false;
  sim.G.nextIn = 999;
}

// 1. Brazier：射速加成 4 級、多座取最高不疊加、實際冷卻加速
{
  const sim = createSim({ mode: 'campaign', world: 1, stage: 1, ai: false, towers: 'all' });
  const B = sim.G.B;
  let pA = null, pB = null, pC = null;
  outer: for (let i = 0; i < B.pads.length; i++) {
    for (let j = 0; j < B.pads.length; j++) {
      if (i === j) continue;
      const d1 = Math.hypot(B.pads[i].x - B.pads[j].x, B.pads[i].z - B.pads[j].z);
      if (d1 > 4.79) continue;
      for (let k = 0; k < B.pads.length; k++) {
        if (k === i || k === j) continue;
        pA = i; pB = j; pC = k;
        if (Math.hypot(B.pads[i].x - B.pads[k].x, B.pads[i].z - B.pads[k].z) <= 5.95) break outer;
      }
    }
  }
  assert.ok(pA !== null, '找不到距 <= 4.8 的相鄰塔位');
  clearMons(sim);
  sim.build(pA, 'ballista', 0);
  const tBall = B.pads[pA].tower;
  assert.equal(sim.auraRate(tBall), 1, '沒有 brazier 時 auraRate 應為 1');

  sim.build(pB, 'brazier', 0);
  const tBr1 = B.pads[pB].tower;
  const expected = [1.14, 1.20, 1.26, 1.34];
  for (let l = 0; l < 4; l++) {
    if (l > 0) { sim.G.gold += 999; assert.ok(sim.upgradeTower(tBr1)); for (let i = 0; i < 90; i++) sim.step(1 / 30); }
    assert.ok(Math.abs(sim.auraRate(tBall) - expected[l]) < 1e-6, `lvl ${l} auraRate=${sim.auraRate(tBall)}`);
  }

  // 驗證非疊加：重疊兩座 brazier（lvl 0 + lvl 2），應取較高 +26% 而非 1 + 0.14 + 0.26
  sim.sellTower(tBr1);
  sim.build(pB, 'brazier', 0);
  sim.build(pC, 'brazier', 2);
  const tBr2 = B.pads[pC].tower;
  if (Math.hypot(tBall.x - tBr2.x, tBall.z - tBr2.z) > 5.5) { tBr2.x = tBall.x + 3.5; tBr2.z = tBall.z; }
  assert.ok(Math.abs(sim.auraRate(tBall) - 1.26) < 1e-6, `兩座 brazier 應取最高 1.26，實得 ${sim.auraRate(tBall)}`);

  // 實際冷卻推進驗證
  tBall.cool = 2.0;
  sim.step(1 / 30);
  const dropped = 2.0 - tBall.cool;
  assert.ok(Math.abs(dropped - (1 / 30) * 1.26) < 1e-5, `冷卻推進應為 ${(1 / 30) * 1.26}，實得 ${dropped}`);
  ok('brazier 射速光環與非疊加', `4 級倍率 1.14/1.20/1.26/1.34，重疊取最高 1.26`);
}

// 2. Brazier：暴風雪豁免（沿用 envWarm，含 3 級 6.0 半徑）
{
  const sim = createSim({ mode: 'campaign', world: 1, stage: 1, ai: false, towers: 'all' });
  const B = sim.G.B;
  clearMons(sim);
  // 選一個塔位與相鄰塔位（距離 <= 6.0）
  let iSp = 0, iBr = -1;
  for (let i = 0; i < B.pads.length && iBr < 0; i++) {
    for (let j = 0; j < B.pads.length; j++) {
      if (i === j) continue;
      if (Math.hypot(B.pads[i].x - B.pads[j].x, B.pads[i].z - B.pads[j].z) <= 5.95) { iSp = i; iBr = j; break; }
    }
  }
  assert.ok(iBr >= 0);
  sim.build(iSp, 'ballista', 0);
  const tBall = B.pads[iSp].tower;
  sim.envForceStorm(10);
  assert.equal(sim.G.env.on, true);
  assert.equal(sim.envWarm(tBall), null);
  assert.equal(sim.envRate(tBall), 0.5, '暴風雪中無火塔應被減速至 0.5');

  sim.build(iBr, 'brazier', 3);
  assert.ok(sim.envWarm(tBall) === B.pads[iBr].tower, 'brazier 應透過既有 envWarm 溫暖友塔');
  assert.equal(sim.envRate(tBall), 1, 'brazier 光環內友塔不受暴風雪減速');
  assert.equal(sim.envRate(B.pads[iBr].tower), 1, 'brazier 本身為火塔不受暴風雪減速');
  ok('brazier 暴風雪豁免', `無暖圈 rate=0.5 → 旁蓋 brazier 後 envWarm 命中且 rate=1`);
}

// 3. Brazier：光環內強制實體（ghost 不虛化、burrow 不潛沙）
{
  const sim = createSim({ mode: 'campaign', world: 4, stage: 0, ai: false, towers: 'all' });
  const B = sim.G.B;
  clearMons(sim);
  const pad = B.pads[2];
  sim.build(2, 'brazier', 0);
  const tBr = pad.tower;

  // Wraith 放在 brazier 旁邊
  const w = sim.spawnMonster('wraith', { s: pad.s, lat: 0, hpMul: 50 });
  w.vis = true;
  w.gT = 0.2; w.eth = true; // 原本處於虛化相位
  let sawEth = false;
  for (let i = 0; i < 60; i++) {
    // 固定留在光環內
    w.s = pad.s;
    sim.step(1 / 30);
    if (w.eth) sawEth = true;
  }
  assert.equal(sawEth, false, 'brazier 光環內 ghost 不可虛化');
  const hpBefore = w.hp;
  const hitOk = sim.hitMonster(w, 40, 'arrow', 0, 0, null);
  assert.equal(w.hp, hpBefore - 40, '實體化 wraith 應承受完整箭傷');
  assert.equal(hitOk, false);

  // Sandwurm 放在 brazier 旁邊，先強制處於 burrowed 狀態，步進應強制震出且不再潛沙
  const sw = sim.spawnMonster('sandwurm', { s: pad.s, lat: 0, hpMul: 50 });
  sw.vis = true; sw.burrowed = true; sw.burT = 4.0;
  let forcedEv = false, sawBurrow = false;
  for (let i = 0; i < 120; i++) {
    sw.s = pad.s;
    const evs = sim.step(1 / 30);
    if (evs.some(e => e.type === 'burrow' && e.m === sw && e.down === false && e.forced)) forcedEv = true;
    if (sw.burrowed) sawBurrow = true;
  }
  assert.equal(forcedEv, true, '潛沙中的 sandwurm 進入 brazier 光環應強制震出');
  assert.equal(sawBurrow, false, 'brazier 光環內 burrow 怪不可再次潛沙');

  // 拆掉 brazier 後兩者皆恢復原本能力
  sim.sellTower(tBr);
  w.gT = 0.1;
  sw.burT = 3.3;
  sim.step(1 / 30);
  assert.equal(w.eth, true, '離開／拆掉 brazier 後 wraith 應恢復虛化');
  assert.equal(sw.burrowed, true, '離開／拆掉 brazier 後 sandwurm 應恢復潛沙');
  ok('brazier 反虛化／反潛沙', `光環內 wraith.eth=false、sandwurm 強制震出且不潛沙，拆塔後恢復`);
}

// 4. Ballista：射程、DPS 區間、無視 armor、boss/shield ×1.4、可對空、不觸發他種護盾弱點
{
  const sim = createSim({ mode: 'campaign', world: 0, stage: 0, ai: false, towers: 'all' });
  const { TOWER } = sim;
  const d = TOWER.ballista;
  assert.deepEqual(Array.from(d.range), [9.2, 9.9, 10.6, 11.4]);
  assert.deepEqual(Array.from(d.rate), [3.2, 3.0, 2.75, 2.5]);
  assert.equal(d.fire, false);
  assert.equal(d.air, true);
  assert.equal(d.ground, true);
  const archerDps = TOWER.archer.dmg[3] * TOWER.archer.n[3] / TOWER.archer.rate[3];
  const bombardDps = TOWER.bombard.dmg[3] / TOWER.bombard.rate[3];
  const ballistaDps = d.dmg[3] / d.rate[3];
  assert.ok(ballistaDps > bombardDps && ballistaDps < archerDps, `ballista 滿級單體 DPS (${ballistaDps}) 應介於 bombard (${bombardDps.toFixed(2)}) 與 archer (${archerDps.toFixed(2)}) 之間`);

  const B = sim.G.B;
  const shootOnce = (type, extra) => {
    clearMons(sim);
    for (const t of sim.G.towers.slice()) sim.sellTower(t);
    sim.G.arrows.length = 0;
    const pad = B.pads[2];
    sim.build(2, 'ballista', 3);
    const t = pad.tower;
    t.cool = 0.01;
    const m = sim.spawnMonster(type, { s: pad.s, lat: 0, hpMul: 100, ...(extra ? { extra } : {}) });
    m.vis = true;
    if (m.fly) { m.x = pad.x + 3.0; m.z = pad.z; m.y = pad.y + 3.0; }
    const hp0 = m.hp, sh0 = m.sh;
    let landed = false;
    for (let i = 0; i < 60 && !landed; i++) {
      if (!m.fly) m.s = pad.s;
      const evs = sim.step(1 / 30);
      if (evs.some(e => e.type === 'boltHit')) landed = true;
    }
    assert.ok(landed, `ballista 未擊中 ${type}`);
    return { dealt: (hp0 - m.hp) + (sh0 - m.sh), m };
  };

  // 無視 armor：對 knight (armor=0.35) 造成完整 235 傷
  const rKnight = shootOnce('knight');
  assert.ok(Math.abs(rKnight.dealt - 235) < 1e-4, `對 knight 應造成完整 235 傷，實得 ${rKnight.dealt}`);

  // 對 boss (colossus, armor=0.65) 造成 235 * 1.4 = 329 傷（無視 armor 且 ×1.4）
  const rBoss = shootOnce('colossus');
  assert.ok(Math.abs(rBoss.dealt - 235 * 1.4) < 1e-4, `對 colossus 應造成 329 傷，實得 ${rBoss.dealt}`);

  // 對 shield 怪（rimeguard weak:'arrow' 與 anubis weak:'bolt'）都精確造成 235 * 1.4 = 329（不得疊加 weak 的 1.5×）
  const rRime = shootOnce('rimeguard');
  assert.ok(Math.abs(rRime.dealt - 235 * 1.4) < 1e-4, `對 rimeguard 應造成 329 傷（不誤觸 arrow weak），實得 ${rRime.dealt}`);
  const rAnubis = shootOnce('anubis');
  assert.ok(Math.abs(rAnubis.dealt - 235 * 1.4) < 1e-4, `對 anubis 應造成 329 傷（不誤觸 bolt weak），實得 ${rAnubis.dealt}`);

  // 對 stage-5 king（boss + bolt-weak shield）仍為精確 ×1.4（不疊加兩次）
  const rKing = shootOnce('king', sim.BOSS_EX.king);
  assert.ok(Math.abs(rKing.dealt - 235 * 1.4) < 1e-4, `對強化 king 應造成 329 傷，實得 ${rKing.dealt}`);

  // 可對空且無視飛行護甲（gargoyle armor=0.5）
  const rAir = shootOnce('gargoyle');
  assert.ok(Math.abs(rAir.dealt - 235) < 1e-4, `對飛行 gargoyle 應造成完整 235 傷，實得 ${rAir.dealt}`);

  ok('ballista 數值、破甲、對空與 boss/shield ×1.4', `滿級 DPS=${ballistaDps.toFixed(1)}（介於 ${bombardDps.toFixed(1)}–${archerDps.toFixed(1)}），knight=${rKnight.dealt}, colossus=${rBoss.dealt}, rimeguard=${rRime.dealt}, anubis=${rAnubis.dealt}, king=${rKing.dealt}, gargoyle=${rAir.dealt}`);
}

// 5. 解鎖門檻與建造拒絕（endless 永遠 4 塔；campaign 6 關=4、7 關=+brazier、13 關=+ballista）
{
  const sEnd = createSim({ mode: 'endless', seed: 4, ai: false });
  assert.deepEqual(Array.from(sEnd.availTowers()), ['archer', 'bombard', 'spire', 'guard']);
  sEnd.G.gold = 9999;
  assert.equal(sEnd.buildTower(sEnd.G.B.pads[0], 'brazier', true), null, 'endless 必須拒絕建 brazier');
  assert.equal(sEnd.buildTower(sEnd.G.B.pads[0], 'ballista', true), null, 'endless 必須拒絕建 ballista');

  const s6 = createSim({ mode: 'campaign', world: 1, stage: 1, cleared: [true, false, false, false, false], unlocked: [4, 1, 0, 0, 0], ai: false });
  assert.equal(s6.G.stagesCleared, 6);
  assert.deepEqual(Array.from(s6.availTowers()), ['archer', 'bombard', 'spire', 'guard']);
  s6.G.gold = 9999;
  assert.equal(s6.buildTower(s6.G.B.pads[0], 'brazier', true), null, '6 關應拒絕建 brazier');
  assert.equal(s6.buildTower(s6.G.B.pads[0], 'ballista', true), null, '6 關應拒絕建 ballista');

  // 通關第 7 關時 clearUnlock 應提示 brazier，且進入下一關後解鎖 brazier
  s6.setPhase('clear');
  assert.deepEqual(Array.from(s6.G.clearUnlock), ['brazier'], '通關第 7 關應提示解鎖 brazier');
  for (let i = 0; i < 400 && s6.G.phase !== 'play'; i++) s6.step(1 / 30);
  assert.equal(s6.G.stagesCleared, 7);
  assert.deepEqual(Array.from(s6.availTowers()), ['archer', 'bombard', 'spire', 'guard', 'brazier']);
  s6.G.gold = 9999;
  assert.ok(s6.buildTower(s6.G.B.pads[0], 'brazier', true), '第 7 關後應可建 brazier');
  assert.equal(s6.buildTower(s6.G.B.pads[1], 'ballista', true), null, '第 7 關後仍應拒絕建 ballista');

  // 第 12 → 13 關解鎖 ballista
  const s12 = createSim({ mode: 'campaign', world: 2, stage: 2, cleared: [true, true, false, false, false], unlocked: [4, 4, 2, 0, 0], ai: false });
  assert.equal(s12.G.stagesCleared, 12);
  assert.deepEqual(Array.from(s12.availTowers()), ['archer', 'bombard', 'spire', 'guard', 'brazier']);
  s12.setPhase('clear');
  assert.deepEqual(Array.from(s12.G.clearUnlock), ['ballista'], '通關第 13 關應提示解鎖 ballista');
  for (let i = 0; i < 400 && s12.G.phase !== 'play'; i++) s12.step(1 / 30);
  assert.equal(s12.G.stagesCleared, 13);
  assert.deepEqual(Array.from(s12.availTowers()), ['archer', 'bombard', 'spire', 'guard', 'brazier', 'ballista']);
  s12.G.gold = 9999;
  assert.ok(s12.buildTower(s12.G.B.pads[0], 'ballista', true), '第 13 關後應可建 ballista');

  // 重打已通關的關卡不得重複累積通關數或觸發解鎖
  const sRep = createSim({ mode: 'campaign', world: 0, stage: 0, cleared: [true, false, false, false, false], unlocked: [4, 1, 0, 0, 0], ai: false });
  assert.equal(sRep.G.stagesCleared, 6);
  sRep.setPhase('clear');
  assert.deepEqual(Array.from(sRep.G.clearUnlock), [], '重打已通關不應觸發解鎖提示');
  for (let i = 0; i < 400 && sRep.G.phase !== 'play'; i++) sRep.step(1 / 30);
  assert.equal(sRep.G.stagesCleared, 6, '重打已通關不應增加 stagesCleared');

  ok('解鎖門檻與建造權限', 'endless=4 塔；6 關=4 塔；7 關=+brazier；13 關=+ballista；重打不累加');
}

// 6. Brazier AI：場上沒有友塔時絕不建 brazier
{
  const sim = createSim({ mode: 'campaign', world: 0, stage: 0, ai: true, towers: 'brazier' });
  sim.G.gold = 9999;
  sim.run(3);
  assert.equal(sim.G.towers.length, 0, '場上沒有友塔時 AI 絕不可建造 brazier');
  ok('brazier AI 防空蓋', '身旁無友塔時 AI 保持 0 座 brazier');
}

console.log('ALL S6 TOWER CHECKS PASSED');
