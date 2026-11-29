// 戰役環境規則的表現層：天氣強度、霧與色調、篝火暖圈、泥淖與漲潮、噴口、古墓裂口、預警與塔頂光暈。只讀 G.env 與 envRule()，不改模擬狀態。
const ENVV = { B: null, rule: null, e: 0, vent: 0, tide: 0, warnId: -1, bio: null, base: null, storm: null, vents: [], rifts: [], gust: [0, 0, 0] };
// 暴風期間的光照目標，以該 biome 原本的 lookOf 為基礎換算
const ENV_STORM = {
  blizzard: { speed: 7, extra: .34, look: b => ({ mAmb: [.3, .36, .46], mist: [b.mist[0], b.mist[1] * 1.9, b.mist[2] * 1.8, b.mist[3] * 1.7], clear: [.03, .042, .065], grade: [b.grade[0] * .78, b.grade[1] * 1.05], lift: [.03, .038, .056], wamb: b.wamb.map(v => v * 1.35) }) },
  sand: { speed: 9, extra: .5, look: b => ({ mAmb: [.36, .24, .13], mist: [b.mist[0], b.mist[1] * 2.3, b.mist[2] * 1.9, b.mist[3] * 1.8], clear: [.05, .032, .02], grade: [b.grade[0] * .85, b.grade[1] * 1.04], lift: [.034, .02, .009], wamb: b.wamb.map(v => v * 1.3) }) },
};
function envVisReset() { for (const v of ENVV.vents) removeFlame(v.f); ENVV.vents.length = 0; ENVV.rifts.length = 0; ENVV.warnId = -1; ENVV.tide = 0; if (typeof UI !== 'undefined' && UI.clearWarn) UI.clearWarn(); }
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
  if (G.phase === 'crumble' && (V.vents.length || V.warnId >= 0)) envVisReset();
  const E = G.env, play = G.phase === 'play' && E && E.rule === V.rule, S = V.rule && ENV_STORM[V.rule.kind];
  if (play && E.t < 1 && V.warnId >= 0) V.warnId = -1;
  V.e = damp(V.e, play && E.on && S ? 1 : 0, .9, dt);
  V.vent = damp(V.vent, play && E.on && E.kind === 'vents' ? 1 : 0, 4, dt);
  V.tide = damp(V.tide, play && E.on && E.kind === 'wet' ? 1 : 0, 2.2, dt);
  if (play && E.every && !E.on) {
    const cyc = Math.floor(E.t / E.every), rem = E.every - E.dur - (E.t % E.every);
    if (rem <= 3 && rem > 0 && V.warnId !== cyc) {
      V.warnId = cyc;
      UI.envWarn(E.rule.warn, E.kind);
      const wp = E.kind === 'blizzard' ? .9 : E.kind === 'sand' ? .7 : E.kind === 'vents' ? .45 : .2;
      sfx('envWarn', CAM.x, CAM.z, .85, wp);
    }
  }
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
  if (E && E.kind === 'wet' && E.roads && G.phase === 'play') {
    if (vrnd() < dt * (2.8 + 8 * V.tide)) {
      const pi = B.paths.length > 1 ? Math.floor(vrnd() * B.paths.length) : 0, rt = B.paths[pi], rd = E.roads[pi];
      const i = rt.drawFrom + Math.floor(vrnd() * (rt.drawTo - rt.drawFrom + 1)), f = rd[i];
      if (f === 2 || (V.tide > .25 && f === 3)) {
        const l = vrr(-1, 1), x = rt.px[i] - rt.tz[i] * l, z = rt.pz[i] + rt.tx[i] * l;
        fxSmoke(x, rt.py[i] + .1, z, 0, vrr(.2, .45), 0, vrr(1, 1.6), .2, .42, .14, .22, .16, .34 + .18 * V.tide, { drag: 1.5 });
        if (V.tide > .35 && vrnd() < .45) fxPart(x, rt.py[i] + .1, z, vrr(-.2, .2), vrr(.5, 1.1), vrr(-.2, .2), vrr(.35, .65), .055, .45, .95, .75, { grav: 3.5, drag: .5 });
      }
    }
    if (V.tide > .2 && B.ponds.length && vrnd() < dt * 5 * V.tide) {
      const q = B.ponds[Math.floor(vrnd() * B.ponds.length)], a = vrnd() * TAU, d = Math.sqrt(vrnd()) * q.r * (1 + .35 * V.tide), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      fxPart(x, B.heightAt(x, z) + .12, z, vrr(-.15, .15), vrr(.6, 1.3), vrr(-.15, .15), vrr(.4, .75), .06, .5, 1.05, .85, { grav: 3.2, drag: .4 });
    }
  }
  for (let i = V.rifts.length - 1; i >= 0; i--) { const r = V.rifts[i]; r.t += dt; if (r.t > 7 || G.phase !== 'play') { swapRemove(V.rifts, i); continue; } if (vrnd() < dt * 6 * (1 - r.t / 7)) fxPart(r.x + vrr(-.6, .6), r.y + .1, r.z + vrr(-.6, .6), vrr(-.2, .2), vrr(.5, 1.3), vrr(-.2, .2), vrr(.6, 1.2), vrr(.04, .07), 1.1, .6, 2.2, { drag: .4, wob: 1 }); }
}
function envWind() { return ENVV.e * .55; }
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
// 每幀地面光圈與塔頂環境光暈：暖圈（暴風雪中）、過熱位、泥淖與漲潮池塘、裂口餘光
function envDraw() {
  const E = G.env, V = ENVV, B = G.B, A = FX.add, AL = FX.alpha, e = V.e; if (!E || E.rule !== V.rule) return;
  if (E.kind === 'blizzard' && e > .01) {
    const litFires = new Set();
    for (const t of G.towers) {
      if (!t.alive || t.state !== 'active' || t.def.ai.blocker) continue;
      const ty = t.y + (t.mounts ? t.mounts.top : 2.5) + .45;
      if (!t.def.fire) {
        const o = envWarm(t);
        if (o) {
          litFires.add(o);
          envWarmRing(t.x, t.z, 1.7, 12, 1.35, e);
          A.push(t.x, ty, t.z, 1.35, 1.35, 0, 0, 2.2, 1.0, .25, .65 * e, 2, 0, 0, 0);
        } else {
          A.push(t.x, ty, t.z, 1.35, 1.35, 0, 0, .45, .95, 2.0, .65 * e, 2, 0, 0, 0);
        }
      }
    }
    for (const o of G.towers) if (o.alive && o.state === 'active' && o.def.fire) envWarmRing(o.x, o.z, 5.6, 36, 1.25, (litFires.has(o) ? 1 : .68) * e);
  }
  if (E.kind === 'vents') {
    for (const v of V.vents) {
      const k = .22 + V.vent * .9, w = .5 + .5 * Math.sin(G.t * 3 + v.x);
      A.push(v.x, v.y + .08, v.z, 1.6 + V.vent, -1.6 - V.vent, 0, 0, 2.6, .9, .2, (.25 + .1 * w) * k, 2, 0, 0, 1);
      if (V.vent > .02 && v.pad.tower) {
        envRing(v.pad.x, v.pad.z, 1.7, 10, 1.8, 2.4, .8, .18, .9 * V.vent);
        const t = v.pad.tower;
        if (t.alive && t.state === 'active' && !t.def.ai.blocker) A.push(t.x, t.y + (t.mounts ? t.mounts.top : 2.5) + .45, t.z, 1.5, 1.5, 0, 0, 2.6, .9, .2, .75 * V.vent, 2, 0, 0, 0);
      }
    }
  }
  if (E.kind === 'sand' && e > .01) {
    for (const t of G.towers) if (t.alive && t.state === 'active' && !t.def.ai.blocker && !t.pad.oasis) A.push(t.x, t.y + (t.mounts ? t.mounts.top : 2.5) + .45, t.z, 1.35, 1.35, 0, 0, 1.9, 1.35, .5, .6 * e, 2, 0, 0, 0);
  }
  if (E.kind === 'wet' && E.roads) {
    const td = V.tide;
    for (let pi = 0; pi < B.paths.length; pi++) {
      const rt = B.paths[pi], rd = E.roads[pi];
      for (let i = rt.drawFrom + 1, j = 0; i <= rt.drawTo; i += 2, j++) {
        const f = rd[i]; if (!f || (f === 3 && td <= .02)) continue;
        const k = f === 2 ? 1 : td, l = (j & 1 ? .42 : -.42) + Math.sin(i * 1.7) * .16;
        const x = rt.px[i] - rt.tz[i] * l, z = rt.pz[i] + rt.tx[i] * l, y = rt.py[i] + .05;
        const szW = (2.6 + .45 * td) * (.68 + .32 * k), szH = (2.15 + .4 * td) * (.68 + .32 * k);
        const mr = lerp(.11, .045, td), mg = lerp(.10, .072, td), mb = lerp(.055, .048, td);
        AL.push(x, y, z, szW, -szH, i * .7, 0, mr, mg, mb, (.93 + .05 * td) * k, 0, (i * 3.1) % 50, .42, 1);
        if ((j & 1) === 0) {
          const sh = (.16 + .42 * td) * k * (.65 + .35 * Math.sin(G.t * 3.1 + i));
          A.push(x, y + .03, z, 1.6 + .5 * td, -(1.3 + .4 * td), i * .5, 0, .26, .58, .44, sh, 2, 0, 0, 1);
        }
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
        envRing(q.x, q.z, q.r * (.95 + .45 * td), 10, .95, .36, .78, .62, .52 * td);
      }
    }
  }
  for (const r of V.rifts) A.push(r.x, r.y + .06, r.z, 3.2, -3.2, 0, 0, .9, .45, 1.8, .5 * (1 - r.t / 7), 2, 0, 0, 1);
}
Object.assign(EV_HANDLERS, {
  envStorm(e) {
    if (e.on && typeof UI !== 'undefined' && UI.clearWarn) UI.clearWarn();
    if (e.kind === 'wet' && e.on) sfx('splash', CAM.x, CAM.z, .75, .2);
    if (e.kind === 'vents' && e.on) for (const v of ENVV.vents) { lightFlash(v.x, v.y + 1, v.z, 0xff6a20, 900, .6, 14); fxEmbers(v.x, v.y + .3, v.z, 14, .3); sfx('ignite', v.x, v.z, .7, .2); }
    for (const f of e.burned) { fxEmbers(f.x, f.y + .6, f.z, 8, .25); fxTimed(5, f.x, f.y + .8, f.z, 1.2, 1.2, 2.6, 1, .2, .7, .25); }
  },
  envRift(e) {
    const B = G.B, p = pathAt(B, e.s, _ep, e.pi || 0), y = B.heightAt(p.x, p.z);
    FX.decals.add(B.heightAt, p.x, p.z, 1.7, .03, .02, .03, .9, 30);
    fxTimed(4, p.x, y + .08, p.z, 5, -5, .8, .4, 1.8, .9, .8, { ground: true }); fxDust(p.x, y + .1, p.z, 14, 1.6, { speed: 3.2, c: [.3, .27, .3] });
    lightFlash(p.x, y + 1, p.z, 0x9a70ff, 500, .7, 14); FX.shake = Math.min(1.2, FX.shake + .5);
    sfx('bossStep', p.x, p.z, .9, .3); sfx('boneRattle', p.x, p.z, 1, .5);
    for (const m of e.kids) fxDust(m.x, m.y + .1, m.z, 4, .6, { a: .45 });
    ENVV.rifts.push({ x: p.x, y, z: p.z, t: 0 });
  },
});
