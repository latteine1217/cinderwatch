const BOMBARD_GUN = { y: .4, pitch: -.42, rz: -.3, rx: -.1, muz: .2 };
defTower('bombard', {
  name: 'Bombard', short: 'Bombard', icon: 'bombard', cost: [120, 130, 190, 280], range: [7.4, 8.0, 8.6, 9.1], minRange: 2.3, dmg: [43, 72, 118, 180], splash: [1.55, 1.8, 2.1, 2.4], rate: [2.9, 2.7, 2.5, 2.3], air: false, ground: true, light: [50, 62, 80, 95], desc: ['Slow shells that burst.', 'Ground targets only.'], fire: true, lightR: 10.5, debris: 'rubble',
  ai: { ideal: .22, need: c => c.armor * .08 + c.swarm * .06 + (c.N >= 2 && c.cnt.bombard === 0 ? .5 : 0) },
  info: rangeInfo,
  model(P, lvl) {
    const { piece, corners, mounts, w, st, sdk, sl, iron, rng } = P;
    const Rr = [1.0, 1.08, 1.15][lvl], H = [1.1, 1.5, 1.9][lvl];
    piece('plinth', 0, S => { S.cyl(Rr + .22, .26, 0, .13, 0, sdk, { n: 10, l: L_MASON }); if (lvl === 2) S.cyl(Rr + .12, .2, 0, .36, 0, st, { n: 10, l: L_MASON }); });
    piece('drum', 1, S => {
      S.cyl(Rr, H, 0, H / 2, 0, st, { n: 10, l: L_MASON, rt: .93, jit: .03 });
      for (let c = 0; c < 2 + lvl; c++) S.cyl(Rr * (1 - .05 * (.5 + c) / (2 + lvl)) + .012, .16, 0, .35 + c * (H - .5) / (1.5 + lvl), 0, mixC(sdk, sl, rng()), { n: 10, l: L_MASON });
      S.box(.34, .55, .1, 0, .3, Rr * .97, COL.black, { jit: 0 });
    });
    if (lvl >= 1) piece('butt', 2, S => { for (let k = 0; k < 4; k++) { const a = k * HPI + PI / 4; S.box(.36, H * .8, .5, Math.cos(a) * (Rr + .06), H * .36, Math.sin(a) * (Rr + .06), sdk, { l: L_MASON, r: [0, -a + HPI, 0] }); S.box(.4, .12, .56, Math.cos(a) * (Rr + .06), H * .78, Math.sin(a) * (Rr + .06), sl, { l: L_MASON, r: [0, -a + HPI, 0] }); } });
    if (lvl >= 1) piece('bands', 3, S => { for (const y of lvl === 2 ? [H * .45, H * .8] : [H * .65]) S.cyl(Rr * .965 + .02, .07, 0, y, 0, iron, { n: 10, l: L_METAL, rough: .55 }); });
    piece('deck', 4, S => { S.cyl(Rr * .93 + .14, .16, 0, H + .02, 0, sl, { n: 10, l: L_MASON }); S.cyl(Rr * .8, .06, 0, H + .12, 0, w, { n: 10, l: L_WOOD }); });
    piece('rim', 5, S => { for (let k = 0; k < 10; k++) { if (k % 5 === 0) continue; const a = (k + .5) / 10 * TAU + HPI; S.box(.46, .34, .22, Math.cos(a) * Rr * .96, H + .27, Math.sin(a) * Rr * .96, lvl === 2 && (k & 1) ? iron : mixC(sdk, sl, rng()), { l: lvl === 2 && (k & 1) ? L_METAL : L_MASON, r: [0, -a + HPI, 0] }); } });
    piece('ammo', 6, S => { for (const [x, z] of [[-.42, -.5], [-.24, -.52], [-.33, -.36]]) S.sph(.09, x, H + .22, z, mulC(iron, .8), { l: L_METAL, w: 6, h: 4, smooth: false }); S.sph(.09, -.33, H + .36, -.46, mulC(iron, .8), { l: L_METAL, w: 6, h: 4, smooth: false }); PROP.barrel(S, .45, H + .13, -.5, .75, rng); });
    const lx = -Rr * .78, lz = .2, lh = H + 1.25 + lvl * .12;
    piece('lantern', 7, S => {
      for (const sg of lvl === 2 ? [-1, 1] : [1]) {
        const x = lx * sg;
        S.seg([x, H + .1, lz], [x, lh, lz], .04, .035, iron, { l: L_METAL, n: 4 }); S.seg([x, lh, lz], [x - sg * -.0, lh, lz + .32], .03, .03, iron, { l: L_METAL, n: 4 });
        S.box(.2, .05, .2, x, lh - .08, lz + .32, iron, { l: L_METAL }); S.box(.16, .2, .16, x, lh - .22, lz + .32, COL.ember, { emis: .8, jit: 0 }); S.box(.2, .04, .2, x, lh - .34, lz + .32, iron, { l: L_METAL });
        for (const [a, b] of corners) S.box(.025, .22, .025, x + a * .09, lh - .22, lz + .32 + b * .09, iron, { l: L_METAL });
      }
    });
    mounts.flame = [lx, lh - .3, lz + .32]; mounts.flameSize = .26 + lvl * .05; mounts.flame2 = lvl === 2 ? [-lx, lh - .3, lz + .32] : null; mounts.top = H + 1.6;
    mounts.gun = [0, H + .15, .05]; mounts.gunLen = [.95, 1.12, 1.25][lvl]; mounts.gunR = [.15, .18, .215][lvl];
  },
  onFinish(t) { t.gunYaw = t.yaw; },
  update(t, dt, d, lvl) {
    const tgt = findTarget(t.x, t.z, d.range[lvl], false, true, d.minRange, true);
    t.recoil = Math.max(0, t.recoil - dt * 1.6);
    let aligned = false;
    if (tgt) {
      const dist = Math.hypot(tgt.x - t.x, tgt.z - t.z), T = clamp(dist / 7.2, .75, 1.45), q = aimPoint(tgt, T, _ap2);
      const want = Math.atan2(q.x - t.x, q.z - t.z); t.gunYaw = angDamp(t.gunYaw, want, 5, dt); aligned = Math.abs(angDiff(t.gunYaw, want)) < .12;
      if (aligned && t.cool <= 0) {
        const k0 = t.recoil, L = t.mounts.gunLen - BOMBARD_GUN.muz, rx = BOMBARD_GUN.pitch + BOMBARD_GUN.rx * k0 * k0, gp = t.w(t.mounts.gun, _ap);
        const dx = Math.sin(t.gunYaw), dz = Math.cos(t.gunYaw), zc = BOMBARD_GUN.rz * k0 * k0 + L * Math.cos(rx), yc = BOMBARD_GUN.y - L * Math.sin(rx);
        const mx = gp.x + dx * zc, my = gp.y + yc, mz = gp.z + dz * zc;
        t.cool = d.rate[lvl] * rr(.95, 1.08); t.recoil = 1;
        const gy = G.B.heightAt(q.x, q.z);
        G.shells.push({ x0: mx, y0: my, z0: mz, tx: q.x, ty: Math.max(gy, q.y - tgt.hitH) + .05, tz: q.z, t: 0, T, dmg: d.dmg[lvl], splash: d.splash[lvl], tower: t, x: mx, y: my, z: mz, arc: 1.5 + dist * .2 });
        emit('shellShoot', { t, x: mx, y: my, z: mz, dx, dz, lvl });
      }
    } else t.gunYaw = angDamp(t.gunYaw, t.yaw + Math.sin(G.t * .3 + t.idx) * .7, 1.2, dt);
  },
});
