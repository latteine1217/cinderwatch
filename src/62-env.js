// 戰役環境規則：只在 campaign 的指定世界與關卡啟用；endless 與 title 時 G.env 為 null，所有查詢回傳 ×1／false，不消耗 rnd。
// 狀態只用路徑座標 s（G.env.road 逐路徑取樣標記）與塔位旗標（pad.hot、pad.oasis），不新增帶 x/z 的戰場欄位，鏡像戰場不必登記 B.mreg。
// 計時以每場戰鬥自己的 G.env.t 為準，只在 play 階段推進；切換時 emit('envStorm')，表現層據此播天氣與特效。
const ENV_RULES = {
  ashen: { kind: 'rift', from: 3, name: 'Crypt rift', tip: 'Crypt rift: skeletons climb out mid-road', waves: [3, 5, 6] },
  frost: { kind: 'blizzard', from: 1, name: 'Blizzard', soon: 'Blizzard in ', now: 'Blizzard ', every: 28, dur: 6, tip: 'Blizzard: fire towers keep their pace' },
  fen: { kind: 'wet', from: 1, name: 'Wetland', tip: 'Wetland: spires arc farther, mud slows foes' },
  ember: { kind: 'vents', from: 1, name: 'Vents', soon: 'Vents erupt in ', now: 'Vents erupting ', every: 20, dur: 5, tip: 'Vents: hot pads fire faster, burn guards' },
  dunes: { kind: 'sand', from: 1, name: 'Sandstorm', soon: 'Sandstorm in ', now: 'Sandstorm ', every: 26, dur: 6, tip: 'Sandstorm: the oasis keeps tower range' },
};
const MUD_IMMUNE = { toad: 1, slime: 1, slimelet: 1, spider: 1 };
function envRule() { if (G.mode !== 'campaign') return null; const r = ENV_RULES[BIOMES[G.world].key]; return r && G.stage >= r.from ? r : null; }
function envIs(kind) { return !!G.env && G.env.kind === kind; }
// 覆蓋率最高的 2–3 個塔位；純函式，表現層在 rise 時也用它放噴口
function envHotPads(B) { const n = B.pads.length >= 9 ? 3 : 2; return B.pads.map((p, i) => [padCoverage(p, 6.5), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map(e => B.pads[e[1]]); }
function envBegin() {
  const r = envRule(), B = G.B; G.env = null; if (!r) return;
  const E = G.env = { rule: r, kind: r.kind, every: r.every || 0, dur: r.dur || 0, t: 0, on: false, force: 0, n: 0, k: 0, riftAt: -1, rifts: 0, waves: r.waves ? r.waves.filter(w => w <= G.maxK) : null, road: null };
  // road：1 = 冰面（橋與冰凍溪流旁 +15%），2 = 泥淖（池塘旁 −15%）
  if (r.kind === 'blizzard') { E.road = new Uint8Array(B.n); for (let i = 0; i < B.n; i++) if (B.dStrAt(B.px[i], B.pz[i]) < 2.6) E.road[i] = 1; }
  // 泥淖：沼澤溪流兩側，加上離道路 7.5 內的每個池塘在最近路點前後 2.4 的路段（有些戰場沒有池塘，溪流保證至少一段）
  if (r.kind === 'wet') {
    E.road = new Uint8Array(B.n); for (let i = 0; i < B.n; i++) if (B.dStrAt(B.px[i], B.pz[i]) < 2.6) E.road[i] = 2;
    for (const q of B.ponds) { let bi = 0, bd = 1e9; for (let i = 0; i < B.n; i++) { const d = Math.hypot(B.px[i] - q.x, B.pz[i] - q.z) - q.r; if (d < bd) { bd = d; bi = i; } } if (bd < 7.5) for (let i = Math.max(0, bi - 8); i <= Math.min(B.n - 1, bi + 8); i++) E.road[i] = 2; }
  }
  if (r.kind === 'vents') for (const p of envHotPads(B)) p.hot = true;
  if (r.kind === 'sand') for (const p of B.pads) p.oasis = B.ponds.some(q => Math.hypot(p.x - q.x, p.z - q.z) - q.r < 5.5);
}
function envRoad(s) { const R = G.env.road; return R[clamp(Math.round(s / PATH_STEP), 0, R.length - 1)]; }
function envSpd(m) { const E = G.env; if (!E || !E.road) return 1; const f = envRoad(m.s); return f === 1 ? 1.15 : f === 2 && !MUD_IMMUNE[m.type] ? .85 : 1; }
function envManHurt(f) { const E = G.env; return E && E.kind === 'wet' && f.onRoad && envRoad(f.s) === 2 ? 1.2 : 1; }
function envWarm(t) { for (const o of G.towers) if (o !== t && o.alive && o.def.fire && o.state === 'active' && dist2(o.x, o.z, t.x, t.z) < 5.6 * 5.6) return o; return null; }
// 冷卻推進倍率；擋路塔（步兵）不吃射速修正
function envRate(t) {
  const E = G.env; if (!E || !E.on || t.def.ai.blocker) return 1;
  if (E.kind === 'blizzard') return !t.def.fire && !envWarm(t) ? .78 : 1;
  if (E.kind === 'vents') return t.pad.hot ? 1.3 : 1;
  return 1;
}
function envRange(pad) { const E = G.env; return E && E.kind === 'sand' && E.on && !pad.oasis ? .82 : 1; }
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
      if (on && E.kind === 'vents') for (const t of G.towers) if (t.alive && t.pad.hot) for (const f of t.men) if (!f.dead) { f.hp -= 8; f.flash = 1; burned.push(f); if (f.hp <= 0) killFootman(f, 0, 0); }
      emit('envStorm', { kind: E.kind, on, t: E.t, burned });
    }
  }
  if (E.kind === 'rift') {
    if (G.k !== E.k) { E.k = G.k; E.riftAt = G.spawning && E.waves.includes(G.k) ? (G.queue.length ? G.queue[G.queue.length - 1].t : 6) * .5 : -1; }
    if (E.riftAt >= 0 && G.spawning && G.waveT >= E.riftAt) {
      E.riftAt = -1; E.rifts++;
      const B = G.B, n = 3 + Math.floor(rnd() * 3), s0 = B.L * (.45 + rnd() * .2), hpMul = (1 + .13 * (G.k - 1)) * (1 + .27 * G.level) * .6, kids = [];
      for (let i = 0; i < n && G.mons.length < 84; i++) kids.push(spawnMonster('skel', { s: s0 + (i - (n - 1) / 2) * .55, lat: rr(-.75, .75), hpMul, pop: 1 }));
      emit('envRift', { s: s0, kids, t: E.t });
    }
  }
}
// HUD 一行狀態；[文字, 是否進行中]
function envStatus() {
  const E = G.env; if (!E) return null; const r = E.rule;
  if (E.every) { const u = E.t % E.every, nat = u >= E.every - E.dur ? E.every - u : 0; return E.on ? [r.now + Math.ceil(Math.max(nat, E.force)) + 's', true] : [r.soon + Math.ceil(E.every - E.dur - u) + 's', false]; }
  if (E.kind === 'rift') {
    if (E.riftAt >= 0) return ['Crypt rift stirs', true];
    const w = E.waves.find(w => w > G.k); return [w ? 'Crypt rift on wave ' + w : 'Crypt rift sleeps', false];
  }
  return ['Wetland · mud on the road', false];
}
