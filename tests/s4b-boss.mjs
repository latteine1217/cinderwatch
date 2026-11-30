#!/usr/bin/env node
// 戰役第 5 關世界 boss 強化斷言。用法：node tests/s4b-boss.mjs
import assert from 'node:assert/strict';
import { createSim } from '../tools/sim.mjs';

const dt = 1 / 30;
const ok = (name, detail) => console.log(`PASS ${name}${detail ? ' :: ' + detail : ''}`);
const camp = (world, stage, opts = {}) => createSim(Object.assign({ mode: 'campaign', world, stage, ai: false, diff: 'normal' }, opts));
function quiet(sim) {
  const G = sim.G;
  for (const m of G.mons) m.dead = true;
  G.mons.length = 0; G.queue = []; G.spawning = false; G.nextIn = 1e9; G.bossWave = false;
}
function spawnWaveBoss(sim) {
  const G = sim.G;
  G.k = G.maxK - 1;
  G.spawning = false; G.queue = []; G.nextIn = .05;
  for (let i = 0; i < 300; i++) {
    sim.step(dt);
    const b = G.mons.find(m => !m.dead && m.def.boss);
    if (b) return b;
  }
  throw new Error('boss did not spawn');
}

// === 1. 戰役第 5 關 boss 帶強化；第 4 關與 endless 不帶強化；MON 定義未改 ===
{
  const cases = [
    [0, '00000', 'giant', ['enrage', 'sweep']],
    [0, '01000', 'ogre', ['enrage']],
    [1, '00000', 'jotun', ['stompStorm']],
    [2, '00000', 'queen', ['summonZone']],
    [3, '00000', 'colossus', ['hazard']],
    [4, '00000', 'king', ['shield', 'stormShield']],
  ];
  for (const [w, cleared, wantTy, wantXt] of cases) {
    const sim = camp(w, 4, { cleared });
    const b = spawnWaveBoss(sim);
    assert.equal(b.type, wantTy, `W${w + 1}-5 boss type`);
    assert.ok(b.ex, `W${w + 1}-5 ${wantTy} has m.ex`);
    assert.deepEqual(b.xt, wantXt, `W${w + 1}-5 ${wantTy} m.xt`);
    // 驗證 MON 原定義未污染
    assert.equal(sim.MON.giant.enrage, undefined);
    assert.equal(sim.MON.ogre.enrage, undefined);
    assert.equal(sim.MON.colossus.hazard, undefined);
    assert.equal(sim.MON.king.shield, undefined);
  }
  // 戰役第 4 關（stage=3）不帶強化
  for (let w = 0; w < 5; w++) {
    const sim = camp(w, 3);
    const b = spawnWaveBoss(sim);
    assert.equal(b.ex, null, `W${w + 1}-4 should have no extra`);
    assert.equal(b.xt, null, `W${w + 1}-4 should have no xt`);
  }
  // endless 不帶強化
  for (const bio of ['ashen', 'frost', 'fen', 'ember', 'dunes']) {
    const sim = createSim({ mode: 'endless', seed: 4, biome: bio, ai: false });
    const b = spawnWaveBoss(sim);
    assert.equal(b.ex, null, `endless ${bio} should have no extra`);
    assert.equal(b.xt, null, `endless ${bio} should have no xt`);
  }
  ok('強化作用域', '6 個第 5 關世界 boss 皆帶強化，第 4 關與 endless 全部無強化，MON 原定義不變');
}

// === 2. giant 與 ogre 45% 以下狂暴加速；giant 每 9s 範圍橫掃擊退並傷害步兵 ===
{
  // giant 狂暴
  const sim = camp(0, 4); quiet(sim);
  const g = sim.spawnMonster('giant', { s: 12, lat: 0, extra: sim.BOSS_EX.giant });
  g.vis = true; g.spdMul = 1;
  g.hp = g.maxHp * .5;
  sim.step(dt);
  assert.equal(g.rage, false, 'giant calm at 50% hp');
  const vfCalm = g.vf;
  g.hp = g.maxHp * .44;
  const evs = sim.step(dt);
  assert.equal(g.rage, true, 'giant enrages below 45%');
  assert.ok(evs.some(e => e.type === 'enrage' && e.m === g), 'giant enrage event');
  assert.ok(Math.abs(g.vf / vfCalm - 1.2) < 1e-6, `giant rage speed 1.2x (${g.vf / vfCalm})`);

  // ogre 狂暴
  const og = sim.spawnMonster('ogre', { s: 20, lat: 0, extra: sim.BOSS_EX.ogre });
  og.vis = true; og.spdMul = 1;
  og.hp = og.maxHp * .5;
  sim.step(dt);
  assert.equal(og.rage, false, 'ogre calm at 50% hp');
  const ogCalm = og.vf;
  og.hp = og.maxHp * .44;
  const evs2 = sim.step(dt);
  assert.equal(og.rage, true, 'ogre enrages below 45%');
  assert.ok(evs2.some(e => e.type === 'enrage' && e.m === og), 'ogre enrage event');
  assert.ok(Math.abs(og.vf / ogCalm - 1.25) < 1e-6, `ogre rage speed 1.25x (${og.vf / ogCalm})`);
  ok('giant/ogre 狂暴', `giant 加速 ${(g.vf / vfCalm).toFixed(3)}×，ogre 加速 ${(og.vf / ogCalm).toFixed(3)}×`);

  // giant 範圍橫掃（每 9s、半徑 2.8 內步兵擊退並傷害，半徑外不受傷）
  const sim2 = camp(0, 4); quiet(sim2);
  sim2.build(0, 'guard', 0); // lvl 0：2 名 62 hp 步兵
  sim2.run(1.5);
  const fIn = sim2.G.men[0], fOut = sim2.G.men[1];
  assert.ok(fIn && fOut && sim2.G.men.length === 2, 'two footmen ready');
  const g2 = sim2.spawnMonster('giant', { s: fIn.s - .8, lat: fIn.lat, extra: sim2.BOSS_EX.giant });
  g2.vis = true; g2.spdMul = 0; g2.cd = 999; // 停住並禁普攻，單獨測橫掃
  // 把 fIn 放進半徑 2.8 內（距離 1.2），fOut 放到半徑外（距離 > 4）
  sim2.step(dt);
  const posIn = { x: g2.x + 1.2, z: g2.z };
  const posOut = { x: g2.x - 4.5, z: g2.z };
  g2.swpT = 0.05;
  fIn.x = posIn.x; fIn.z = posIn.z; fIn.hp = 62; fIn.state = 'ready'; fIn.target = null;
  fOut.x = posOut.x; fOut.z = posOut.z; fOut.hp = 62; fOut.state = 'ready'; fOut.target = null;
  let swEv = null;
  for (let i = 0; i < 5; i++) {
    fIn.x = posIn.x; fIn.z = posIn.z; fOut.x = posOut.x; fOut.z = posOut.z;
    const ev = sim2.step(dt).find(e => e.type === 'sweep' && e.m === g2);
    if (ev) { swEv = ev; break; }
  }
  assert.ok(swEv, 'sweep event emitted');
  assert.equal(swEv.hits.length, 1, 'only inner footman hit');
  assert.equal(swEv.hits[0], fIn);
  assert.ok(fIn.hp < 62, `inner footman damaged (${62 - fIn.hp})`);
  assert.equal(fOut.hp, 62, 'outer footman untouched');
  const distAfter = Math.hypot(fIn.x - g2.x, fIn.z - g2.z);
  assert.ok(distAfter > 2.2, `inner footman knocked back (dist 1.2 -> ${distAfter.toFixed(2)})`);
  assert.ok(Math.abs(g2.swpT - 9) < 1e-6, 'sweep cooldown reset to 9s');
  ok('giant 範圍橫掃', `半徑 2.8 內步兵扣血 ${(62 - fIn.hp).toFixed(1)} 並擊退至距離 ${distAfter.toFixed(2)}，冷卻重設為 9s`);
}

// === 3. jotun 踩地觸發或延長 3s 小暴風雪，期間非火系塔變慢 ===
{
  const sim = camp(1, 4), G = sim.G; quiet(sim);
  // 找一個遠離其他塔位的空位蓋 spire
  sim.build(0, 'spire', 0);
  const sp = G.towers[0];
  assert.equal(G.env.on, false, 'calm before stomp');
  assert.equal(sim.envRate(sp), 1);

  const jt = sim.spawnMonster('jotun', { s: 14, lat: 0, extra: sim.BOSS_EX.jotun });
  jt.vis = true; jt.stT = .05;
  let gotStomp = false, gotStorm = false;
  for (let i = 0; i < 5; i++) {
    const evs = sim.step(dt);
    if (evs.some(e => e.type === 'stomp' && e.m === jt)) gotStomp = true;
    if (evs.some(e => e.type === 'envStorm' && e.on)) gotStorm = true;
    if (gotStomp) break;
  }
  assert.ok(gotStomp && gotStorm, 'stomp triggered envStorm');
  assert.equal(G.env.on, true, 'blizzard active');
  const wantRate = G.env.cfg.rate;
  assert.equal(sim.envRate(sp), wantRate, `non-fire spire slowed to ${wantRate}x`);
  const st = sim.envStatus();
  assert.equal(st[1], true); assert.ok(st[0].startsWith('Blizzard 3s'), `HUD status: ${st[0]}`);

  // 跑 3.1s 後小暴風雪結束（尚未到自然暴風雪）
  sim.run(3.1);
  assert.equal(G.env.on, false, 'mini blizzard ends after 3s');
  assert.equal(sim.envRate(sp), 1, 'spire speed restored');

  // 測試自然暴風雪期間踩地延長 3s（等真正的自然暴風雪開啟並接近結尾）
  jt.stT = 999;
  const evEvery = G.env.every, evDur = G.env.dur;
  while (G.env.t % evEvery < evEvery - evDur) sim.step(dt);
  sim.run(evDur - 2.0); // 自然暴風雪剩約 2s
  jt.stT = .05;
  for (let i = 0; i < 5; i++) sim.step(dt);
  const stExt = sim.envStatus();
  assert.ok(stExt[1] && /Blizzard [45]s/.test(stExt[0]), `extended HUD status: ${stExt[0]}`);
  sim.run(3.0); // 已過自然結束點，仍應在暴風雪中
  assert.equal(G.env.on, true, 'blizzard extended past natural end');
  sim.run(2.5); // 延長結束
  assert.equal(G.env.on, false, 'extended blizzard ends');
  ok('jotun 踩地暴風雪', `觸發 3s（spire 射速 ${wantRate}×，HUD=${st[0]}），自然暴風雪中延長至 ${stExt[0]}`);
}

// === 4. queen 孵化時在自己腳下留下毒區 ===
{
  const sim = camp(2, 4), G = sim.G; quiet(sim);
  const q = sim.spawnMonster('queen', { s: 18, lat: 0, extra: sim.BOSS_EX.queen });
  q.vis = true; q.sumT = .05;
  let sumEv = null, zoneEv = null;
  for (let i = 0; i < 5; i++) {
    const evs = sim.step(dt);
    sumEv = sumEv || evs.find(e => e.type === 'summon' && e.m === q);
    zoneEv = zoneEv || evs.find(e => e.type === 'zone');
    if (sumEv) break;
  }
  assert.ok(sumEv && zoneEv, 'summon and zone emitted together');
  const z = zoneEv.z;
  assert.equal(z.kind, 'poison');
  assert.equal(z.r, 1.6);
  assert.equal(z.dur, 4);
  assert.equal(z.dps, 6);
  assert.ok(Math.hypot(z.x - q.x, z.z - q.z) < .5, 'zone spawned underfoot');
  ok('queen 孵化毒區', `kind=${z.kind} r=${z.r} dur=${z.dur} dps=${z.dps} 距 queen ${Math.hypot(z.x - q.x, z.z - q.z).toFixed(3)}`);
}

// === 5. colossus 移動時沿路留下熔岩區，且 G.zones 不超過 16 個 ===
{
  const sim = camp(3, 4), G = sim.G; quiet(sim);
  const c = sim.spawnMonster('colossus', { s: 10, lat: 0, extra: sim.BOSS_EX.colossus });
  c.vis = true;
  const pts = [];
  for (let i = 0; i < 150; i++) { // 5s -> 至少 4 個足跡
    for (const e of sim.step(dt)) if (e.type === 'zone') pts.push(e.z);
    assert.ok(G.zones.length <= 16, 'zones never exceed 16');
  }
  assert.ok(pts.length >= 4, `lava trail zones spawned (${pts.length})`);
  assert.equal(pts[0].kind, 'lava');
  assert.equal(pts[0].r, 1.5);
  assert.equal(pts[0].dur, 3.5);
  assert.equal(pts[0].dps, 9);
  const span = Math.hypot(pts.at(-1).x - pts[0].x, pts.at(-1).z - pts[0].z);
  assert.ok(span > 1.5, `trail spans along road (${span.toFixed(2)})`);

  // 測試 16 個上限：連續放置長持續時間熔岩區
  const longP = Object.assign({}, sim.BOSS_EX.colossus.hazard, { dur: 30, every: .05 });
  const c2 = sim.spawnMonster('colossus', { s: 12, lat: 0, extra: { hazard: longP } });
  c2.vis = true;
  let maxZ = 0;
  for (let i = 0; i < 45; i++) { sim.step(dt); maxZ = Math.max(maxZ, G.zones.length); }
  assert.equal(maxZ, 16, 'zones capped at 16');
  assert.equal(G.zones.length, 16);
  ok('colossus 熔岩足跡', `5s 留下 ${pts.length} 塊熔岩（延伸 ${span.toFixed(2)} 格），壓力測試上限=${maxZ}`);
}

// === 6. king 帶護盾（max 30%, delay 7, weak bolt），沙暴期間回盾更快 ===
{
  const sim = camp(4, 4), G = sim.G; quiet(sim);
  const k = sim.spawnMonster('king', { s: 14, lat: 0, extra: sim.BOSS_EX.king });
  k.vis = true; k.spdMul = 0;
  assert.ok(Math.abs(k.maxSh - k.maxHp * .3) < 1e-6, 'king initial shield = 30% maxHp');
  assert.equal(k.sh, k.maxSh);

  // bolt 對護盾 1.5x，arrow 1.0x
  const sh0 = k.sh;
  sim.hitMonster(k, 20, 'arrow', 0, 0, null);
  assert.ok(Math.abs(k.sh - (sh0 - 20)) < 1e-6, 'arrow 1x to king shield');
  sim.hitMonster(k, 20, 'bolt', 0, 0, null);
  assert.ok(Math.abs(k.sh - (sh0 - 50)) < 1e-6, 'bolt 1.5x to king shield');

  // 情境 A：剛受擊（delay 7s 內）平時不回盾 vs 沙暴期間每秒回 4% maxSh
  assert.equal(G.env.on, false);
  const shCalm0 = k.sh;
  sim.run(2.0);
  const gainCalmInDelay = k.sh - shCalm0;
  assert.equal(gainCalmInDelay, 0, 'no shield regen during delay in calm weather');

  // 等沙暴開啟
  while (!G.env.on) sim.step(dt);
  k.sh = k.maxSh * .5; k.hitAt = G.t; // 剛受擊，還在 delay 7s 內
  const shStorm0 = k.sh;
  sim.run(2.0);
  const gainStormInDelay = k.sh - shStorm0;
  const wantStorm = k.maxSh * .04 * 2;
  assert.ok(Math.abs(gainStormInDelay - wantStorm) < k.maxSh * .005, `sandstorm regen 4%/s (${gainStormInDelay.toFixed(2)} vs ${wantStorm.toFixed(2)})`);

  // 情境 B：脫戰（超過 delay 7s）後，平時 10%/s vs 沙暴 14%/s，且不超過 maxSh
  while (G.env.on) sim.step(dt);
  k.sh = k.maxSh * .2; k.hitAt = G.t - 10;
  const c0 = k.sh; sim.run(1.0); const rateCalm = (k.sh - c0) / k.maxSh;
  while (!G.env.on) sim.step(dt);
  k.sh = k.maxSh * .2; k.hitAt = G.t - 10;
  const s0 = k.sh; sim.run(1.0); const rateStorm = (k.sh - s0) / k.maxSh;
  assert.ok(rateStorm > rateCalm + .03, `out-of-combat sandstorm faster (${rateStorm.toFixed(3)} vs ${rateCalm.toFixed(3)})`);
  k.sh = k.maxSh * .99; sim.run(1.0);
  assert.ok(k.sh <= k.maxSh + 1e-9, 'shield capped at maxSh');
  ok('king 護盾與沙暴回盾', `受擊內 2s 平時 +${gainCalmInDelay.toFixed(1)} vs 沙暴 +${gainStormInDelay.toFixed(1)}；脫戰 1s ${(rateCalm * 100).toFixed(1)}%/s vs ${(rateStorm * 100).toFixed(1)}%/s`);
}

console.log('\nALL S4B BOSS CHECKS PASSED');
