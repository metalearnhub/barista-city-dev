// Barista City — sound engine.
// Real recordings (all CC0 or free-to-use, see CREDITS.md): café chatter, jazz, cups, bells, coins, machines.
'use strict';

const SFX = (() => {
  let ctx = null, master, bus = {}, muted = false;
  const vols = { music: 0.5, amb: 0.6, sfx: 0.85 };
  const BASE = 'audio/';
  const FILES = ['cup1', 'cup2', 'cup3', 'cup4', 'glass1', 'glass2', 'door', 'doorclose', 'coin', 'coins', 'register', 'tap', 'chime',
    'ding', 'grind', 'pump', 'steam', 'water', 'pour', 'knock', 'clank', 'click', 'clap',
    'mission', 'jingle', 'coinpour', 'fanfare', 'popper', 'unlock', 'pop', 'swoosh'];
  const buf = {};
  let musicEl = null, ambEl = null, streetEl = null, cityEl = null, musicOn = false, ambOn = false, clinkTimer = null;
  let scn = 'street';   // 'street' outside the café (menus, journey, summary: calm café music only), 'cafe' during a shift
  const live = new Set();

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); startMedia(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    for (const k of ['music', 'amb', 'sfx']) { bus[k] = ctx.createGain(); bus[k].gain.value = vols[k]; bus[k].connect(master); }
    FILES.forEach(load);
    return true;
  }
  function load(n) {
    if (typeof fetch !== 'function') return;
    fetch(BASE + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(a => new Promise((res, rej) => { const p = ctx.decodeAudioData(a, res, rej); if (p && p.catch) p.catch(rej); }))
      .then(b => { buf[n] = b; }).catch(() => {});
  }
  const now = () => ctx.currentTime;

  // One recording, through the sfx (or amb) bus.
  function shot(n, { rate = 1, gain = 1, at = 0, to = 'sfx', loop = false } = {}) {
    if (!ctx || !buf[n]) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf[n]; s.playbackRate.value = rate * (loop ? 1 : 0.97 + Math.random() * 0.06);
    if (loop) { s.loop = true; s.loopStart = 0.06; s.loopEnd = Math.max(0.2, buf[n].duration - 0.08); }
    g.gain.value = gain; s.connect(g); g.connect(bus[to]);
    s.start(now() + at, loop ? 0.06 : 0);
    return { s, g };
  }
  const any = (...names) => names[Math.floor(Math.random() * names.length)];
  const MAP = {
    tap: () => shot('tap', { gain: 0.5 }),
    cup: () => shot(any('cup1', 'cup2', 'cup3', 'cup4'), { gain: 0.8 }),
    glass: () => shot(any('glass1', 'glass2'), { gain: 0.7 }),
    clink: () => shot(any('cup1', 'cup2', 'cup3', 'cup4'), { gain: 0.6 }),
    door: () => shot('door', { gain: 0.6 }),
    walkout: () => shot('doorclose', { gain: 0.8 }),
    coin: () => shot('coin', { gain: 0.8 }),
    coins: () => shot('coins', { gain: 0.8 }),
    register: () => shot('register', { gain: 0.7 }),
    bell: () => shot('chime', { gain: 0.75 }),
    star: () => shot('chime', { gain: 0.5, rate: 1.26 }),
    sparkle: () => shot('chime', { gain: 0.45, rate: 1.5 }),
    combo: () => shot('chime', { gain: 0.5, rate: 1.12 }),
    levelup: () => { shot('chime', { gain: 0.7 }); shot('chime', { gain: 0.6, rate: 1.26, at: 0.18 }); shot('clap', { gain: 0.6, at: 0.1 }); },
    leveldown: () => shot('clank', { gain: 0.7, rate: 0.8 }),
    fail: () => shot('clank', { gain: 0.6 }),
    tamp: () => shot('knock', { gain: 0.8, rate: 0.9 }),
    knock: () => shot('knock', { gain: 0.9 }),
    lock: () => shot('click', { gain: 0.8, rate: 0.8 }),
    click: () => shot('click', { gain: 0.7 }),
    pump: () => { shot('click', { gain: 0.5, rate: 1.4 }); shot('click', { gain: 0.45, rate: 1.4, at: 0.22 }); },
    whip: () => shot('steam', { gain: 0.35, rate: 1.8 }),
    shake: () => shot('glass2', { gain: 0.5, rate: 1.5 }),
    scoop: () => shot('cup2', { gain: 0.5, rate: 0.8 }),
    stir: () => { for (let i = 0; i < 4; i++) shot('glass1', { gain: 0.32, rate: 1.7 + i * 0.05, at: i * 0.27 }); },
    ice: () => { shot('glass1', { gain: 0.5, rate: 1.3 }); shot('glass2', { gain: 0.4, rate: 1.5, at: 0.08 }); },
    step: () => shot('tap', { gain: 0.15, rate: 0.6 }),
    mission: () => shot('mission', { gain: 0.75 }),
    claim: () => { shot('jingle', { gain: 0.7 }); shot('coinpour', { gain: 0.6, at: 0.35 }); },
    chest: () => { shot('fanfare', { gain: 0.7 }); shot('popper', { gain: 0.55, at: 0.4 }); },
    unlock: () => shot('unlock', { gain: 0.55 }),
    pop: () => shot('pop', { gain: 0.6 }),
    swoosh: () => shot('swoosh', { gain: 0.6 }),
    nav: () => shot('pop', { gain: 0.32, rate: 1.45 }),          // tab bar: a soft, high pop of its own
    ui: () => shot('click', { gain: 0.42, rate: 1.2 })           // any other button that has no sound of its own
  };
  let played = 0;
  function play(name) { played++; if (!ctx) return; try { (MAP[name] || MAP.tap)(); } catch (e) {} }

  // Machine sounds that run for as long as the machine does.
  const LOOPS = { grind: ['grind', 0.75], brew: ['pump', 0.55], steam: ['steam', 0.7], water: ['water', 0.6], pour: ['pour', 0.6], milk: ['pour', 0.5], blend: ['grind', 0.6, 1.3], froth: ['grind', 0.32, 1.9] };   // cold bar: the blender and the frother use the grinder recording, sped up
  function loop(name) {
    const dead = { set() {}, stop() {} };
    if (!ctx) return dead;
    const [file, base, rate = 1] = LOOPS[name] || LOOPS.water;
    const a = shot(file, { gain: 0, loop: true, rate });
    if (!a) return dead;
    a.g.gain.setTargetAtTime(base, now(), 0.04);
    const extra = name === 'brew' ? shot('water', { gain: 0, loop: true }) : null;
    if (extra) extra.g.gain.setTargetAtTime(0.25, now() + 0.6, 0.2);
    const h = {
      set(v) {
        if (typeof v === 'number') a.g.gain.setTargetAtTime(base * (0.4 + v * 0.6), now(), 0.08);
        else if (v && v.mode) a.g.gain.setTargetAtTime(base * (v.mode === 'stretch' ? 1 : 0.75), now(), 0.15);
      },
      stop() {
        live.delete(h);
        [a, extra].forEach(x => { if (!x) return; x.g.gain.setTargetAtTime(0, now(), 0.06); try { x.s.stop(now() + 0.4); } catch (e) {} });
      }
    };
    live.add(h);
    return h;
  }

  // Café ambience and music play from streamed files, so a 6-minute track doesn't sit in memory.
  // Each track has its own gain, so the street and the café can fade into each other.
  function media(src, to, sc) {
    const el = new Audio(); el.src = BASE + src; el.loop = true; el.preload = 'auto'; el._k = to; el._sc = sc;
    try { el.crossOrigin = 'anonymous'; const n = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = sc === scn ? 1 : 0; n.connect(g); g.connect(bus[to]); el._g = g; el._routed = true; } catch (e) { el._routed = false; }
    return el;
  }
  function elVol(el, k) { if (el && !el._routed) el.volume = muted || el._sc !== scn ? 0 : Math.min(1, vols[k]); }
  function want(el, on) {
    if (!el) return;
    if (on && el._sc === scn) { elVol(el, el._k); if (el._g) el._g.gain.setTargetAtTime(1, now(), 0.35); if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } }
    else { if (el._g) el._g.gain.setTargetAtTime(0, now(), 0.35); else elVol(el, el._k); clearTimeout(el._t); el._t = setTimeout(() => { if (!(el._sc === scn && (el._k === 'amb' ? ambOn : musicOn))) el.pause(); }, 1800); }
  }
  function startMedia() {
    if (!ctx) return;
    if (ambOn) { if (scn === 'cafe' && !ambEl) ambEl = media('cafe.mp3', 'amb', 'cafe'); }
    if (musicOn) { if (scn === 'cafe' && !musicEl) musicEl = media('jazz.mp3', 'music', 'cafe'); if (scn === 'street' && !cityEl) cityEl = media('citymusic.mp3', 'music', 'street'); }
    want(ambEl, ambOn); want(streetEl, ambOn); want(musicEl, musicOn); want(cityEl, musicOn);
  }
  // Outside (calm café music) or inside (café chatter and jazz), faded over about a second and a half.
  function scene(name) {
    if (name !== 'cafe' && name !== 'street') return;
    if (name === scn) return;
    scn = name;
    if (!ctx || ctx.state !== 'running') return;
    startMedia();
    if (name === 'cafe') shot('door', { gain: 0.5 });
  }
  function ambience(on) {
    ambOn = on; clearTimeout(clinkTimer);
    if (!on) { if (ambEl) ambEl.pause(); if (streetEl) streetEl.pause(); return; }
    startMedia();
    // a spoon or cup now and then, softly, somewhere in the room
    const clink = () => { if (!ambOn) return; if (ctx && ctx.state === 'running' && scn === 'cafe') shot(any('cup1', 'cup2', 'cup3', 'cup4', 'glass1'), { gain: 0.12 + Math.random() * 0.1, to: 'amb', rate: 0.9 + Math.random() * 0.2 }); clinkTimer = setTimeout(clink, 3500 + Math.random() * 6000); };
    clinkTimer = setTimeout(clink, 2500);
  }
  function music(on) { musicOn = on; if (!on) { if (musicEl) musicEl.pause(); if (cityEl) cityEl.pause(); return; } startMedia(); }

  function pause() { if (ctx && ctx.state === 'running') ctx.suspend(); [musicEl, ambEl, streetEl, cityEl].forEach(el => { if (el) el.pause(); }); }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); startMedia(); }
  function setVol(k, v) { vols[k] = v; if (bus[k]) bus[k].gain.setTargetAtTime(v, now(), 0.05); (k === 'music' ? [musicEl, cityEl] : k === 'amb' ? [ambEl, streetEl] : []).forEach(el => elVol(el, k)); }
  function mute(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 1, now(), 0.05); [musicEl, cityEl].forEach(el => elVol(el, 'music')); [ambEl, streetEl].forEach(el => elVol(el, 'amb')); }
  function resumeLoops() { startMedia(); }
  function stopAll() { [...live].forEach(h => h.stop()); }

  return { init, pause, resume, play, loop, ambience, music, scene, setVol, mute, resumeLoops, stopAll, get ready() { return !!ctx; }, get muted() { return muted; }, get scn() { return scn; }, get played() { return played; }, vols };
})();
