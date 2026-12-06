// 戰役環境規則：只在 campaign 的指定世界與關卡啟用；endless 與 title 時 G.env 為 null，所有查詢回傳 ×1／false，不消耗 rnd。
// 狀態只用路徑座標 s（G.env.road 逐路徑取樣標記）與塔位旗標（pad.hot、pad.oasis），不新增帶 x/z 的戰場欄位，鏡像戰場不必登記 B.mreg。
// 計時以每場戰鬥自己的 G.env.t 為準，只在 play 階段推進；切換時 emit('envStorm')，表現層據此播天氣與特效。
const ENV_RULES = {
  ashen: {
    kind: 'rift', name: 'Crypt rift',
    tip: 'Crypt rift: skeletons erupt mid-road', tipMild: 'Crypt rift (mild): skeletons erupt on wave 5',
    lite: { waves: [5], n: [3, 4], hp: .8 },
    full: { waves: [3, 5, 6], n: [6, 9], hp: 1.25 },
  },
  frost: {
    kind: 'blizzard', name: 'Blizzard', soon: 'Blizzard in ', now: 'Blizzard ', warn: 'Blizzard incoming',
    tip: 'Blizzard: chills non-fire towers, ice speeds foes', tipMild: 'Blizzard (mild): chills non-fire towers',
    lite: { every: 28, dur: 5, rate: .80, ice: 1.15, stormSpd: 1.06 },
    full: { every: 24, dur: 9, rate: .50, ice: 1.35, stormSpd: 1.18 },
  },
  fen: {
    kind: 'wet', name: 'High tide', soon: 'High tide in ', now: 'High tide ', warn: 'High tide rising',
    tip: 'High tide: floods mud farther, arcs boost spires', tipMild: 'High tide (mild): floods mud, boosts spires',
    lite: { every: 30, dur: 6, arch: .88, jump: 3.4, mud: .90, tideMud: .80, hurt: 1.25 },
    full: { every: 28, dur: 9, arch: .65, jump: 3.8, mud: .78, tideMud: .68, hurt: 1.80 },
  },
  ember: {
    kind: 'vents', name: 'Vents', soon: 'Vents erupt in ', now: 'Vents erupting ', warn: 'Vents erupting soon',
    tip: 'Vents: supercharge hot pads, scorch guards', tipMild: 'Vents (mild): boost hot pads, scorch guards',
    lite: { every: 22, dur: 4, rate: 1.15, burn: 6 },
    full: { every: 18, dur: 6, rate: 1.45, burn: 16 },
  },
  dunes: {
    kind: 'sand', name: 'Sandstorm', soon: 'Sandstorm in ', now: 'Sandstorm ', warn: 'Sandstorm incoming',
    tip: 'Sandstorm: cuts tower range outside the oasis', tipMild: 'Sandstorm (mild): cuts range outside oasis',
    lite: { every: 28, dur: 5, range: .90 },
    full: { every: 24, dur: 8, range: .68 },
  },
};
const MUD_IMMUNE = { toad: 1, slime: 1, slimelet: 1, spider: 1 };
G.env = null;
function envRule() { return G.mode === 'campaign' ? ENV_RULES[BIOMES[G.world].key] || null : null; }
function envTip() { const r = envRule(); return r ? (G.stage === 0 ? r.tipMild : r.tip) : null; }
function envIs(kind) { return !!G.env && G.env.kind === kind; }
// 覆蓋率最高的 2–3 個塔位；純函式，表現層在 rise 時也用它放噴口
function envHotPads(B) { const n = B.pads.length >= 9 ? 3 : 2; return B.pads.map((p, i) => [padCoverage(p, 6.5), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map(e => B.pads[e[1]]); }
function envBegin() {
  const r = envRule(), B = G.B; G.env = null; if (!r) return;
  const mild = G.stage === 0, cfg = mild ? r.lite : r.full;
  const E = G.env = { rule: r, cfg, mild, kind: r.kind, every: cfg.every || 0, dur: cfg.dur || 0, t: 0, on: false, force: 0, n: 0, k: 0, riftAt: -1, rifts: 0, waves: cfg.waves ? cfg.waves.filter(w => w <= G.maxK) : null, road: null, roads: null };
  // roads[pi]：每條路線一份，1 = 冰面，2 = 常態泥淖，3 = 漲潮擴展泥淖；E.road 保留為路線 0 別名相容舊測試
  if (r.kind === 'blizzard') {
    E.roads = B.paths.map(rt => { const rd = new Uint8Array(rt.n); for (let i = 0; i < rt.n; i++) if (B.dStrAt(rt.px[i], rt.pz[i]) < 2.6) rd[i] = 1; return rd; });
    E.road = E.roads[0];
  }
  // 泥淖：平時溪流 < 2.6 ＋ 池塘最近路點 ±8；漲潮擴大至溪流 < 4.0 ＋ 池塘最近路點 ±16
  if (r.kind === 'wet') {
    E.roads = B.paths.map(rt => {
      const rd = new Uint8Array(rt.n);
      for (let i = 0; i < rt.n; i++) { const d = B.dStrAt(rt.px[i], rt.pz[i]); if (d < 2.6) rd[i] = 2; else if (d < 4.0) rd[i] = 3; }
      for (const q of B.ponds) {
        let bi = 0, bd = 1e9;
        for (let i = 0; i < rt.n; i++) { const d = Math.hypot(rt.px[i] - q.x, rt.pz[i] - q.z) - q.r; if (d < bd) { bd = d; bi = i; } }
        if (bd < 7.5) {
          for (let i = Math.max(0, bi - 16); i <= Math.min(rt.n - 1, bi + 16); i++) if (!rd[i]) rd[i] = 3;
          for (let i = Math.max(0, bi - 8); i <= Math.min(rt.n - 1, bi + 8); i++) rd[i] = 2;
        }
      }
      return rd;
    });
    E.road = E.roads[0];
  }
  if (r.kind === 'vents') for (const p of envHotPads(B)) p.hot = true;
  if (r.kind === 'sand') for (const p of B.pads) p.oasis = B.ponds.some(q => Math.hypot(p.x - q.x, p.z - q.z) - q.r < 5.5);
}
function envRoad(s, pi = 0) { const R = G.env.roads[pi] || G.env.roads[0]; return R[clamp(Math.round(s / PATH_STEP), 0, R.length - 1)]; }
function envInMud(s, pi = 0) { const E = G.env; if (!E || E.kind !== 'wet' || !E.roads) return false; const f = envRoad(s, pi); return f === 2 || (E.on && f === 3); }
function envSpd(m) {
  const E = G.env; if (!E || !E.roads) return 1;
  const f = envRoad(m.s, m.pi);
  if (f === 1) return E.cfg.ice;
  if (E.kind === 'blizzard' && E.on) return E.cfg.stormSpd || 1;
  if ((f === 2 || (E.on && f === 3)) && !MUD_IMMUNE[m.type]) return E.on ? E.cfg.tideMud : E.cfg.mud;
  return 1;
}
function envManHurt(f) { return f.onRoad && envInMud(f.s, f.pi) ? G.env.cfg.hurt : 1; }
function envArchDmg() { return envIs('wet') ? G.env.cfg.arch : 1; }
function envSpireJump() { return envIs('wet') ? G.env.cfg.jump : 3.0; }
function envWarm(t) { for (const o of G.towers) if (o !== t && o.alive && o.def.fire && o.state === 'active') { const r = o.def.haste ? Math.max(5.6, o.def.range[o.lvl]) : 5.6; if (dist2(o.x, o.z, t.x, t.z) < r * r) return o; } return null; }
// 冷卻推進倍率；擋路塔（步兵）與光環塔不吃射速修正
function envRate(t) {
  const E = G.env; if (!E || !E.on || t.def.ai.blocker || t.def.haste) return 1;
  if (E.kind === 'blizzard') return !t.def.fire && !envWarm(t) ? E.cfg.rate : 1;
  if (E.kind === 'vents') return t.pad.hot ? E.cfg.rate : 1;
  return 1;
}
function envRange(pad) { const E = G.env; return E && E.kind === 'sand' && E.on && !pad.oasis ? E.cfg.range : 1; }
function envForceStorm(sec) {
  const E = G.env; if (!E || !E.every || G.phase !== 'play') return;
  const u = E.t % E.every, nat = u >= E.every - E.dur ? E.every - u : 0;
  E.force = Math.max(E.force, nat) + sec;
  if (!E.on) { E.on = true; E.n++; emit('envStorm', { kind: E.kind, on: true, t: E.t, burned: [] }); }
}
function envStep(dt) {
  const E = G.env; if (!E || G.phase !== 'play') return;
  E.t += dt;
  if (E.every) {
    if (E.force > 0) E.force = Math.max(0, E.force - dt);
    const on = E.t % E.every >= E.every - E.dur || E.force > 0;
    if (on !== E.on) {
      E.on = on; if (on) E.n++; const burned = [];
      if (on && E.kind === 'vents') for (const t of G.towers) if (t.alive && t.pad.hot) for (const f of t.men) if (!f.dead) { f.hp -= E.cfg.burn; f.flash = 1; burned.push(f); if (f.hp <= 0) killFootman(f, 0, 0); }
      emit('envStorm', { kind: E.kind, on, t: E.t, burned });
    }
  }
  if (E.kind === 'rift') {
    if (G.k !== E.k) { E.k = G.k; E.riftAt = G.spawning && E.waves.includes(G.k) ? (G.queue.length ? G.queue[G.queue.length - 1].t : 6) * .5 : -1; }
    if (E.riftAt >= 0 && G.spawning && G.waveT >= E.riftAt) {
      E.riftAt = -1; E.rifts++;
      const B = G.B, pi = (E.rifts - 1) % B.paths.length, rt = B.paths[pi], c = E.cfg, n = c.n[0] + Math.floor(rnd() * (c.n[1] - c.n[0] + 1)), s0 = rt.L * (.56 + rnd() * .16), hpMul = (1 + .13 * (G.k - 1)) * (1 + .27 * G.level) * c.hp * campHp(G.level), kids = [];
      for (let i = 0; i < n && G.mons.length < 84; i++) kids.push(spawnMonster('skel', { pi, s: s0 + (i - (n - 1) / 2) * .55, lat: rr(-.75, .75), hpMul, pop: 1 }));
      emit('envRift', { s: s0, pi, kids, t: E.t });
    }
  }
}
// HUD 一行狀態；[文字, 是否進行中, 是否預警中（發作前 3 秒）]
function envStatus() {
  const E = G.env; if (!E) return null; const r = E.rule;
  if (E.every) {
    const u = E.t % E.every, nat = u >= E.every - E.dur ? E.every - u : 0, rem = E.every - E.dur - u;
    return E.on ? [r.now + Math.ceil(Math.max(nat, E.force)) + 's', true, false] : [r.soon + Math.ceil(rem) + 's', false, rem <= 3];
  }
  if (E.kind === 'rift') {
    if (E.riftAt >= 0) return ['Crypt rift stirs', true, false];
    const w = E.waves.find(w => w > G.k); return [w ? 'Crypt rift on wave ' + w : 'Crypt rift sleeps', false, false];
  }
  return ['Wetland · mud on the road', false, false];
}
