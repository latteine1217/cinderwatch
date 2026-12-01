
const BH = 21, CHUNK = 7, NCH = 6, CELL = 0.5, ROAD_HALF = 1.25, PATH_STEP = 0.3;
const MAP_S = BH / 18, AREA_S = MAP_S * MAP_S, GATE_Z = -(BH - 6.6), KEEP_Z = GATE_Z - 0.95, CAVE_X = -(BH - 3.4), CAVE_IN = -(BH - 0.4), CAVE_OUT = -(BH - 6.0);

function segDist2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = sat(t);
  const cx = ax + dx * t, cz = az + dz * t, ex = px - cx, ez = pz - cz;
  return ex * ex + ez * ez;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = sat(t);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}
function segInter(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
}
function segInterC(ax, az, bx, bz, cx, cz, dx, dz) {
  const r0 = bx - ax, r1 = bz - az, s0 = dx - cx, s1 = dz - cz, den = r0 * s1 - r1 * s0;
  if (den < 1e-9 && den > -1e-9) return -1;
  const t = ((cx - ax) * s1 - (cz - az) * s0) / den, u = ((cx - ax) * r1 - (cz - az) * r0) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
}
const CR_T = new Float64Array(24);
for (let k = 0; k < 24; k++) CR_T[k] = k / 24;
// 平坦暫存緩衝做保守快篩，通過快篩的極少數候選再走原版 catmull/resample 確保結果逐位元不變
const _CX = new Float64Array(2048), _CZ = new Float64Array(2048), _SEG = new Float64Array(2048);
const _RX = new Float64Array(2048), _RZ = new Float64Array(2048);
const _PX = new Float64Array(2048), _PZ = new Float64Array(2048), _MX = new Float64Array(2048), _MZ = new Float64Array(2048);
function resampleFlat(ix, iz, inN, step, ox, oz, segs) {
  ox[0] = ix[0]; oz[0] = iz[0]; let on = 1, acc = 0;
  for (let i = 1; i < inN; i++) {
    let ax = ix[i - 1], az = iz[i - 1]; const bx = ix[i], bz = iz[i];
    let seg = segs ? segs[i] : ((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) ** 0.5;
    while (acc + seg >= step) {
      const rem = step - acc, t = rem / seg; ax += (bx - ax) * t; az += (bz - az) * t;
      ox[on] = ax; oz[on++] = az; seg -= rem; acc = 0;
    }
    acc += seg;
  }
  const lx = ix[inN - 1], lz = iz[inN - 1], ex = lx - ox[on - 1], ez = lz - oz[on - 1];
  if (ex * ex + ez * ez > step * step * 0.16) { ox[on] = lx; oz[on++] = lz; }
  return on;
}
function smoothFlat(pts, step, iters, ox, oz, minL) {
  let cn = 0, rawL = 0; const m = pts.length;
  for (let i = 0; i < m - 1; i++) {
    const p0 = pts[i > 0 ? i - 1 : 0], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2 < m ? i + 2 : m - 1];
    const ax = p0[0], bx = p1[0], cx = p2[0], dx = p3[0], az = p0[1], bz = p1[1], cz = p2[1], dz = p3[1];
    const x1 = (-ax + cx) * 0.5, x2 = (2 * ax - 5 * bx + 4 * cx - dx) * 0.5, x3 = (-ax + 3 * bx - 3 * cx + dx) * 0.5;
    const z1 = (-az + cz) * 0.5, z2 = (2 * az - 5 * bz + 4 * cz - dz) * 0.5, z3 = (-az + 3 * bz - 3 * cz + dz) * 0.5;
    for (let k = 0; k < 24; k++) {
      const t = CR_T[k];
      const vx = bx + t * (x1 + t * (x2 + t * x3)), vz = bz + t * (z1 + t * (z2 + t * z3));
      if (cn > 0) { const ex = vx - _CX[cn - 1], ez = vz - _CZ[cn - 1], sg = (ex * ex + ez * ez) ** 0.5; _SEG[cn] = sg; rawL += sg; }
      _CX[cn] = vx; _CZ[cn++] = vz;
    }
  }
  const ex = pts[m - 1][0] - _CX[cn - 1], ez = pts[m - 1][1] - _CZ[cn - 1], sg = (ex * ex + ez * ez) ** 0.5;
  _SEG[cn] = sg; rawL += sg;
  _CX[cn] = pts[m - 1][0]; _CZ[cn++] = pts[m - 1][1];
  if (rawL < minL) return 0;
  const rn = resampleFlat(_CX, _CZ, cn, step, _RX, _RZ, _SEG);
  if ((rn - 1) * step < minL) return 0;
  for (let k = 0; k < iters; k++) for (let i = 1; i < rn - 1; i++) {
    _RX[i] = _RX[i] * 0.5 + (_RX[i - 1] + _RX[i + 1]) * 0.25;
    _RZ[i] = _RZ[i] * 0.5 + (_RZ[i - 1] + _RZ[i + 1]) * 0.25;
  }
  return resampleFlat(_RX, _RZ, rn, step, ox, oz, null);
}
function curvFastBad(px, pz, i) {
  const dx1 = px[i] - px[i - 4], dz1 = pz[i] - pz[i - 4], dx2 = px[i + 4] - px[i], dz2 = pz[i + 4] - pz[i];
  const dot = dx1 * dx2 + dz1 * dz2;
  return dot <= 0 || dot * dot < 0.65 * (dx1 * dx1 + dz1 * dz1) * (dx2 * dx2 + dz2 * dz2);
}
function catmull(pts, step) {
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  raw.push(pts[pts.length - 1].slice());
  return resample(raw, step);
}
function resample(raw, step) {
  const out = [raw[0].slice()]; let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let ax = raw[i - 1][0], az = raw[i - 1][1]; const bx = raw[i][0], bz = raw[i][1];
    let seg = Math.hypot(bx - ax, bz - az);
    while (acc + seg >= step) {
      const t = (step - acc) / seg; ax = ax + (bx - ax) * t; az = az + (bz - az) * t; out.push([ax, az]);
      seg = Math.hypot(bx - ax, bz - az); acc = 0;
    }
    acc += seg;
  }
  const l = raw[raw.length - 1], o = out[out.length - 1];
  if (Math.hypot(l[0] - o[0], l[1] - o[1]) > step * 0.4) out.push(l.slice());
  return out;
}
function relax(poly, iters) {
  for (let k = 0; k < iters; k++) for (let i = 1; i < poly.length - 1; i++) {
    poly[i][0] = poly[i][0] * 0.5 + (poly[i - 1][0] + poly[i + 1][0]) * 0.25;
    poly[i][1] = poly[i][1] * 0.5 + (poly[i - 1][1] + poly[i + 1][1]) * 0.25;
  }
  return poly;
}
function polyMinDist(poly, x, z, i0 = 0, i1 = poly.length - 1) {
  let best = 1e9, bi = 0;
  for (let i = i0; i < i1; i++) { const d = segDist(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]); if (d < best) { best = d; bi = i; } }
  return [best, bi];
}

function tryRoad(rng, spec) {
  const zc = rng.range(-(BH - 11.5), BH - 9), kx = rng.range(0.5, BH - 7.5);
  const way = [[CAVE_IN, zc], [CAVE_OUT, zc]];
  const endA = [kx, GATE_Z + 5.2], endB = [kx, GATE_Z];
  let cur = way[1], dir = 0;
  const nMid = spec ? (spec.fork ? 6 : rng.int(spec.L[0] < 60 * MAP_S ? 3 : 4, spec.L[1] <= 70 * MAP_S ? 5 : spec.L[1] <= 76 * MAP_S ? 6 : 7)) : rng.int(4, 7);
  const clearOf = (px, pz, upto) => {
    for (let i = 0; i < upto; i++) {
      const d2 = segDist2(px, pz, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]);
      if (d2 < 38.44001 && (d2 < 38.43999 || segDist(px, pz, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 6.2)) return false;
    }
    return true;
  };
  for (let k = 0; k < nMid; k++) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = dir + rng.range(-2.3, 2.3), len = rng.range(5.5 * MAP_S, 11.5 * MAP_S);
      const px = cur[0] + Math.cos(a) * len, pz = cur[1] + Math.sin(a) * len;
      if (px < -(BH - 7.5) || px > BH - 3.8 || pz < GATE_Z + 4.9 || pz > BH - 3.8) continue;
      if (px + pz > 2 * BH - 12) continue;
      const dkx = px - kx;
      if (dkx < 6.5 && dkx > -6.5 && pz < GATE_Z + 7.4) continue;
      if (!clearOf(px, pz, way.length - 2)) continue;
      let bad = false;
      const cx0 = cur[0], cz0 = cur[1], dx = px - cx0, dz = pz - cz0;
      for (let i = 0; i < way.length - 2 && !bad; i++) {
        const w0 = way[i], w1 = way[i + 1];
        if (segInterC(cx0, cz0, px, pz, w0[0], w0[1], w1[0], w1[1]) >= 0) { bad = true; break; }
        for (let u = 0.25; u < 1; u += 0.25) {
          const ux = cx0 + dx * u, uz = cz0 + dz * u, d2 = segDist2(ux, uz, w0[0], w0[1], w1[0], w1[1]);
          if (d2 < 31.36001 && (d2 < 31.35999 || segDist(ux, uz, w0[0], w0[1], w1[0], w1[1]) < 5.6)) { bad = true; break; }
        }
      }
      if (bad) continue;
      const p = [px, pz];
      way.push(p); dir = Math.atan2(dz, dx); cur = p; ok = true;
    }
    if (!ok) return null;
  }
  way.push(endA, endB);
  const loL = spec ? spec.L[0] : Math.round(58 * MAP_S), hiL = spec ? spec.L[1] : Math.round(92 * MAP_S), gap = Math.round(10 / PATH_STEP);
  // 保守快篩：絕不誤殺可通過原版驗證的候選，僅提前排除確定失敗者
  const fn = smoothFlat(way, PATH_STEP, 10, _PX, _PZ, loL - 0.5);
  if (!fn) return null;
  _PX[fn - 1] = kx; _PZ[fn - 1] = GATE_Z;
  const fL = (fn - 1) * PATH_STEP;
  if (fL < loL - 0.5 || fL > hiL + 0.5) return null;
  for (let i = 0; i < fn; i++) {
    const x = _PX[i], z = _PZ[i], s = i * PATH_STEP, dkx = x - kx;
    if (x > BH - 2.65 || z > BH - 2.65 || z < GATE_Z - 0.25 || x + z > 2 * BH - 9.95) return null;
    if (s > 7.5 && x < -(BH - 5.75)) return null;
    if (s < fL - 6.0 && dkx < 5.55 && dkx > -5.55 && z < GATE_Z + 2.75) return null;
    if (s > 7.5 && s < fL - 6.5 && z < GATE_Z + 2.15) return null;
    if (i >= 4 && i < fn - 4 && curvFastBad(_PX, _PZ, i)) return null;
  }
  for (let i = 0; i < fn - gap; i += 4) {
    const x = _PX[i], z = _PZ[i];
    for (let j = i + gap; j < fn; j += 4) {
      const dx = _PX[j] - x, dz = _PZ[j] - z;
      if (dx * dx + dz * dz < 35.5) return null;
    }
  }
  for (let i = 0; i < fn - gap; i++) {
    const x = _PX[i], z = _PZ[i];
    for (let j = i + gap; j < fn; j += 2) {
      const dx = _PX[j] - x, dz = _PZ[j] - z;
      if (dx * dx + dz * dz < 35.5) return null;
    }
  }
  let poly = relax(catmull(way, PATH_STEP), 10);
  poly = resample(poly, PATH_STEP);
  poly[poly.length - 1] = [kx, GATE_Z];
  const n = poly.length, L = (n - 1) * PATH_STEP;
  if (L < loL || L > hiL) return null;
  for (let i = 0; i < n; i++) {
    const [x, z] = poly[i], s = i * PATH_STEP;
    if (x > BH - 2.7 || z > BH - 2.7 || z < GATE_Z - 0.2 || x + z > 2 * BH - 10) return null;
    if (s > 7 && x < -(BH - 5.8)) return null;
    if (s < L - 5.5 && Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) return null;
    if (s > 7 && s < L - 6 && (z < GATE_Z + 2.2)) return null;
    for (let j = i + gap; j < n; j += 2) if (Math.hypot(poly[j][0] - x, poly[j][1] - z) < 6.0) return null;
    if (i >= 4 && i < n - 4) {
      const a = Math.atan2(poly[i][1] - poly[i - 4][1], poly[i][0] - poly[i - 4][0]), b = Math.atan2(poly[i + 4][1] - poly[i][1], poly[i + 4][0] - poly[i][0]);
      if (Math.abs(angDiff(a, b)) > 0.62) return null;
    }
  }
  return { poly, L, zc, kx, way };
}

function tryStream(rng, road) {
  const { poly, L, kx } = road;
  for (let t = 0; t < 60; t++) {
    const sx = rng.range(-(BH - 8), BH - 6), sz = rng.range(-(BH - 5.5), BH - 16);
    if (Math.abs(sx - kx) < 7 && sz < GATE_Z + 4.4) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-(BH - 5), BH - 5) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(GATE_Z + 4.4, BH - 5);
    const mx = (sx + ex) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S), mz = (sz + ez) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    let cross = null, count = 0, bad = false;
    for (let i = 0; i < sp.length - 1 && !bad; i++) {
      for (let j = 0; j < poly.length - 1; j++) {
        const tt = segInter(sp[i], sp[i + 1], poly[j], poly[j + 1]);
        if (tt >= 0) {
          count++; if (count > 1) { bad = true; break; }
          const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(poly[j + 1][1] - poly[j][1], poly[j + 1][0] - poly[j][0]);
          let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
          cross = { i, j, s: j * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra };
        }
      }
    }
    if (bad || count !== 1) continue;
    if (cross.rel < 1.0 || cross.s < 9 || cross.s > L - 9) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (Math.hypot(x - cross.x, z - cross.z) > 3.4 && polyMinDist(poly, x, z)[0] < 3.3) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < GATE_Z + 2.4) bad = true;
      if (x < -(BH - 5.2)) bad = true;
    }
    if (bad) continue;
    return { pts: sp, cross, src: [sx, sz], front };
  }
  return null;
}

function choosePads(rng, road, stream, spec) {
  const { poly, L, kx } = road, cand = [];
  const off = ROAD_HALF + 2.0;
  for (let s = 7.5; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) {
      const x = poly[i][0] + nx * off * side, z = poly[i][1] + nz * off * side;
      if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < -(BH - 6.8)) continue;
      if (Math.abs(x - kx) < 6.4 && z < GATE_Z + 1.8) continue;
      if (z < -(BH - 5.4) || x + z < -(2 * BH - 15)) continue;
      const md = polyMinDist(poly, x, z);
      if (md[0] < off - 0.25) continue;
      if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) continue;
      let cov = 0; for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) cov += PATH_STEP;
      cand.push({ x, z, s: spec ? md[1] * PATH_STEP : s, side, cov });
    }
  }
  const pLo = spec ? spec.pads[0] : Math.round(8 * MAP_S), pHi = spec ? spec.pads[1] : Math.round(11 * MAP_S);
  if (cand.length < pLo) return null;
  cand.sort((p, q) => q.cov - p.cov);
  const pads = [], thirds = [0, 0, 0];
  const far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > dmin * dmin);
  if (!spec) {
    for (let pass = 0; pass < 2; pass++) for (let third = 0; third < 3; third++) {
      const c = cand.find(c => Math.min(2, Math.floor(c.s / L * 3)) === third && far(c, 4.6));
      if (c) { pads.push(c); thirds[third]++; }
    }
    for (const c of cand) { if (pads.length >= pHi) break; if (far(c, 4.6)) pads.push(c); }
    if (pads.length < pLo) return null;
    pads.sort((p, q) => p.s - q.s);
    return pads;
  }
  // 留 0.4 緩衝避開 finalizeBoard 的 pathNear 跨中點偏移，讓前後半段判定與 spec 一致
  const mid = L * 0.5, cap = pLo === pHi ? pLo : rng.int(pLo, pHi);
  const isF = c => c.s < mid - 0.4, isB = c => c.s >= mid + 0.4;
  let fCnt = 0, bCnt = 0;
  const take = c => { if (!c) return false; pads.push(c); thirds[Math.min(2, Math.floor(c.s / L * 3))]++; if (isF(c)) fCnt++; else bCnt++; return true; };
  if (spec.bias === 'front') {
    take(cand.find(c => c.s >= L * 2 / 3 && isB(c) && far(c, 4.6)));
    take(cand.find(c => isB(c) && far(c, 4.6)));
    take(cand.find(c => c.s < L / 3 && isF(c) && far(c, 4.6)));
    const bMax = Math.floor((cap - 2) / 2);
    for (const c of cand) { if (pads.length >= cap) break; if (isF(c) && far(c, 4.6)) take(c); }
    for (const c of cand) { if (pads.length >= cap || bCnt >= bMax) break; if (isB(c) && far(c, 4.6)) take(c); }
    if (pads.length < pLo || bCnt < 2 || fCnt < bCnt + 2) return null;
  } else {
    for (let pass = 0; pass < 2; pass++) for (let third = 0; third < 3; third++) {
      take(cand.find(c => Math.min(2, Math.floor(c.s / L * 3)) === third && (isF(c) || isB(c)) && far(c, 4.6)));
    }
    while (pads.length < cap) {
      const wantF = fCnt <= bCnt;
      const c = cand.find(c => (wantF ? isF(c) : isB(c)) && far(c, 4.6)) || (Math.abs(fCnt - bCnt) === 0 ? cand.find(c => (wantF ? isB(c) : isF(c)) && far(c, 4.6)) : null);
      if (!c) break;
      take(c);
    }
    if (pads.length < pLo || Math.abs(fCnt - bCnt) > 1 || thirds.some(t => t < 2)) return null;
  }
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

function tryForkBranch(rng, road, spec) {
  const { poly, L, kx } = road, n = poly.length, sLo = spec.shortL[0], sHi = spec.shortL[1];
  for (let i = 0; i < n; i++) { _PX[i] = poly[i][0]; _PZ[i] = poly[i][1]; }
  const iSpLo = Math.ceil(n * 0.15), iSpHi = Math.floor(n * 0.30);
  const iMgLo = Math.ceil(n * 0.70), iMgHi = Math.floor(n * 0.85);
  const jBuf = Math.round(3.0 / PATH_STEP);
  const pairs = [];
  for (let iS = iSpLo; iS <= iSpHi; iS += 4) for (let iM = iMgLo; iM <= iMgHi; iM += 4) {
    const A = poly[iS], B = poly[iM], D = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const sh = (iS + n - 1 - iM) * PATH_STEP, midLo = sLo - sh, midHi = sHi - sh;
    if (D < 10.5 || D > midHi - 0.35 || midHi < 13 || D < midLo - 5.5 * MAP_S) continue;
    pairs.push([iS, iM, D, sh]);
  }
  if (!pairs.length) return null;
  let best = null;
  const ctrl = [null, [0, 0], [0, 0], null];
  for (let k = 0; k < Math.min(48, pairs.length); k++) {
    const idx = k + Math.floor(rng() * (pairs.length - k));
    const tmp = pairs[k]; pairs[k] = pairs[idx]; pairs[idx] = tmp;
    const [iSplit, iMerge, D, shared] = pairs[k];
    const A = poly[iSplit], B = poly[iMerge], Ax = A[0], Az = A[1], Bx = B[0], Bz = B[1];
    const ux = (Bx - Ax) / D, uz = (Bz - Az) / D, nx = -uz, nz = ux;
    let sSum = 0;
    for (let i = iSplit; i <= iMerge; i++) sSum += (_PX[i] - Ax) * nx + (_PZ[i] - Az) * nz;
    const opp = sSum >= 0 ? -1 : 1;
    const midLo = Math.max(D + 0.2, sLo - shared), midHi = sHi - shared;
    const hEst = Math.sqrt(Math.max(0, Math.pow((midLo + midHi) * 0.5, 2) - D * D)) / 2.2;
    const iSpP = Math.min(n - 1, iSplit + 6), iSpM = Math.max(0, iSplit - 6);
    const iMgM = Math.max(0, iMerge - 6), iMgP = Math.min(n - 1, iMerge + 6);
    const aR0Out = Math.atan2(_PZ[iSpP] - Az, _PX[iSpP] - Ax);
    const aR0In = Math.atan2(Az - _PZ[iSpM], Ax - _PX[iSpM]);
    const aM0In = Math.atan2(Bz - _PZ[iMgM], Bx - _PX[iMgM]);
    const aM0Out = Math.atan2(_PZ[iMgP] - Bz, _PX[iMgP] - Bx);
    const cR0O = Math.cos(aR0Out), sR0O = Math.sin(aR0Out), cR0I = Math.cos(aR0In), sR0I = Math.sin(aR0In);
    const cM0I = Math.cos(aM0In), sM0I = Math.sin(aM0In), cM0O = Math.cos(aM0Out), sM0O = Math.sin(aM0Out);
    const abx = Bx - Ax, abz = Bz - Az, ox = nx * opp, oz = nz * opp;
    const minMidL = sLo - shared - 0.5;
    ctrl[0] = A; ctrl[3] = B;
    // 優先往長支另一側（opp）彎出，若該側空間緊再試平緩弧，確保不壓界且匯合順暢
    const hs = [[hEst, hEst], [hEst * 0.65, hEst * 0.65], [hEst * 1.25, hEst * 1.25], [hEst * 0.35, hEst * 1.15], [hEst * 1.15, hEst * 0.35], [2.4, 2.4], [1.0, 1.0], [-1.0, -1.0], [-2.2, -2.2]];
    for (const [h1, h2] of hs) {
      ctrl[1][0] = Ax + abx * 0.32 + ox * h1; ctrl[1][1] = Az + abz * 0.32 + oz * h1;
      ctrl[2][0] = Ax + abx * 0.68 + ox * h2; ctrl[2][1] = Az + abz * 0.68 + oz * h2;
      const fmn = smoothFlat(ctrl, PATH_STEP, 6, _MX, _MZ, minMidL);
      if (!fmn) continue;
      _MX[0] = Ax; _MZ[0] = Az; _MX[fmn - 1] = Bx; _MZ[fmn - 1] = Bz;
      const fL1 = (iSplit + fmn - 1 + (n - 1 - iMerge)) * PATH_STEP;
      if (fL1 < sLo - 0.5 || fL1 > sHi + 0.5) continue;
      const iOut = fmn > 6 ? 6 : fmn - 1, odx = _MX[iOut] - Ax, odz = _MZ[iOut] - Az, ol2 = odx * odx + odz * odz;
      const dRO = odx * cR0O + odz * sR0O, dRI = odx * cR0I + odz * sR0I;
      if ((dRO > 0 && dRO * dRO > 0.701 * ol2) || (dRI < 0 && dRI * dRI > 0.615 * ol2)) continue;
      const iIn = fmn > 7 ? fmn - 7 : 0, idx2 = Bx - _MX[iIn], idz2 = Bz - _MZ[iIn], il2 = idx2 * idx2 + idz2 * idz2;
      const dMI = idx2 * cM0I + idz2 * sM0I, dMO = idx2 * cM0O + idz2 * sM0O;
      if ((dMI > 0 && dMI * dMI > 0.701 * il2) || (dMO < 0 && dMO * dMO > 0.615 * il2)) continue;
      let bad = false;
      for (let i = 0; i < fmn; i++) {
        const x = _MX[i], z = _MZ[i], dkx = x - kx;
        if (x > BH - 2.65 || z > BH - 2.65 || z < GATE_Z - 0.25 || x + z > 2 * BH - 9.95 || x < -(BH - 5.75) || (dkx < 5.55 && dkx > -5.55 && z < GATE_Z + 2.75) || z < GATE_Z + 2.15) { bad = true; break; }
        if (i >= 4 && i < fmn - 4 && curvFastBad(_MX, _MZ, i)) { bad = true; break; }
      }
      if (bad) continue;
      for (let i = jBuf; i <= fmn - 1 - jBuf && !bad; i += 4) {
        const x = _MX[i], z = _MZ[i], dS = i * PATH_STEP, dM = (fmn - 1 - i) * PATH_STEP;
        const dxA = x - Ax, dzA = z - Az, dxB = x - Bx, dzB = z - Bz;
        const farBoth = dxA * dxA + dzA * dzA >= 36.5 && dxB * dxB + dzB * dzB >= 36.5;
        for (let j = 0; j < n; j += 4) {
          const dx = _PX[j] - x, dz = _PZ[j] - z, d2 = dx * dx + dz * dz;
          if (d2 < 35.5) {
            const djS = (j >= iSplit ? j - iSplit : iSplit - j) * PATH_STEP, djM = (j >= iMerge ? j - iMerge : iMerge - j) * PATH_STEP;
            if (farBoth || (dS + djS >= 10.5 && dM + djM >= 10.5)) { bad = true; break; }
            else if (djS >= 3.5 && djM >= 3.5 && d2 < 11.2) { bad = true; break; }
          }
        }
      }
      if (bad) continue;
      let maxW2 = 0;
      for (let i = jBuf; i <= fmn - 1 - jBuf && !bad; i++) {
        const x = _MX[i], z = _MZ[i];
        const dS = i * PATH_STEP, dM = (fmn - 1 - i) * PATH_STEP;
        const dxA = x - Ax, dzA = z - Az, dxB = x - Bx, dzB = z - Bz;
        const farBoth = dxA * dxA + dzA * dzA >= 36.5 && dxB * dxB + dzB * dzB >= 36.5;
        let best0 = 1e18;
        for (let j = 0; j < n; j++) {
          const dx = _PX[j] - x, dz = _PZ[j] - z, d2 = dx * dx + dz * dz;
          if (d2 < best0) best0 = d2;
          if (d2 < 35.5) {
            const djS = (j >= iSplit ? j - iSplit : iSplit - j) * PATH_STEP, djM = (j >= iMerge ? j - iMerge : iMerge - j) * PATH_STEP;
            if (farBoth || (dS + djS >= 10.5 && dM + djM >= 10.5)) { bad = true; break; }
            else if (djS >= 3.5 && djM >= 3.5 && d2 < 11.2) { bad = true; break; }
          }
        }
        if (best0 > maxW2) maxW2 = best0;
      }
      if (bad || maxW2 < 48.0) continue;
      const p1 = [Ax + abx * 0.32 + ox * h1, Az + abz * 0.32 + oz * h1];
      const p2 = [Ax + abx * 0.68 + ox * h2, Az + abz * 0.68 + oz * h2];
      let mid = relax(catmull([A, p1, p2, B], PATH_STEP), 6);
      mid = resample(mid, PATH_STEP);
      mid[0] = A.slice(); mid[mid.length - 1] = B.slice();
      const mn = mid.length, L1 = (iSplit + mn - 1 + (n - 1 - iMerge)) * PATH_STEP;
      if (L1 < sLo || L1 > sHi) continue;
      const aR1Out = Math.atan2(mid[Math.min(mn - 1, 6)][1] - Az, mid[Math.min(mn - 1, 6)][0] - Ax);
      const turnS = Math.abs(angDiff(aR0In, aR1Out));
      if (Math.abs(angDiff(aR0Out, aR1Out)) < 0.6 || turnS > 2.45) continue;
      const aM1In = Math.atan2(Bz - mid[Math.max(0, mn - 7)][1], Bx - mid[Math.max(0, mn - 7)][0]);
      const turnM = Math.abs(angDiff(aM1In, aM0Out));
      if (Math.abs(angDiff(aM0In, aM1In)) < 0.6 || turnM > 2.45) continue;
      let maxW = 0;
      for (let i = 0; i < mn && !bad; i++) {
        const [x, z] = mid[i];
        if (x > BH - 2.7 || z > BH - 2.7 || z < GATE_Z - 0.2 || x + z > 2 * BH - 10 || x < -(BH - 5.8) || (Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) || z < GATE_Z + 2.2) { bad = true; break; }
        if (i >= 4 && i < mn - 4) {
          const a = Math.atan2(mid[i][1] - mid[i - 4][1], mid[i][0] - mid[i - 4][0]);
          const b = Math.atan2(mid[i + 4][1] - mid[i][1], mid[i + 4][0] - mid[i][0]);
          if (Math.abs(angDiff(a, b)) > 0.62) { bad = true; break; }
        }
        const dS = i * PATH_STEP, dM = (mn - 1 - i) * PATH_STEP;
        const farBoth = Math.hypot(x - Ax, z - Az) >= 6.0 && Math.hypot(x - Bx, z - Bz) >= 6.0;
        if (i >= jBuf && i <= mn - 1 - jBuf) {
          let best0 = 1e9;
          for (let j = 0; j < n; j++) {
            const d = Math.hypot(poly[j][0] - x, poly[j][1] - z);
            if (d < best0) best0 = d;
            const djS = Math.abs(j - iSplit) * PATH_STEP, djM = Math.abs(j - iMerge) * PATH_STEP;
            if (farBoth || (dS + djS >= 10.0 && dM + djM >= 10.0)) { if (d < 6.0) { bad = true; break; } }
            else if (djS >= 3.0 && djM >= 3.0 && d < 3.4) { bad = true; break; }
          }
          if (best0 > maxW) maxW = best0;
        }
      }
      if (bad || maxW < 7.0) continue;
      // 確保短支線段不與長支交叉
      for (let i = 2; i < mn - 3 && !bad; i += 2) for (let j = 0; j < n - 2 && !bad; j += 2) {
        if (Math.abs(j - iSplit) < 4 || Math.abs(j - iMerge) < 4) continue;
        if (segInter(mid[i], mid[i + 2], poly[j], poly[j + 2]) >= 0) bad = true;
      }
      if (bad) continue;
      const sc = (h1 + h2 >= 0 ? 4 : 0) + Math.min(maxW, 13) * 0.5 - (turnS + turnM) * 1.4 - Math.abs(L1 - (sLo + sHi) * 0.5) * 0.25;
      if (!best || sc > best.sc) best = { mid, L1, iSplit, iMerge, iMerge1: iSplit + mn - 1, A, B, sc };
    }
    if (best && best.sc > 4) break;
  }
  if (!best) return null;
  best.poly1 = poly.slice(0, best.iSplit).concat(best.mid, poly.slice(best.iMerge + 1));
  return best;
}

function tryStreamFork(rng, road, fork) {
  const { poly, L, kx } = road, { mid, iSplit, L1, A, B } = fork;
  for (let t = 0; t < 80; t++) {
    const sx = rng.range(-(BH - 8), BH - 6), sz = rng.range(-(BH - 5.5), BH - 16);
    if (Math.abs(sx - kx) < 7 && sz < GATE_Z + 4.4) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6 || polyMinDist(mid, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-(BH - 5), BH - 5) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(GATE_Z + 4.4, BH - 5);
    const mx = (sx + ex) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S), mz = (sz + ez) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    const crosses = []; let c0 = 0, c1 = 0, bad = false;
    const scan = (pts, pi, sOff) => {
      let cnt = 0;
      for (let i = 0; i < sp.length - 1 && !bad; i++) {
        for (let j = 0; j < pts.length - 1; j++) {
          const tt = segInter(sp[i], sp[i + 1], pts[j], pts[j + 1]);
          if (tt >= 0) {
            cnt++; if (cnt > 1) { bad = true; break; }
            const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]);
            let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
            crosses.push({ pi, i, j: sOff + j, s: (sOff + j) * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra });
          }
        }
      }
      return cnt;
    };
    c0 = scan(poly, 0, 0); if (bad) continue;
    c1 = scan(mid, 1, iSplit); if (bad || crosses.length < 1 || crosses.length > 2) continue;
    if (crosses.length === 2 && Math.hypot(crosses[0].x - crosses[1].x, crosses[0].z - crosses[1].z) < 5.0) continue;
    for (const cr of crosses) {
      const rL = cr.pi === 0 ? L : L1;
      if (cr.rel < 1.0 || cr.s < 9 || cr.s > rL - 9) { bad = true; break; }
      if (Math.hypot(cr.x - A[0], cr.z - A[1]) < 4.8 || Math.hypot(cr.x - B[0], cr.z - B[1]) < 4.8) { bad = true; break; }
    }
    if (bad) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (crosses.every(cr => Math.hypot(x - cr.x, z - cr.z) > 3.4) && (polyMinDist(poly, x, z)[0] < 3.3 || polyMinDist(mid, x, z)[0] < 3.3)) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < GATE_Z + 2.4) bad = true;
      if (x < -(BH - 5.2)) bad = true;
    }
    if (bad) continue;
    return { pts: sp, crosses, src: [sx, sz], front };
  }
  return null;
}

function chooseForkPads(rng, road, fork, stream, spec) {
  const { poly, L, kx } = road, { mid, iSplit, iMerge, A, B } = fork;
  const off = ROAD_HALF + 2.0, cand = [];
  const loop = poly.slice(iSplit, iMerge + 1).concat(mid.slice(1, -1).reverse());
  const addCand = (x, z) => {
    if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < -(BH - 6.8)) return;
    if (Math.abs(x - kx) < 6.4 && z < GATE_Z + 1.8) return;
    if (z < -(BH - 5.4) || x + z < -(2 * BH - 15)) return;
    if (Math.hypot(x - A[0], z - A[1]) < 3.3 || Math.hypot(x - B[0], z - B[1]) < 3.3) return;
    const d0 = polyMinDist(poly, x, z), d1 = polyMinDist(mid, x, z);
    if (d0[0] < off - 0.25 || d1[0] < off - 0.25) return;
    if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) return;
    let cov0 = 0, cov1 = 0, covAll = 0;
    for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) { covAll += PATH_STEP; if (j >= iSplit && j <= iMerge) cov0 += PATH_STEP; }
    for (let j = 1; j < mid.length - 1; j++) if (dist2(x, z, mid[j][0], mid[j][1]) < 36) { covAll += PATH_STEP; cov1 += PATH_STEP; }
    if (covAll < 2.0) return;
    const inner = pointInPoly(x, z, loop);
    const mergeDual = Math.hypot(x - B[0], z - B[1]) <= 7.8 && cov0 >= 2.1 && cov1 >= 2.1;
    const pi = d1[0] < d0[0] ? 1 : 0, s = pi === 0 ? d0[1] * PATH_STEP : (iSplit + d1[1]) * PATH_STEP;
    cand.push({ x, z, s, pi, cov: covAll, cov0, cov1, inner, mergeDual });
  };
  for (let s = 7.5; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) addCand(poly[i][0] + nx * off * side, poly[i][1] + nz * off * side);
  }
  for (let i = 4; i < mid.length - 4; i += 3) {
    const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) addCand(mid[i][0] + nx * off * side, mid[i][1] + nz * off * side);
  }
  // 補充匯合口周邊與菱形內側格點候選，確保關鍵雙線位與內側位不會漏掉
  for (const r of [3.5, 4.6, 5.8]) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; addCand(B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r); }
  let x0 = 99, x1 = -99, z0 = 99, z1 = -99;
  for (const p of loop) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  for (let gx = Math.ceil(x0); gx <= x1; gx += 1.4) for (let gz = Math.ceil(z0); gz <= z1; gz += 1.4) if (pointInPoly(gx, gz, loop)) addCand(gx, gz);
  const pLo = spec.pads[0], pHi = spec.pads[1];
  if (cand.length < pLo) return null;
  const cap = pLo === pHi ? pLo : rng.int(pLo, pHi);
  const pads = [], far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > dmin * dmin);
  let mergeCnt = 0, innerCnt = 0, sumC0 = 0, sumC1 = 0;
  const take = c => { if (!c) return false; pads.push(c); if (c.mergeDual) mergeCnt++; if (c.inner) innerCnt++; sumC0 += c.cov0; sumC1 += c.cov1; return true; };
  const mergeC = cand.filter(c => c.mergeDual).sort((a, b) => (Math.min(b.cov0, b.cov1) * 2 + b.cov) - (Math.min(a.cov0, a.cov1) * 2 + a.cov));
  const wantMerge = rng.chance(0.55) ? 2 : 1;
  for (const c of mergeC) { if (mergeCnt >= wantMerge) break; if (far(c, 4.6)) take(c); }
  if (mergeCnt < 1) return null;
  const innerC = cand.filter(c => c.inner).sort((a, b) => b.cov - a.cov);
  for (const c of innerC) { if (innerCnt >= 2) break; if (far(c, 4.6)) take(c); }
  if (innerCnt < 2) return null;
  cand.sort((a, b) => b.cov - a.cov);
  while (pads.length < cap) {
    const need1 = sumC1 < sumC0 * 0.75;
    let best = null, bs = -1;
    for (const c of cand) {
      if (!far(c, 4.6)) continue;
      const sc = c.cov + (need1 ? c.cov1 * 0.8 : c.cov0 * 0.4);
      if (sc > bs) { bs = sc; best = c; }
    }
    if (!best) break;
    take(best);
  }
  if (pads.length < pLo) return null;
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function* genForkLayoutSteps(seed, spec) {
  const rng = makeRng(seed * 7919 + 13);
  let best = null, found = 0, attempts = 0;
  const midL = (spec.L[0] + spec.L[1]) * 0.5, midS = (spec.shortL[0] + spec.shortL[1]) * 0.5;
  for (let attempt = 0; attempt < 7500; attempt++) {
    attempts = attempt + 1;
    const road = tryRoad(rng, spec);
    if (road) {
      const fork = tryForkBranch(rng, road, spec);
      if (fork) {
        const stream = tryStreamFork(rng, road, fork);
        if (stream) {
          const pads = chooseForkPads(rng, road, fork, stream, spec);
          if (pads) {
            const score = fork.sc - Math.abs(road.L - midL) * 0.3 - Math.abs(fork.L1 - midS) * 0.35 + pads.filter(p => p.inner).length * 2 + stream.crosses.length * 1.5 + rng() * 4;
            if (!best || score > best.score) best = { road, fork, stream, pads, score };
            if (++found >= 2) break;
            if (attempt > 300 && best) break;
          }
        }
      }
    }
    if ((attempt & 127) === 127) yield 128;
  }
  if (!best) return null;
  const { road, fork, stream, pads } = best;
  const cave = { x: CAVE_X, z: road.zc, side: '-x' };
  const crosses = stream.crosses, cross = crosses[0];
  const p0 = { id: 0, caveIdx: 0, pts: road.poly, L: road.L, drawFrom: 0, drawTo: road.poly.length - 1, uniqFrom: fork.iSplit, uniqTo: fork.iMerge };
  const p1 = { id: 1, caveIdx: 0, pts: fork.poly1, L: fork.L1, drawFrom: fork.iSplit, drawTo: fork.iMerge1, uniqFrom: fork.iSplit, uniqTo: fork.iMerge1, split0: fork.iSplit, merge0: fork.iMerge };
  const junctions = [
    { x: fork.A[0], z: fork.A[1], i0: fork.iSplit, i1: fork.iSplit, kind: 'split' },
    { x: fork.B[0], z: fork.B[1], i0: fork.iMerge, i1: fork.iMerge1, kind: 'merge' },
  ];
  return {
    seed, attempts, fork: true, pts: road.poly, L: road.L, cave, gate: { x: road.kx, z: GATE_Z }, kx: road.kx,
    paths: [p0, p1], caves: [cave], crosses, junctions,
    stream: stream.pts, cross, streamFront: stream.front, pads, mirrored: false,
  };
}
function genForkLayout(seed, spec) { const it = genForkLayoutSteps(seed, spec); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

function tryDualRoad0(rng, spec) {
  // 雙入口主路線：城堡略偏東、主洞略偏南，為 −z 山壁西端的側洞留出開闊出口
  const zc = rng.range(-3.0, BH - 9), kx = rng.range(2.5, BH - 7.5);
  const way = [[CAVE_IN, zc], [CAVE_OUT, zc]];
  const endA = [kx, GATE_Z + 5.2], endB = [kx, GATE_Z];
  let cur = way[1], dir = 0;
  const nMid = spec.L[1] <= 82 ? rng.int(4, 6) : rng.int(5, 6);
  const clearOf = (px, pz, upto) => {
    for (let i = 0; i < upto; i++) {
      const d2 = segDist2(px, pz, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]);
      if (d2 < 38.44001 && (d2 < 38.43999 || segDist(px, pz, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 6.2)) return false;
    }
    return true;
  };
  for (let k = 0; k < nMid; k++) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = dir + rng.range(-2.3, 2.3), len = rng.range(5.5 * MAP_S, 11.5 * MAP_S);
      const px = cur[0] + Math.cos(a) * len, pz = cur[1] + Math.sin(a) * len;
      if (px < -(BH - 7.5) || px > BH - 3.8 || pz < GATE_Z + 4.9 || pz > BH - 3.8) continue;
      if (px + pz > 2 * BH - 12) continue;
      const dkx = px - kx;
      if (dkx < 6.5 && dkx > -6.5 && pz < GATE_Z + 7.4) continue;
      if (!clearOf(px, pz, way.length - 2)) continue;
      let bad = false;
      const cx0 = cur[0], cz0 = cur[1], dx = px - cx0, dz = pz - cz0;
      for (let i = 0; i < way.length - 2 && !bad; i++) {
        const w0 = way[i], w1 = way[i + 1];
        if (segInterC(cx0, cz0, px, pz, w0[0], w0[1], w1[0], w1[1]) >= 0) { bad = true; break; }
        for (let u = 0.25; u < 1; u += 0.25) {
          const ux = cx0 + dx * u, uz = cz0 + dz * u, d2 = segDist2(ux, uz, w0[0], w0[1], w1[0], w1[1]);
          if (d2 < 31.36001 && (d2 < 31.35999 || segDist(ux, uz, w0[0], w0[1], w1[0], w1[1]) < 5.6)) { bad = true; break; }
        }
      }
      if (bad) continue;
      const p = [px, pz];
      way.push(p); dir = Math.atan2(dz, dx); cur = p; ok = true;
    }
    if (!ok) return null;
  }
  way.push(endA, endB);
  const loL = spec.L[0], hiL = spec.L[1], gap = Math.round(10 / PATH_STEP);
  const fn = smoothFlat(way, PATH_STEP, 10, _PX, _PZ, loL - 0.5);
  if (!fn) return null;
  _PX[fn - 1] = kx; _PZ[fn - 1] = GATE_Z;
  const fL = (fn - 1) * PATH_STEP;
  if (fL < loL - 0.5 || fL > hiL + 0.5) return null;
  for (let i = 0; i < fn; i++) {
    const x = _PX[i], z = _PZ[i], s = i * PATH_STEP, dkx = x - kx;
    if (x > BH - 2.65 || z > BH - 2.65 || z < GATE_Z - 0.25 || x + z > 2 * BH - 9.95) return null;
    if (s > 7.5 && x < -(BH - 5.75)) return null;
    if (s < fL - 6.0 && dkx < 5.55 && dkx > -5.55 && z < GATE_Z + 2.75) return null;
    if (s > 7.5 && s < fL - 6.5 && z < GATE_Z + 2.15) return null;
    if (i >= 4 && i < fn - 4 && curvFastBad(_PX, _PZ, i)) return null;
  }
  for (let i = 0; i < fn - gap; i += 4) {
    const x = _PX[i], z = _PZ[i];
    for (let j = i + gap; j < fn; j += 4) {
      const dx = _PX[j] - x, dz = _PZ[j] - z;
      if (dx * dx + dz * dz < 35.5) return null;
    }
  }
  for (let i = 0; i < fn - gap; i++) {
    const x = _PX[i], z = _PZ[i];
    for (let j = i + gap; j < fn; j += 2) {
      const dx = _PX[j] - x, dz = _PZ[j] - z;
      if (dx * dx + dz * dz < 35.5) return null;
    }
  }
  let poly = relax(catmull(way, PATH_STEP), 10);
  poly = resample(poly, PATH_STEP);
  poly[poly.length - 1] = [kx, GATE_Z];
  const n = poly.length, L = (n - 1) * PATH_STEP;
  if (L < loL || L > hiL) return null;
  for (let i = 0; i < n; i++) {
    const [x, z] = poly[i], s = i * PATH_STEP;
    if (x > BH - 2.7 || z > BH - 2.7 || z < GATE_Z - 0.2 || x + z > 2 * BH - 10) return null;
    if (s > 7 && x < -(BH - 5.8)) return null;
    if (s < L - 5.5 && Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) return null;
    if (s > 7 && s < L - 6 && z < GATE_Z + 2.2) return null;
    for (let j = i + gap; j < n; j += 2) if (Math.hypot(poly[j][0] - x, poly[j][1] - z) < 6.0) return null;
    if (i >= 4 && i < n - 4) {
      const a = Math.atan2(poly[i][1] - poly[i - 4][1], poly[i][0] - poly[i - 4][0]), b = Math.atan2(poly[i + 4][1] - poly[i][1], poly[i + 4][0] - poly[i][0]);
      if (Math.abs(angDiff(a, b)) > 0.62) return null;
    }
  }
  return { poly, L, zc, kx, way };
}

function trySideBranch(rng, road, spec) {
  const { poly, L, kx } = road, n = poly.length, sLo = spec.sideL[0], sHi = spec.sideL[1];
  for (let i = 0; i < n; i++) { _PX[i] = poly[i][0]; _PZ[i] = poly[i][1]; }
  const xcLo = -(BH - 8.5), xcHi = Math.min(kx - 9.8, 2.0);
  if (xcHi < xcLo) return null;
  const xcs = [];
  for (let k = 0; k < 5; k++) {
    const xc = lerp(xcLo, xcHi, (k + 0.5) / 5 + rng.range(-0.08, 0.08));
    if (xc >= kx - 7.5) continue;
    let ok = true;
    for (let j = 0; j < n; j += 2) { const dx = _PX[j] - xc, dz = _PZ[j] - CAVE_OUT; if (dx * dx + dz * dz < 38.5) { ok = false; break; } }
    if (ok) xcs.push(xc);
  }
  if (!xcs.length) return null;
  const iMgLo = Math.ceil((n - 1) * 0.55), iMgHi = Math.floor((n - 1) * 0.75);
  const gap = Math.round(10 / PATH_STEP), jBuf = Math.round(3.0 / PATH_STEP);
  const pairs = [];
  for (const xc of xcs) for (let iM = iMgLo; iM <= iMgHi; iM += 4) {
    const B = poly[iM], tailL = (n - 1 - iM) * PATH_STEP, midLo = sLo - tailL, midHi = sHi - tailL;
    const D = Math.hypot(B[0] - xc, B[1] - CAVE_OUT);
    if (midHi < 16 || 5.6 + D > midHi - 0.5) continue;
    pairs.push([xc, iM, D, tailL, midLo, midHi]);
  }
  if (!pairs.length) return null;
  let best = null;
  for (let pk = 0; pk < Math.min(28, pairs.length); pk++) {
    const idx = pk + Math.floor(rng() * (pairs.length - pk));
    const tmp = pairs[pk]; pairs[pk] = pairs[idx]; pairs[idx] = tmp;
    const [xc, iMerge, D, tailL, midLo, midHi] = pairs[pk];
    const B = poly[iMerge], Bx = B[0], Bz = B[1], midTgt = (midLo + midHi) * 0.5;
    const iMgM = Math.max(0, iMerge - 6), iMgP = Math.min(n - 1, iMerge + 6);
    const aM0In = Math.atan2(Bz - _PZ[iMgM], Bx - _PX[iMgM]);
    const aM0Out = Math.atan2(_PZ[iMgP] - Bz, _PX[iMgP] - Bx);
    const cM0I = Math.cos(aM0In), sM0I = Math.sin(aM0In), cM0O = Math.cos(aM0Out), sM0O = Math.sin(aM0Out);
    const Ax = xc, Az = CAVE_OUT, abx = Bx - Ax, abz = Bz - Az;
    const ux = abx / D, uz = abz / D, nx = -uz, nz = ux;
    let sSum = 0;
    for (let i = 0; i <= iMerge; i += 4) sSum += (_PX[i] - Ax) * nx + (_PZ[i] - Az) * nz;
    const opp = sSum >= 0 ? -1 : 1, ox = nx * opp, oz = nz * opp;
    const tgtArc = Math.max(D + 1.0, midTgt - 5.6);
    const hEst = Math.sqrt(Math.max(0, tgtArc * tgtArc - D * D)) * 0.45;
    // 以參數化弧線與 S 彎連接側洞出口與匯合點，快速篩出不交叉且長度達標的側線
    const shapes = [
      [[0.33, hEst], [0.67, hEst]],
      [[0.33, hEst * 0.65], [0.67, hEst * 0.65]],
      [[0.33, hEst * 1.3], [0.67, hEst * 1.3]],
      [[0.30, hEst * 1.2], [0.70, hEst * 0.35]],
      [[0.30, hEst * 0.35], [0.70, hEst * 1.2]],
      [[0.28, hEst * 1.1], [0.55, -hEst * 0.6], [0.80, hEst * 0.5]],
      [[0.25, hEst * 0.8], [0.55, hEst * 1.4], [0.80, hEst * 0.7]],
      [[0.25, -hEst * 0.5], [0.55, hEst * 1.1], [0.80, hEst * 0.6]],
      [[0.33, -hEst * 0.8], [0.67, -hEst * 0.8]],
      [[0.25, hEst * 0.4], [0.50, -hEst * 1.1], [0.78, -hEst * 0.6]],
      [[0.33, 2.5], [0.67, 2.5]],
      [[0.33, -2.5], [0.67, -2.5]],
    ];
    for (const sh of shapes) {
      const way = [[xc, CAVE_IN], [xc, CAVE_OUT]];
      let qBad = false;
      for (const [u, h] of sh) {
        const px = Ax + abx * u + ox * h, pz = Az + abz * u + oz * h;
        if (px < -(BH - 5.2) || px > BH - 2.2 || pz < GATE_Z + 1.5 || pz > BH - 2.2 || px + pz > 2 * BH - 9.0) { qBad = true; break; }
        way.push([px, pz]);
      }
      if (qBad) continue;
      way.push(B);
      const fmn = smoothFlat(way, PATH_STEP, 8, _MX, _MZ, midLo - 0.5);
      if (!fmn) continue;
      _MX[0] = xc; _MZ[0] = CAVE_IN; _MX[fmn - 1] = Bx; _MZ[fmn - 1] = Bz;
      const fL1 = (fmn - 1 + n - 1 - iMerge) * PATH_STEP;
      if (fL1 < sLo - 0.5 || fL1 > sHi + 0.5) continue;
      const iIn = fmn > 7 ? fmn - 7 : 0, idx2 = Bx - _MX[iIn], idz2 = Bz - _MZ[iIn], il2 = idx2 * idx2 + idz2 * idz2;
      const dMI = idx2 * cM0I + idz2 * sM0I, dMO = idx2 * cM0O + idz2 * sM0O;
      if ((dMI > 0 && dMI * dMI > 0.701 * il2) || (dMO < 0 && dMO * dMO > 0.615 * il2)) continue;
      let bad = false;
      for (let i = 0; i < fmn; i++) {
        const x = _MX[i], z = _MZ[i], s = i * PATH_STEP, dkx = x - kx;
        if (x > BH - 2.65 || z > BH - 2.65 || x + z > 2 * BH - 9.95 || x < -(BH - 5.75)) { bad = true; break; }
        if (s > 7.5 && z < -(BH - 5.75)) { bad = true; break; }
        if (s > 11.5 && z < GATE_Z + 2.15) { bad = true; break; }
        if (dkx < 5.55 && dkx > -5.55 && z < GATE_Z + 2.75) { bad = true; break; }
        if (i >= 4 && i < fmn - 4 && curvFastBad(_MX, _MZ, i)) { bad = true; break; }
      }
      if (bad) continue;
      for (let i = 0; i < fmn - gap && !bad; i += 2) {
        const x = _MX[i], z = _MZ[i];
        for (let j = i + gap; j < fmn; j += 2) { const dx = _MX[j] - x, dz = _MZ[j] - z; if (dx * dx + dz * dz < 35.5) { bad = true; break; } }
      }
      if (bad) continue;
      for (let i = 0; i <= fmn - 1 - jBuf && !bad; i += 3) {
        const x = _MX[i], z = _MZ[i], dM = (fmn - 1 - i) * PATH_STEP, dxB = x - Bx, dzB = z - Bz, farM = dxB * dxB + dzB * dzB >= 36.5;
        for (let j = 0; j < n; j += 3) {
          const dx = _PX[j] - x, dz = _PZ[j] - z, d2 = dx * dx + dz * dz;
          if (d2 < 35.5) {
            const djM = (j >= iMerge ? j - iMerge : iMerge - j) * PATH_STEP;
            if (farM || dM + djM >= 10.5) { bad = true; break; }
            else if (djM >= 3.5 && d2 < 11.2) { bad = true; break; }
          }
        }
      }
      if (bad) continue;
      let mid = relax(catmull(way, PATH_STEP), 8);
      mid = resample(mid, PATH_STEP);
      mid[0] = [xc, CAVE_IN]; mid[mid.length - 1] = B.slice();
      const mn = mid.length, L1 = (mn - 1 + n - 1 - iMerge) * PATH_STEP;
      if (L1 < sLo || L1 > sHi) continue;
      const aM1In = Math.atan2(Bz - mid[Math.max(0, mn - 7)][1], Bx - mid[Math.max(0, mn - 7)][0]);
      const turnM = Math.abs(angDiff(aM1In, aM0Out));
      if (Math.abs(angDiff(aM0In, aM1In)) < 0.6 || turnM > 2.4) continue;
      for (let i = 0; i < mn && !bad; i++) {
        const [x, z] = mid[i], s = i * PATH_STEP;
        if (x > BH - 2.7 || z > BH - 2.7 || x + z > 2 * BH - 10 || x < -(BH - 5.8)) { bad = true; break; }
        if (s > 7 && z < -(BH - 5.8)) { bad = true; break; }
        if (s > 11 && z < GATE_Z + 2.2) { bad = true; break; }
        if (Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) { bad = true; break; }
        for (let j = i + gap; j < mn; j += 2) if (Math.hypot(mid[j][0] - x, mid[j][1] - z) < 6.0) { bad = true; break; }
        if (bad) break;
        if (i >= 4 && i < mn - 4) {
          const a = Math.atan2(mid[i][1] - mid[i - 4][1], mid[i][0] - mid[i - 4][0]);
          const b = Math.atan2(mid[i + 4][1] - mid[i][1], mid[i + 4][0] - mid[i][0]);
          if (Math.abs(angDiff(a, b)) > 0.62) { bad = true; break; }
        }
        if (i <= mn - 1 - jBuf) {
          const dM = (mn - 1 - i) * PATH_STEP, farM = Math.hypot(x - Bx, z - Bz) >= 6.0;
          for (let j = 0; j < n; j++) {
            const d = Math.hypot(poly[j][0] - x, poly[j][1] - z);
            const djM = Math.abs(j - iMerge) * PATH_STEP;
            if (farM || dM + djM >= 10.0) { if (d < 6.0) { bad = true; break; } }
            else if (djM >= 3.0 && d < 3.4) { bad = true; break; }
          }
        }
      }
      if (bad) continue;
      for (let i = 0; i < mn - 3 && !bad; i += 2) for (let j = 0; j < n - 2 && !bad; j += 2) {
        if (Math.abs(j - iMerge) < 4) continue;
        if (segInter(mid[i], mid[i + 2], poly[j], poly[j + 2]) >= 0) bad = true;
      }
      if (bad) continue;
      const sc = 10 - turnM * 1.6 - Math.abs(L1 - (sLo + sHi) * 0.5) * 0.25 + Math.min(kx - xc - 7.5, 6) * 0.3;
      if (!best || sc > best.sc) best = { mid, xc, L1, iMerge, iMerge1: mn - 1, B, sc };
    }
    if (best && best.sc > 7) break;
  }
  if (!best) return null;
  best.poly1 = best.mid.concat(poly.slice(best.iMerge + 1));
  return best;
}

function tryStreamDual(rng, road, dual) {
  const { poly, L, kx } = road, { mid, xc, L1, B } = dual;
  for (let t = 0; t < 80; t++) {
    const sx = rng.range(-(BH - 8), BH - 6), sz = rng.range(-(BH - 5.5), BH - 16);
    if (Math.abs(sx - kx) < 7 && sz < GATE_Z + 4.4) continue;
    if (Math.hypot(sx - xc, sz - CAVE_X) < 5.5) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6 || polyMinDist(mid, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-(BH - 5), BH - 5) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(GATE_Z + 4.4, BH - 5);
    const mx = (sx + ex) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S), mz = (sz + ez) / 2 + rng.range(-5 * MAP_S, 5 * MAP_S);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    const crosses = []; let bad = false;
    const scan = (pts, pi) => {
      let cnt = 0;
      for (let i = 0; i < sp.length - 1 && !bad; i++) {
        for (let j = 0; j < pts.length - 1; j++) {
          const tt = segInter(sp[i], sp[i + 1], pts[j], pts[j + 1]);
          if (tt >= 0) {
            cnt++; if (cnt > 1) { bad = true; break; }
            const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]);
            let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
            crosses.push({ pi, i, j, s: j * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra });
          }
        }
      }
      return cnt;
    };
    scan(poly, 0); if (bad) continue;
    scan(mid, 1); if (bad || crosses.length < 1 || crosses.length > 2) continue;
    if (crosses.length === 2 && Math.hypot(crosses[0].x - crosses[1].x, crosses[0].z - crosses[1].z) < 5.0) continue;
    for (const cr of crosses) {
      const rL = cr.pi === 0 ? L : L1;
      if (cr.rel < 1.0 || cr.s < 9 || cr.s > rL - 9) { bad = true; break; }
      if (Math.hypot(cr.x - B[0], cr.z - B[1]) < 4.8 || Math.hypot(cr.x - xc, cr.z - CAVE_X) < 4.8) { bad = true; break; }
    }
    if (bad) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (crosses.every(cr => Math.hypot(x - cr.x, z - cr.z) > 3.4) && (polyMinDist(poly, x, z)[0] < 3.3 || polyMinDist(mid, x, z)[0] < 3.3)) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < GATE_Z + 2.4) bad = true;
      if (x < -(BH - 5.2) || (z < -(BH - 5.6) && Math.abs(x - xc) < 4.8)) bad = true;
    }
    if (bad) continue;
    return { pts: sp, crosses, src: [sx, sz], front };
  }
  return null;
}

function chooseDualPads(rng, road, dual, stream, spec) {
  const { poly, L, zc, kx } = road, { mid, xc, iMerge, B } = dual;
  const off = ROAD_HALF + 2.0, cand = [];
  const addCand = (x, z) => {
    if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < -(BH - 6.8)) return;
    if (Math.abs(x - kx) < 6.4 && z < GATE_Z + 1.8) return;
    if (z < -(BH - 5.4) || x + z < -(2 * BH - 15)) return;
    if (Math.hypot(x - CAVE_X, z - zc) < 4.4 || Math.hypot(x - xc, z - CAVE_X) < 4.4) return;
    if (Math.hypot(x - B[0], z - B[1]) < 3.3) return;
    const d0 = polyMinDist(poly, x, z), d1 = polyMinDist(mid, x, z);
    if (d0[0] < off - 0.25 || d1[0] < off - 0.25) return;
    if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) return;
    let cov0 = 0, cov1 = 0, covAll = 0;
    for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) { covAll += PATH_STEP; if (j <= iMerge && j * PATH_STEP >= 3.2) cov0 += PATH_STEP; }
    for (let j = 0; j < mid.length - 1; j++) if (dist2(x, z, mid[j][0], mid[j][1]) < 36) { covAll += PATH_STEP; if (j * PATH_STEP >= 3.2) cov1 += PATH_STEP; }
    if (covAll < 2.0) return;
    const mergeDual = Math.hypot(x - B[0], z - B[1]) <= 7.8 && cov0 >= 2.1 && cov1 >= 2.1;
    const pi = d1[0] < d0[0] ? 1 : 0, s = pi === 0 ? d0[1] * PATH_STEP : d1[1] * PATH_STEP;
    const own0 = pi === 0 && d0[1] <= iMerge && cov0 >= 2.5;
    const own1 = pi === 1 && cov1 >= 2.5;
    const dCave = Math.min(Math.hypot(x - CAVE_X, z - zc), Math.hypot(x - xc, z - CAVE_X));
    const frontCave = ((own0 && s <= 16.5 && cov0 >= 6.0) || (own1 && s <= 16.5 && cov1 >= 6.0)) && dCave <= 13.5 && !mergeDual;
    cand.push({ x, z, s, pi, cov: covAll, cov0, cov1, mergeDual, own0, own1, frontCave });
  };
  for (let s = 5.0; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) addCand(poly[i][0] + nx * off * side, poly[i][1] + nz * off * side);
  }
  for (let i = 16; i < mid.length - 4; i += 3) {
    const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) addCand(mid[i][0] + nx * off * side, mid[i][1] + nz * off * side);
  }
  for (const r of [3.5, 4.6, 5.8]) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; addCand(B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r); }
  const pLo = spec.pads[0], pHi = spec.pads[1];
  if (cand.length < pLo) return null;
  const cap = pLo === pHi ? pLo : rng.int(pLo, pHi);
  const pads = [], far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > Math.pow(p.frontPick ? Math.max(dmin, 5.2) : dmin, 2));
  let mergeCnt = 0, cnt0 = 0, cnt1 = 0, frontCnt = 0, sumC0 = 0, sumC1 = 0;
  const take = (c, asFront) => {
    if (!c) return false;
    if (asFront) c.frontPick = true;
    pads.push(c);
    if (c.mergeDual) mergeCnt++;
    if (c.own0) cnt0++;
    if (c.own1) cnt1++;
    if (asFront) frontCnt++;
    sumC0 += c.cov0; sumC1 += c.cov1;
    return true;
  };
  const mergeC = cand.filter(c => c.mergeDual).sort((a, b) => (Math.min(b.cov0, b.cov1) * 2 + b.cov) - (Math.min(a.cov0, a.cov1) * 2 + a.cov));
  const wantMerge = cap >= 10 && rng.chance(0.35) ? 2 : 1;
  for (const c of mergeC) { if (mergeCnt >= wantMerge) break; if (far(c, 4.6)) take(c, false); }
  if (mergeCnt < 1) return null;
  if (spec.frontPads) {
    const wantF = rng.int(spec.frontPads[0], spec.frontPads[1]);
    const frontC = cand.filter(c => c.frontCave).sort((a, b) => b.cov - a.cov);
    for (const c of frontC) { if (frontCnt >= wantF) break; if (far(c, 5.4)) take(c, true); }
    if (frontCnt < spec.frontPads[0]) return null;
  }
  const c0List = cand.filter(c => c.own0).sort((a, b) => b.cov - a.cov);
  const c1List = cand.filter(c => c.own1).sort((a, b) => b.cov - a.cov);
  while (pads.length < cap && (cnt0 < 3 || cnt1 < 3)) {
    const list = cnt0 <= cnt1 ? c0List : c1List;
    const alt = cnt0 <= cnt1 ? c1List : c0List;
    const pick = list.find(c => far(c, 4.6)) || ((cnt0 < 3 && cnt1 < 3) ? alt.find(c => far(c, 4.6)) : null);
    if (!pick) break;
    take(pick, false);
  }
  if (cnt0 < 3 || cnt1 < 3) return null;
  cand.sort((a, b) => b.cov - a.cov);
  while (pads.length < cap) {
    const need1 = sumC1 < sumC0 * 0.8;
    let best = null, bs = -1;
    for (const c of cand) {
      if (!far(c, 4.6)) continue;
      const sc = c.cov + (need1 ? c.cov1 * 0.7 : c.cov0 * 0.45);
      if (sc > bs) { bs = sc; best = c; }
    }
    if (!best) break;
    take(best, false);
  }
  if (pads.length < pLo) return null;
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function* genDualLayoutSteps(seed, spec) {
  const rng = makeRng(seed * 7919 + 13);
  let best = null, found = 0, attempts = 0;
  const midL = (spec.L[0] + spec.L[1]) * 0.5, midS = (spec.sideL[0] + spec.sideL[1]) * 0.5;
  for (let attempt = 0; attempt < 7500; attempt++) {
    attempts = attempt + 1;
    const road = tryDualRoad0(rng, spec);
    if (road) {
      const dual = trySideBranch(rng, road, spec);
      if (dual) {
        const stream = tryStreamDual(rng, road, dual);
        if (stream) {
          const pads = chooseDualPads(rng, road, dual, stream, spec);
          if (pads) {
            const score = dual.sc - Math.abs(road.L - midL) * 0.3 - Math.abs(dual.L1 - midS) * 0.35 + stream.crosses.length * 1.5 + rng() * 4;
            if (!best || score > best.score) best = { road, dual, stream, pads, score };
            if (++found >= 2) break;
            if (attempt > 300 && best) break;
          }
        }
      }
    }
    if ((attempt & 127) === 127) yield 128;
  }
  if (!best) return null;
  const { road, dual, stream, pads } = best;
  const cave0 = { x: CAVE_X, z: road.zc, side: '-x' };
  const cave1 = { x: dual.xc, z: CAVE_X, side: '-z' };
  const crosses = stream.crosses, cross = crosses[0];
  const p0 = { id: 0, caveIdx: 0, pts: road.poly, L: road.L, drawFrom: 0, drawTo: road.poly.length - 1, uniqFrom: 0, uniqTo: dual.iMerge };
  const p1 = { id: 1, caveIdx: 1, pts: dual.poly1, L: dual.L1, drawFrom: 0, drawTo: dual.iMerge1, uniqFrom: 0, uniqTo: dual.iMerge1, merge0: dual.iMerge };
  const junctions = [{ x: dual.B[0], z: dual.B[1], i0: dual.iMerge, i1: dual.iMerge1, kind: 'merge' }];
  return {
    seed, attempts, dual: true, pts: road.poly, L: road.L, cave: cave0, gate: { x: road.kx, z: GATE_Z }, kx: road.kx,
    paths: [p0, p1], caves: [cave0, cave1], crosses, junctions,
    stream: stream.pts, cross, streamFront: stream.front, pads, mirrored: false,
  };
}
function genDualLayout(seed, spec) { const it = genDualLayoutSteps(seed, spec); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

function* genLayoutSteps(seed, spec) {
  if (spec && spec.fork) return yield* genForkLayoutSteps(seed, spec);
  if (spec && spec.dual) return yield* genDualLayoutSteps(seed, spec);
  const rng = makeRng(seed * 7919 + 13);
  let best = null, found = 0;
  const midL = spec ? (spec.L[0] + spec.L[1]) * 0.5 : 0;
  for (let attempt = 0; attempt < 2500; attempt++) {
    const road = tryRoad(rng, spec);
    if (road) {
      const stream = tryStream(rng, road);
      if (stream) {
        const pads = choosePads(rng, road, stream, spec);
        if (pads) {
          let minx = 99, maxx = -99, minz = 99, maxz = -99;
          for (const p of road.poly) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
          let turn = 0; const pp = road.poly;
          for (let i = 6; i < pp.length - 6; i += 3) turn += Math.abs(angDiff(Math.atan2(pp[i][1] - pp[i - 3][1], pp[i][0] - pp[i - 3][0]), Math.atan2(pp[i + 3][1] - pp[i][1], pp[i + 3][0] - pp[i][0])));
          const score = spec
            ? -Math.abs(road.L - midL) * 0.45 + turn * 3.2 + (maxx - Math.max(minx, -(BH - 6))) * 0.3 + (maxz - minz) * 0.3 + rng() * 5
            : Math.min(road.L, Math.round(84 * MAP_S)) * 0.55 + turn * 3.2 + pads.length * 2 + (maxx - Math.max(minx, -(BH - 6))) * 0.3 + (maxz - minz) * 0.3 + rng() * 5;
          if (!best || score > best.score) best = { road, stream, pads, score, turn };
          if (spec && ++found >= 12) break;
          if (attempt > 700 && best) break;
        }
      }
    }
    if ((attempt & 127) === 127) yield 128;
  }
  if (!best) return null;
  const { road, stream, pads } = best;
  const cave = { x: CAVE_X, z: road.zc, side: '-x' };
  const cross = Object.assign({ pi: 0 }, stream.cross);
  return {
    seed, pts: road.poly, L: road.L, cave, gate: { x: road.kx, z: GATE_Z }, kx: road.kx,
    paths: [{ id: 0, caveIdx: 0, pts: road.poly, L: road.L, drawFrom: 0, drawTo: road.poly.length - 1 }],
    caves: [cave], crosses: [cross],
    stream: stream.pts, cross, streamFront: stream.front, pads, mirrored: false,
  };
}
function genLayout(seed, spec) { const it = genLayoutSteps(seed, spec); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
