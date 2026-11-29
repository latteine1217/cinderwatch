// 戰役環境規則的表現層：天氣強度、霧與色調、篝火暖圈、泥淖與漲潮、噴口、古墓裂口、預警與塔頂光暈。只讀 G.env 與 envRule()，不改模擬狀態。
const ENVV = { B: null, rule: null, e: 0, vent: 0, tide: 0, flood: 0, pre: 0, stir: 0, trem: 0, st: 99, warnId: -1, bio: null, base: null, storm: null, vents: [], rifts: [], gust: [0, 0, 0], fd: null, fdFor: null, wv: [0, 0, 0, 0] };
// 暴風期間的光照目標，以該 biome 原本的 lookOf 為基礎換算；wx 是天氣粒子 uniform 在 e = 1 時的目標（沒列的維持 biome 原值），front 是開始時掃過戰場的風前緣
const ENV_STORM = {
  blizzard: { speed: 9, extra: .34, wind: 1, in: 2.6, front: { c: [.86, .9, 1], a: .62, add: [1.1, 1.2, 1.4] }, drift: [.8, .86, .95, .5],
    wx: { velA: [3, -2.1, 1.5], alA: [1, 0, .32], sizeA: [.06, .11], velB: [6.5, -1.5, 3.2], alB: [.85, 0, .6], sizeB: [.04, .075] },
    look: b => ({ mAmb: [.3, .36, .46], mist: [b.mist[0], b.mist[1] * 1.9, b.mist[2] * 1.8, b.mist[3] * 1.7], clear: [.03, .042, .065], grade: [b.grade[0] * .78, b.grade[1] * 1.05], lift: [.03, .038, .056], wamb: b.wamb.map(v => v * 1.35) }) },
  sand: { speed: 11, extra: .56, wind: 1, in: 2.4, front: { c: [.74, .56, .36], a: 1, add: [.6, .4, .18], rows: 4, sz: 2.3 }, drift: [.8, .62, .4, .72], veil: [.8, .62, .4, .78],
    wx: { velA: [3.6, -.3, 1.6], alA: [.75, 0, .9], velB: [8, -.2, 3.6], alB: [.6, 0, 1.3] },
    look: b => ({ mAmb: [.36, .24, .13], mist: [b.mist[0], b.mist[1] * 2.3, b.mist[2] * 1.9, b.mist[3] * 1.8], clear: [.05, .032, .02], grade: [b.grade[0] * .85, b.grade[1] * 1.04], lift: [.034, .02, .009], wamb: b.wamb.map(v => v * 1.3), amb: [.4, .29, .18] }) },
  wet: { speed: 1.2, extra: .5, wind: .5, in: 2,
    wx: { velB: [.8, -9, .4], swayB: [.05, .5], sizeB: [.022, .038], colB: [.7, .86, .95, 1], alB: [1, 0, 1.5], yB: [-1, 8] },
    look: b => ({ mAmb: [.045, .13, .12], mist: [b.mist[0], b.mist[1] * 1.5, b.mist[2] * 1.25, b.mist[3] * 1.5], clear: [.004, .012, .012], grade: [b.grade[0] * .9, b.grade[1] * .92], lift: [.006, .022, .026], wamb: b.wamb.map(v => v * 1.4) }) },
  vents: { speed: 0, extra: .3, wind: .2, in: 3,
    wx: { velB: [.5, 2.8, .25], sizeB: [.035, .065], alB: [1, 2.6, .5] },
    look: b => ({ mAmb: [.17, .065, .03], mist: [b.mist[0], b.mist[1] * 1.35, b.mist[2], b.mist[3] * 1.3], clear: [.018, .005, .003], grade: [b.grade[0] * 1.04, b.grade[1] * 1.1], lift: [.034, .013, .006] }) },
  rift: { speed: 0, extra: 0, wind: .2, in: 2.4,
    look: b => ({ mAmb: [.1, .055, .19], mist: [b.mist[0], b.mist[1] * 1.45, b.mist[2] * 1.2, b.mist[3] * 1.4], clear: [.008, .004, .016], grade: [b.grade[0] * .82, b.grade[1] * .96], lift: [.02, .01, .04], amb: [.13, .07, .22] }) },
};
const ENV_UK = k => 'u' + k[0].toUpperCase() + k.slice(1);
const envHash = i => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
function envVisReset() { for (const v of ENVV.vents) removeFlame(v.f); ENVV.vents.length = 0; ENVV.rifts.length = 0; ENVV.warnId = -1; ENVV.tide = 0; ENVV.flood = 0; ENVV.stir = 0; ENVV.st = 99; if (typeof UI !== 'undefined' && UI.clearWarn) UI.clearWarn(); }
function envBuildVents(B) {
  for (const pad of envHotPads(B)) {
    const x = pad.x - Math.sin(pad.face) * 1.75 + Math.cos(pad.face) * .5, z = pad.z - Math.cos(pad.face) * 1.75 - Math.sin(pad.face) * .5, y = B.heightAt(x, z);
    let pc = null, bd = 1e9; for (const p of B.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, x, z); if (d < bd) { bd = d; pc = p; } }
    const T = new Soup(); PROP.vent(T, makeRng(B.seed * 31 + ENVV.vents.length)); const P = T.P;
    for (let i = 0; i < P.length; i += 3) { P[i] += x - pc.cx; P[i + 1] += y - pc.cy; P[i + 2] += z - pc.cz; }
    const mesh = new THREE.Mesh(T.build(), MAT.world); mesh.receiveShadow = true; pc.mesh.add(mesh);
    // 噴口到塔位的地裂：預先在地面抽 5 段折線，噴發時沿線發光
    const cr = [], n = 5; for (let i = 0; i <= n; i++) { const u = i / n, j = i && i < n ? vrr(-.35, .35) : 0, cx = lerp(x, pad.x, u * .8) + j * Math.cos(pad.face), cz = lerp(z, pad.z, u * .8) - j * Math.sin(pad.face); cr.push([cx, B.heightAt(cx, cz) + .07, cz]); }
    ENVV.vents.push({ pad, x, y, z, cr, f: addFlame({ x, y: y + .2, z, size: .62, layers: 2, embers: 2.4, glow: 1.4, smoke: 5, on: 0 }) });
  }
}
// 漲潮擴展泥淖（旗標 3）到最近常態泥淖（旗標 2）的取樣距離，用來讓水從泥地往外漫開；沒有常態泥淖的段落從段落中央往兩端漫
function envFloodDist(roads) {
  return roads.map(rd => {
    const n = rd.length, d = new Float32Array(n).fill(1e4);
    for (let i = 0, last = -1e4; i < n; i++) { if (rd[i] === 2) last = i; d[i] = i - last; }
    for (let i = n - 1, last = 1e4; i >= 0; i--) { if (rd[i] === 2) last = i; d[i] = Math.min(d[i], last - i); }
    for (let i = 0; i < n;) { if (rd[i] !== 3 || d[i] < 1e3) { i++; continue; } let j = i; while (j < n && rd[j] === 3) j++; const m = (i + j - 1) / 2; for (let k = i; k < j; k++) d[k] = Math.abs(k - m); i = j; }
    return d;
  });
}
function envLook(dt) {
  const B = G.B, V = ENVV;
  if (V.B !== B) { envVisReset(); V.B = B; V.rule = envRule(); if (V.rule && V.rule.kind === 'vents' && G.phase !== 'title') envBuildVents(B); }
  if (G.phase === 'crumble' && (V.vents.length || V.warnId >= 0)) envVisReset();
  const E = G.env, play = G.phase === 'play' && E && E.rule === V.rule, S = V.rule && ENV_STORM[V.rule.kind];
  if (play && E.t < 1 && V.warnId >= 0) V.warnId = -1;
  V.st += dt;
  let rk = 0; for (const r of V.rifts) rk = Math.max(rk, sat(Math.min(r.t * 3, (10 - r.t) / 3)));
  V.stir = damp(V.stir, play && E.kind === 'rift' && E.riftAt >= 0 ? 1 : 0, 1.5, dt);
  const tgt = play && S ? (E.kind === 'rift' ? Math.max(rk, .45 * V.stir) : E.on ? 1 : 0) : 0;
  V.e = damp(V.e, tgt, tgt > V.e ? S.in : 1.1, dt);
  V.vent = damp(V.vent, play && E.on && E.kind === 'vents' ? 1 : 0, 4, dt);
  V.tide = damp(V.tide, play && E.on && E.kind === 'wet' ? 1 : 0, 2.2, dt);
  V.flood = damp(V.flood, play && E.on && E.kind === 'wet' ? 1 : 0, E && E.on ? 1.1 : .8, dt);
  if (play && E.every && !E.on) {
    const cyc = Math.floor(E.t / E.every), rem = E.every - E.dur - (E.t % E.every);
    if (rem <= 3 && rem > 0 && V.warnId !== cyc) {
      V.warnId = cyc;
      UI.envWarn(E.rule.warn, E.kind);
      const wp = E.kind === 'blizzard' ? .9 : E.kind === 'sand' ? .7 : E.kind === 'vents' ? .45 : .2;
      sfx('envWarn', CAM.x, CAM.z, .85, wp);
    }
    V.pre = damp(V.pre, rem <= 3 ? 1 : 0, 2, dt);
  } else V.pre = damp(V.pre, 0, 4, dt);
  const u = WX.u, e = V.e;
  if (S && LOOK.to) {
    if (LOOK.bio !== V.bio) { V.bio = LOOK.bio; V.base = lookOf(LOOK.bio); V.storm = S.look(V.base); }
    const w = LOOK.bio.wx.velB, l = Math.hypot(w[0], w[2]) || 1;
    for (const k in V.storm) { const a = V.base[k], b = V.storm[k], o = LOOK.to[k]; for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * e; }
    // 天氣粒子 uniform 往暴風目標形變：雪變斜、沙被吹平、泥沼下雨、噴口火星上衝；e = 0 時寫回 biome 原值
    if (S.wx) for (const k in S.wx) { const a = LOOK.bio.wx[k], b = S.wx[k], o = V.wv; for (let i = 0; i < b.length; i++) o[i] = a[i] + (b[i] - a[i]) * e; u[ENV_UK(k)].value.fromArray(o); }
    V.gust[0] += w[0] / l * S.speed * e * dt; V.gust[2] += w[2] / l * S.speed * e * dt; V.gust[1] -= .6 * e * dt;
    u.uStorm.value.set(Math.min(S.extra, 1 - LOOK.bio.wx.n[0] - LOOK.bio.wx.n[1]) * sat(e * 3), e); u.uGust.value.fromArray(V.gust); u.uGustV.value.set(w[0] / l * S.speed * e, 0, w[2] / l * S.speed * e);
  } else if (u.uStorm.value.x || u.uGustV.value.x) { u.uStorm.value.set(0, 0); u.uGustV.value.set(0, 0, 0); }
  for (const v of V.vents) v.f.on = V.vent;
  if (G.phase !== 'play') { V.rifts.length = 0; return; }
  for (const v of V.vents) {
    if (vrnd() < dt * (.7 + V.vent * 6 + V.pre * 5)) fxSmoke(v.x + vrr(-.2, .2), v.y + .3, v.z + vrr(-.2, .2), vrr(-.15, .15), vrr(.6, 1.4) * (1 + V.vent + V.pre), vrr(-.15, .15), vrr(1.8, 3.2), .35, 1.1 + V.vent, .14, .12, .12, .3 + .2 * V.vent, { drag: .4, rise: .2 });
    if (V.vent > .5 && vrnd() < dt * 18) fxPart(v.x + vrr(-.15, .15), v.y + .2, v.z + vrr(-.15, .15), vrr(-.6, .6), vrr(2.5, 4.5), vrr(-.6, .6), vrr(.5, 1), vrr(.05, .09), 2.8, 1.1, .2, { grav: 4, drag: .3 });
    if (V.vent > .3 && vrnd() < dt * 7 * V.vent) fxPart(v.x + vrr(-.25, .25), v.y + vrr(1, 3.5), v.z + vrr(-.25, .25), vrr(-.8, .8), vrr(3.5, 6), vrr(-.8, .8), vrr(.8, 1.4), vrr(.07, .11), 3, 1.2, .2, { grav: 6, drag: .2, streak: 1 });
    if (V.pre > .1 && vrnd() < dt * 3 * V.pre) fxPart(v.x + vrr(-.3, .3), v.y + .15, v.z + vrr(-.3, .3), vrr(-.4, .4), vrr(1.2, 2.4), vrr(-.4, .4), vrr(.4, .8), vrr(.05, .08), 2.6, .9, .2, { grav: 5, drag: .3 });
    const t = v.pad.tower;
    if (V.vent > .2 && t && t.alive && t.state === 'active' && vrnd() < dt * 9 * V.vent) fxPart(t.x + vrr(-.7, .7), t.y + vrr(.3, 2.2), t.z + vrr(-.7, .7), vrr(-.2, .2), vrr(.8, 1.8), vrr(-.2, .2), vrr(.6, 1.2), vrr(.05, .08), 2.6, 1.1, .25, { drag: .3, wob: 1, rise: .4 });
  }
  if (V.pre > .2 && E && E.kind === 'vents' && !E.on) FX.shake = Math.max(FX.shake, .18 * V.pre * (.6 + .4 * Math.sin(G.t * 23)));
  if (E && E.kind === 'wet' && E.roads) {
    if (vrnd() < dt * (2.8 + 14 * V.tide)) {
      const pi = B.paths.length > 1 ? Math.floor(vrnd() * B.paths.length) : 0, rt = B.paths[pi], rd = E.roads[pi];
      const i = rt.drawFrom + Math.floor(vrnd() * (rt.drawTo - rt.drawFrom + 1)), f = rd[i];
      if (f === 2 || (V.tide > .25 && f === 3)) {
        const l = vrr(-1, 1), x = rt.px[i] - rt.tz[i] * l, z = rt.pz[i] + rt.tx[i] * l;
        fxSmoke(x, rt.py[i] + .1, z, 0, vrr(.2, .45), 0, vrr(1, 1.6), .2, .42, .14, .22, .16, .34 + .18 * V.tide, { drag: 1.5 });
        if (V.tide > .35 && vrnd() < .6) fxPart(x, rt.py[i] + .1, z, vrr(-.2, .2), vrr(.5, 1.1), vrr(-.2, .2), vrr(.35, .65), .055, .45, .95, .75, { grav: 3.5, drag: .5 });
        if (V.tide > .35 && vrnd() < .5) fxTimed(4, x, rt.py[i] + .09, z, 1.6, 1.6, .5, 1, .85, .7, .9, { ground: true });
      }
    }
    if (V.tide > .2 && B.ponds.length && vrnd() < dt * 5 * V.tide) {
      const q = B.ponds[Math.floor(vrnd() * B.ponds.length)], a = vrnd() * TAU, d = Math.sqrt(vrnd()) * q.r * (1 + .35 * V.tide), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      fxPart(x, B.heightAt(x, z) + .12, z, vrr(-.15, .15), vrr(.6, 1.3), vrr(-.15, .15), vrr(.4, .75), .06, .5, 1.05, .85, { grav: 3.2, drag: .4 });
    }
  }
  if (E && E.kind === 'rift' && V.stir > .05 && E.riftAt >= 0) {
    // 裂口前兆：下一道裂口的路線已知（E.rifts 輪替），落點在 0.56–0.72 L；沿這段路週期性震動、冒塵與紫色霧氣
    const rt = B.paths[E.rifts % B.paths.length], s = rt.L * vrr(.56, .72), p = pathAt(B, s, _ep, E.rifts % B.paths.length), y = B.heightAt(p.x, p.z);
    if (vrnd() < dt * 5 * V.stir) fxPart(p.x + vrr(-.8, .8), y + .1, p.z + vrr(-.8, .8), vrr(-.15, .15), vrr(.4, 1), vrr(-.15, .15), vrr(.8, 1.5), vrr(.05, .08), 1, .5, 2.2, { drag: .4, wob: 1 });
    V.trem += dt; if (V.trem > 1.7) { V.trem = 0; FX.shake = Math.min(1.2, FX.shake + .3 * V.stir); fxDust(p.x, y + .1, p.z, 6, 1.1, { speed: 1.8, c: [.3, .26, .32], a: .45 }); sfx('bossStep', p.x, p.z, .35, .1); }
  }
  for (let i = V.rifts.length - 1; i >= 0; i--) {
    const r = V.rifts[i]; r.t += dt; if (r.t > 10) { swapRemove(V.rifts, i); continue; }
    const k = sat((10 - r.t) / 4);
    if (vrnd() < dt * 9 * k) fxPart(r.x + vrr(-.8, .8), r.y + .1, r.z + vrr(-.8, .8), vrr(-.2, .2), vrr(.6, 1.6), vrr(-.2, .2), vrr(.8, 1.5), vrr(.05, .08), 1.1, .6, 2.2, { drag: .4, wob: 1, rise: .3 });
    if (vrnd() < dt * 2.5 * k) fxSmoke(r.x + vrr(-.6, .6), r.y + .2, r.z + vrr(-.6, .6), 0, vrr(.4, .9), 0, vrr(1.6, 2.6), .5, 1.4, .2, .12, .3, .32 * k, { drag: .6, rise: .15 });
    if (vrnd() < dt * 7 * k) fxSmoke(r.x + vrr(-.4, .4), r.y + .5, r.z + vrr(-.4, .4), vrr(-.1, .1), vrr(2.2, 3.4), vrr(-.1, .1), vrr(3, 4.2), .7, 1.8, .42, .22, .7, .5 * k, { drag: .15, rise: .5 });
  }
}
// 裂口落點（或前兆路段中心）供 UI 在落點被卡片擋住或出畫面時畫邊緣提示；[x, y, z, 強度]
const _ef = [0, 0, 0, 0];
function envFocus() {
  const V = ENVV, E = G.env, B = G.B; if (!E || E.kind !== 'rift') return null;
  if (V.rifts.length) { const r = V.rifts[V.rifts.length - 1]; _ef[0] = r.x; _ef[1] = r.y; _ef[2] = r.z; _ef[3] = sat(Math.min(r.t * 4, (10 - r.t) / 3)); return _ef; }
  if (V.stir > .05 && E.riftAt >= 0) { const pi = E.rifts % B.paths.length, p = pathAt(B, B.paths[pi].L * .64, _ep, pi); _ef[0] = p.x; _ef[1] = B.heightAt(p.x, p.z); _ef[2] = p.z; _ef[3] = .6 * V.stir; return _ef; }
  return null;
}
function envWind() { const S = ENVV.rule && ENV_STORM[ENVV.rule.kind]; return ENVV.e * .55 * (S ? S.wind : 1); }
const _ep = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };
// 地面 sprite 是水平面，塔位旁地形常比塔位高；改成沿圓周放小光點、各自貼地形高度。
function envRing(x, z, r, n, sz, cr, cg, cb, a) { const B = G.B; for (let i = 0; i < n; i++) { const u = i / n * TAU, px = x + Math.cos(u) * r, pz = z + Math.sin(u) * r; FX.add.push(px, B.heightAt(px, pz) + .1, pz, sz, -sz, 0, 0, cr, cg, cb, a * (.75 + .25 * Math.sin(G.t * 2.4 + i * 1.3)), 2, 0, 0, 1); } }
// 亮雪地上的暖圈：先以非加法 FX.alpha 深暖外緣壓暗雪面，再疊高飽和暖橘光核心，暴風雪高亮度下仍清楚可見
function envWarmRing(x, z, r, n, sz, a) {
  const B = G.B;
  for (let i = 0; i < n; i++) {
    const u = i / n * TAU, px = x + Math.cos(u) * r, pz = z + Math.sin(u) * r, py = B.heightAt(px, pz) + .09;
    const pulse = .82 + .18 * Math.sin(G.t * 2.8 + i * 1.3);
    FX.alpha.push(px, py, pz, sz * 1.48, -sz * 1.48, i * .9, 0, .28, .08, .012, Math.min(.96, .92 * a), 0, (i * 5.7) % 50, .42, 1);
    FX.add.push(px, py + .03, pz, sz * 1.05, -sz * 1.05, 0, 0, 3.4, 1.15, .16, 2.1 * a * pulse, 2, 0, 0, 1);
  }
}
// 風前緣與地面風痕：沿 biome 的風向（velB）在戰場上移動；位置只由 index 雜湊與時間決定，不存狀態也不消耗亂數
function envWindFx(S, e, st) {
  const B = G.B, A = FX.add, AL = FX.alpha, w = LOOK.bio.wx.velB, l = Math.hypot(w[0], w[2]) || 1, dx = w[0] / l, dz = w[2] / l, lim = BH + .5;
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), rot = Math.atan2(-se * (dx * Math.sin(CAM.yaw) + dz * Math.cos(CAM.yaw)), dx * rx + dz * rz), grot = Math.atan2(dz, dx);
  if (S.front && st < 1.9) {
    const f = S.front, uu = st / 1.9, a = Math.sin(uu * PI) * (.6 + .4 * e), span = BH * 1.45;
    for (let row = 0, nr = f.rows || 3, fs = f.sz || 1; row < nr; row++) {
      const d = (uu * 2 - 1) * span - row * 2.2;
      for (let i = 0; i < 30; i++) {
        const h = envHash(i * 3 + row * 101), p = (i / 29 * 2 - 1) * span + (h - .5) * 2, x = dx * d - dz * p, z = dz * d + dx * p;
        if (Math.abs(x) > lim || Math.abs(z) > lim) continue;
        const y = B.heightAt(x, z) + .3 + envHash(i * 7 + row) * 2.2 * fs, k = a * (row ? .6 / row : 1);
        AL.push(x, y, z, (3.2 + h * 1.8) * fs, (2.4 + h) * fs, h * 6, 0, f.c[0], f.c[1], f.c[2], f.a * k, 0, h * 50, .3, 0);
        if (i & 1) A.push(x, y + .4, z, 3.4 + h * 2, .35, rot, 0, f.add[0], f.add[1], f.add[2], .55 * k, 6, 0, 0, 0);
      }
    }
  }
  if (S.drift && e > .02) {
    const c = S.drift, span = BH * 2 + 6, spd = S.speed * .55;
    for (let i = 0; i < 34; i++) {
      const h = envHash(i * 5 + 17), g = envHash(i * 11 + 3), o = G.t * spd * (.7 + .6 * h);
      let x = (h * span + dx * o) % span, z = (g * span + dz * o) % span; x = (x < 0 ? x + span : x) - span / 2; z = (z < 0 ? z + span : z) - span / 2;
      const fade = sat((lim - Math.max(Math.abs(x), Math.abs(z))) / 3); if (fade <= 0) continue;
      AL.push(x, B.heightAt(x, z) + .12, z, 4 + 2.4 * h, -1.3, grot, 0, c[0], c[1], c[2], c[3] * e * fade, 0, i * 3.3, .35, 1);
      if (i % 3 === 0) A.push(x, B.heightAt(x, z) + .45 + g, z, 2.4 + h * 2, .22, rot, 0, c[0] * .7, c[1] * .7, c[2] * .7, .5 * e * fade, 6, 0, 0, 0);
    }
  }
  // 沙幕：成片半透明的大塊沙塵沿風向橫掃整個戰場，高度到 3.2，會部分遮住塔與路
  if (S.veil && e > .02) {
    const c = S.veil, span = BH * 2 + 12, spd = S.speed * .42;
    for (let i = 0; i < 56; i++) {
      const h = envHash(i * 13 + 5), g = envHash(i * 17 + 9), o = G.t * spd * (.8 + .5 * h);
      let x = (h * span + dx * o) % span, z = (g * span + dz * o) % span; x = (x < 0 ? x + span : x) - span / 2; z = (z < 0 ? z + span : z) - span / 2;
      const fade = sat((lim + 2 - Math.max(Math.abs(x), Math.abs(z))) / 4); if (fade <= 0) continue;
      AL.push(x, B.heightAt(clamp(x, -BH, BH), clamp(z, -BH, BH)) + .6 + g * 2.6, z, 8 + 5 * h, 3.4 + 2 * g, h * 6 + G.t * .25, 0, c[0], c[1], c[2], c[3] * e * fade * (.75 + .25 * Math.sin(G.t * 1.3 + i)), 0, i * 4.1, .25, 0);
    }
  }
}
// 每幀地面光圈與塔頂環境光暈：暖圈（暴風雪中）、過熱位、泥淖與漲潮池塘、裂口餘光
function envDraw() {
  const E = G.env, V = ENVV, B = G.B, A = FX.add, AL = FX.alpha, SG = FX.segs, e = V.e; if (!E || E.rule !== V.rule) return;
  const S = ENV_STORM[E.kind];
  if (S && (S.front || S.drift)) envWindFx(S, e, V.st);
  if (E.kind === 'blizzard' && e > .01) {
    const litFires = new Set();
    // 暴風期間整條路結霜：沿路每 3 個取樣貼一片冷色地面光，冰面段（旗標 1）更亮
    for (let pi = 0; pi < B.paths.length; pi++) {
      const rt = B.paths[pi], rd = E.roads[pi];
      for (let i = rt.drawFrom + 1; i <= rt.drawTo; i += 3) { const k = rd[i] === 1 ? 1.6 : 1, l = Math.sin(i * 2.3) * .5; A.push(rt.px[i] - rt.tz[i] * l, rt.py[i] + .06, rt.pz[i] + rt.tx[i] * l, 2.1, -1.7, i, 0, .32, .5, .8, .3 * e * k * (.75 + .25 * Math.sin(G.t * 1.7 + i)), 2, 0, 0, 1); }
    }
    for (const t of G.towers) {
      if (!t.alive || t.state !== 'active' || t.def.ai.blocker) continue;
      const top = t.mounts ? t.mounts.top : 2.5, ty = t.y + top + .45;
      if (!t.def.fire) {
        const o = envWarm(t);
        if (o) {
          litFires.add(o);
          envWarmRing(t.x, t.z, 1.7, 12, 1.35, e);
          A.push(t.x, ty, t.z, 1.35, 1.35, 0, 0, 2.2, 1.0, .25, .65 * e, 2, 0, 0, 0);
        } else {
          A.push(t.x, ty, t.z, 1.35, 1.35, 0, 0, .45, .95, 2.0, .65 * e, 2, 0, 0, 0);
          // 被凍住的塔：塔身貼白色霜塊、腳下一圈冷光、幾點冰晶閃爍
          A.push(t.x, t.y + .08, t.z, 3.6, -3.6, 0, 0, .25, .5, 1, .5 * e, 2, 0, 0, 1); A.push(t.x, t.y + top * .5, t.z, 2.4, top * 1.4, 0, 0, .22, .45, 1, .4 * e, 2, 0, 0, 0);
          for (let i = 0; i < 6; i++) { const a = i * 2.39 + t.idx, r = .72 + .12 * (i & 1), y = t.y + top * (.12 + i * .13); AL.push(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r, .62, .5, a, 0, .9, .95, 1.05, .9 * e, 0, i * 7 + t.idx, .3, 0); }
          for (let i = 0; i < 3; i++) { const a = G.t * .7 + i * 2.1 + t.idx, tw = Math.max(0, Math.sin(G.t * 5 + i * 2.7 + t.idx)); A.push(t.x + Math.cos(a) * .8, t.y + top * (.3 + .25 * i), t.z + Math.sin(a) * .8, .35, .35, 0, 0, 1.6, 1.9, 2.4, tw * tw * e, 0, 0, 0, 0); }
        }
      }
    }
    for (const o of G.towers) if (o.alive && o.state === 'active' && o.def.fire) envWarmRing(o.x, o.z, 5.6, 36, 1.25, (litFires.has(o) ? 1 : .68) * e);
  }
  if (E.kind === 'vents') {
    for (const v of V.vents) {
      const k = .22 + V.vent * .9 + V.pre * .5, w = .5 + .5 * Math.sin(G.t * 3 + v.x);
      A.push(v.x, v.y + .08, v.z, 1.6 + V.vent + V.pre, -1.6 - V.vent - V.pre, 0, 0, 2.6, .9, .2, (.25 + .1 * w) * k, 2, 0, 0, 1);
      if (V.vent > .02) {
        // 火柱：兩層火焰 sprite 疊高，開始 1.2 s 內先衝到最高，之後隨脈動起伏
        const burst = sat(1 - V.st / 1.2), pl = .75 + .25 * Math.sin(G.t * 5.3 + v.x * 3), h = (2.4 + 1.4 * pl + 3 * burst) * V.vent;
        A.push(v.x, v.y + .1, v.z, (.9 + .5 * burst) * V.vent, h, 0, 1, 3.3, 3.3, 3.3, V.vent, 1, v.x * 3, 0, 0);
        A.push(v.x + .12, v.y + .1, v.z - .1, .6 * V.vent, h * .7, 0, 1, 3.6, 3.3, 3, V.vent, 1, v.z * 5 + 3.7, 0, 0);
        A.push(v.x, v.y + h * .45, v.z, 4.5 * V.vent, h * 1.1, 0, 0, 1.1, .4, .1, .35 * V.vent, 2, 0, 0, 0);
        A.push(v.x, v.y + .08, v.z, 5.5, -5.5, 0, 0, 1.6, .5, .1, .4 * V.vent * (.8 + .2 * pl), 2, 0, 0, 1);
        // 噴口到塔位的地裂發光
        const c = .8 * V.vent * (.7 + .3 * pl);
        for (let i = 0; i < v.cr.length - 1; i++) { const p = v.cr[i], q = v.cr[i + 1]; SG.push(p[0], p[1], p[2], .11, q[0], q[1], q[2], .08, 3, 1, .2, c); SG.push(p[0], p[1], p[2], .35, q[0], q[1], q[2], .3, 1, .3, .05, c * .5); }
      }
      if (V.vent > .02 && v.pad.tower) {
        envRing(v.pad.x, v.pad.z, 1.7, 10, 1.8, 2.4, .8, .18, .9 * V.vent);
        const t = v.pad.tower;
        if (t.alive && t.state === 'active' && !t.def.ai.blocker) { const top = t.mounts ? t.mounts.top : 2.5; A.push(t.x, t.y + top + .45, t.z, 1.5, 1.5, 0, 0, 2.6, .9, .2, .75 * V.vent, 2, 0, 0, 0); A.push(t.x, t.y + top * .5, t.z, 3, top * 1.3, 0, 0, 1.2, .35, .06, .3 * V.vent, 2, 0, 0, 0); }
      }
    }
  }
  if (E.kind === 'sand' && e > .01) {
    for (const t of G.towers) {
      if (!t.alive || t.state !== 'active' || t.def.ai.blocker) continue;
      const top = t.mounts ? t.mounts.top : 2.5;
      if (!t.pad.oasis) {
        A.push(t.x, t.y + top + .45, t.z, 1.35, 1.35, 0, 0, 1.9, 1.35, .5, .6 * e, 2, 0, 0, 0);
        // 綠洲外的塔被沙旋包住，腳下一圈揚沙
        A.push(t.x, t.y + .08, t.z, 4.6, -4.6, 0, 0, .55, .38, .16, .55 * e, 2, 0, 0, 1);
        for (let i = 0; i < 7; i++) { const a = G.t * 2.4 + i * TAU / 7 + t.idx, r = 1.4 + .3 * Math.sin(G.t * 3 + i), x = t.x + Math.cos(a) * r, y = t.y + top * (.1 + .16 * i), z = t.z + Math.sin(a) * r; AL.push(x, y, z, 1.9, 1.4, a, 0, .88, .68, .44, .9 * e, 0, i * 9 + t.idx, .3, 0); A.push(x, y, z, 1.1, 1.1, 0, 0, .6, .42, .2, .45 * e, 0, 0, 0, 0); }
      } else {
        envRing(t.x, t.z, 1.8, 12, 1.5, .3, 1, .8, 1.2 * e);
        A.push(t.x, t.y + top + .45, t.z, 1.35, 1.35, 0, 0, .4, 1.6, 1.2, .6 * e, 2, 0, 0, 0);
      }
    }
  }
  if (E.kind === 'wet' && E.roads) {
    const td = V.tide, fl = V.flood;
    if (V.fdFor !== E.roads) { V.fdFor = E.roads; V.fd = envFloodDist(E.roads); }
    for (let pi = 0; pi < B.paths.length; pi++) {
      const rt = B.paths[pi], rd = E.roads[pi], fd = V.fd[pi], reach = fl * 26;
      for (let i = rt.drawFrom + 1, j = 0; i <= rt.drawTo; i += 2, j++) {
        const f = rd[i]; if (!f || (f === 3 && fl <= .02)) continue;
        // 擴展泥淖依到常態泥淖的距離逐段漫開（漲潮時往外推、退潮時往回收）
        const k = f === 2 ? 1 : sat((reach - fd[i]) / 4), l = (j & 1 ? .42 : -.42) + Math.sin(i * 1.7) * .16; if (k <= .01) continue;
        const x = rt.px[i] - rt.tz[i] * l, z = rt.pz[i] + rt.tx[i] * l, y = rt.py[i] + .05;
        const szW = (2.6 + .45 * td) * (.68 + .32 * k), szH = (2.15 + .4 * td) * (.68 + .32 * k);
        const mr = lerp(.11, .05, td), mg = lerp(.10, .13, td), mb = lerp(.055, .14, td);
        AL.push(x, y, z, szW, -szH, i * .7, 0, mr, mg, mb, (.93 + .05 * td) * k, 0, (i * 3.1) % 50, .42, 1);
        if ((j & 1) === 0 || td > .05) {
          const sh = (.16 + .5 * td) * k * (.65 + .35 * Math.sin(G.t * 3.1 + i));
          A.push(x, y + .03, z, 1.6 + .5 * td, -(1.3 + .4 * td), i * .5, 0, .26, .58, .44, sh, 2, 0, 0, 1);
        }
        // 淹水路面上的漣漪：每 4 個取樣一圈，相位錯開持續擴散
        if (td > .05 && (j & 1)) A.push(x, y + .04, z, 2.2, -2.2, 0, 0, .45, .95, .85, .7 * td * k, 4, 0, (G.t * .8 + i * .37) % 1, 1);
      }
    }
    if (td > .01) {
      for (const q of B.ponds) {
        const y = B.heightAt(q.x, q.z) + .06, rw = q.r * (2.2 + .9 * td);
        AL.push(q.x, y, q.z, rw, -rw, q.x * .7, 0, .035, .065, .045, .86 * td, 0, (q.x * 7) % 50, .4, 1);
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * TAU + q.x, dist = q.r * (.72 + .44 * td), px = q.x + Math.cos(a) * dist, pz = q.z + Math.sin(a) * dist;
          AL.push(px, B.heightAt(px, pz) + .05, pz, q.r * 1.15 * td, -q.r * 1.05 * td, a, 0, .04, .07, .05, .84 * td, 0, k * 9.3, .42, 1);
        }
        const ph = (G.t * .55 + q.x * .3) % 1;
        A.push(q.x, y + .04, q.z, q.r * (1.9 + 1.2 * td), -q.r * (1.9 + 1.2 * td), 0, 0, .38, .85, .66, .58 * td, 4, 0, ph, 1);
        A.push(q.x, y + .04, q.z, q.r * (2.6 + 1.6 * td), -q.r * (2.6 + 1.6 * td), 0, 0, .3, .7, .6, .45 * td, 4, 0, (ph + .5) % 1, 1);
        envRing(q.x, q.z, q.r * (.95 + .45 * td), 10, .95, .36, .78, .62, .52 * td);
      }
    }
  }
  if (E.kind === 'rift' && V.stir > .02 && E.riftAt >= 0) {
    const pi = E.rifts % B.paths.length, rt = B.paths[pi], i0 = Math.round(rt.L * .56 / PATH_STEP), i1 = Math.min(rt.n - 1, Math.round(rt.L * .72 / PATH_STEP));
    for (let i = i0; i <= i1; i += 3) { const l = Math.sin(i * 1.9) * .6, pu = .5 + .5 * Math.sin(G.t * 3.4 - i * .4); A.push(rt.px[i] - rt.tz[i] * l, rt.py[i] + .06, rt.pz[i] + rt.tx[i] * l, 2.6, -2.6, 0, 0, .7, .35, 1.5, .6 * V.stir * pu, 2, 0, 0, 1); }
    // 整條路從洞穴往落點跑的紫光脈衝，加上洞口紫光，落點被 UI 擋住時仍看得出事件在醞釀
    const a0 = rt.drawFrom, span = Math.max(1, i0 - a0), fr = a0 + (G.t * 32) % (span + 24);
    for (let i = a0; i < i0; i += 3) { const d = (i - fr) / 9, w = Math.exp(-d * d); if (w > .05) A.push(rt.px[i], rt.py[i] + .06, rt.pz[i], 2.4, -2.4, 0, 0, .7, .35, 1.5, .7 * V.stir * w, 2, 0, 0, 1); }
    const cp = .7 + .3 * Math.sin(G.t * 4); A.push(rt.px[a0], rt.py[a0] + 1.2, rt.pz[a0], 5, 5, 0, 0, .6, .3, 1.3, .55 * V.stir * cp, 2, 0, 0, 0);
  }
  for (const r of V.rifts) {
    const k = sat(Math.min(r.t * 4, (10 - r.t) / 3)), pu = .75 + .25 * Math.sin(G.t * 4 + r.x);
    A.push(r.x, r.y + .06, r.z, 5.5, -5.5, 0, 0, .9, .45, 1.8, .75 * k * pu, 2, 0, 0, 1); AL.push(r.x, r.y + .05, r.z, 2.2, -1.6, r.x, 0, .04, .02, .06, .9 * k, 0, 7, .4, 1);
    // 紫色光柱：裂開後 1.6 s 最亮，之後以較細的光柱與上方光暈持續到淡出，高度約 14–18 單位，落點在畫面下緣時仍會伸出卡片上方
    const pl = sat(1 - r.t / 1.6), ca = (.9 * pl + .5 * k * (1 - pl)) * pu;
    A.push(r.x, r.y, r.z, 1.3 + 1.6 * pl, 14 + 4 * pl, 0, 1, .9, .5, 2, ca, 0, 0, 0, 0); A.push(r.x, r.y + 7, r.z, 3.2, 14, 0, 0, .35, .18, .8, .45 * ca, 2, 0, 0, 0);
    if (pl > 0) A.push(r.x, r.y + 2, r.z, 6, 6, 0, 0, .5, .25, 1.1, .5 * pl, 2, 0, 0, 0);
    // 裂紋在 1.2 s 內由中心往外長出
    const gr = sat(r.t / 1.2);
    for (const ray of r.rays) for (let i = 0, n = Math.ceil((ray.length - 1) * gr); i < n; i++) { const p = ray[i], q = ray[i + 1], c = k * pu * (1 - i / ray.length * .75); SG.push(p[0], p[1], p[2], .14, q[0], q[1], q[2], .07, 1.3, .6, 2.8, c); SG.push(p[0], p[1], p[2], .45, q[0], q[1], q[2], .25, .45, .2, 1, c * .5); }
  }
}
Object.assign(EV_HANDLERS, {
  envStorm(e) {
    if (e.on && typeof UI !== 'undefined' && UI.clearWarn) UI.clearWarn();
    if (e.on) ENVV.st = 0;
    const mild = G.env && G.env.mild ? .7 : 1;
    if ((e.kind === 'blizzard' || e.kind === 'sand') && e.on) { sfx('envGust', CAM.x, CAM.z, .9 * mild, e.kind === 'blizzard' ? .85 : .45); FX.shake = Math.min(1.2, FX.shake + .3 * mild); }
    if (e.kind === 'wet' && e.on) {
      sfx('splash', CAM.x, CAM.z, .75, .2); sfx('envGust', CAM.x, CAM.z, .6 * mild, .15); FX.shake = Math.min(1.2, FX.shake + .25 * mild);
      for (const q of G.B.ponds) { const y = G.B.heightAt(q.x, q.z) + .1; fxTimed(4, q.x, y, q.z, q.r * 7, q.r * 7, .5, 1.1, .95, .9, 1.4, { ground: true }); fxTimed(4, q.x, y, q.z, q.r * 4.5, q.r * 4.5, .6, 1.2, 1, .8, .9, { ground: true }); for (let i = 0; i < 14; i++) { const a = vrnd() * TAU, d = q.r * vrr(.8, 1.3); fxPart(q.x + Math.cos(a) * d, y, q.z + Math.sin(a) * d, Math.cos(a) * vrr(.5, 1.5), vrr(1.5, 3), Math.sin(a) * vrr(.5, 1.5), vrr(.5, .9), .07, .5, 1.05, .9, { grav: 6, drag: .3 }); } }
    }
    if (e.kind === 'vents' && e.on) {
      FX.shake = Math.min(1.2, FX.shake + .55 * mild); sfx('bossStep', CAM.x, CAM.z, .8 * mild, .2);
      for (const v of ENVV.vents) { lightFlash(v.x, v.y + 1, v.z, 0xff6a20, 1400, .8, 16); fxEmbers(v.x, v.y + .3, v.z, 20, .3); fxSparks(v.x, v.y + .4, v.z, 18, 7, 3, 1.3, .3, { lo: .7, hi: 1.5, size: .09 }); fxTimed(4, v.x, v.y + .1, v.z, 7, 7, 1.8, .7, .2, .8, .7, { ground: true }); fxTimed(5, v.x, v.y + 1.2, v.z, 3.5, 3.5, 3, 1.6, .6, 1, .18); sfx('ignite', v.x, v.z, .7, .2); }
    }
    for (const f of e.burned) { fxEmbers(f.x, f.y + .6, f.z, 8, .25); fxTimed(5, f.x, f.y + .8, f.z, 1.2, 1.2, 2.6, 1, .2, .7, .25); }
  },
  envRift(e) {
    const B = G.B, p = pathAt(B, e.s, _ep, e.pi || 0), y = B.heightAt(p.x, p.z);
    FX.decals.add(B.heightAt, p.x, p.z, 1.7, .03, .02, .03, .9, 30);
    fxTimed(4, p.x, y + .08, p.z, 5, -5, .8, .4, 1.8, .9, .8, { ground: true }); fxTimed(4, p.x, y + .08, p.z, 9, -9, .6, .3, 1.4, .7, 1.3, { ground: true }); fxDust(p.x, y + .1, p.z, 18, 1.8, { speed: 3.6, c: [.3, .27, .3] });
    lightFlash(p.x, y + 1, p.z, 0x9a70ff, 1100, 1, 16); FX.shake = Math.min(1.2, FX.shake + .85);
    sfx('bossStep', p.x, p.z, .9, .3); sfx('boneRattle', p.x, p.z, 1, .5);
    for (const m of e.kids) fxDust(m.x, m.y + .1, m.z, 4, .6, { a: .45 });
    for (let i = 0; i < 9; i++) { _tm.compose(_tv.set(p.x + vrr(-.5, .5), y + .3, p.z + vrr(-.5, .5)), _tq.identity(), _ts.setScalar(vrr(.7, 1.4))); const a = vrnd() * TAU, s = vrr(1, 3); addDebris(KIT.rubble, _tm, null, Math.cos(a) * s, vrr(4, 7), Math.sin(a) * s, vrr(3, 9), vrr(2.5, 4)); }
    // 放射狀裂紋：6–7 道各 3–4 段折線，貼地面高度
    const rays = [], n = 6 + Math.floor(vrnd() * 2);
    for (let i = 0; i < n; i++) { let a = i / n * TAU + vrr(-.3, .3), x = p.x, z = p.z; const pts = [[x, y + .07, z]], m = 3 + Math.floor(vrnd() * 2); for (let k = 0; k < m; k++) { a += vrr(-.5, .5); const d = vrr(.8, 1.5); x += Math.cos(a) * d; z += Math.sin(a) * d; pts.push([x, B.heightAt(x, z) + .07, z]); } rays.push(pts); }
    // 沿路兩個方向各延伸約 6 單位的長裂紋
    for (const sg of [-1, 1]) { const pts = [[p.x, y + .07, p.z]]; for (let k = 1; k <= 10; k++) { const q = pathAt(B, clamp(e.s + sg * k * .6, 0, B.paths[e.pi || 0].L), { x: 0, y: 0, z: 0, tx: 0, tz: 0 }, e.pi || 0), l = vrr(-.35, .35); const x = q.x - q.tz * l, z = q.z + q.tx * l; pts.push([x, B.heightAt(x, z) + .07, z]); } rays.push(pts); }
    ENVV.rifts.push({ x: p.x, y, z: p.z, t: 0, rays });
  },
});
