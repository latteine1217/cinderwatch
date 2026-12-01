
// 模擬向表現層傳遞離散事件的佇列；每 step 結束由 85-present.js 消化並清空。
const EV = [];
function emit(type, d) { EV.push(d ? Object.assign({}, d, { type }) : { type }); }
const G = {
  B: null, t: 0, gold: 0, lives: 20, maxLives: 20, wave: 0, slain: 0, level: 0, run: 1,
  towers: [], mons: [], men: [], arrows: [], shells: [], zones: [], hbars: [], phase: 'play',
};
// 塔種由 63-68 的 module 以 defTower 註冊；檔名數字決定 TOWER_KINDS 順序（選單與 AI 都依此順序）
const TOWER = {}, TOWER_KINDS = [], TOWER_MAX = 3;
function rangeInfo(d, l, nx) { return nx ? 'Next: range ' + d.range[l].toFixed(1) + ' · damage ' + d.dmg[l] : 'Range ' + d.range[l].toFixed(1) + ' · Damage ' + d.dmg[l]; }
function defTower(kind, M) { if (TOWER[kind]) throw new Error('duplicate tower kind ' + kind); TOWER[kind] = M; TOWER_KINDS.push(kind); return M; }
function availTowers() { return G.towersAvail || TOWER_KINDS; }
function towerAvailable(kind) { return availTowers().includes(kind); }
function auraRate(t) {
  if (t.def.ai.blocker || t.def.haste) return 1;
  let best = 0;
  for (const o of G.towers) {
    if (o === t || !o.alive || o.state !== 'active' || !o.def.haste) continue;
    const r = o.def.range[o.lvl];
    if (dist2(o.x, o.z, t.x, t.z) <= r * r && o.def.haste[o.lvl] > best) best = o.def.haste[o.lvl];
  }
  return 1 + best;
}
function inRevealAura(m) {
  for (const o of G.towers) {
    if (!o.alive || o.state !== 'active' || !o.def.reveal) continue;
    const r = o.def.range[o.lvl];
    if (dist2(o.x, o.z, m.x, m.z) <= r * r) return true;
  }
  return false;
}

function blueprint(kind, lvl) {
  const pieces = [], mounts = {};
  const piece = (id, order, fn) => {
    const S = new Soup(); fn(S); if (!S.verts) return; let minY = 1e9; for (let i = 1; i < S.P.length; i += 3) minY = Math.min(minY, S.P[i]);
    for (let i = 1; i < S.P.length; i += 3) S.P[i] -= minY; pieces.push({ id, order, y: minY, soup: S });
  };
  const w = COL.wood, wd = COL.woodD, wl = COL.woodL, st = COL.stone, sdk = COL.stoneD, sl = COL.stoneL, iron = COL.iron, rng = soupRng;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const brazier = (S, x, y, z, bs) => {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .5; S.seg([x + Math.cos(a) * bs * .42, y, z + Math.sin(a) * bs * .42], [x + Math.cos(a) * bs * .2, y + bs * .5, z + Math.sin(a) * bs * .2], .028, .028, iron, { l: L_METAL, n: 4 }); }
    S.cyl(bs * .3, bs * .22, x, y + bs * .56, z, iron, { n: 8, l: L_METAL, rt: 1.5, rough: .6 });
    S.cyl(bs * .4, .04, x, y + bs * .68, z, COL.ember, { n: 8, emis: .55, jit: 0 });
  };
  TOWER[kind].model({ piece, brazier, corners, mounts, w, wd, wl, st, sdk, sl, iron, rng }, Math.min(lvl, 2));
  // 第 3 級沿用第 2 級模型，加上金色台座與旗幟，各塔種不必另建模型
  if (lvl >= 3) piece('crest', 9, S => {
    S.cyl(1.3, .1, 0, .05, 0, mulC(COL.gold, .8), { n: 12, l: L_METAL, rough: .35 }); const x = -.95, z = .95, y1 = mounts.top + .5;
    S.seg([x, 0, z], [x, y1, z], .05, .035, wd, { l: L_WOOD, n: 4 }); S.sph(.09, x, y1 + .06, z, COL.gold, { l: L_METAL, w: 6, h: 4, smooth: false });
    const T = new Soup(); clothPanel(T, { x0: 0, x1: .72, yTop: 0, len: .52, z: 0, col: COL.gold, col2: COL.clothR, rng, nx: 4, ny: 3, rag: .1, sway: 1.1 }); S.merge(T, { p: [x + .04, y1 - .08, z], ao: null });
  });
  pieces.sort((a, b) => a.order - b.order);
  return { pieces, mounts };
}

// TOWER_RMUL：環境射程倍率（沙暴），與 TOWER_STUN 一樣只在該塔自己的 update 期間有效
let TOWER_STUN = false, TOWER_RMUL = 1;
function findTarget(x, z, range, air, ground, minRange = 0, hitsBurrow = false) {
  if (G.phase !== 'play' || TOWER_STUN) return null;
  range *= TOWER_RMUL;
  let best = null, bp = -1; const r2 = range * range, m2 = minRange * minRange;
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || !m.vis || m.downT > 0 || (m.burrowed && !hitsBurrow)) continue; if (m.fly ? !air : !ground) continue;
    const d = dist2(x, z, m.x, m.z); if (d > r2 || d < m2) continue;
    const sc = m.prog + (m.fly ? 2 : 0) + (m.def.boss ? -.0 : 0); if (sc > bp) { bp = sc; best = m; }
  }
  return best;
}
function aimPoint(m, dt, out) {
  if (m.fly) { out.x = m.x + m.vx * dt; out.y = m.y; out.z = m.z + m.vz * dt; return out; }
  const B = G.B, rt = B.paths[m.pi], adv = m.blocked ? 0 : m.spdNow * dt, s2 = Math.min(rt.L - .1, m.s + adv);
  pathAt(B, s2, out, m.pi); out.x += -out.tz * m.lat; out.z += out.tx * m.lat; out.y += m.hitH; return out;
}

const _ap = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

class Tower {
  constructor(pad, kind, idx) {
    this.pad = pad; this.kind = kind; this.idx = idx; this.lvl = 0; this.def = TOWER[kind];
    this.x = pad.x; this.y = pad.y; this.z = pad.z; this.yaw = pad.face; this.cs = Math.cos(this.yaw); this.sn = Math.sin(this.yaw);
    this.spent = this.def.cost[0]; this.state = 'build'; this.bt = 0; this.cool = rr(.2, .8); this.kills = 0; this.dealt = 0; this.alive = true; this.recent = 0;
    this.archers = []; this.men = []; this.respawn = 0; this.stun = 0; this.hexT = 0; this.hexMul = 1;
    this.gunYaw = 0; this.gunPitch = 0; this.recoil = 0; this.charge = 0; this.appear = 0;
    pad.tower = this;
    this.begin();
  }
  get range() { return this.def.range[this.lvl]; }
  w(l, out) { out.x = this.x + l[0] * this.cs + l[2] * this.sn; out.y = this.y + l[1]; out.z = this.z - l[0] * this.sn + l[2] * this.cs; return out; }
  begin() {
    const bp = blueprint(this.kind, this.lvl); this.mounts = bp.mounts; this.bt = 0; this.state = this.lvl ? 'upgrade' : 'build';
    const n = bp.pieces.length, gap = Math.min(.2, 1.45 / n);
    this.tEnd = .32 + n * gap + .3;
    this.archers.length = 0;
    emit('towerBuild', { t: this, bp, gap });
  }
  finish() {
    const mt = this.mounts, lvl = this.lvl, d = this.def;
    if (d.onFinish) d.onFinish(this, mt, lvl);
    this.state = 'active'; this.appear = 0;
    emit('towerFinish', { t: this });
  }
  upgrade() { if (this.lvl >= TOWER_MAX || this.state !== 'active') return false; this.lvl++; this.spent += this.def.cost[this.lvl]; for (const m of this.men) m.lvlUp = true; this.begin(); return true; }
  sell() {
    this.alive = false; this.pad.tower = null;
    for (const m of this.men) m.leave = true;
    emit('towerSell', { t: this });
  }
  update(dt) {
    const d = this.def, lvl = this.lvl; this.recent = Math.max(0, this.recent - dt * .25);
    if (this.state !== 'active') {
      this.bt += dt;
      if (this.bt >= this.tEnd) this.finish();
      return;
    }
    this.appear = Math.min(1, this.appear + dt * 2.2);
    TOWER_STUN = this.stun > 0;
    if (TOWER_STUN) this.stun -= dt;
    let hm = 1;
    if (this.hexT > 0) { this.hexT -= dt; if (this.hexT <= 0) { this.hexT = 0; this.hexMul = 1; } else hm = this.hexMul; }
    const k = envRate(this), ar = auraRate(this); TOWER_RMUL = envRange(this.pad);
    const edt = (hm === 1 ? dt : dt * hm) * k * (ar === 1 ? 1 : ar);
    this.cool -= edt;
    d.update(this, edt, d, lvl);
    TOWER_STUN = false; TOWER_RMUL = 1;
  }
}
const _ap2 = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

function shootArrow(x, y, z, m, dmg, tower) {
  const dist = Math.hypot(m.x - x, m.z - z), T = clamp(dist / 14, .22, .62), q = aimPoint(m, T, _ap2);
  G.arrows.push({ x0: x, y0: y, z0: z, tx: q.x, ty: q.y, tz: q.z, t: 0, T, m, dmg, tower, x, y, z, dx: 0, dy: 0, dz: 1, arc: .25 + dist * .07, alive: true, lI: 22, lCol: 0xff9040, lx: x, ly: y, lz: z });
}
function shootBolt(x, y, z, m, dmg, tower) {
  const dist = Math.hypot(m.x - x, m.z - z), T = clamp(dist / 24, .16, .48), q = aimPoint(m, T, _ap2);
  G.arrows.push({ x0: x, y0: y, z0: z, tx: q.x, ty: q.y, tz: q.z, t: 0, T, m, dmg, tower, x, y, z, dx: 0, dy: 0, dz: 1, arc: .12 + dist * .028, alive: true, heavy: true, lI: 0, lCol: 0xffe0a0, lx: x, ly: y, lz: z });
}
function updateProjectiles(dt) {
  const A = G.arrows, B = G.B;
  for (let i = A.length - 1; i >= 0; i--) {
    const a = A[i]; a.t += dt; const u = Math.min(1, a.t / a.T), m = a.m;
    if (m && !m.dead && m.hp > 0) { const q = aimPoint(m, Math.max(0, a.T - a.t), _ap2), k = Math.min(1, dt * 9); a.tx = lerp(a.tx, q.x, k); a.ty = lerp(a.ty, q.y, k); a.tz = lerp(a.tz, q.z, k); }
    const px = a.x, py = a.y, pz = a.z;
    a.x = lerp(a.x0, a.tx, u); a.z = lerp(a.z0, a.tz, u); a.y = lerp(a.y0, a.ty, u) + a.arc * 4 * u * (1 - u);
    const dx = a.x - px, dy = a.y - py, dz = a.z - pz, l = Math.hypot(dx, dy, dz) || 1; a.dx = dx / l; a.dy = dy / l; a.dz = dz / l;
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
    if (u >= 1) {
      a.alive = false; swapRemove(A, i);
      if (m && !m.dead && m.hp > 0 && dist2(a.tx, a.tz, m.x, m.z) < (a.heavy ? 1.35 : 1.0)) {
        if (a.heavy) {
          const mult = m.def.boss || m.sh > 0 || m.maxSh > 0 ? 1.4 : 1;
          emit('boltHit', { x: a.x, y: a.y, z: a.z, dx: a.dx, dz: a.dz, crit: mult > 1 });
          hitMonster(m, a.dmg * mult, 'pierce', a.dx, a.dz, a.tower);
        } else {
          emit('arrowHit', { x: a.x, y: a.y, z: a.z });
          hitMonster(m, a.dmg, 'arrow', a.dx, a.dz, a.tower);
        }
      } else if (!m || !m.fly) {
        const gy = B.heightAt(a.x, a.z);
        emit('arrowStick', { x: a.x, y: gy + .12, z: a.z, dx: a.dx, dy: Math.min(-.5, a.dy), dz: a.dz, gy, heavy: !!a.heavy });
      }
    }
  }
  const Sh = G.shells;
  for (let i = Sh.length - 1; i >= 0; i--) {
    const s = Sh[i]; s.t += dt; const u = Math.min(1, s.t / s.T);
    s.x = lerp(s.x0, s.tx, u); s.z = lerp(s.z0, s.tz, u); s.y = lerp(s.y0, s.ty, u) + s.arc * 4 * u * (1 - u);
    if (u >= 1) { swapRemove(Sh, i); explodeAt(s.tx, s.ty, s.tz, s.dmg, s.splash, s.tower); }
  }
}
function explodeAt(x, y, z, dmg, splash, tower) {
  emit('blast', { x, y, z, splash });
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || m.fly || !m.vis || m.downT > 0) continue;
    const d = Math.hypot(m.x - x, m.z - z); if (d > splash + m.rad) continue;
    const k = lerp(1, .45, sat(d / splash)), l = d || 1;
    hitMonster(m, dmg * k, 'blast', (m.x - x) / l, (m.z - z) / l, tower);
  }
}
