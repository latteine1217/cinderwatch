const BALLISTA_GUN = { y: .44, pitch: -.08, rz: -.22, muz: .95 };
defTower('ballista', {
  name: 'Siege ballista', short: 'Ballista', icon: 'ballista', unlock: 13,
  cost: [130, 145, 210, 300], range: [9.2, 9.9, 10.6, 11.4], dmg: [58, 96, 154, 235], rate: [3.2, 3.0, 2.75, 2.5],
  air: true, ground: true, light: [18, 24, 30, 36], desc: ['Long-range siege bolts.', 'Ignores armor. 1.4x vs boss & shield.'],
  fire: false, lightR: 9, debris: 'plank',
  ai: {
    ideal: .13,
    need: c => (c.N < 3 ? -.45 : 0) + c.armor * .18 + c.air * .05,
    site(c, pad, o) {
      const mp = G.B.paths.length > 1;
      if (mp) {
        const nCov = pad.routeCov ? pad.routeCov.filter(v => v > 0).length : 0;
        if (nCov >= 2) o.sc *= 1.26;
        else if (padRouteCov(pad, 0, 11.4) > 6 && padRouteCov(pad, 1, 11.4) > 6) o.sc *= 1.16;
      }
      const r0 = padRouteCov(pad, 0, 11.4) / 22.8;
      o.sc *= .85 + .38 * r0;
    },
    upMul: c => 1 + c.armor * .06,
  },
  info: rangeInfo,
  model(P, lvl) {
    const { piece, corners, mounts, w, wd, wl, st, sdk, sl, iron, rng } = P;
    const brass = COL.brass, H = [1.45, 1.95, 2.45][lvl], W = [.86, .94, 1.02][lvl];
    piece('base', 0, S => {
      S.box(W * 2 + .36, .28, W * 2 + .36, 0, .14, 0, sdk, { l: L_MASON });
      S.cyl(W * 1.18, H - .28, 0, .28 + (H - .28) / 2, 0, st, { n: 4, l: L_MASON, rt: .88, r: [0, PI / 4, 0], jit: .02 });
      for (const [a, b] of corners) S.box(.32, H * .75, .32, a * (W - .06), .28 + H * .375, b * (W - .06), mixC(sdk, sl, .4), { l: L_MASON });
      if (lvl >= 1) S.box(.32, .52, .08, 0, .54, W * .86, COL.black, { jit: 0 });
    });
    piece('deck', 1, S => {
      S.box(W * 2 + .2, .16, W * 2 + .2, 0, H + .08, 0, sl, { l: L_MASON });
      S.box(W * 1.84, .08, W * 1.84, 0, H + .18, 0, w, { l: L_WOOD });
      for (const [a, b] of corners) S.seg([a * (W - .08), H - .55, b * (W - .08)], [a * (W + .08), H + .04, b * (W + .08)], .05, .045, wd, { l: L_WOOD, n: 4 });
    });
    piece('parapet', 2, S => {
      const y0 = H + .2;
      for (let k = 0; k < 4; k++) {
        const a = k * HPI, cs = Math.cos(a), sn = Math.sin(a);
        for (const u of [-.48, .48]) {
          const x = u * W * cs + (W + .04) * sn, z = -u * W * sn + (W + .04) * cs;
          S.box(W * .56, .32, .14, x, y0 + .16, z, lvl === 2 ? iron : mixC(sdk, sl, rng()), { l: lvl === 2 ? L_METAL : L_MASON, r: [0, a, 0], rough: lvl === 2 ? .48 : .9 });
        }
      }
      for (const [a, b] of corners) S.box(.22, .42, .22, a * (W + .02), y0 + .21, b * (W + .02), lvl >= 1 ? sl : wd, { l: lvl >= 1 ? L_MASON : L_WOOD });
      if (lvl >= 1) S.cyl(W * .66, .08, 0, y0 + .04, 0, lvl === 2 ? brass : iron, { n: 10, l: L_METAL, rough: .42 });
    });
    piece('quiver', 3, S => {
      const qx = -W * .62, qz = -W * .54, y0 = H + .22;
      S.box(.32, .38, .28, qx, y0 + .19, qz, wd, { l: L_WOOD });
      for (let i = -1; i <= 1; i++) {
        S.seg([qx + i * .08, y0 + .12, qz], [qx + i * .09, y0 + .74, qz - .06], .024, .022, wl, { l: L_WOOD, n: 4 });
        S.cone(.042, .14, qx + i * .09, y0 + .82, qz - .07, COL.steel, { n: 4, l: L_METAL });
      }
      if (lvl === 2) {
        for (const sg of [-1, 1]) S.box(.08, .36, .52, sg * (W + .12), y0 + .16, 0, COL.ironL, { l: L_METAL, rough: .42 });
      }
    });
    mounts.flame = null;
    mounts.gun = [0, H + .24, 0];
    mounts.gunLen = [1.15, 1.3, 1.44][lvl];
    mounts.armSpan = [1.05, 1.22, 1.38][lvl];
    mounts.top = H + 1.35;
  },
  onFinish(t) { t.gunYaw = t.yaw; t.gunPitch = BALLISTA_GUN.pitch; },
  update(t, dt, d, lvl) {
    t.recoil = Math.max(0, t.recoil - dt * 2.4);
    let tgt = null;
    if (G.phase === 'play' && !TOWER_STUN) {
      const r = d.range[lvl] * TOWER_RMUL, r2 = r * r; let bp = -1;
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || !m.vis || m.downT > 0 || m.burrowed) continue;
        if (dist2(t.x, t.z, m.x, m.z) > r2) continue;
        const sc = m.prog + (m.fly ? 1.3 : 0) + (m.def.boss ? .85 : 0) + (m.sh > 0 || m.maxSh > 0 ? .32 : 0) + (m.def.armor ? .22 : 0);
        if (sc > bp) { bp = sc; tgt = m; }
      }
    }
    if (tgt) {
      const dist = Math.hypot(tgt.x - t.x, tgt.z - t.z), T = clamp(dist / 24, .16, .48), q = aimPoint(tgt, T, _ap2);
      const want = Math.atan2(q.x - t.x, q.z - t.z);
      t.gunYaw = angDamp(t.gunYaw, want, 7, dt);
      const gp = t.w(t.mounts.gun, _ap);
      const wantP = clamp(-Math.atan2(q.y - (gp.y + BALLISTA_GUN.y), Math.max(.5, Math.hypot(q.x - gp.x, q.z - gp.z))), -.55, .38);
      t.gunPitch = damp(t.gunPitch, wantP, 7, dt);
      if (Math.abs(angDiff(t.gunYaw, want)) < .12 && t.cool <= 0) {
        const dx = Math.sin(t.gunYaw), dz = Math.cos(t.gunYaw), L = t.mounts.gunLen * .65;
        const mx = gp.x + dx * L, my = gp.y + BALLISTA_GUN.y - Math.sin(t.gunPitch) * L * .5, mz = gp.z + dz * L;
        t.cool = d.rate[lvl] * rr(.95, 1.06); t.recoil = 1;
        shootBolt(mx, my, mz, tgt, d.dmg[lvl], t);
        emit('ballistaShoot', { t, x: mx, y: my, z: mz, dx, dz, lvl });
      }
    } else {
      t.gunYaw = angDamp(t.gunYaw, t.yaw + Math.sin(G.t * .25 + t.idx) * .6, 1.4, dt);
      t.gunPitch = damp(t.gunPitch, BALLISTA_GUN.pitch, 3, dt);
    }
  },
});
