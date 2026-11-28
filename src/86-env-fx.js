// 戰役環境規則的表現層：天氣強度、霧與色調、篝火暖圈、泥淖、噴口與古墓裂口特效。只讀 G.env 與 envRule()，不改模擬狀態。
const ENVV = { B: null, rule: null, e: 0, vent: 0, bio: null, base: null, storm: null, vents: [], rifts: [], gust: [0, 0, 0] };
// 暴風期間的光照目標，以該 biome 原本的 lookOf 為基礎換算
const ENV_STORM = {
  blizzard: { speed: 7, extra: .34, look: b => ({ mAmb: [.3, .36, .46], mist: [b.mist[0], b.mist[1] * 1.9, b.mist[2] * 1.8, b.mist[3] * 1.7], clear: [.03, .042, .065], grade: [b.grade[0] * .78, b.grade[1] * 1.05], lift: [.03, .038, .056], wamb: b.wamb.map(v => v * 1.35) }) },
  sand: { speed: 9, extra: .5, look: b => ({ mAmb: [.36, .24, .13], mist: [b.mist[0], b.mist[1] * 2.3, b.mist[2] * 1.9, b.mist[3] * 1.8], clear: [.05, .032, .02], grade: [b.grade[0] * .85, b.grade[1] * 1.04], lift: [.034, .02, .009], wamb: b.wamb.map(v => v * 1.3) }) },
};
function envVisReset() { for (const v of ENVV.vents) removeFlame(v.f); ENVV.vents.length = 0; ENVV.rifts.length = 0; }
function envBuildVents(B) {
  for (const pad of envHotPads(B)) {
    const x = pad.x - Math.sin(pad.face) * 1.75 + Math.cos(pad.face) * .5, z = pad.z - Math.cos(pad.face) * 1.75 - Math.sin(pad.face) * .5, y = B.heightAt(x, z);
    let pc = null, bd = 1e9; for (const p of B.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, x, z); if (d < bd) { bd = d; pc = p; } }
    const T = new Soup(); PROP.vent(T, makeRng(B.seed * 31 + ENVV.vents.length)); const P = T.P;
    for (let i = 0; i < P.length; i += 3) { P[i] += x - pc.cx; P[i + 1] += y - pc.cy; P[i + 2] += z - pc.cz; }
    const mesh = new THREE.Mesh(T.build(), MAT.world); mesh.receiveShadow = true; pc.mesh.add(mesh);
    ENVV.vents.push({ pad, x, y, z, f: addFlame({ x, y: y + .2, z, size: .62, layers: 2, embers: 2.4, glow: 1.4, smoke: 5, on: 0 }) });
  }
}
function envLook(dt) {
  const B = G.B, V = ENVV;
  if (V.B !== B) { envVisReset(); V.B = B; V.rule = envRule(); if (V.rule && V.rule.kind === 'vents' && G.phase !== 'title') envBuildVents(B); }
  if (G.phase === 'crumble' && V.vents.length) envVisReset();
  const E = G.env, play = G.phase === 'play' && E && E.rule === V.rule, S = V.rule && ENV_STORM[V.rule.kind];
  V.e = damp(V.e, play && E.on && S ? 1 : 0, .9, dt); V.vent = damp(V.vent, play && E.on && E.kind === 'vents' ? 1 : 0, 4, dt);
  const u = WX.u, e = V.e;
  if (S && LOOK.to) {
    if (LOOK.bio !== V.bio) { V.bio = LOOK.bio; V.base = lookOf(LOOK.bio); V.storm = S.look(V.base); }
    const w = LOOK.bio.wx.velB, l = Math.hypot(w[0], w[2]) || 1;
    for (const k in V.storm) { const a = V.base[k], b = V.storm[k], o = LOOK.to[k]; for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * e; }
    V.gust[0] += w[0] / l * S.speed * e * dt; V.gust[2] += w[2] / l * S.speed * e * dt; V.gust[1] -= .6 * e * dt;
    u.uStorm.value.set(Math.min(S.extra, 1 - LOOK.bio.wx.n[0] - LOOK.bio.wx.n[1]) * sat(e * 3), e); u.uGust.value.fromArray(V.gust); u.uGustV.value.set(w[0] / l * S.speed * e, 0, w[2] / l * S.speed * e);
  } else if (u.uStorm.value.x || u.uGustV.value.x) { u.uStorm.value.set(0, 0); u.uGustV.value.set(0, 0, 0); }
  for (const v of V.vents) {
    v.f.on = V.vent;
    if (G.phase === 'play' && vrnd() < dt * (.7 + V.vent * 6)) fxSmoke(v.x + vrr(-.2, .2), v.y + .3, v.z + vrr(-.2, .2), vrr(-.15, .15), vrr(.6, 1.4) * (1 + V.vent), vrr(-.15, .15), vrr(1.8, 3.2), .35, 1.1 + V.vent, .14, .12, .12, .3 + .2 * V.vent, { drag: .4, rise: .2 });
    if (V.vent > .5 && vrnd() < dt * 18) fxPart(v.x + vrr(-.15, .15), v.y + .2, v.z + vrr(-.15, .15), vrr(-.6, .6), vrr(2.5, 4.5), vrr(-.6, .6), vrr(.5, 1), vrr(.05, .09), 2.8, 1.1, .2, { grav: 4, drag: .3 });
  }
  if (E && E.kind === 'wet' && E.road && G.phase === 'play' && vrnd() < dt * 2.5) {
    const i = Math.floor(vrnd() * E.road.length); if (E.road[i] === 2) { const l = vrr(-1, 1); fxSmoke(B.px[i] - B.tz[i] * l, B.py[i] + .1, B.pz[i] + B.tx[i] * l, 0, vrr(.2, .4), 0, vrr(1, 1.6), .18, .35, .2, .24, .14, .3, { drag: 1.5 }); }
  }
  for (let i = V.rifts.length - 1; i >= 0; i--) { const r = V.rifts[i]; r.t += dt; if (r.t > 7 || G.phase !== 'play') { swapRemove(V.rifts, i); continue; } if (vrnd() < dt * 6 * (1 - r.t / 7)) fxPart(r.x + vrr(-.6, .6), r.y + .1, r.z + vrr(-.6, .6), vrr(-.2, .2), vrr(.5, 1.3), vrr(-.2, .2), vrr(.6, 1.2), vrr(.04, .07), 1.1, .6, 2.2, { drag: .4, wob: 1 }); }
}
function envWind() { return ENVV.e * .55; }
const _ep = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };
// 地面 sprite 是水平面，塔位旁地形常比塔位高；改成沿圓周放小光點、各自貼地形高度。
// SpriteBatch 的地面模式從上方看是順時針（背面被剔除），所以地面 sprite 一律傳負的 h 翻成正面
function envRing(x, z, r, n, sz, cr, cg, cb, a) { const B = G.B; for (let i = 0; i < n; i++) { const u = i / n * TAU, px = x + Math.cos(u) * r, pz = z + Math.sin(u) * r; FX.add.push(px, B.heightAt(px, pz) + .1, pz, sz, -sz, 0, 0, cr, cg, cb, a * (.75 + .25 * Math.sin(G.t * 2.4 + i * 1.3)), 2, 0, 0, 1); } }
// 每幀地面光圈：暖圈（暴風雪中）、過熱位、泥淖斑塊、裂口餘光
function envDraw() {
  const E = G.env, V = ENVV, B = G.B, A = FX.add, e = V.e; if (!E || E.rule !== V.rule) return;
  if (E.kind === 'blizzard' && e > .01) {
    for (const t of G.towers) {
      if (!t.alive || t.state !== 'active' || t.def.fire || t.def.ai.blocker) continue; const o = envWarm(t); if (!o) continue;
      envRing(t.x, t.z, 1.7, 10, 1.8, 2.8, 1.2, .35, 2.2 * e); envRing(o.x, o.z, 4.8, 30, 1.3, 2.6, 1.1, .3, 1.5 * e);
    }
  }
  if (E.kind === 'vents') for (const v of V.vents) {
    const k = .22 + V.vent * .9, w = .5 + .5 * Math.sin(G.t * 3 + v.x);
    A.push(v.x, v.y + .08, v.z, 1.6 + V.vent, -1.6 - V.vent, 0, 0, 2.6, .9, .2, (.25 + .1 * w) * k, 2, 0, 0, 1);
    if (V.vent > .02 && v.pad.tower) envRing(v.pad.x, v.pad.z, 1.7, 10, 1.8, 2.4, .8, .18, .8 * V.vent);
  }
  if (E.kind === 'wet' && E.road) for (let i = 2, j = 0; i < E.road.length; i += 4, j++) {
    if (E.road[i] !== 2) continue; const l = (j & 1 ? .55 : -.55) + Math.sin(i * 1.7) * .2;
    FX.alpha.push(B.px[i] - B.tz[i] * l, B.py[i] + .05, B.pz[i] + B.tx[i] * l, 2.1, -1.7, i * .7, 0, 1.25, 1.05, .55, .55, 0, i * 3.1 % 50, .45, 1);
  }
  for (const r of V.rifts) A.push(r.x, r.y + .06, r.z, 3.2, -3.2, 0, 0, .9, .45, 1.8, .5 * (1 - r.t / 7), 2, 0, 0, 1);
}
Object.assign(EV_HANDLERS, {
  envStorm(e) {
    if (e.kind === 'vents' && e.on) for (const v of ENVV.vents) { lightFlash(v.x, v.y + 1, v.z, 0xff6a20, 900, .6, 14); fxEmbers(v.x, v.y + .3, v.z, 14, .3); sfx('ignite', v.x, v.z, .7, .2); }
    for (const f of e.burned) { fxEmbers(f.x, f.y + .6, f.z, 8, .25); fxTimed(5, f.x, f.y + .8, f.z, 1.2, 1.2, 2.6, 1, .2, .7, .25); }
  },
  envRift(e) {
    const B = G.B, p = pathAt(B, e.s, _ep), y = B.heightAt(p.x, p.z);
    FX.decals.add(B.heightAt, p.x, p.z, 1.7, .03, .02, .03, .9, 30);
    fxTimed(4, p.x, y + .08, p.z, 5, -5, .8, .4, 1.8, .9, .8, { ground: true }); fxDust(p.x, y + .1, p.z, 14, 1.6, { speed: 3.2, c: [.3, .27, .3] });
    lightFlash(p.x, y + 1, p.z, 0x9a70ff, 500, .7, 14); FX.shake = Math.min(1.2, FX.shake + .5);
    sfx('bossStep', p.x, p.z, .9, .3); sfx('boneRattle', p.x, p.z, 1, .5);
    for (const m of e.kids) fxDust(m.x, m.y + .1, m.z, 4, .6, { a: .45 });
    ENVV.rifts.push({ x: p.x, y, z: p.z, t: 0 });
  },
});
