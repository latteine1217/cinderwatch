defTower('brazier', {
  name: 'Beacon brazier', short: 'Brazier', icon: 'brazier', unlock: 7,
  cost: [110, 120, 170, 250], range: [4.8, 5.2, 5.6, 6.0], haste: [.14, .20, .26, .34], reveal: true,
  air: false, ground: false, light: [110, 145, 185, 220], desc: ['Speeds nearby towers.', 'Reveals ghosts & burrowers.'],
  fire: true, lightR: 13.5, debris: 'rubble',
  ai: {
    ideal: .10,
    need(c) {
      if (c.N < 4 || c.cnt.brazier >= 2) return -5;
      let n = 0;
      if (envIs('blizzard') || (G.B && (G.B.bio.key === 'dunes' || G.B.bio.key === 'ashen'))) n += .18;
      if (c.cnt.brazier >= 1) n -= .7;
      return n;
    },
    site(c, pad, o) {
      let val = 0, near = 0;
      for (const t of c.towers) {
        const d = Math.hypot(t.x - pad.x, t.z - pad.z);
        if (t.def.haste && d < 7.5) { o.sc = 0; return; }
        if (t.def.ai.blocker || t.def.haste || d > 6.0) continue;
        near++;
        const w = (1 + t.lvl * .75) * (d <= 4.8 ? 1.2 : d <= 5.6 ? 1.0 : .8);
        val += w + (!t.def.fire && envIs('blizzard') ? .35 : 0);
      }
      if (!near) { o.sc = 0; return; }
      o.sc *= .55 + val * .35;
    },
    upMul: c => c.N >= 5 ? 1.15 : .85,
  },
  info: (d, l, nx) => (nx ? 'Next: +' : 'Aura +') + Math.round(d.haste[l] * 100) + '% rate · radius ' + d.range[l].toFixed(1),
  model(P, lvl) {
    const { piece, corners, mounts, wd, st, sdk, sl, iron, rng } = P;
    const brass = COL.brass, gold = COL.gold, H = [1.35, 1.85, 2.35][lvl], Rr = [.88, .96, 1.04][lvl], br = [.64, .74, .84][lvl];
    piece('plinth', 0, S => {
      S.cyl(Rr + .34, .24, 0, .12, 0, sdk, { n: 8, l: L_MASON });
      S.cyl(Rr + .14, .22, 0, .34, 0, st, { n: 8, l: L_MASON });
      if (lvl >= 1) for (let k = 0; k < 4; k++) { const a = k * HPI + PI / 4; S.box(.34, .36, .34, Math.cos(a) * (Rr + .12), .28, Math.sin(a) * (Rr + .12), sl, { l: L_MASON, r: [0, -a, 0] }); }
    });
    piece('pedestal', 1, S => {
      S.cyl(Rr * .52, H - .35, 0, .35 + (H - .35) / 2, 0, st, { n: 8, l: L_MASON, rt: .86, jit: .02 });
      for (const [a, b] of corners) {
        const rx = a * Rr * .62, rz = b * Rr * .62;
        S.box(.24, H - .22, .24, rx, .35 + (H - .22) / 2, rz, mixC(sdk, sl, .45), { l: L_MASON });
        S.box(.3, .12, .3, rx, H + .14, rz, sl, { l: L_MASON });
        if (lvl >= 1) S.seg([rx, .45, rz], [rx * .74, H + .22, rz * .74], .045, .04, iron, { l: L_METAL, n: 4 });
      }
      if (lvl >= 1) S.cyl(Rr * .58, .09, 0, .35 + (H - .35) * .55, 0, lvl === 2 ? brass : iron, { n: 8, l: L_METAL, rough: .42 });
      if (lvl === 2) {
        for (let k = 0; k < 4; k++) {
          const a = k * HPI;
          S.box(.14, .52, .05, Math.sin(a) * Rr * .48, .35 + (H - .35) * .52, Math.cos(a) * Rr * .48, COL.ember, { emis: .7, jit: 0, r: [0, a, 0] });
        }
      }
    });
    piece('bowl', 2, S => {
      const y0 = H + .18;
      S.cyl(Rr * .76, .16, 0, y0, 0, sl, { n: 8, l: L_MASON });
      S.cyl(br * .62, .24, 0, y0 + .2, 0, iron, { n: 8, l: L_METAL, rt: 1.5, rough: .5 });
      S.cyl(br * .95, .26, 0, y0 + .42, 0, iron, { n: 8, l: L_METAL, rt: 1.18, rough: .48 });
      S.cyl(br * 1.12, .08, 0, y0 + .56, 0, lvl >= 1 ? brass : COL.ironL, { n: 8, l: L_METAL, rough: .38 });
      S.cyl(br * .96, .1, 0, y0 + .54, 0, COL.ember, { n: 8, emis: .82, jit: 0 });
      const np = [4, 6, 8][lvl];
      for (let k = 0; k < np; k++) {
        const a = k / np * TAU + PI / 4, cs = Math.cos(a), sn = Math.sin(a);
        S.seg([cs * br * .86, y0 + .34, sn * br * .86], [cs * br * 1.18, y0 + .68, sn * br * 1.18], .042, .03, iron, { l: L_METAL, n: 4 });
        S.seg([cs * br * 1.18, y0 + .68, sn * br * 1.18], [cs * br * .94, y0 + .96 + lvl * .06, sn * br * .94], .03, .012, lvl >= 1 ? brass : COL.ironL, { l: L_METAL, n: 4 });
      }
    });
    if (lvl >= 1) piece('trim', 3, S => {
      for (const sg of [-1, 1]) {
        S.seg([sg * Rr * .84, H + .12, 0], [sg * Rr * 1.12, H + .12, 0], .03, .025, wd, { l: L_WOOD, n: 4 });
        const T = new Soup();
        clothPanel(T, { x0: -.18, x1: .18, yTop: 0, len: .75 + lvl * .14, z: 0, col: COL.clothR, col2: mulC(gold, .8), rng, nx: 3, ny: 4, rag: .16, sway: 1.0 });
        S.merge(T, { p: [sg * Rr * 1.06, H + .1, 0], ry: sg > 0 ? HPI : -HPI, ao: null });
      }
      if (lvl === 2) {
        for (const [a, b] of corners) {
          const cx = a * Rr * .62, cz = b * Rr * .62;
          S.cyl(.15, .14, cx, H + .27, cz, iron, { n: 6, l: L_METAL, rt: 1.35, rough: .5 });
          S.cyl(.17, .05, cx, H + .35, cz, COL.ember, { n: 6, emis: .78, jit: 0 });
        }
      }
    });
    mounts.flame = [0, H + .74, 0];
    mounts.flameSize = [.76, .92, 1.08][lvl];
    mounts.top = H + 1.55;
  },
  update(t, dt, d, lvl) {
    const r2 = d.range[lvl] * d.range[lvl]; let act = 0;
    for (const o of G.towers) if (o !== t && o.alive && o.state === 'active' && !o.def.ai.blocker && !o.def.haste && dist2(o.x, o.z, t.x, t.z) <= r2) act += o.recent * d.haste[lvl];
    if (act > t.recent) t.recent = damp(t.recent, act, 2, dt);
  },
});
