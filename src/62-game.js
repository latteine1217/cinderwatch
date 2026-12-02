// 波次、經濟、AI 指揮官、階段轉換與純模擬步進；所有視覺／音效／HUD 改以事件通知 85-present.js。
Object.assign(G, {
  mode: 'endless', world: 0, stage: 0, diff: 'normal', cleared: Array(BIOMES.length).fill(false), unlocked: Array(BIOMES.length).fill(0), worldsDone: 0, stagesCleared: 0, towersAvail: null, _towersFixed: false, clearUnlock: [],
  press: 1, bountyMul: 1, dmgMul: 1, waveKills: 0, waveLeaks: 0, leaks: 0, leakTypes: {}, slowmo: 0, bossDown: false, spellCd: { volley: 0, frost: 0 },
  queue: [], waveT: 0, nextIn: 0, spawning: false, bossWave: false, bossAlive: false, k: 0, maxK: 5, phaseT: 0, banner: null, started: false, timeScale: 1, trickle: 0, clearT: 0, paused: false, speed: 1, best: 0, seen: {}, manual: false,
  aiAssisted: false, clearStars: 0, clearAssisted: false, toTitle: false, asyncGen: false, _gen: null,
});

function setManual(on) { G.manual = !!on; }
const PRESS_BOUNDS = {
  campaign: { easy: [.7, 1], normal: [.9, 1.3], hard: [1.2, 1.8] },
  endless: { easy: [.6, 2], normal: [.6, 3], hard: [1, 3] },
};
function clampPress(press) { return clamp(press, ...PRESS_BOUNDS[G.mode][G.diff]); }
// 戰役經濟曲線（endless 恆為 1）：後期全塔滿級仍屯上萬金，以 L² 項讓增幅集中在 level 10 以後。
// 血量另乘 1+.0006L²；賞金與波次獎勵的 level 成長項乘 1/(1+.0012L²)。開局金不減：前兩波布塔不足會雪球式崩盤
function campHp(L) { return G.mode === 'campaign' ? 1 + .0006 * L * L : 1; }
function campGold(L) { return G.mode === 'campaign' ? 1 / (1 + .0012 * L * L) : 1; }
function waveNumber() { return G.level * 5 + (G.phase === 'rise' ? 1 : Math.max(1, G.k)); }
const ROSTER = {
  skel: [4, 3, 6, .5, 1, 5], rat: [1.7, 5, 9, .2, 2, 3], bat: [4.2, 3, 5, .35, 2, 1.3], ghoul: [5.5, 2, 4, .4, 2, 2],
  slime: [9.5, 1, 3, .9, 3, 2], spider: [3, 3, 6, .25, 3, 2], scarab: [1.9, 5, 8, .18, 2, 0], knight: [12.5, 1, 3, .5, 4, 2], wolf: [5.5, 2, 4, .35, 4, 1.6], bomber: [6, 1, 2, .8, 4, 1.2],
  wraith: [9, 1, 3, .7, 5, 1.4], toad: [8, 1, 3, .7, 5, .7], wisp: [2.6, 4, 7, .22, 5, .8], drummer: [13, 1, 1, 1, 6, .9], gargoyle: [11, 1, 3, .6, 6, .9],
  necro: [18, 1, 1, 1.2, 7, .9], mummy: [15, 1, 2, .9, 7, .9], brute: [32, 1, 1, 2, 8, .7], golem: [40, 1, 1, 2, 8, .7], brood: [30, 1, 1, 2, 9, .6],
  revenant: [16, 1, 2, .8, 7, 1.3], banshee: [13, 1, 2, .9, 11, 1.2], frosthound: [8.5, 2, 3, .45, 7, 1.4], rimeguard: [15, 1, 2, .75, 11, 1.3],
  plaguebearer: [16, 1, 2, .9, 11, 1.3], marshfly: [7.5, 2, 4, .45, 7, 1.3], cinderknight: [14, 1, 2, .85, 7, 1.4], ashdrake: [15, 1, 2, .8, 11, 1.2],
  sandwurm: [13.5, 1, 2, .8, 7, 1.4], anubis: [20, 1, 1, 1.2, 11, 1.2],
};
function waveMenu(k, level) {
  const w = level * 5 + k, bio = G.B.bio, menu = [];
  for (const ty in ROSTER) {
    const mc = MON[ty].camp;
    if (mc && (G.mode !== 'campaign' || mc !== bio.key)) continue;
    const r = ROSTER[ty], mul = bio.mobs[ty] === undefined ? 1 : bio.mobs[ty], un = Math.min(r[4], bio.early[ty] || 99), wt = r[5] ? r[5] * mul : (bio.mobs[ty] || 0);
    if (w >= un && wt > 0) menu.push([ty, wt * (w === un && w > 1 ? 2.2 : 1)]);
  }
  return menu;
}
function bossType() { const b = G.B.bio.boss; return b[Math.floor(G.level / BIOMES.length) % b.length]; }
// 戰役第 5 關世界 boss 強化表；只在 campaign stage 4 套用到 boss instance，不改 MON 定義。
const BOSS_EX = {
  giant: { enrage: [.45, 1.2], sweep: { every: 9, r: 2.8, dmg: 28, kb: 1.4 }, tag: 'enrages & sweeps', tip: 'Enrages below 45% health and sweeps nearby footmen back every 9s.' },
  ogre: { enrage: [.45, 1.25], tag: 'enrages at half health', tip: 'Enrages below 45% health, charging forward faster.' },
  jotun: { stompStorm: 3, tag: 'stomp calls blizzards', tip: 'Its stomp freezes nearby towers and whips up a 3s blizzard.' },
  queen: { summonZone: { r: 1.6, dur: 4, dps: 6, kind: 'poison' }, tag: 'spawns venom pools', tip: 'Hatches spiders and leaves a toxic pool underfoot each time.' },
  colossus: { hazard: { mode: 'step', r: 1.5, dur: 3.5, dps: 9, kind: 'lava' }, tag: 'leaves lava trail', tip: 'Enrages near death and leaves a burning lava trail underfoot.' },
  king: { shield: { max: .3, delay: 7, weak: 'bolt' }, stormShield: .04, tag: 'sandstorm shield', tip: 'Guarded by a ward weak to lightning that recharges faster in sandstorms.' },
};
function bossExtra(ty) { return G.mode === 'campaign' && G.stage === 4 ? BOSS_EX[ty] || null : null; }
const STAGE_SPECS = [
  { L: [77, 98], pads: [12, 13], bias: 'even' },
  { L: [70, 89], pads: [11, 12], bias: 'front' },
  { L: [79, 96], pads: [11, 12], bias: 'even', fork: true, shortL: [54, 65] },
  { L: [61, 79], pads: [9, 11], bias: 'front', dual: true, sideL: [61, 79] },
  { L: [70, 89], pads: [9, 11], bias: 'front', dual: true, sideL: [56, 72], frontPads: [1, 2] },
];
function buildWave(k, level, maxK = 5) {
  const q = [], boss = k === maxK, lv = 1 + .25 * level;
  let budget = (34 + 25 * (k - 1)) * lv * G.press * (boss ? .7 : 1) * .9, heavy = 0, air = budget * .42;
  const hpMul = (1 + .13 * (k - 1)) * (1 + .27 * level) * (.85 + .15 * G.press) * campHp(level);
  const menu = waveMenu(k, level), tot = menu.reduce((a, b) => a + b[1], 0);
  let t = .6, bi = 0;
  const np = G.B.paths.length, dual = G.B.caves.length > 1;
  if (boss) { const ty = bossType(), ex = bossExtra(ty); q.push({ t: 2.2, type: ty, hpMul: (1 + .4 * level) * Math.pow(G.press, .4) * campHp(level), extra: ex, pi: 0 }); }
  while (budget > 0) {
    let r = rnd() * tot, type = 'skel'; for (const [ty, w] of menu) { r -= w; if (r <= 0) { type = ty; break; } }
    let R = ROSTER[type];
    if (R[0] > budget + 5 || (R[0] >= 30 && heavy >= 1 + (level >> 1)) || (MON[type].fly && air <= 0)) { type = 'skel'; R = ROSTER.skel; }
    if (R[0] >= 30) heavy++;
    const n = Math.floor(rr(R[1], R[2] + .999)), gap = R[3], pi = dual ? (bi % 3 === 2 ? 1 : 0) : np > 1 ? bi % np : 0;
    bi++;
    for (let i = 0; i < n && budget > 0; i++) { q.push({ t, type, hpMul, pi }); t += gap * rr(.8, 1.25); budget -= R[0]; if (MON[type].fly) air -= R[0]; }
    t += rr(1.1, 2.3) * (boss ? 1.5 : 1);
  }
  q.sort((a, b) => a.t - b.t);
  return q;
}
function startWave() {
  G.k = G.k % G.maxK + 1; G.queue = buildWave(G.k, G.level, G.maxK);
  const num = waveNumber(); if (G.mode === 'endless' && num > G.best) G.best = num;
  G.waveT = 0; G.spawning = true; G.bossWave = G.k === G.maxK; G.waveKills = 0; G.waveLeaks = 0; G.bossDown = false; G.trickle = 6; G.trickleN = 0;
  const bTy = G.bossWave ? bossType() : null, bEx = bTy ? bossExtra(bTy) : null;
  const c0 = G.B.caves[0];
  emit('wave', { num, best: G.best, boss: G.bossWave, bossName: bTy ? MON[bTy].name : null, bossTag: bEx ? bEx.tag : null, x: c0.x, z: c0.z, caves: G.B.caves });
}
function endWave() {
  const l = G.waveLeaks;
  if (l === 0) G.press *= 1.17; else if (l >= 6) G.press *= .8; else if (l >= 3) G.press *= .9;
  if (G.lives <= 6) G.press *= .9;
  G.press = clampPress(G.press);
  G.gold += 24 + 9 * G.k + Math.round(10 * G.level * campGold(G.level));
}
function updateWaves(dt) {
  if (G.phase !== 'play') return;
  if (G.mode === 'campaign' && G.lives <= 0) { setPhase('defeat'); return; }
  if (G.spawning) {
    G.waveT += dt;
    while (G.queue.length && G.queue[0].t <= G.waveT) {
      if (G.mons.length > 84) break;
      const e = G.queue.shift(), o = { hpMul: e.hpMul }; if (e.extra) o.extra = e.extra; if (e.pi) o.pi = e.pi; spawnMonster(e.type, o);
    }
    if (!G.queue.length) {
      G.bossAlive = G.mons.some(m => m.def.boss && !m.dead);
      if (G.bossWave && G.bossAlive) {
        G.trickle -= dt;
        if (G.trickle <= 0 && G.trickleN < 9) { G.trickleN++; G.trickle = rr(3.2, 4.6); const tm = waveMenu(G.maxK, G.level).filter(e => ROSTER[e[0]][0] < 13), ty = tm[Math.floor(rnd() * tm.length)][0], n = Math.max(1, Math.min(5, Math.round(8 / ROSTER[ty][0]))), hpMul = (1 + .5) * (1 + .22 * G.level) * campHp(G.level); for (let i = 0; i < n; i++) G.queue.push({ t: G.waveT + i * .4, type: ty, hpMul }); }
      } else { G.spawning = false; endWave(); G.nextIn = G.bossWave ? -1 : 6.5; G.clearT = 0; }
    }
  } else if (G.bossWave) {
    G.clearT += dt;
    if (!G.mons.some(m => !m.dead) || G.clearT > 40) { setPhase('clear'); }
  } else {
    G.nextIn -= dt;
    if (G.nextIn <= 0) startWave();
  }
  if (G.lives <= 0 && G.phase === 'play') setPhase('defeat');
}
// 戰術技能：後期金幣的出口（塔的投資額有上限）。價格隨 level 成長，冷卻在每個戰場重設
const SPELLS = {
  volley: { name: 'Fire volley', key: 'Q', icon: 'flame', cd: 30, cost: L => 100 + 50 * L, desc: 'burns every foe in sight' },
  frost: { name: 'Frost ward', key: 'E', icon: 'hourglass', cd: 40, cost: L => 80 + 40 * L, desc: 'slows every foe for 6s' },
};
const SPELL_KINDS = Object.keys(SPELLS);
function castSpell(kind, byPlayer) {
  const S = SPELLS[kind], c = S.cost(G.level); if (G.phase !== 'play' || G.spellCd[kind] > 0 || G.gold < c) return false;
  const hit = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis); if (!hit.length) return false;
  G.gold -= c; G.spellCd[kind] = S.cd; const B = G.B;
  emit('spell', { kind, pts: hit.map(m => [m.x, m.y, m.z]) });
  emit('goldSpend', { gold: G.gold, x: B.beacon.x, y: B.beacon.y, z: B.beacon.z, byPlayer });
  if (kind === 'volley') { const d = 50 * (1 + .27 * G.level); for (const m of hit) hitMonster(m, d, 'blast', 0, 0, null); }
  else for (const m of hit) slowMonster(m, .55, 6);
  return true;
}
function aiSpell(rich) {
  const mp = G.B.paths.length > 1;
  let danger = 0, boss = null;
  for (const m of G.mons) { if (m.dead || !m.vis || m.hp <= 0) continue; if (m.def.boss) boss = m; else if (m.prog > .6) danger += m.def.lives || 1; }
  // 多路戰場 boss 波前清尾階段保留長冷卻技能給 boss，除非真的快漏怪
  const hold = mp && G.k === G.maxK - 1 && G.queue.length <= 6;
  if ((boss && (!mp || !boss.sh) && boss.prog > (mp && rich ? .01 : .45)) || danger >= (rich && !hold ? 3 : 6)) if (castSpell('frost', false)) { G.aiAssisted = true; return true; }
  if ((mp && rich && boss) || danger >= (rich && !hold ? 3 : 5)) if (castSpell('volley', false)) { G.aiAssisted = true; return true; }
  return false;
}
function callWaveEarly() { if (G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4) { G.gold += Math.round(G.nextIn * 3); G.nextIn = .05; return true; } return false; }

function padCoverage(pad, range) {
  const B = G.B; let c = 0; const r2 = range * range;
  for (const rt of B.paths) for (let i = rt.drawFrom; i <= rt.drawTo; i += 2) if (dist2(pad.x, pad.z, rt.px[i], rt.pz[i]) < r2) c += PATH_STEP * 2;
  return c;
}
function padRouteCov(pad, pi, range) {
  const rt = G.B.paths[pi]; let c = 0; const r2 = range * range;
  for (let i = 0; i < rt.n; i += 2) if (dist2(pad.x, pad.z, rt.px[i], rt.pz[i]) < r2) c += PATH_STEP * 2;
  return c;
}
function padBlocksRoute(pad, pi) {
  if (pad.pi === pi) return true;
  const B = G.B, rp = pathAt(B, pad.s, _ap, pad.pi), rt = B.paths[pi];
  for (let i = 0; i < rt.n; i += 2) if (dist2(rp.x, rp.z, rt.px[i], rt.pz[i]) < 2.8 * 2.8) return true;
  return false;
}
function buildTower(pad, kind, byPlayer) {
  const def = TOWER[kind]; if (!def || !towerAvailable(kind) || pad.tower || G.gold < def.cost[0] || G.phase !== 'play') return null;
  G.gold -= def.cost[0];
  const t = new Tower(pad, kind, G.B.pads.indexOf(pad)); G.towers.push(t);
  emit('goldSpend', { gold: G.gold, x: pad.x, y: pad.y, z: pad.z, byPlayer });
  return t;
}
function upgradeTower(t, byPlayer) {
  if (!t || t.lvl >= TOWER_MAX || t.state !== 'active' || G.phase !== 'play') return false; const c = t.def.cost[t.lvl + 1]; if (G.gold < c) return false;
  G.gold -= c; t.upgrade();
  emit('goldSpend', { gold: G.gold, x: t.x, y: t.y, z: t.z, byPlayer });
  return true;
}
function sellTower(t) {
  if (!t || !t.alive || G.phase !== 'play') return false; const refund = Math.round(t.spent * .6);
  G.gold += refund; t.sell(); const i = G.towers.indexOf(t); if (i >= 0) G.towers.splice(i, 1); return true;
}

const AI = { think: .15, wait: 0, last: '' };
function aiThink(dt) {
  if (G.phase !== 'play' || G.manual) return;
  AI.think -= dt; if (AI.think > 0) return; AI.think = .5;
  const B = G.B, towers = G.towers.filter(t => t.alive), empty = B.pads.filter(p => !p.tower), N = towers.length, kinds = availTowers();
  const cnt = {}; for (const k of kinds) cnt[k] = 0; for (const t of towers) cnt[t.kind] = (cnt[t.kind] || 0) + 1;
  const lt = G.leakTypes; let air = 0, armor = 0, swarm = 0; for (const ty in lt) { const c = MON[ty].cat; if (c === 'air') air += lt[ty]; else if (c === 'armor') armor += lt[ty]; else if (c === 'swarm') swarm += lt[ty]; }
  const gatePress = sat(G.leaks / 8), ctx = { N, cnt, air, armor, swarm, towers, rel: 0 };
  if (aiSpell(!empty.length && towers.every(t => t.lvl >= TOWER_MAX))) return;
  const np = B.paths.length, mp = np > 1, dual = B.caves.length > 1;
  let routeDef = null, covered = false, r0Block = 0, r0Slow = 0, preBoss = false, lowLvl = 0, hiLv = 0, armBoss = false, antiMen = false;
  if (mp) {
    const rd = Array(np).fill(0);
    for (const t of towers) {
      if (t.def.haste) { if (t.lvl < 2) lowLvl++; continue; }
      const pw = (1 + t.lvl * .75) * (t.def.ai.blocker ? .7 : 1), rc = t.pad.routeCov;
      if (t.def.ai.blocker) {
        for (let pi = 0; pi < np; pi++) if (padBlocksRoute(t.pad, pi)) rd[pi] += pw * Math.max(.6, rc[pi] / 12);
        if (padBlocksRoute(t.pad, 0)) r0Block++;
      } else {
        for (let pi = 0; pi < np; pi++) rd[pi] += pw * (rc[pi] / 12);
        if (t.def.slow && padRouteCov(t.pad, 0, t.def.range[TOWER_MAX]) > 6) r0Slow++;
      }
      if (t.lvl < 2) lowLvl++;
    }
    covered = rd.every(v => v >= .9);
    preBoss = G.k >= G.maxK - 1;
    if (dual) {
      const bTy = bossType(), bDef = MON[bTy], bEx = bossExtra(bTy);
      hiLv = sat((G.level - 6) / 10);
      armBoss = !!bDef.armor;
      antiMen = !!(bEx && (bEx.sweep || bEx.hazard || bEx.stompStorm));
    }
    // 路線 0 承擔 boss 與 trickle：岔路（1:1 批次）配重 1.35:1，雙入口（2:1 批次）配重 1.8:1
    const r0w = dual ? 1.8 : 1.35;
    const mx = Math.max(...rd.map((v, i) => v / (i === 0 ? r0w : 1)));
    routeDef = rd.map((v, i) => { const tgt = mx * (i === 0 ? r0w : 1); return Math.max(0, (tgt - v) / (tgt + .5)); });
  }
  const opts = [];
  for (const kind of kinds) {
    const def = TOWER[kind], ai = def.ai;
    let need = ai.ideal * (N + 1.6) - cnt[kind] + .35;
    if (ai.need) need += ai.need(ctx);
    const isSlow = !!def.slow, isSplash = !!def.splash, isSup = !!def.haste, isDps = !ai.blocker && !isSlow && !isSup;
    const dps = ai.blocker || isSup ? 0 : def.dmg[TOWER_MAX] * (def.n ? def.n[TOWER_MAX] : 1) / def.rate[TOWER_MAX];
    if (dual) {
      // 高等級雙入口怪血倍增而步兵固定血量，隨等級把擋路／多餘減速塔位轉為高覆蓋輸出塔對抗 boss
      if (N >= 1 && ai.blocker && hiLv > 0) need = antiMen ? need * (1 - hiLv) : need - 1.55 * hiLv;
      if (N >= 3) {
        if (isSup) { if (cnt[kind] >= 1) need -= .8; }
        else if (ai.blocker && cnt[kind] >= 1) need -= 1.1;
        else if (isSlow && r0Slow >= 1) need -= 1.45;
        else if (isSplash) need += 1.0 + (armBoss ? .8 : .4) * hiLv;
        else if (isDps) need += .45 + (armBoss ? .1 : .3) * hiLv;
      }
    }
    if (need <= 0) continue;
    const rngMax = ai.blocker ? 7.9 : def.range[TOWER_MAX];
    const hasR0Empty = dual && covered && !ai.blocker && !isSlow && !isSup && empty.some(p => padRouteCov(p, 0, rngMax) > 4);
    for (const pad of empty) {
      const cov = padCoverage(pad, def.range[0]) / (def.range[0] * 2);
      let sc = need * (.55 + cov * .5);
      const rel = pad.rel;
      if (N < 2) sc *= 1 - Math.abs(rel - .42) * .9;
      sc *= 1 + gatePress * (rel - .5) * .8;
      let syn = 0;
      for (const t of towers) { const d = Math.hypot(t.x - pad.x, t.z - pad.z); if (ai.blocker && !t.def.ai.blocker && d < t.range + 1.5) syn += .16; if (!ai.blocker && t.def.ai.blocker && d < def.range[0] + 1) syn += .2; if (t.kind === kind && d < 6) syn -= .12; }
      if (ai.site) { ctx.rel = rel; const o = { sc, syn }; ai.site(ctx, pad, o); sc = o.sc; syn = o.syn; }
      sc *= 1 + syn;
      if (isSup && sc <= 0) continue;
      if (mp) {
        let bal = 0;
        const r0 = padRouteCov(pad, 0, rngMax) / (rngMax * 2);
        if (ai.blocker) {
          for (let pi = 0; pi < np; pi++) if (padBlocksRoute(pad, pi)) bal += routeDef[pi] * Math.max(.7, sat(pad.routeCov[pi] / 8));
          // 首座擋路塔優先攔主線且不搶走最高主路射程位
          if (r0Block === 0) sc *= padBlocksRoute(pad, 0) ? (dual && r0 > 1.05 ? 1.15 : 1.55) : .35;
          else if (dual) sc *= r0 > .45 ? .3 : 1.15;
        } else if (!isSup) {
          for (let pi = 0; pi < np; pi++) bal += routeDef[pi] * sat(pad.routeCov[pi] / 8);
          if (pad.oasis) sc *= 1.15;
          if (dual) {
            if (isSplash) sc *= r0 > .1 ? 1 + (covered ? (armBoss ? 1.4 : 1.3) : .55) * r0 : hasR0Empty ? .6 : 1;
            else if (isDps) sc *= r0 > .08 ? 1 + (covered ? 1.05 : .3) * (dps / 115) * r0 : hasR0Empty ? .7 : 1;
            else if (isSlow) sc *= r0Slow === 0 ? (r0 > .65 ? (r0 > 1.0 ? .9 : 1.4) * (pad.oasis ? 1.5 : 1) : .35) : (r0 > .35 ? .3 : 1.25);
          }
        }
        if (!isSup) sc *= 1 + (covered && N >= 6 ? .9 : 1.6) * bal;
        if (covered && N >= 6 && lowLvl >= 3 && !dual) sc *= .75;
      }
      opts.push({ sc, cost: def.cost[0], act: 'build', kind, pad });
    }
  }
  for (const t of towers) {
    if (t.state !== 'active' || t.lvl >= TOWER_MAX) continue;
    const c = t.def.cost[t.lvl + 1], use = sat(t.recent / 60);
    let sc = (.5 + use * .9 + (t.lvl === 0 ? .12 : 0)) * (N >= 4 ? 1.25 : .7) * (empty.length === 0 ? 1.6 : 1) * (110 / c);
    if (t.def.ai.upMul) sc *= t.def.ai.upMul(ctx);
    if (mp) {
      let bal = 0;
      if (t.def.ai.blocker) {
        for (let pi = 0; pi < np; pi++) if (padBlocksRoute(t.pad, pi)) bal += routeDef[pi] * Math.max(.7, sat(t.pad.routeCov[pi] / 8));
      } else if (!t.def.haste) {
        for (let pi = 0; pi < np; pi++) bal += routeDef[pi] * sat(t.pad.routeCov[pi] / 8);
      }
      sc *= 1 + (covered ? 1.3 : .5) * bal;
      // 多路戰場各線有防後優先把高覆蓋輸出塔升上 1-2 級，boss 波前集中強化主路輸出
      if (covered && N >= 4 && t.lvl < 2 && (!t.def.ai.blocker || t.lvl === 0)) {
        const dualCov = t.pad.routeCov[0] > 3 && t.pad.routeCov[1] > 3 ? 1.25 : 1;
        const dpsUp = !t.def.ai.blocker && !t.def.slow && !t.def.haste && t.lvl === 1 ? 1.22 : 1;
        sc *= (dual ? 1.15 : 1.38) * dualCov * dpsUp;
      }
      if (preBoss && !t.def.ai.blocker && !t.def.haste) {
        const r0 = padRouteCov(t.pad, 0, t.def.range[Math.min(TOWER_MAX, t.lvl + 1)]) / (t.def.range[TOWER_MAX] * 2);
        if (r0 > .2) sc *= 1 + .55 * r0;
      }
    }
    opts.push({ sc, cost: c, act: 'up', t });
  }
  if (!opts.length) return;
  opts.sort((a, b) => b.sc - a.sc);
  let pick = opts[0];
  if (pick.cost > G.gold) {
    AI.wait += .5;
    const aff = opts.find(o => o.cost <= G.gold && o.sc > pick.sc * (AI.wait > 9 ? .45 : .8));
    if (!aff) return; pick = aff;
  }
  AI.wait = 0;
  if (pick.act === 'build') { if (buildTower(pick.pad, pick.kind, false)) G.aiAssisted = true; }
  else if (upgradeTower(pick.t, false)) G.aiAssisted = true;
  AI.think = N < 3 ? .12 : .8;
}

function setPhase(p, arg) {
  G._gen = null; G.phase = p; G.phaseT = 0;
  if (p === 'clear') {
    G.advance = true; G.clearAssisted = G.aiAssisted;
    G.clearStars = G.mode === 'campaign' ? Math.max(0, (G.leaks === 0 ? 3 : G.lives >= 12 ? 2 : 1) - (G.aiAssisted ? 1 : 0)) : 0;
    G.clearUnlock = [];
    if (G.mode === 'campaign' && !G._towersFixed && !G.cleared[G.world] && G.stage >= G.unlocked[G.world]) {
      const nextN = G.stagesCleared + 1;
      G.clearUnlock = TOWER_KINDS.filter(k => TOWER[k].unlock > G.stagesCleared && TOWER[k].unlock <= nextN && !G.towersAvail.includes(k));
    }
    emit('phase', { phase: 'clear', stars: G.clearStars, assisted: G.clearAssisted, unlock: G.clearUnlock });
  }
  if (p === 'defeat') { emit('phase', { phase: 'defeat', B: G.B }); }
  if (p === 'crumble') startCrumble();
  if (p === 'rise') startRise(arg);
}
function startGen() {
  G.phase = 'gen'; G.phaseT = 0;
  G._gen = { it: buildNextBoardSteps(), p: 0 };
  emit('phase', { phase: 'gen', B: G.B });
}
function stepGen(budgetMs) {
  const g = G._gen; if (!g) return true;
  const t0 = performance.now();
  for (;;) {
    const r = g.it.next();
    if (r.done) { setPhase('rise', r.value); return true; }
    if (typeof r.value === 'number' && r.value > g.p) g.p = r.value;
    if (performance.now() - t0 >= budgetMs) return false;
  }
}
function startCrumble() {
  const B = G.B, mons = G.mons.filter(m => !m.dead), men = G.men.filter(f => !f.dead), towers = G.towers.slice();
  for (const m of mons) { m.dead = true; m.alive = false; m.foe = null; }
  for (const f of men) { f.dead = f.gone = true; f.alive = false; }
  G.mons.length = 0; G.men.length = 0; G.arrows.length = 0; G.shells.length = 0; G.zones.length = 0;
  for (const t of towers) { t.archers.length = 0; t.alive = false; t.state = 'gone'; }
  // 碎片 delay 決定轉場長度，屬模擬；用每個戰場自己的 RNG，Node 與瀏覽器才會一致
  const q = makeRng(B.seed * 613 + 29), span = 2 * BH;
  for (const p of B.pieces) p.delay = .25 + q() * .9 + sat((span - (p.cx + p.cz)) / (span * 2)) * 1.3 + (p.kind !== 'chunk' ? .2 : 0);
  emit('phase', { phase: 'crumble', B, mons, men, towers });
}
function startRise(nextB) {
  const prevB = G.B, prevTowers = G.towers.slice();
  G.towers.length = 0;
  const B = G.B = nextB || buildNextBoard();
  B.lit = false; B.igniteAt = 0; const q = makeRng(B.seed * 619 + 31), span = 2 * BH;
  for (const p of B.pieces) p.delay = sat((p.cx + p.cz + span) / (span * 2)) * 1.7 + q() * .25 + (p.kind === 'chunk' ? 0 : 2.0 + q() * .3);
  emit('phase', { phase: 'rise', B, prevB, prevTowers });
}
function beginBattle(first) {
  const B = G.B;
  G.lives = G.maxLives; G.gold = 300 + 80 * G.level; G.bountyMul = 1 + .18 * G.level * campGold(G.level); G.dmgMul = 1; G.press = clampPress(lerp(G.press, 1, .5));
  G.aiAssisted = false; G.clearStars = 0; G.clearAssisted = false; G.clearUnlock = [];
  for (const k of SPELL_KINDS) G.spellCd[k] = 0; G.zones.length = 0; G.k = 0; G.maxK = G.mode === 'campaign' && G.stage === 4 ? 6 : 5; G.leaks = 0; G.leakTypes = {}; G.spawning = false; G.bossWave = false; G.nextIn = first ? .9 : 1.6; G.queue = []; AI.think = .15; AI.wait = 0;
  const n = 4 + Math.min(3, G.level);
  for (let i = 0; i < n; i++) spawnMonster(i === n - 1 && G.level > 0 ? 'knight' : 'skel', { s: B.caves[0].s + 2.2 + i * 1.15, lat: rr(-.7, .7), hpMul: (1 + .22 * G.level) * campHp(G.level) });
  envBegin();
  G.phase = 'play'; G.phaseT = 0;
  emit('phase', { phase: 'battleStart', first, gold: G.gold, B });
}
function retryStage(restart = false) {
  if (G.mode !== 'campaign' || G.phase !== (restart ? 'play' : 'defeat')) return false;
  G.press = clampPress(restart ? 1 : Math.max(.8, G.press * .85));
  emit('stageRetry', { world: G.world, stage: G.stage });
  setPhase('crumble');
  return true;
}
function updatePhase(dt) {
  G.phaseT += dt; const B = G.B, t = G.phaseT;
  if (G.phase === 'clear') { if (t > 2.6) setPhase('crumble'); }
  else if (G.phase === 'defeat') {
    if (G.mode === 'campaign') { if (!G.manual && t > 4.4) retryStage(); }
    else if (t > 4.4) { G.press = clampPress(Math.max(.8, G.press * .85)); G.level = 0; G.run++; setPhase('crumble'); }
  } else if (G.phase === 'crumble') {
    let done = true; for (const p of B.pieces) { const u = t - p.delay; if (u < 0 || p.cy - 9 * u * u - u * 1.2 > -60) { done = false; break; } }
    if (done || t > 5.2) {
      if (G.advance) {
        if (G.mode === 'campaign') advanceCampaign(); else G.level++;
        G.advance = false;
      }
      if (G.asyncGen) startGen(); else setPhase('rise');
    }
  } else if (G.phase === 'rise') {
    if (!B.igniteAt) { let done = true; for (const p of B.pieces) if (t - p.delay < (p.kind === 'chunk' ? 1.15 : .8)) { done = false; break; } if (done) B.igniteAt = t + .25; }
    if (B.igniteAt && t > B.igniteAt && !B.lit) { B.lit = true; emit('phase', { phase: 'ignite', B }); }
    if (B.lit && t > B.igniteAt + .7) {
      if (G.toTitle) { G.toTitle = false; setPhase('title'); emit('phase', { phase: 'title', B, ready: true }); }
      else beginBattle(false);
    }
  }
}

function unlockedTowers(n) { return TOWER_KINDS.filter(k => !(TOWER[k].unlock > n)); }
function resolveTowers(o) {
  if (o && o.towers !== undefined && o.towers !== '') {
    const raw = Array.isArray(o.towers) ? o.towers : String(o.towers).split(',').map(s => s.trim()).filter(Boolean);
    if (raw.length === 1 && raw[0] === 'all') return { list: TOWER_KINDS.slice(), fixed: true };
    const set = new Set(raw), list = TOWER_KINDS.filter(k => set.has(k));
    return { list: list.length ? list : unlockedTowers(0), fixed: true };
  }
  return { list: G.mode === 'campaign' ? unlockedTowers(G.stagesCleared) : unlockedTowers(0), fixed: false };
}
function advanceCampaign() {
  const { world, stage } = G, isNew = !G.cleared[world] && stage >= G.unlocked[world];
  const next = { world, stage: stage + 1 };
  if (stage === 4) {
    if (!G.cleared[world]) { G.cleared[world] = true; G.worldsDone++; }
    G.unlocked[world] = 4;
    next.stage = 0; next.world = (world + 1) % BIOMES.length;
    while (G.worldsDone < BIOMES.length && G.cleared[next.world]) next.world = (next.world + 1) % BIOMES.length;
  } else {
    G.unlocked[world] = Math.max(G.unlocked[world], stage + 1);
  }
  if (isNew) {
    G.stagesCleared++;
    if (!G._towersFixed) G.towersAvail = unlockedTowers(G.stagesCleared);
  }
  emit('stageClear', { world, stage, stars: G.clearStars, assisted: G.clearAssisted, cleared: G.cleared.slice(), worldsDone: G.worldsDone, stagesCleared: G.stagesCleared, unlock: G.clearUnlock.slice(), next });
  G.world = next.world; G.stage = next.stage; G.level = 5 * G.worldsDone + G.stage;
}
function configureMode(o) {
  G.mode = o.mode === 'campaign' ? 'campaign' : 'endless';
  G.diff = o.diff === 'easy' || o.diff === 'hard' ? o.diff : 'normal';
  G.world = 0; G.stage = 0;
  const cleared = typeof o.cleared === 'string' && /^[01]{5}$/.test(o.cleared) ? Array.from(o.cleared, c => c === '1') : o.cleared;
  G.cleared = Array.from({ length: BIOMES.length }, (_, w) => G.mode === 'campaign' && cleared?.[w] === true);
  G.unlocked = Array.from({ length: BIOMES.length }, (_, w) => G.mode === 'campaign' && Number.isInteger(o.unlocked?.[w]) ? clamp(o.unlocked[w], 0, 4) : 0);
  G.worldsDone = G.cleared.filter(Boolean).length;
  const derivedCleared = G.mode === 'campaign' ? G.cleared.reduce((a, c, w) => a + (c ? 5 : G.unlocked[w]), 0) : 0;
  G.stagesCleared = G.mode === 'campaign' && o.stagesCleared !== undefined && o.stagesCleared !== '' ? Math.max(0, Math.trunc(+o.stagesCleared) || 0) : derivedCleared;
  const rt = resolveTowers(o);
  G.towersAvail = rt.list; G._towersFixed = rt.fixed; G.clearUnlock = [];
  if (G.mode === 'campaign') {
    G.world = o.world === undefined || o.world === '' ? Math.floor(Math.random() * BIOMES.length) : clamp(Math.trunc(+o.world) || 0, 0, BIOMES.length - 1);
    G.stage = clamp(Math.trunc(+o.stage) || 0, 0, 4);
  }
  G.level = 5 * G.worldsDone + G.stage;
  setManual(o.ai === false);
}
function buildNextBoardSteps() {
  if (G.mode === 'campaign') return buildBoardSteps(101 + 37 * (G.world * 5 + G.stage), G.stage, BIOMES[G.world], STAGE_SPECS[G.stage]);
  return buildBoardSteps(G.boardSeed++, G.boardIndex++);
}
function buildNextBoard() {
  const it = buildNextBoardSteps(); let r = it.next(); while (!r.done) r = it.next(); return r.value;
}
function startGame(o = {}) {
  configureMode(o);
  G.toTitle = o.mode === 'title';
  if (G.mode === 'endless') {
    G.boardSeed ??= 1 + Math.floor(Math.random() * 9000); G.boardIndex ??= 0;
    BIOME.start = Math.floor(Math.random() * BIOMES.length) - G.boardIndex;
  }
  G.advance = false; G.paused = false; G.slowmo = 0; G.press = clampPress(1);
  setPhase('crumble');
}
function simInit(o = {}) {
  configureMode(o);
  const title = o.mode === 'title'; G.toTitle = false;
  if (G.mode === 'endless') {
    const hasSeed = o.seed !== undefined && o.seed !== '';
    G.boardSeed = hasSeed ? +o.seed : 1 + Math.floor(Math.random() * 9000);
    G.boardIndex = +(o.board || 0); G.level = title ? 0 : +(o.level || 0);
    const bio = o.biome, bi = bio === undefined ? -1 : BIOMES.findIndex(b => b.key === bio || b.name.toLowerCase() === String(bio).toLowerCase());
    BIOME.start = (bi >= 0 ? bi : bio !== undefined && isFinite(+bio) ? +bio : hasSeed && !title ? 0 : Math.floor(Math.random() * BIOMES.length)) - G.boardIndex;
  }
  const B = G.B = buildNextBoard();
  if (title) { setPhase('title'); emit('phase', { phase: 'title', B }); return B; }
  beginBattle(true);
  if (o.k) G.k = +o.k;
  return B;
}
function simStep(rdt) {
  if (G.phase === 'gen') return 0;
  G.slowmo = Math.max(0, G.slowmo - rdt);
  const dt = rdt * (G.slowmo > 0 ? lerp(1, .32, sat(G.slowmo / .35)) : 1);
  G.t += dt;
  const live = G.phase === 'play' || G.phase === 'defeat' || G.phase === 'clear';
  if (live) {
    for (const k of SPELL_KINDS) G.spellCd[k] = Math.max(0, G.spellCd[k] - dt);
    updateWaves(dt); envStep(dt); aiThink(dt);
    for (const t of G.towers) if (t.alive) t.update(dt);
    updateZones(dt);
    updateUnits(dt);
    for (let i = G.mons.length - 1; i >= 0; i--) if (G.mons[i].dead) swapRemove(G.mons, i);
    updateProjectiles(dt);
  }
  updatePhase(dt);
  return dt;
}
