// 怪物資料與純模擬邏輯；外觀（rig/eyeAt/dress/fx/cast）、死亡樣式與特效在 85-present.js。
const MON = {
  skel: { name: 'Skeleton', hp: 34, spd: 1.35, rad: .27, mass: 1, bounty: 6, lives: 1, hitH: .75, top: 1.45, dmg: 6, atkT: .95, eye: [3.4, .9, .2], scale: 1, death: 'bones', blade: true },
  rat: { name: 'Giant rat', tip: 'Fast and frail. Comes in packs.', hp: 13, spd: 2.65, rad: .2, mass: .45, bounty: 3, lives: 1, hitH: .2, top: .5, dmg: 3, atkT: .6, eye: [3.2, .4, .3], scale: 1, death: 'fur', cat: 'swarm' },
  slime: { name: 'Slime', tip: 'Splits in two when it dies.', hp: 95, spd: .82, rad: .42, mass: 2.2, bounty: 9, lives: 1, hitH: .3, top: .75, dmg: 8, atkT: 1.2, eye: [1.8, 2.8, .4], scale: 1, death: 'goo', hop: [.95, 2.35], split: ['slimelet', 2] },
  slimelet: { name: 'Slimelet', hp: 30, spd: 1.2, rad: .26, mass: .9, bounty: 3, lives: 1, hitH: .2, top: .48, dmg: 4, atkT: 1.0, eye: [1.8, 2.8, .4], scale: .58, death: 'goo', hop: [1.25, 2.35], cat: 'swarm' },
  knight: { name: 'Skeleton knight', tip: 'Its armor turns most arrows.', hp: 118, spd: 1.0, rad: .3, mass: 2.2, bounty: 15, lives: 1, hitH: .8, top: 1.6, dmg: 11, atkT: 1.05, eye: [.5, 1.7, 3.4], scale: 1.08, armor: .35, death: 'bones', blade: true, cat: 'armor', tint: [.74, .78, .9] },
  bat: { name: 'Bat', tip: 'Flies over the road. Only archers and spires reach it.', hp: 20, spd: 2.3, rad: .22, mass: .3, bounty: 6, lives: 1, hitH: 0, top: .35, dmg: 0, atkT: 1, eye: [3.2, .5, .3], scale: 1.25, fly: true, death: 'bat', cat: 'air', alt: [2.9, 3.8], flap: 21 },
  ghoul: { name: 'Ghoul', tip: 'Runs faster the more it is hurt.', hp: 40, spd: 1.85, rad: .27, mass: .9, bounty: 7, lives: 1, hitH: .5, top: .95, dmg: 9, atkT: .7, eye: [3.2, 2.8, .6], scale: .62, frenzy: .55, death: 'flesh', tint: [1.24, 1.03, 1.9] },
  spider: { name: 'Cave spider', tip: 'Slips past your footmen.', hp: 20, spd: 2.25, rad: .24, mass: .4, bounty: 3, lives: 1, hitH: .18, top: .45, dmg: 4, atkT: .6, eye: [3.4, .3, .2], scale: 1, slip: true, death: 'bug', cat: 'swarm', tint: [.6, .55, .6] },
  scarab: { name: 'Scarab', hp: 9, spd: 2.5, rad: .15, mass: .2, bounty: 1, lives: 1, hitH: .1, top: .28, dmg: 2, atkT: .6, eye: [1.2, 3.0, 2.6], scale: .5, slip: true, death: 'bug', cat: 'swarm', tint: [1.5, 1.15, .45] },
  wolf: { name: 'Dire wolf', tip: 'Fast, and it bites hard.', hp: 38, spd: 2.7, rad: .3, mass: .9, bounty: 7, lives: 1, hitH: .4, top: .85, dmg: 12, atkT: .7, eye: [3.4, 2.6, .3], scale: 1, death: 'fur', cat: 'swarm', tint: [.8, .8, .9] },
  bomber: { name: 'Sapper', tip: 'Its powder keg blows up friend and foe.', hp: 38, spd: 1.55, rad: .27, mass: 1, bounty: 8, lives: 2, hitH: .75, top: 1.55, dmg: 0, atkT: 1, eye: [3.6, 1.4, .2], scale: 1, explode: { r: 1.7, dmg: 46, men: 30 }, death: 'bones', tint: [.95, .85, .75] },
  wraith: { name: 'Wraith', tip: 'Arrows and swords miss while it fades.', hp: 58, spd: 1.3, rad: .28, mass: 1, bounty: 11, lives: 1, hitH: .8, top: 1.5, dmg: 0, atkT: 1, eye: [.8, 2.4, 3.6], scale: 1, ghost: [1.7, 3.0], death: 'ghost' },
  toad: { name: 'Bog toad', tip: 'Covers ground in long hops.', hp: 78, spd: 1.0, rad: .38, mass: 1.8, bounty: 9, lives: 1, hitH: .3, top: .75, dmg: 9, atkT: 1.0, eye: [3.0, 2.4, .3], scale: 1, hop: [1.2, 2.5], death: 'flesh' },
  wisp: { name: 'Wisp', tip: 'A fast flyer. Easy to kill, hard to catch.', hp: 10, spd: 3.0, rad: .14, mass: .1, bounty: 2, lives: 1, hitH: 0, top: .3, dmg: 0, atkT: 1, eye: [1, 1, 1], scale: 1, fly: true, death: 'wisp', cat: 'air', alt: [1.3, 2.3], flap: 6, glow: 8 },
  drummer: { name: 'War drummer', tip: 'Speeds up everything near it.', hp: 92, spd: 1.15, rad: .3, mass: 1.6, bounty: 14, lives: 1, hitH: .8, top: 2.35, dmg: 6, atkT: 1, eye: [3.6, .6, .2], scale: 1.05, aura: [3.4, .3], death: 'bones' },
  gargoyle: { name: 'Gargoyle', tip: 'A flyer that shrugs off arrows.', hp: 75, spd: 1.6, rad: .32, mass: 1.2, bounty: 13, lives: 1, hitH: 0, top: .6, dmg: 0, atkT: 1, eye: [3.6, 1.2, .2], scale: 1.15, fly: true, armor: .5, death: 'rock', cat: 'air', alt: [2.4, 3.1], flap: 9 },
  necro: { name: 'Necromancer', tip: 'Raises skeletons as it walks.', hp: 105, spd: .85, rad: .3, mass: 1.6, bounty: 18, lives: 1, hitH: .8, top: 1.8, dmg: 5, atkT: 1.2, eye: [.6, 3.4, 1.0], scale: 1.08, summon: { type: 'skel', n: 2, every: 7.5, max: 3, hp: .6 }, death: 'bones', tint: [.7, .74, .7] },
  mummy: { name: 'Mummy', tip: 'Bursts into scarabs when it falls.', hp: 135, spd: .9, rad: .3, mass: 2, bounty: 14, lives: 1, hitH: .8, top: 1.55, dmg: 12, atkT: 1.1, eye: [.6, 3.0, 2.6], scale: 1.1, split: ['scarab', 3], death: 'bones', tint: [1.08, .95, .72] },
  brute: { name: 'Troll', tip: 'Heals unless you keep hitting it.', hp: 360, spd: .82, rad: .5, mass: 8, bounty: 30, lives: 2, hitH: 1.0, top: 1.95, dmg: 24, atkT: 1.4, eye: [3.4, 2.4, .4], scale: 1.5, regen: .035, death: 'flesh', cat: 'armor', tint: [.83, .8, 2.0] },
  golem: { name: 'Golem', tip: 'Shrugs off arrows and is hard to slow.', hp: 470, spd: .62, rad: .5, mass: 9, bounty: 34, lives: 2, hitH: 1.1, top: 2.1, dmg: 26, atkT: 1.5, eye: [3.2, 2.6, 1.6], scale: 1.5, armor: .35, slowRes: .5, death: 'rock', cat: 'armor' },
  brood: { name: 'Brood mother', tip: 'Bursts into spiders when it falls.', hp: 230, spd: .92, rad: .55, mass: 5, bounty: 24, lives: 2, hitH: .45, top: 1.05, dmg: 14, atkT: 1.0, eye: [3.4, .3, .2], scale: 2.3, split: ['spider', 5], death: 'bug', tint: [.7, .5, .6] },
  giant: { name: 'Bone Giant', tip: 'Slow and enormous. Hit it with everything.', hp: 1360, spd: .88, rad: .92, mass: 40, bounty: 200, lives: 5, hitH: 2.2, top: 4.0, dmg: 46, atkT: 1.7, eye: [5, .9, .2], scale: 2.7, boss: true, death: 'bones', blade: true, cat: 'armor' },
  ogre: { name: 'Ogre', tip: 'Smashes footmen aside.', hp: 1500, spd: .8, rad: 1.0, mass: 46, bounty: 200, lives: 5, hitH: 1.9, top: 3.4, dmg: 52, atkT: 1.8, eye: [4.5, 2.2, .3], scale: 2.6, boss: true, death: 'flesh', blade: true, cat: 'armor' },
  jotun: { name: 'Frost Jotun', tip: 'Its stomp freezes nearby towers.', hp: 1150, spd: .8, rad: 1.0, mass: 46, bounty: 200, lives: 5, hitH: 1.9, top: 3.6, dmg: 52, atkT: 1.8, eye: [.8, 2.4, 4], scale: 2.75, boss: true, stomp: { every: 10, r: 5.2, stun: 1.8 }, death: 'flesh', blade: true, cat: 'armor', tint: [1.0, 1.25, 3.4] },
  queen: { name: 'Brood Queen', tip: 'Keeps hatching spiders.', hp: 1150, spd: .85, rad: 1.1, mass: 40, bounty: 200, lives: 5, hitH: 1.0, top: 2.0, dmg: 40, atkT: 1.5, eye: [3.8, .3, .9], scale: 4.2, boss: true, summon: { type: 'spider', n: 2, every: 8, max: 99, hp: 1 }, death: 'bug', cat: 'armor', tint: [.85, .55, 1.0] },
  colossus: { name: 'Magma Colossus', tip: 'Speeds up when it is nearly dead.', hp: 1250, spd: .7, rad: 1.05, mass: 60, bounty: 200, lives: 5, hitH: 2.2, top: 4.3, dmg: 60, atkT: 2.0, eye: [4, 1.6, .3], scale: 3.0, boss: true, armor: .65, slowRes: .3, enrage: [.3, 1.35], death: 'rock', cat: 'armor', tint: [1.5, .5, .26] },
  king: { name: 'The Buried King', tip: 'Summons mummies to walk with him.', hp: 1050, spd: .8, rad: .92, mass: 40, bounty: 200, lives: 5, hitH: 2.2, top: 4.2, dmg: 46, atkT: 1.7, eye: [.6, 3.0, 2.6], scale: 2.7, boss: true, summon: { type: 'mummy', n: 1, every: 13, max: 99, hp: .45 }, death: 'bones', blade: true, cat: 'armor', tint: [1.2, 1.0, .55] },
  revenant: { name: 'Revenant', tip: 'Rises again after it first falls.', hp: 110, spd: 1.02, rad: .3, mass: 2.3, bounty: 18, lives: 1, hitH: .8, top: 1.6, dmg: 12, atkT: 1.05, eye: [3.6, .6, .4], scale: 1.12, armor: .5, revive: { hp: .45, delay: 2.4, max: 1 }, death: 'bones', blade: true, cat: 'armor', tint: [1.35, .48, .42], camp: 'ashen' },
  banshee: { name: 'Banshee', tip: 'A wailing flyer whose hex slows nearby towers.', hp: 62, spd: 1.45, rad: .28, mass: .8, bounty: 14, lives: 1, hitH: .75, top: 1.5, dmg: 0, atkT: 1, eye: [2.2, 1.6, 3.6], scale: .96, fly: true, hex: { r: 4.5, slow: .72, dur: 1.8 }, death: 'ghost', cat: 'air', alt: [1.6, 2.4], flap: 6, tint: [1.65, 1.65, 1.95], camp: 'ashen' },
  frosthound: { name: 'Frosthound', tip: 'Charges through footmen and shrugs off frost.', hp: 58, spd: 2.4, rad: .32, mass: 1.1, bounty: 10, lives: 1, hitH: .42, top: .9, dmg: 14, atkT: .72, eye: [.8, 2.4, 3.8], scale: 1.08, slowRes: .6, charge: { every: 5.5, dur: 1.4, spd: 1.65 }, death: 'fur', cat: 'swarm', tint: [.65, 1.45, 2.4], camp: 'frost' },
  rimeguard: { name: 'Rimeguard', tip: 'Its frost shield blocks slows; flaming arrows shatter it.', hp: 125, spd: .98, rad: .3, mass: 2.4, bounty: 17, lives: 1, hitH: .8, top: 1.6, dmg: 11, atkT: 1.05, eye: [.7, 2.2, 3.8], scale: 1.1, shield: { max: .45, delay: 6, weak: 'arrow' }, death: 'bones', blade: true, cat: 'armor', tint: [.95, 1.3, 1.85], camp: 'frost' },
  plaguebearer: { name: 'Plaguebearer', tip: 'Leaves a toxic pool on death that harms footmen and hastens bugs.', hp: 165, spd: .92, rad: .36, mass: 3.4, bounty: 18, lives: 1, hitH: .7, top: 1.35, dmg: 14, atkT: 1.2, eye: [1.6, 3.6, .4], scale: .85, hazard: { mode: 'death', r: 2, dur: 4.5, dps: 7, kind: 'poison' }, death: 'flesh', tint: [.65, 1.55, .45], camp: 'fen' },
  marshfly: { name: 'Marshfly', tip: 'Bursts into swift wisps when shot down.', hp: 34, spd: 1.95, rad: .24, mass: .4, bounty: 8, lives: 1, hitH: 0, top: .4, dmg: 0, atkT: 1, eye: [1.4, 3.6, .4], scale: 1.35, fly: true, split: ['wisp', 2], death: 'bat', cat: 'air', alt: [2.5, 3.4], flap: 19, tint: [.55, 2.2, .45], camp: 'fen' },
  cinderknight: { name: 'Cinderknight', tip: 'Armored sapper that detonates violently against footmen.', hp: 96, spd: 1.18, rad: .3, mass: 2.2, bounty: 16, lives: 2, hitH: .8, top: 1.6, dmg: 0, atkT: 1, eye: [3.8, 1.4, .2], scale: 1.1, armor: .28, explode: { r: 2, dmg: 55, men: 38 }, death: 'bones', cat: 'armor', tint: [1.75, .75, .28], camp: 'ember' },
  ashdrake: { name: 'Ashdrake', tip: 'Armored drake that surges forward once wounded.', hp: 95, spd: 1.5, rad: .34, mass: 1.5, bounty: 17, lives: 1, hitH: 0, top: .65, dmg: 0, atkT: 1, eye: [3.8, 1.0, .15], scale: 1.28, fly: true, armor: .4, enrage: [.5, 1.35], death: 'rock', cat: 'air', alt: [2.5, 3.3], flap: 8.5, tint: [1.85, .52, .26], camp: 'ember' },
  sandwurm: { name: 'Sandwurm', tip: 'Burrows past footmen and arrows. Bombard shells blast it out.', hp: 115, spd: 1.35, rad: .34, mass: 2.0, bounty: 15, lives: 1, hitH: .26, top: .65, dmg: 11, atkT: .85, eye: [3.6, 2.2, .4], scale: 1.35, burrow: [3.2, 2.4, 1.25], death: 'bug', tint: [1.85, 1.45, .68], camp: 'dunes' },
  anubis: { name: 'Anubis Priest', tip: 'Shielded priest that summons scarabs. Lightning breaks its ward.', hp: 120, spd: .88, rad: .3, mass: 1.8, bounty: 22, lives: 1, hitH: .8, top: 1.8, dmg: 6, atkT: 1.15, eye: [.6, 3.2, 3.0], scale: 1.12, summon: { type: 'scarab', n: 3, every: 7, max: 3, hp: .8 }, shield: { max: .35, delay: 7, weak: 'bolt' }, death: 'bones', tint: [1.6, 1.28, .55], camp: 'dunes' },
};
for (const k in MON) MON[k].spd *= .9;

// 能力 trait：key 與 MON 欄位同名，MON[type] 有該欄位就掛載，hook 的 p 是該欄位的值。
// 各 hook 依本表的 key 順序執行，順序沿用重構前 updateUnits/killMonster 的順序；summon 會消耗 rnd，調換會改變行為指紋。
const TRAITS = {
  explode: { tick(m) { if (!m.foe) return; m.hp = 0; killMonster(m, 'blast', 0, 0, null); return true; }, onGone(m, p) { blastAround(m, p); } },
  split: { onDeath(m, p) { if (G.mons.length >= 90) return; const [ty, n] = p, fl = MON[ty].fly; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; const q = spawnMonster(ty, fl ? { pi: m.pi, s: Math.max(.5, m.s - .15), x: m.x + u * .45, y: m.y, z: m.z - u * .4, hpMul: m.maxHp / m.def.hp, pop: 1 } : { pi: m.pi, s: Math.max(.5, m.s - .15 - .1 * Math.abs(u)), lat: clamp(m.lat + u * .34, -.95, .95), hpMul: m.maxHp / m.def.hp, pop: 1 }); if (fl) { q.vx = u * 2.4; q.vz = -u * 1.4; } else q.kl = u * 2.2; } } },
  regen: { tick(m, dt, c, p) { if (m.hp < m.maxHp && G.t - m.hitAt > 2.2) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * p * dt); } },
  ghost: { intang: true, tick(m, dt, c, p) { m.gT = (m.gT + dt) % (p[0] + p[1]); m.eth = m.gT < p[0] && !inRevealAura(m); } },
  aura: {
    // 單路保留 |Δs| 維持行為等價；多路改用世界距離避免跨路誤觸發
    pre(d, mons, p) { if (!d.vis || d.dying) return; const mp = G.B.paths.length > 1, r2 = p[0] * p[0]; for (const m of mons) if (m !== d && !m.dead && !m.fly && !m.def.boss && (mp ? dist2(m.x, m.z, d.x, d.z) < r2 : Math.abs(m.s - d.s) < p[0])) m.haste = p[1]; },
    tick(m, dt, c, p) { const b0 = m.beat; m.beat += dt * 7.5; if (m.vis && Math.floor(m.beat / TAU) !== Math.floor(b0 / TAU)) emit('auraBeat', { m, r: p[0] }); },
  },
  summon: {
    init(m, p) { m.sumT = p.every * rr(.45, .7); },
    tick(m, dt, c, p) {
      if (m.cast > 0) m.cast = Math.max(0, m.cast - dt * 1.1);
      if (!m.vis) return; m.sumT -= dt;
      if (m.sumT <= 0 && m.sumN < p.max && G.mons.length < 78) {
        const def = m.def, kids = []; m.sumT = p.every; m.sumN++; m.cast = 1;
        for (let i = 0; i < p.n; i++) kids.push(spawnMonster(p.type, { pi: m.pi, s: Math.max(.5, m.s - .6 - .3 * i - (def.boss ? 1.2 : 0)), lat: clamp(m.lat + (i - (p.n - 1) / 2) * .8 + rr(-.1, .1), -.9, .9), hpMul: (m.maxHp / def.hp) * p.hp, pop: 1 }));
        emit('summon', { m, kids });
      }
    },
  },
  stomp: {
    init(m, p) { m.stT = p.every * .6; },
    tick(m, dt, c, p) {
      if (!m.vis) return; m.stT -= dt; if (m.stT > 0) return;
      m.stT = p.every; m.stompN = (m.stompN || 0) + 1; const stunned = [];
      for (const tw of G.towers) if (tw.alive && tw.state === 'active' && dist2(tw.x, tw.z, m.x, m.z) < p.r * p.r) { tw.stun = p.stun; stunned.push(tw); }
      emit('stomp', { m, r: p.r, stunned });
    },
  },
  frenzy: { tick(m, dt, c, p) { c.want *= 1 + p * (1 - m.hp / m.maxHp); } },
  enrage: { tick(m, dt, c, p) { if (m.hp >= m.maxHp * p[0]) return; c.want *= p[1]; if (!m.rage) { m.rage = true; emit('enrage', { m }); } } },
  hop: { tick(m, dt, c, p) { if (!m.foe) m.hop = (m.hop + dt * p[0] * (1 - m.slowF * .6)) % 1; c.gait = (m.hop > .22 && m.hop < .62) ? p[1] : .1; } },
  shield: {
    init(m, p) { m.maxSh = m.sh = m.maxHp * p.max; },
    tick(m, dt, c, p) { if (m.sh < m.maxSh && G.t - m.hitAt > p.delay) m.sh = Math.min(m.maxSh, m.sh + m.maxSh * .1 * dt); },
  },
  hex: {
    init(m) { m.hexT = 0; },
    tick(m, dt, c, p) {
      if (!m.vis) return;
      m.hexT -= dt; if (m.hexT > 0) return;
      m.hexT = .5; const r2 = p.r * p.r, hit = [];
      for (const tw of G.towers) if (tw.alive && tw.state === 'active' && dist2(tw.x, tw.z, m.x, m.z) < r2) { tw.hexT = Math.max(tw.hexT, p.dur); tw.hexMul = Math.min(tw.hexMul || 1, p.slow); hit.push(tw); }
      if (hit.length) emit('hex', { m, towers: hit });
    },
  },
  burrow: {
    init(m) { m.burT = 0; m.burrowed = false; },
    tick(m, dt, c, p) {
      if (!m.vis) return;
      const was = m.burrowed, rev = inRevealAura(m);
      if (rev) { m.burT = 0; m.burrowed = false; }
      else { m.burT = (m.burT + dt) % (p[0] + p[1]); m.burrowed = m.burT >= p[0]; }
      if (m.burrowed !== was) { if (m.burrowed && m.foe) { m.foe = null; m.atk = -1; } const ev = { m, down: m.burrowed }; if (was && rev) ev.forced = true; emit('burrow', ev); }
      if (m.burrowed) c.want *= p[2];
    },
  },
  hazard: {
    init(m, p) { if (p.mode === 'step') m.hazT = p.every || 1.2; },
    tick(m, dt, c, p) {
      if (p.mode !== 'step' || !m.vis || m.dying) return;
      m.hazT -= dt; if (m.hazT <= 0) { m.hazT = p.every || 1.2; addZone(m.x, m.y, m.z, p); }
    },
    onDeath(m, p) { if (p.mode === 'death') addZone(m.x, m.y, m.z, p); },
  },
  revive: {
    tick(m, dt, c, p) {
      if (m.downT <= 0) return;
      m.downT -= dt; m.mv = 0; m.atk = -1; m.vf = 0; m.spdNow = 0;
      if (m.downT <= 0) { m.downT = 0; m.hp = m.maxHp * p.hp; m.flash = 1; m.pop = 1; emit('revive', { m }); }
      return true;
    },
  },
  charge: {
    init(m, p) { m.chgT = p.every * .35; m.chg = 0; m.chgHit = false; },
    tick(m, dt, c, p) {
      if (m.chg > 0) {
        c.want *= p.spd;
        if (m.foe && !m.foe.dead && !m.chgHit) {
          const f = m.foe; m.chgHit = true; m.chg = 0;
          const dx = f.x - m.x, dz = f.z - m.z, l = Math.hypot(dx, dz) || 1, dmg = Math.round(m.def.dmg * 1.25 * G.dmgMul);
          f.hp -= dmg * envManHurt(f); f.flash = 1; f.flinch = 1; f.x += dx / l * .55; f.z += dz / l * .55;
          emit('chargeHit', { m, f, dx, dz, l });
          if (f.hp <= 0) { killFootman(f, dx / l, dz / l); m.foe = null; }
          return;
        }
        m.chg = Math.max(0, m.chg - dt);
        return;
      }
      if (!m.vis || m.foe) return;
      m.chgT -= dt;
      if (m.chgT <= 0) { m.chg = p.dur; m.chgT = p.every; m.chgHit = false; emit('charge', { m }); }
    },
  },
  // 以下為戰役第 5 關世界 boss 強化用 trait，追加在尾端以維持既有 hook 與 rnd 順序。
  sweep: {
    init(m, p) { m.swpT = p.every * .55; },
    tick(m, dt, c, p) {
      if (!m.vis || m.dying) return;
      m.swpT -= dt; if (m.swpT > 0) return;
      m.swpT = p.every; const r2 = p.r * p.r, hits = [];
      for (const f of G.men) {
        if (f.dead || f.gone) continue;
        const dx = f.x - m.x, dz = f.z - m.z, d2 = dx * dx + dz * dz;
        if (d2 >= r2) continue;
        const l = Math.sqrt(d2), ux = l > 1e-4 ? dx / l : Math.sin(m.yaw), uz = l > 1e-4 ? dz / l : Math.cos(m.yaw);
        f.hp -= p.dmg * G.dmgMul * envManHurt(f); f.flash = 1; f.flinch = 1;
        f.x = clamp(f.x + ux * p.kb, -BH + 1, BH - 1); f.z = clamp(f.z + uz * p.kb, -BH + 1, BH - 1);
        if (m.foe === f) m.foe = null;
        hits.push(f);
        if (f.hp <= 0) killFootman(f, ux, uz);
      }
      emit('sweep', { m, r: p.r, hits });
    },
  },
  stompStorm: {
    init(m) { m._stN = 0; },
    tick(m, dt, c, p) { if ((m.stompN || 0) > m._stN) { m._stN = m.stompN; envForceStorm(p); } },
  },
  summonZone: {
    init(m) { m._smN = 0; },
    tick(m, dt, c, p) { if (m.sumN > m._smN) { m._smN = m.sumN; addZone(m.x, m.y, m.z, p); } },
  },
  stormShield: {
    tick(m, dt, c, p) { if (m.maxSh > 0 && m.sh < m.maxSh && !m.dying && envIs('sand') && G.env.on) m.sh = Math.min(m.maxSh, m.sh + m.maxSh * p * dt); },
  },
};
for (const ty in MON) { const d = MON[ty]; d.traits = Object.keys(TRAITS).filter(k => d[k]); d.intang = d.traits.some(k => TRAITS[k].intang); }

function spawnMonster(type, o = {}) {
  const B = G.B, def = MON[type], hpMul = o.hpMul || 1, bt = B.bio.tints, pi = o.pi || 0, rt = B.paths[pi] || B.paths[0], cv = B.caves[rt.caveIdx] || B.caves[0];
  const m = {
    type, def, pi, hp: def.hp * hpMul, maxHp: def.hp * hpMul, s: o.s === undefined ? .7 + rnd() * .5 : o.s, lat: o.lat === undefined ? rr(-.85, .85) : o.lat,
    x: 0, y: 0, z: 0, yaw: 0, ph: 0, mv: 1, vf: def.spd, spdNow: def.spd, spdMul: rr(.93, 1.07) * (o.spdMul || 1), slowT: 0, slowF: 0,
    flash: 0, flinch: 0, atk: -1, cd: rr(.1, .5), foe: null, prog: 0, vis: false, dead: false, dying: 0, ks: 0, kl: 0, hop: rnd(), rad: def.rad * (o.radMul || 1), mass: def.mass,
    hitH: def.hitH, scale: def.scale, fly: !!def.fly, torch: false, flame: null, tint: (bt && bt[type]) || def.tint || null, men: 0, struck: false, step: 0, alive: true, lI: 0, lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, vx: 0, vz: 0, pop: o.pop || 0,
    haste: 0, hitAt: -9, beat: 0, eth: false, gT: rnd() * 4, cast: 0, sumN: 0, sumT: 0, stT: 0, rage: false,
    sh: 0, maxSh: 0, hexT: 0, burT: 0, burrowed: false, hazT: 0, downT: 0, revN: 0, chgT: 0, chg: 0, chgHit: false, zHaste: 0, ex: null, xt: null,
    // 之後才寫入的欄位（trait、updateUnits、表現層 rigGear/火把）先宣告成與「不存在」等價的假值，所有怪物共用同一個 hidden class，避免熱路徑反覆 deopt
    lane: 0, home: 0, laneT: 0, endT: 0, alt: 0, side: 0, glowL: false, lCol: 0, stompN: 0, _stN: 0, _smN: 0, swpT: 0, _tx: 0, _tz: 0, _x0: 0, _z0: 0, _ls: 0,
    weapon: null, shield: null, helm: false, plate: false, claw: false, crown: false, drum: false, hood: false, keg: false, robe: false, staff: false, standard: false, wraps: false, shamble: false, heavy: false, wScale: 0,
  };
  const si = (m.lseed * 1e6) | 0; m.ph = h2(si, 1, 7) * 6; m.scale = def.scale * (.95 + h2(si, 2, 7) * .1); m.beat = h2(si, 3, 7) * 6;
  if (o.extra) { const xt = Object.keys(TRAITS).filter(k => o.extra[k]); m.ex = o.extra; if (xt.length) m.xt = xt; }
  for (const k of def.traits) { const T = TRAITS[k]; if (T.init) T.init(m, def[k]); }
  if (m.xt) for (const k of m.xt) { const T = TRAITS[k]; if (T.init) T.init(m, m.ex[k]); }
  m.home = m.lane = m.lat;
  if (def.glow) { m.glowL = true; m.lI = def.glow; m.lCol = B.bio.wispHex || 0xb0a0ff; }
  if (m.fly) {
    if (o.x !== undefined) { m.x = o.x; m.y = o.y; m.z = o.z; m.s = o.s; }
    else { m.x = cv.x + rr(-.5, .5); m.z = cv.z + rr(-1, 1); m.y = cv.y + 2.2; m.s = cv.s + rr(0, .6); }
    m.alt = rr(def.alt[0], def.alt[1]); m.side = rr(-1.1, 1.1) * (def.glow ? 1.4 : 1); m.vis = true;
  } else { const p = pathAt(B, m.s, _ap, pi); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat; m.y = p.y; }
  emit('monSpawn', { m });
  G.mons.push(m); return m;
}
function removeMonster(m) { m.dead = true; m.alive = false; if (m.foe) m.foe = null; emit('monRemove', { m }); }

function slowMonster(m, f, t) { if (m.sh > 0 || m.burrowed || m.downT > 0) return; if (m.def.boss) { f *= .4; t *= .6; } if (m.def.slowRes) f *= 1 - m.def.slowRes; m.slowF = Math.max(m.slowF, f); m.slowT = Math.max(m.slowT, t); }
function hitMonster(m, dmg, kind, dx, dz, tower) {
  if (m.dead || m.hp <= 0 || m.downT > 0) return false;
  if (m.burrowed) {
    if (kind === 'arrow' || kind === 'bolt' || kind === 'sword' || kind === 'pierce') { emit('monHit', { m, kind, burMiss: true }); return false; }
    if (kind === 'blast') { dmg *= 1.25; m.burrowed = false; m.burT = 0; emit('burrow', { m, down: false, forced: true }); }
  }
  if (m.eth) { if (kind === 'arrow' || kind === 'sword' || kind === 'pierce') { emit('monHit', { m, kind, ethMiss: true }); return false; } dmg *= .5; }
  let dealt = 0;
  if (m.sh > 0) {
    const sh = (m.ex && m.ex.shield) || m.def.shield, w = sh && sh.weak === kind ? 1.5 : 1, sd = dmg * w;
    if (sd < m.sh) { m.sh -= sd; dealt = sd; dmg = 0; }
    else { dealt = m.sh; dmg -= m.sh / w; m.sh = 0; emit('shieldBreak', { m }); }
  }
  if (kind === 'arrow' && m.def.armor && dmg > 0) { dmg *= m.def.armor; emit('monHit', { m, kind, armorPing: true }); }
  m.hp -= dmg; m.flash = 1; m.flinch = m.def.boss ? Math.max(m.flinch, .25) : 1; m.hitAt = G.t;
  const kb = (kind === 'blast' ? 2.6 : kind === 'pierce' ? 1.6 : kind === 'sword' ? 1.3 : kind === 'arrow' ? .7 : .2) / Math.sqrt(m.mass);
  if (!m.fly && (dx || dz)) { const p = pathAt(G.B, m.s, _ap, m.pi); m.ks += (dx * p.tx + dz * p.tz) * kb; m.kl += (-dx * p.tz + dz * p.tx) * kb; }
  if (tower) { tower.dealt += dealt + dmg; tower.recent += dealt + dmg; }
  if (m.hp <= 0) { killMonster(m, kind, dx, dz, tower); return true; }
  return false;
}
function blastAround(m, ex) {
  emit('monBlast', { x: m.x, y: m.y + .3, z: m.z });
  for (const o of G.mons) { if (o === m || o.dead || o.fly || o.hp <= 0) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < ex.r + o.rad) hitMonster(o, ex.dmg * (1 - .5 * d / (ex.r + o.rad)), 'blast', (o.x - m.x) / (d || 1), (o.z - m.z) / (d || 1), null); }
  for (const f of G.men) { if (f.dead) continue; const d = Math.hypot(f.x - m.x, f.z - m.z); if (d < ex.r) { f.hp -= ex.men * G.dmgMul * .6 * envManHurt(f); f.flash = 1; f.flinch = 1; if (f.hp <= 0) killFootman(f, (f.x - m.x) / (d || 1), (f.z - m.z) / (d || 1)); } }
}
function killMonster(m, kind, dx, dz, tower) {
  const def = m.def, rev = (m.ex && m.ex.revive) || def.revive;
  if (rev && m.revN < rev.max) {
    m.revN++; m.hp = 0; m.downT = rev.delay; m.foe = null; m.atk = -1; m.mv = 0; m.slowT = 0; m.slowF = 0;
    emit('monDown', { m, kind, dx: dx || 0, dz: dz || 0 }); return;
  }
  if (tower) tower.kills++;
  if (def.boss) { m.dying = 1.9; m.hp = 0; m.foe = null; G.slowmo = 1.4; emit('bossDying', { m }); return; }
  G.slain++; G.waveKills++;
  const bounty = Math.round(def.bounty * G.bountyMul), coins = clamp(Math.round(def.bounty / 3), 1, 6);
  G.gold += bounty;
  emit('monKill', { m, kind, dx: dx || 0, dz: dz || 0, bounty, coins });
  for (const k of def.traits) { const T = TRAITS[k]; if (T.onDeath) T.onDeath(m, def[k]); }
  if (m.xt) for (const k of m.xt) { const T = TRAITS[k]; if (T.onDeath) T.onDeath(m, m.ex[k]); }
  removeMonster(m);
  for (const k of def.traits) { const T = TRAITS[k]; if (T.onGone) T.onGone(m, def[k]); }
  if (m.xt) for (const k of m.xt) { const T = TRAITS[k]; if (T.onGone) T.onGone(m, m.ex[k]); }
}
function finishBoss(m) {
  G.slain++; G.waveKills++;
  const bounty = Math.round(m.def.bounty * G.bountyMul);
  G.gold += bounty;
  emit('bossDie', { m, bounty, coins: 26 });
  G.bossDown = true; removeMonster(m);
}

function spawnFootman(tower) {
  const d = tower.def, lvl = tower.lvl, door = tower.w(tower.mounts.door, {});
  const used = tower.men.map(f => f.slot); let slot = 0; while (used.includes(slot)) slot++;
  const f = {
    isMan: true, tower, slot, pi: tower.pad.pi || 0, x: door.x, y: door.y, z: door.z, yaw: tower.yaw, ph: 0, mv: 0, atk: -1, flinch: 0, flash: 0, hp: d.hp[lvl], maxHp: d.hp[lvl], dmg: d.dmg[lvl],
    rad: .26, mass: 7, s: tower.pad.s, lat: 0, onRoad: false, state: 'march', target: null, cd: rr(.2, .6), torch: slot === 0, gone: false, dead: false, vf: 0, scale: .9 + lvl * .05,
    struck: false, alive: true, lI: slot === 0 ? 32 : 0, lx: 0, ly: 0, lz: 0, lseed: 0, flame: null, leave: false, lvlUp: false, weapon: null, shield: null, age: 0, foes: 0, wScale: 0, _ls: 0,
  };
  emit('manSpawn', { f, door });
  tower.men.push(f); G.men.push(f); return f;
}
function killFootman(f, dx, dz) {
  f.dead = true; f.alive = false; f.gone = true;
  emit('manDie', { f, dx: dx || 0, dz: dz || 0 });
}
function slotPos(f, out) {
  const B = G.B, n = f.tower.def.n[f.tower.lvl], lat = (n === 2 ? [-.48, .48] : [-.66, 0, .66])[f.slot % n] || 0;
  const p = pathAt(B, f.tower.pad.s, out, f.tower.pad.pi || 0); p.x += -p.tz * lat; p.z += p.tx * lat; return p;
}
const _fp = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };
function footmanThink(f, dt) {
  const B = G.B, tw = f.tower; f.age += dt;
  if (f.lvlUp) { f.lvlUp = false; const d = tw.def, r = f.hp / f.maxHp; f.maxHp = d.hp[tw.lvl]; f.hp = f.maxHp * Math.max(r, .6); f.dmg = d.dmg[tw.lvl]; f.scale = .9 + tw.lvl * .05; }
  if (!tw.alive) f.leave = true;
  let gx, gz, face = null, speed = 2.1, fighting = false;
  const rally = slotPos(f, _fp), rs = tw.pad.s, rpi = tw.pad.pi || 0, mp = B.paths.length > 1;
  if (f.leave) { f.gone = true; f.alive = false; emit('manLeave', { f }); return; }
  let m = f.target;
  // 單路保留 |Δs| 維持行為等價；多路改用世界距離以支援匯合口跨線攔截
  if (m && (m.dead || m.hp <= 0 || m.burrowed || m.downT > 0 || (mp ? dist2(rally.x, rally.z, m.x, m.z) > 3.3 * 3.3 : Math.abs(m.s - rs) > 3.0) || m.dying)) { if (m.foe === f) m.foe = null; m.men = Math.max(0, m.men - 1); m = f.target = null; }
  if (!m && f.state !== 'march') {
    let best = null, bd = 1e9;
    for (const q of G.mons) { if (q.dead || q.fly || q.hp <= 0 || !q.vis || q.dying || q.def.intang || q.burrowed || q.downT > 0) continue; if (mp ? dist2(rally.x, rally.z, q.x, q.z) > 2.8 * 2.8 : Math.abs(q.s - rs) > 2.5) continue; const d = dist2(f.x, f.z, q.x, q.z) + q.men * 6; if (d < bd) { bd = d; best = q; } }
    if (best) { m = f.target = best; best.men++; }
  }
  if (m) {
    const p = pathAt(B, m.s, _ap, m.pi), reach = m.rad + f.rad + .14;
    gx = m.x + p.tx * reach; gz = m.z + p.tz * reach;
    const d = Math.hypot(m.x - f.x, m.z - f.z);
    face = Math.atan2(m.x - f.x, m.z - f.z);
    if (d < reach + .3) { fighting = true; if (!m.foe && !m.def.slip) m.foe = f; if (d < reach + .12) { gx = f.x; gz = f.z; } }
  } else { gx = rally.x; gz = rally.z; if (f.state === 'march' && Math.hypot(gx - f.x, gz - f.z) < .2) f.state = 'ready'; }
  const dx = gx - f.x, dz = gz - f.z, dl = Math.hypot(dx, dz);
  if (dl > .06) { const st = Math.min(dl, speed * dt); f.x += dx / dl * st; f.z += dz / dl * st; f.ph += st * 6.2; f.mv = damp(f.mv, 1, 12, dt); if (!fighting) face = Math.atan2(dx, dz); }
  else { f.mv = damp(f.mv, 0, 10, dt); if (!m) { const p = pathAt(B, rs, _ap, rpi); face = Math.atan2(-p.tx, -p.tz); } }
  if (face !== null) f.yaw = angDamp(f.yaw, face, 12, dt);
  f.cd -= dt;
  if (f.atk >= 0) {
    f.atk += dt / .58;
    if (f.atk >= .5 && !f.struck) { f.struck = true; if (m && !m.dead && Math.hypot(m.x - f.x, m.z - f.z) < m.rad + f.rad + .75) strike(f, m, f.dmg, true); }
    if (f.atk >= 1) { f.atk = -1; f.cd = rr(.3, .5); }
  } else if (fighting && f.cd <= 0) { f.atk = 0; f.struck = false; }
  f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
  let q;
  if (!mp) { q = pathNear(B, f.x, f.z, f.s, 20, f.pi); }
  else {
    let bd = 1e9;
    for (let k = 0; k < B.paths.length; k++) {
      const rk = B.paths[k], qk = pathNear(B, f.x, f.z, k === f.pi ? f.s : rk.L * .5, k === f.pi ? 20 : rk.n, k);
      const d = dist2(f.x, f.z, rk.px[qk.i], rk.pz[qk.i]);
      if (d < bd) { bd = d; q = qk; }
    }
  }
  f.pi = q.pi; f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
  f.y = f.onRoad ? B.paths[f.pi].py[q.i] + .03 : B.heightAt(f.x, f.z);
}
function strike(a, b, dmg, byMan) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, big = !!(a.def && a.def.boss);
  if (byMan) {
    emit('strike', { a, b, byMan: true, big: false, dx, dz, l });
    hitMonster(b, dmg, 'sword', dx / l, dz / l, a.tower); a.tower.recent += dmg * .5;
  } else {
    const hitList = big ? G.men.filter(f => !f.dead && Math.hypot(f.x - b.x, f.z - b.z) < 1.5) : [b];
    emit('strike', { a, b, byMan: false, big, dx, dz, l, hits: hitList });
    for (const f of hitList) {
      f.hp -= dmg * envManHurt(f); f.flash = 1; f.flinch = 1;
      if (f.hp <= 0) killFootman(f, dx / l, dz / l);
    }
  }
}

const _units = [], _trc = { want: 0, gait: 1 };
function updateUnits(dt) {
  const B = G.B, mons = G.mons, men = G.men, maxLatBase = ROAD_HALF + .04;
  for (let i = men.length - 1; i >= 0; i--) { const f = men[i]; if (f.gone) { swapRemove(men, i); continue; } footmanThink(f, dt); if (f.gone) swapRemove(men, i); }
  _units.length = 0;
  for (const m of mons) { m.haste = 0; if (!m.dead && !m.fly && !m.def.intang && !m.burrowed && !(m.downT > 0)) _units.push(m); }
  for (const d of mons) if (!d.dead) {
    for (const k of d.def.traits) { const T = TRAITS[k]; if (T.pre) T.pre(d, mons, d.def[k]); }
    if (d.xt) for (const k of d.xt) { const T = TRAITS[k]; if (T.pre) T.pre(d, mons, d.ex[k]); }
  }
  for (const f of men) if (!f.dead && f.onRoad) _units.push(f);
  const U = _units, nu = U.length;
  for (const m of mons) {
    if (m.dead) continue;
    m.flash = Math.max(0, m.flash - dt * 7); m.flinch = Math.max(0, m.flinch - dt * 4.2);
    if (m.slowT > 0) { m.slowT -= dt; if (m.slowT <= 0) m.slowF = 0; }
    if (m.fly) { updateBat(m, dt); continue; }
    const def = m.def, rt = B.paths[m.pi], L = rt.L, maxLat = Math.max(0, maxLatBase - m.rad * .7);
    if (m.dying > 0) {
      m.dying -= dt; m.flinch = .5 + .5 * Math.sin(m.dying * 22); m.mv = 0; m.atk = -1; m.y -= dt * .12;
      if (m.dying <= 0) finishBoss(m); continue;
    }
    if (m.foe && (m.foe.dead || m.foe.gone)) m.foe = null;
    const c = _trc; c.want = def.spd * m.spdMul * (1 - m.slowF) * (1 + m.haste + (m.zHaste || 0)) * envSpd(m); c.gait = 1;
    let gone = false;
    for (const k of def.traits) { const T = TRAITS[k]; if (T.tick && T.tick(m, dt, c, def[k])) { gone = true; break; } }
    if (!gone && m.xt) for (const k of m.xt) { const T = TRAITS[k]; if (T.tick && T.tick(m, dt, c, m.ex[k])) { gone = true; break; } }
    if (gone) continue;
    const want = c.want; let v = want * c.gait, obstacle = null, og = 9;
    if (def.boss) {
      if (!m.foe) for (const f of men) if (!f.dead && f.onRoad && f.pi === m.pi && f.s > m.s - .3 && f.s - m.s < 1.9 && Math.abs(f.lat - m.lat) < 1.4) { m.foe = f; break; }
      if (m.foe) v *= .55;
    } else if (m.foe) v = 0;
    else if (!def.intang && !m.burrowed) for (let j = 0; j < nu; j++) {
      const o = U[j]; if (o === m || (def.slip && o.isMan)) continue;
      let ds, dlat;
      if (o.pi === m.pi) {
        ds = o.s - m.s; if (ds <= 0 || ds > 1.7 + m.rad + o.rad) continue;
        dlat = Math.abs(o.lat - m.lat);
      } else {
        // 多路共用段／交會口跨路線單位改用世界座標投影跟車，減少重疊與推擠抖動
        const dx = o.x - m.x, dz = o.z - m.z; if (dx * dx + dz * dz > 9) continue;
        const p = pathAt(B, m.s, _ap, m.pi);
        ds = dx * p.tx + dz * p.tz; if (ds <= 0 || ds > 1.7 + m.rad + o.rad) continue;
        dlat = Math.abs(-dx * p.tz + dz * p.tx);
      }
      if (dlat > (m.rad + o.rad) * .92) continue;
      const gap = ds - (m.rad + o.rad), lim = Math.max(0, (o.vf || 0) + gap * 2.6);
      if (lim < v) { v = lim; obstacle = o; og = gap; }
    }
    if (!m.foe && obstacle && obstacle.isMan && og < .3 && obstacle.foes < 2) m.foe = obstacle;
    if (obstacle && v < want * .55 && !m.foe) {
      if (m.laneT === undefined || m.laneT <= 0) {
        m.laneT = .35; const first = rnd() < .5 ? 1 : -1;
        for (const d of [first * .5, -first * .5, first * 1.0, -first * 1.0]) {
          const cand = clamp(m.lat + d, -maxLat, maxLat); if (Math.abs(cand - m.lat) < .2) continue; let free = true;
          for (let j = 0; j < nu && free; j++) {
            const o = U[j]; if (o === m) continue;
            if (o.pi === m.pi) { const ds = o.s - m.s; if (ds < -.5 - o.rad || ds > 1.3 + o.rad) continue; if (Math.abs(o.lat - cand) < (m.rad + o.rad) * .97) free = false; }
            else { const dx = o.x - m.x, dz = o.z - m.z; if (dx * dx + dz * dz > 9) continue; const p = pathAt(B, m.s, _ap, m.pi), ds = dx * p.tx + dz * p.tz; if (ds < -.5 - o.rad || ds > 1.3 + o.rad) continue; const ol = m.lat + (-dx * p.tz + dz * p.tx); if (Math.abs(ol - cand) < (m.rad + o.rad) * .97) free = false; }
          }
          if (free) { m.lane = cand; break; }
        }
      } else m.laneT -= dt;
    } else if (!obstacle) m.lane = damp(m.lane, m.home, .25, dt);
    m.vf = v; m.spdNow = damp(m.spdNow, want * (m.foe ? (def.boss ? .55 : 0) : 1), 3, dt);
    const kd = Math.exp(-7 * dt); m.s += (v - m.ks * 0) * dt + m.ks * dt; m.lat += m.kl * dt; m.ks *= kd; m.kl *= kd;
    m.lat += clamp(m.lane - m.lat, -1.3 * dt, 1.3 * dt); m.lat = clamp(m.lat, -maxLat, maxLat); m.s = Math.max(.3, m.s);
    const moved = v * dt;
    if (def.death === 'fur' || def.death === 'bug') m.ph += moved * (def.boss ? 2.4 : def.death === 'bug' ? 9 / Math.sqrt(m.scale) : 7.5 / m.scale); else if (def.boss) m.ph += moved * 6.0 / m.scale * 1.15; else m.ph += moved * 5.6 / (m.scale || 1);
    m.mv = damp(m.mv, sat(v / (want * .5 + .01)), 10, dt);
    m.cd -= dt;
    if (m.atk >= 0) {
      m.atk += dt / def.atkT * 1.7;
      if (m.atk >= .5 && !m.struck) { m.struck = true; const f = m.foe; if (f && !f.dead && Math.hypot(f.x - m.x, f.z - m.z) < m.rad + f.rad + (def.boss ? 1.4 : .8)) strike(m, f, def.dmg * G.dmgMul, false); }
      if (m.atk >= 1) { m.atk = -1; m.cd = def.atkT * rr(.35, .5); }
    } else if (m.foe && m.cd <= 0) { m.atk = 0; m.struck = false; if (def.boss) emit('bossAttack', { m }); }
    if (def.boss && v > .05) { const st = Math.floor(m.ph / PI); if (st !== m.step) { m.step = st; const p = pathAt(B, m.s, _ap, m.pi), sd = (st & 1) ? 1 : -1; emit('bossStep', { m, x: m.x - p.tz * sd * .5, y: m.y + .05, z: m.z + p.tx * sd * .5 }); } }
    if (m.s >= L - .35) { leak(m); continue; }
  }
  for (const u of U) if (u.isMan) u.foes = 0;
  for (const m of mons) if (!m.dead && m.foe) m.foe.foes++;
  for (const m of mons) { if (m.dead || m.fly) continue; const p = pathAt(B, m.s, _ap, m.pi); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat; m.y = p.y + .02 - (m.dying > 0 ? (1.9 - m.dying) * .15 : 0); m._tx = p.tx; m._tz = p.tz; m._x0 = m.x; m._z0 = m.z; }
  for (let i = 0; i < nu; i++) {
    const a = U[i]; if (a.dead) continue;
    for (let j = i + 1; j < nu; j++) {
      const b = U[j]; if (b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z, rs = a.rad + b.rad, d2 = dx * dx + dz * dz;
      if (d2 >= rs * rs || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), ov = (rs - d) * .6, ma = a.isMan ? (a.target ? 9 : 4) : a.mass, mb = b.isMan ? (b.target ? 9 : 4) : b.mass, wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.x -= dx / d * ov * wa; a.z -= dz / d * ov * wa; b.x += dx / d * ov * wb; b.z += dz / d * ov * wb;
    }
  }
  for (const m of mons) {
    if (m.dead || m.fly || m.downT > 0) continue;
    const dx = m.x - m._x0, dz = m.z - m._z0, maxLat = Math.max(0, maxLatBase - m.rad * .7);
    if (dx || dz) { m.s = Math.max(.3, m.s + clamp(dx * m._tx + dz * m._tz, -.12, .12)); m.lat = clamp(m.lat + (-dx * m._tz + dz * m._tx), -maxLat, maxLat); }
    const p = pathAt(B, m.s, _ap, m.pi); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat;
    let yaw = Math.atan2(p.tx, p.tz); if (m.foe) yaw = Math.atan2(m.foe.x - m.x, m.foe.z - m.z);
    m.yaw = angDamp(m.yaw, yaw, m.def.boss ? 4 : 9, dt);
    const rt = B.paths[m.pi], cv = B.caves[rt.caveIdx] || B.caves[0];
    m.prog = B.paths.length === 1 ? m.s / rt.L : 1 - clamp((rt.L - m.s) / B.maxL, 0, 1);
    if (!m.vis && m.s > cv.s + 1.7) { m.vis = true; emit('monSeen', { mon: m.type, m }); }
    if (m.pop > 0) m.pop = Math.max(0, m.pop - dt * 3);
  }
}
function updateBat(m, dt) {
  const B = G.B, rt = B.paths[m.pi], cv = B.caves[rt.caveIdx] || B.caves[0], b = B.beacon, def = m.def, c = _trc;
  c.want = def.spd * m.spdMul * (1 - m.slowF); c.gait = 1;
  if (def.traits.length) for (const k of def.traits) { const T = TRAITS[k]; if (T.tick && T.tick(m, dt, c, def[k])) return; }
  if (m.xt) for (const k of m.xt) { const T = TRAITS[k]; if (T.tick && T.tick(m, dt, c, m.ex[k])) return; }
  const v = c.want;
  m.s = Math.min(rt.L, m.s + v * dt);
  const f = clamp(m.s / PATH_STEP, 0, rt.n - 1.001), i = Math.floor(f), u = f - i, dxp = rt.ax[i + 1] - rt.ax[i], dzp = rt.az[i + 1] - rt.az[i], dl = Math.hypot(dxp, dzp) || 1;
  const lat = m.side + Math.sin(G.t * (def.glow ? 2.6 : 1.7) + m.lseed * 3) * (def.glow ? .7 : .45), e = sat((m.s - (rt.L - 6)) / 6), e2 = e * e * (3 - 2 * e);
  const tx = lerp(lerp(rt.ax[i], rt.ax[i + 1], u) - dzp / dl * lat, b.x, e2), tz = lerp(lerp(rt.az[i], rt.az[i + 1], u) + dxp / dl * lat, b.z, e2);
  let vx = (tx - m.x) * 4, vz = (tz - m.z) * 4; const sp = Math.hypot(vx, vz), cap = v * 2.2 + .5; if (sp > cap) { vx *= cap / sp; vz *= cap / sp; }
  m.vx = damp(m.vx, vx, 8, dt); m.vz = damp(m.vz, vz, 8, dt); m.x += m.vx * dt; m.z += m.vz * dt;
  const ground = B.heightAt(m.x, m.z), k = sat((m.s - cv.s - 1.5) / 2.5);
  let top = Math.max(B.topAt(m.x, m.z), B.topAt(m.x + m.vx * .45, m.z + m.vz * .45));
  for (const t of G.towers) if (t.alive && dist2(t.x, t.z, m.x + m.vx * .3, m.z + m.vz * .3) < 3.2) top = Math.max(top, t.y + (t.mounts ? t.mounts.top : 2.5) + .4);
  let wantY = Math.max(ground + m.alt, lerp(ground + m.alt, top + (def.glow ? .45 : .7), k)) + (def.glow ? Math.sin(G.t * 2.3 + m.lseed * 5) * .3 : 0);
  wantY = lerp(wantY, b.y - .2, e2 * e2);
  m.y = damp(m.y, wantY, wantY > m.y ? 5 : 2.2, dt); if (sp > .05) m.yaw = angDamp(m.yaw, Math.atan2(m.vx, m.vz), 8, dt); m.ph += dt * def.flap;
  m.prog = (B.paths.length === 1 ? m.s / rt.L : 1 - clamp((rt.L - m.s) / B.maxL, 0, 1)) * .98;
  if (e >= 1 && (dist2(b.x, b.z, m.x, m.z) < .8 || (m.endT = (m.endT || 0) + dt) > 3)) leak(m);
}
function leak(m) {
  const n = m.def.lives;
  G.lives = Math.max(0, G.lives - n); G.leaks++; G.waveLeaks++; G.leakTypes[m.type] = (G.leakTypes[m.type] || 0) + n;
  emit('monLeak', { m });
  removeMonster(m);
}

// 地表危害區域（hazard trait）；上限 16 個，超過取代最舊者。
const POISON_BUGS = { spider: 1, scarab: 1, brood: 1 };
function addZone(x, y, z, p) {
  const zn = { x, y, z, r: p.r, dur: p.dur, t: p.dur, dps: p.dps, kind: p.kind };
  if (G.zones.length >= 16) G.zones.shift();
  G.zones.push(zn);
  emit('zone', { z: zn });
  return zn;
}
function updateZones(dt) {
  const Z = G.zones;
  for (const m of G.mons) if (m.zHaste) m.zHaste = 0;
  if (!Z.length) return;
  for (let i = Z.length - 1; i >= 0; i--) {
    const zn = Z[i]; zn.t -= dt;
    if (zn.t <= 0) { Z.splice(i, 1); continue; }
    const r2 = zn.r * zn.r;
    for (const f of G.men) {
      if (f.dead || f.gone) continue;
      if (dist2(f.x, f.z, zn.x, zn.z) <= r2) {
        f.hp -= zn.dps * G.dmgMul * dt * envManHurt(f);
        if (f.hp <= 0) killFootman(f, f.x - zn.x, f.z - zn.z);
      }
    }
    if (zn.kind === 'poison') {
      for (const m of G.mons) {
        if (m.dead || m.fly || !POISON_BUGS[m.type]) continue;
        if (dist2(m.x, m.z, zn.x, zn.z) <= r2) m.zHaste = .2;
      }
    }
  }
}
