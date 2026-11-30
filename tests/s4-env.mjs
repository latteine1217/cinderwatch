#!/usr/bin/env node
// 環境規則斷言。用法：node tests/s4-env.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim } from '../tools/sim.mjs';

const FP_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'baselines', 'fingerprints.json');
const ENDLESS_SEED4_FP = JSON.parse(fs.readFileSync(FP_PATH, 'utf8')).find(c => c.name === 'FP' && c.hash === 'seed=4&ff=60&manual=1').expected;

const dt = 1 / 30;
const out = [];
const ok = (name, detail) => { out.push(`PASS ${name}${detail ? ' :: ' + detail : ''}`); console.log(out[out.length - 1]); };
const camp = (world, stage, ai = false) => createSim({ mode: 'campaign', world, stage, ai, diff: 'normal' });
// 清空場上怪物並停掉波次，讓測試只看自己放的目標
function quiet(sim) { const G = sim.G; for (const m of G.mons) m.dead = true; G.mons.length = 0; G.queue = []; G.spawning = false; G.nextIn = 1e9; G.bossWave = false; }
// 假人：不移動、每步釘回原位（抵銷箭矢擊退造成的漂移）
function dummy(sim, type, s, lat = 0) {
  const m = sim.spawnMonster(type, { s, lat, hpMul: 1e5 }); m.spdMul = 0;
  if (!sim.pins) { const st = sim.step; sim.pins = []; sim.step = d => { const r = st(d); for (const [q, s0, l0] of sim.pins) { q.s = s0; q.lat = l0; q.ks = q.kl = 0; } return r; }; }
  sim.pins.push([m, s, lat]); return m;
}
// 逐步推進到條件成立；回傳經過的步數
function until(sim, pred, max = 60 * 30) { for (let i = 0; i < max; i++) { if (pred()) return i; sim.step(dt); } throw new Error('until: timeout'); }
const near = (e, t) => Math.hypot(e.x - t.x, e.z - t.z) < 2.2;
function shots(sim, sec, towers, type) { const n = towers.map(() => 0); for (let i = 0; i < Math.round(sec / dt); i++) for (const e of sim.step(dt)) if (e.type === type) towers.forEach((t, j) => { if (type === 'bolt' ? e.t === t : near(e, t)) n[j]++; }); return n; }

// === 0. endless 不受影響；戰役 5 世界 stage 0 皆為減弱版、stage >= 1 皆為完整版 ===
{
  const sim = createSim({ seed: 4 }); assert.equal(sim.G.env, null); sim.run(60);
  assert.equal(sim.fingerprint(), ENDLESS_SEED4_FP);
  const titleSim = createSim({ mode: 'title' }); assert.equal(titleSim.G.env, null);
  const summary = [];
  for (let w = 0; w < 5; w++) {
    const s0 = camp(w, 0), s1 = camp(w, 1), s4 = camp(w, 4);
    assert.ok(s0.G.env && s0.G.env.mild && s0.G.env.cfg === s0.G.env.rule.lite, `W${w + 1}-1 應為減弱版`);
    assert.ok(s1.G.env && !s1.G.env.mild && s1.G.env.cfg === s1.G.env.rule.full, `W${w + 1}-2 應為完整版`);
    assert.ok(s4.G.env && !s4.G.env.mild && s4.G.env.cfg === s4.G.env.rule.full, `W${w + 1}-5 應為完整版`);
    assert.ok(s0.envTip().includes('(mild)'), `W${w + 1}-1 tip 含 (mild): ${s0.envTip()}`);
    assert.ok(!s1.envTip().includes('(mild)'), `W${w + 1}-2 tip 不含 (mild): ${s1.envTip()}`);
    summary.push(`W${w + 1}:${s0.G.env.kind}`);
  }
  ok('endless/title 無規則，戰役 5 世界 stage 0 減弱版 / stage>=1 完整版', summary.join(', '));
}

// === 1. 計時決定性與週期：同 seed 兩次，環境事件時間點逐位元相同 ===
for (const [w, s] of [[0, 0], [0, 3], [0, 4], [1, 0], [1, 1], [2, 0], [2, 1], [3, 1], [4, 1]]) {
  const trace = () => {
    const sim = camp(w, s, true), ev = [];
    for (let i = 0; i < 300 * 30; i++) for (const e of sim.step(dt)) if (e.type === 'envStorm' || e.type === 'envRift') ev.push([e.type, e.on, e.t, sim.G.k, e.s, e.kids ? e.kids.map(m => m.s.toFixed(6) + ':' + m.lat.toFixed(6)).join() : e.burned.length]);
    ev.push(sim.fingerprint(), Array.from(sim.G.env ? sim.G.env.road || [] : []).join(''));
    return ev;
  };
  const a = trace(), b = trace(); assert.ok(a.length > 2, `W${w + 1}-${s + 1} no env events`); assert.deepEqual(a, b); a.length -= 2;
  ok(`決定性 W${w + 1}-${s + 1}`, `${a.length} 個事件，前 3 個 t=${a.slice(0, 3).map(e => e[2].toFixed(3)).join('/')}`);
}
{ // 週期與預警檢查（完整版與減弱版）
  for (const [w, s] of [[1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [4, 1]]) {
    const sim = camp(w, s, true), E = sim.G.env, every = E.every, dur = E.dur, on = [], off = [];
    let sawWarn = false;
    for (let i = 0; i < 120 * 30; i++) {
      for (const e of sim.step(dt)) if (e.type === 'envStorm') (e.on ? on : off).push(e.t);
      const st = sim.envStatus();
      if (st && st[2]) sawWarn = true;
    }
    assert.ok(on.length >= 3 && sawWarn, `W${w + 1}-${s + 1} events=${on.length} warn=${sawWarn}`);
    for (let i = 0; i < on.length; i++) assert.ok(Math.abs(on[i] - (every * i + every - dur)) < dt + 1e-9, `W${w + 1}-${s + 1} on ${i}: ${on[i]}`);
    for (let i = 0; i < off.length; i++) assert.ok(Math.abs(off[i] - on[i] - dur) < dt + 1e-9, `W${w + 1}-${s + 1} off ${i}`);
    ok(`週期 W${w + 1}-${s + 1} ${E.kind}(${E.mild ? 'mild' : 'full'})`, `every=${every}/dur=${dur} on=${on.slice(0, 3).map(t => t.toFixed(2)).join(',')} warn=true`);
  }
}

// === 2. 暴風雪：spire 冷卻變慢，暖圈內不變慢；冰面與暴風雪移速 ===
{
  const sim = camp(1, 1), G = sim.G, B = G.B, cfg = G.env.cfg; quiet(sim);
  const pads = B.pads, d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let cold = -1, warm = -1, fire = -1;
  for (let i = 0; i < pads.length && warm < 0; i++) for (let j = 0; j < pads.length; j++) if (i !== j && d(pads[i], pads[j]) < 5.6) { warm = i; fire = j; break; }
  for (let i = 0; i < pads.length; i++) if (i !== warm && i !== fire && d(pads[i], pads[fire]) > 5.6 && d(pads[i], pads[warm]) > 5.6) { cold = i; break; }
  assert.ok(cold >= 0 && warm >= 0, 'pad layout');
  sim.build(fire, 'bombard'); const tc = (sim.build(cold, 'spire'), G.towers.at(-1)); const tw = (sim.build(warm, 'spire'), G.towers.at(-1)); quiet(sim);
  for (const t of [tc, tw]) dummy(sim, 'golem', t.pad.s);
  assert.equal(sim.envWarm(tw), G.towers.find(t => t.kind === 'bombard')); assert.equal(sim.envWarm(tc), null);
  until(sim, () => !G.env.on && G.env.t % G.env.every < 1);
  const nCalm = shots(sim, 12, [tc, tw], 'bolt');
  until(sim, () => G.env.on); assert.equal(sim.envRate(tc), cfg.rate); assert.equal(sim.envRate(tw), 1);
  const chg = []; for (const t of [tc, tw]) { const c0 = t.charge; t.update(dt); chg.push(t.charge - c0); }
  assert.ok(Math.abs(chg[0] / chg[1] - cfg.rate) < 1e-9, 'charge ratio ' + chg);
  let nStorm = [0, 0], tt = 0; while (G.env.on) { for (const e of sim.step(dt)) if (e.type === 'bolt') [tc, tw].forEach((t, j) => { if (e.t === t) nStorm[j]++; }); tt += dt; }
  ok('暴風雪 spire 射速', `單步 charge 增量 冷=${chg[0].toFixed(5)} 暖=${chg[1].toFixed(5)}（比 ${(chg[0] / chg[1]).toFixed(3)}，目標 ${cfg.rate}）；平時 12s 放電 ${nCalm.join('/')}，暴風雪 ${tt.toFixed(1)}s 內 ${nStorm.join('/')}`);
  // 冰面與暴風雪全路結霜
  until(sim, () => !G.env.on);
  const iceI = G.env.road.indexOf(1), dryI = G.env.road.findIndex((f, i) => !f && i > 40 && i < B.n - 40);
  const a = sim.spawnMonster('skel', { s: iceI * .3, lat: 0 }), b = sim.spawnMonster('skel', { s: dryI * .3, lat: 0 }); a.spdMul = b.spdMul = 1;
  assert.equal(sim.envSpd(a), cfg.ice); assert.equal(sim.envSpd(b), 1);
  sim.step(dt); const iceRatio = a.vf / b.vf; assert.ok(Math.abs(iceRatio - cfg.ice) < 1e-9, `vf ${a.vf} ${b.vf}`);
  until(sim, () => G.env.on);
  const b2 = sim.spawnMonster('skel', { s: dryI * .3, lat: 0 }); b2.spdMul = 1;
  assert.equal(sim.envSpd(b2), cfg.stormSpd);
  ok('冰面與暴風雪移速', `平時冰面 ${cfg.ice}×（實測 ${iceRatio.toFixed(3)}×），暴風雪非冰面 ${cfg.stormSpd}×，冰面路段 ${(G.env.road.filter(Boolean).length / B.n * 100).toFixed(1)}%`);
}

// === 3. Mirefen 潮濕／泥淖／漲潮：漲潮路段變多、減速加深、退潮恢復；MUD_IMMUNE 照舊；步兵受傷；archer 減傷；spire 跳躍 ===
{
  const sim = camp(2, 2), G = sim.G, B = G.B, cfg = G.env.cfg; quiet(sim);
  const calmMud = G.env.road.filter(v => v === 2).length;
  const tideExtra = G.env.road.filter(v => v === 3).length;
  assert.ok(calmMud > 0 && tideExtra > 0, `calm=${calmMud} extra=${tideExtra}`);
  const extraI = G.env.road.indexOf(3), calmI = G.env.road.indexOf(2) + 2;
  assert.equal(G.env.on, false);
  assert.equal(sim.envInMud(calmI * .3), true);
  assert.equal(sim.envInMud(extraI * .3), false);
  const mCalm = sim.spawnMonster('skel', { s: calmI * .3, lat: 0 });
  const mExtra = sim.spawnMonster('skel', { s: extraI * .3, lat: 0 });
  const mToad = sim.spawnMonster('toad', { s: calmI * .3, lat: 0 });
  const mSpider = sim.spawnMonster('spider', { s: calmI * .3, lat: 0 });
  assert.equal(sim.envSpd(mCalm), cfg.mud);
  assert.equal(sim.envSpd(mExtra), 1);
  assert.equal(sim.envSpd(mToad), 1);
  assert.equal(sim.envSpd(mSpider), 1);
  // 進漲潮
  until(sim, () => G.env.on);
  assert.equal(sim.envInMud(calmI * .3), true);
  assert.equal(sim.envInMud(extraI * .3), true);
  const mCalmT = sim.spawnMonster('skel', { s: calmI * .3, lat: 0 });
  const mExtraT = sim.spawnMonster('skel', { s: extraI * .3, lat: 0 });
  const mToadT = sim.spawnMonster('toad', { s: extraI * .3, lat: 0 });
  assert.equal(sim.envSpd(mCalmT), cfg.tideMud);
  assert.equal(sim.envSpd(mExtraT), cfg.tideMud);
  assert.equal(sim.envSpd(mToadT), 1);
  const stOn = sim.envStatus();
  assert.ok(stOn[1] && stOn[0].startsWith('High tide '), `HUD: ${stOn[0]}`);
  // 退潮後恢復
  until(sim, () => !G.env.on);
  assert.equal(sim.envInMud(extraI * .3), false);
  const mAfter = sim.spawnMonster('skel', { s: calmI * .3, lat: 0 });
  const mAfterE = sim.spawnMonster('skel', { s: extraI * .3, lat: 0 });
  assert.equal(sim.envSpd(mAfter), cfg.mud);
  assert.equal(sim.envSpd(mAfterE), 1);
  ok('Mirefen 漲潮泥淖與恢復', `常態泥淖 ${calmMud}/${B.n} 點 (${(calmMud / B.n * 100).toFixed(1)}%) → 漲潮 ${calmMud + tideExtra}/${B.n} 點 (${((calmMud + tideExtra) / B.n * 100).toFixed(1)}%)；移速 ${cfg.mud}→${cfg.tideMud}→${cfg.mud}，toad/spider 免疫，HUD="${stOn[0]}"`);

  // 步兵在泥淖受傷
  const s2 = camp(2, 2), G2 = s2.G; quiet(s2);
  const t = (s2.build(0, 'guard'), G2.towers.at(-1)); for (let k = 0; k < 60; k++) s2.step(dt);
  const f = t.men[0], m = s2.spawnMonster('skel', { s: 5, lat: 0 }), mudS = G2.env.road.indexOf(2) * .3 + .6, dryS = G2.env.road.findIndex((v, i) => !v && i > 60) * .3;
  const hit = s => { f.hp = 100; f.s = s; f.onRoad = true; s2.strike(m, f, 10, false); return 100 - f.hp; };
  const dm = hit(mudS), dd = hit(dryS); assert.ok(Math.abs(dm - 10 * G2.env.cfg.hurt) < 1e-9 && dd === 10, `${dm} ${dd}`);
  ok('步兵泥淖受傷', `同一擊 10：泥淖扣 ${dm.toFixed(2)}（${G2.env.cfg.hurt}×），一般扣 ${dd}`);

  // archer 潮濕傷害（對比 endless 基準、stage 0 減弱版、stage 1 完整版）
  const arrow = (simX) => { const GX = simX.G; quiet(simX); const a = (simX.build(0, 'archer'), GX.towers.at(-1)); dummy(simX, 'golem', a.pad.s); for (let k = 0; k < 90 && !GX.arrows.length; k++) simX.step(dt); return GX.arrows[0].dmg; };
  const aBase = arrow(createSim({ seed: 4, biome: 'fen' })), aMild = arrow(camp(2, 0)), aFull = arrow(camp(2, 1));
  assert.ok(Math.abs(aMild - aBase * camp(2, 0).G.env.cfg.arch) < 1e-9, `${aMild} ${aBase}`);
  assert.ok(Math.abs(aFull - aBase * camp(2, 1).G.env.cfg.arch) < 1e-9, `${aFull} ${aBase}`);
  ok('archer 潮濕傷害', `endless ${aBase} / W3-1(mild) ${aMild.toFixed(2)} / W3-2(full) ${aFull.toFixed(2)}`);

  // spire 跳躍半徑：相距 3.6 格（>3.4 lite 且 <3.8 full）
  const hop = (simX, lo, hi) => {
    const GX = simX.G, BX = GX.B; quiet(simX);
    const k0 = Math.ceil((BX.cave.s + 2) / .3), pair = p => { for (let k = k0; k < BX.n; k++) for (let j = k + 1; j < BX.n; j++) { const dd = Math.hypot(BX.px[k] - BX.px[j], BX.pz[k] - BX.pz[j]); if (dd > lo && dd < hi && Math.hypot(BX.px[k] - p.x, BX.pz[k] - p.z) < 5.2 && Math.hypot(BX.px[j] - p.x, BX.pz[j] - p.z) < 5.2) return [k, j, dd]; } };
    const pi = BX.pads.findIndex(pair), best = pair(BX.pads[pi]); assert.ok(best, 'no pair'); simX.build(pi, 'spire'); quiet(simX); dummy(simX, 'golem', best[0] * .3); dummy(simX, 'golem', best[1] * .3);
    for (let k = 0; k < 150; k++) for (const e of simX.step(dt)) if (e.type === 'bolt') return [e.hops.length, best[2]];
  };
  const hFull = hop(camp(2, 1), 3.55, 3.72), hMild = hop(camp(2, 0), 3.2, 3.35), hBase = hop(createSim({ seed: 4, biome: 'fen' }), 3.2, 3.35);
  assert.equal(hFull[0], 2); assert.equal(hMild[0], 2); assert.equal(hBase[0], 1);
  ok('spire 潮濕跳躍', `W3-2(jump=${camp(2, 1).G.env.cfg.jump}) 相距 ${hFull[1].toFixed(2)} 命中 ${hFull[0]}；W3-1(jump=${camp(2, 0).G.env.cfg.jump}) 相距 ${hMild[1].toFixed(2)} 命中 ${hMild[0]} vs endless 命中 ${hBase[0]}`);
}

// === 4. 過熱位：噴發時射速加快，guard 步兵扣血 ===
{
  const sim = camp(3, 1), G = sim.G, B = G.B, cfg = G.env.cfg; quiet(sim);
  assert.equal(B.pads.filter(p => p.hot).length, B.pads.length >= 9 ? 3 : 2);
  const hot = B.pads.findIndex(p => p.hot), cold = B.pads.findIndex(p => !p.hot && B.pads.every(q => !q.hot || Math.hypot(q.x - p.x, q.z - p.z) > 6));
  const th = (sim.build(hot, 'archer', 2), G.towers.at(-1)), tc = (sim.build(cold, 'archer', 2), G.towers.at(-1)); quiet(sim);
  for (const t of [th, tc]) dummy(sim, 'golem', t.pad.s);
  until(sim, () => G.env.on); assert.equal(sim.envRate(th), cfg.rate); assert.equal(sim.envRate(tc), 1);
  const cd = []; for (const t of [th, tc]) { const a = t.archers[0], c0 = a.cool, k0 = t.cool; t.update(dt); cd.push([c0 - a.cool, k0 - t.cool]); }
  assert.ok(Math.abs(cd[0][1] / cd[1][1] - cfg.rate) < 1e-9, 'framework cool ' + cd);
  let on = [0, 0], off = [0, 0], ton = 0, toff = 0;
  for (let i = 0; i < 160 * 30; i++) { const w = G.env.on; for (const e of sim.step(dt)) if (e.type === 'arrowShoot') [th, tc].forEach((t, j) => { if (near(e, t)) (w ? on : off)[j]++; }); if (w) ton += dt; else toff += dt; }
  const rOn = on[0] / on[1], rOff = off[0] / off[1];
  assert.ok(rOn > cfg.rate - .12 && rOn < cfg.rate + .12, 'on ratio ' + rOn); assert.ok(rOff > .93 && rOff < 1.07, 'off ratio ' + rOff);
  ok('過熱位射速', `過熱位 ${B.pads.map((p, i) => p.hot ? i : '').filter(String).join(',')}/${B.pads.length}；噴發 ${ton.toFixed(0)}s 放箭 熱/冷=${on.join('/')}（${rOn.toFixed(3)}×），平時 ${toff.toFixed(0)}s ${off.join('/')}（${rOff.toFixed(3)}×）；單步推進比 ${(cd[0][1] / cd[1][1]).toFixed(3)}`);

  for (const st of [0, 1]) {
    const s2 = camp(3, st), G2 = s2.G, B2 = G2.B, bDmg = G2.env.cfg.burn; quiet(s2);
    const gh = (s2.build(B2.pads.findIndex(p => p.hot), 'guard'), G2.towers.at(-1)), gc = (s2.build(B2.pads.findIndex(p => !p.hot), 'guard'), G2.towers.at(-1)); quiet(s2);
    until(s2, () => !G2.env.on && gh.men.length === 2 && gc.men.length === 2);
    let ev = null, hp0 = null; until(s2, () => { hp0 = [...gh.men, ...gc.men].map(f => f.hp); ev = s2.step(dt).find(e => e.type === 'envStorm' && e.on); return ev; });
    const hp1 = [...gh.men, ...gc.men].map(f => f.hp);
    assert.deepEqual(hp1.map((h, i) => +(hp0[i] - h).toFixed(9)), [bDmg, bDmg, 0, 0]); assert.equal(ev.burned.length, 2);
    ok(`過熱位 guard 灼傷 W4-${st + 1}`, `噴發瞬間扣 ${bDmg}：${hp0.join(',')} → ${hp1.join(',')}`);
  }
}

// === 5. 沙暴：射程縮減，綠洲旁的塔不縮減 ===
{
  const sim = camp(4, 3), G = sim.G, B = G.B, cfg = G.env.cfg; quiet(sim);
  const io = B.pads.findIndex(p => p.oasis), ino = B.pads.findIndex(p => !p.oasis && Math.hypot(p.x - B.pads[io].x, p.z - B.pads[io].z) > 13);
  assert.ok(io >= 0 && ino >= 0);
  const to = (sim.build(io, 'archer'), G.towers.at(-1)), tn = (sim.build(ino, 'archer'), G.towers.at(-1)); quiet(sim);
  const R = to.range, i0 = Math.ceil((B.cave.s + 2) / .3), put = t => { for (let i = i0; i < B.n; i++) { const d = Math.hypot(B.px[i] - t.x, B.pz[i] - t.z), o = Math.min(...G.towers.filter(q => q !== t).map(q => Math.hypot(B.px[i] - q.x, B.pz[i] - q.z))); if (d > R * .8 && d < R * .95 && o > R + 1) { dummy(sim, 'golem', i * .3); return d; } } };
  const dd = [put(to), put(tn)]; assert.ok(dd[0] && dd[1]);
  until(sim, () => !G.env.on && G.env.t % G.env.every < 1); for (let k = 0; k < 30; k++) sim.step(dt);
  const calm = shots(sim, 10, [to, tn], 'arrowShoot');
  until(sim, () => G.env.on); for (let k = 0; k < 20; k++) sim.step(dt);
  assert.equal(sim.envRange(to.pad), 1); assert.equal(sim.envRange(tn.pad), cfg.range);
  const storm = shots(sim, 5, [to, tn], 'arrowShoot');
  assert.ok(calm[0] > 0 && calm[1] > 0 && storm[0] > 0 && storm[1] === 0, `${calm} ${storm}`);
  ok('沙暴射程', `目標距離 綠洲塔 ${dd[0].toFixed(2)}／一般塔 ${dd[1].toFixed(2)}（射程 ${R}，沙暴 ${(R * cfg.range).toFixed(2)}）；平時 10s 放箭 ${calm.join('/')}，沙暴 5s ${storm.join('/')}`);
}

// === 6. 古墓裂口：stage 0 只在第 5 波（2–4 隻）；stage 1–3 在 3/5 波；stage 4 在 3/5/6 波 ===
for (const [stage, want] of [[0, [5]], [1, [3, 5]], [4, [3, 5, 6]]]) {
  const sim = camp(0, stage, true), G = sim.G, cfg = G.env.cfg, rifts = []; let done = false;
  for (let i = 0; i < 900 * 30 && !done; i++) for (const e of sim.step(dt)) {
    if (e.type === 'envRift') rifts.push({ k: G.k, s: e.s, L: G.B.L, kids: e.kids.map(m => [m.type, +m.s.toFixed(2), +m.maxHp.toFixed(1)]), waveT: G.waveT, spawning: G.spawning });
    if (e.type === 'stageClear' || e.type === 'stageRetry') done = true;
  }
  assert.deepEqual(rifts.map(r => r.k), want);
  for (const r of rifts) {
    assert.ok(r.spawning && r.waveT > 1, 'mid-wave');
    assert.ok(r.kids.length >= cfg.n[0] && r.kids.length <= cfg.n[1], `n=${r.kids.length} range=${cfg.n}`);
    for (const [ty, s] of r.kids) { assert.equal(ty, 'skel'); assert.ok(s > r.L * .56 - 2.5 && s < r.L * .72 + 2.5, 's ' + s); }
  }
  ok(`古墓裂口 W1-${stage + 1}(${stage === 0 ? 'mild' : 'full'})`, rifts.map(r => `k=${r.k} s=${r.s.toFixed(1)}/${r.L.toFixed(1)}(${(r.s / r.L * 100).toFixed(0)}%) n=${r.kids.length} hp=${r.kids[0][2]}`).join('；'));
}
console.log('\n=== ' + out.length + ' checks passed ===');
