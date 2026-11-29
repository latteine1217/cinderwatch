// 戰役十種專屬怪物的幾何部件（PartBatch）與姿態函式；由 initBestiary() 呼叫初始化，外觀在 85-present.js 掛接。
SPEC.revenant = { hip: .65, pelvisH: .12, torsoH: .5, shX: .23, shY: .46, uArm: .3, lArm: .31, hipX: .085, uLeg: .32, lLeg: .33, stride: .58, lean: .15, stoop: .1, top: 1.56 };
SPEC.rimeguard = { hip: .56, pelvisH: .13, torsoH: .48, shX: .29, shY: .44, uArm: .27, lArm: .28, hipX: .115, uLeg: .28, lLeg: .28, stride: .48, lean: .06, stoop: .05, top: 1.58 };
SPEC.plaguebearer = { hip: .35, pelvisH: .09, torsoH: .48, shX: .34, shY: .36, uArm: .28, lArm: .3, hipX: .15, uLeg: .18, lLeg: .18, stride: .38, lean: .2, stoop: .32, top: 1.32 };
SPEC.cinderknight = { hip: .56, pelvisH: .12, torsoH: .5, shX: .28, shY: .44, uArm: .27, lArm: .28, hipX: .11, uLeg: .28, lLeg: .28, stride: .5, lean: .14, stoop: .1, top: 1.65 };
SPEC.anubis = { hip: .62, pelvisH: .12, torsoH: .48, shX: .22, shY: .44, uArm: .28, lArm: .29, hipX: .09, uLeg: .3, lLeg: .31, stride: .54, lean: .05, stoop: .03, top: 1.72 };

function initCampaignBestiary() {
  const M = () => ({ l: L_METAL, rough: .48 }), B = () => ({ l: L_BONE, jit: .04 });

  // 1. Revenant（Ashen）：高瘦破碎板甲、破斗篷、紅光頭盔縫、單手拖地巨劍
  {
    const a = C(0x282b34), al = C(0x525868), ad = C(0x181a22), cl = C(0x781e1c), cld = C(0x4a1212), bo = mulC(COL.bone, .9), bd = mulC(COL.boneD, .85), gl = [1, .2, .12];
    const cap = 28, limb = cap * 2;
    KIT.revenant = {
      pelvis: new PartBatch(S => {
        S.box(.29, .11, .17, 0, .01, 0, ad, M()); S.box(.08, .12, .08, 0, .09, -.01, bd, B());
        for (const s of [-1, 1]) S.box(.1, .2, .19, s * .14, -.04, 0, a, { l: L_METAL, rough: .5, r: [0, 0, s * -.12] });
        clothPanel(S, { x0: -.12, x1: .12, yTop: -.02, len: .36, z: .1, col: cl, col2: cld, rng: makeRng(101), sway: 0, nx: 3, ny: 5, rag: .45 });
      }, cap, { rad: .14 }),
      torso: new PartBatch(S => {
        S.box(.07, .46, .07, 0, .23, -.03, bd, B());
        for (const y of [.12, .22, .32]) S.box(.27, .042, .18, 0, y, .01, bo, B());
        // 破碎不對稱胸甲與胸口紅光裂縫
        S.box(.18, .3, .23, .08, .28, .01, a, M()); S.box(.14, .18, .22, -.09, .33, .01, a, { l: L_METAL, rough: .5, r: [0, 0, .14] });
        S.box(.15, .11, .22, -.08, .16, .01, ad, { l: L_METAL, rough: .55, r: [0, 0, -.18] });
        S.box(.04, .22, .03, -.01, .26, .125, gl, { emis: .38, jit: 0, r: [0, 0, .22] });
        S.box(.38, .08, .16, 0, .45, 0, al, M());
        // 左肩大型破刺護肩，右肩殘缺肩甲
        S.box(.2, .16, .24, .23, .46, 0, a, { l: L_METAL, rough: .46, r: [0, 0, -.18] });
        S.cone(.04, .18, .28, .59, .02, al, { n: 4, l: L_METAL, r: [0, 0, -.25] });
        S.cone(.032, .13, .21, .57, -.05, a, { n: 4, l: L_METAL, r: [-.2, 0, -.1] });
        S.box(.14, .09, .18, -.21, .45, -.01, ad, { l: L_METAL, rough: .55, r: [0, 0, .25] });
        // 披在肩上向後飄垂的破損深紅斗篷
        S.box(.46, .08, .16, 0, .47, -.09, cl, { l: L_CLOTH, r: [.15, 0, 0] });
        const T = new Soup();
        clothPanel(T, { x0: -.28, x1: .28, yTop: .46, len: .86, z: 0, col: cl, col2: cld, rng: makeRng(102), sway: 0, nx: 5, ny: 7, rag: .42 });
        S.merge(T, { p: [0, 0, -.16], r: [.22, 0, 0], ao: null });
      }, cap, { rad: .22 }),
      head: new PartBatch(S => {
        S.box(.2, .24, .22, 0, .18, 0, a, M()); S.box(.16, .07, .17, 0, .04, .02, bd, B());
        S.box(.22, .06, .24, 0, .27, .01, al, M());
        for (let i = -2; i <= 2; i++) S.cone(.026, i === 0 ? .15 : .1, i * .055, .34 + (i === 0 ? .02 : 0), .02, al, { n: 4, l: L_METAL });
        S.box(.17, .055, .04, 0, .18, .105, COL.black, { jit: 0 });
        S.box(.14, .028, .03, 0, .18, .12, gl, { emis: .55, jit: 0 });
        S.box(.03, .1, .03, 0, .14, .122, al, M());
      }, cap, { rad: .16 }),
      uArm: new PartBatch(S => { S.box(.065, .28, .065, 0, -.14, 0, bo, B()); S.box(.1, .14, .1, 0, -.1, 0, a, M()); S.cone(.03, .09, 0, -.26, -.05, al, { n: 4, l: L_METAL, r: [-.9, 0, 0] }); }, limb, { rad: .07, shadow: false }),
      lArm: new PartBatch(S => { S.box(.085, .26, .085, 0, -.13, 0, a, M()); S.box(.1, .09, .1, 0, -.29, 0, al, M()); }, limb, { rad: .07, shadow: false }),
      uLeg: new PartBatch(S => { S.box(.08, .3, .08, 0, -.15, 0, bo, B()); S.box(.11, .16, .11, 0, -.19, .01, a, M()); S.cone(.03, .08, 0, -.3, .06, al, { n: 4, l: L_METAL, r: [1.1, 0, 0] }); }, limb, { rad: .08, shadow: false }),
      lLeg: new PartBatch(S => { S.box(.095, .3, .095, 0, -.15, 0, a, M()); S.box(.1, .06, .23, 0, -.31, .06, al, M()); }, limb, { rad: .08, shadow: false }),
      sword: new PartBatch(S => {
        const st = C(0x6d7482);
        S.box(.04, .22, .04, 0, -.02, 0, COL.leather, {}); S.ico(.05, 0, -.15, 0, al, { l: L_METAL, d: 0 });
        S.box(.34, .048, .07, 0, .1, 0, a, M()); for (const s of [-1, 1]) S.cone(.03, .1, s * .17, .14, 0, al, { n: 4, l: L_METAL, r: [0, 0, s * -.4] });
        S.box(.11, .84, .024, 0, .54, 0, st, { l: L_METAL, rough: .42 }); S.box(.03, .72, .03, 0, .52, 0, gl, { emis: .32, jit: 0 });
        for (const z of [.012, -.012]) { const p0 = [-.055, .96, z], p1 = [.055, .96, z], p2 = [0, 1.15, 0]; if (z > 0) S.tri(p0, p1, p2, st, L_METAL, .42); else S.tri(p0, p2, p1, st, L_METAL, .42); }
        for (const [y, s] of [[.36, 1], [.66, -1], [.82, 1]]) S.box(.03, .055, .032, s * .05, y, 0, COL.black, { jit: 0 });
      }, cap, { rad: .1, shadow: false }),
    };
  }

  // 2. Banshee（Ashen）：長髮向後飄、張口尖嘯裸頭、細長雙臂、破布尖尾無腿
  {
    const pl = C(0xcbd6ec), pld = C(0x8896b6), hr = C(0xb4c2e8), ht = C(0x7c64c2), sh = C(0x4b436a), shl = C(0x867cb8), glow = [.72, .45, 1];
    const cap = 28;
    KIT.banshee = {
      body: new PartBatch(S => {
        // 纖細蒼白上身與交錯破裹布
        S.ico(.15, 0, .56, 0, pl, { sc: [1.05, .95, .72], d: 1, emis: .06 });
        S.cyl(.11, .34, 0, .38, 0, sh, { n: 8, rt: 1.2, l: L_CLOTH, emis: .08 });
        S.box(.36, .07, .14, 0, .66, 0, pld, { emis: .06 });
        for (const r of [.35, -.35]) S.box(.26, .045, .17, 0, .54, .01, shl, { l: L_CLOTH, r: [0, 0, r], emis: .1 });
        // 裸露蒼白尖嘯頭顱（無兜帽）與大張尖叫黑口
        S.sph(.125, 0, .89, .02, pl, { sc: [.92, 1.05, 1], w: 7, h: 5, smooth: false, emis: .08 });
        S.box(.11, .12, .11, 0, .77, .05, pld, { emis: .05 });
        for (const s of [-1, 1]) S.box(.044, .044, .035, s * .044, .9, .128, COL.black, { jit: 0 });
        S.box(.072, .115, .055, 0, .79, .122, COL.black, { jit: 0 });
        S.box(.042, .065, .025, 0, .79, .118, glow, { emis: .38, jit: 0 });
        // 腰際懸垂破布絲
        for (const s of [-1, 1]) S.seg([s * .11, .32, .02], [s * .16, .06, -.12], .038, .012, shl, { n: 4, l: L_CLOTH, emis: .1 });
      }, cap, { rad: .22 }),
      hair: new PartBatch(S => {
        const locks = [
          [[0, .05, -.02], [0, -.02, -.34], [0, -.18, -.74]],
          [[.07, .04, -.02], [.14, -.04, -.32], [.18, -.24, -.66]],
          [[-.07, .04, -.02], [-.14, -.04, -.32], [-.18, -.24, -.66]],
          [[.1, -.02, -.02], [.18, -.14, -.28], [.22, -.34, -.58]],
          [[-.1, -.02, -.02], [-.18, -.14, -.28], [-.22, -.34, -.58]],
          [[.04, .06, -.02], [.07, .03, -.28], [.09, -.1, -.56]],
          [[-.04, .06, -.02], [-.07, .03, -.28], [-.09, -.1, -.56]],
        ];
        for (const [p0, p1, p2] of locks) {
          S.seg(p0, p1, .052, .034, hr, { n: 4, emis: .14 });
          S.seg(p1, p2, .034, .008, ht, { n: 4, emis: .2 });
        }
      }, cap, { rad: .15, shadow: false }),
      tail: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.28, -.18], .13, .075, sh, { n: 6, l: L_CLOTH, emis: .1 });
        S.seg([0, -.28, -.18], [0, -.48, -.5], .075, .03, shl, { n: 5, l: L_CLOTH, emis: .14 });
        S.seg([0, -.48, -.5], [0, -.52, -.8], .03, .006, ht, { n: 4, l: L_CLOTH, emis: .2 });
        for (const s of [-1, 1]) {
          S.seg([s * .06, -.16, -.1], [s * .15, -.4, -.42], .038, .008, shl, { n: 4, l: L_CLOTH, emis: .14 });
          S.seg([s * .04, -.38, -.36], [s * .11, -.56, -.68], .022, .005, ht, { n: 3, l: L_CLOTH, emis: .2 });
        }
      }, cap, { rad: .15, shadow: false }),
      arm: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.12, .26], .036, .026, pl, { n: 5, emis: .06 });
        S.seg([0, -.12, .26], [0, -.1, .56], .026, .018, pl, { n: 5, emis: .08 });
        for (let k = -1; k <= 1; k++) S.seg([k * .018, -.1, .56], [k * .042, -.15, .72], .01, .004, pl, { n: 3, emis: .14 });
        S.seg([0, -.12, .24], [0, -.36, .16], .042, .008, shl, { n: 4, l: L_CLOTH, emis: .12 });
      }, cap * 2, { rad: .08, shadow: false }),
    };
  }

  // 3. Frosthound（Frost）：壯碩厚胸、背上一排冰晶刺、粗厚前肢、低頭衝鋒
  {
    const fur = C(0x2c3e5a), furD = C(0x1a263b), ruff = C(0x9ab8d8), ice = C(0x74dcff), iceL = C(0xc8f6ff);
    const cap = 40;
    KIT.frosthound = {
      body: new PartBatch(S => {
        S.ico(.26, 0, .06, .19, fur, { sc: [.98, 1.02, 1.15], d: 1 });
        S.ico(.24, 0, .11, .28, ruff, { sc: [1.08, .82, .68], d: 1 });
        S.ico(.19, 0, .02, -.22, furD, { sc: [.88, .88, 1.25], d: 1 });
        // 背上一排大型冰晶尖刺與肩部冰稜
        for (let k = 0; k < 5; k++) {
          const sy = .25 - k * .026, z = .32 - k * .15, y = .26 - k * .022;
          S.add(gOct(), { s: [.065 - k * .005, sy, .085], p: [0, y, z], r: [-.42 - k * .04, 0, 0], c: k & 1 ? iceL : ice, rough: .14, emis: .24 });
        }
        for (const s of [-1, 1]) S.add(gOct(), { s: [.05, .17, .06], p: [s * .21, .2, .22], r: [-.3, 0, s * -.55], c: ice, rough: .15, emis: .2 });
        // 低頭前探的厚重獵犬頭顱與利齒
        S.seg([0, .06, .34], [0, .08, .53], .145, .12, fur, { n: 6 });
        S.ico(.125, 0, .12, .57, fur, { sc: [1.05, .9, 1.15], d: 1 });
        S.box(.11, .08, .19, 0, .09, .73, furD, {});
        S.box(.09, .035, .16, 0, .03, .71, C(0x3a1822), {});
        S.box(.045, .035, .035, 0, .115, .83, COL.black, { jit: 0 });
        for (const s of [-1, 1]) {
          S.add(gOct(), { s: [.035, .13, .04], p: [s * .09, .23, .53], r: [-.55, 0, s * -.3], c: iceL, rough: .15, emis: .22 });
          S.box(.03, .026, .022, s * .06, .14, .68, COL.black, { jit: 0 });
          S.cone(.016, .055, s * .038, .05, .79, COL.bone, { n: 4, r: [PI, 0, 0], jit: 0 });
        }
      }, cap, { rad: .28 }),
      fLeg: new PartBatch(S => {
        S.seg([0, .02, 0], [0, -.19, .02], .088, .066, fur, { n: 6 });
        S.seg([0, -.19, .02], [0, -.37, .04], .062, .05, ruff, { n: 6 });
        S.box(.11, .05, .14, 0, -.39, .07, furD, {});
        for (const c of [-.035, 0, .035]) S.cone(.014, .06, c, -.39, .15, iceL, { n: 4, r: [HPI, 0, 0], emis: .2 });
      }, cap * 2, { rad: .07, shadow: false }),
      hLeg: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.18, -.05], .065, .044, furD, { n: 5 });
        S.seg([0, -.18, -.05], [0, -.37, .01], .042, .032, furD, { n: 5 });
        S.box(.08, .04, .11, 0, -.39, .04, furD, {});
      }, cap * 2, { rad: .06, shadow: false }),
      tail: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.04, -.34], .075, .028, fur, { n: 5 });
        S.add(gOct(), { s: [.035, .11, .045], p: [0, .05, -.14], r: [-.6, 0, 0], c: ice, rough: .15, emis: .2 });
        S.add(gOct(), { s: [.028, .09, .035], p: [0, .02, -.27], r: [-.7, 0, 0], c: iceL, rough: .15, emis: .22 });
      }, cap, { rad: .06, shadow: false }),
    };
  }

  // 4. Rimeguard（Frost）：寬肩方正厚重冰甲、冰角頭盔、巨型冰塊塔盾
  {
    const st = C(0x3a4e68), std = C(0x212e42), stl = C(0x7694b4), ice = C(0x78dcff), iceL = C(0xcaf6ff), cl = C(0x1f3658);
    const cap = 28, limb = cap * 2;
    KIT.rimeguard = {
      pelvis: new PartBatch(S => {
        S.box(.38, .13, .26, 0, .01, 0, std, M()); S.box(.4, .05, .28, 0, .06, 0, stl, M());
        for (const s of [-1, 1]) S.box(.12, .22, .25, s * .18, -.08, 0, st, M());
        S.box(.18, .28, .04, 0, -.1, .14, cl, { l: L_CLOTH }); S.box(.06, .24, .048, 0, -.1, .142, ice, { rough: .18, emis: .16, jit: 0 });
      }, cap, { rad: .18 }),
      torso: new PartBatch(S => {
        S.box(.44, .46, .29, 0, .24, 0, st, M()); S.box(.32, .32, .31, 0, .27, .01, stl, M());
        S.box(.06, .24, .04, 0, .27, .165, iceL, { rough: .15, emis: .26, jit: 0 });
        S.box(.48, .1, .3, 0, .44, 0, std, M());
        // 寬大方正肩甲＋冰晶肩刺
        for (const s of [-1, 1]) {
          S.box(.22, .19, .28, s * .29, .45, 0, st, M());
          S.box(.23, .05, .29, s * .29, .53, 0, stl, M());
          S.add(gOct(), { s: [.06, .17, .07], p: [s * .33, .63, 0], r: [0, 0, s * -.35], c: ice, rough: .15, emis: .22 });
          S.add(gOct(), { s: [.045, .12, .05], p: [s * .26, .6, -.08], r: [-.3, 0, s * -.18], c: iceL, rough: .14, emis: .24 });
        }
      }, cap, { rad: .26 }),
      head: new PartBatch(S => {
        S.box(.24, .24, .24, 0, .17, 0, st, M()); S.box(.26, .06, .26, 0, .28, 0, stl, M());
        S.box(.18, .055, .04, 0, .17, .115, COL.black, { jit: 0 });
        S.box(.15, .03, .03, 0, .17, .13, iceL, { emis: .45, jit: 0 });
        // 頭盔雙冰角
        for (const s of [-1, 1]) {
          S.seg([s * .12, .24, 0], [s * .23, .35, .02], .045, .032, ice, { n: 5, rough: .15, emis: .2 });
          S.seg([s * .23, .35, .02], [s * .2, .51, .06], .032, .008, iceL, { n: 5, rough: .12, emis: .28 });
        }
      }, cap, { rad: .17 }),
      uArm: new PartBatch(S => { S.box(.14, .27, .14, 0, -.135, 0, st, M()); S.box(.16, .07, .16, 0, -.24, 0, stl, M()); }, limb, { rad: .09, shadow: false }),
      lArm: new PartBatch(S => { S.box(.13, .26, .13, 0, -.13, 0, std, M()); S.box(.14, .1, .14, 0, -.28, 0, stl, M()); }, limb, { rad: .09, shadow: false }),
      uLeg: new PartBatch(S => { S.box(.15, .28, .15, 0, -.14, 0, std, M()); S.box(.17, .09, .17, 0, -.26, .02, stl, M()); }, limb, { rad: .1, shadow: false }),
      lLeg: new PartBatch(S => { S.box(.14, .28, .14, 0, -.14, 0, st, M()); S.box(.16, .08, .25, 0, -.29, .05, std, M()); }, limb, { rad: .1, shadow: false }),
      shield: new PartBatch(S => {
        // 大型矩形冰塊塔盾
        S.box(.52, .94, .09, 0, -.06, .04, std, M());
        S.box(.42, .82, .11, 0, -.06, .055, ice, { rough: .15, emis: .18 });
        S.box(.54, .07, .12, 0, .37, .05, stl, M()); S.box(.54, .07, .12, 0, -.49, .05, stl, M());
        S.box(.52, .06, .12, 0, -.06, .05, stl, M());
        for (const [x, y, sy] of [[0, .12, .18], [-.1, -.22, .15], [.11, -.04, .14]])
          S.add(gOct(), { s: [.08, sy, .07], p: [x, y, .12], r: [.35, .4, 0], c: iceL, rough: .12, emis: .26 });
      }, cap, { rad: .28, shadow: false }),
      weapon: new PartBatch(S => {
        S.seg([0, -.12, 0], [0, .62, 0], .032, .03, std, { l: L_METAL, n: 5 });
        S.box(.04, .28, .22, 0, .54, .07, st, M());
        S.add(gOct(), { s: [.035, .22, .13], p: [0, .54, .16], r: [.15, 0, 0], c: iceL, rough: .14, emis: .25 });
      }, cap, { rad: .08, shadow: false }),
    };
  }

  // 5. Plaguebearer（Fen）：駝背、鼓脹大肚、背上腐爛毒桶與發光膿包、短腿
  {
    const fl = C(0x72844c), fld = C(0x46542e), bl = C(0xa2ec36), blh = C(0xd2ff58), wd = C(0x4b3824), rs = C(0x362a22), rg = C(0x3a3622);
    const cap = 28, limb = cap * 2;
    KIT.plaguebearer = {
      pelvis: new PartBatch(S => {
        S.ico(.26, 0, .02, .03, fld, { sc: [1.28, .68, 1.12], d: 1 });
        clothPanel(S, { x0: -.18, x1: .18, yTop: .02, len: .3, z: .2, col: rg, rng: makeRng(105), sway: 0, nx: 3, ny: 4, rag: .4 });
        clothPanel(S, { x0: -.17, x1: .17, yTop: .02, len: .26, z: -.18, col: mulC(rg, .75), rng: makeRng(106), sway: 0, nx: 3, ny: 3, rag: .4 });
      }, cap, { rad: .24 }),
      torso: new PartBatch(S => {
        // 鼓脹下垂大肚＋縫線裂口
        S.ico(.34, 0, .14, .18, fl, { sc: [1.16, .96, 1.18], d: 1 });
        S.box(.26, .045, .04, 0, .12, .52, bl, { emis: .38, jit: 0, r: [0, 0, .14] });
        for (let i = -2; i <= 2; i++) S.box(.022, .11, .03, i * .05, .12, .53, COL.black, { jit: 0, r: [0, 0, -.2] });
        // 厚重駝背
        S.ico(.3, 0, .43, -.06, fld, { sc: [1.16, .88, 1.08], d: 1 });
        // 背上傾斜腐爛毒桶與冒泡毒液
        const T = new Soup();
        T.cyl(.22, .44, 0, 0, 0, wd, { n: 8, l: L_WOOD, rt: 1.08 });
        for (const y of [-.14, .02, .16]) T.cyl(.235, .04, 0, y, 0, rs, { n: 8, l: L_METAL, rough: .7 });
        T.cyl(.19, .05, 0, .23, 0, bl, { n: 8, emis: .3, jit: 0 });
        for (const [x, y, z, r] of [[0, .28, 0, .08], [.08, .27, .06, .055], [-.07, .26, -.05, .06], [.02, .33, -.04, .045]]) T.sph(r, x, y, z, blh, { w: 6, h: 4, emis: .36, jit: 0 });
        S.merge(T, { p: [0, .54, -.24], r: [-.38, 0, .14], ao: null });
        // 駝背與肩膀上隆起的發光膿包群
        for (const [x, y, z, r] of [[.22, .56, -.02, .11], [-.21, .52, .02, .095], [.14, .64, -.12, .085], [-.12, .62, -.08, .08], [.28, .44, .1, .07]])
          S.sph(r, x, y, z, r > .09 ? bl : blh, { w: 6, h: 4, emis: .3, jit: 0 });
      }, cap, { rad: .34 }),
      head: new PartBatch(S => {
        S.ico(.15, 0, .1, .08, fl, { sc: [1.1, .94, 1.05], d: 1 }); S.box(.2, .08, .12, 0, .03, .14, fld, {});
        S.box(.14, .045, .05, 0, .03, .2, COL.black, { jit: 0 });
        S.sph(.072, .11, .14, .12, bl, { w: 6, h: 4, emis: .35, jit: 0 });
        for (const s of [-1, 1]) S.box(.045, .035, .03, s * .055, .12, .2, COL.black, { jit: 0 });
      }, cap, { rad: .16 }),
      uArm: new PartBatch(S => { S.ico(.11, 0, -.13, 0, fl, { sc: [1.05, 1.45, 1.05], d: 1 }); S.sph(.055, .06, -.12, .04, bl, { w: 5, h: 4, emis: .3, jit: 0 }); }, limb, { rad: .11, shadow: false }),
      lArm: new PartBatch(S => { S.ico(.1, 0, -.14, 0, fld, { sc: [1.05, 1.5, 1.05], d: 1 }); S.ico(.095, 0, -.29, 0, fl, { d: 1 }); S.sph(.048, -.05, -.2, .04, blh, { w: 5, h: 4, emis: .35, jit: 0 }); }, limb, { rad: .1, shadow: false }),
      uLeg: new PartBatch(S => { S.ico(.12, 0, -.09, 0, fld, { sc: [1.15, 1.05, 1.15], d: 1 }); }, limb, { rad: .11, shadow: false }),
      lLeg: new PartBatch(S => { S.ico(.11, 0, -.09, 0, fl, { sc: [1.1, 1.05, 1.1], d: 1 }); S.box(.2, .07, .28, 0, -.18, .05, fld, {}); }, limb, { rad: .11, shadow: false }),
    };
  }

  // 6. Marshfly（Fen）：長節段腹部、兩對透明翅、長腳垂掛、大複眼
  {
    const ch = C(0x203224), chl = C(0x3a5d34), st = C(0x7ee632), eye = C(0xc2ff3d), wg = C(0xaef0a0), vn = C(0x284226);
    const cap = 48;
    const wingGeo = (len, wid) => S => {
      const pts = [[0, 0, .04], [len * .28, .01, wid * .65], [len * .75, .01, wid * .45], [len, 0, 0], [len * .76, 0, -wid * .5], [len * .3, 0, -wid * .55], [0, 0, -.03]];
      for (let i = 1; i < pts.length - 1; i++) {
        S.tri(pts[0], pts[i + 1], pts[i], wg, L_PLAIN, .25, { emis: .14 });
        S.tri(pts[0], pts[i], pts[i + 1], wg, L_PLAIN, .25, { emis: .14 });
      }
      S.seg([0, 0, .04], [len * .75, .01, wid * .45], .012, .007, vn, { n: 3 });
      S.seg([len * .75, .01, wid * .45], [len, 0, 0], .007, .004, vn, { n: 3 });
      S.seg([len * .22, 0, 0], [len * .76, 0, -wid * .5], .007, .004, vn, { n: 3 });
    };
    KIT.marshfly = {
      body: new PartBatch(S => {
        S.ico(.13, 0, .03, .02, chl, { sc: [.92, .88, 1.25], d: 1 });
        // 五節漸細條紋長腹部＋尾刺
        const segs = [[.105, .01, -.16, 0], [.098, -.02, -.28, 1], [.085, -.06, -.4, 0], [.068, -.11, -.51, 1], [.048, -.16, -.6, 0]];
        for (const [r, y, z, hi] of segs) S.ico(r, 0, y, z, hi ? st : ch, { sc: [.95, .9, 1.18], d: 1, emis: hi ? .24 : 0 });
        S.cone(.028, .12, 0, -.2, -.68, ch, { n: 4, r: [-HPI - .35, 0, 0] });
        // 頭部、巨大發光複眼與下垂口器
        S.ico(.085, 0, .03, .2, ch, { sc: [1, .92, .95], d: 1 });
        for (const s of [-1, 1]) {
          S.sph(.068, s * .066, .045, .22, eye, { w: 6, h: 5, rough: .2, emis: .38, jit: 0 });
          S.seg([s * .03, .09, .24], [s * .07, .14, .34], .008, .004, ch, { n: 3 });
        }
        S.seg([0, -.01, .25], [0, -.16, .3], .014, .005, ch, { n: 4 });
      }, cap, { rad: .18 }),
      fWing: new PartBatch(wingGeo(.58, .16), cap * 2, { rad: .12, shadow: false }),
      hWing: new PartBatch(wingGeo(.44, .13), cap * 2, { rad: .1, shadow: false }),
      legs: new PartBatch(S => {
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
          const z0 = .08 - i * .08, mid = [s * (.14 + i * .025), -.18, z0 - .06], tip = [s * (.19 + i * .035), -.4 - i * .035, z0 - .16];
          S.seg([s * .07, -.03, z0], mid, .016, .011, chl, { n: 4 });
          S.seg(mid, tip, .011, .006, ch, { n: 4 });
        }
      }, cap, { rad: .14, shadow: false }),
    };
  }

  // 7. Cinderknight（Ember）：發光熔岩裂縫、背上冒煙爐桶、煙囪頭盔
  {
    const so = C(0x232026), sol = C(0x413a44), lv = C(0xff6818), ht = C(0xffcb44);
    const cap = 28, limb = cap * 2;
    KIT.cinderknight = {
      pelvis: new PartBatch(S => {
        S.box(.36, .13, .24, 0, .01, 0, so, M()); S.box(.38, .04, .25, 0, .05, 0, lv, { emis: .55, jit: 0 });
        for (const s of [-1, 1]) S.box(.12, .18, .22, s * .17, -.07, 0, so, M());
      }, cap, { rad: .18 }),
      torso: new PartBatch(S => {
        S.box(.42, .46, .28, 0, .24, 0, so, M());
        // 胸甲不規則發光熔岩裂縫
        S.box(.042, .22, .035, .07, .33, .145, lv, { emis: .58, jit: 0, r: [0, 0, .48] });
        S.box(.038, .2, .035, -.04, .21, .145, ht, { emis: .66, jit: 0, r: [0, 0, -.32] });
        S.box(.034, .16, .035, -.11, .34, .145, lv, { emis: .54, jit: 0, r: [0, 0, .62] });
        S.box(.032, .14, .035, .12, .15, .145, lv, { emis: .52, jit: 0, r: [0, 0, -.58] });
        for (const s of [-1, 1]) {
          S.sph(.14, s * .28, .44, 0, so, { l: L_METAL, w: 6, h: 4, smooth: false, sc: [1.1, .9, 1.15] });
          S.box(.04, .16, .04, s * .31, .46, .1, lv, { emis: .55, jit: 0, r: [0, 0, s * -.3] });
        }
        // 背上直立鐵籠熔爐桶（內部白熱熔核）
        S.cyl(.17, .44, 0, .32, -.27, ht, { n: 8, emis: .78, jit: 0 });
        for (const y of [.12, .32, .52]) S.cyl(.21, .045, 0, y, -.27, sol, { n: 8, l: L_METAL, rough: .5 });
        for (let a = 0; a < 6; a++) S.box(.035, .46, .035, Math.cos(a * 1.047) * .19, .32, -.27 + Math.sin(a * 1.047) * .19, so, M());
        S.cyl(.14, .12, 0, .59, -.27, so, { n: 8, rt: 1.25, l: L_METAL });
        S.cyl(.11, .03, 0, .66, -.27, ht, { n: 8, emis: .85, jit: 0 });
      }, cap, { rad: .28 }),
      head: new PartBatch(S => {
        // 鐵煙囪頭盔＋爐柵發光面罩
        S.cyl(.15, .2, 0, .14, 0, so, { n: 8, l: L_METAL, rough: .5 });
        S.box(.16, .08, .035, 0, .15, .135, ht, { emis: .68, jit: 0 });
        for (const x of [-.048, 0, .048]) S.box(.02, .09, .045, x, .15, .145, so, M());
        S.cyl(.11, .3, 0, .38, 0, so, { n: 8, rt: .82, l: L_METAL, rough: .52 });
        S.cyl(.115, .04, 0, .53, 0, sol, { n: 8, l: L_METAL, rough: .45 });
        S.cyl(.08, .025, 0, .55, 0, ht, { n: 8, emis: .85, jit: 0 });
      }, cap, { rad: .18 }),
      uArm: new PartBatch(S => { S.box(.13, .27, .13, 0, -.135, 0, so, M()); S.box(.035, .2, .14, 0, -.14, 0, lv, { emis: .5, jit: 0 }); }, limb, { rad: .09, shadow: false }),
      lArm: new PartBatch(S => { S.box(.13, .26, .13, 0, -.13, 0, so, M()); S.box(.16, .12, .16, 0, -.28, 0, sol, M()); S.box(.14, .05, .17, 0, -.3, .01, lv, { emis: .58, jit: 0 }); }, limb, { rad: .09, shadow: false }),
      uLeg: new PartBatch(S => { S.box(.14, .28, .14, 0, -.14, 0, so, M()); S.box(.035, .2, .15, 0, -.14, 0, lv, { emis: .45, jit: 0 }); }, limb, { rad: .1, shadow: false }),
      lLeg: new PartBatch(S => { S.box(.13, .28, .13, 0, -.14, 0, so, M()); S.box(.16, .08, .24, 0, -.29, .05, sol, M()); }, limb, { rad: .1, shadow: false }),
    };
  }

  // 8. Ashdrake（Ember）：長頸、長尾、大蝙蝠翼膜、雙角龍頭
  {
    const sc = C(0x292026), scl = C(0x523132), bel = C(0xb4421a), mem = C(0x782218), memh = C(0xc84818), hn = C(0x181418);
    const cap = 28;
    KIT.ashdrake = {
      body: new PartBatch(S => {
        S.ico(.16, 0, .02, -.02, sc, { sc: [.88, .85, 1.48], d: 1 });
        S.ico(.13, 0, -.04, 0, bel, { sc: [.78, .55, 1.3], d: 1, emis: .24 });
        for (let k = 0; k < 4; k++) S.cone(.032, .11, 0, .16, .12 - k * .12, scl, { n: 4, r: [-.45, 0, 0] });
        for (const s of [-1, 1]) S.seg([s * .11, -.08, -.1], [s * .14, -.24, .04], .042, .024, sc, { n: 4 });
        // 長拱形龍頸＋有角龍頭
        S.seg([0, .06, .18], [0, .22, .42], .095, .072, sc, { n: 6 });
        S.seg([0, .22, .42], [0, .3, .58], .072, .062, sc, { n: 6 });
        S.cone(.026, .09, 0, .23, .31, scl, { n: 4, r: [-.6, 0, 0] });
        S.cone(.024, .08, 0, .32, .47, scl, { n: 4, r: [-.5, 0, 0] });
        S.ico(.095, 0, .32, .61, sc, { sc: [.9, .82, 1.25], d: 1 });
        S.box(.095, .07, .22, 0, .31, .73, scl, {}); S.box(.08, .03, .17, 0, .265, .71, bel, { emis: .28, jit: 0 });
        for (const s of [-1, 1]) {
          S.seg([s * .055, .37, .58], [s * .12, .47, .44], .028, .018, hn, { n: 4 });
          S.seg([s * .12, .47, .44], [s * .16, .54, .32], .018, .006, bel, { n: 4, emis: .16 });
          S.box(.028, .026, .02, s * .05, .34, .7, COL.black, { jit: 0 });
        }
      }, cap, { rad: .26 }),
      wing: new PartBatch(S => {
        const pts = [[0, 0, .1], [.36, .1, .22], [.88, .04, .06], [.76, 0, -.16], [.54, 0, -.06], [.4, 0, -.32], [.2, 0, -.12], [0, 0, -.22]];
        for (let i = 1; i < pts.length - 1; i++) {
          const c = i & 1 ? memh : mem, em = i & 1 ? .2 : .1;
          S.tri(pts[0], pts[i + 1], pts[i], c, L_PLAIN, .85, { emis: em });
          S.tri(pts[0], pts[i], pts[i + 1], c, L_PLAIN, .85, { emis: em });
        }
        S.seg([0, 0, .1], [.36, .1, .22], .032, .024, sc, { n: 4 });
        S.seg([.36, .1, .22], [.88, .04, .06], .024, .01, sc, { n: 4 });
        S.cone(.024, .1, .36, .16, .24, hn, { n: 4, r: [.3, 0, -.2] });
        S.seg([.36, .1, .22], [.4, 0, -.32], .014, .006, sc, { n: 3 });
        S.seg([.36, .1, .22], [.76, 0, -.16], .014, .006, sc, { n: 3 });
      }, cap * 2, { rad: .18, shadow: false }),
      tail: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.04, -.44], .062, .034, sc, { n: 5 });
        for (let k = 0; k < 3; k++) S.cone(.024, .08, 0, .05 - k * .014, -.08 - k * .14, scl, { n: 4, r: [-.5, 0, 0] });
      }, cap, { rad: .1, shadow: false }),
      tailTip: new PartBatch(S => {
        S.seg([0, 0, 0], [0, -.02, -.42], .034, .012, sc, { n: 4 });
        S.tri([0, 0, -.34], [.12, 0, -.44], [0, 0, -.6], memh, L_PLAIN, .7, { emis: .24 });
        S.tri([0, 0, -.34], [0, 0, -.6], [.12, 0, -.44], memh, L_PLAIN, .7, { emis: .24 });
        S.tri([0, 0, -.34], [0, 0, -.6], [-.12, 0, -.44], memh, L_PLAIN, .7, { emis: .24 });
        S.tri([0, 0, -.34], [-.12, 0, -.44], [0, 0, -.6], memh, L_PLAIN, .7, { emis: .24 });
      }, cap, { rad: .1, shadow: false }),
    };
  }

  // 9. Sandwurm（Dunes）：多節長身蜿蜒、圓口一圈利齒、潛行露背脊與沙丘起伏
  {
    const sd = C(0xbc8e54), sdd = C(0x6e4a28), sdl = C(0xdcb47a), maw = C(0x280d0c), th = C(0xf2e8cc), mnd = C(0xb89666);
    const cap = 28;
    KIT.sandwurm = {
      head: new PartBatch(S => {
        S.cyl(.21, .34, 0, .19, .02, sd, { n: 10, r: [HPI, 0, 0], rt: .88 });
        S.cyl(.225, .07, 0, .19, -.12, sdd, { n: 10, r: [HPI, 0, 0] });
        S.cyl(.155, .04, 0, .19, .185, maw, { n: 10, r: [HPI, 0, 0], jit: 0 });
        S.cone(.05, .14, 0, .4, -.02, sdd, { n: 4, r: [-.35, 0, 0] });
        // 圓口一圈八顆向內微彎的象牙尖齒
        for (let a = 0; a < 8; a++) {
          const ang = a * TAU / 8, cx = Math.cos(ang) * .145, cy = .19 + Math.sin(ang) * .145;
          S.seg([cx, cy, .18], [cx * .68, .19 + Math.sin(ang) * .095, .3], .03, .006, th, { n: 4, l: L_BONE, jit: 0 });
        }
      }, cap, { rad: .22 }),
      seg: new PartBatch(S => {
        S.cyl(.195, .26, 0, .18, 0, sd, { n: 10, r: [HPI, 0, 0], rt: .93 });
        S.cyl(.21, .065, 0, .18, .09, sdd, { n: 10, r: [HPI, 0, 0] });
        S.cyl(.16, .08, 0, .24, -.02, sdl, { n: 8, r: [HPI, 0, 0] });
        S.cone(.048, .15, 0, .39, 0, sdd, { n: 4, r: [-.35, 0, 0] });
      }, cap * 6, { rad: .18 }),
      tail: new PartBatch(S => {
        S.cone(.15, .42, 0, .15, -.18, sdd, { n: 8, r: [-HPI, 0, 0] });
        S.cone(.036, .12, 0, .3, -.06, sdd, { n: 4, r: [-.45, 0, 0] });
      }, cap, { rad: .12, shadow: false }),
      mound: new PartBatch(S => {
        S.ico(.22, 0, .06, 0, mnd, { sc: [1.35, .52, 1.45], d: 1, l: L_DIRT });
        S.ico(.15, .12, .04, -.08, sdl, { sc: [1.1, .45, 1.1], d: 1, l: L_DIRT });
        S.ico(.14, -.11, .04, .09, sdl, { sc: [1.1, .42, 1.1], d: 1, l: L_DIRT });
      }, cap * 3, { rad: .2, shadow: false }),
    };
  }

  // 10. Anubis（Dunes）：細長黑胡狼頭與高豎耳、金色寬頸飾、裙甲、權杖（不用 hood/robe）
  {
    const eb = C(0x1b1c24), ebl = C(0x303342), gd = C(0xeec244), gdd = C(0xb48420), lp = C(0x1c4a82), tq = C(0x30e0d4), ln = C(0xe0d6b8);
    const cap = 24, limb = cap * 2;
    KIT.anubis = {
      pelvis: new PartBatch(S => {
        S.box(.32, .08, .22, 0, .05, 0, gd, { l: L_METAL, rough: .32, emis: .06 });
        S.box(.08, .08, .04, 0, .05, .115, tq, { emis: .4, jit: 0 });
        // 埃及百褶裙甲（露出雙腿，非長袍）＋金色前飾片
        S.cyl(.19, .3, 0, -.12, 0, ln, { n: 8, rt: .82, l: L_CLOTH });
        for (const s of [-1, 1]) S.box(.07, .28, .2, s * .15, -.12, 0, lp, { l: L_CLOTH });
        S.box(.12, .38, .045, 0, -.13, .135, gd, { l: L_METAL, rough: .34, emis: .05 });
        for (const y of [-.04, -.14, -.24]) S.box(.1, .035, .05, 0, y, .14, lp, { jit: 0 });
      }, cap, { rad: .18 }),
      torso: new PartBatch(S => {
        S.box(.27, .44, .18, 0, .22, 0, eb, {});
        // 寬大金色埃及頸飾（Usekh）與綠松石鑲條
        S.cyl(.27, .07, 0, .4, 0, gd, { n: 10, rt: .66, l: L_METAL, rough: .3, emis: .08 });
        S.cyl(.22, .04, 0, .38, 0, tq, { n: 10, rt: .75, emis: .32, jit: 0 });
        S.cyl(.18, .035, 0, .43, 0, lp, { n: 10, rt: .8, jit: 0 });
        for (const s of [-1, 1]) {
          S.box(.075, .28, .2, s * .1, .26, 0, gdd, { l: L_METAL, rough: .36 });
          S.box(.12, .08, .18, s * .22, .43, 0, gd, { l: L_METAL, rough: .32, emis: .06 });
        }
      }, cap, { rad: .2 }),
      head: new PartBatch(S => {
        // 細長胡狼頭與高豎尖耳
        S.ico(.115, 0, .18, .02, eb, { sc: [.86, .92, 1.18], d: 1 });
        S.box(.082, .072, .22, 0, .145, .19, eb, {});
        S.box(.044, .035, .04, 0, .165, .3, ebl, { jit: 0 });
        S.box(.064, .035, .17, 0, .095, .17, ebl, {});
        S.box(.03, .09, .03, 0, .03, .1, gd, { l: L_METAL, rough: .34 });
        for (const s of [-1, 1]) {
          S.seg([s * .062, .25, -.01], [s * .085, .56, .01], .038, .007, eb, { n: 5 });
          S.seg([s * .062, .26, .012], [s * .08, .51, .022], .018, .004, gdd, { n: 4, l: L_METAL });
          S.box(.028, .024, .022, s * .048, .2, .12, COL.black, { jit: 0 });
          S.box(.05, .24, .11, s * .13, .1, -.02, lp, { l: L_CLOTH });
          S.box(.054, .035, .115, s * .13, .04, -.02, gd, { l: L_METAL, rough: .32 });
        }
      }, cap, { rad: .18 }),
      uArm: new PartBatch(S => { S.box(.078, .27, .078, 0, -.135, 0, eb, {}); S.cyl(.058, .05, 0, -.13, 0, gd, { n: 8, l: L_METAL, rough: .32, emis: .06 }); }, limb, { rad: .07, shadow: false }),
      lArm: new PartBatch(S => { S.box(.07, .26, .07, 0, -.13, 0, eb, {}); S.cyl(.054, .075, 0, -.21, 0, gd, { n: 8, l: L_METAL, rough: .32, emis: .06 }); S.box(.075, .075, .075, 0, -.28, 0, eb, {}); }, limb, { rad: .07, shadow: false }),
      uLeg: new PartBatch(S => { S.box(.09, .29, .09, 0, -.145, 0, eb, {}); }, limb, { rad: .08, shadow: false }),
      lLeg: new PartBatch(S => { S.box(.08, .29, .08, 0, -.145, 0, eb, {}); S.cyl(.055, .06, 0, -.24, 0, gd, { n: 8, l: L_METAL, rough: .32 }); S.box(.095, .05, .2, 0, -.3, .05, gdd, { l: L_METAL }); }, limb, { rad: .08, shadow: false }),
      staff: new PartBatch(S => {
        S.seg([0, -.58, 0], [0, .98, 0], .026, .022, eb, { n: 5 });
        for (const y of [-.2, .25, .72, .94]) S.cyl(.036, .05, 0, y, 0, gd, { n: 6, l: L_METAL, rough: .32, emis: .06 });
        S.box(.24, .036, .036, 0, 1.0, 0, gd, { l: L_METAL, rough: .3, emis: .08 });
        S.add(gTorus(10, .2, 5), { s: .11, p: [0, 1.15, 0], c: gd, l: L_METAL, rough: .3, emis: .08 });
        S.ico(.072, 0, 1.15, 0, tq, { d: 1, emis: .58, jit: 0 });
      }, cap, { rad: .1, shadow: false }),
    };
  }
}

// 戰役人形怪共用姿態驅動：不改動模擬欄位 e，並保留倒地復活、攻擊揮砍、施法高舉與碎片擷取相容。
function rigCampHuman(kit, sp, e, o = {}) {
  const s = e.scale || 1, mv = e.mv, ph = e.ph, fl = Math.max(e.flash || 0, o.fl || 0), tint = o.tint || null, fz = e.flinch || 0;
  const sw = Math.sin(ph) * sp.stride * mv, cw = Math.cos(ph);
  let twist = Math.sin(ph) * .12 * mv, lean = sp.lean * mv + sp.stoop, lunge = 0, dip = 0;
  let shR = .25 * sw - .15, elR = -.35, bladeA = .55, shL = -.7 * sw - .1, elL = -.3, rzR = -.1, rzL = .1;
  if (o.dragSword) { shR = .42 + .22 * sw; elR = -.12; bladeA = 2.15; rzR = -.15; shL = -.55 - .4 * sw; elL = -.42; }
  if (o.shield) { shL = -.55; elL = -1.25; rzL = .2; }
  if (o.heavy) { shR = -.3 + .3 * sw; elR = -.5; bladeA = 1.65; shL = -.2 - .5 * sw; elL = -.6; }
  if (o.claw) { shR = -.95 + .45 * sw; elR = -.55; shL = -.95 - .45 * sw; elL = -.55; }
  if (o.staff) { shR = -.75; elR = -.95; bladeA = .12; }
  if (e.cast > 0) { const u = easeInOut(Math.min(1, e.cast * 1.6)); shR = lerp(shR, -2.7, u); elR = lerp(elR, -.25, u); shL = lerp(shL, -2.3, u); elL = lerp(elL, -.4, u); }
  const atk = e.atk;
  if (atk >= 0) {
    const t = atk;
    if (t < .38) { const u = easeInOut(t / .38); shR = lerp(shR, -3.35, u); elR = lerp(elR, -.95, u); bladeA = lerp(bladeA, -2.95, u); twist = lerp(twist, -.42, u); lean = lerp(lean, -.12, u); }
    else if (t < .52) { const u = easeIn((t - .38) / .14); shR = lerp(-3.35, -.85, u); elR = lerp(-.95, -.12, u); bladeA = lerp(-2.95, 1.75, u); twist = lerp(-.42, .42, u); lean = lerp(-.12, .26, u); lunge = .14 * u; dip = .05 * u; }
    else { const u = easeOut((t - .52) / .48); shR = lerp(-.85, shR, u); elR = lerp(-.12, elR, u); bladeA = lerp(1.75, bladeA, u); twist = lerp(.42, twist, u); lean = lerp(.26, lean, u); lunge = .14 * (1 - u); dip = .05 * (1 - u); }
  }
  const bob = -sp.uLeg * (1 - Math.cos(sw)) - dip + Math.abs(Math.sin(ph)) * (o.heavy ? .035 : .02) * mv;
  const down = e.downT > 0 ? easeOut(sat(((e.def && e.def.revive ? e.def.revive.delay : 2.4) - e.downT) * 3.5)) * sat(e.downT * 3) : 0;
  const roll = o.waddle ? Math.sin(ph) * .13 * mv : 0;
  const M0 = xf(_M[0], null, e.x, e.y + down * .12 * s, e.z, down * 1.42, e.yaw, 0, s, s, s);
  const M1 = xf(_M[1], M0, 0, sp.hip + bob, lunge - fz * .06, lean * .4 - fz * .18, twist * .5, roll);
  kit.pelvis.put(M1, fl, tint);
  const M2 = xf(_M[2], M1, 0, sp.pelvisH, 0, lean * .6 - fz * .4, twist, roll * .5);
  kit.torso.put(M2, fl, tint);
  const M3 = xf(_M[3], M2, 0, sp.torsoH, 0, -lean * .55 - fz * .35, -twist * .8, roll * .6);
  kit.head.put(M3, fl, tint);
  const M4 = xf(_M[4], M2, sp.shX, sp.shY, 0, shL + fz * .5, 0, rzL + fz * .3), M5 = xf(_M[5], M4, 0, -sp.uArm, 0, elL, 0, 0);
  kit.uArm.put(M4, fl, tint); kit.lArm.put(M5, fl, tint);
  const M6 = xf(_M[6], M2, -sp.shX, sp.shY, 0, shR + fz * .4, 0, rzR - fz * .3), M7 = xf(_M[7], M6, 0, -sp.uArm, 0, elR, 0, 0);
  kit.uArm.put(M6, fl, tint); kit.lArm.put(M7, fl, tint);
  const psiR = shR + elR + fz * .4, psiL = shL + elL + fz * .5;
  if (o.weapon) { const ws = o.wScale || 1; o.weapon.put(xf(_M[8], M7, 0, -sp.lArm, 0, bladeA - psiR, 0, 0, ws, ws, ws), fl, null); }
  if (o.shield) o.shield.put(xf(_M[9], M5, .06, -sp.lArm * .55, .08, -psiL + .05, .28, 0), fl, null);
  const kL = Math.max(0, cw) * 1.0 * mv, kR = Math.max(0, -cw) * 1.0 * mv;
  const M10 = xf(_M[10], M1, sp.hipX, 0, 0, -sw - kL * .25, 0, 0), M11 = xf(_M[11], M10, 0, -sp.uLeg, 0, kL, 0, 0);
  const M12 = xf(_M[12], M1, -sp.hipX, 0, 0, sw - kR * .25, 0, 0), M13 = xf(_M[13], M12, 0, -sp.uLeg, 0, kR, 0, 0);
  kit.uLeg.put(M10, fl, tint); kit.lLeg.put(M11, fl, tint); kit.uLeg.put(M12, fl, tint); kit.lLeg.put(M13, fl, tint);
  return M3;
}

function rigRevenant(e) { return rigCampHuman(KIT.revenant, SPEC.revenant, e, { dragSword: true, weapon: KIT.revenant.sword }); }
function rigRimeguard(e) { return rigCampHuman(KIT.rimeguard, SPEC.rimeguard, e, { shield: KIT.rimeguard.shield, weapon: KIT.rimeguard.weapon, heavy: true }); }
function rigPlaguebearer(e) { return rigCampHuman(KIT.plaguebearer, SPEC.plaguebearer, e, { claw: true, heavy: true, waddle: true }); }
function rigCinderknight(e) {
  const t = SH.uTime.value, low = 1 - sat(e.hp / (e.maxHp || 1));
  let near = e.foe ? 1 : 0;
  if (!near && typeof G !== 'undefined' && G.men) for (const f of G.men) if (!f.dead && dist2(e.x, e.z, f.x, f.z) < 6.25) { near = 1; break; }
  const fl = near ? .28 + .42 * (.5 + .5 * Math.sin(t * 24)) : (low > .25 ? low * .45 * (.5 + .5 * Math.sin(t * 14)) : 0);
  return rigCampHuman(KIT.cinderknight, SPEC.cinderknight, e, { heavy: true, fl });
}
function rigAnubis(e) { return rigCampHuman(KIT.anubis, SPEC.anubis, e, { staff: true, weapon: KIT.anubis.staff }); }

function rigBanshee(e) {
  const K = KIT.banshee, s = e.scale || 1, fl = e.flash || 0, t = SH.uTime.value + (e.lseed || 0);
  const M0 = xf(_M[0], null, e.x, e.y + (.16 + Math.sin(t * 2.8) * .1) * s, e.z, .26 - (e.flinch || 0) * .4, e.yaw, Math.sin(t * 1.7) * .08, s, s, s);
  K.body.put(M0, fl, null);
  K.hair.put(xf(_M[1], M0, 0, .92, -.02, -.05 + Math.sin(t * 5.2) * .12, Math.sin(t * 3.7) * .18, 0), fl, null);
  K.tail.put(xf(_M[2], M0, 0, .28, -.02, .32 + Math.sin(t * 3.1) * .14, Math.sin(t * 2.4) * .22, 0), fl, null);
  for (const sd of [-1, 1]) K.arm.put(xf(_M[sd > 0 ? 3 : 4], M0, sd * .19, .65, .02, -.22 + Math.sin(t * 2.4 + sd) * .2, sd * .24, sd * -.12), fl, null);
  return M0;
}

function rigFrosthound(e) {
  const K = KIT.frosthound, ph = e.ph, s = e.scale || 1, chg = e.chg > 0 ? 1 : 0, fl = Math.max(e.flash || 0, chg * .22), mv = e.mv, g = Math.sin(ph * 2);
  const amp = chg ? 1.15 : .88, y0 = .41 - chg * .06 + Math.abs(g) * (.06 + chg * .025) * mv;
  const M0 = xf(_M[0], null, e.x, e.y + y0 * s, e.z, chg * .16 + g * .11 * mv - (e.flinch || 0) * .38, e.yaw, 0, s, s, s);
  K.body.put(M0, fl, null);
  for (let i = 0; i < 4; i++) {
    const fr = i < 2, sd = (i & 1) ? -1 : 1, a = Math.sin(ph * 2 + (fr ? 0 : 2.6) + (sd > 0 ? 0 : .5)) * amp * mv;
    (fr ? K.fLeg : K.hLeg).put(xf(_M[4 + i], M0, sd * (fr ? .145 : .115), -.03, fr ? .23 : -.27, a, 0, 0), fl, null);
  }
  K.tail.put(xf(_M[8], M0, 0, .07, -.42, -.18 - chg * .18 + g * .18 * mv, Math.sin(ph + 1) * .28, 0), fl, null);
  return M0;
}

function rigMarshfly(e) {
  const K = KIT.marshfly, s = e.scale || 1, fl = e.flash || 0, buzz = e.ph * 2.5, f1 = Math.sin(buzz), f2 = Math.sin(buzz + 1.15);
  const M0 = xf(_M[0], null, e.x, e.y + Math.sin(e.ph * .45) * .07, e.z, -.18 + (e.flinch || 0) * .7, e.yaw, Math.sin(e.ph * .22) * .12, s, s, s);
  K.body.put(M0, fl, null);
  K.fWing.put(xf(_M[1], M0, .08, .08, .06, 0, .18, f1 * .95 + .22), fl, null);
  K.fWing.put(xf(_M[2], M0, -.08, .08, .06, 0, -.18, -(f1 * .95 + .22), -1, 1, 1), fl, null);
  K.hWing.put(xf(_M[3], M0, .07, .07, -.07, 0, -.26, f2 * .85 + .15), fl, null);
  K.hWing.put(xf(_M[4], M0, -.07, .07, -.07, 0, .26, -(f2 * .85 + .15), -1, 1, 1), fl, null);
  K.legs.put(xf(_M[5], M0, 0, -.02, 0, .22 + Math.sin(e.ph * .35) * .12, 0, 0), fl, null);
  return M0;
}

function rigAshdrake(e) {
  const K = KIT.ashdrake, s = e.scale || 1, f = Math.sin(e.ph), t = SH.uTime.value;
  const fl = Math.max(e.flash || 0, e.rage ? .18 + .12 * Math.sin(t * 14) : 0);
  const M0 = xf(_M[0], null, e.x, e.y - Math.cos(e.ph) * .09, e.z, -.12 + (e.flinch || 0) * .6, e.yaw, Math.sin(e.ph * .3) * .1, s, s, s);
  K.body.put(M0, fl, null);
  K.wing.put(xf(_M[1], M0, .12, .06, .04, 0, 0, f * .88 + .14), fl, null);
  K.wing.put(xf(_M[2], M0, -.12, .06, .04, 0, 0, -(f * .88 + .14), -1, 1, 1), fl, null);
  const T1 = xf(_M[3], M0, 0, -.01, -.22, -.08 + Math.sin(e.ph - .8) * .16, Math.sin(e.ph * .5) * .22, 0);
  K.tail.put(T1, fl, null);
  K.tailTip.put(xf(_M[4], T1, 0, -.04, -.42, .05 + Math.sin(e.ph - 1.8) * .22, Math.sin(e.ph * .5 - 1.1) * .3, 0), fl, null);
  return M0;
}

const _SW_SC = [.96, .91, .84, .75, .64];
function rigSandwurm(e) {
  const K = KIT.sandwurm, s = e.scale || 1, fl = e.flash || 0, ph = e.ph, mv = e.mv, bur = !!e.burrowed;
  const amp = (.12 + .06 * mv) * (bur ? .75 : 1), spc = .255;
  const wx = i => Math.sin(ph * 1.1 - i * .88) * (amp + i * .014);
  const wy = i => bur ? (-.21 + Math.sin(ph * 1.3 - i * .95) * .035) : (Math.max(0, Math.sin(ph * 1.1 - i * .88 + 1.1)) * .032);
  let atkY = 0, atkZ = 0, atkRx = 0;
  if (!bur && e.atk >= 0) {
    const a = e.atk < .45 ? easeOut(e.atk / .45) : 1 - easeIn((e.atk - .45) / .55);
    atkY = .09 * a; atkZ = .14 * a; atkRx = -.32 * a;
  }
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const x0 = wx(0), x1 = wx(1), hYaw = Math.atan2(x0 - x1, spc);
  const MH = xf(_M[1], M0, x0, wy(0) + atkY, atkZ, (bur ? .3 : 0) + atkRx - (e.flinch || 0) * .25, hYaw, 0);
  K.head.put(MH, fl, null);
  for (let i = 1; i <= 5; i++) {
    const px = wx(i - 1), cx = wx(i), nx = wx(i + 1), ry = Math.atan2(px - nx, spc * 2), sc = _SW_SC[i - 1];
    const MS = xf(_M[2 + i], M0, cx, wy(i), -i * spc, 0, ry, 0, sc, sc, 1);
    K.seg.put(MS, fl, null);
  }
  const tx = wx(6), tYaw = Math.atan2(wx(5) - tx, spc);
  K.tail.put(xf(_M[8], M0, tx, wy(6), -6 * spc, 0, tYaw, 0, .6, .6, .95), fl, null);
  if (bur && !RIG_CAPTURE) {
    for (let k = 0; k < 3; k++) {
      const idx = .5 + k * 2.1, p = .82 + .24 * Math.sin(ph * 1.5 - k * 1.9);
      K.mound.put(xf(_M[10 + k], M0, wx(idx), -.02, -idx * spc, 0, ph * .2 + k * 2.1, 0, p, p, p), 0, null);
    }
  }
  return MH;
}
