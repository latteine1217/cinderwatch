// 戰鬥表現層：消化模擬事件佇列 EV，並負責角色、塔模型、特效、光源、音效與轉場動畫。
const TOWER_V = new Map(), STUCK = [];
const _tv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _tm = new THREE.Matrix4(), _tz = new THREE.Vector3(0, 0, 1), _ts = new THREE.Vector3(1, 1, 1), _ptorch = [];
// 開戰前標題卡期間沿多條路線跑光點預覽、雙洞出怪前 2 秒洞口提示與號角回聲（純表現，不碰模擬狀態）
const PATH_PREV = { t: 99, dur: 7.0 }, _pp = { x: 0, y: 0, z: 0, tx: 0, tz: 0 }, CAVE_GLOW = [0, 0], CAVE_HORNS = [];
// 換關分段建置過場表現狀態（超過 150ms 才淡入，避免快圖一閃而過）
const GEN_VIS = { active: false, t: 0, p: 0, shown: false, fade: 0 };

function scaffoldGeo(w, h) {
  const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
  for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
  S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
  return S.build();
}
function arrowMatrix(x, y, z, dx, dy, dz, sx = 1, sy = 1, sz = 1) { _tq.setFromUnitVectors(_tz, _tv.set(dx, dy, dz).normalize()); return _tm.compose(_tv.set(x, y, z), _tq, _ts.set(sx, sy, sz)); }

function makeBallista(t, v) {
  const mt = t.mounts, L = mt.gunLen, sp = mt.armSpan, lvl = t.lvl, w = COL.wood, wd = COL.woodD, wl = COL.woodL, iron = COL.iron, met = lvl >= 2 ? COL.brass : COL.ironL;
  const S = new Soup();
  S.cyl(.44, .12, 0, .06, 0, wd, { n: 8, l: L_WOOD });
  for (const sg of [-1, 1]) S.box(.1, .34, .46, sg * .24, .22, -.04, w, { l: L_WOOD });
  v.carriage = new THREE.Mesh(S.build(), MAT.world); v.carriage.castShadow = v.carriage.receiveShadow = true; v.carriage.position.set(mt.gun[0], mt.gun[1], mt.gun[2]); v.group.add(v.carriage);
  const Bq = new Soup();
  Bq.box(.18, .12, L, 0, 0, .1, wd, { l: L_WOOD });
  Bq.box(.24, .06, L * .92, 0, .07, .12, wl, { l: L_WOOD });
  Bq.box(.52, .18, .22, 0, .02, L * .36, wd, { l: L_WOOD });
  for (const sg of [-1, 1]) {
    Bq.cyl(.11, .34, sg * .26, .04, L * .36, COL.rope, { n: 8, l: L_CLOTH });
    Bq.cyl(.13, .06, sg * .26, .22, L * .36, met, { n: 8, l: L_METAL, rough: .42 });
    Bq.cyl(.13, .06, sg * .26, -.14, L * .36, met, { n: 8, l: L_METAL, rough: .42 });
  }
  Bq.cyl(.12, .28, 0, .06, -L * .38, iron, { n: 8, r: [0, 0, HPI], l: L_METAL, rough: .48 });
  for (const sg of [-1, 1]) Bq.box(.04, .34, .04, sg * .18, .06, -L * .38, met, { l: L_METAL, rough: .4 });
  v.barrel = new THREE.Mesh(Bq.build(), MAT.world); v.barrel.castShadow = v.barrel.receiveShadow = true; v.barrel.position.set(0, BALLISTA_GUN.y, 0); v.carriage.add(v.barrel);
  const mkArm = sg => {
    const A = new Soup();
    A.seg([0, 0, 0], [sg * sp * .52, .03, -.08], .075, .056, w, { l: L_WOOD, n: 5 });
    A.seg([sg * sp * .52, .03, -.08], [sg * sp, .05, -.28], .056, .034, wl, { l: L_WOOD, n: 5 });
    A.cyl(.065, .1, sg * sp, .05, -.28, met, { n: 6, l: L_METAL, rough: .42 });
    const m = new THREE.Mesh(A.build(), MAT.world); m.castShadow = true; m.position.set(sg * .26, .08, L * .36); return m;
  };
  v.armL = mkArm(-1); v.armR = mkArm(1); v.barrel.add(v.armL); v.barrel.add(v.armR);
  const Bt = new Soup();
  Bt.box(.065, .065, L * 1.02, 0, 0, .08, wl, { l: L_WOOD, jit: 0 });
  Bt.cone(.11, .28, 0, 0, L * .62, COL.steel, { n: 4, r: [HPI, 0, 0], l: L_METAL, rough: .28, jit: 0 });
  for (const r of [0, HPI]) Bt.box(.18, .016, .24, 0, 0, -L * .32, COL.bone, { r: [0, 0, r], jit: 0 });
  v.boltMesh = new THREE.Mesh(Bt.build(), MAT.world); v.boltMesh.position.set(0, .16, -.08); v.barrel.add(v.boltMesh);
  v.em.x = t.x; v.em.y = t.y + mt.gun[1] + .5; v.em.z = t.z; v.em.r = .95; v.em.g = .88; v.em.b = .72;
}

function makeGun(t, v) {
  const mt = t.mounts, L = mt.gunLen, r = mt.gunR, S = new Soup(), br = t.lvl >= 2 ? COL.iron : COL.bronze;
  S.cyl(.42, .12, 0, .06, 0, COL.woodD, { n: 8, l: L_WOOD }); for (const sg of [-1, 1]) { S.box(.09, .34, .62, sg * (r + .07), .26, 0, COL.wood, { l: L_WOOD }); S.cyl(.17, .07, sg * (r + .16), .17, -.12, COL.woodD, { n: 8, r: [0, 0, HPI], l: L_WOOD }); }
  v.carriage = new THREE.Mesh(S.build(), MAT.world); v.carriage.castShadow = v.carriage.receiveShadow = true; v.carriage.position.set(mt.gun[0], mt.gun[1], mt.gun[2]); v.group.add(v.carriage);
  const Bq = new Soup(), o = () => ({ n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .42 });
  Bq.cyl(r, L, 0, 0, L / 2 - .28, br, Object.assign(o(), { rt: .8 })); Bq.cyl(r * 1.16, .12, 0, 0, L - .3, br, o()); Bq.cyl(r * .62, .03, 0, 0, L - .235, COL.black, Object.assign(o(), { jit: 0 }));
  for (const z of [-.2, L * .25, L * .55]) Bq.cyl(r * 1.1 - z * .03, .07, 0, 0, z, mulC(br, .8), o());
  Bq.sph(r * .9, 0, 0, -.3, br, { l: L_METAL, w: 6, h: 4, smooth: false, rough: .42 }); Bq.sph(r * .32, 0, 0, -.3 - r * .9, mulC(br, .8), { l: L_METAL, w: 5, h: 3, smooth: false });
  v.barrel = new THREE.Mesh(Bq.build(), MAT.world); v.barrel.castShadow = v.barrel.receiveShadow = true; v.barrel.position.set(0, BOMBARD_GUN.y, 0); v.barrel.rotation.x = BOMBARD_GUN.pitch; v.carriage.add(v.barrel);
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
  const em = { x: t.x, y: t.y + 3, z: t.z, r: 1, g: .56, b: .26, I: 0, range: 13, on: 0, alive: true, seed: vrnd() * 50, spot: t.def.fire, dx: t.sn, dz: t.cs, fl: 1, _spot: 0, _wantSpot: false, _tlit: 0 };
  LT.emitters[t.idx] = em;
  v = { group, pieces: [], staticMesh: null, scaf: null, carriage: null, barrel: null, armL: null, armR: null, boltMesh: null, crystal: null, cmat: null, core: null, shards: null, ringG: null, flame: null, flame2: null, em, spin: vrnd() * 6 };
  TOWER_V.set(t, v);
  return v;
}
function clearTowerModel(v, keepLights) {
  for (const p of v.pieces) { v.group.remove(p.mesh); p.mesh.geometry.dispose(); } v.pieces.length = 0;
  for (const k of ['staticMesh', 'scaf', 'carriage', 'crystal']) if (v[k]) { v.group.remove(v[k]); v[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); v[k] = null; }
  if (v.cmat) { v.cmat.dispose(); v.cmat = null; }
  v.barrel = null; v.armL = null; v.armR = null; v.boltMesh = null; v.shards = null; v.ringG = null; v.core = null;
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
    draw(t) {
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
      const k = t.recoil; v.barrel.position.z = BOMBARD_GUN.rz * k * k; v.barrel.rotation.x = BOMBARD_GUN.pitch + BOMBARD_GUN.rx * k * k;
      if (t.cool > 0 && t.cool < 1.2 && vrnd() < dt * 5) {
        v.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, t.mounts.gunLen - BOMBARD_GUN.muz).applyMatrix4(v.barrel.matrixWorld);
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
      if (c > .5 && vrnd() < dt * 14 * c) { const cp = t.w(t.mounts.crystal, _ap), a = vrnd() * TAU; fxBolt([cp.x, cp.y, cp.z], [cp.x + Math.cos(a) * .7, cp.y + vrr(-.5, .5), cp.z + Math.sin(a) * .7], .1, [.45, .7, 1.4], .035); }
    },
    draw(t) {
      const c = t.charge, pulse = .85 + .15 * Math.sin(G.t * (6 + c * 20)), cp = t.w(t.mounts.crystal, _ap);
      FX.add.push(cp.x, cp.y, cp.z, 1.5 + c, 1.5 + c, 0, 0, .25, .55, 1.0, (.1 + .22 * c) * pulse, 2, 0, 0, 0);
    },
  },
  brazier: {
    update(t, v, dt) {
      if (v.flame && vrnd() < dt * (7 + t.lvl * 3)) fxPart(v.flame.x + vrr(-.28, .28), v.flame.y + vrr(.05, .3), v.flame.z + vrr(-.28, .28), vrr(-.3, .3), vrr(.7, 1.8), vrr(-.3, .3), vrr(.5, 1.1), .055, 2.8, 1.4, .35, { drag: .6, wob: 1, rise: .4 });
      if (vrnd() < dt * 6) {
        const r2 = t.range * t.range;
        for (const o of G.towers) if (o !== t && o.alive && o.state === 'active' && !o.def.ai.blocker && !o.def.haste && dist2(o.x, o.z, t.x, t.z) <= r2 && vrnd() < .4) {
          fxPart(o.x + vrr(-.65, .65), o.y + vrr(.5, (o.mounts ? o.mounts.top : 2) * .85), o.z + vrr(-.65, .65), vrr(-.12, .12), vrr(.45, 1.0), vrr(-.12, .12), vrr(.45, .85), .05, 2.4, 1.5, .45, { drag: .8 });
        }
      }
    },
    draw(t) {
      const r = t.range, y = t.y + .18, pu = .86 + .14 * Math.sin(G.t * 3.2 + t.idx), w = (G.t * .26 + t.idx * .31) % 1;
      FX.add.push(t.x, y, t.z, r * 2.55, -r * 2.55, 0, 0, 2.1, 1.05, .28, .48 * pu * t.appear, 4, 0, .52, 1);
      FX.add.push(t.x, y + .01, t.z, r * 2.15, -r * 2.15, 0, 0, 1.8, .9, .24, .32 * t.appear, 4, 0, w, 1);
      FX.add.push(t.x, y - .02, t.z, r * 1.45, -r * 1.45, 0, 0, 1.2, .52, .14, .16 * pu * t.appear, 2, 0, 0, 1);
    },
  },
  ballista: {
    onFinish: makeBallista,
    update(t, v) {
      if (!v.carriage) return;
      v.carriage.rotation.y = t.gunYaw - t.yaw;
      const k = t.recoil, draw = 1 - sat(t.cool / t.def.rate[t.lvl]);
      v.barrel.position.z = BALLISTA_GUN.rz * k * k;
      v.barrel.rotation.x = t.gunPitch - .08 * k * k;
      if (v.armL && v.armR) { const flex = .14 + draw * .38; v.armL.rotation.y = flex; v.armR.rotation.y = -flex; }
      if (v.boltMesh) { v.boltMesh.visible = draw > .22; v.boltMesh.position.z = lerp(.18, -.26, sat((draw - .22) / .78)); }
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
      if (vrnd() < dt * 5) { const a = vrnd() * TAU, h = vrr(.6, 3); fxBolt([t.x + Math.cos(a) * .8, t.y + h, t.z + Math.sin(a) * .8], [t.x + Math.cos(a + 1.2) * .8, t.y + h + vrr(-.5, .5), t.z + Math.sin(a + 1.2) * .8], .12, [.5, .85, 1.5], .03); }
      if (vrnd() < dt * 18) fxPart(t.x + vrr(-.7, .7), t.y + vrr(.4, 3.2), t.z + vrr(-.7, .7), 0, vrr(-.5, .1), 0, vrr(.4, .9), vrr(.05, .08), .6, 1.1, 2.0, { drag: .5 });
    }
    if (t.hexT > 0 && vrnd() < dt * 10) fxPart(t.x + vrr(-.75, .75), t.y + vrr(.8, (t.mounts ? t.mounts.top : 2.2) + .4), t.z + vrr(-.75, .75), vrr(-.2, .2), vrr(.35, .9), vrr(-.2, .2), vrr(.35, .7), .055, .95, .45, 1.8, { drag: .8 });
    v.em.on = damp(v.em.on, stunned ? .12 : 1, stunned ? 8 : 3, dt);
    if (v.flame) v.flame.on = v.em.on; if (v.flame2) v.flame2.on = v.em.on;
    const tv = TOWER_VIS[t.kind]; if (tv && tv.update) tv.update(t, v, dt);
  }
}
function drawTowers() {
  for (const t of G.towers) {
    if (!t.alive || t.state !== 'active') continue;
    if (t.stun > 0) FX.add.push(t.x, t.y + 1.7, t.z, 4.2, 5.6, 0, 0, .2, .5, 1.2, .3 * Math.min(1, t.stun * 2), 2, 0, 0, 0);
    if (t.hexT > 0) {
      const hy = t.y + (t.mounts ? t.mounts.top : 2.2) + .25, a = Math.min(1, t.hexT * 2);
      FX.add.push(t.x, hy, t.z, 2.8, -2.8, 0, 0, .85, .38, 1.65, .75 * a, 4, 0, .38, 1);
      FX.add.push(t.x, hy, t.z, 3.2, 3.2, 0, 0, .55, .22, 1.1, .28 * a, 2, 0, 0, 0);
    }
    const tv = TOWER_VIS[t.kind]; if (tv && tv.draw) tv.draw(t);
  }
}

function presentProjectiles(dt) {
  for (const a of G.arrows) {
    if (a.lseed === undefined) { a.lseed = vrnd() * 9; a.ember = 0; }
    if (a.heavy) {
      a.ember += dt * 18; while (a.ember > 1) { a.ember -= 1; fxPart(a.x, a.y, a.z, vrr(-.25, .25), vrr(-.15, .25), vrr(-.25, .25), vrr(.18, .38), .045, 1.8, 2.0, 2.4, { drag: 2.0 }); }
      continue;
    }
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    a.ember += dt * 26; while (a.ember > 1) { a.ember -= 1; fxPart(hx, hy, hz, vrr(-.4, .4), vrr(-.1, .6), vrr(-.4, .4), vrr(.25, .6), .05, 2.6, 1.1, .2, { drag: 1.5, rise: .6 }); }
  }
  for (let i = STUCK.length - 1; i >= 0; i--) {
    const s = STUCK[i]; s.life -= dt; if (s.life <= 0) { swapRemove(STUCK, i); continue; }
    if (!s.heavy && s.life > 1.4 && vrnd() < dt * 5) fxPart(s.x, s.y + .1, s.z, vrr(-.1, .1), vrr(.4, .9), vrr(-.1, .1), .6, .045, 2.4, 1, .2, { drag: .5, wob: 1 });
  }
  for (const s of G.shells) {
    if (s.sm === undefined) s.sm = 0;
    s.sm += dt * 30; while (s.sm > 1) { s.sm -= 1; fxSmoke(s.x, s.y, s.z, vrr(-.1, .1), vrr(0, .2), vrr(-.1, .1), vrr(.5, .9), .16, .3, .26, .25, .25, .32, { drag: 1 }); if (vrnd() < .5) fxPart(s.x, s.y, s.z, vrr(-.5, .5), vrr(-.2, .5), vrr(-.5, .5), .4, .05, 2.5, 1.1, .2, { grav: 2 }); }
  }
}
function drawProjectiles() {
  for (const a of G.arrows) {
    if (a.heavy) {
      KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz, 1.85, 1.85, 2.35), 0, [.85, .92, 1.15]);
      const hx = a.x + a.dx * .55, hy = a.y + a.dy * .55, hz = a.z + a.dz * .55;
      FX.segs.push(hx, hy, hz, .085, hx - a.dx * 1.9, hy - a.dy * 1.9, hz - a.dz * 1.9, .0, 2.0, 2.2, 2.6, .92);
      FX.add.push(hx, hy, hz, .45, .45, 0, 0, 2.6, 2.4, 1.8, .9, 0, 0, 0, 0);
      continue;
    }
    KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz), 0, null);
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    FX.segs.push(hx, hy, hz, .055, hx - a.dx * .95, hy - a.dy * .95, hz - a.dz * .95, .0, 2.6, 1.05, .25, .85);
    FX.add.push(hx, hy, hz, .3, .3, 0, 0, 3.6, 1.9, .5, 1, 0, 0, 0, 0); FX.add.push(hx, hy, hz, 1.0, 1.0, 0, 0, 1, .45, .12, .22, 2, 0, 0, 0);
  }
  for (const s of STUCK) {
    const sy = s.y - Math.max(0, .5 - s.life) * .5;
    if (s.heavy) { KIT.arrow.put(arrowMatrix(s.x, sy, s.z, s.dx, s.dy, s.dz, 1.8, 1.8, 2.2), 0, [.85, .92, 1.15]); continue; }
    KIT.arrow.put(arrowMatrix(s.x, sy, s.z, s.dx, s.dy, s.dz), 0, null);
    if (s.life > 1.4) FX.add.push(s.x - s.dx * .25, s.y - s.dy * .25 + .04, s.z - s.dz * .25, .2, .2, 0, 0, 3, 1.4, .3, Math.min(1, s.life - 1.4), 0, 0, 0, 0);
  }
  for (const s of G.shells) {
    _tm.compose(_tv.set(s.x, s.y, s.z), _tq.setFromAxisAngle(_tz, s.t * 9), _ts.set(1, 1, 1)); KIT.shell.put(_tm, 0, null);
    FX.add.push(s.x, s.y + .1, s.z, .3, .3, 0, 0, 3.2, 1.5, .3, 1, 0, 0, 0, 0);
  }
}

// 怪物與步兵表現：外觀（rig/eyeAt/dress/fx/cast）、trait 視覺、死亡樣式。
const SKEL_EYE = [.058, .185, .152, .07], OGRE_EYE = [.055, .125, .15, .06], BUG_EYE = [.05, .055, .19, .035];
function rigGear(kit, spec, gear) {
  const ks = Object.keys(gear);
  return m => { for (const k of ks) m[k] = k === 'weapon' || k === 'shield' ? KIT.item[gear[k]] : gear[k]; return rigHuman(KIT[kit], SPEC[spec], m); };
}
function torchOn(m, size, embers, glow, lI) { m.torch = true; m.flame = addFlame({ x: 0, y: -50, z: 0, size, embers, glow }); m.lI = lI; }
function wispFx(m, t, tw) { const k = m.tint || [1, 1, 1]; FX.add.push(m.x, m.y, m.z, .26, .26, 0, 0, k[0] * 2.2, k[1] * 2.2, k[2] * 2.2, tw, 0, 0, 0, 0); FX.add.push(m.x, m.y, m.z, 1.5, 1.5, 0, 0, k[0] * .5, k[1] * .5, k[2] * .5, .5 * tw, 2, 0, 0, 0); m.lx = m.x; m.ly = m.y; m.lz = m.z; }
function wispStep(m) { const k = m.tint || [1, 1, 1]; if (vrnd() < .3) fxPart(m.x + vrr(-.05, .05), m.y + vrr(-.05, .05), m.z + vrr(-.05, .05), -m.vx * .2, vrr(-.2, .2), -m.vz * .2, vrr(.3, .6), .05, k[0] * 1.6, k[1] * 1.6, k[2] * 1.6, { drag: 1 }); }
function magmaFx(m) { if (vrnd() < (m.rage ? .5 : .12)) fxPart(m.x + vrr(-.7, .7), m.y + vrr(.6, 3), m.z + vrr(-.7, .7), vrr(-.3, .3), vrr(.6, 1.8), vrr(-.3, .3), vrr(.6, 1.2), vrr(.05, .08), 2.6, .9, .15, { drag: .3, wob: 1, rise: .3 }); }

const MON_VIS = {
  skel: { rig: rigGear('skel', 'skel', { weapon: 'sword', shamble: true }), eyeAt: SKEL_EYE, dress(m) { if (vrnd() < .26) torchOn(m, .36, .45, .8, 30); m.tint = vrnd() < .3 ? [.9, .86, .74] : null; } },
  rat: { rig: rigRat, eyeAt: [.05, .03, .42, .05] },
  slime: { rig: rigSlime, eyeAt: [.13, .2, .44, .08] },
  slimelet: { rig: rigSlime, eyeAt: [.13, .2, .44, .08] },
  knight: { rig: rigGear('skel', 'skel', { weapon: 'sword', wScale: 1.2, shield: 'shieldR', helm: true, plate: true }), eyeAt: SKEL_EYE },
  bat: { rig: m => rigBat(m), eyeAt: [.04, .03, .16, .05] },
  ghoul: { rig: rigGear('ogre', 'ogre', { claw: true }), eyeAt: OGRE_EYE },
  spider: { rig: rigSpider, eyeAt: BUG_EYE },
  scarab: { rig: rigSpider, eyeAt: BUG_EYE },
  wolf: { rig: rigWolf, eyeAt: [.05, .27, .63, .04] },
  bomber: { rig: rigGear('skel', 'skel', { keg: true }), eyeAt: SKEL_EYE, dress(m) { torchOn(m, .3, .7, .7, 26); } },
  wraith: { rig: rigWraith, eyeAt: [.045, 1.04, .17, .055] },
  toad: { rig: rigToad, eyeAt: [.125, .345, .285, .035] },
  wisp: { rig: rigWisp, eyeAt: null, fx: wispFx, step: wispStep },
  drummer: { rig: rigGear('skel', 'skel', { weapon: 'stick', drum: true, standard: true }), eyeAt: SKEL_EYE },
  gargoyle: { rig: m => rigBat(m, KIT.garg, .1, .06), eyeAt: [.045, .15, .28, .045] },
  necro: { rig: rigGear('skel', 'skel', { weapon: 'staff', staff: true, hood: true, robe: true }), eyeAt: SKEL_EYE, cast: [.4, 1.6, .6] },
  mummy: { rig: rigGear('skel', 'skel', { shamble: true, wraps: true }), eyeAt: SKEL_EYE },
  brute: { rig: rigGear('ogre', 'ogre', { weapon: 'club', wScale: 1.1, heavy: true }), eyeAt: OGRE_EYE },
  golem: { rig: rigGear('golem', 'golem', { heavy: true }), eyeAt: [.04, .1, .17, .05] },
  brood: { rig: rigSpider, eyeAt: [.05, .055, .19, .022] },
  giant: { rig: rigGear('giant', 'skel', { weapon: 'greatsword', wScale: 1.1, heavy: true }), eyeAt: [.058, .185, .152, .075] },
  ogre: { rig: rigGear('ogre', 'ogre', { weapon: 'club', wScale: 1.2, heavy: true }), eyeAt: OGRE_EYE },
  jotun: { rig: rigGear('ogre', 'ogre', { weapon: 'iceclub', wScale: 1.3, heavy: true }), eyeAt: OGRE_EYE },
  queen: { rig: rigSpider, eyeAt: [.05, .055, .19, .016], cast: [1.2, .5, 1.6] },
  colossus: { rig: rigGear('golem', 'golem', { heavy: true }), eyeAt: [.04, .1, .17, .05], step: magmaFx },
  king: { rig: rigGear('giant', 'skel', { weapon: 'khopesh', wScale: 1.25, heavy: true, crown: true, wraps: true }), eyeAt: [.058, .185, .152, .075], cast: [.4, 1.5, 1.3] },
  revenant: { rig: rigRevenant, eyeAt: [.048, .18, .145, .07] },
  banshee: { rig: rigBanshee, eyeAt: [.044, .9, .158, .055] },
  frosthound: { rig: rigFrosthound, eyeAt: [.06, .14, .7, .048] },
  rimeguard: { rig: rigRimeguard, eyeAt: [.052, .17, .148, .062] },
  plaguebearer: { rig: rigPlaguebearer, eyeAt: [.055, .12, .218, .055], step(m) { if (vrnd() < .18) fxPart(m.x + vrr(-.22, .22), m.y + 1.05, m.z + vrr(-.22, .22), vrr(-.12, .12), vrr(.35, .85), vrr(-.12, .12), .45, .05, .55, 2.2, .35, { drag: .8 }); } },
  marshfly: { rig: rigMarshfly, eyeAt: [.068, .045, .295, .045] },
  cinderknight: { rig: rigCinderknight, eyeAt: [.052, .15, .165, .068], step(m) { if (vrnd() < .32) fxPart(m.x + vrr(-.16, .16), m.y + 1.48, m.z + vrr(-.16, .16), vrr(-.18, .18), vrr(.5, 1.3), vrr(-.18, .18), .38, .048, 2.8, 1.1, .2, { drag: .6 }); if (vrnd() < .18) fxSmoke(m.x + vrr(-.15, .15), m.y + 1.45, m.z + vrr(-.15, .15), vrr(-.12, .12), vrr(.4, .9), vrr(-.12, .12), vrr(.55, .95), .24, .46, .22, .18, .18, .42, { drag: 1.2, rise: .25 }); } },
  ashdrake: { rig: rigAshdrake, eyeAt: [.052, .34, .72, .05], step(m) { if (vrnd() < (m.rage ? .45 : .14)) fxPart(m.x + vrr(-.25, .25), m.y + vrr(-.1, .2), m.z + vrr(-.25, .25), vrr(-.2, .2), vrr(.2, .8), vrr(-.2, .2), .45, .05, 2.8, .9, .18, { drag: .4 }); } },
  sandwurm: { rig: rigSandwurm, eyeAt: [.135, .33, .12, .038] },
  anubis: { rig: rigAnubis, eyeAt: [.052, .2, .138, .055], cast: [1.6, 1.3, .35] },
};
const TRAIT_LOOK = {
  ghost(m, t) { const sc = m.scale, a = m.eth ? .5 + .2 * Math.sin(t * 23) : .16; FX.add.push(m.x, m.y + .75 * sc, m.z, 2.3 * sc, 2.6 * sc, 0, 0, .25, .55, 1.2, a, 2, 0, 0, 0); },
  summon(m) { if (m.cast > 0) { const g = (MON_VIS[m.type] && MON_VIS[m.type].cast) || [.4, 1.6, .6], sc = m.scale; FX.add.push(m.x, m.y + m.hitH * 1.6, m.z, 3.2 * m.cast * sc, 3.2 * m.cast * sc, 0, 0, g[0], g[1], g[2], .28 * m.cast, 2, 0, 0, 0); } },
  shield(m, t) {
    if (!(m.sh > 0)) return;
    const sc = m.scale, f = sat(m.sh / (m.maxSh || 1)), p = .85 + .15 * Math.sin(t * 6 + m.lseed), cy = m.y + (m.hitH || .7) * .95;
    const sd = (m.ex && m.ex.shield) || m.def.shield, ice = sd && sd.weak === 'arrow', r = ice ? .45 : 1.35, g = ice ? 1.15 : 1.05, b = ice ? 2.1 : .42;
    FX.add.push(m.x, cy, m.z, 2.2 * sc, 2.4 * sc, 0, 0, r, g, b, (.55 + .35 * f) * p, 4, 0, .44, 0);
    FX.add.push(m.x, cy, m.z, 1.9 * sc, 2.2 * sc, 0, 0, r * .55, g * .55, b * .55, (.18 + .16 * f) * p, 2, 0, 0, 0);
  },
  enrage(m, t) {
    if (!m.rage) return;
    const sc = m.scale, p = .8 + .2 * Math.sin(t * 14 + m.lseed), cy = m.y + (m.hitH || .8) * .85;
    FX.add.push(m.x, cy, m.z, 2.2 * sc, 2.4 * sc, 0, 0, 2.2, .45, .15, .32 * p, 2, 0, 0, 0);
    FX.add.push(m.x, m.y + .14, m.z, 2.0 * sc, -2.0 * sc, 0, 0, 2.3, .55, .16, .6 * p, 4, 0, .42, 1);
  },
  hex(m, t) { const sc = m.scale; FX.add.push(m.x, m.y + .7 * sc, m.z, 2.2 * sc, 2.4 * sc, 0, 0, .75, .35, 1.45, .24 + .08 * Math.sin(t * 9 + m.lseed), 2, 0, 0, 0); },
  burrow(m, t) {
    if (!m.burrowed) return;
    FX.add.push(m.x, m.y + .18, m.z, 2.1 * m.scale, -2.1 * m.scale, 0, 0, 1.6, 1.2, .55, .7 + .15 * Math.sin(t * 14), 4, 0, .35, 1);
    FX.add.push(m.x, m.y + .16, m.z, 1.5 * m.scale, -1.5 * m.scale, 0, 0, 1.0, .75, .35, .35, 2, 0, 0, 1);
  },
  revive(m, t) { if (m.downT > 0) FX.add.push(m.x, m.y + .22, m.z, 1.8 * m.scale, 1.8 * m.scale, 0, 0, 1.4, .28, .18, .28 + .14 * Math.sin(t * 12), 2, 0, 0, 0); },
  charge(m) { if (m.chg > 0) FX.add.push(m.x, m.y + .38 * m.scale, m.z, 2.0 * m.scale, 1.5 * m.scale, 0, 0, .55, 1.2, 2.3, .38, 2, 0, 0, 0); },
};
const DEATHS = {
  bones(m, kind, ix, iz, up) { shatter(e => rigMonster(e), m, [ix, 1.2 * up, iz], { spread: kind === 'blast' ? 2.6 : 1.5, up }); sfx('boneRattle', m.x, m.z, .8, vrnd()); fxDust(m.x, m.y + .1, m.z, 3, .6, { a: .35 }); },
  fur(m, kind, ix, iz, up) { shatter(e => rigMonster(e), m, [ix, 2.2 * up, iz], { spread: 1.2, life: .6 }); sfx('ratSqueal', m.x, m.z, .55, vrnd()); fxDust(m.x, m.y + .1, m.z, 2, .4, { a: .3 }); },
  bat(m, kind, ix, iz) { shatter(e => rigMonster(e), m, [ix + m.vx * .5, .5, iz + m.vz * .5], { spread: 1.0, life: .7 }); sfx('batScreech', m.x, m.z, .6, vrnd()); },
  flesh(m, kind, ix, iz, up) { const sc = m.scale; shatter(e => rigMonster(e), m, [ix, 1.6 * up, iz], { spread: 1.5, life: .7, up }); sfx('squelch', m.x, m.z, .7, .5); fxDust(m.x, m.y + .1, m.z, 3 + Math.round(sc * 2), .5 * sc + .3, { a: .35 }); FX.decals.add(G.B.heightAt, m.x, m.z, .5 * sc + .3, .03, .012, .012, .6, 16); },
  bug(m, kind, ix, iz, up) { const sc = m.scale; shatter(e => rigMonster(e), m, [ix, 1.8 * up, iz], { spread: 1.6, life: .55 }); sfx('squelch', m.x, m.z, .5, .9); FX.decals.add(G.B.heightAt, m.x, m.z, .35 * sc + .15, .02, .03, .012, .6, 14); for (let i = 0; i < 3; i++) fxSmoke(m.x, m.y + .15, m.z, vrr(-1, 1), vrr(.4, 1), vrr(-1, 1), vrr(.3, .6), .25 * sc, .4, .14, .22, .1, .45, { drag: 3 }); },
  rock(m, kind, ix, iz, up) {
    const sc = m.scale; shatter(e => rigMonster(e), m, [ix + m.vx * .4, 1.4 * up, iz + m.vz * .4], { spread: 1.8, life: .9 }); sfx('hammer', m.x, m.z, 1, vrnd()); fxDust(m.x, m.y + .2, m.z, 6 + Math.round(sc * 3), .7 * sc, { speed: 2.4 });
    for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(m.x + vrr(-.3, .3) * sc, m.y + vrr(.2, 1) * sc, m.z + vrr(-.3, .3) * sc), _tq.identity(), _ts.setScalar(vrr(.6, 1.2))); addDebris(KIT.rubble, _tm, m.tint, vrr(-2.5, 2.5) + ix, vrr(2, 4.5), vrr(-2.5, 2.5) + iz, vrr(3, 9), vrr(2.5, 4)); }
  },
  ghost(m, kind, ix, iz) { shatter(e => rigMonster(e), m, [ix * .4, 2.2, iz * .4], { spread: .8, life: .45 }); sfx('batScreech', m.x, m.z, .45, .1); fxTimed(5, m.x, m.y + .8, m.z, 2.4, 2.4, .5, 1.1, 2.2, .9, .3); for (let i = 0; i < 6; i++) fxSmoke(m.x + vrr(-.2, .2), m.y + vrr(.2, 1.2), m.z + vrr(-.2, .2), vrr(-.5, .5), vrr(.6, 1.6), vrr(-.5, .5), vrr(.6, 1.1), .4, .7, .3, .42, .6, .4, { drag: 1.5, rise: .3 }); },
  wisp(m) { const c = m.tint || [1, 1, 1]; fxTimed(5, m.x, m.y, m.z, 1.5, 1.5, c[0] * 2, c[1] * 2, c[2] * 2, .9, .22); fxSparks(m.x, m.y, m.z, 7, 3.2, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4, { size: .05, grav: 2 }); sfx('ignite', m.x, m.z, .35, vrnd()); },
  goo(m, kind, ix, iz) {
    const sc = m.scale, big = m.def.scale >= 1, n = big ? 14 : 7;
    for (let i = 0; i < n; i++) { _tm.compose(_tv.set(m.x + vrr(-.2, .2) * sc, m.y + vrr(.1, .5) * sc, m.z + vrr(-.2, .2) * sc), _tq.identity(), _ts.setScalar(vrr(.8, 1.8) * sc)); addDebris(KIT.goo, _tm, null, vrr(-3, 3) + ix, vrr(2, 5.5), vrr(-3, 3) + iz, 0, 2, { goo: 1 }); }
    FX.decals.add(G.B.heightAt, m.x, m.z, .95 * sc + .2, .012, .034, .014, .75, 22);
    fxTimed(4, m.x, m.y + .08, m.z, 2.6 * sc, 2.6 * sc, .25, .8, .2, .6, .3, { ground: true });
    for (let i = 0; i < 5; i++) fxSmoke(m.x, m.y + .3, m.z, vrr(-1, 1), vrr(.5, 1.5), vrr(-1, 1), vrr(.4, .8), .35 * sc, .5, .12, .3, .12, .5, { drag: 3 });
    sfx('squelch', m.x, m.z, .8, big ? .8 : .2);
  },
};

function spawnCoinDebris(x, y, z, bounty, n) {
  const each = bounty / n;
  for (let i = 0; i < n; i++) {
    _tm.compose(_tv.set(x + vrr(-.15, .15), y + .3, z + vrr(-.15, .15)), _tq.set(vrr(-1, 1), vrr(-1, 1), vrr(-1, 1), 1).normalize(), _ts.set(1, 1, 1));
    const d = addDebris(KIT.coin, _tm, null, vrr(-1.6, 1.6), vrr(3.6, 6.2), vrr(-1.6, 1.6), vrr(8, 16), 3, { coin: vrr(.5, .8), bounce: .5 });
    if (d) d.value = each; else UI.goldShown += each;
  }
}
function rigMonster(m) { return MON_VIS[m.type].rig(m); }
function drawMonster(m, t) {
  const b = MON_VIS[m.type], M = b.rig(m), ey = b.eyeAt, c = m.def.eye, sc = m.scale, tw = .8 + .2 * Math.sin(t * 9 + m.lseed * 7);
  if (ey && !m.burrowed && !(m.downT > 0)) {
    for (const sg of [-1, 1]) { _tv.set(sg * ey[0], ey[1], ey[2]).applyMatrix4(M); FX.add.push(_tv.x, _tv.y, _tv.z, ey[3] * sc * 1.5, ey[3] * sc * 1.5, 0, 0, c[0], c[1], c[2], tw, 0, 0, 0, 0); }
    _tv.set(0, ey[1], ey[2]).applyMatrix4(M); FX.add.push(_tv.x, _tv.y, _tv.z, ey[3] * sc * 9, ey[3] * sc * 9, 0, 0, c[0] * .3, c[1] * .3, c[2] * .3, .5 * tw, 2, 0, 0, 0);
  }
  if (b.fx) b.fx(m, t, tw);
  for (const k of m.def.traits) { const fn = TRAIT_LOOK[k]; if (fn) fn(m, t, tw); }
  if (m.xt) for (const k of m.xt) { const fn = TRAIT_LOOK[k]; if (fn) fn(m, t, tw); }
  if (m.torch && m.flame) { const p = RIGOUT.torch; m.flame.x = p.x; m.flame.y = p.y; m.flame.z = p.z; m.lx = p.x; m.ly = p.y + .2; m.lz = p.z; }
  if ((m.vis || m.fly) && !(m.downT > 0)) G.hbars.push({ x: m.x, y: m.y + m.def.top * sc / m.def.scale + .22, z: m.z, f: sat(m.hp / m.maxHp), boss: !!m.def.boss, man: false, name: m.def.boss ? m.def.name : null });
}
function drawFootman(f) {
  f.weapon = KIT.item.blade; f.shield = f.torch ? null : KIT.item.shieldH; f.wScale = 1;
  rigHuman(KIT.foot, SPEC.foot, f);
  if (f.torch && f.flame) { const p = RIGOUT.torch; f.flame.x = p.x; f.flame.y = p.y; f.flame.z = p.z; f.lx = p.x; f.ly = p.y + .2; f.lz = p.z; }
  if (f.hp < f.maxHp) G.hbars.push({ x: f.x, y: f.y + 1.55 * f.scale, z: f.z, f: sat(f.hp / f.maxHp), boss: false, man: true });
}
function presentMonsters(dt) {
  for (const m of G.mons) {
    if (m.dead) continue;
    if (m.dying > 0 && vrnd() < dt * 14) fxDust(m.x + vrr(-.8, .8), m.y + vrr(.4, 2.6), m.z + vrr(-.8, .8), 1, .7, { a: .4 });
    const b = MON_VIS[m.type]; if (b && b.step) b.step(m);
    if (m.eth && vrnd() < .3) fxPart(m.x + vrr(-.25, .25), m.y + vrr(.1, 1.3), m.z + vrr(-.25, .25), 0, vrr(.3, .9), 0, vrr(.3, .6), .05, .5, 1.0, 2.0, { drag: .5 });
    if (m.slowT > 0 && vrnd() < .2) { const a = vrnd() * TAU; fxBolt([m.x, m.y + m.hitH, m.z], [m.x + Math.cos(a) * m.rad * 1.4, m.y + m.hitH + vrr(-.3, .4), m.z + Math.sin(a) * m.rad * 1.4], .08, [.4, .65, 1.3], .028); }
    if (m.burrowed && vrnd() < dt * 36) fxDust(m.x + vrr(-.28, .28), m.y + .08, m.z + vrr(-.28, .28), 2, .72, { speed: 1.4, a: .68, c: [.72, .58, .38] });
    if (m.chg > 0) {
      if (vrnd() < dt * 26) fxDust(m.x + vrr(-.15, .15), m.y + .06, m.z + vrr(-.15, .15), 1, .48, { speed: 1.5, c: [.72, .86, 1], a: .55 });
      if (vrnd() < dt * 16) fxPart(m.x + vrr(-.2, .2), m.y + .26, m.z + vrr(-.2, .2), vrr(-.3, .3), vrr(.3, .9), vrr(-.3, .3), .32, .048, .85, 1.5, 2.6, { drag: 1 });
    }
    if (m.downT > 0 && vrnd() < dt * 12) fxSmoke(m.x + vrr(-.25, .25), m.y + .15, m.z + vrr(-.25, .25), vrr(-.2, .2), vrr(.3, .8), vrr(-.2, .2), vrr(.5, .9), .28, .5, .45, .12, .1, .45, { drag: 1.5, rise: .25 });
    if (m.rage && vrnd() < dt * 22) fxPart(m.x + vrr(-.45, .45) * (m.scale * .42), m.y + vrr(.3, (m.hitH || 1) * 1.4), m.z + vrr(-.45, .45) * (m.scale * .42), vrr(-.3, .3), vrr(.7, 1.9), vrr(-.3, .3), vrr(.45, .85), vrr(.05, .085), 2.8, .7, .15, { drag: .4, rise: .3 });
    if (m.ex && m.ex.stormShield && m.maxSh > 0 && envIs('sand') && G.env.on && vrnd() < dt * 18) fxPart(m.x + vrr(-.8, .8), m.y + vrr(.4, m.hitH * 1.3), m.z + vrr(-.8, .8), vrr(-.25, .25), vrr(.5, 1.4), vrr(-.25, .25), vrr(.4, .8), vrr(.055, .09), 2.2, 1.65, .55, { drag: .6, rise: .25 });
  }
}

function activateBoard(B, lit) {
  B.flames = [];
  const b = B.beacon;
  B.beaconFlame = addFlame({ x: b.x, y: b.y - .12, z: b.z, size: 2.3, layers: 3, embers: 2.6, glow: 1.1, smoke: 5, on: lit ? 1 : 0 }); B.flames.push(B.beaconFlame);
  for (const f of B.fires) B.flames.push(addFlame(Object.assign({ x: f.x, y: f.y, z: f.z, size: f.size, embers: .5, glow: .8, on: lit ? 1 : 0 }, f.fx)));
  LT.beaconPos = b; LT.beaconOn = lit ? 1 : 0; LT.beaconLevel = 1; LT.envSrc = B.env.slice(0, LT.env.length); LT.envK = lit ? 1 : 0; setBiomeLook(B, lit);
  FX.groundAt = B.heightAt;
}

function presentPhase(dt) {
  const B = G.B, t = G.phaseT;
  updateBiomeLook(dt);
  LT.envK = damp(LT.envK, G.phase === 'crumble' || (G.phase === 'title' && !TITLE.lit) ? 0 : (G.phase === 'rise' && t < 2.4 ? 0 : 1), 2, dt);
  LT.beaconMul = damp(LT.beaconMul, B.bio.beacon || 1, 2, dt);
  const want = G.phase === 'defeat' ? 0 : (G.phase === 'rise' ? (B.lit ? 1 : 0) : G.phase === 'title' ? (TITLE.lit ? 1 : 0) : 1);
  LT.beaconOn = damp(LT.beaconOn, want, want ? 3 : 1.6, dt);
  LT.beaconLevel = damp(LT.beaconLevel, G.lives / G.maxLives, 3, dt);
  if (B.beaconFlame) { const f = B.beaconFlame, lv = LT.beaconLevel; f.on = LT.beaconOn; f.size = 2.35 * (.42 + .58 * lv) * (1 - .32 * LT.beaconGutter); f.embers = 1 + 2 * lv + 6 * LT.beaconGutter; }
  if (B.flames) for (let i = 1; i < B.flames.length; i++) B.flames[i].on = LT.beaconOn;
  if (G.phase === 'defeat') {
    dimTowers(dt);
  } else if (G.phase === 'crumble') {
    for (const p of B.pieces) {
      const u = t - p.delay;
      if (u < 0) { p.mesh.position.set(p.cx + vrr(-.03, .03) * sat(t * 2), p.cy, p.cz + vrr(-.03, .03) * sat(t * 2)); continue; }
      const y = p.cy - 9 * u * u - u * 1.2; p.mesh.position.set(p.cx, y, p.cz); p.mesh.rotation.set(p.spin.x * u * .5, p.spin.y * u * .25, p.spin.z * u * .5);
      if (!p.dusted) { p.dusted = true; fxDust(p.cx, 0, p.cz, 5, 2.2, { speed: 2.5, life: 1.4 }); FX.shake = Math.min(1, FX.shake + .12); }
      if (y <= -60) p.mesh.visible = false;
    }
  } else if (G.phase === 'rise') {
    for (const p of B.pieces) { const u = (t - p.delay) / (p.kind === 'chunk' ? 1.15 : .8); if (u >= 0) risePiece(p, u); }
  } else if (G.phase === 'title') presentTitle(dt);
}
function risePiece(p, u) {
  p.mesh.visible = true;
  if (u >= 1) { p.mesh.position.set(p.cx, p.cy, p.cz); p.mesh.rotation.set(0, 0, 0); if (!p.set) { p.set = true; if (p.kind !== 'chunk') { fxDust(p.cx, p.cy + .2, p.cz, 12, 2.2, { speed: 3 }); FX.shake = Math.min(1, FX.shake + .3); sfx('hammer', p.cx, p.cz, 1, .1); } } return; }
  const e = easeOut(u), k = 1 - e;
  if (p.kind === 'chunk') { p.mesh.position.set(p.cx, p.cy - 30 * k, p.cz); p.mesh.rotation.set(p.spin.x * k * .7, p.spin.y * k * .5, p.spin.z * k * .7); }
  else { const d = 1 - u * u; p.mesh.position.set(p.cx, p.cy + 16 * d, p.cz); p.mesh.rotation.set(0, 0, 0); }
}

const EV_HANDLERS = {
  stageClear: e => SAVE.onClear(e),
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
  arrowShoot(e) { sfx('bow', e.x, e.z, .6, vrnd()); },
  ballistaShoot(e) {
    fxSparks(e.x, e.y, e.z, 5, 3.2, 2.2, 2.1, 1.6, { size: .05, grav: 4 });
    fxDust(e.x, e.y, e.z, 2, .35, { speed: 1.2, a: .32 });
    sfx('ballista', e.x, e.z, .95, (e.lvl || 0) / 3);
  },
  boltHit(e) {
    const cr = !!e.crit;
    fxSparks(e.x, e.y, e.z, cr ? 12 : 7, cr ? 4.8 : 3.6, cr ? 3.2 : 2.2, cr ? 2.6 : 2.3, cr ? 1.2 : 2.6, { size: cr ? .068 : .055, grav: 5 });
    fxTimed(5, e.x, e.y, e.z, cr ? 2.0 : 1.2, cr ? 2.0 : 1.2, cr ? 3.0 : 2.0, cr ? 2.3 : 2.2, cr ? 1.0 : 2.6, .9, cr ? .22 : .14);
    if (cr) lightFlash(e.x, e.y + .2, e.z, 0xffe090, 240, .14, 10);
    sfx(cr ? 'clash' : 'arrowHit', e.x, e.z, cr ? .85 : .7, vrnd());
  },
  arrowHit(e) {
    fxSparks(e.x, e.y, e.z, 5, 3, 3, 1.5, .4, { size: .055, grav: 6 }); fxTimed(2, e.x, e.y, e.z, .9, .9, 1.6, .8, .25, .8, .12);
    sfx('arrowHit', e.x, e.z, .55, vrnd());
  },
  arrowStick(e) {
    STUCK.push({ x: e.x, y: e.y, z: e.z, dx: e.dx, dy: e.dy, dz: e.dz, life: 3.2, heavy: !!e.heavy });
    if (!e.heavy) fxSparks(e.x, e.gy + .1, e.z, 3, 2, 3, 1.5, .4, { size: .05 });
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
  monSpawn(e) {
    const m = e.m, b = MON_VIS[m.type];
    if (b && b.dress) b.dress(m);
    if (m.vis) UI.sawMonster(m.type, m);
  },
  monSeen(e) { UI.sawMonster(e.mon, e.m); },
  monRemove(e) { const m = e.m; if (m.flame) { removeFlame(m.flame); m.flame = null; } },
  monHit(e) {
    const m = e.m;
    if (e.ethMiss && vrnd() < .5) fxTimed(0, m.x + vrr(-.2, .2), m.y + m.hitH + vrr(-.2, .3), m.z + vrr(-.2, .2), .5, .5, .5, .9, 1.8, .7, .18);
    if (e.armorPing && vrnd() < .6) fxSparks(m.x, m.y + m.hitH, m.z, 3, 3, 2.4, 2.2, 1.6, { size: .05 });
  },
  monBlast(e) { fxExplosion(e.x, e.y, e.z, .62); sfx('explode', e.x, e.z, .8, vrnd()); },
  monKill(e) {
    const m = e.m, def = m.def;
    (DEATHS[def.death] || DEATHS.goo)(m, e.kind, e.dx * 2.2, e.dz * 2.2, e.kind === 'blast' ? 1.7 : 1);
    if (m.torch && m.flame) fxEmbers(m.flame.x, m.flame.y, m.flame.z, 8, .15);
    spawnCoinDebris(m.x, m.y + m.hitH * .6, m.z, e.bounty, e.coins);
  },
  bossDying(e) { sfx('roar', e.m.x, e.m.z, 1, 1); },
  bossDie(e) {
    const m = e.m;
    shatter(x => rigMonster(x), m, [0, 2.5, 0], { spread: 3.4, up: 1.5, life: 1.5, hold: .25 });
    fxDust(m.x, m.y + .2, m.z, 26, 2.4, { speed: 4.5, life: 1.6 }); fxExplosion(m.x, m.y + 1, m.z, .9); FX.shake = 1.2;
    FX.decals.add(G.B.heightAt, m.x, m.z, 2.6, .02, .017, .015, .8, 60);
    sfx('bossDie', m.x, m.z, 1.2, 1);
    spawnCoinDebris(m.x, m.y + 1.4, m.z, e.bounty, e.coins);
  },
  monLeak(e) {
    const m = e.m, B = G.B;
    LT.beaconGutter = 1; UI.hurt = 1;
    if (m.fly) { fxSparks(m.x, m.y, m.z, 14, 5, 3, 1.4, .4); fxSmoke(m.x, m.y, m.z, 0, 1, 0, 1.2, .5, .8, .2, .2, .2, .6); }
    else { for (let i = 0; i < 6; i++) fxSmoke(m.x + vrr(-.3, .3), m.y + vrr(.2, 1), m.z + vrr(-.3, .3), vrr(-.4, .4), vrr(.2, .8), vrr(-.4, .4), vrr(.6, 1.2), .5, .7, .05, .05, .07, .7, { drag: 2 }); }
    fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 26, .5);
    sfx('leak', B.gate.x, B.gate.z, 1);
  },
  auraBeat(e) { const m = e.m; fxTimed(4, m.x, m.y + .08, m.z, e.r * 1.5, e.r * 1.5, 1.4, .5, .2, .22, .5, { ground: true }); },
  summon(e) {
    const m = e.m; sfx('ignite', m.x, m.z, .7, .3);
    for (const q of e.kids) { fxTimed(4, q.x, q.y + .08, q.z, 1.8, 1.8, .4, 1.6, .7, .6, .5, { ground: true }); fxDust(q.x, q.y + .1, q.z, 4, .6, { a: .4, c: [.2, .34, .24] }); }
  },
  stomp(e) {
    const m = e.m;
    FX.shake = Math.min(1.2, FX.shake + .8); sfx('bossStep', m.x, m.z, 1.2, 1); sfx('roar', m.x, m.z, .6, .4);
    fxTimed(4, m.x, m.y + .08, m.z, e.r * 2, e.r * 2, .6, 1.2, 2.2, .8, .7, { ground: true });
    fxDust(m.x, m.y + .1, m.z, 16, 1.8, { speed: 4, c: [.6, .7, .85] }); lightFlash(m.x, m.y + 1.5, m.z, 0x8fc8ff, 300, .5, 16);
    for (const tw of e.stunned) fxTimed(5, tw.x, tw.y + 2, tw.z, 3, 3, .6, 1.2, 2.4, .9, .3);
  },
  enrage(e) { const m = e.m; sfx('roar', m.x, m.z, 1, .9); fxEmbers(m.x, m.y + 2, m.z, 40, 1.2); FX.shake = Math.min(1.2, FX.shake + .6); },
  bossAttack(e) { sfx('roar', e.m.x, e.m.z, .5, .7); },
  bossStep(e) {
    const m = e.m;
    fxDust(e.x, e.y, e.z, 7, 1.0, { speed: 2.2 }); FX.shake = Math.min(1.1, FX.shake + .4);
    sfx('bossStep', m.x, m.z, 1, .6); FX.decals.add(G.B.heightAt, e.x, e.z, .55, .02, .017, .015, .5, 9);
  },
  strike(e) {
    const { a, b, byMan, big, dx, dz, l } = e, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const my = a.y + (byMan ? .85 : (a.hitH || .7) * (big ? .6 : 1)) + .1;
    const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), ux = -se * Math.sin(CAM.yaw), uz = -se * Math.cos(CAM.yaw);
    const rot = Math.atan2(dx * ux + dz * uz, dx * rx + dz * rz);
    const blade = byMan || (a.def && a.def.blade) || big;
    if (blade) fxTimed(7, mx, my, mz, big ? 4.2 : 1.55, big ? 4.2 : 1.55, byMan ? 2.2 : 2.0, byMan ? 2.2 : 1.7, byMan ? 2.4 : 1.3, .9, .2, { rot });
    if (byMan) {
      const metal = !!b.def.armor || (b.def.death === 'bones' && vrnd() < .4);
      fxSparks(b.x - dx / l * b.rad, my, b.z - dz / l * b.rad, metal ? 7 : 3, 3.6, 3, 2.3, 1.2, { size: .055, grav: 7 });
      sfx(metal ? 'clash' : 'slash', mx, mz, .7, vrnd());
    } else {
      if (big) { fxDust(b.x, b.y + .1, b.z, 10, 1.4, { speed: 3 }); FX.shake = Math.min(1.2, FX.shake + .5); sfx('bossStep', b.x, b.z, 1, 1); fxTimed(4, b.x, b.y + .08, b.z, 4.5, 4.5, 1.2, .9, .6, .5, .35, { ground: true }); }
      for (const f of e.hits) {
        if (!f.torch && vrnd() < .65) { fxSparks(f.x - dx / l * .2, my, f.z - dz / l * .2, 5, 3.2, 3, 2.3, 1.3, { size: .055, grav: 7 }); if (f === b) sfx('clash', mx, mz, .6, vrnd()); }
        else if (f === b) sfx('slash', mx, mz, .55, vrnd());
      }
    }
  },
  manSpawn(e) { const f = e.f; f.lseed = vrnd() * 9; if (f.torch) f.flame = addFlame({ x: e.door.x, y: -50, z: e.door.z, size: .34, embers: .45, glow: .8 }); },
  manDie(e) {
    const f = e.f;
    if (f.flame) { fxEmbers(f.flame.x, f.flame.y, f.flame.z, 6, .1); removeFlame(f.flame); f.flame = null; }
    f.weapon = KIT.item.blade; if (!f.torch) f.shield = KIT.item.shieldH;
    shatter(x => rigHuman(KIT.foot, SPEC.foot, x), f, [e.dx * 1.6, .8, e.dz * 1.6], { spread: .9, life: .8 });
    fxDust(f.x, f.y + .1, f.z, 3, .5, { a: .35 }); sfx('footmanDie', f.x, f.z, .8);
  },
  manLeave(e) { const f = e.f; if (f.flame) { removeFlame(f.flame); f.flame = null; } fxDust(f.x, f.y + .3, f.z, 4, .6); },
  wave(e) {
    try { if (G.mode === 'endless' && e.best) localStorage.setItem('cinderwatch.best', '' + e.best); } catch (err) {}
    sfx(e.boss ? 'hornBoss' : 'horn', e.x, e.z, 1.1);
    if (e.caves && e.caves.length > 1) {
      const B = G.B, cols = [[3.0, 1.45, .35], [.55, 2.1, 3.0]];
      for (let ci = 0; ci < e.caves.length; ci++) {
        const cv = e.caves[ci], rt = B.paths.find(r => r.caveIdx === ci) || B.paths[0], c = cols[ci % cols.length];
        const ox = rt.tx[0], oz = rt.tz[0];
        fxTimed(4, cv.x + ox * 1.9, cv.y + .14, cv.z + oz * 1.9, 6.2, -6.2, c[0], c[1], c[2], .9, .95, { ground: true });
        fxTimed(5, cv.x + ox * .8, cv.y + 1.4, cv.z + oz * .8, 4.0, 4.0, c[0], c[1], c[2], .85, .55);
        if (ci > 0) CAVE_HORNS.push({ t: e.boss ? 1.6 : 1.1, x: cv.x, z: cv.z, boss: e.boss });
      }
    }
    const label = G.mode === 'campaign' ? `Wave ${G.k}/${G.maxK}` : 'Wave ' + e.num;
    UI.banner(e.boss ? label + ' · ' + e.bossName + (e.bossTag ? ' (' + e.bossTag + ')' : '') : label, e.boss ? 3.6 : 2.2, e.boss);
  },
  spell(e) {
    const fr = e.kind === 'frost';
    for (const p of e.pts.slice(0, 24)) { if (fr) { fxDust(p[0], p[1] + .2, p[2], 5, .9, { speed: 2.2, c: [.62, .82, 1], a: .6 }); fxSparks(p[0], p[1] + .6, p[2], 8, 3, 1.2, 2, 3.2, { size: .06 }); } else fxExplosion(p[0], p[1], p[2], .5); }
    sfx(fr ? 'zap' : 'explode', CAM.x, CAM.z, 1.2, .2); FX.shake = Math.min(1.2, FX.shake + (fr ? .25 : .6));
  },
  goldSpend(e) {
    UI.goldShown = Math.min(UI.goldShown, e.gold);
    UI.ping(e.x, e.y, e.z, e.byPlayer);
  },
  phase(e) {
    if (e.phase === 'clear') { UI.banner('The pass holds', 3.2, false); UI.closeMenu(); }
    else if (e.phase === 'defeat') {
      const b = e.B.beacon;
      UI.banner('The beacon is out', 4.2, true); UI.closeMenu();
      sfx('beaconOut', b.x, b.z, 1.2); fxEmbers(b.x, b.y, b.z, 60, .8);
      for (let i = 0; i < 14; i++) fxSmoke(b.x + vrr(-.4, .4), b.y + vrr(0, 1), b.z + vrr(-.4, .4), vrr(-.3, .3), vrr(.8, 2), vrr(-.3, .3), vrr(2, 4), 1, 2, .2, .2, .22, .6, { drag: .5, rise: .2 });
    } else if (e.phase === 'crumble') {
      PATH_PREV.t = 99; CAVE_GLOW.fill(0); CAVE_HORNS.length = 0;
      const B = e.B;
      for (const m of e.mons) { shatter(x => rigMonster(x), m, [0, 1, 0], { spread: 1.2, life: 1 }); if (m.flame) { removeFlame(m.flame); m.flame = null; } }
      for (const f of e.men) { f.weapon = KIT.item.blade; shatter(x => rigHuman(KIT.foot, SPEC.foot, x), f, [0, 1, 0], { spread: 1, life: 1 }); if (f.flame) { removeFlame(f.flame); f.flame = null; } }
      clearStuck();
      for (const t of e.towers) {
        let best = null, bd = 1e9; for (const p of B.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, t.x, t.z); if (d < bd) { bd = d; best = p; } }
        presentCrumbleTower(t, best);
      }
      if (B.flames) { for (const f of B.flames) removeFlame(f); B.flames.length = 0; }
      for (const p of B.pieces) { p.t = 0; p.dusted = false; p.vy = 0; }
      FX.groundAt = () => -500; clearFX(); setBoardCasting(B, true);
      sfx('crumble', 0, 0, 1.3); FX.shake = 1.2;
    } else if (e.phase === 'gen') {
      GEN_VIS.active = true; GEN_VIS.t = 0; GEN_VIS.p = 0; GEN_VIS.shown = false; GEN_VIS.fade = 0;
      R.genCap = false; R.genBlur = 0;
    } else if (e.phase === 'rise') {
      GEN_VIS.active = false; GEN_VIS.p = 1;
      if (e.prevB) { for (const t of e.prevTowers) disposeTowerVis(t); clearDebris(); disposeBoard(e.prevB); }
      LT.emitters.length = 0; LT.spotTimer = 0; LT.towerTimer = 0;
      for (const s of LT.spots) { s.owner = s.want = null; s.fade = 0; s.l.intensity = 0; }
      for (const s of LT.tSlots) { s.owner = s.want = null; s.fade = 0; s.l.intensity = 0; }
      const B = e.B;
      R.scene.add(B.group); activateBoard(B, false); setBoardCasting(B, true);
      for (const p of B.pieces) { p.t = 0; p.set = false; p.mesh.visible = false; }
      sfx('rise', 0, 0, 1.2); if (!G.toTitle) UI.banner(B.bio.name, 3.6, false);
    } else if (e.phase === 'ignite') {
      const b = e.B.beacon;
      sfx('ignite', b.x, b.z, 1.3, 1); lightFlash(b.x, b.y + 1, b.z, 0xffa050, 2600, .7, 60); fxEmbers(b.x, b.y, b.z, 50, .6); FX.shake = .5;
    } else if (e.phase === 'battleStart') {
      if (!e.first) setBoardCasting(e.B, false);
      UI.goldShown = e.gold;
      PATH_PREV.t = e.B.paths.length > 1 ? 0 : 99;
      CAVE_GLOW.fill(0); CAVE_HORNS.length = 0;
    } else if (e.phase === 'title' && e.ready) {
      PATH_PREV.t = 99;
      TITLE.t = TITLE.T; TITLE.ign = TITLE.T; TITLE.lit = true; R.fade = 1; setBoardCasting(e.B, false);
      for (const p of e.B.pieces) { p.set = true; p.mesh.visible = true; p.mesh.position.set(p.cx, p.cy, p.cz); p.mesh.rotation.set(0, 0, 0); }
      UI.onReturnTitle();
    }
  },
  shieldBreak(e) {
    const m = e.m, sd = (m.ex && m.ex.shield) || m.def.shield, ice = sd && sd.weak === 'arrow';
    const r = ice ? .7 : 2.2, g = ice ? 1.7 : 1.7, b = ice ? 3.2 : .7;
    fxSparks(m.x, m.y + m.hitH, m.z, 12, 4.2, r, g, b, { size: .065, grav: 5 });
    fxTimed(5, m.x, m.y + m.hitH, m.z, 2.2 * m.scale, 2.2 * m.scale, r, g, b, .9, .24);
    sfx('clash', m.x, m.z, .8, .85);
  },
  hex(e) {
    const m = e.m;
    for (const tw of e.towers) {
      const ty = tw.y + (tw.mounts ? tw.mounts.top : 2.2);
      fxBolt([m.x, m.y + .7, m.z], [tw.x, ty, tw.z], .32, [.8, .38, 1.55], .045);
      fxTimed(4, tw.x, ty, tw.z, 2.2, -2.2, .85, .4, 1.6, .65, .4, { ground: true });
    }
  },
  burrow(e) {
    const m = e.m, f = !!e.forced;
    fxDust(m.x, m.y + .1, m.z, f ? 12 : 7, f ? 1.05 : .75, { speed: f ? 3.2 : 1.8, c: [.6, .48, .32] });
    if (f) { fxTimed(4, m.x, m.y + .15, m.z, 2.8, -2.8, 1.4, 1.0, .5, .7, .4, { ground: true }); sfx('bossStep', m.x, m.z, .7, .8); }
  },
  zone(e) {
    const z = e.z, poi = z.kind === 'poison';
    fxTimed(4, z.x, z.y + .16, z.z, z.r * 2.2, -z.r * 2.2, poi ? .35 : 1.8, poi ? 1.55 : .65, poi ? .35 : .18, .75, .6, { ground: true });
    fxDust(z.x, z.y + .1, z.z, 6, z.r * .45, { speed: 1.5, c: poi ? [.18, .42, .16] : [.42, .18, .12], a: .5 });
    sfx(poi ? 'squelch' : 'ignite', z.x, z.z, .65, .3);
  },
  monDown(e) {
    const m = e.m;
    fxDust(m.x, m.y + .1, m.z, 6, .75, { speed: 1.5, c: [.38, .22, .2] });
    sfx('boneRattle', m.x, m.z, .7, vrnd());
  },
  revive(e) {
    const m = e.m;
    fxTimed(4, m.x, m.y + .16, m.z, 2.8, -2.8, 1.9, .38, .22, .85, .55, { ground: true });
    fxTimed(5, m.x, m.y + .85, m.z, 2.2, 2.2, 2.4, .55, .28, .9, .35);
    for (let i = 0; i < 6; i++) fxSmoke(m.x + vrr(-.3, .3), m.y + vrr(.1, .8), m.z + vrr(-.3, .3), vrr(-.4, .4), vrr(.5, 1.3), vrr(-.4, .4), vrr(.6, 1.1), .35, .65, .5, .14, .12, .55, { drag: 1.8, rise: .3 });
    fxEmbers(m.x, m.y + .3, m.z, 10, .4, 1.2, .35, .18);
    sfx('ignite', m.x, m.z, .8, .25);
  },
  charge(e) { fxDust(e.m.x, e.m.y + .1, e.m.z, 5, .7, { speed: 2.2, c: [.75, .88, 1] }); },
  chargeHit(e) {
    const f = e.f;
    fxDust(f.x, f.y + .1, f.z, 7, .85, { speed: 2.8, c: [.75, .88, 1] });
    fxSparks(f.x, f.y + .55, f.z, 8, 4, 1.2, 2.0, 3.2, { size: .06 });
    sfx('clash', f.x, f.z, .85, .3);
  },
  sweep(e) {
    const m = e.m;
    FX.shake = Math.min(1.2, FX.shake + .65);
    sfx('bossStep', m.x, m.z, 1, .85); sfx('slash', m.x, m.z, 1, .4);
    fxTimed(4, m.x, m.y + .14, m.z, e.r * 2.2, -e.r * 2.2, 2.4, 1.15, .35, .95, .65, { ground: true });
    fxTimed(7, m.x, m.y + m.hitH * .55, m.z, e.r * 2.1, e.r * 2.1, 2.4, 1.6, .7, .95, .32, { rot: vrnd() * PI });
    fxDust(m.x, m.y + .1, m.z, 14, e.r * .65, { speed: 3.6, c: [.55, .45, .38] });
    for (const f of e.hits) fxSparks(f.x, f.y + .6, f.z, 8, 4.2, 3, 2.1, .9, { size: .065, grav: 6 });
  },
};

function drainEvents() {
  for (let i = 0; i < EV.length; i++) {
    const e = EV[i], fn = EV_HANDLERS[e.type];
    if (fn) fn(e);
  }
  EV.length = 0;
}

function presentGen(rdt) {
  GEN_VIS.t += rdt;
  if (G._gen) GEN_VIS.p = G._gen.p;
  if (GEN_VIS.t >= .15) GEN_VIS.shown = true;
  if (GEN_VIS.shown) GEN_VIS.fade = Math.min(1, GEN_VIS.fade + rdt / .16);
  R.genBlur = GEN_VIS.fade;
  UI.update(rdt);
  if (AU.ready) AU.update(rdt);
}
function presentStep(dt, rdt) {
  SH.uTime.value = G.t;
  const B = G.B;
  updateFX(dt, G.t);
  drainEvents();
  const live = G.phase === 'play' || G.phase === 'defeat' || G.phase === 'clear';
  if (live) { presentTowers(dt); presentProjectiles(dt); presentMonsters(dt); presentZones(dt); }
  if (G.phase === 'play' && B.paths.length > 1 && PATH_PREV.t < PATH_PREV.dur) {
    PATH_PREV.t += dt;
    if (vrnd() < dt * 16) {
      const pi = vrnd() < .5 ? 0 : 1, rt = B.paths[pi], cv = B.caves[rt.caveIdx] || B.caves[0];
      const u = ((PATH_PREV.t / 2.6) + (vrnd() < .5 ? 0 : .5)) % 1, s = lerp(cv.s + 1, rt.L - .5, u);
      const p = pathAt(B, s, _pp, pi), c = pi === 1 ? [.65, 2.2, 3.0] : [3.0, 1.8, .45];
      fxPart(p.x + vrr(-.2, .2), p.y + .4, p.z + vrr(-.2, .2), vrr(-.25, .25), vrr(.35, .9), vrr(-.25, .25), vrr(.35, .65), .055, c[0], c[1], c[2], { drag: 1.2 });
    }
  }
  for (let i = CAVE_HORNS.length - 1; i >= 0; i--) {
    const h = CAVE_HORNS[i]; h.t -= dt;
    if (h.t <= 0) { sfx(h.boss ? 'hornBoss' : 'horn', h.x, h.z, .95); CAVE_HORNS.splice(i, 1); }
  }
  if (G.phase === 'play' && B.caves.length > 1) {
    const nc = B.caves.length, rem = Array(nc).fill(99);
    if (G.spawning && G.queue.length) {
      for (let i = 0; i < G.queue.length; i++) {
        const d = G.queue[i].t - G.waveT; if (d > 2.0) break;
        const rt = B.paths[G.queue[i].pi || 0], ci = rt ? (rt.caveIdx || 0) : 0;
        if (d < rem[ci]) rem[ci] = d;
      }
    } else if (!G.spawning && !G.bossWave && G.nextIn > 0 && G.nextIn + .6 <= 2.0) {
      rem[0] = G.nextIn + .6;
    }
    const cols = [[3.0, 1.35, .35], [.55, 2.1, 3.0]];
    for (let ci = 0; ci < nc; ci++) {
      const want = rem[ci] <= 2.0 ? .45 + .55 * sat((2.0 - Math.max(0, rem[ci])) / 1.5) : 0;
      const g = CAVE_GLOW[ci] = damp(CAVE_GLOW[ci] || 0, want, want > (CAVE_GLOW[ci] || 0) ? 6 : 3.5, dt);
      if (g > .25 && vrnd() < dt * 10 * g) {
        const cv = B.caves[ci], rt = B.paths.find(r => r.caveIdx === ci) || B.paths[0], ox = rt.tx[0], oz = rt.tz[0], c = cols[ci % cols.length];
        fxPart(cv.x + ox * vrr(.4, 1.8) + vrr(-.9, .9), cv.y + vrr(.3, 2.1), cv.z + oz * vrr(.4, 1.8) + vrr(-.9, .9), ox * vrr(.4, 1.2) + vrr(-.25, .25), vrr(.45, 1.3), oz * vrr(.4, 1.2) + vrr(-.25, .25), vrr(.45, .85), .06, c[0], c[1], c[2], { drag: .9, rise: .25 });
      }
    }
  }
  const spray = B.bio.spray, amb = live || G.phase === 'title';
  if (amb && B.fallAt && spray === 'lava') {
    const f = B.fallAt, ax = Math.abs(f.oz), az = Math.abs(f.ox);
    if (vrnd() < dt * 9) { const tau = vrr(.1, 1.1), o = f.ext + f.v0 * tau, sd = vrr(-.8, .8) * f.w; fxPart(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * vrr(.2, 1.2) + vrr(-.4, .4), vrr(.2, 1.6), f.oz * vrr(.2, 1.2) + vrr(-.4, .4), vrr(.6, 1.3), vrr(.045, .075), vrr(1.8, 3), vrr(.6, 1.1), .12, { grav: 2.5, drag: .4, wob: 1 }); }
    if (vrnd() < dt * 5) { const tau = vrr(.5, 1.2), o = f.ext + f.v0 * tau, sd = vrr(-.7, .7) * f.w; fxSmoke(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * vrr(.1, .4), vrr(.5, 1.3), f.oz * vrr(.1, .4), vrr(1.6, 2.8), vrr(.4, .7), 1.1, .16, .12, .11, .3, { drag: .5, rise: .2 }); }
  }
  if (amb && B.fallAt && spray === 'water') {
    const f = B.fallAt, ax = Math.abs(f.oz), az = Math.abs(f.ox);
    if (vrnd() < dt * 16) { const tau = vrr(.7, 1.25), o = f.ext + f.v0 * tau, d = 4.5 * tau * tau, sd = vrr(-.8, .8) * f.w; fxSmoke(f.x + f.ox * o + ax * sd, f.y - d, f.z + f.oz * o + az * sd, f.ox * vrr(.1, .5), vrr(-1.6, -.6), f.oz * vrr(.1, .5), vrr(.9, 1.7), vrr(.3, .5), .8, .9, 1.15, 1.5, .14, { drag: .5 }); }
    if (vrnd() < dt * 16) { const tau = vrr(.05, .5), o = f.ext + f.v0 * tau, sd = vrr(-.9, .9) * f.w; fxPart(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * vrr(.8, 1.6) + vrr(-.3, .3), vrr(-1, .6) - 9 * tau, f.oz * vrr(.8, 1.6) + vrr(-.3, .3), vrr(.5, .9), vrr(.04, .065), .3, .42, .62, { grav: 9, drag: .2 }); }
  }
  updateDebris(dt, FX.groundAt, d => { UI.coinFrom(d.p.x, d.p.y, d.p.z, d.value || 0); fxTimed(5, d.p.x, d.p.y, d.p.z, .5, .5, 2.4, 1.8, .6, .8, .12); });
  envLook(dt);
  presentPhase(dt);
  updateCamera(dt);
  updateLights(dt, G.t, CAM.x, CAM.z);
  UI.update(rdt);
  if (AU.ready) { const lit = litTowerCount(); AU.setAmbience(sat((.3 + lit * .06) * LT.beaconOn + .05), sat((G.phase === 'play' ? .5 : .85) * B.bio.wind + envWind()), G.bossAlive && G.phase === 'play' ? 1 : 0); AU.update(rdt); }
}

// 每幀在所有模擬 sub-step 完成後執行一次，填入 PartBatch、每幀光暈與血條，再更新火把光源並送出 GPU 緩衝。
function presentDraw(dt) {
  if (!GEN_VIS.active && GEN_VIS.fade > 0) { GEN_VIS.fade = Math.max(0, GEN_VIS.fade - (R.frameDt || 0) / .28); R.genBlur = GEN_VIS.fade; }
  const B = G.B, live = G.phase === 'play' || G.phase === 'defeat' || G.phase === 'clear';
  beginParts(); G.hbars.length = 0;
  if (live) {
    drawTowers();
    drawProjectiles();
    drawZones();
    for (const m of G.mons) drawMonster(m, G.t);
    for (const f of G.men) if (!f.dead) drawFootman(f);
    if (G.phase === 'play') {
      const k0 = (G.gold >= 70 ? 1 : .5) * (UI.manual ? 1.25 : 1);
      for (let i = 0; i < B.pads.length; i++) {
        const p = B.pads[i]; if (p.tower) continue;
        _tm.compose(_tv.set(p.x, p.y, p.z), _tq.setFromAxisAngle(_upv, p.face + Math.sin(G.t * 1.3 + i * 2.1) * .3), _ts.set(1, 1, 1)); KIT.marker.put(_tm, 0, null);
        const w = .5 + .5 * Math.sin(G.t * 2.1 + i * 1.7), sz = 3.7 + .25 * w, a = (.55 + .45 * w) * k0;
        FX.add.push(p.x, p.y + .07, p.z, sz, sz, 0, 0, 2.6, 1.6, .55, a, 4, 0, .52, 1);
      }
    }
    envDraw();
    if (G.phase === 'play' && B.paths.length > 1 && PATH_PREV.t < PATH_PREV.dur) drawPathPreview(B);
    if (G.phase === 'play' && B.caves.length > 1) drawCaveTelegraph(B);
  }
  drawDebris();
  _ptorch.length = 0;
  for (const m of G.mons) if ((m.torch || m.glowL) && !m.dead && m.vis) _ptorch.push(m);
  for (const f of G.men) if (f.torch && !f.dead) _ptorch.push(f);
  for (const a of G.arrows) if (a.lI > 0) _ptorch.push(a);
  updateTorchLights(dt, _ptorch, CAM.x, CAM.z);
  collectMistLights(CAM.x, CAM.z);
  endParts(); endFX();
}

// 起始頁開場：純表現（碎片 delay 用 vrnd，不碰模擬）。t 秒；T 時鏡頭推近結束、標題與按鈕完整出現，之後持續環繞。
const TITLE = { t: 0, T: 6.3, ign: 0, lit: false };
function titleBegin(B) {
  TITLE.t = 0; TITLE.ign = 0; TITLE.lit = false; R.fade = 0; setBoardCasting(B, true);
  const span = 2 * BH;
  for (const p of B.pieces) { p.td = .5 + sat((p.cx + p.cz + span) / (span * 2)) * 1.5 + vrnd() * .25 + (p.kind === 'chunk' ? 0 : 1.4 + vrnd() * .3); p.set = false; p.mesh.visible = false; }
  sfx('rise', 0, 0, 1);
}
function presentTitle(dt) {
  const B = G.B, T = TITLE; T.t += dt; const t = T.t;
  if (T.lit && t >= T.T) { R.fade = 1; return; }
  R.fade = easeInOut(t / 1.8);
  let done = true;
  for (const p of B.pieces) { const u = (t - p.td) / (p.kind === 'chunk' ? 1.15 : .8); if (u < 1) done = false; if (u >= 0) risePiece(p, u); }
  if (done && !T.ign) T.ign = t + .25;
  if (T.ign && !T.lit && t > T.ign) {
    const b = B.beacon; T.lit = true; setBoardCasting(B, false);
    sfx('ignite', b.x, b.z, 1.3, 1); lightFlash(b.x, b.y + 1, b.z, 0xffa050, 2600, .7, 60); fxEmbers(b.x, b.y, b.z, 50, .6); FX.shake = .5;
  }
}
function titleSkip() {
  const T = TITLE, B = G.B; if (T.t >= T.T) return;
  T.t = T.T; R.fade = 1;
  for (const p of B.pieces) { p.set = true; p.mesh.visible = true; p.mesh.position.set(p.cx, p.cy, p.cz); p.mesh.rotation.set(0, 0, 0); }
  if (!T.lit) { T.lit = true; T.ign = T.t; setBoardCasting(B, false); LT.beaconOn = 1; LT.envK = 1; }
}
function titleCamera(dt) {
  const T = TITLE; CAM.man = false; CAM.za = null;
  if (T.t >= T.T) {
    CAM.yaw = angDamp(CAM.yaw, PI / 4 + (T.t - T.T) * .045, 5, dt); CAM.elev = damp(CAM.elev, 36 * PI / 180, 3, dt); CAM.zoom = damp(CAM.zoom, .73, 3, dt);
    CAM.x = CAM.sx = CAM.fx = damp(CAM.x, 0, 3, dt); CAM.z = CAM.sz = CAM.fz = damp(CAM.z, 0, 3, dt); CAM.y = damp(CAM.y, 1.2, 3, dt);
    return;
  }
  const e = easeInOut(T.t / T.T);
  CAM.yaw = PI / 4 + (T.t - T.T) * .045 - 1.2 * (1 - e); CAM.elev = lerp(60, 36, e) * PI / 180; CAM.zoom = lerp(.52, .73, e);
  CAM.x = CAM.sx = CAM.fx = 0; CAM.z = CAM.sz = CAM.fz = 0; CAM.y = lerp(-3, 1.2, e);
}

// 地表危害區域視覺（hazard trait）：用 FX.add 與 fxTimed 呈現，不佔 FX.decals。
function presentZones(dt) {
  for (const z of G.zones) {
    const poi = z.kind === 'poison';
    z._p = (z._p === undefined ? .9 : z._p) - dt;
    if (z._p <= 0) {
      z._p = 1.05;
      fxTimed(4, z.x, z.y + .16, z.z, z.r * 2.1, -z.r * 2.1, poi ? .3 : 1.7, poi ? 1.4 : .55, poi ? .3 : .15, .5, .85, { ground: true });
    }
    if (vrnd() < dt * 7) {
      const a = vrnd() * TAU, d = Math.sqrt(vrnd()) * z.r * .85;
      const sx = z.x + Math.cos(a) * d, sz = z.z + Math.sin(a) * d;
      if (poi) {
        fxSmoke(sx, z.y + .1, sz, vrr(-.15, .15), vrr(.3, .75), vrr(-.15, .15), vrr(.6, 1.1), .32, .55, .16, .46, .16, .42, { drag: 1.5, rise: .25 });
        if (vrnd() < .45) fxPart(sx, z.y + .12, sz, vrr(-.1, .1), vrr(.4, .9), vrr(-.1, .1), vrr(.35, .65), .055, .45, 2.0, .4, { drag: .8 });
      } else {
        fxPart(sx, z.y + .12, sz, vrr(-.2, .2), vrr(.5, 1.3), vrr(-.2, .2), vrr(.4, .8), .055, 2.6, .85, .18, { drag: .6, wob: 1 });
        if (vrnd() < .35) fxSmoke(sx, z.y + .1, sz, vrr(-.1, .1), vrr(.35, .8), vrr(-.1, .1), vrr(.6, 1.0), .28, .5, .24, .16, .14, .35, { drag: 1.4, rise: .2 });
      }
    }
  }
}
function drawPathPreview(B) {
  const t = PATH_PREV.t, fade = sat(Math.min(t * 2.5, (PATH_PREV.dur - t) * 1.2));
  if (fade <= .01) return;
  const cols = [[3.0, 1.8, .45], [.65, 2.25, 3.0]];
  for (let pi = 0; pi < B.paths.length; pi++) {
    const rt = B.paths[pi], cv = B.caves[rt.caveIdx] || B.caves[0], c = cols[pi % cols.length];
    for (const shift of [0, .5]) {
      const u = (t / 2.6 + shift) % 1, head = lerp(cv.s + .5, rt.L + 7.5, u);
      for (let k = 0; k < 9; k++) {
        const s = head - k * 1.05;
        if (s < cv.s + .5 || s > rt.L - .3) continue;
        const p = pathAt(B, s, _pp, pi), w = (1 - k / 9) * (1 - k / 9);
        const y = p.y + .42 + Math.sin(t * 6.5 - k * .65 + pi * 2) * .08;
        const sz = .22 + .34 * w, gz = .9 + 1.1 * w, a = fade * (.32 + .68 * w);
        FX.add.push(p.x, y, p.z, sz, sz, 0, 0, c[0], c[1], c[2], a, 0, 0, 0, 0);
        FX.add.push(p.x, y, p.z, gz, gz, 0, 0, c[0] * .55, c[1] * .55, c[2] * .55, a * .48, 2, 0, 0, 0);
      }
    }
  }
}

function drawCaveTelegraph(B) {
  const cols = [[3.0, 1.35, .35], [.55, 2.1, 3.0]];
  for (let ci = 0; ci < B.caves.length; ci++) {
    const g = CAVE_GLOW[ci]; if (!(g > .02)) continue;
    const cv = B.caves[ci], rt = B.paths.find(r => r.caveIdx === ci) || B.paths[0], ox = rt.tx[0], oz = rt.tz[0], c = cols[ci % cols.length];
    const pu = .8 + .2 * Math.sin(G.t * 8 + ci * 2.1), mx = cv.x + ox * .9, my = cv.y + 1.35, mz = cv.z + oz * .9;
    FX.add.push(mx, my, mz, 5.2, 4.6, 0, 0, c[0] * .55, c[1] * .55, c[2] * .55, .72 * g * pu, 2, 0, 0, 0);
    FX.add.push(mx - ox * .35, my - .1, mz - oz * .35, 2.4, 2.2, 0, 0, c[0], c[1], c[2], .85 * g * pu, 0, 0, 0, 0);
    FX.add.push(cv.x + ox * 1.9, cv.y + .12, cv.z + oz * 1.9, 4.6, -4.6, 0, 0, c[0] * .9, c[1] * .9, c[2] * .9, .75 * g * pu, 4, 0, (G.t * .75 + ci * .5) % 1, 1);
  }
}

function drawZones() {
  for (const z of G.zones) {
    const poi = z.kind === 'poison', fade = sat(z.t * 1.4), pulse = .88 + .12 * Math.sin(G.t * 5 + z.x);
    const r = poi ? .35 : 2.1, g = poi ? 1.9 : .65, b = poi ? .28 : .16, y = z.y + .16;
    FX.add.push(z.x, y, z.z, z.r * 2.05, -z.r * 2.05, 0, 0, r * .55, g * .55, b * .55, .42 * fade * pulse, 2, 0, 0, 1);
    FX.add.push(z.x, y + .02, z.z, z.r * 2.25, -z.r * 2.25, 0, 0, r, g, b, .82 * fade * pulse, 4, 0, .46, 1);
  }
}
