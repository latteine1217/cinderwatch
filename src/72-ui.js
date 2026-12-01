
const SAVE = (() => {
  const key = 'cinderwatch.save.v1';
  const defaults = () => ({ v: 1, unlocked: Array(BIOMES.length).fill(0), cleared: Array(BIOMES.length).fill(false), stars: {}, opts: { ai: true, diff: 'normal', mode: 'campaign' } });
  return {
    data: defaults(),
    load() {
      this.data = defaults();
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch (e) {}
      if (saved?.v !== 1) return;
      const { unlocked, cleared, stars, opts } = this.data;
      for (let w = 0; w < BIOMES.length; w++) {
        const stage = Array.isArray(saved.unlocked) ? saved.unlocked[w] : undefined;
        if (Number.isInteger(stage) && stage >= 0 && stage <= 4) unlocked[w] = stage;
        if (Array.isArray(saved.cleared) && typeof saved.cleared[w] === 'boolean') cleared[w] = saved.cleared[w];
      }
      if (saved.stars && typeof saved.stars === 'object' && !Array.isArray(saved.stars)) {
        for (const [k, v] of Object.entries(saved.stars)) {
          if (/^[0-4]-[0-4]$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 3) stars[k] = v;
        }
      }
      if (typeof saved.opts?.ai === 'boolean') opts.ai = saved.opts.ai;
      if (['easy', 'normal', 'hard'].includes(saved.opts?.diff)) opts.diff = saved.opts.diff;
      if (['campaign', 'endless'].includes(saved.opts?.mode)) opts.mode = saved.opts.mode;
    },
    write() {
      try { localStorage.setItem(key, JSON.stringify(this.data)); } catch (e) {}
    },
    setOpt(key, value) {
      this.data.opts[key] = value;
      this.write();
    },
    startOpts() {
      const { opts: { mode, diff, ai }, unlocked, cleared } = this.data;
      if (mode === 'endless') return { mode, diff, ai };
      const pending = [];
      for (let w = 0; w < BIOMES.length; w++) if (!cleared[w]) pending.push(w);
      const world = pending.length ? pending[Math.floor(Math.random() * pending.length)] : Math.floor(Math.random() * BIOMES.length);
      return { mode, world, stage: cleared[world] ? 0 : unlocked[world], diff, ai, cleared: cleared.slice(), unlocked: unlocked.slice() };
    },
    stageOpts(world, stage) {
      const { opts: { diff, ai }, cleared, unlocked } = this.data;
      return { mode: 'campaign', world, stage, diff, ai, cleared: cleared.slice(), unlocked: unlocked.slice() };
    },
    stageUnlocked(w, st) { return this.data.cleared[w] || st <= this.data.unlocked[w]; },
    starsOf(w, st) { return this.data.stars[w + '-' + st] || 0; },
    onClear(e) {
      const { unlocked, stars } = this.data, k = e.world + '-' + e.stage, st = Number.isInteger(e.stars) ? clamp(e.stars, 0, 3) : 0;
      this.data.cleared = e.cleared.slice();
      unlocked[e.world] = Math.max(unlocked[e.world], Math.min(4, e.stage + 1));
      stars[k] = Math.max(stars[k] || 0, st);
      this.write();
    },
  };
})();

const UI = (() => {
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    get manual() { return G.manual; }, set manual(v) { setManual(v); },
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), sndArmed: false, vvT: 0, vvN: 0,
    tm: { page: 'main', focus: 0, sr: 0, sc: 0 }, tOut: -1, fromTitle: false, wantStages: false, battleMenu: null, defFocus: 0, spCd: {}, spFx: {}, spLift: {}, warn: null,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const ENV_HUD = { blizzard: COLR.cold, sand: '#f0c27a', vents: COLR.ember, rift: '#c4a6ff', wet: '#72d8b4' };
  const CARD = { volley: { art: 'cardVolley', bg: '#2a130b', bg2: '#4a1f0c', glow: '#ff8a3c', fl: '#ffe2a0' }, frost: { art: 'cardFrost', bg: '#0c1726', bg2: '#15304c', glow: '#8fc7ff', fl: '#e6f4ff' } };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.envWarn = (text, kind) => { U.warn = { text, kind, t: 0, dur: 2.6 }; };
  U.clearWarn = () => { U.warn = null; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.closeMenu = () => { U.menu = null; U.armed = null; };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: vrr(.55, .8), value, cx: p.x + vrr(-60, 60) * U.s, cy: p.y - vrr(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    if (o.hi) { c.fillStyle = o.hi; c.fillRect(x + 2 * s, y + s, w - 4 * s, s); }
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;

  function initUI() {
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      if (G.phase === 'title' && TITLE.t < TITLE.T) { titleSkip(); U.gest = null; U.press = null; e.preventDefault(); return; }
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!U.battleMenu || !!b || hudAt(x, y), btn: b }; U.press = b ? b.id : null; }
      else if (U.battleMenu) { U.gest = null; U.press = null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { e.preventDefault(); if (U.battleMenu) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); }, { passive: false });
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0]; U.gest = p ? { mode: 'tap', hud: !!U.battleMenu || !!btnAt(p.x, p.y) || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { if (localStorage.getItem('cinderwatch.muted') === '1') AU.muted = true; G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    SAVE.load();
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (G.phase === 'title' || U.tOut >= 0) { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) titleKey(e); return; }
      if (G.phase === 'gen') { if (!e.repeat && (e.key === 'm' || e.key === 'M')) setMute(!AU.muted); return; }
      if (U.battleMenu) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (e.repeat) return;
        audioGesture(); U.keepAwake(); U.touch = false; U.gp.active = false; U.moved = .2;
        const k = e.key;
        if (k === 'Escape') closeBattleMenu();
        else if (k === 'ArrowUp' || k === 'ArrowDown') battleMenuNav(k === 'ArrowUp' ? -1 : 1);
        else if (k === 'Enter') battleMenuNav(0);
        return;
      }
      if (G.mode === 'campaign' && G.phase === 'defeat' && G.manual) {
        if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          audioGesture(); U.keepAwake(); U.touch = false;
          const k = e.key, K = k.length === 1 ? k.toUpperCase() : k;
          if (K === 'R') { doRetry(); e.preventDefault(); }
          else if (K === 'ArrowLeft' || K === 'ArrowRight' || K === 'A' || K === 'D') { U.defFocus = (U.defFocus + 1) % 2; sfx('uiHover', CAM.x, CAM.z, .6); e.preventDefault(); }
          else if (K === 'Enter' || K === ' ') { if (U.defFocus === 0) doRetry(); else doReturnStages(); e.preventDefault(); }
          else if (K === 'M') { setMute(!AU.muted); e.preventDefault(); }
        }
        return;
      }
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key, ks = availTowers();
      if (k >= '1' && k <= '9' && +k <= ks.length) { pickKind(ks[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { if (U.menu || U.armed) U.closeMenu(); else openBattleMenu(); e.preventDefault(); }
      else if (SPELL_KINDS.some(q => SPELLS[q].key === k.toUpperCase())) { doSpell(SPELL_KINDS.find(q => SPELLS[q].key === k.toUpperCase())); }
      else if (k === 'u' || k === 'U') { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if (k === 'Tab') { cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F' || k === 'Home') { camReset(); }
    });
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function togglePause() { G.paused = !G.paused; sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() { if (AU.ready && U.sndArmed) setMute(!AU.muted); }
  U.sawMonster = (type, m) => { const ex = m && m.ex && m.ex.tip, k = ex ? type + ':ex' : type; if (G.seen[k]) return; G.seen[k] = 1; const tip = ex || MON[type].tip; if (tip && U.tips.length < 4) U.tips.push({ type, tip, ex: !!ex }); };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function fullscreenOK() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !(window.navigator.standalone); }
  function isFull() { const d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) { const m = U.touch ? 44 : 0; for (const b of U.btns) if (inRect(b, x, y, m)) return b; for (const b of U.hud) if (inRect(b, x, y, m)) return b; return null; }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0); }
  function callWave() { touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5); }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function doUpgrade(t) { if (upgradeTower(t, true)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doSpell(k) { touchInput(); if (castSpell(k, true)) { buzz(14); return true; } deny(); return false; }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function pickKind(kind) {
    if (!towerAvailable(kind)) return;
    touchInput();
    if (U.menu && U.menu.pad && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower) { doBuild(U.hover.pad, kind); return; }
    if (U.gp.active && U.gp.sel >= 0 && G.B && G.B.pads[U.gp.sel] && !G.B.pads[U.gp.sel].tower) { doBuild(G.B.pads[U.gp.sel], kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.pads) {
      const top = pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function onTap(x, y, held) {
    const now = performance.now();
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (U.battleMenu || G.phase === 'title') return;
    if (inRect(U.menuRect, x, y, 0)) return;
    const h = pickPad(x, y);
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    const defP = G.mode === 'campaign' && G.phase === 'defeat' && G.manual;
    if (!gp || !G.B) return;
    const st = U.gp, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    if (G.phase !== 'play' && G.phase !== 'title' && !defP) { for (let i = 0; i < 16; i++) st.prev[i] = b(i); return; }
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if (G.phase === 'title') {
      let any = false; for (let i = 0; i < 16; i++) { if (hit(i)) any = true; st.prev[i] = b(i); }
      if (any || ax || ay) { audioGesture(); U.touch = false; }
      if (TITLE.t < TITLE.T) { if (any) titleSkip(); return; }
      if ((ax || ay) && st.t <= 0) { st.t = .22; st.active = true; titleNav(ay, ay ? 0 : ax); }
      if (!ax && !ay) st.t = 0;
      if (any && gp.buttons[0] && gp.buttons[0].pressed) titleNav(0, 0, true);
      else if (any && gp.buttons[1] && gp.buttons[1].pressed) titleNav(0, 0, false, true);
      return;
    }
    if (defP) {
      const h0 = hit(0), h1 = hit(1);
      for (let i = 0; i < 16; i++) st.prev[i] = b(i);
      if (h0 || h1 || ax || ay) { audioGesture(); U.touch = false; }
      if ((ax || ay) && st.t <= 0) { st.t = .22; st.active = true; U.defFocus = (U.defFocus + 1) % 2; sfx('uiHover', CAM.x, CAM.z, .6); }
      if (!ax && !ay) st.t = 0;
      if (h0) { if (U.defFocus === 0) doRetry(); else doReturnStages(); }
      else if (h1) doReturnStages();
      return;
    }
    if (U.battleMenu || hit(9)) {
      const start = hit(9), ok = hit(0), back = hit(1);
      for (let i = 0; i < 16; i++) st.prev[i] = b(i);
      if (start || ok || back || ay) { audioGesture(); U.touch = false; st.active = true; }
      if (!U.battleMenu) openBattleMenu();
      else if (start || back) closeBattleMenu();
      else if (ok) battleMenuNav(0);
      else if (ay && st.t <= 0) { st.t = .22; battleMenuNav(Math.sign(ay)); }
      if (!ay) st.t = 0;
      return;
    }
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1, cw = U.menu.cols, f = U.menu.focus, nr = cw ? Math.floor(f / cw) + ay : 0; U.menu.focus = cw && ay && !ax ? (nr >= 0 && nr * cw < n ? Math.min(n - 1, f + ay * cw) : f) : ((f + (ax || ay)) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = G.B.pads; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) { touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0; if (U.menu) { const bt = U.btns[U.menu.focus]; if (bt) bt.fn(); } else { const pad = G.B.pads[st.sel]; U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); } }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2)) { const pad = st.sel >= 0 ? G.B.pads[st.sel] : null; if (pad && pad.tower) { touchInput(); doUpgrade(pad.tower); } }
    if (hit(3)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  const cyc = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length], cap = w => w[0].toUpperCase() + w.slice(1);
  function openBattleMenu() {
    if (G.phase !== 'play' || U.battleMenu) return;
    U.battleMenu = { paused: G.paused, focus: 0 }; G.paused = true;
    U.closeMenu(); U.dropTouches(); U.keys.clear(); U.btns.length = U.hud.length = 0; U.menuRect = null;
    sfx('uiClick', CAM.x, CAM.z, .7);
  }
  function closeBattleMenu() {
    G.paused = U.battleMenu.paused; U.battleMenu = null;
    U.dropTouches(); U.btns.length = U.hud.length = 0; U.menuRect = null;
    sfx('uiClick', CAM.x, CAM.z, .7);
  }
  function battleMenuItems() {
    const items = [{ id: 'menuResume', label: 'Resume', fn: closeBattleMenu }];
    if (G.mode === 'campaign') items.push(
      { id: 'menuRestart', label: 'Restart stage', fn: () => { closeBattleMenu(); G.paused = false; retryStage(true); } },
      { id: 'menuStages', label: 'Stages', fn: () => { closeBattleMenu(); returnTitle(true); } },
    );
    items.push(
      { id: 'menuTitle', label: 'Title', fn: () => { closeBattleMenu(); returnTitle(false); } },
      { id: 'menuSound', label: AU.muted ? 'Sound off' : 'Sound on', fn: () => setMute(!AU.muted) },
    );
    return items;
  }
  function battleMenuNav(d) {
    const items = battleMenuItems(), m = U.battleMenu;
    if (d) { m.focus = (m.focus + d + items.length) % items.length; sfx('uiHover', CAM.x, CAM.z, .6); }
    else items[m.focus].fn();
  }
  function doRetry() { if (retryStage()) { U.defFocus = 0; sfx('uiClick', CAM.x, CAM.z, .9); buzz(14); } }
  function doReturnStages() {
    if (G.mode !== 'campaign' || G.phase !== 'defeat') return;
    returnTitle(true);
  }
  function returnTitle(stages) {
    U.wantStages = stages; U.defFocus = 0; sfx('uiClick', CAM.x, CAM.z, .9); buzz(14);
    startGame({ mode: 'title' });
  }
  function stageFocus() {
    const { cleared, unlocked } = SAVE.data;
    for (let w = 0; w < BIOMES.length; w++) if (!cleared[w]) return [w, unlocked[w]];
    return [0, 0];
  }
  U.onReturnTitle = () => {
    U.msg = null; U.warn = null; U.tip = null; U.tips.length = 0; U.menu = null; U.armed = null; U.tOut = -1; U.fromTitle = false;
    if (U.wantStages) { U.wantStages = false; U.tm.page = 'stages'; [U.tm.sr, U.tm.sc] = stageFocus(); }
    else { U.tm.page = 'main'; U.tm.focus = 0; }
  };
  function titleItems() {
    const o = SAVE.data.opts;
    if (U.tm.page === 'main') return [
      { id: 'tStart', label: 'Start', fn: () => SAVE.data.opts.mode === 'campaign' ? titlePage('stages', 0) : titleStart() },
      { id: 'tOptions', label: 'Options', fn: () => titlePage('options', 0) },
    ];
    return [
      { id: 'tSound', label: 'Sound', val: AU.muted ? 'Off' : 'On', fn: () => setMute(!AU.muted) },
      { id: 'tAi', label: 'AI assist', val: o.ai ? 'On' : 'Off', fn: () => SAVE.setOpt('ai', !o.ai) },
      { id: 'tDiff', label: 'Difficulty', val: cap(o.diff), fn: d => SAVE.setOpt('diff', cyc(['easy', 'normal', 'hard'], o.diff, d || 1)) },
      { id: 'tMode', label: 'Mode', val: cap(o.mode), fn: d => SAVE.setOpt('mode', cyc(['campaign', 'endless'], o.mode, d || 1)) },
      { id: 'tBack', label: 'Back', fn: () => titlePage('main', 1) },
    ];
  }
  function titlePage(p, f) { U.tm.page = p; U.tm.focus = f; if (p === 'stages') [U.tm.sr, U.tm.sc] = stageFocus(); sfx('uiClick', CAM.x, CAM.z, .7); }
  function titleStart(opts) {
    if (G.phase !== 'title') return;
    U.tOut = 0; U.fromTitle = true; sfx('uiClick', CAM.x, CAM.z, .9); buzz(14);
    startGame(opts || SAVE.startOpts());
  }
  function titleNav(dy, dx, ok, back) {
    if (G.phase !== 'title') return;
    if (U.tm.page === 'stages') {
      const nw = BIOMES.length, maxSt = w => SAVE.data.cleared[w] ? 4 : SAVE.data.unlocked[w];
      if (back) { titlePage('main', 0); return; }
      if (dy) {
        const nr = (U.tm.sr + dy + nw + 1) % (nw + 1);
        U.tm.sr = nr;
        U.tm.sc = nr === nw ? (U.tm.sc >= 3 ? 1 : 0) : clamp(U.tm.sc, 0, maxSt(nr));
        sfx('uiHover', CAM.x, CAM.z, .6);
      } else if (dx) {
        const lim = U.tm.sr === nw ? 2 : maxSt(U.tm.sr) + 1;
        U.tm.sc = (U.tm.sc + dx + lim) % lim;
        sfx('uiHover', CAM.x, CAM.z, .6);
      } else if (ok) {
        if (U.tm.sr === nw) { if (U.tm.sc === 0) titleStart(); else titlePage('main', 0); }
        else if (SAVE.stageUnlocked(U.tm.sr, U.tm.sc)) titleStart(SAVE.stageOpts(U.tm.sr, U.tm.sc));
      }
      return;
    }
    const its = titleItems(), n = its.length, it = its[U.tm.focus = clamp(U.tm.focus, 0, n - 1)];
    if (dy) { U.tm.focus = (U.tm.focus + dy + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
    else if (dx && it.val) { it.fn(dx); sfx('uiClick', CAM.x, CAM.z, .7); }
    else if (ok) { it.fn(1); if (it.val) sfx('uiClick', CAM.x, CAM.z, .7); }
    else if (back && U.tm.page === 'options') titlePage('main', 1);
  }
  function titleKey(e) {
    audioGesture(); U.keepAwake(); U.touch = false;
    if (G.phase !== 'title') return;
    if (TITLE.t < TITLE.T) { titleSkip(); e.preventDefault(); return; }
    const k = e.key, K = k.length === 1 ? k.toUpperCase() : k;
    if (K === 'ArrowUp' || K === 'W') titleNav(-1, 0);
    else if (K === 'ArrowDown' || K === 'S') titleNav(1, 0);
    else if (K === 'ArrowLeft' || K === 'A') titleNav(0, -1);
    else if (K === 'ArrowRight' || K === 'D') titleNav(0, 1);
    else if (K === 'Enter' || K === ' ') titleNav(0, 0, true);
    else if (K === 'Escape' || K === 'Backspace') titleNav(0, 0, false, true);
    else if (K === 'M') setMute(!AU.muted);
    else return;
    e.preventDefault();
  }
  function drawTitle() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, LH = PX.LINE * s, pad = 5 * s, mp = 6 * s, g3 = 3 * s, dpr = R.dpr || 1, T = TITLE;
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning, live = G.phase === 'title';
    R.hudTop = 0; U.hud.length = 0; U.menuRect = U.waveRect = U.cmdRect = U.followRect = U.soundRect = null; U.hudHot = false; let hot = null;
    const out = U.tOut >= 0 ? 1 - sat(U.tOut / .6) : 1, aT = sat((T.t - T.T + 1.3) / .8) * out, aB = sat((T.t - T.T + .8) / .8) * out;
    if (live && T.t > .9 && T.t < T.T - 1.3) text(tch ? 'Tap to skip' : 'Click or press any key to skip', W / 2, Hb - 8 * s - LH, COLR.dim, { align: 'c', alpha: sat(Math.min(T.t - .9, T.T - 1.3 - T.t) * 2) * .8, outline: COLR.dark });
    const stg = U.tm.page === 'stages', opt = U.tm.page === 'options';
    const t1 = 'Cinderwatch', sub = G.best > 5 ? 'Best run: wave ' + G.best : '', gp = 6 * s, maxW = Wr - iL - 8 * s;
    let m = clamp(Math.round(H * .07), 4 * s, 16 * s);
    let pw, ph, S = null;
    if (stg) {
      const nw = BIOMES.length; let nameW = 0; for (const b of BIOMES) nameW = Math.max(nameW, tw(b.name)); nameW += 5 * s;
      const minCW = tch ? Math.max(28 * s, Math.round(44 * dpr)) : 32 * s;
      const stack = H > W * 1.1 || nameW + 5 * minCW + 4 * g3 + mp * 2 > maxW;
      const smp = stack ? 5 * s : 4 * s, cg = stack ? g3 : 2 * s, rg = stack ? 4 * s : 2 * s, head = LH + 2 * s;
      let cw, ch = tch ? Math.max(20 * s, Math.round(44 * dpr)) : 20 * s, bh = tch ? Math.max(22 * s, Math.round(44 * dpr)) : 15 * s;
      if (stack) {
        pw = Math.min(maxW, Math.round(370 * dpr)); cw = Math.floor((pw - smp * 2 - 4 * cg) / 5);
        pw = smp * 2 + 5 * cw + 4 * cg;
      } else {
        cw = tch ? Math.max(34 * s, Math.round(54 * dpr)) : 36 * s;
        const maxCW = Math.floor((maxW - smp * 2 - nameW - 4 * cg) / 5);
        cw = Math.min(cw, maxCW);
        pw = smp * 2 + nameW + 5 * cw + 4 * cg;
      }
      const lblH = stack ? LH + s : 0;
      const calcH = (c2, b2) => smp * 2 + head + nw * (lblH + c2) + (nw - 1) * rg + g3 + b2;
      ph = calcH(ch, bh);
      if (ph > Hb - iT - 2 * m) m = 4 * s;
      const availS = Hb - iT - 2 * m;
      if (ph > availS) {
        const fixed = smp * 2 + head + nw * lblH + (nw - 1) * rg + g3, sc2 = Math.max(.5, (availS - fixed) / (nw * ch + bh));
        ch = Math.max(15 * s, Math.floor(ch * sc2)); bh = Math.max(LH + 4 * s, Math.floor(bh * sc2));
        ph = calcH(ch, bh);
      }
      S = { nw, nameW, stack, smp, cg, rg, head, cw, ch, bh, lblH };
    } else {
      const its = titleItems(), bh = tch ? Math.max(24 * s, Math.round(44 * dpr)) : 16 * s;
      let vw = 0; for (const v of ['Campaign', 'Endless', 'Normal', 'Easy', 'Hard', 'On', 'Off']) vw = Math.max(vw, tw('< ' + v + ' >'));
      const bw = opt ? Math.max(tw('Difficulty') + 10 * s + vw + pad * 2, tw('Options') + mp * 2) : Math.max(84 * s, tw('Options') + pad * 4);
      const head = opt ? LH + g3 : 0;
      pw = Math.min(bw + mp * 2, maxW); ph = mp * 2 + head + its.length * bh + (its.length - 1) * g3;
      S = { its, bh, head };
    }
    const avail = Hb - iT - 2 * m;
    let k = s * 4; const thOf = k2 => PX.LINE * k2 + pad * 2 + (sub ? LH + s : 0);
    while (k > s * 2 && (PX.measure(t1) * k + pad * 4 > maxW || thOf(k) + gp + ph > avail)) k--;
    const th = thOf(k), tW = Math.max(PX.measure(t1) * k, sub ? tw(sub) : 0) + pad * 4, showT = th + gp + ph <= avail;
    const yT = iT + m;
    const yP = stg
      ? (showT ? Math.round((yT + th + gp + Hb - m - ph) / 2) : Math.round((iT + Hb - ph) / 2))
      : Math.max(showT ? yT + th + gp : iT + m, Math.min(Hb - ph - m, Math.round(H * .62)));
    if (showT && aT > 0) {
      const x = Math.round(W / 2 - tW / 2); c.globalAlpha = aT; plate(x, yT, tW, th);
      PX.text(c, t1, W / 2, yT + pad, k, '#ffd9a8', { align: 'c', shadow: '#5a2a10' }); if (sub) text(sub, W / 2, yT + pad + PX.LINE * k + s, COLR.dim, { align: 'c' }); c.globalAlpha = 1;
    }
    if (aB > 0) {
      const px = Math.round(W / 2 - pw / 2); c.globalAlpha = aB; plate(px, yP, pw, ph);
      if (stg) {
        const { nw, nameW, stack, smp, cg, rg, head, cw, ch, bh, lblH } = S, iw = pw - smp * 2;
        text('Choose a stage', px + smp, yP + smp - s, COLR.amber);
        let totS = 0; for (let w = 0; w < nw; w++) for (let j = 0; j < 5; j++) totS += SAVE.starsOf(w, j);
        const ts = totS + '/' + (nw * 15), tsw = tw(ts);
        PX.icon(c, 'star', px + pw - smp - tsw - 7 * s, yP + smp + s, s); text(ts, px + pw - smp, yP + smp - s, COLR.dim, { align: 'r' });
        let y = yP + smp + head;
        for (let w = 0; w < nw; w++) {
          const clearedW = SAVE.data.cleared[w], xCells = px + smp + (stack ? 0 : nameW);
          if (stack) { text(BIOMES[w].name, px + smp, y - s, clearedW ? COLR.amber : COLR.tx); y += lblH; }
          else text(BIOMES[w].name, px + smp, y + Math.round((ch - LH) / 2) + s, clearedW ? COLR.amber : COLR.tx);
          for (let st = 0; st < 5; st++) {
            const bx = xCells + st * (cw + cg), open = SAVE.stageUnlocked(w, st), stars = SAVE.starsOf(w, st), id = 'st_' + w + '_' + st;
            const ov = open && mouse && U.mx >= bx && U.mx <= bx + cw && U.my >= y && U.my <= y + ch, down = open && U.press === id;
            if (ov && U.moved < .2) { U.tm.sr = w; U.tm.sc = st; }
            const lit = open && (down || (!tch && U.tm.sr === w && U.tm.sc === st)), dy = down ? s : 0;
            if (open && live && aB > .5) { const r = { id, x: bx, y, w: cw, h: ch, fn: () => titleStart(SAVE.stageOpts(w, st)), hud: true }; U.btns.push(r); if (ov) hot = r; }
            plate(bx, y + dy, cw, ch, open
              ? { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (stars > 0 ? '#8a6a3a' : COLR.bd), hi: lit ? 'rgba(232,176,74,0.18)' : null }
              : { bg: 'rgba(10,12,18,0.72)', bd: '#2c2822' });
            const topOff = Math.round((ch - (LH + 6 * s)) / 2), sy = y + dy + topOff;
            text(`W${w + 1}-${st + 1}`, bx + cw / 2, sy, open ? (lit ? '#ffd9a8' : COLR.tx) : '#5a5448', { align: 'c' });
            const sx0 = bx + Math.round((cw - 17 * s) / 2);
            for (let i = 0; i < 3; i++) PX.icon(c, open && i < stars ? 'star' : 'starEmpty', sx0 + i * 6 * s, sy + LH + s, s, open ? (i < stars ? 1 : .65) : .22);
          }
          y += ch + rg;
        }
        y += g3 - rg;
        const bwf = Math.floor((iw - g3) / 2);
        const foot = [{ id: 'tRand', label: 'Random', fn: () => titleStart() }, { id: 'tBack', label: 'Back', fn: () => titlePage('main', 0) }];
        foot.forEach((ft, i) => {
          const bx = px + smp + i * (bwf + g3), bw2 = i === 1 ? iw - bwf - g3 : bwf;
          const ov = mouse && U.mx >= bx && U.mx <= bx + bw2 && U.my >= y && U.my <= y + bh, down = U.press === ft.id;
          if (ov && U.moved < .2) { U.tm.sr = nw; U.tm.sc = i; }
          const lit = down || (!tch && U.tm.sr === nw && U.tm.sc === i), dy = down ? s : 0, ty = y + Math.round((bh - LH) / 2) + s + dy;
          if (live && aB > .5) { const r = { id: ft.id, x: bx, y, w: bw2, h: bh, fn: ft.fn, hud: true }; U.btns.push(r); if (ov) hot = r; }
          plate(bx, y + dy, bw2, bh, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : COLR.bd, hi: lit ? 'rgba(232,176,74,0.18)' : null });
          text(ft.label, bx + bw2 / 2, ty, i === 0 ? '#ffd9a8' : COLR.tx, { align: 'c' });
        });
      } else {
        const { its, bh, head } = S, iw = pw - mp * 2;
        if (opt) text('Options', px + mp, yP + mp - s, COLR.amber);
        let y = yP + mp + head;
        its.forEach((it, i) => {
          const x = px + mp, ov = mouse && U.mx >= x && U.mx <= x + iw && U.my >= y && U.my <= y + bh, down = U.press === it.id;
          if (ov && U.moved < .2) U.tm.focus = i;
          const lit = down || (!tch && U.tm.focus === i), dy = down ? s : 0, ty = y + Math.round((bh - LH) / 2) + s + dy;
          if (live && aB > .5) { const r = { id: it.id, x, y, w: iw, h: bh, fn: () => { if (it.val) sfx('uiClick', CAM.x, CAM.z, .7); it.fn(1); }, hud: true }; U.btns.push(r); if (ov) hot = r; }
          plate(x, y + dy, iw, bh, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : COLR.bd, hi: lit ? 'rgba(232,176,74,0.18)' : null });
          if (it.val === undefined) text(it.label, x + iw / 2, ty, it.id === 'tStart' ? '#ffd9a8' : COLR.tx, { align: 'c' });
          else { text(it.label, x + pad, ty, COLR.tx); text(lit ? '< ' + it.val + ' >' : it.val, x + iw - pad - (lit ? 0 : tw('> ')), ty, COLR.amber, { align: 'r' }); }
          y += bh + g3;
        });
      }
      c.globalAlpha = 1;
      if (!tch && live && aB > .5) text(stg ? 'Arrows move · Enter selects · Esc goes back' : opt ? 'Arrows change · Enter selects · Esc goes back' : 'Arrows choose · Enter selects', W / 2, Math.min(Hb - LH - 4 * s, yP + ph + 4 * s), COLR.dim, { align: 'c', alpha: aB * .8, outline: COLR.dark });
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (HASH.fps) text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark });
  }

  function update(dt) {
    if (U.tOut >= 0 && (U.tOut += dt) > .6) { U.tOut = -1; U.tm.page = 'main'; }
    if (U.fromTitle) { U.titleT = 0; if (G.phase === 'play') U.fromTitle = false; }
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', G.lives], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure('AI commander'), PX.measure(U.touch ? 'Tap a pad to play' : 'Click a pad to take over')) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    if (G.phase === 'gen') { U.padMesh.visible = false; U.rangeMesh.visible = false; R.canvas.style.cursor = 'default'; return; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (AU.ready && !U.ptrs.size) U.sndArmed = true;
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) { const q = U.tips.shift(); U.tip = typeof q === 'string' ? { type: q, tip: MON[q].tip, ex: false, t: 0 } : { type: q.type, tip: q.tip, ex: q.ex, t: 0 }; }
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    if (G.B && U.gp.sel >= G.B.pads.length) U.gp.sel = G.B.pads.length - 1;
    pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play') U.menu = null; else if (U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play' || U.battleMenu) { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const tgt = U.battleMenu ? null : U.menu || (U.gp.active && U.gp.sel >= 0 && G.phase === 'play' ? { pad: G.B.pads[U.gp.sel], tower: G.B.pads[U.gp.sel].tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0; if (tgt.tower) range = tgt.tower.range * (tgt.tower.def.ai.blocker || tgt.tower.def.haste ? 1 : envRange(pad)); else { const ks = availTowers(), kind = (U.menu && (U.menu.sel || (U.hotBtn && U.hotBtn.kind))) || U.armed || (U.menu && U.btns[U.menu.focus] && U.gp.active && U.btns[U.menu.focus].kind) || ks[0]; range = TOWER[kind].range[0] * (TOWER[kind].ai.blocker || TOWER[kind].haste ? 1 : envRange(pad)); }
      setRing(U.rangeMesh, pad.x, pad.z, range, .07); U.rangeMesh.material.opacity = .34;
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    R.canvas.style.cursor = U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot) ? 'pointer' : 'default';
  }

  function drawBattleMenu() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, m = U.battleMenu, items = battleMenuItems();
    const [iL, iT, iR, iB] = R.safe, mp = 6 * s, gap = 3 * s, lh = PX.LINE * s, head = lh + 4 * s;
    const w = Math.min(W - iL - iR - 8 * s, 108 * s), avail = H - iT - iB - 8 * s;
    const bh = Math.min(U.touch ? Math.max(24 * s, Math.round(44 * R.dpr)) : 18 * s, Math.floor((avail - 2 * mp - head - gap * (items.length - 1)) / items.length));
    const h = mp * 2 + head + items.length * bh + (items.length - 1) * gap, x = Math.round((W + iL - iR - w) / 2), y = Math.round((H + iT - iB - h) / 2);
    U.hud.length = 0; U.hudHot = false;
    c.fillStyle = 'rgba(5,6,10,0.58)'; c.fillRect(0, 0, W, H);
    plate(x, y, w, h, { bd: COLR.ember });
    text('Paused', x + w / 2, y + mp, COLR.amber, { align: 'c' });
    let hot = null;
    items.forEach((it, i) => {
      const bx = x + mp, by = y + mp + head + i * (bh + gap), bw = w - 2 * mp;
      const r = { id: it.id, x: bx, y: by, w: bw, h: bh, fn: it.fn, hud: true };
      const ov = U.inside && !U.touch && !U.gp.active && inRect(r, U.mx, U.my), down = U.press === it.id;
      if (ov) { hot = r; if (U.moved < .2) m.focus = i; }
      const lit = down || ov || (!U.touch && m.focus === i);
      plate(bx, by, bw, bh, { bd: lit ? COLR.bdHi : COLR.bd, bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)' });
      text(it.label, bx + bw / 2, by + Math.round((bh - lh) / 2) + s, COLR.tx, { align: 'c' });
      U.btns.push(r);
    });
    if (hot && hot.id !== U.hotBtn?.id) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
  }
  function drawGenOverlay() {
    const a = GEN_VIS.fade; if (a <= .005) return;
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, LH = PX.LINE * s, pad = 6 * s;
    const [iL, iT, iR, iB] = R.safe, cx = Math.round((iL + W - iR) / 2), cy = Math.round((iT + H - iB) / 2);
    const maxW = W - iL - iR - 10 * s, title = 'Generating terrain';
    const barW = Math.min(maxW - pad * 2, Math.max(tw(title) + 8 * s, 96 * s)), barH = 5 * s;
    const w = Math.min(maxW, Math.max(tw(title), barW) + pad * 2), h = pad * 2 + LH + 4 * s + barH;
    const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2), bx = Math.round(cx - barW / 2), by = y + pad + LH + 4 * s;
    const fw = Math.round((barW - 2 * s) * sat(GEN_VIS.p));
    c.save();
    c.fillStyle = `rgba(6,8,14,${(.46 * a).toFixed(3)})`; c.fillRect(0, 0, W, H);
    c.globalAlpha = a;
    plate(x, y, w, h, { bd: COLR.bdHi, bg: 'rgba(11,13,20,0.95)', hi: 'rgba(232,176,74,0.16)' });
    text(title, cx, y + pad, '#ffd9a8', { align: 'c' });
    c.fillStyle = COLR.bd; c.fillRect(bx, by, barW, barH);
    c.fillStyle = '#1b1815'; c.fillRect(bx + s, by + s, barW - 2 * s, barH - 2 * s);
    if (fw > 0) {
      c.fillStyle = COLR.amber; c.fillRect(bx + s, by + s, fw, barH - 2 * s);
      c.fillStyle = '#ffd9a8'; c.fillRect(bx + s, by + s, fw, s);
    }
    c.restore();
  }
  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    if (G.phase === 'title' || U.tOut >= 0) { drawTitle(); return; }
    if (U.battleMenu) { drawBattleMenu(); return; }
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
      c.globalAlpha = 1;
      if (b.boss) text(b.name, p.x, y - LH - 2 * pix, COLR.tx, { align: 'c', outline: COLR.dark });
    }
    if (G.phase === 'play' && G.env && G.env.on) {
      const E = G.env, ek = Math.max(2, Math.round(pix * 1.15));
      for (const t of G.towers) {
        if (!t.alive || t.state !== 'active' || t.def.ai.blocker || t.def.haste) continue;
        let ic = null;
        if (E.kind === 'blizzard' && !t.def.fire) ic = envWarm(t) ? 'envWarm' : 'envSnow';
        else if (E.kind === 'vents' && t.pad.hot) ic = 'envHot';
        else if (E.kind === 'sand' && !t.pad.oasis) ic = 'envSand';
        if (!ic) continue;
        const p = proj(t.x, t.y + (t.mounts ? t.mounts.top : 2.5) + .55, t.z), [iw, ih] = PX.iconSize(ic), bob = Math.round(Math.sin(G.t * 4.5 + t.idx) * pix);
        if (p.x > -24 && p.x < W + 24 && p.y > 0 && p.y < H) PX.icon(c, ic, Math.round(p.x - iw * ek / 2), Math.round(p.y - ih * ek + bob), ek, .96);
      }
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const stats = [['flame', '' + G.lives, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + Math.max(tw(st[1]), tw('000')) + 6 * s; wS += pad - 6 * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += Math.max(tw(st[1]), tw('000')) + 6 * s;
    }
    const campaign = G.mode === 'campaign', stageLabel = campaign ? `W${G.world + 1}-${G.stage + 1}` : '';
    const wn = campaign ? `${stageLabel} · Wave ${Math.max(1, G.k)}/${G.maxK}` : 'Wave ' + Math.max(1, waveNumber());
    const callable = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4;
    let sub, frac = -1;
    if (G.phase === 'play') { if (!G.spawning && !G.bossWave && G.nextIn > 0) { sub = callable && (tch || over(U.waveRect ? U.waveRect.x : -1, U.waveRect ? U.waveRect.y : -1, U.waveRect ? U.waveRect.w : 0, U.waveRect ? U.waveRect.h : 0)) ? (tch ? 'Tap to call · +' : 'Call now · +') + Math.round(G.nextIn * 3) : 'Next wave in ' + Math.ceil(G.nextIn); frac = 1 - G.nextIn / 6.5; } else { const n = G.mons.length + G.queue.length; sub = n + ' on the road'; } }
    else if (G.phase === 'defeat') sub = campaign ? (G.manual ? 'The fire has died' : 'The fire has died · retrying') : 'The fire has died';
    else if (G.phase === 'clear') sub = campaign ? (G.stage === 4 ? 'World cleared' : 'Stage cleared') : 'Boss defeated';
    else sub = 'A new pass awaits';
    const clrStars = campaign && G.phase === 'clear', clrTag = clrStars && G.clearAssisted ? '· AI -1' : '', aiBadge = campaign && G.aiAssisted && (G.phase === 'play' || G.phase === 'defeat');
    const unlockTag = clrStars && G.clearUnlock && G.clearUnlock.length ? 'New tower: ' + G.clearUnlock.map(k => TOWER[k].short).join(', ') : '';
    const defeatPanel = campaign && G.phase === 'defeat' && G.manual, envSt = G.phase === 'play' && envStatus(), envY = aiBadge ? LH + 2 * s : 0;
    const multiRoad = G.phase === 'play' && G.B && G.B.paths.length > 1, dualCave = multiRoad && G.B.caves.length > 1;
    const nextPi = multiRoad ? (G.queue.length ? (G.queue[0].pi || 0) : 0) : -1;
    const roadTag = nextPi >= 0 ? (dualCave ? (nextPi === 1 ? 'Next: side cave' : 'Next: main cave') : (nextPi === 1 ? 'Next: short road' : 'Next: long road')) : '';
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub) + (clrStars ? 26 * s + (clrTag ? 7 * s + tw(clrTag) : 0) : 0), tw('Next wave in 0'), tw('Tap to call · +00'), roadTag ? tw('Next: short road') : 0, unlockTag ? tw(unlockTag) : 0) + pad * 2 + 4 * s, hC = LH * 2 + pad * 2 + s, hW = hC + (roadTag ? LH + s : 0) + (unlockTag ? LH + s : 0);
    const you = U.playerActive(), ct = you ? 'You command' : 'AI commander', cs = tch ? (you ? 'Tap for the AI' : 'Tap a pad to play') : (you ? 'Click here for the AI' : 'Click a pad to take over');
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s, xc = Wr - cW - 5 * s, g3 = 3 * s;
    const xw = Math.round(W / 2 - wW / 2);
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? hC : 0)) + g3;
    const topH = Math.max(y0 + hS, yc + hC, yw + hW + envY + (envSt ? LH + 2 * s : 0)) - y0; R.hudTop = y0 + topH;
    U.hud.length = 0; U.hudHot = false;
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, hot: hotW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(W / 2 - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    if (clrStars) {
      const sw = 19 * s, totW = tw(sub) + 7 * s + sw + (clrTag ? 7 * s + tw(clrTag) : 0), sx0 = Math.round(W / 2 - totW / 2), sy = yw + pad + LH + s, ix0 = sx0 + tw(sub) + 7 * s;
      text(sub, sx0, sy, COLR.amber);
      for (let i = 0; i < 3; i++) PX.icon(c, i < G.clearStars ? 'star' : 'starEmpty', ix0 + i * 7 * s, sy + s, s, G.clearAssisted && i === 2 ? .4 : 1);
      if (clrTag) text(clrTag, ix0 + sw + 7 * s, sy, COLR.dim);
    } else text(sub, W / 2, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (roadTag) text(roadTag, W / 2, yw + pad + LH * 2 + 2 * s, nextPi === 1 ? '#7cd8f0' : COLR.amber, { align: 'c' });
    if (unlockTag) text(unlockTag, W / 2, yw + pad + LH * 2 + 2 * s + (roadTag ? LH + s : 0), '#ffe2a0', { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    if (aiBadge) text('AI assisted · max 2 stars', W / 2, yw + hW + 2 * s, COLR.dim, { align: 'c', outline: COLR.dark });
    if (envSt) {
      const ec = ENV_HUD[G.env.kind], warn = envSt[2], fl = warn && Math.sin(G.t * 14) > 0, ey = yw + hW + 2 * s + envY;
      if (warn) { const ew = tw(envSt[0]) + 6 * s; c.fillStyle = fl ? 'rgba(40,22,12,0.82)' : 'rgba(9,11,17,0.72)'; c.fillRect(Math.round(W / 2 - ew / 2), ey - s, ew, LH + s); }
      text(envSt[0], W / 2, ey, envSt[1] ? ec : warn ? (fl ? '#fff4d2' : ec) : COLR.dim, { align: 'c', outline: COLR.dark });
    }
    const hotC = over(xc, yc, cW, hC); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: hC, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, hC, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx); text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    const dpr = R.dpr || 1, hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB, yB = Hb - zb - 5 * s; let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on) => {
      const r = { id, x, y: yB, w, h: zb, fn, hud: true }, hot = over(x, yB, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; tipB = { x: x + w / 2, y: yB, tip }; }
      plate(x, yB + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, yB + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const corners = (x, y) => { const u = Math.round(zb / 9), q = Math.round(zb / 5), f = isFull(); c.fillStyle = COLR.tx; for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (ax ? zb - q - u : q), cy = y + (ay ? zb - q - u : q), ix = f ? (ax ? -1 : 1) : (ax ? 1 : -1), iy = f ? (ay ? -1 : 1) : (ay ? 1 : -1); c.fillRect(cx, cy, u, u); c.fillRect(cx - ix * u, cy, u, u); c.fillRect(cx, cy - iy * u, u, u); } };
    const play = G.phase === 'play' || G.phase === 'defeat', nR = (fullscreenOK() && tch ? 3 : 2), rightW = nR * zb + (nR - 1) * g3;
    let xl = 5 * s + iL;
    sq('pause', xl, zb, togglePause, G.paused ? 'Resume (P)' : 'Pause (P)', bars, G.paused); xl += zb + g3;
    sq('speed', xl, zb, cycleSpeed, 'Speed (Tab)', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3;
    const battleMenuBtn = G.phase === 'play' ? sq('battleMenu', xl, zb, openBattleMenu, 'Menu (Esc)', (x, y) => {
      const u = Math.max(1, Math.round(zb / 18)); c.fillStyle = COLR.tx;
      for (let i = -1; i <= 1; i++) c.fillRect(Math.round(x + zb / 2 - 5 * u), Math.round(y + zb / 2 + (i * 4 - 1) * u), 10 * u, 2 * u);
    }, false) : null;
    if (battleMenuBtn) xl += zb + g3;
    { const on = AU.ready && !AU.muted, icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = tch ? 'Tap for sound' : 'Click for sound', wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && xl + wl + g3 + rightW + 5 * s + iR <= W;
      U.soundRect = sq('sound', xl, wide ? wl : zb, soundTap, AU.ready ? (AU.muted ? 'Sound is off (M)' : 'Sound is on (M)') : 'Sound', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    const CW = 34, CH = 57, xR0 = Wr - 5 * s - rightW, kMin = tch ? Math.max(2, Math.ceil(40 * dpr / CW)) : 2, uOf = k => Math.max(2, k - 1), cw0 = k => 2 * CW * uOf(k) + 2 * uOf(k);
    let cTop = 0, cL = 0, cR = 0;
    if (G.phase === 'play') {
      // 技能卡優先放在底列左右按鈕之間；放不下就整排移到底列上方置中。k 仍依舊卡高上限挑（觸控 20%、桌機 29%），實際卡框與卡圖縮一級 u=k-1，文字另用更小的 t，卡高約為舊版 60–75%
      const hc = tch ? .2 : .29, k0 = tch ? s : Math.max(s, Math.floor(H * hc / CH)), roomR = xR0 - xl - 2 * g3, roomF = Wr - iL - 10 * s; let k = k0, row = true;
      while (k > kMin && (CH * k > H * hc || cw0(k) > roomR)) k--;
      if (cw0(k) > roomR) { row = false; k = k0; while (k > kMin && (CH * k > H * hc || cw0(k) > roomF)) k--; }
      const u = uOf(k), w = CW * u, LN = PX.LINE, nm = SPELL_KINDS.map(q => { const wd = SPELLS[q].name.split(' '); return [wd[0], wd.slice(1).join(' ')].filter(l => l); }), nl = Math.max(...nm.map(l => l.length));
      let t = Math.max(u - 1, tch ? Math.ceil(s * .6) : s); const tw0 = Math.max(...nm.flat().map(l => PX.measure(l))); while (t > 1 && tw0 * t > w - 4 * u) t--;
      const ty = 28 * u, h = ty + nl * LN * t + PX.CAP * t + 3 * u, tot = cw0(k), cx = row ? clamp(W / 2, xl + g3 + tot / 2, xR0 - g3 - tot / 2) : (iL + Wr) / 2, yb = row ? Hb - 5 * s : yB - g3 - 2 * u;
      cL = Math.round(cx - tot / 2); cR = cL + tot; cTop = yb - h - 2 * u;
      const box = (bx, by, bw, bh, bd, bg) => { c.fillStyle = bd; c.fillRect(bx + u, by, bw - 2 * u, bh); c.fillRect(bx, by + u, bw, bh - 2 * u); c.fillStyle = bg; c.fillRect(bx + 2 * u, by + u, bw - 4 * u, bh - 2 * u); c.fillRect(bx + u, by + 2 * u, bw - 2 * u, bh - 4 * u); };
      SPELL_KINDS.forEach((kd, i) => {
        const S = SPELLS[kd], A = CARD[kd] || { art: S.icon, bg: '#1a1a22', bg2: '#24242e', glow: COLR.amber, fl: '#ffffff' }, cost = S.cost(G.level), cd = G.spellCd[kd], rich = G.gold >= cost, ok = cd <= 0 && rich, id = 'sp_' + kd, x0 = cL + i * (w + 2 * u);
        const hot = over(x0, yb - h, w, h), down = U.press === id;
        if (cd > (U.spCd[kd] ?? cd) + 1) U.spFx[kd] = 1; U.spCd[kd] = cd;
        const fx = U.spFx[kd] = Math.max(0, (U.spFx[kd] || 0) - R.frameDt * 2.5), lf = U.spLift[kd] = (U.spLift[kd] || 0) + ((hot && !down ? 1 : 0) - (U.spLift[kd] || 0)) * Math.min(1, R.frameDt * 14);
        const y = yb - h - Math.round(lf * 2 + fx * fx * 3) * u + (down ? u : 0), mid = x0 + w / 2;
        U.hud.push({ id, x: x0, y: yb - h, w, h, fn: () => doSpell(kd), hud: true }); if (hot) { U.hudHot = true; tipB = { x: mid, y, tip: S.name + ' · ' + S.desc + ' · ' + S.cd + 's cooldown' }; }
        box(x0, yb - h + 2 * u, w, h, COLR.dark, '#5a4630');
        const bd = hot || down ? COLR.bdHi : ok ? '#b8893e' : '#5d4c35';
        box(x0, y, w, h, bd, ok || hot ? '#1b1a24' : '#131219');
        if (hot) { c.fillStyle = 'rgba(255,226,160,0.35)'; c.fillRect(x0 + 2 * u, y + u, w - 4 * u, u); }
        c.fillStyle = COLR.dark; c.fillRect(x0 + 3 * u, y + 3 * u, w - 6 * u, 24 * u); c.fillStyle = A.bg; c.fillRect(x0 + 4 * u, y + 4 * u, w - 8 * u, 22 * u); c.fillStyle = A.bg2; c.fillRect(x0 + 4 * u, y + 18 * u, w - 8 * u, 8 * u);
        const [aw, ah] = PX.iconSize(A.art); PX.icon(c, A.art, x0 + Math.floor((CW - aw) / 2) * u, y + (4 + Math.floor((22 - ah) / 2)) * u, u, ok ? 1 : .45);
        if (!tch) { box(x0 + u, y + u, 9 * t + 2 * u, 11 * t, bd, COLR.dark); PX.text(c, S.key, x0 + u + Math.round(4.5 * t) + u, y + u + 2 * t, t, ok ? COLR.amber : COLR.dim, { align: 'c' }); }
        nm[i].forEach((l, j) => PX.text(c, l, mid, y + ty + j * LN * t, t, ok ? COLR.tx : COLR.dim, { align: 'c' }));
        const lbl = '' + cost, coin = (PX.measure(lbl) + 10) * t <= w - 6 * u, pw = (PX.measure(lbl) + (coin ? 10 : 0)) * t, px0 = Math.round(mid - pw / 2), py = y + ty + nl * LN * t;
        if (coin) PX.icon(c, 'coin', px0, py, t, rich ? 1 : .5); PX.text(c, lbl, px0 + (coin ? 10 * t : 0), py, t, rich ? COLR.amber : COLR.red);
        if (cd > 0) {
          const oh = Math.round(sat(cd / S.cd) * (h - 4 * u)); c.fillStyle = 'rgba(5,6,10,0.74)'; c.fillRect(x0 + 2 * u, y + 2 * u, w - 4 * u, oh); c.fillStyle = A.glow; c.fillRect(x0 + 2 * u, y + oh + u, w - 4 * u, u);
          PX.text(c, '' + Math.ceil(cd), mid, y + 15 * u - 7 * t, 2 * t, COLR.tx, { align: 'c', outline: COLR.dark });
        }
        if (fx > 0) {
          c.globalAlpha = fx * .7; c.fillStyle = A.fl; c.fillRect(x0 + 2 * u, y + 2 * u, w - 4 * u, h - 4 * u);
          const r = (Math.round((1 - fx) * 5) + 1) * u, ox = x0 - r, oy = y - r, ow = w + 2 * r, oh2 = h + 2 * r; c.globalAlpha = fx; c.fillStyle = A.glow;
          c.fillRect(ox, oy, ow, u); c.fillRect(ox, oy + oh2 - u, ow, u); c.fillRect(ox, oy, u, oh2); c.fillRect(ox + ow - u, oy, u, oh2); c.globalAlpha = 1;
        }
      });
      if (row) xl = Math.max(xl, cR);
    }
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    if (nR === 3) { sq('full', xr, zb, toggleFull, 'Full screen', corners, false); xr -= zb + g3; }
    sq('zin', xr, zb, () => camZoomBy(1.5), 'Zoom in (+)', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), 'Zoom out (-)', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = (cTop ? Math.min(cTop, yB) : yB) - g3;
    if (CAM.man && play) {
      const lbl = 'Follow the fight', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : cTop && xf2 < cR && xf2 + w > cL ? Math.min(yB, cTop) - g3 - hB : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: hB, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = yf - g3;
    } else U.followRect = null;
    if (tipB && !tch) { const w = tw(tipB.tip) + pad * 2, x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s); plate(x, tipB.y - g3 - hB, w, hB, { bd: COLR.bdHi }); text(tipB.tip, x + pad, tipB.y - g3 - hB + pad - s, COLR.tx); yUp = Math.min(yUp, tipB.y - g3 - hB - g3); }
    const wrap = (str, maxW) => { const out = []; let cur2 = ''; for (const wd of str.split(' ')) { const t = cur2 ? cur2 + ' ' + wd : wd; if (cur2 && tw(t) > maxW) { out.push(cur2); cur2 = wd; } else cur2 = t; } if (cur2) out.push(cur2); return out; };
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = 'Paused', w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu) {
      const d = MON[U.tip.type], a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (d.boss ? (U.tip.ex ? 'World Boss: ' : 'Boss: ') : 'New: ') + d.name, lines = wrap(U.tip.tip || d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: d.boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else {
      const first = U.titleT < 16, a = tch ? sat(Math.min(U.titleT - 7.2, first ? 1 : 3 - U.moved, U.manual && !first ? 0 : 1, 62 - U.titleT)) : sat(Math.min(U.titleT - 7.2, 3 - Math.min(U.moved, U.idle > 20 ? U.moved : 0) + (U.titleT < 18 ? 8 : 0)));
      if (a > .02 && !U.menu && !G.paused && !defeatPanel) {
        const parts = tch ? ['Tap a pad to build', 'Drag to look around', 'Pinch or double-tap to zoom'] : ['Click a pad to build', '1-' + availTowers().length + ' pick a tower', 'Space calls the next wave', 'Wheel zooms, drag moves the view'];
        let lines = [parts.join(' · ')]; if (tw(lines[0]) + pad * 2 > boxW) { lines = parts.length > 3 ? [parts.slice(0, 2).join(' · '), parts.slice(2).join(' · ')] : parts; if (lines.some(l => tw(l) + pad * 2 > boxW)) lines = parts; }
        let w = 0; for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * lines.length + pad * 2 - s, hx = Math.round((iL + Wr - w) / 2), hy = yUp - h;
        if (w <= boxW) { c.globalAlpha = a; plate(hx, hy, w, h); lines.forEach((l, k) => text(l, hx + w / 2, hy + pad - s + k * LH, COLR.dim, { align: 'c' })); c.globalAlpha = 1; }
      }
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, vrnd()); U.coins.splice(i, 1); }
    }
    let msgBot = 0;
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; msgBot = yb + h; }
    }
    if (U.warn) {
      const w0 = U.warn; w0.t += R.frameDt; const a = sat(Math.min(w0.t * 4, (w0.dur - w0.t) * 2.5));
      if (G.phase !== 'play' || w0.t >= w0.dur) U.warn = null;
      else {
        let sc = s + 1; while (sc > 2 && PX.measure(w0.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--;
        const bw2 = PX.measure(w0.text) * sc + pad * 4, bh2 = PX.LINE * sc + pad * 2, ec = ENV_HUD[w0.kind] || COLR.amber;
        const yb = msgBot ? msgBot + 3 * s : Math.max(Math.round(H * .22), y0 + topH + 4 * s);
        if (yb + bh2 < yUp - 2 * s) {
          c.globalAlpha = a; plate(Math.round(W / 2 - bw2 / 2), yb, bw2, bh2, { bd: ec });
          PX.text(c, w0.text, W / 2, yb + pad, sc, Math.sin(G.t * 14) > 0 ? '#fff4d2' : ec, { align: 'c' });
          c.globalAlpha = 1;
        }
      }
    }
    const ef = G.phase === 'play' && envFocus();
    if (ef && ef[3] > .02) {
      // 裂口落點被底部卡片擋住或在畫面外時，在可見範圍邊緣畫一個脈動的紫光與指向落點的箭頭
      const p = proj(ef[0], ef[1] + .5, ef[2]), lo = yUp - 10 * s;
      if (p.y > lo || p.y < 0 || p.x < 0 || p.x > W) {
        const x = clamp(p.x, 20 * s, W - 20 * s), y = clamp(p.y, 40 * s, lo), pu = .65 + .35 * Math.sin(G.t * 6), r = 60 * s, an = Math.atan2(p.y - y, p.x - x) || HPI;
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(176,128,255,' + (.6 * ef[3] * pu).toFixed(3) + ')'); g.addColorStop(1, 'rgba(176,128,255,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        const ca = Math.cos(an), sa = Math.sin(an), q = 10 * s, bx = x + ca * q * .6, by = y + sa * q * .6;
        c.globalAlpha = sat(ef[3] * 1.5); c.fillStyle = ENV_HUD.rift; c.beginPath(); c.moveTo(Math.round(bx + ca * q), Math.round(by + sa * q)); c.lineTo(Math.round(bx - sa * q), Math.round(by + ca * q)); c.lineTo(Math.round(bx + sa * q), Math.round(by - ca * q)); c.closePath(); c.fill(); c.globalAlpha = 1;
      }
    }
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => {
        const qx = clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s);
        let Hm = cTop && qx < cR && qx + wP > cL ? cTop : Hb;
        if (battleMenuBtn && qx < battleMenuBtn.x + zb && qx + wP > battleMenuBtn.x) Hm = Math.min(Hm, yB);
        const below = p.y - hP - 7 * s < y0 + topH + 2 * s && p.y + 26 * s + hP < Hm - 4 * s;
        return [qx, below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(y0 + topH + 4 * s, Hm - hP - 4 * s), Hm - hP - 4 * s)];
      };
      c.globalAlpha = a; m.cols = 0;
      if (!m.tower) {
        // 一行放不下時換行，各行平均分配（N=7、一行上限 6 → 4+3）；一行放得下時與原版面逐像素相同
        const kinds = availTowers(), nK = kinds.length, bwid = 31 * s, bh = 35 * s, gapb = 3 * s, maxC = Math.max(1, Math.floor(((Wr - iL) / s - 20 + 3) / 34)), rows = Math.ceil(nK / maxC), cols = Math.ceil(nK / rows), rowW = cols * bwid + (cols - 1) * gapb, gridH = rows * bh + (rows - 1) * gapb;
        let lit = null; const fk = U.gp.active ? kinds[m.focus % nK] : null; if (rows > 1) m.cols = cols;
        const lines = k => k ? [TOWER[k].name].concat(TOWER[k].desc) : tch ? ['Choose a tower', 'Tap one to see what it does,', 'then tap it again to build.'] : ['Choose a tower', 'Hover or press 1 to ' + Math.min(nK, 9), 'to see what each does.'];
        let textW = tw('Tap again to build'); for (const k of [null].concat(kinds)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + gridH + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text('Build here', px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by0 = py + mp + LH + 3 * s;
        kinds.forEach((kind, i) => {
          const ro = Math.floor(i / cols), inRow = Math.min(cols, nK - ro * cols), d = TOWER[kind], can = G.gold >= d.cost[0], bx = bx0 + Math.round((cols - inRow) * (bwid + gapb) / 2) + (i % cols) * (bwid + gapb), by = by0 + ro * (bh + gapb);
          const r = button(bx, by, bwid, bh, 'b' + kind, can, () => { if (U.touch && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); } else doBuild(m.pad, kind); }, kind, m.sel === kind);
          const [iw, ih] = PX.iconSize(d.icon); PX.icon(c, d.icon, bx + Math.round((bwid - iw * s) / 2), by + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch && i < 9) text('' + (i + 1), bx + 3 * s, by + 2 * s + r.dy, COLR.dim);
          const cw2 = 8 * s + 2 * s + tw('' + d.cost[0]), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, by + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text('' + d.cost[0], cx0 + 10 * s, by + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by0 + gridH + 4 * s;
        text(ls[0], px + mp, ty, lit || fk ? COLR.tx : COLR.dim); text(ls[1], px + mp, ty + LH + s, COLR.dim); if (ls[2]) text(ls[2], px + mp, ty + LH * 2 + s, COLR.dim);
        if (tch && m.sel) { const can = G.gold >= TOWER[m.sel].cost[0]; text(can ? 'Tap again to build' : 'Not enough gold yet', px + mp, ty + LH * 3 + 2 * s, can ? COLR.amber : COLR.red); }
      } else {
        const t = m.tower, d = t.def, maxed = t.lvl >= TOWER_MAX, upc = maxed ? 0 : d.cost[t.lvl + 1], can = !maxed && G.gold >= upc && t.state === 'active', refund = Math.round(t.spent * .6), L1 = t.lvl + 1;
        const ul = maxed ? 'Max level' : 'Upgrade ' + upc, sl = m.sellArm ? 'Confirm +' + refund : 'Sell +' + refund, iw9 = 9 * s, bw3 = Math.max(tw(ul), tw(sl), tw('Confirm +' + refund)) + iw9 + 11 * s, bh = (tch ? 24 : 15) * s, by0 = Math.round((bh - LH) / 2);
        const st = d.info(d, t.lvl, false), nx = maxed ? t.kills + ' kills' : d.info(d, L1, true);
        const wP = Math.max(bw3 * 2 + 3 * s, tw(d.name) + 26 * s, tw(st), tw(nx)) + mp * 2, hP = mp * 2 + LH * 3 + 6 * s + bh, [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(d.name, px + mp, py + mp - s, COLR.amber);
        for (let i = 0; i <= TOWER_MAX; i++) PX.icon(c, i <= t.lvl ? 'star' : 'starEmpty', px + wP - mp - (TOWER_MAX + 1 - i) * 6 * s, py + mp, s);
        text(st, px + mp, py + mp + LH + s, COLR.tx); text(nx, px + mp, py + mp + LH * 2 + 2 * s, maxed ? COLR.dim : COLR.ok);
        const by = py + mp + LH * 3 + 6 * s, bwf = Math.floor((wP - mp * 2 - 3 * s) / 2);
        let r = button(px + mp, by, bwf, bh, 'up', can, () => doUpgrade(t), null, false);
        PX.icon(c, 'upgrade', px + mp + 4 * s, by + by0 + r.dy, s, can ? 1 : .4); text(ul, px + mp + 4 * s + iw9 + 3 * s, by + by0 + r.dy, can ? COLR.tx : (maxed ? COLR.dim : COLR.red));
        r = button(px + mp + bwf + 3 * s, by, bwf, bh, 'sell', true, () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
        PX.icon(c, 'sell', px + mp + bwf + 7 * s, by + by0 + r.dy, s); text(sl, px + mp + bwf + 7 * s + iw9 + 3 * s, by + by0 + r.dy, m.sellArm ? COLR.ember : COLR.tx);
      }
      c.globalAlpha = 1;
    }
    if (defeatPanel) {
      const mp = 6 * s, hd = 'The fire has died', ds = stageLabel + ' · ' + G.B.bio.name, bh = tch ? Math.max(24 * s, Math.round(44 * dpr)) : 16 * s;
      let sc = s + 1; while (sc > s && PX.measure(hd) * sc + mp * 2 > boxW) sc--;
      const bw0 = Math.max(tw('Retry (R)'), tw('Stages')) + pad * 3, bw2 = Math.min(Math.floor((boxW - mp * 2 - g3) / 2), Math.max(bw0, 52 * s));
      const pw = Math.max(PX.measure(hd) * sc, tw(ds), bw2 * 2 + g3) + mp * 2, ph = mp * 2 + PX.LINE * sc + LH + 5 * s + bh;
      const px = Math.round(W / 2 - pw / 2), py = clamp(Math.round((y0 + topH + yB - ph) / 2), y0 + topH + 4 * s, Math.max(y0 + topH + 4 * s, yB - ph - 4 * s));
      U.menuRect = { x: px, y: py, w: pw, h: ph };
      plate(px, py, pw, ph, { bd: COLR.ember });
      PX.text(c, hd, W / 2, py + mp, sc, '#ffd9a8', { align: 'c' });
      text(ds, W / 2, py + mp + PX.LINE * sc + s, COLR.amber, { align: 'c' });
      const by = py + mp + PX.LINE * sc + LH + 5 * s, bwf = Math.floor((pw - mp * 2 - g3) / 2);
      const dbs = [{ id: 'defRetry', label: 'Retry (R)', fn: doRetry }, { id: 'defStages', label: 'Stages', fn: doReturnStages }];
      dbs.forEach((db, i) => {
        const bx = px + mp + i * (bwf + g3), bw3 = i === 1 ? pw - mp * 2 - bwf - g3 : bwf;
        const ov = over(bx, by, bw3, bh), down = U.press === db.id;
        if (ov && U.moved < .2) U.defFocus = i;
        const lit = down || ov || (!tch && U.defFocus === i), dy = down ? s : 0, ty = by + Math.round((bh - LH) / 2) + s + dy;
        const r = { id: db.id, x: bx, y: by, w: bw3, h: bh, fn: db.fn, hud: true }; U.btns.push(r); if (ov) hot = r;
        plate(bx, by + dy, bw3, bh, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : COLR.bd, hi: lit ? 'rgba(232,176,74,0.18)' : null });
        text(db.label, bx + bw3 / 2, ty, i === 0 ? '#ffd9a8' : COLR.tx, { align: 'c' });
      });
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.armed && mouse && G.phase === 'play') { const l = TOWER[U.armed].name + ': click a pad', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu && !defeatPanel) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const sc = s * 2, t1 = 'Cinderwatch', commander = 'The commander plays until you take over.';
        const full = G.B.bio.name + ' · ' + commander, maxW = Wr - iL - 6 * s - pad * 4;
        let t2, tipK = 99;
        if (campaign) {
          t2 = [stageLabel + ' · ' + G.B.bio.name];
          if (G.manual) t2.push('Your command.');
          else if (tw(commander) > maxW) t2.push('The commander plays', 'until you take over.');
          else t2.push(commander);
          const et = envTip(); if (et) { tipK = t2.length; if (tw(et) > maxW) { const i = et.indexOf(': '); const parts = i >= 0 ? [et.slice(0, i + 1), et.slice(i + 2)] : [et]; for (const pt of parts) for (const ln of wrap(pt, maxW)) t2.push(ln); } else t2.push(et); }
        } else {
          t2 = tw(full) > maxW ? [G.B.bio.name, 'The commander plays', 'until you take over.'] : [full];
          if (G.best > 5) t2.push('Best run: wave ' + G.best);
        }
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = (cTop || Hb - 7 * s - zb) - h - 5 * s;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k >= tipK ? COLR.amber : k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (G.phase === 'gen') { U.btns.length = 0; U.hud.length = 0; U.hudHot = false; }
    if (GEN_VIS.fade > .005) drawGenOverlay();
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
