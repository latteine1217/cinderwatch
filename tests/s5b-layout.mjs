#!/usr/bin/env node
// S5b 菱形岔路生成收斂與不變式測試。用法：node tests/s5b-layout.mjs
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createSim } from '../tools/sim.mjs';

const sim = createSim({ mode: 'campaign', world: 0, stage: 2, ai: false });
const { buildBoard, STAGE_SPECS, G } = sim;
const spec = STAGE_SPECS[2];
const bio = G.B.bio;
const PATH_STEP = 0.3;

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

const SEEDS = Array.from({ length: 50 }, (_, i) => 101 + i * 37);
let maxRetries = 0, worstSeed = 0, maxAttempts = 0, maxMs = 0, totalMs = 0;
let sumL0 = 0, sumL1 = 0, sumPads = 0, cross1 = 0, cross2 = 0, minGapFar = 1e9, minGapNear = 1e9, maxPyJump = 0;

for (const seed of SEEDS) {
  const t0 = performance.now();
  const B0 = buildBoard(seed, 0, bio, spec);
  const ms0 = performance.now() - t0;
  const t1 = performance.now();
  const B1 = buildBoard(seed, 1, bio, spec);
  const ms1 = performance.now() - t1;
  totalMs += ms0 + ms1;
  if (ms0 > maxMs) maxMs = ms0;
  if (ms1 > maxMs) maxMs = ms1;

  for (const [B, idx] of [[B0, 0], [B1, 1]]) {
    assert.equal(B.mirrored, idx === 1);
    assert.equal(B.paths.length, 2, `seed=${seed} idx=${idx}: paths=${B.paths.length}`);
    assert.equal(B.caves.length, 1, `seed=${seed} idx=${idx}: caves=${B.caves.length}`);
    assert.equal(B.junctions.length, 2, `seed=${seed} idx=${idx}: junctions=${B.junctions.length}`);

    const [r0, r1] = B.paths;
    const [jSplit, jMerge] = B.junctions;
    assert.equal(jSplit.kind, 'split');
    assert.equal(jMerge.kind, 'merge');

    // 1. 兩支長度在範圍內
    assert.ok(r0.L >= spec.L[0] && r0.L <= spec.L[1], `seed=${seed}: L0=${r0.L}`);
    assert.ok(r1.L >= spec.shortL[0] && r1.L <= spec.shortL[1], `seed=${seed}: L1=${r1.L}`);
    const sSplitFrac = (jSplit.i0 * PATH_STEP) / r0.L;
    const sMergeFrac = (jMerge.i0 * PATH_STEP) / r0.L;
    assert.ok(sSplitFrac >= 0.145 && sSplitFrac <= 0.305, `seed=${seed}: splitFrac=${sSplitFrac}`);
    assert.ok(sMergeFrac >= 0.695 && sMergeFrac <= 0.855, `seed=${seed}: mergeFrac=${sMergeFrac}`);

    // 2. 共用前段與尾段重合，接點 py 連續
    assert.equal(r1.drawFrom, jSplit.i1);
    assert.equal(r1.drawTo, jMerge.i1);
    for (let i = 0; i <= jSplit.i1; i++) {
      assert.ok(Math.abs(r1.px[i] - r0.px[i]) < 1e-5 && Math.abs(r1.pz[i] - r0.pz[i]) < 1e-5 && Math.abs(r1.py[i] - r0.py[i]) < 1e-5, `seed=${seed} prefix mismatch at ${i}`);
    }
    const tailLen = r0.n - jMerge.i0;
    assert.equal(r1.n - jMerge.i1, tailLen, `seed=${seed}: tail length mismatch`);
    for (let k = 0; k < tailLen; k++) {
      assert.ok(Math.abs(r1.px[jMerge.i1 + k] - r0.px[jMerge.i0 + k]) < 1e-5 && Math.abs(r1.pz[jMerge.i1 + k] - r0.pz[jMerge.i0 + k]) < 1e-5 && Math.abs(r1.py[jMerge.i1 + k] - r0.py[jMerge.i0 + k]) < 1e-5, `seed=${seed} suffix mismatch at ${k}`);
    }
    const pyJumpS = Math.abs(r1.py[jSplit.i1 + 1] - r1.py[jSplit.i1]);
    const pyJumpM = Math.abs(r1.py[jMerge.i1] - r1.py[jMerge.i1 - 1]);
    if (pyJumpS > maxPyJump) maxPyJump = pyJumpS;
    if (pyJumpM > maxPyJump) maxPyJump = pyJumpM;
    assert.ok(pyJumpS < 0.08 && pyJumpM < 0.08, `seed=${seed}: py jump S=${pyJumpS} M=${pyJumpM}`);

    // 3. 非共用段間距檢查
    const jBuf = Math.round(3.0 / PATH_STEP);
    for (let i = jSplit.i1 + jBuf; i <= jMerge.i1 - jBuf; i++) {
      const x = r1.px[i], z = r1.pz[i];
      const dS = (i - jSplit.i1) * PATH_STEP, dM = (jMerge.i1 - i) * PATH_STEP;
      const farBoth = Math.hypot(x - jSplit.x, z - jSplit.z) >= 6.0 && Math.hypot(x - jMerge.x, z - jMerge.z) >= 6.0;
      for (let j = 0; j < r0.n; j++) {
        const d = Math.hypot(r0.px[j] - x, r0.pz[j] - z);
        const djS = Math.abs(j - jSplit.i0) * PATH_STEP, djM = Math.abs(j - jMerge.i0) * PATH_STEP;
        if (farBoth || (dS + djS >= 10.0 && dM + djM >= 10.0)) {
          if (d < minGapFar) minGapFar = d;
          assert.ok(d >= 6.0, `seed=${seed} idx=${idx}: gap=${d.toFixed(2)} at i=${i} j=${j}`);
        } else if (djS >= 3.0 && djM >= 3.0) {
          if (d < minGapNear) minGapNear = d;
          assert.ok(d >= 3.35, `seed=${seed} idx=${idx}: nearGap=${d.toFixed(2)} at i=${i} j=${j}`);
        }
      }
    }

    // 4. 塔位數（依 spec.pads）、匯合口雙線覆蓋 >= 1、菱形內側 >= 2
    assert.ok(B.pads.length >= spec.pads[0] && B.pads.length <= spec.pads[1], `seed=${seed}: pads=${B.pads.length}`);
    const loop = [];
    for (let i = jSplit.i0; i <= jMerge.i0; i++) loop.push([r0.px[i], r0.pz[i]]);
    for (let i = jMerge.i1 - 1; i > jSplit.i1; i--) loop.push([r1.px[i], r1.pz[i]]);
    let innerCnt = 0, mergeDualCnt = 0;
    for (const p of B.pads) {
      if (pointInPoly(p.x, p.z, loop)) innerCnt++;
      let c0 = 0, c1 = 0;
      for (let i = jSplit.i0; i <= jMerge.i0; i++) if (Math.hypot(p.x - r0.px[i], p.z - r0.pz[i]) < 6) c0 += PATH_STEP;
      for (let i = jSplit.i1 + 1; i < jMerge.i1; i++) if (Math.hypot(p.x - r1.px[i], p.z - r1.pz[i]) < 6) c1 += PATH_STEP;
      if (Math.hypot(p.x - jMerge.x, p.z - jMerge.z) <= 7.8 && c0 >= 2.1 && c1 >= 2.1) mergeDualCnt++;
      assert.equal(p.routeCov.length, 2, 'pad.routeCov length');
    }
    assert.ok(mergeDualCnt >= 1, `seed=${seed}: mergeDualCnt=${mergeDualCnt}`);
    assert.ok(innerCnt >= 2, `seed=${seed}: innerCnt=${innerCnt}`);

    // 5. 溪流交叉數 1..2、間距 >= 5、橋數一致
    assert.ok(B.crosses.length >= 1 && B.crosses.length <= 2, `seed=${seed}: crosses=${B.crosses.length}`);
    assert.equal(B.bridges.length, B.crosses.length, `seed=${seed}: bridges != crosses`);
    if (B.crosses.length === 2) {
      const cd = Math.hypot(B.crosses[0].x - B.crosses[1].x, B.crosses[0].z - B.crosses[1].z);
      assert.ok(cd >= 5.0, `seed=${seed}: cross dist=${cd}`);
    }
  }

  // 6. 奇數 index 正確鏡像兩條路線、洞穴、橋、接點
  for (let pi = 0; pi < 2; pi++) {
    const a = B0.paths[pi], b = B1.paths[pi];
    assert.equal(a.n, b.n);
    for (let i = 0; i < a.n; i++) {
      assert.equal(b.px[i], a.pz[i]);
      assert.equal(b.pz[i], a.px[i]);
      assert.equal(b.tx[i], a.tz[i]);
      assert.equal(b.tz[i], a.tx[i]);
    }
  }
  assert.equal(B1.caves[0].x, B0.caves[0].z);
  assert.equal(B1.caves[0].z, B0.caves[0].x);
  for (let i = 0; i < B0.junctions.length; i++) {
    assert.equal(B1.junctions[i].x, B0.junctions[i].z);
    assert.equal(B1.junctions[i].z, B0.junctions[i].x);
  }
  for (let i = 0; i < B0.bridges.length; i++) {
    assert.equal(B1.bridges[i].x, B0.bridges[i].z);
    assert.equal(B1.bridges[i].z, B0.bridges[i].x);
  }

  const retries = Math.round((B0.lay.seed - seed) / 101);
  if (retries > maxRetries) { maxRetries = retries; worstSeed = seed; }
  if (B0.lay.attempts > maxAttempts) maxAttempts = B0.lay.attempts;
  sumL0 += B0.paths[0].L; sumL1 += B0.paths[1].L; sumPads += B0.pads.length;
  if (B0.crosses.length === 1) cross1++; else cross2++;
}

// 同時檢查戰役 5 世界 stage 2 實際固定 seed
const campSummary = [];
for (let w = 0; w < 5; w++) {
  const s = createSim({ mode: 'campaign', world: w, stage: 2, ai: false });
  const B = s.G.B;
  const retries = Math.round((B.lay.seed - B.seed) / 101);
  campSummary.push(`W${w + 1}-3(seed=${B.seed},retries=${retries},att=${B.lay.attempts},L=${B.paths[0].L.toFixed(1)}/${B.paths[1].L.toFixed(1)},pads=${B.pads.length},bridges=${B.bridges.length})`);
}

console.log(`PASS 100/100 岔路戰場（50 seeds × 偶/奇 index）全數通過`);
console.log(`  最差外層 seed 重試=${maxRetries}（seed=${worstSeed}），最差內層 attempt=${maxAttempts}`);
console.log(`  平均耗時=${(totalMs / 100).toFixed(1)}ms，最慢=${maxMs.toFixed(1)}ms`);
console.log(`  平均路長 L0=${(sumL0 / 50).toFixed(1)}, L1=${(sumL1 / 50).toFixed(1)}, 平均塔位=${(sumPads / 50).toFixed(2)}`);
console.log(`  溪流交叉：1 橋=${cross1} 張，2 橋=${cross2} 張`);
console.log(`  非共用段最小間距（遠接點>=6門檻）=${minGapFar.toFixed(2)}，（距接點3..6）=${minGapNear.toFixed(2)}，接點最大 py 差=${maxPyJump.toFixed(4)}`);
console.log(`  戰役 5 世界 stage 2：${campSummary.join(' ; ')}`);
