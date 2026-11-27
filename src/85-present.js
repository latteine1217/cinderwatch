// 戰鬥表現層：消化模擬事件佇列 EV，並負責角色、塔模型、特效、光源、音效與轉場動畫。
const TOWER_V = new Map(), STUCK = [];

function scaffoldGeo(w, h) {
  const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
  for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
  S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
  return S.build();
}
function arrowMatrix(x, y, z, dx, dy, dz) { _tq.setFromUnitVectors(_tz, _tv.set(dx, dy, dz).normalize()); return _tm.compose(_tv.set(x, y, z), _tq, _ts.set(1, 1, 1)); }

function makeGun(t, v) {
  const mt = t.mounts, L = mt.gunLen, r = mt.gunR, S = new Soup(), br = t.lvl === 2 ? COL.iron : COL.bronze;
  S.cyl(.42, .12, 0, .06, 0, COL.woodD, { n: 8, l: L_WOOD }); for (const sg of [-1, 1]) { S.box(.09, .34, .62, sg * (r + .07), .26, 0, COL.wood, { l: L_WOOD }); S.cyl(.17, .07, sg * (r + .16), .17, -.12, COL.woodD, { n: 8, r: [0, 0, HPI], l: L_WOOD }); }
  v.carriage = new THREE.Mesh(S.build(), MAT.world); v.carriage.castShadow = v.carriage.receiveShadow = true; v.carriage.position.set(mt.gun[0], mt.gun[1], mt.gun[2]); v.group.add(v.carriage);
  const Bq = new Soup(), o = () => ({ n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .42 });
  Bq.cyl(r, L, 0, 0, L / 2 - .28, br, Object.assign(o(), { rt: .8 })); Bq.cyl(r * 1.16, .12, 0, 0, L - .3, br, o()); Bq.cyl(r * .62, .03, 0, 0, L - .235, COL.black, Object.assign(o(), { jit: 0 }));
  for (const z of [-.2, L * .25, L * .55]) Bq.cyl(r * 1.1 - z * .03, .07, 0, 0, z, mulC(br, .8), o());
  Bq.sph(r * .9, 0, 0, -.3, br, { l: L_METAL, w: 6, h: 4, smooth: false, rough: .42 }); Bq.sph(r * .32, 0, 0, -.3 - r * .9, mulC(br, .8), { l: L_METAL, w: 5, h: 3, smooth: false });
  v.barrel = new THREE.Mesh(Bq.build(), MAT.world); v.barrel.castShadow = v.barrel.receiveShadow = true; v.barrel.position.set(0, .4, 0); v.barrel.rotation.x = -.42; v.carriage.add(v.barrel);
}
function makeCrystal(t, v) {
  const mt = t.mounts, mk = (sx, sy) => { const S = new Soup(); S.add(gOct(), { s: [sx, sy, sx], c: [1, 1, 1], jit: 0, cf: p => .55 + .45 * smooth(-sy, sy, p.y) + (p.x > 0 ? .12 : 0) }); return S.build(); };
  v.cmat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(.3, .6, 1) });
  v.crystal = new THREE.Group(); v.crystal.position.set(mt.crystal[0], mt.crystal[1], mt.crystal[2]);
  const c = new THREE.Mesh(mk(mt.crystalS, mt.crystalS * 1.9), v.cmat); c.castShadow = true; v.crystal.add(c); v.core = c;
  v.shards = [];
  for (let i = 0; i < mt.shards; i++) { const s = new THREE.Mesh(mk(.07, .16), v.cmat); v.crystal.add(s); v.shards.push(s); }
  if (mt.rings) { const S = new Soup(); for (let k = 0; k < 7; k++) { if (k === 3) continue; const a = k / 7 * TAU; S.box(.5, .16, .2, Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0, COL.basaltL, { l: L_ROCK, r: [0, -a + HPI, 0] }); } v.ringG = new THREE.Mesh(S.build(), MAT.world); v.ringG.castShadow = true; v.ringG.position.y = -1.25; v.crystal.add(v.ringG); }
  v.group.add(v.crystal);
}

function getTowerVis(t) {
  let v = TOWER_V.get(t);
  if (v) return v;
  const group = new THREE.Group(); group.position.set(t.x, t.y, t.z); group.rotation.y = t.yaw; R.scene.add(group);
  const em = { x: t.x, y: t.y + 3, z: t.z, r: 1, g: .56, b: .26, I: 0, range: 13, on: 0, alive: true, seed: vrnd() * 50, spot: t.def.fire, dx: t.sn, dz: t.cs, fl: 1, _spot: 0 };
  LT.emitters[t.idx] = em;
  v = { group, pieces: [], staticMesh: null, scaf: null, carriage: null, barrel: null, crystal: null, cmat: null, core: null, shards: null, ringG: null, flame: null, flame2: null, em, spin: vrnd() * 6 };
  TOWER_V.set(t, v);
  return v;
}
function clearTowerModel(v, keepLights) {
  for (const p of v.pieces) { v.group.remove(p.mesh); p.mesh.geometry.dispose(); } v.pieces.length = 0;
  for (const k of ['staticMesh', 'scaf', 'carriage', 'crystal']) if (v[k]) { v.group.remove(v[k]); v[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); v[k] = null; }
  v.barrel = null; v.shards = null; v.ringG = null; v.cmat = null; v.core = null;
  removeFlame(v.flame); removeFlame(v.flame2); v.flame = v.flame2 = null; v.em.on = keepLights ? v.em.on * .4 : 0;
}
function disposeTowerVis(t) {
  const v = TOWER_V.get(t); if (!v) return;
  v.em.alive = false; v.em.on = 0; if (LT.emitters[t.idx] === v.em) LT.emitters[t.idx] = null;
  clearTowerModel(v, false);
  if (v.group.parent) v.group.parent.remove(v.group);
  TOWER_V.delete(t);
}
function presentCrumbleTower(t, chunk) {
  const v = TOWER_V.get(t); if (!v) return;
  v.em.alive = false; if (LT.emitters[t.idx] === v.em) LT.emitters[t.idx] = null;
  removeFlame(v.flame); removeFlame(v.flame2); v.flame = v.flame2 = null;
  if (chunk) chunk.mesh.attach(v.group);
}
function dimTowers(dt) {
  for (const tw of G.towers) { const v = TOWER_V.get(tw); if (!v) continue; v.em.on = damp(v.em.on, 0, 1.5 + tw.idx * .15, dt); if (v.flame) v.flame.on = v.em.on; if (v.flame2) v.flame2.on = v.em.on; }
}
function litTowerCount() {
  let lit = 0; for (const t of G.towers) { const v = TOWER_V.get(t); if (t.alive && v && v.em.on > .5 && t.def.fire) lit++; } return lit;
}
function clearStuck() { STUCK.length = 0; }

const TOWER_VIS = {
  archer: {
    update(t) {
      for (const a of t.archers) {
        const p = t.w(a.l, _ap), e = a.e;
        e.x = p.x; e.y = p.y - (1 - easeOut(t.appear)) * .5; e.z = p.z; e.scale = .82 * (.3 + .7 * t.appear);
        rigHuman(KIT.foot, SPEC.foot, e);
      }
    },
  },
  bombard: {
    onFinish: makeGun,
    update(t, v, dt) {
      if (!v.carriage) return;
      v.carriage.rotation.y = t.gunYaw - t.yaw;
      const k = t.recoil; v.barrel.position.z = -.3 * k * k; v.barrel.rotation.x = -.42 - .1 * k * k;
      if (t.cool > 0 && t.cool < 1.2 && vrnd() < dt * 5) {
        v.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, t.mounts.gunLen - .2).applyMatrix4(v.barrel.matrixWorld);
        fxSmoke(mz.x, mz.y, mz.z, vrr(-.1, .1), vrr(.3, .6), vrr(-.1, .1), 1.2, .18, .35, .3, .3, .3, .22, { drag: 1 });
      }
    },
  },
  spire: {
    onFinish: makeCrystal,
    update(t, v, dt) {
      if (!v.core) return;
      const d = t.def, lvl = t.lvl, c = t.charge, pulse = .85 + .15 * Math.sin(G.t * (6 + c * 20));
      v.spin += dt * (.8 + c * 5); v.core.rotation.y = v.spin; v.core.position.y = Math.sin(G.t * 1.6 + t.idx) * .05;
      v.shards.forEach((s, i) => { const a = v.spin * .7 + i * TAU / v.shards.length; s.position.set(Math.cos(a) * .58, Math.sin(a * 1.3) * .14 - .05, Math.sin(a) * .58); s.rotation.y = -a * 2; });
      if (v.ringG) v.ringG.rotation.y = -v.spin * .25;
      const k = (.9 + 4.5 * c * c) * pulse * t.appear; v.cmat.color.setRGB(.28 * k, .62 * k, 1.15 * k);
      v.em.I = (d.light[lvl] + 70 * c * c) * pulse;
      const cp = t.w(t.mounts.crystal, _ap);
      FX.add.push(cp.x, cp.y, cp.z, 1.5 + c, 1.5 + c, 0, 0, .25, .55, 1.0, (.1 + .22 * c) * pulse, 2, 0, 0, 0);
      if (c > .5 && vrnd() < dt * 14 * c) { const a = vrnd() * TAU; fxBolt([cp.x, cp.y, cp.z], [cp.x + Math.cos(a) * .7, cp.y + vrr(-.5, .5), cp.z + Math.sin(a) * .7], .1, [.45, .7, 1.4], .035); }
    },
  },
};

function presentTowers(dt) {
  for (const t of G.towers) {
    if (!t.alive) continue;
    const v = TOWER_V.get(t); if (!v) continue;
    if (t.state !== 'active') {
      const bt = t.bt;
      if (v.scaf) v.scaf.scale.y = bt < t.tEnd - .25 ? easeOutBack(bt / .3) : Math.max(.01, 1 - (bt - (t.tEnd - .25)) / .25);
      for (const p of v.pieces) {
        const u = (bt - p.t0) / .24;
        if (u < 0) continue; p.mesh.visible = true;
        if (u < 1) p.mesh.position.y = p.y + (1 - u * u) * 2.2;
        else {
          p.mesh.position.y = p.y; const sq = clamp((u - 1) / .5, 0, 1); p.mesh.scale.y = 1 - .1 * Math.sin(sq * PI) * (1 - sq);
          if (!p.landed) { p.landed = true; fxDust(t.x + vrr(-.5, .5), t.y + p.y + .1, t.z + vrr(-.5, .5), 3, .55, { speed: 1.2, a: .4 }); sfx('hammer', t.x, t.z, .7, vrnd()); }
        }
      }
      v.em.on = damp(v.em.on, 0, 4, dt);
      continue;
    }
    const stunned = t.stun > 0;
    if (stunned) {
      const k = Math.min(1, t.stun * 2);
      FX.add.push(t.x, t.y + 1.7, t.z, 4.2, 5.6, 0, 0, .2, .5, 1.2, .3 * k, 2, 0, 0, 0);
      if (vrnd() < dt * 5) { const a = vrnd() * TAU, h = vrr(.6, 3); fxBolt([t.x + Math.cos(a) * .8, t.y + h, t.z + Math.sin(a) * .8], [t.x + Math.cos(a + 1.2) * .8, t.y + h + vrr(-.5, .5), t.z + Math.sin(a + 1.2) * .8], .12, [.5, .85, 1.5], .03); }
      if (vrnd() < dt * 18) fxPart(t.x + vrr(-.7, .7), t.y + vrr(.4, 3.2), t.z + vrr(-.7, .7), 0, vrr(-.5, .1), 0, vrr(.4, .9), vrr(.05, .08), .6, 1.1, 2.0, { drag: .5 });
    }
    v.em.on = damp(v.em.on, stunned ? .12 : 1, stunned ? 8 : 3, dt);
    if (v.flame) v.flame.on = v.em.on; if (v.flame2) v.flame2.on = v.em.on;
    const tv = TOWER_VIS[t.kind]; if (tv && tv.update) tv.update(t, v, dt);
  }
}

function presentProjectiles(dt) {
  for (const a of G.arrows) {
    if (a.lseed === undefined) { a.lseed = vrnd() * 9; a.ember = 0; }
    KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz), 0, null);
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    FX.segs.push(hx, hy, hz, .055, hx - a.dx * .95, hy - a.dy * .95, hz - a.dz * .95, .0, 2.6, 1.05, .25, .85);
    FX.add.push(hx, hy, hz, .3, .3, 0, 0, 3.6, 1.9, .5, 1, 0, 0, 0, 0); FX.add.push(hx, hy, hz, 1.0, 1.0, 0, 0, 1, .45, .12, .22, 2, 0, 0, 0);
    a.ember += dt * 26; while (a.ember > 1) { a.ember -= 1; fxPart(hx, hy, hz, vrr(-.4, .4), vrr(-.1, .6), vrr(-.4, .4), vrr(.25, .6), .05, 2.6, 1.1, .2, { drag: 1.5, rise: .6 }); }
  }
  for (let i = STUCK.length - 1; i >= 0; i--) {
    const s = STUCK[i]; s.life -= dt; if (s.life <= 0) { swapRemove(STUCK, i); continue; }
    KIT.arrow.put(arrowMatrix(s.x, s.y - Math.max(0, .5 - s.life) * .5, s.z, s.dx, s.dy, s.dz), 0, null);
    if (s.life > 1.4) { FX.add.push(s.x - s.dx * .25, s.y - s.dy * .25 + .04, s.z - s.dz * .25, .2, .2, 0, 0, 3, 1.4, .3, Math.min(1, s.life - 1.4), 0, 0, 0, 0); if (vrnd() < dt * 5) fxPart(s.x, s.y + .1, s.z, vrr(-.1, .1), vrr(.4, .9), vrr(-.1, .1), .6, .045, 2.4, 1, .2, { drag: .5, wob: 1 }); }
  }
  for (const s of G.shells) {
    if (s.sm === undefined) s.sm = 0;
    _tm.compose(_tv.set(s.x, s.y, s.z), _tq.setFromAxisAngle(_tz, s.t * 9), _ts.set(1, 1, 1)); KIT.shell.put(_tm, 0, null);
    FX.add.push(s.x, s.y + .1, s.z, .3, .3, 0, 0, 3.2, 1.5, .3, 1, 0, 0, 0, 0);
    s.sm += dt * 30; while (s.sm > 1) { s.sm -= 1; fxSmoke(s.x, s.y, s.z, vrr(-.1, .1), vrr(0, .2), vrr(-.1, .1), vrr(.5, .9), .16, .3, .26, .25, .25, .32, { drag: 1 }); if (vrnd() < .5) fxPart(s.x, s.y, s.z, vrr(-.5, .5), vrr(-.2, .5), vrr(-.5, .5), .4, .05, 2.5, 1.1, .2, { grav: 2 }); }
  }
}

const EV_HANDLERS = {
  towerBuild(e) {
    const t = e.t, bp = e.bp, gap = e.gap, v = getTowerVis(t);
    clearTowerModel(v, true);
    bp.pieces.forEach((p, i) => {
      const mesh = new THREE.Mesh(p.soup.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; mesh.position.y = p.y + 2.4;
      v.group.add(mesh); v.pieces.push({ mesh, y: p.y, t0: .32 + i * gap, landed: false, soup: p.soup });
    });
    v.scaf = new THREE.Mesh(scaffoldGeo(1.25, Math.min(4.4, bp.mounts.top + .3)), MAT.world); v.scaf.castShadow = true; v.scaf.scale.set(1, .01, 1); v.group.add(v.scaf);
    fxDust(t.x, t.y + .1, t.z, 7, 1.0, { speed: 1.6 });
    sfx('hammer', t.x, t.z, .8, .3);
  },
  towerFinish(e) {
    const t = e.t, v = getTowerVis(t), M = new Soup();
    for (const p of v.pieces) M.merge(p.soup, { p: [0, p.y, 0], ao: [0, 1.0, .72] });
    for (const p of v.pieces) { v.group.remove(p.mesh); p.mesh.geometry.dispose(); } v.pieces.length = 0;
    v.staticMesh = new THREE.Mesh(M.build(), MAT.world); v.staticMesh.castShadow = v.staticMesh.receiveShadow = true; v.group.add(v.staticMesh);
    if (v.scaf) { v.group.remove(v.scaf); v.scaf.geometry.dispose(); v.scaf = null; }
    const mt = t.mounts, lvl = t.lvl, d = t.def;
    if (mt.flame) { const p = t.w(mt.flame, {}); v.flame = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0, layers: mt.flameSize > .7 ? 2 : 1, glow: 1 }); v.em.x = p.x; v.em.y = p.y + .25; v.em.z = p.z; v.em.r = 1; v.em.g = .56; v.em.b = .26; }
    if (mt.flame2) { const p = t.w(mt.flame2, {}); v.flame2 = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0 }); }
    if (mt.lightAt) { const p = t.w(mt.lightAt, {}); v.em.x = p.x; v.em.y = p.y; v.em.z = p.z; v.em.r = .45; v.em.g = .72; v.em.b = 1; }
    v.em.I = d.light[lvl]; v.em.range = d.lightR;
    const tv = TOWER_VIS[t.kind]; if (tv && tv.onFinish) tv.onFinish(t, v);
    fxDust(t.x, t.y + .2, t.z, 10, 1.3, { speed: 2.2 });
    sfx('buildDone', t.x, t.z, 1);
    if (v.flame) fxEmbers(v.flame.x, v.flame.y, v.flame.z, 10, .2);
  },
  towerSell(e) {
    const t = e.t;
    for (let i = 0; i < 14; i++) { _tm.compose(_tv.set(t.x + vrr(-.7, .7), t.y + vrr(.3, 2.4), t.z + vrr(-.7, .7)), _tq.set(vrr(-1, 1), vrr(-1, 1), vrr(-1, 1), 1).normalize(), _ts.set(1, 1, 1)); addDebris(KIT[t.def.debris], _tm, null, vrr(-2, 2), vrr(1, 4), vrr(-2, 2), vrr(3, 9), vrr(2, 3.5)); }
    fxDust(t.x, t.y + .4, t.z, 16, 1.6, { speed: 2.6 }); sfx('sell', t.x, t.z, 1);
    disposeTowerVis(t);
  },
  towerDispose(e) { disposeTowerVis(e.t); },
  arrowShoot(e) { sfx('bow', e.x, e.z, .6, vrnd()); },
  arrowHit(e) {
    fxSparks(e.x, e.y, e.z, 5, 3, 3, 1.5, .4, { size: .055, grav: 6 }); fxTimed(2, e.x, e.y, e.z, .9, .9, 1.6, .8, .25, .8, .12);
    sfx('arrowHit', e.x, e.z, .55, vrnd());
  },
  arrowStick(e) {
    STUCK.push({ x: e.x, y: e.y, z: e.z, dx: e.dx, dy: e.dy, dz: e.dz, life: 3.2 });
    fxSparks(e.x, e.gy + .1, e.z, 3, 2, 3, 1.5, .4, { size: .05 });
  },
  shellShoot(e) {
    const { t, x, y, z, dx, dz, lvl } = e;
    lightFlash(x, y + .2, z, 0xffc880, 420, .16, 15);
    fxTimed(5, x + dx * .2, y + .1, z + dz * .2, 1.9, 1.9, 4, 3, 1.6, 1, .1); fxTimed(3, x + dx * .3, y + .12, z + dz * .3, .9, .9, 4, 3.2, 2.2, 1, .2, { grow: .8 });
    for (let i = 0; i < 6; i++) fxSmoke(x + dx * .3, y + .1, z + dz * .3, dx * vrr(1, 3.4) + vrr(-.5, .5), vrr(.3, 1.2), dz * vrr(1, 3.4) + vrr(-.5, .5), vrr(1.2, 2.4), vrr(.35, .6), .9, .3, .29, .28, .5, { drag: 2.2, rise: .2 });
    fxSparks(x + dx * .2, y, z + dz * .2, 8, 5, 3, 1.8, .6, { lo: 0, hi: .6 });
    sfx('cannon', t.x, t.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .12);
  },
  blast(e) {
    const { x, y, z, splash } = e, sc = splash / 1.7;
    fxExplosion(x, y, z, sc);
    FX.decals.add(G.B.heightAt, x, z, splash * 1.2, .016, .013, .011, .85, 45);
    sfx('explode', x, z, 1, clamp(sc - .6, 0, 1));
    for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(x + vrr(-.3, .3), y + .2, z + vrr(-.3, .3)), _tq.set(vrr(-1, 1), vrr(-1, 1), vrr(-1, 1), 1).normalize(), _ts.set(.6, .6, .6)); addDebris(KIT.rubble, _tm, [.5, .45, .4], vrr(-3, 3), vrr(3, 6), vrr(-3, 3), vrr(4, 10), vrr(1.6, 2.6)); }
  },
  spireCharge(e) { sfx('charge', e.t.x, e.t.z, .5); },
  bolt(e) {
    const { t, cp, tx, ty, tz, hops, lvl } = e;
    for (const h of hops) {
      fxBolt(h.from, h.to, .26 - h.j * .015, [.5, .78, 1.6], .1 - h.j * .008);
      fxSparks(h.to[0], h.to[1], h.to[2], 5, 3.5, 1.2, 2, 4, { grav: 3, size: .06 });
      fxTimed(2, h.to[0], h.to[1], h.to[2], 1.6, 1.6, .5, .9, 2, .7, .16);
    }
    lightFlash(tx, ty, tz, 0x9fd0ff, 520, .22, 16); lightFlash(cp[0], cp[1], cp[2], 0x9fd0ff, 300, .18, 12);
    sfx('zap', t.x, t.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .08);
  },
};

function drainEvents() {
  for (let i = 0; i < EV.length; i++) {
    const e = EV[i], fn = EV_HANDLERS[e.type];
    if (fn) fn(e);
  }
  EV.length = 0;
}
