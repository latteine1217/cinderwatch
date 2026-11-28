defTower('spire', {
  name: 'Storm spire', short: 'Spire', icon: 'spire', cost: [110, 120, 180, 260], range: [5.5, 6.0, 6.5, 7.0], dmg: [20, 30, 42, 56], jumps: [3, 4, 6, 8], rate: [2.3, 2.1, 1.9, 1.7], slow: [.36, .42, .48, .54], slowT: [1.3, 1.5, 1.7, 1.9], air: true, ground: true, light: [16, 20, 26, 32], desc: ['Chain lightning that slows.', 'Can hit flyers.'], fire: false, lightR: 10.5, debris: 'rubble',
  ai: { ideal: .2, need: c => c.air * .12 + c.armor * .1, upMul: c => 1 + c.armor * .05 },
  info: rangeInfo,
  model(P, lvl) {
    const { piece, corners, mounts } = P;
    const H = [2.7, 3.4, 4.1][lvl], bas = COL.basalt, basL = COL.basaltL, cu = C(0x8a5a3a);
    piece('plinth', 0, S => { S.box(1.55, .22, 1.55, 0, .11, 0, basL, { l: L_ROCK }); S.box(1.18, .2, 1.18, 0, .32, 0, bas, { l: L_ROCK }); if (lvl >= 1) for (const [a, b] of corners) S.cone(.16, .5, a * .62, .5, b * .62, basL, { n: 4, l: L_ROCK }); });
    piece('shaft', 1, S => {
      S.cyl(.62, H - .42, 0, .42 + (H - .42) / 2, 0, bas, { n: 4, l: L_ROCK, rt: .52, r: [0, PI / 4, 0], jit: .03 });
      for (let k = 0; k < 4; k++) { const a = k * HPI, n = 3 + lvl; for (let j = 0; j < n; j++) { const u = (j + .7) / (n + .6), y = .42 + u * (H - .42), rr2 = lerp(.62, .32, u) * .7072 + .012; S.box(.07, .2, .02, Math.sin(a) * rr2, y, Math.cos(a) * rr2, COL.crystal, { emis: .5, jit: 0, r: [-.12, a, 0], ro: 'YXZ' }); } }
    });
    if (lvl >= 1) piece('bands', 2, S => { for (const u of lvl === 2 ? [.3, .58, .82] : [.4, .75]) S.cyl(lerp(.62, .32, u) + .03, .09, 0, .42 + u * (H - .42), 0, cu, { n: 4, l: L_METAL, r: [0, PI / 4, 0], rough: .45 }); });
    piece('claws', 3, S => { for (let k = 0; k < 4; k++) { const a = k * HPI + PI / 4, cs = Math.cos(a), sn = Math.sin(a); S.seg([cs * .22, H - .12, sn * .22], [cs * .46, H + .26, sn * .46], .06, .045, basL, { l: L_ROCK, n: 4 }); S.seg([cs * .46, H + .26, sn * .46], [cs * .26, H + .74, sn * .26], .045, .012, lvl ? cu : basL, { l: lvl ? L_METAL : L_ROCK, n: 4 }); } S.cyl(.34, .12, 0, H - .02, 0, basL, { n: 4, l: L_ROCK, r: [0, PI / 4, 0] }); });
    mounts.crystal = [0, H + .42, 0]; mounts.crystalS = [.2, .24, .29][lvl]; mounts.shards = [0, 2, 4][lvl]; mounts.rings = lvl === 2; mounts.top = H + 1.2; mounts.flame = null; mounts.lightAt = [0, H + .45, 0];
  },
  update(t, dt, d, lvl) {
    const tgt = findTarget(t.x, t.z, d.range[lvl], true, true);
    const was = t.charge;
    t.charge = tgt ? Math.min(1, t.charge + dt / d.rate[lvl]) : Math.max(0, t.charge - dt * .25);
    if (was < .68 && t.charge >= .68 && tgt) emit('spireCharge', { t });
    if (t.charge >= 1 && tgt) {
      const cp = t.w(t.mounts.crystal, _ap);
      t.charge = 0; const jr = envIs('wet') ? 3.8 : 3.0; let from = [cp.x, cp.y, cp.z], cur = tgt, dmg = d.dmg[lvl]; const hit = [], hops = [];
      for (let j = 0; j < d.jumps[lvl] && cur; j++) {
        hit.push(cur); const to = [cur.x, cur.y + cur.hitH, cur.z];
        hops.push({ from, to, j });
        const cx = cur.x, cz = cur.z; slowMonster(cur, d.slow[lvl], d.slowT[lvl]); hitMonster(cur, dmg, 'bolt', 0, 0, t);
        dmg *= .86; from = to; let nb = null, nd = jr * jr;
        for (const m of G.mons) { if (m.dead || m.hp <= 0 || !m.vis || m.burrowed || m.downT > 0 || hit.includes(m)) continue; const dd = dist2(cx, cz, m.x, m.z); if (dd < nd) { nd = dd; nb = m; } }
        cur = nb;
      }
      emit('bolt', { t, cp: [cp.x, cp.y, cp.z], tx: tgt.x, ty: tgt.y + 1.2, tz: tgt.z, hops, lvl });
    }
  },
});
