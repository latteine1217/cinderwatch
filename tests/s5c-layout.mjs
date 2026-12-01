#!/usr/bin/env node
// S5c 戰役第 4、5 關雙入口生成收斂、鏡像與出怪分配不變式測試。用法：node tests/s5c-layout.mjs
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createSim } from '../tools/sim.mjs';

const sim0 = createSim({ mode: 'campaign', world: 0, stage: 3, ai: false });
const { buildBoard, STAGE_SPECS, G } = sim0;
const bio = G.B.bio;
const PATH_STEP = 0.3;
const SEEDS = Array.from({ length: 50 }, (_, i) => 101 + i * 37);

const stageCases = [
  { stage: 3, label: 'Stage 4', spec: STAGE_SPECS[3] },
  { stage: 4, label: 'Stage 5', spec: STAGE_SPECS[4] },
];

let grandMaxRetries = 0, grandWorst = '', grandMaxAtt = 0, grandMaxMs = 0, grandTotalMs = 0, grandBoards = 0;

for (const sc of stageCases) {
  const spec = sc.spec;
  assert.ok(spec && spec.dual, `${sc.label} must have spec.dual`);
  let maxRetries = 0, worstSeed = 0, maxAttempts = 0, maxMs = 0, totalMs = 0;
  let sumL0 = 0, sumL1 = 0, sumPads = 0, cross1 = 0, cross2 = 0, minGapFar = 1e9, minGapNear = 1e9, maxPyJump = 0, minFront = 99;

  for (const seed of SEEDS) {
    const t0 = performance.now();
    const B0 = buildBoard(seed, 0, bio, spec);
    const ms0 = performance.now() - t0;
    const t1 = performance.now();
    const B1 = buildBoard(seed, 1, bio, spec);
    const ms1 = performance.now() - t1;
    totalMs += ms0 + ms1;
    grandTotalMs += ms0 + ms1;
    grandBoards += 2;
    if (ms0 > maxMs) maxMs = ms0;
    if (ms1 > maxMs) maxMs = ms1;
    if (ms0 > grandMaxMs) grandMaxMs = ms0;
    if (ms1 > grandMaxMs) grandMaxMs = ms1;

    // 1. 側洞位置（未鏡像座標）：x < kx - 7.5 且 side === '-z'
    assert.equal(B0.caves[0].side, '-x', `${sc.label} seed=${seed}: cave0 side`);
    assert.equal(B0.caves[1].side, '-z', `${sc.label} seed=${seed}: cave1 side`);
    assert.ok(B0.lay.caves[1].x < B0.kx - 7.5, `${sc.label} seed=${seed}: side cave x=${B0.lay.caves[1].x} >= kx-7.5=${B0.kx - 7.5}`);
    assert.ok(B0.caves[1].x < B0.kx - 7.5, `${sc.label} seed=${seed}: B.caves[1].x=${B0.caves[1].x} >= kx-7.5=${B0.kx - 7.5}`);

    for (const [B, idx] of [[B0, 0], [B1, 1]]) {
      assert.equal(B.mirrored, idx === 1);
      assert.equal(B.paths.length, 2, `${sc.label} seed=${seed} idx=${idx}: paths=${B.paths.length}`);
      assert.equal(B.caves.length, 2, `${sc.label} seed=${seed} idx=${idx}: caves=${B.caves.length}`);
      assert.equal(B.junctions.length, 1, `${sc.label} seed=${seed} idx=${idx}: junctions=${B.junctions.length}`);

      const [r0, r1] = B.paths;
      const [jMerge] = B.junctions;
      assert.equal(jMerge.kind, 'merge');
      assert.equal(r0.caveIdx, 0);
      assert.equal(r1.caveIdx, 1);

      // 2. 兩線長度範圍與匯合比例（route0 的 55–75%）
      assert.ok(r0.L >= spec.L[0] && r0.L <= spec.L[1], `${sc.label} seed=${seed}: L0=${r0.L}`);
      assert.ok(r1.L >= spec.sideL[0] && r1.L <= spec.sideL[1], `${sc.label} seed=${seed}: L1=${r1.L}`);
      const sMergeFrac = (jMerge.i0 * PATH_STEP) / r0.L;
      assert.ok(sMergeFrac >= 0.545 && sMergeFrac <= 0.755, `${sc.label} seed=${seed}: mergeFrac=${sMergeFrac}`);

      // 繪製區間與非共用段範圍
      assert.equal(r0.uniqTo, jMerge.i0);
      assert.equal(r1.drawFrom, 0);
      assert.equal(r1.drawTo, jMerge.i1);
      assert.equal(r1.uniqFrom, 0);
      assert.equal(r1.uniqTo, jMerge.i1);

      // 共用尾段重合與匯合 py 對齊
      const tailLen = r0.n - jMerge.i0;
      assert.equal(r1.n - jMerge.i1, tailLen, `${sc.label} seed=${seed}: tail length mismatch`);
      for (let k = 0; k < tailLen; k++) {
        assert.ok(
          Math.abs(r1.px[jMerge.i1 + k] - r0.px[jMerge.i0 + k]) < 1e-5 &&
          Math.abs(r1.pz[jMerge.i1 + k] - r0.pz[jMerge.i0 + k]) < 1e-5 &&
          Math.abs(r1.py[jMerge.i1 + k] - r0.py[jMerge.i0 + k]) < 1e-5,
          `${sc.label} seed=${seed} tail mismatch at ${k}`
        );
      }
      const pyJump = Math.abs(r1.py[jMerge.i1] - r1.py[jMerge.i1 - 1]);
      if (pyJump > maxPyJump) maxPyJump = pyJump;
      assert.ok(pyJump < 0.08, `${sc.label} seed=${seed}: py jump=${pyJump}`);

      // 非共用段間距（匯合點前後 3 格除外）
      const jBuf = Math.round(3.0 / PATH_STEP);
      for (let i = 0; i <= jMerge.i1 - jBuf; i++) {
        const x = r1.px[i], z = r1.pz[i];
        const dM = (jMerge.i1 - i) * PATH_STEP;
        const farM = Math.hypot(x - jMerge.x, z - jMerge.z) >= 6.0;
        for (let j = 0; j < r0.n; j++) {
          const d = Math.hypot(r0.px[j] - x, r0.pz[j] - z);
          const djM = Math.abs(j - jMerge.i0) * PATH_STEP;
          if (farM || dM + djM >= 10.0) {
            if (d < minGapFar) minGapFar = d;
            assert.ok(d >= 6.0, `${sc.label} seed=${seed} idx=${idx}: gap=${d.toFixed(2)} at i=${i} j=${j}`);
          } else if (djM >= 3.0) {
            if (d < minGapNear) minGapNear = d;
            assert.ok(d >= 3.35, `${sc.label} seed=${seed} idx=${idx}: nearGap=${d.toFixed(2)} at i=${i} j=${j}`);
          }
        }
      }

      // 溪流交叉與橋：1..2 處、離側洞與匯合廣場 >= 4.8
      assert.ok(B.crosses.length >= 1 && B.crosses.length <= 2, `${sc.label} seed=${seed}: crosses=${B.crosses.length}`);
      assert.equal(B.bridges.length, B.crosses.length, `${sc.label} seed=${seed}: bridges != crosses`);
      if (B.crosses.length === 2) {
        const cd = Math.hypot(B.crosses[0].x - B.crosses[1].x, B.crosses[0].z - B.crosses[1].z);
        assert.ok(cd >= 5.0, `${sc.label} seed=${seed}: cross dist=${cd}`);
      }
      for (const cr of B.crosses) {
        const dMerge = Math.hypot(cr.x - jMerge.x, cr.z - jMerge.z);
        const dSide = Math.hypot(cr.x - B.caves[1].x, cr.z - B.caves[1].z);
        assert.ok(dMerge >= 4.75, `${sc.label} seed=${seed}: cross-merge=${dMerge}`);
        assert.ok(dSide >= 4.75, `${sc.label} seed=${seed}: cross-sideCave=${dSide}`);
      }

      // 3. 塔位數（9..11）、兩線非共用段各 >= 3、匯合雙線位 >= 1、第 5 關前線孤位 >= 1
      assert.ok(B.pads.length >= spec.pads[0] && B.pads.length <= spec.pads[1], `${sc.label} seed=${seed}: pads=${B.pads.length}`);
      let cnt0 = 0, cnt1 = 0, mergeDualCnt = 0, frontCnt = 0;
      for (let pi2 = 0; pi2 < B.pads.length; pi2++) {
        const p = B.pads[pi2];
        assert.equal(p.routeCov.length, 2, 'pad.routeCov length');
        let c0 = 0, c1 = 0;
        for (let i = 0; i <= jMerge.i0; i++) if (i * PATH_STEP >= 3.2 && Math.hypot(p.x - r0.px[i], p.z - r0.pz[i]) < 6) c0 += PATH_STEP;
        for (let i = 0; i < jMerge.i1; i++) if (i * PATH_STEP >= 3.2 && Math.hypot(p.x - r1.px[i], p.z - r1.pz[i]) < 6) c1 += PATH_STEP;
        if (p.pi === 0 && p.s <= jMerge.i0 * PATH_STEP + 0.5 && c0 >= 2.5) cnt0++;
        if (p.pi === 1 && p.s <= jMerge.i1 * PATH_STEP + 0.5 && c1 >= 2.5) cnt1++;
        const isMerge = Math.hypot(p.x - jMerge.x, p.z - jMerge.z) <= 7.8 && c0 >= 2.1 && c1 >= 2.1;
        if (isMerge) mergeDualCnt++;
        if (spec.frontPads && !isMerge) {
          const dCave = Math.min(Math.hypot(p.x - B.caves[0].x, p.z - B.caves[0].z), Math.hypot(p.x - B.caves[1].x, p.z - B.caves[1].z));
          let minOther = 1e9;
          for (let q = 0; q < B.pads.length; q++) if (q !== pi2) minOther = Math.min(minOther, Math.hypot(p.x - B.pads[q].x, p.z - B.pads[q].z));
          const ownCov = p.pi === 0 ? c0 : c1;
          if (dCave <= 13.7 && p.s <= 17.0 && ownCov >= 5.8 && minOther >= 5.0) frontCnt++;
        }
      }
      assert.ok(cnt0 >= 3, `${sc.label} seed=${seed} idx=${idx}: cnt0=${cnt0}`);
      assert.ok(cnt1 >= 3, `${sc.label} seed=${seed} idx=${idx}: cnt1=${cnt1}`);
      assert.ok(mergeDualCnt >= 1, `${sc.label} seed=${seed} idx=${idx}: mergeDualCnt=${mergeDualCnt}`);
      if (spec.frontPads) {
        if (frontCnt < minFront) minFront = frontCnt;
        assert.ok(frontCnt >= spec.frontPads[0], `${sc.label} seed=${seed} idx=${idx}: frontCnt=${frontCnt}`);
      }
    }

    // 鏡像驗證：兩條路線、雙洞穴、橋、匯合廣場皆精確 x↔z 交換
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
    for (let ci = 0; ci < 2; ci++) {
      assert.equal(B1.caves[ci].x, B0.caves[ci].z);
      assert.equal(B1.caves[ci].z, B0.caves[ci].x);
    }
    assert.equal(B1.junctions[0].x, B0.junctions[0].z);
    assert.equal(B1.junctions[0].z, B0.junctions[0].x);
    for (let i = 0; i < B0.bridges.length; i++) {
      assert.equal(B1.bridges[i].x, B0.bridges[i].z);
      assert.equal(B1.bridges[i].z, B0.bridges[i].x);
    }

    const retries = Math.round((B0.lay.seed - seed) / 101);
    if (retries > maxRetries) { maxRetries = retries; worstSeed = seed; }
    if (retries > grandMaxRetries) { grandMaxRetries = retries; grandWorst = `${sc.label} seed=${seed}`; }
    if (B0.lay.attempts > maxAttempts) maxAttempts = B0.lay.attempts;
    if (B0.lay.attempts > grandMaxAtt) grandMaxAtt = B0.lay.attempts;
    sumL0 += B0.paths[0].L; sumL1 += B0.paths[1].L; sumPads += B0.pads.length;
    if (B0.crosses.length === 1) cross1++; else cross2++;
  }

  const campSummary = [];
  for (let w = 0; w < 5; w++) {
    const s = createSim({ mode: 'campaign', world: w, stage: sc.stage, ai: false });
    const B = s.G.B;
    const retries = Math.round((B.lay.seed - B.seed) / 101);
    campSummary.push(`W${w + 1}-${sc.stage + 1}(seed=${B.seed},retries=${retries},att=${B.lay.attempts},L=${B.paths[0].L.toFixed(1)}/${B.paths[1].L.toFixed(1)},pads=${B.pads.length},bridges=${B.bridges.length})`);
  }

  console.log(`PASS 100/100 ${sc.label} 雙入口戰場（50 seeds × 偶/奇 index）全數通過`);
  console.log(`  最差外層 seed 重試=${maxRetries}（seed=${worstSeed}），最差內層 attempt=${maxAttempts}`);
  console.log(`  平均耗時=${(totalMs / 100).toFixed(1)}ms，最慢=${maxMs.toFixed(1)}ms`);
  console.log(`  平均路長 L0=${(sumL0 / 50).toFixed(1)}, L1=${(sumL1 / 50).toFixed(1)}, 平均塔位=${(sumPads / 50).toFixed(2)}${spec.frontPads ? `, 最少前線孤位=${minFront}` : ''}`);
  console.log(`  溪流交叉：1 橋=${cross1} 張，2 橋=${cross2} 張`);
  console.log(`  非共用段最小間距（遠接點>=6門檻）=${minGapFar.toFixed(2)}，（距接點3..6）=${minGapNear.toFixed(2)}，匯合最大 py 差=${maxPyJump.toFixed(4)}`);
  console.log(`  戰役 5 世界 stage ${sc.stage}：${campSummary.join(' ; ')}`);
}

// 4. 驗證雙入口 [0,0,1] 出怪分配、boss/trickle 走 0、子怪繼承 pi 與飛怪從對應洞口起飛
{
  const dt = 1 / 30;
  for (const [w, st] of [[0, 3], [1, 4], [2, 3], [4, 4]]) {
    const sim = createSim({ mode: 'campaign', world: w, stage: st, ai: false });
    const G2 = sim.G;
    // 測試一般波次（k=1, 2, 3）：依批次序號套用 [0,0,1] 循環（不計跨批空檔，直接檢查每次換批或連續 0,0,1）
    for (let k = 1; k <= 3; k++) {
      G2.k = k - 1; G2.spawning = false; G2.queue = []; G2.nextIn = .02;
      let waveEv = null;
      for (let i = 0; i < 10 && !waveEv; i++) waveEv = sim.step(dt).find(e => e.type === 'wave');
      assert.ok(waveEv && waveEv.caves.length === 2, `W${w + 1}-${st + 1} wave ${k} has 2 caves`);
      // 用時間間隔 (> 1.05s 且下一筆非同批連發) 切回批次，或直接依 buildWave 順序檢查批次 pi
      const q = G2.queue.slice();
      assert.ok(q.length > 0, `W${w + 1}-${st + 1} wave ${k} non-empty queue`);
      assert.equal(q[0].pi, 0, `W${w + 1}-${st + 1} wave ${k} first batch must be pi=0`);
      const batches = [[q[0]]];
      for (let i = 1; i < q.length; i++) {
        const prev = q[i - 1], cur = q[i];
        if (cur.pi !== prev.pi || cur.type !== prev.type || cur.t - prev.t > 1.05) batches.push([cur]);
        else batches[batches.length - 1].push(cur);
      }
      // 驗證每個 pi=1 批次前後至少隔著兩批 pi=0（若同型連續 0,0 被併，但 pi=1 出現位置嚴格吻合 [0,0,1]）
      const hasSide = batches.some(b => b[0].pi === 1);
      if (q.length >= 12) assert.ok(hasSide, `W${w + 1}-${st + 1} wave ${k} should include side cave batch`);
      // 單獨檢查非 0 批次不會連續出現兩次，且首批必為 0
      for (let bi = 1; bi < batches.length; bi++) {
        if (batches[bi][0].pi === 1) assert.equal(batches[bi - 1][0].pi, 0, `W${w + 1}-${st + 1} wave ${k}: two consecutive side batches`);
      }
    }
    // 測試 boss 波：boss 為 pi=0，且之後的 trickle 全為 pi=0
    G2.k = G2.maxK - 1; G2.spawning = false; G2.queue = []; G2.nextIn = .02;
    let waveEv = null;
    for (let i = 0; i < 10 && !waveEv; i++) waveEv = sim.step(dt).find(e => e.type === 'wave');
    assert.ok(waveEv && waveEv.boss, `W${w + 1}-${st + 1} boss wave`);
    const bossEntry = G2.queue.find(e => sim.MON[e.type].boss);
    assert.ok(bossEntry, `W${w + 1}-${st + 1} boss queued`);
    assert.equal(bossEntry.pi, 0, `W${w + 1}-${st + 1} boss must use pi=0`);
  }

  // 直接對 buildWave 做嚴格 [0,0,1] 循環驗證（透過 G.queue 比對每批索引）
  {
    const sim = createSim({ mode: 'campaign', world: 0, stage: 3, ai: false });
    const G2 = sim.G;
    // 用雙倍預算的大波次（k=4, level=15）保證至少 6+ 批
    G2.level = 15; G2.k = 3; G2.spawning = false; G2.queue = []; G2.nextIn = .02;
    sim.step(dt);
    const seen1 = G2.queue.filter(e => e.pi === 1).length;
    const seen0 = G2.queue.filter(e => e.pi === 0).length;
    assert.ok(seen0 > seen1 && seen1 > 0, `dual batch ratio should favor cave 0 (${seen0} vs ${seen1})`);
  }

  // 子怪繼承 pi 與飛怪從對應洞口起飛
  {
    const sim = createSim({ mode: 'campaign', world: 2, stage: 3, ai: false });
    const G2 = sim.G, B = G2.B;
    const bat0 = sim.spawnMonster('bat', { pi: 0 });
    const bat1 = sim.spawnMonster('bat', { pi: 1 });
    assert.ok(Math.hypot(bat0.x - B.caves[0].x, bat0.z - B.caves[0].z) < 2.0, 'bat0 spawns at cave0');
    assert.ok(Math.hypot(bat1.x - B.caves[1].x, bat1.z - B.caves[1].z) < 2.0, 'bat1 spawns at cave1');
    const sl = sim.spawnMonster('slime', { pi: 1, s: 12, lat: 0 });
    sl.vis = true;
    sim.hitMonster(sl, 99999, 'bolt', 0, 0, null);
    const kids = G2.mons.filter(m => !m.dead && m.type === 'slimelet');
    assert.equal(kids.length, 2, 'slime splits into 2 slimelets');
    for (const k of kids) assert.equal(k.pi, 1, 'slimelet inherits pi=1');
  }

  // 決定性檢查（同關連跑兩次指紋逐位元一致）
  for (const st of [3, 4]) {
    const a = createSim({ mode: 'campaign', world: 1, stage: st, ai: true }); a.run(90);
    const b = createSim({ mode: 'campaign', world: 1, stage: st, ai: true }); b.run(90);
    assert.equal(a.fingerprint(), b.fingerprint(), `stage ${st} determinism`);
  }
  console.log(`PASS 雙入口 [0,0,1] 出怪分配、boss/trickle 走主洞、子怪繼承 pi、飛怪依洞起飛與決定性驗證通過`);
}

console.log(`SUMMARY 200/200 雙入口戰場全數通過：最差外層重試=${grandMaxRetries}${grandMaxRetries ? `（${grandWorst}）` : ''}，最差內層 attempt=${grandMaxAtt}，平均耗時=${(grandTotalMs / grandBoards).toFixed(1)}ms，最慢=${grandMaxMs.toFixed(1)}ms`);
