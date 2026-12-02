#!/usr/bin/env node
// 戰役經濟曲線：endless 倍率恆為 1（公式與指紋不變），campaign 血量倍率隨 level 單調增加、收入倍率單調減少，
// early（level 0–4）只小幅變動；並確認倍率實際套在波次血量與賞金上。
import assert from 'node:assert/strict';
import { createSim } from '../tools/sim.mjs';

function ok(name, detail) { console.log(`PASS ${name} :: ${detail}`); }

// 1. endless：任何 level 的倍率都是 1
{
  const sim = createSim({ seed: 4, ai: false });
  assert.equal(sim.G.mode, 'endless');
  for (let L = 0; L <= 40; L++) { assert.equal(sim.campHp(L), 1); assert.equal(sim.campGold(L), 1); }
  ok('endless-identity', 'campHp = campGold = 1 for level 0..40');
}

// 2. campaign：level 0 為 1、單調、early 變動 ≤ 1%（血量）／≤ 2%（收入）、level 20 以後明顯
{
  const sim = createSim({ mode: 'campaign', world: 0, stage: 0, ai: false });
  const { campHp, campGold } = sim;
  assert.equal(campHp(0), 1); assert.equal(campGold(0), 1);
  for (let L = 1; L <= 30; L++) {
    assert.ok(campHp(L) > campHp(L - 1), `campHp 非遞增 @${L}`);
    assert.ok(campGold(L) < campGold(L - 1), `campGold 非遞減 @${L}`);
  }
  assert.ok(campHp(4) <= 1.01 && campGold(4) >= .98, `early 變動過大：hp ${campHp(4)} gold ${campGold(4)}`);
  assert.ok(campHp(20) >= 1.2 && campGold(20) <= .7, `late 增幅不足：hp ${campHp(20)} gold ${campGold(20)}`);
  ok('campaign-monotone', `hp L4 ${campHp(4).toFixed(4)} L20 ${campHp(20).toFixed(3)} L24 ${campHp(24).toFixed(3)}; gold L4 ${campGold(4).toFixed(4)} L20 ${campGold(20).toFixed(3)} L24 ${campGold(24).toFixed(3)}`);
}

// 3. 倍率實際套用：late 戰役開局的賞金倍率與第 1 波怪物血量；endless 同公式不乘倍率
function firstWave(sim) {
  const { G } = sim;
  for (let i = 0; i < 30 * 20 && !G.queue.length; i++) sim.step(1 / 30);
  assert.ok(G.queue.length, '第 1 波沒有開始');
  return G.queue[0];
}
{
  const sim = createSim({ mode: 'campaign', world: 2, stage: 1, cleared: [true, true, false, true, true], ai: false });
  const { G } = sim, L = G.level;
  assert.equal(L, 21);
  assert.equal(G.bountyMul, 1 + .18 * L * sim.campGold(L));
  assert.equal(G.gold, 300 + 80 * L, '開局金應維持 300+80L');
  const e = firstWave(sim);
  assert.equal(G.k, 1);
  const want = (1 + .27 * L) * (.85 + .15 * G.press) * sim.campHp(L);
  assert.ok(Math.abs(e.hpMul - want) < 1e-9, `campaign hpMul ${e.hpMul} != ${want}`);
  ok('campaign-applied', `L${L} bountyMul ${G.bountyMul.toFixed(3)} hpMul ${e.hpMul.toFixed(3)}`);
}
{
  const sim = createSim({ seed: 4, level: 6, ai: false });
  const { G } = sim, L = G.level;
  assert.equal(L, 6);
  assert.equal(G.bountyMul, 1 + .18 * L);
  const e = firstWave(sim);
  const want = (1 + .27 * L) * (.85 + .15 * G.press);
  assert.ok(Math.abs(e.hpMul - want) < 1e-12, `endless hpMul ${e.hpMul} != ${want}`);
  ok('endless-applied', `L${L} bountyMul ${G.bountyMul.toFixed(3)} hpMul ${e.hpMul.toFixed(3)}`);
}
