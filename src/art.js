
// =====================================================================
// Latte art. The phone is the cup (tilt it, knock it on the table),
// your fingertip is the pitcher spout (drawn a little above the finger).
// The pour is three guided steps; the art is drawn clean from how well you did them.
// =====================================================================
const ART_N = 96;
let art = null, artCal = null;
const ART_PATS = ['heart', 'tulip', 'rosetta'];
const ART_STEPS = {
  heart: ['Hold to pour the base. Let go in the green zone.', 'Press and hold in the middle until the ring turns green.', 'Keep holding and drag from right to left: the heart fills in as you drag.'],
  tulip: ['Hold to pour the base. Let go in the green zone.', 'Press each glowing dot as it lights up, left to right.', 'Drag from right to left along the arrow: the tulip forms as you drag.'],
  rosetta: ['Hold to pour the base. Let go in the green zone.', 'Hold and swipe up and down while the guide moves right.', 'Keep holding and drag from right to left: the rosetta forms as you drag.'],
};
const ART_BASE = [0.38, 0.66];   // the green zone for letting go of the base
const ART_TIP = [8, 38], ART_LEVEL = 6;   // degrees: tipped toward the pitcher while pouring, level by the end of the drag
const ART_HOLD = {
  heart: { side: false, text: 'Keep the phone upright and tip its right side down a little, like tilting the cup toward your pitcher.' },
  tulip: { side: false, text: 'Keep the phone upright and tip its right side down a little, like tilting the cup toward your pitcher.' },
  rosetta: { side: false, text: 'Keep the phone upright and tip its right side down a little, like tilting the cup toward your pitcher.' },
};
// how far the cup is tipped toward the pitcher hand, and whether the phone is turned the right way
function artHold(k) {
  const side = ART_HOLD[k].side, g = artSensor.rg, b = artSensor.rb;
  const tilt = side ? Math.abs(b) : g, other = side ? Math.abs(g) : Math.abs(b);
  return { tilt, axisOk: other < 10 || tilt >= other - 3, side };
}
function artSet() { const st = S.settings.art = Object.assign({ b0: 0, g0: 0, tilt: 1, knock: 2, offset: 44, ask: 'ask', motion: true }, S.settings.art || {}); delete st.cam; return st; }
function artPatOk(k) { return LATTE_ART[k] && (LATTE_ART[k].camp ? campCanPour(k) : (LATTE_ART[k].lvl <= S.lvl || (art && art.practice))); }
const artPats = () => ART_PATS.concat(CAMP_READY ? CART_IDS.filter(campCanPour) : []);
const artSteps = k => CAMP_READY && CART[k] ? CART[k].how : ART_STEPS[k];

// ---------- sensors ----------
const artSensor = { tx: 0, ty: 0, rg: 0, rb: 0, has: false, beta: null, gamma: null, lastA: null, knocks: 0, lastKnock: 0, on: false };
function artSensorsOn() {
  if (artSensor.on) return; artSensor.on = true;
  window.addEventListener('deviceorientation', e => {
    if (e.beta == null) return; const st = artSet();
    artSensor.beta = e.beta; artSensor.gamma = e.gamma;
    if (!st.motion) { artSensor.tx = artSensor.ty = 0; artSensor.has = false; return; }
    artSensor.has = true; artSensor.rg = e.gamma - st.g0; artSensor.rb = e.beta - st.b0;
    // turn device tilt into screen directions, so the milk runs downhill however the screen is rotated
    const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) % 360, g = artSensor.rg, b = artSensor.rb;
    const sx = ang === 90 ? -b : ang === 270 || ang === -90 ? b : ang === 180 ? -g : g, sy = ang === 90 ? g : ang === 270 || ang === -90 ? -g : ang === 180 ? -b : b;
    artSensor.tx = clamp(sx / 30 * st.tilt, -1, 1); artSensor.ty = clamp(sy / 30 * st.tilt, -1, 1);
  });
  window.addEventListener('devicemotion', e => {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; const st = artSet();
    const v = [a.x, a.y, a.z], p = artSensor.lastA; artSensor.lastA = v; if (!p || !st.motion) return;
    const jolt = Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]), th = [12, 8, 5, 3.2][st.knock] || 5;
    const now = performance.now();
    if (jolt > th && now - artSensor.lastKnock > 250) { artSensor.lastKnock = now; artSensor.knocks++; artKnock(); }
  });
}
async function artAskMotion() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') await DeviceOrientationEvent.requestPermission();
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') await DeviceMotionEvent.requestPermission();
  } catch (e) {}
  artSensorsOn();
}

// ---------- the pour ----------
function openArt(p, c, need, practice) {
  const o = c ? orderOf(c) : null, st = artSet();
  const target = need || (artPatOk(st.last) ? st.last : 'heart');
  art = { p, c, o, need, target, practice: !!practice, stage: 'intro', fill: 0, base: 0, pour: false, sx: 0, sy: 0, pvx: 0, pvy: 0, lastPt: null, ptr: null, slosh: [0, 0], settle: 0, h: null, t: 0, steps: 0 };
  if (p) p.job = { k: 'pour', t: 0, dur: 1e9, cup: c.id, art: true };
  G.artOpen = true; drag = null; picked = null;
  let el = $('artBox'); if (!el) { el = document.createElement('div'); el.id = 'artBox'; document.body.appendChild(el); }
  el.hidden = false; artIntro();
}
function artIntro() {
  const a = art, el = $('artBox'), who = a.o ? a.o.name : 'This guest';
  const pats = artPats().map(k => `<button class="artPat${a.target === k ? ' on' : ''}" data-pat="${k}" ${artPatOk(k) ? '' : 'disabled'}>${CART[k] ? campIcon(k) : artIcon(k)}<span>${LATTE_ART[k].name}${artPatOk(k) ? '' : ` · lvl ${LATTE_ART[k].lvl}`}</span></button>`).join('');
  el.innerHTML = `<div class="artCard">
    <h2>${a.practice ? 'Practice latte art' : a.need ? `${who} asked for a ${LATTE_ART[a.need].name.toLowerCase()}` : 'Latte art is optional'}</h2>
    <p>${a.practice ? 'No guest is waiting. Try the controls as often as you like.' : a.need ? 'Pour it to serve this order.' : 'Pour a good one for an extra tip.'}</p>
    ${a.need ? '' : `<div class="artPats">${pats}</div>`}
    ${CART[a.target] ? '<div class="cpDemo" id="artDemoC"></div>' : '<canvas id="artDemo" width="220" height="220"></canvas>'}
    <ol class="artHow">${artSteps(a.target).map(s => `<li>${s}</li>`).join('')}</ol>
    <p class="artTiltTip">${CART[a.target] && campNoTilt(a.target) ? 'This one pours into a level cup: keep the phone flat the whole time. Tap the cup to settle the milk.' : CART[a.target] && !CART[a.target].moves.some(m => m.k === 'pull') ? 'On a phone, tilt is part of it: tip the phone toward the pitcher (right side down) while you fill the centre and pour, then bring it back to level on the last pour. Computers skip this.' : 'On a phone, tilt is part of it: tip the phone toward the pitcher (right side down) while you pour, then bring it back to level as you drag left. Computers skip this.'}</p>
    <button class="big" id="artGo">Start pouring</button>
    <button class="ghost wide" id="artSkip">${a.practice ? 'Close' : a.need ? 'Pour without art' : 'Just pour'}</button>
    <button class="ghost wide" id="artCalBtn">Controls</button></div>`;
  if (CART[a.target]) campDemo($('artDemoC'), a.target, true); else artDemo($('artDemo'), a.target);
  if (!(typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function')) artSensorsOn();
  el.querySelectorAll('[data-pat]').forEach(b => b.onclick = () => { a.target = b.dataset.pat; artSet().last = a.target; save(); artIntro(); });
  $('artGo').onclick = async () => { await artAskMotion(); artStart(); };
  $('artSkip').onclick = () => artClose(null, true);
  $('artCalBtn').onclick = () => openArtCalibration(artIntro);
}
function artIcon(k) {
  const m = artTemplate(k, true), N = ART_N; let s = '';
  for (let y = 0; y < N; y += 4) for (let x = 0; x < N; x += 4) if (m[y * N + x]) s += `<rect x="${x}" y="${y}" width="4" height="4"/>`;
  return `<svg viewBox="0 0 ${N} ${N}" class="artIco"><circle cx="${N / 2}" cy="${N / 2}" r="${N / 2}" fill="#6b3d20"/><g fill="#fbf4e6">${s}</g></svg>`;
}
function artStart() {
  if (CART[art.target]) { campPourStart(); return; }               // a camp art: its own moves (camps.js)
  const a = art, el = $('artBox'), N = ART_N; a.high = false; a.sensor = artSensor.has; a.oErr = 0; a.oT = 0; a.wrongWay = false; a.el = null; a.final = null; a.reveal = null; a.stepShown = null;
  Object.assign(a, { ph: 'base', phT: 0, fill: 0, base: 0, baseRel: null, hold: 0, hits: 0, beat: 0, beatT: -0.8, beatDown: 0, beatHit: false, leaves: 0, laneT: 0, flipX: null, dirX: 0, pullStart: null, pullRes: null, pullTries: 0, holdAt: null, tilt0: null, prevDown: false, idle: 0, tiltGood: 0, tiltT: 0, tiltPeak: 0, tiltNow: null });
  a.stage = 'pour'; a.knocks = 0;
  const ghost = mode() === 'easy' || G.tutorial;
  el.innerHTML = `<div class="artHud"><div><b>${LATTE_ART[a.target].name}</b> <span id="artStep"></span></div><div class="artFill"><i id="artFillBar"></i></div></div>
    <canvas id="artCv2"></canvas>
    <div class="artBtns"><button id="artTap" class="ghost">Tap the cup</button></div>`;
  const cv = $('artCv2'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const fit = () => { const r = cv.getBoundingClientRect(); cv.width = Math.max(200, r.width * dpr); cv.height = Math.max(200, r.height * dpr); };
  fit(); a.cv = cv; a.dpr = dpr; a.ghost = ghost; a.tpl = artTemplate(a.target);
  a.off = document.createElement('canvas'); a.off.width = N; a.off.height = N;
  cv.addEventListener('pointerdown', artDown); cv.addEventListener('pointermove', artMove);
  cv.addEventListener('pointerup', artUp); cv.addEventListener('pointercancel', artUp);
  $('artTap').onclick = () => artKnock();
  a.last = performance.now(); if (!window.__bcNoRaf) a.raf = requestAnimationFrame(artFrame);
}
function artGeo() { const a = art, w = a.cv.width, h = a.cv.height, R = Math.min(w * 0.34, h * 0.32); return { w, h, R, cx: w / 2, cy: h * 0.5 }; }
function artToCup(e) {
  const a = art, r = a.cv.getBoundingClientRect(), g = artGeo(), off = artSet().offset * a.dpr;
  const px = (e.clientX - r.left) * a.dpr, py = (e.clientY - r.top) * a.dpr - off;
  return [(px - g.cx) / g.R, (py - g.cy) / g.R, px, py];
}
function artDown(e) {
  const a = art; if (!a || a.stage !== 'pour') return; e.preventDefault();
  if (a.ptr != null && a.ptr !== e.pointerId) { artKnock(); return; }   // a second finger taps the cup
  a.ptr = e.pointerId; try { a.cv.setPointerCapture(e.pointerId); } catch (er) {}
  const [u, v, px, py] = artToCup(e); a.sx = u; a.sy = v; a.px = px; a.py = py; a.lastPt = [u, v, performance.now()]; a.pour = true;
  if (!a.h) a.h = SFX.loop('pour'); if (a.h) a.h.set(1);
}
function artMove(e) {
  const a = art; if (!a || a.stage !== 'pour' || e.pointerId !== a.ptr) return; e.preventDefault();
  const [u, v, px, py] = artToCup(e), now = performance.now(), L = a.lastPt, dt = Math.max(0.008, (now - L[2]) / 1000);
  a.pvx = a.pvx * 0.5 + ((u - L[0]) / dt) * 0.5; a.pvy = a.pvy * 0.5 + ((v - L[1]) / dt) * 0.5;
  a.sx = u; a.sy = v; a.px = px; a.py = py; a.lastPt = [u, v, now];
}
function artUp(e) { const a = art; if (!a || e.pointerId !== a.ptr) return; a.ptr = null; a.pour = false; a.pvx = a.pvy = 0; if (a.h) a.h.set(0.05); }
function artKnock() {
  const a = art; if (!a || a.stage !== 'pour') { if (artCal) artCal.knockFlash = performance.now(); return; }
  a.settle = 1; a.knocks = (a.knocks || 0) + 1; SFX.play('knock'); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {}
}
function artFrame(now) {
  const a = art; if (!a || a.stage !== 'pour') return;
  const dt = Math.min(0.05, (now - a.last) / 1000); a.last = now;
  artStep(dt); artDraw();
  a.raf = requestAnimationFrame(artFrame);
}
// The pour is three big, forgiving steps: base, the art move, the pull-through.
function artStep(dt) {
  const a = art; a.t += dt; a.phT += dt;
  a.slosh[0] += (artSensor.tx - a.slosh[0]) * Math.min(1, dt * 5); a.slosh[1] += (artSensor.ty - a.slosh[1]) * Math.min(1, dt * 5);
  if (!a.sensor && artSensor.has) a.sensor = true;      // a phone with a tilt sensor: tilt is part of the pour
  if (a.sensor && artSensor.has) { const tl = artHold(a.target).tilt; a.tiltNow = tl; a.tiltPeak = Math.max(tl, (a.tiltPeak || 0) - dt * 20);   // a short grace: levelling just as the drag starts still counts
    if (a.ph !== 'pull' && a.pour) { a.tiltT += dt; if (tl >= ART_TIP[0] && tl <= ART_TIP[1]) a.tiltGood += dt; } }
  if (a.needLift && !(a.pour && !a.high)) a.needLift = false;
  const pressed = !!a.pour && !a.needLift, close = pressed && !a.high, was = a.prevDown; a.prevDown = a.ph === 'base' ? pressed : close;
  const now = a.prevDown, went = !was && now, left = was && !now;
  let msg = ART_STEPS[a.target][a.ph === 'base' ? 0 : a.ph === 'draw' ? 1 : 2];
  if (a.ph === 'base') {
    if (pressed) { a.fill = Math.min(0.8, a.fill + dt * 0.17); a.base = Math.min(1, a.fill / 0.5); }
    if (pressed) msg = a.fill < ART_BASE[0] ? 'Keep holding: the base is filling…' : a.fill <= ART_BASE[1] ? 'Let go now!' : 'Let go!';
    if ((left && a.fill >= 0.12) || a.fill >= 0.8) { a.baseRel = a.fill; artPhase('draw'); }
  } else if (a.ph === 'draw') {
    if (close) a.fill = Math.min(0.94, a.fill + dt * 0.1);
    if (a.target === 'heart') {
      if (went || (close && !a.holdAt)) a.holdAt = { x: a.sx, y: a.sy };
      if (close && a.hold >= 0.4 && a.holdAt.x - a.sx > 0.1) {        // dragging left while still pouring: that's the pull
        const st = a.holdAt; artPhase('pull'); a.needLift = false; a.pullStart = st; a.prevDown = true; a.tilt0 = a.sensor ? a.tiltPeak : null;
      } else {
        if (close) { a.hold += dt; msg = a.hold < 1 ? 'Keep holding…' : a.hold <= 2.6 ? 'Ring is green: drag to the left!' : 'Drag to the left now!'; }
        if ((left && a.hold > 0.25) || a.hold > 4) artPhase('pull');
      }
    } else if (a.target === 'tulip') {
      a.beatT += dt;
      if (a.beatT > 0 && close) { a.beatDown += dt; if (a.beatDown >= 0.22 && !a.beatHit) { a.beatHit = true; a.hits++; SFX.play('tap'); } }
      if (a.beatT >= 1.3) { a.beat++; a.beatT = 0; a.beatHit = false; a.beatDown = 0; if (a.beat >= 3) artPhase('pull'); }
      msg = a.beatT < 0 ? 'Get ready: press each dot when it glows' : a.beatHit ? 'Nice. Lift and wait for the next dot.' : `Press dot ${a.beat + 1} now`;
    } else {
      if (close) {
        a.laneT += dt;
        const w = a.sy;                                            // the rosetta is poured sideways: wiggle up and down
        if (a.flipX == null) a.flipX = w;
        const d = Math.sign(w - a.flipX);
        if (d && d !== a.dirX && Math.abs(w - a.flipX) >= 0.06) { if (a.dirX) { a.leaves++; SFX.play('tap'); } a.dirX = d; a.flipX = w; }
        else if (d === a.dirX && Math.abs(w - a.flipX) > 0) a.flipX = d > 0 ? Math.max(a.flipX, w) : Math.min(a.flipX, w);
        msg = a.leaves < 3 ? 'Swipe up and down…' : `Leaves: ${a.leaves}. Keep going…`;
      }
      if (a.laneT >= 4.2 || a.leaves >= 12) artPhase('pull');
    }
    if (!close) { a.idle += dt; if (a.idle > 7) artPhase('pull'); } else a.idle = 0;
  } else if (a.ph === 'pull') {
    const hrt = a.target === 'heart';
    if (went) { a.pullStart = { x: a.sx, y: a.sy }; a.tilt0 = a.sensor ? a.tiltPeak : null; }
    if (a.pullStart && (left || (close && a.pullStart.x - a.sx > (hrt ? 0.55 : 0.6)))) artPull({ x: a.sx, y: a.sy });
    if (close) a.fill = Math.min(1, a.fill + dt * 0.25);
    if (close) msg = a.pullStart && a.pullStart.x - a.sx > 0.2 ? `The ${LATTE_ART[a.target].name.toLowerCase()} is forming… keep going left${a.sensor ? ' and level the phone' : ''}` : a.sensor ? 'Drag to the left and level the phone…' : 'Drag to the left…';
    if (a.pullTries && !a.pullRes) msg = hrt ? 'Drag further to the left, along the arrow.' : 'Swipe further to the left, all the way along the arrow.';
    if (a.pullRes || a.phT > 8) { artFinish(); return; }
  }
  if (msg !== a.stepShown) { a.stepShown = msg; const t = $('artStep'); if (t) t.textContent = msg; }
  const fb = $('artFillBar'); if (fb) fb.style.width = (a.fill * 100).toFixed(0) + '%';
}
function artPhase(p) { const a = art; a.ph = p; a.phT = 0; a.idle = 0; a.pullStart = null; a.needLift = !!a.pour && !a.high && p !== 'pull'; a.prevDown = false; }   // every art can keep holding into the pull, like the heart
function artTiltPull(a) { if (!a.sensor || !artSensor.has) return null; const t1 = artHold(a.target).tilt; return { t0: a.tilt0 == null ? t1 : a.tilt0, t1 }; }
function artPull(e) {
  const a = art, s = a.pullStart; a.pullStart = null;
  if (a.target === 'heart') {                                  // the heart is poured sideways: the pull goes to the left
    const dl = s.x - e.x, dy = e.y - s.y, need = 0.12;
    if (dl < need) { a.pullTries++; if (a.pullTries < 3) return; }
    a.pullRes = { ok: dl >= need, ang: Math.atan2(dy, Math.max(0.01, dl)), off: (s.y + e.y) / 2, len: dl, tl: artTiltPull(a) };
    return;
  }
  const dx = e.y - s.y, dy = s.x - e.x;                         // sideways too: the pull runs right to left
  if (dy < 0.3) { a.pullTries++; if (a.pullTries < 3) return; }
  a.pullRes = { ok: dy >= 0.3, ang: Math.atan2(dx, Math.max(0.01, dy)), off: (s.y + e.y) / 2, len: dy, tl: artTiltPull(a) };
}
function artDraw() {
  const a = art, cv = a.cv, x = cv.getContext && cv.getContext('2d'), N = ART_N, g = artGeo(); if (!x) return;
  x.clearRect(0, 0, g.w, g.h);
  // saucer and cup rim
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(g.cx, g.cy, g.R * 1.32, 0, 7); x.fill();
  const CL = gpCupLook();                                   // the latte cup you serve in (cup.js)
  x.fillStyle = CL.body; x.beginPath(); x.arc(g.cx, g.cy, g.R * 1.1, 0, 7); x.fill();
  x.strokeStyle = CL.rim; x.lineWidth = g.R * (CL.gold ? 0.05 : 0.03); x.stroke();
  // the handle: left while you pour; when the art is revealed the cup turns to serve, art upright and handle on the right
  const turnE = a.final ? (a.reveal == null ? 1 : a.reveal) : 0, phi = Math.PI * (1 - turnE);
  x.fillStyle = CL.body; x.beginPath(); x.ellipse(g.cx + Math.cos(phi) * g.R * 1.22, g.cy + Math.sin(phi) * g.R * 1.22, g.R * 0.16, g.R * 0.3, phi, 0, 7); x.fill(); x.stroke();
  // the drink surface: crema, then the milk shapes you have poured so far (or the final art)
  const lvl = 0.55 + a.fill * 0.45, sr = g.R * (0.78 + lvl * 0.22);
  x.save(); x.beginPath(); x.arc(g.cx, g.cy, sr, 0, 7); x.clip();
  const cg = x.createRadialGradient(g.cx, g.cy, sr * 0.2, g.cx, g.cy, sr);
  const b0 = a.base; cg.addColorStop(0, `rgb(${110 + b0 * 40},${62 + b0 * 30},${34 + b0 * 22})`); cg.addColorStop(0.75, `rgb(${128 + b0 * 30},${76 + b0 * 24},${40 + b0 * 18})`); cg.addColorStop(1, '#c49a6c');
  x.fillStyle = cg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  const gr = x.createLinearGradient(g.cx - a.slosh[0] * sr, g.cy - a.slosh[1] * sr, g.cx + a.slosh[0] * sr, g.cy + a.slosh[1] * sr);
  gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0.1)');
  x.fillStyle = gr; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  if (a.sensor && !a.final && a.base > 0.05) {             // milk pooling on the low side of the tipped cup
    const m = Math.hypot(a.slosh[0], a.slosh[1]); if (m > 0.05) { const px = g.cx + a.slosh[0] / m * sr * 0.55, py = g.cy + a.slosh[1] / m * sr * 0.55;
      const pg = x.createRadialGradient(px, py, 0, px, py, sr * 0.7); pg.addColorStop(0, `rgba(235,210,175,${Math.min(0.35, m * 0.5) * a.base})`); pg.addColorStop(1, 'rgba(235,210,175,0)'); x.fillStyle = pg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2); } }
  const ox = a.slosh[0] * g.R * 0.13, oy = a.slosh[1] * g.R * 0.13;
  x.save(); x.translate(ox, oy);
  if (turnE) { x.translate(g.cx, g.cy); x.rotate(-Math.PI / 2 * turnE); x.translate(-g.cx, -g.cy); }
  if (a.final) artPaint(x, g, a.final, a.reveal == null ? 1 : a.reveal);
  if (!a.final || a.reveal < 1) { x.globalAlpha = a.final ? 1 - a.reveal : 1; artLive(x, g, a); x.globalAlpha = 1; }
  x.restore();
  if (a.ghost && !a.final) {
    if (!a.ghostCv) { const gc = a.ghostCv = document.createElement('canvas'); gc.width = gc.height = N; const gx = gc.getContext('2d'), im = gx.createImageData(N, N);
      for (let i = 0; i < N * N; i++) { const e = a.tpl[i] && !(a.tpl[i - 1] && a.tpl[i + 1] && a.tpl[i - N] && a.tpl[i + N]); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = e ? 230 : a.tpl[i] ? 40 : 0; }
      gx.putImageData(im, 0, 0); }
    x.globalAlpha = 0.5; x.imageSmoothingEnabled = true; x.drawImage(a.ghostCv, g.cx - g.R, g.cy - g.R, g.R * 2, g.R * 2); x.globalAlpha = 1; }
  if (a.settle > 0) { x.strokeStyle = `rgba(255,255,255,${a.settle * 0.5})`; x.lineWidth = 3; x.beginPath(); x.arc(g.cx, g.cy, sr * (1 - a.settle * 0.3), 0, 7); x.stroke(); }
  x.restore();
  if (a.sensor && !a.final && a.tiltNow != null) {           // a level gauge: tip while pouring, level during the drag
    const R = g.R, yb = g.cy - R * 1.5, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.07, lo = -10, hi = 45, X = d => bx + bw * clamp((d - lo) / (hi - lo), 0, 1);
    const lev = a.ph === 'pull', z = lev ? [-ART_LEVEL, ART_LEVEL] : ART_TIP, ok = a.tiltNow >= z[0] && a.tiltNow <= z[1];
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh);
    x.fillStyle = '#3fd0a0'; x.fillRect(X(z[0]), yb, X(z[1]) - X(z[0]), bh);
    x.fillStyle = ok ? '#3fd0a0' : '#ffd27a'; x.beginPath(); x.arc(X(a.tiltNow), yb + bh / 2, bh * 1.1, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
    x.font = `${Math.round(R * 0.1)}px sans-serif`; x.textAlign = 'center'; x.fillStyle = ok ? '#a8f0d4' : '#fff6e6';
    x.fillText(lev ? (ok ? 'Level ✓' : 'Level the phone as you drag') : ok ? 'Cup tipped ✓' : 'Tip the phone: right side down', g.cx, yb - bh * 0.9); x.textAlign = 'start';
  }
  if (a.ph === 'base' && !a.final) {                          // where to let go of the base, under the cup
    const R = g.R, yb = g.cy + R * 1.45, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.09;
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh);
    x.fillStyle = '#3fd0a0'; x.fillRect(bx + bw * ART_BASE[0] / 0.8, yb, bw * (ART_BASE[1] - ART_BASE[0]) / 0.8, bh);
    x.fillStyle = '#fff'; x.fillRect(bx + bw * a.fill / 0.8 - 3, yb - bh * 0.5, 6, bh * 2);
    x.font = `${Math.round(R * 0.11)}px sans-serif`; x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.fillText('Let go in the green zone', g.cx, yb + bh * 2.6); x.textAlign = 'start';
  }
  // the pitcher: spout at the "nail tip", hand below
  if (a.px != null && !a.final) {
    const sx = a.px, sy = a.py, k = g.R / 150, hi = a.ph === 'base' || a.high, lift = a.pour ? (hi ? 1.35 : 0.85) : 1.1;
    const tx = sx + 34 * k * lift, ty = sy - 78 * k * lift;          // the spout sits above and to the right; milk falls to your fingertip
    if (a.pour) {                                              // the milk stream and its splash
      const wdt = (hi ? 6 : 11) * k, tt = a.t;
      x.save(); x.lineCap = 'round';
      if (hi) { x.fillStyle = 'rgba(230,200,160,0.35)'; x.beginPath(); x.arc(sx, sy, g.R * (0.16 + 0.04 * Math.sin(tt * 9)), 0, 7); x.fill(); }
      for (let i = 0; i < 3; i++) { const ph = (tt * 1.6 + i / 3) % 1; x.strokeStyle = `rgba(255,250,240,${0.55 * (1 - ph)})`; x.lineWidth = 2 * k; x.beginPath(); x.arc(sx, sy, g.R * (0.05 + ph * (hi ? 0.2 : 0.12)), 0, 7); x.stroke(); }
      const sg = x.createLinearGradient(tx, ty, sx, sy); sg.addColorStop(0, 'rgba(255,252,245,0.85)'); sg.addColorStop(1, 'rgba(255,252,245,1)');
      x.strokeStyle = sg; x.lineWidth = wdt; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(sx + 4 * k, ty + 20 * k, sx, sy); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = wdt * 0.3; x.beginPath(); x.moveTo(tx - 2 * k, ty + 2 * k); x.quadraticCurveTo(sx + 2 * k, ty + 22 * k, sx - wdt * 0.15, sy); x.stroke();
      x.restore(); gpSparks(x, sx, sy, k, tt);             // trophy pitcher sparks (cup.js)
    }
    x.save(); x.translate(tx, ty); x.rotate(0.15); x.scale(1.25, 1.25); x.globalAlpha = a.pour ? (a.ph === 'base' ? 0.95 : 0.7) : 0.45;
    const TP = gpPitcher(), pt = TP ? 2 : tier('pitcher'), PC = TP ? TP.pc : [['#f4f7f9', '#c9d1d6', '#9aa4ab', '#7d878e'], ['#55545c', '#2b2a30', '#141317', '#0d0c10'], ['#f2b493', '#c97a53', '#8a4529', '#6e3820']][pt];
    const pg = x.createLinearGradient(8 * k, 0, 52 * k, 0); pg.addColorStop(0, PC[0]); pg.addColorStop(0.5, PC[1]); pg.addColorStop(1, PC[2]);
    x.fillStyle = pg; x.strokeStyle = PC[3]; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10 * k, 2 * k, 14 * k, 10 * k); x.lineTo(46 * k, 10 * k); x.lineTo(50 * k, 62 * k); x.quadraticCurveTo(32 * k, 68 * k, 12 * k, 62 * k); x.lineTo(14 * k, 18 * k); x.quadraticCurveTo(6 * k, 8 * k, 0, 0); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(46 * k, 20 * k); x.quadraticCurveTo(64 * k, 24 * k, 60 * k, 44 * k); x.quadraticCurveTo(56 * k, 52 * k, 49 * k, 50 * k); x.lineWidth = 5 * k; x.strokeStyle = PC[2]; x.stroke();
    if (pt) { x.fillStyle = TP ? TP.ink : pt === 2 ? '#5a2a14' : '#e8d8c0'; x.font = `800 ${Math.round(7 * k)}px sans-serif`; x.fillText(TP ? TP.short : 'CIGNETTA', 17 * k, 40 * k); }
    x.restore(); x.globalAlpha = 1;
    x.fillStyle = 'rgba(42,163,146,0.9)'; x.beginPath(); x.arc(sx, sy, 4 * k + 2, 0, 7); x.fill();
  }
}
function artFinish() {
  const a = art; if (!a || a.stage !== 'pour') return;
  a.stage = 'reveal'; cancelAnimationFrame(a.raf); if (a.h) { a.h.stop(); a.h = null; }
  const res = artScore(a); a.res = res; a.final = res.spec; a.reveal = 0;
  SFX.play(res.score >= 0.7 ? 'sparkle' : 'glass');
  const t0 = performance.now();
  const anim = now => { if (!art || art !== a) return; a.reveal = Math.min(1, (now - t0) / 800); artDraw(); if (a.reveal < 1) a.raf = requestAnimationFrame(anim); else artResult(); };
  if (window.__bcNoRaf || !a.cv.getContext) { a.reveal = 1; artResult(); } else a.raf = requestAnimationFrame(anim);
}
function artResult() {
  const a = art; if (!a) return; a.stage = 'done'; const res = a.res, el = $('artBox');
  let pic = ''; try { artDraw(); pic = a.cv.getContext && a.cv.getContext('2d') ? a.cv.toDataURL('image/png') : ''; } catch (e) {}
  const name = res.art ? LATTE_ART[res.pattern].name : res.spec.kind === 'sunk' ? 'No art' : `${LATTE_ART[res.pattern].name} that didn't form`;
  el.innerHTML = `<div class="artCard">${pic ? `<img class="artPic" src="${pic}" alt="Your latte art">` : ''}
    <h2>${name} ${res.art ? Math.round(res.score * 100) + '%' : ''}</h2>
    <p>${res.why}${res.art && !a.need && !a.practice ? ' Extra tip when you serve it.' : ''}</p>
    <button class="big" id="artOk">Done</button><button class="ghost" id="artAgain">Pour again</button></div>`;
  $('artOk').onclick = () => artClose(res.art ? res : null, false);
  $('artAgain').onclick = async () => { a.fill = 0; a.base = 0; a.fullAt = null; a.final = null; a.reveal = null; a.el = null; artStart(); };
}
// ---------- drawing the milk ----------
const ART_WHITE = '#fdf8ee';
function artLiveSpec(a) {
  if (a.target === 'heart') return a.hold > 0.05 ? { kind: 'heart', cx: 0, cy: 0, size: clamp(0.18 + a.hold * 0.2, 0.18, 0.62), pull: false } : null;
  if (a.target === 'tulip') return a.hits ? { kind: 'tulip', cx: 0, cy: 0, size: 0.55, layers: a.hits, pull: false, rot: Math.PI / 2 } : null;
  return a.leaves ? { kind: 'rosetta', cx: 0, cy: 0, size: 0.42, leaves: Math.max(2, a.leaves), pull: false, rot: Math.PI / 2 } : null;
}
function artLive(x, g, a) {
  const R = g.R, t = a.t;
  let sp = artLiveSpec(a);
  if (a.target === 'heart' && a.ph === 'pull' && a.pullStart && a.pour && sp) {   // the drag pulls the white into a heart, right to left
    const p = clamp((a.pullStart.x - a.sx) / 0.55, 0, 1);
    sp = Object.assign({}, sp, { morph: p, rot: Math.PI / 2, pull: p > 0.5, trail: p });
  } else if (a.ph === 'pull' && a.pullStart && a.pour && sp) {   // tulip and rosetta: the pull-through follows the drag, right to left
    const p = clamp((a.pullStart.x - a.sx) / 0.6, 0, 1);
    sp = Object.assign({}, sp, { pull: p > 0.5, trail: p });
  }
  if (sp) artPaint(x, g, sp, 1);
  x.save(); x.lineCap = 'round';
  if (a.ph === 'draw' && a.target === 'heart') {           // a ring that fills while you hold
    const f = clamp(a.hold / 1.4, 0, 1), good = a.hold >= 1 && a.hold <= 2.6;
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = R * 0.04; x.beginPath(); x.arc(g.cx, g.cy, R * 0.8, 0, 7); x.stroke();
    x.strokeStyle = good ? '#3fd0a0' : a.hold > 2.6 ? '#f0a040' : '#fff'; x.beginPath(); x.arc(g.cx, g.cy, R * 0.8, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); x.stroke();
    if (a.hold < 0.05) { x.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(t * 5)})`; x.beginPath(); x.arc(g.cx, g.cy, R * 0.1, 0, 7); x.fill(); }
  }
  const turn = a.target !== 'heart' && a.ph === 'draw';     // tulip and rosetta guides are drawn sideways too
  if (turn) { x.save(); x.translate(g.cx, g.cy); x.rotate(Math.PI / 2); x.translate(-g.cx, -g.cy); }
  if (a.ph === 'draw' && a.target === 'tulip') {           // three dots, left to right once turned
    for (let i = 0; i < 3; i++) { const cy = g.cy + R * (0.38 - i * 0.38), on = i === a.beat && a.beatT >= 0, done = i < a.beat;
      x.strokeStyle = done ? '#3fd0a0' : on ? '#fff' : 'rgba(255,255,255,0.35)'; x.lineWidth = R * 0.03;
      x.beginPath(); x.arc(g.cx, cy, R * (on ? 0.14 + 0.03 * Math.sin(t * 10) : 0.12), 0, 7); x.stroke();
      if (on && !a.beatHit) { x.fillStyle = 'rgba(255,255,255,0.25)'; x.fill(); } }
  }
  if (a.ph === 'draw' && a.target === 'rosetta') {         // a lane to swipe across while the guide moves up
    const y = g.cy + R * (0.5 - clamp(a.laneT / 4.2, 0, 1) * 1.0);
    x.setLineDash([R * 0.04, R * 0.04]); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = R * 0.015;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(g.cx + s * R * 0.24, g.cy + R * 0.55); x.lineTo(g.cx + s * R * 0.24, g.cy - R * 0.55); x.stroke(); }
    x.setLineDash([]); x.strokeStyle = '#fff'; x.lineWidth = R * 0.03; x.beginPath(); x.moveTo(g.cx - R * 0.3, y); x.lineTo(g.cx + R * 0.3, y); x.stroke();
    x.fillStyle = '#fff'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(g.cx + s * R * 0.36, y); x.lineTo(g.cx + s * R * 0.3, y - R * 0.05); x.lineTo(g.cx + s * R * 0.3, y + R * 0.05); x.fill(); }
  }
  if (turn) x.restore();
  if (a.ph === 'pull' || (a.ph === 'draw' && a.target === 'heart' && a.hold >= 1)) {   // a glowing arrow to follow
    const gl = 0.55 + 0.4 * Math.sin(t * 6), c = `rgba(120,240,200,${gl})`; x.strokeStyle = c; x.fillStyle = c; x.lineWidth = R * 0.05;
    x.save(); x.translate(g.cx, g.cy); x.rotate(Math.PI / 2);
    x.beginPath(); x.moveTo(0, -R * 0.62); x.lineTo(0, R * 0.62); x.stroke();
    x.beginPath(); x.moveTo(0, R * 0.78); x.lineTo(-R * 0.1, R * 0.6); x.lineTo(R * 0.1, R * 0.6); x.fill(); x.restore();
  }
  x.restore();
}
// a short looping demo of each art's three steps
function artDemo(cv, k) {
  if (!cv || !cv.getContext) return; const x = cv.getContext('2d'); if (!x) return;
  const g = { w: 220, h: 220, R: 92, cx: 110, cy: 110 }, T = 7, t0 = performance.now();
  const loop = now => {
    if (!cv.isConnected) return; const t = ((now - t0) / 1000) % T;
    x.clearRect(0, 0, 220, 220); x.fillStyle = '#fbf8f2'; x.beginPath(); x.arc(110, 110, 104, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(110, 110, 92, 0, 7); x.clip();
    const b = clamp(t / 2, 0, 1), cg = x.createRadialGradient(110, 110, 20, 110, 110, 92);
    cg.addColorStop(0, `rgb(${110 + b * 40},${62 + b * 30},${34 + b * 22})`); cg.addColorStop(1, '#c49a6c'); x.fillStyle = cg; x.fillRect(0, 0, 220, 220);
    let fx = 110, fy = 110, label = '1. Hold for the base', down = true;
    const d = clamp((t - 2) / 2.5, 0, 1);
    if (t >= 2 && t < 4.5) {
      label = k === 'heart' ? '2. Hold until the ring fills' : k === 'tulip' ? '2. Press each dot' : '2. Swipe up and down';
      if (k === 'heart') artPaint(x, g, { kind: 'heart', cx: 0, cy: 0, size: 0.18 + d * 0.38, pull: false }, 1);
      if (k === 'tulip') { const n = Math.min(3, Math.floor(d * 3.3)); if (n) artPaint(x, g, { kind: 'tulip', cx: 0, cy: 0, size: 0.55, layers: n, pull: false, rot: Math.PI / 2 }, 1); fy = 110 + 92 * (0.38 - Math.min(2, Math.floor(d * 3)) * 0.38); down = (d * 3) % 1 < 0.6; }
      if (k === 'rosetta') { const n = Math.floor(d * 11); if (n > 1) artPaint(x, g, { kind: 'rosetta', cx: 0, cy: 0, size: 0.42, leaves: n, pull: false, rot: Math.PI / 2 }, 1); fx = 110 + Math.sin(t * 12) * 20; fy = 110 + 92 * (0.5 - d); }
    } else if (t >= 4.5 && t < 5.5) {
      label = k === 'heart' ? '3. Drag right to left' : '3. Swipe right to left'; const p = t - 4.5;
      const sp = k === 'heart' ? { kind: 'heart', size: 0.56 } : k === 'tulip' ? { kind: 'tulip', size: 0.55, layers: 3 } : { kind: 'rosetta', size: 0.42, leaves: 11 };
      if (k === 'heart') { Object.assign(sp, { morph: p, rot: Math.PI / 2, trail: p, pull: p > 0.5 }); fy = 110; fx = 140 - p * 100; } else { Object.assign(sp, { pull: p > 0.5, trail: p, rot: Math.PI / 2 }); }
      artPaint(x, g, Object.assign({ cx: 0, cy: 0 }, sp), 1); if (k !== 'heart') fy = 110 - 57 + p * 114;
    } else if (t >= 5.5) {
      label = 'Done'; down = false;
      const sp = k === 'heart' ? { kind: 'heart', size: 0.56 } : k === 'tulip' ? { kind: 'tulip', size: 0.55, layers: 3 } : { kind: 'rosetta', size: 0.42, leaves: 11 };
      artPaint(x, g, Object.assign({ cx: 0, cy: 0, pull: true, rot: Math.PI / 2 }, sp), clamp((t - 5.5) / 0.4, 0, 1));
    }
    x.restore();
    if (k !== 'heart' && t >= 2) { const ox = fx - 110, oy = fy - 110; fx = 110 - oy; fy = 110 + ox; }   // the finger path turned sideways too
    if (down && t < 5.5) { x.fillStyle = 'rgba(42,163,146,0.95)'; x.beginPath(); x.arc(fx, fy, 9, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 196, 220, 24); x.fillStyle = '#fff'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.fillText(label, 110, 213);
    requestAnimationFrame(loop);
  };
  if (!window.__bcNoRaf) requestAnimationFrame(loop);
}
// a clean standard latte art, bent by the mistakes in the spec
function artPaint(x, g, sp, p) {
  const R = g.R, X = g.cx + sp.cx * R, Y = g.cy + sp.cy * R; p = clamp(p, 0, 1);
  x.save(); x.globalAlpha = p; x.translate(X, Y); x.rotate(sp.rot || 0); const sc = 0.9 + 0.1 * p; x.scale(sc, sc);
  x.fillStyle = ART_WHITE; x.strokeStyle = ART_WHITE; x.shadowColor = 'rgba(255,248,235,0.7)'; x.shadowBlur = R * 0.04; x.lineCap = 'round';
  const lop = sp.lop || 0, L = u => u < 0 ? u * (1 + lop) : u * (1 - lop);
  // a heart path (lobes up, tip down in the art's own upright frame); round = not pulled through yet, so an oval
  const heartPath = (S, oy, round, rev) => { const m = sp.morph == null ? (round ? 0 : 1) : sp.morph;
    for (let j = 0; j <= 64; j++) { const i = rev ? 64 - j : j, t = i / 64 * Math.PI * 2;
      let hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      hx = 15 * Math.sin(t) * (1 - m) + hx * m; hy = (-15 * Math.cos(t) + 2) * (1 - m) + hy * m;
      const px = L(hx) * S / 16, py = hy * S / 16 + oy; j ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); };
  const heart = (S, oy, round) => { x.beginPath(); heartPath(S, oy, round); x.fill(); };
  const band = (So, oyo, Si, oyi, round) => { x.beginPath(); heartPath(So, oyo, round); heartPath(Si, oyi, round, true); x.fill('evenodd'); };
  const S = sp.size * R, tr = sp.trail == null ? 0 : sp.trail;   // the pull-through line shows only while you drag
  if (sp.kind === 'sunk') {
    x.globalAlpha = p * 0.28; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(Math.sin(i * 2.3) * R * 0.35, Math.cos(i * 1.9) * R * 0.3, R * (0.07 + (i % 3) * 0.035), 0, 7); x.fill(); }
  } else if (sp.kind === 'heart') {          // one full, solid heart
    heart(S, -S * 0.12, !sp.pull);
    if (tr > 0 && tr < 1) { x.shadowBlur = 0; x.lineWidth = R * 0.018; x.globalAlpha = p * (1 - tr) * 0.8; x.beginPath(); x.moveTo(0, -S * 0.62); x.lineTo(0, -S * 0.62 + S * 1.6 * tr); x.stroke(); }
  } else if (sp.kind === 'tulip') {          // a small heart on top, then a heart wrapped by stacked layers below it
    const n = Math.max(1, sp.layers), round = !sp.pull;
    heart(S * 0.4, -S * 0.12, round);
    if (n >= 2) band(S * 0.7, S * 0.1, S * 0.53, -S * 0.04, round);
    if (n >= 3) { band(S * 1.02, S * 0.34, S * 0.84, S * 0.18, round); heart(S * 0.34, -S * 1.12, round); }
    if (tr > 0 && tr < 1) { x.shadowBlur = 0; x.lineWidth = R * 0.016; x.globalAlpha = p * (1 - tr) * 0.8; x.beginPath(); x.moveTo(0, -S * 1.15); x.lineTo(0, -S * 1.15 + S * 2.3 * tr); x.stroke(); }
  } else if (sp.kind === 'rosetta') {        // a fern: a centre stem with paired leaves that widen toward the base
    const n = Math.max(2, Math.round(Math.min(sp.leaves, 12) * 0.75)), joined = !!sp.pull || tr > 0.5, gap = joined ? 0 : R * 0.035;
    const top = -S * 1.3, bot = S * 1.1;
    for (let i = 0; i < n; i++) { const t = n === 1 ? 1 : i / (n - 1), yy = top + S * 0.16 + t * (bot - top - S * 0.5), w = S * (0.22 + 1.05 * Math.pow(t, 0.9));
      x.lineWidth = R * (0.03 + 0.03 * t);
      for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(L(sd * w), yy - w * 0.42); x.quadraticCurveTo(L(sd * w * 0.35), yy + w * 0.22, sd * gap, yy + w * 0.36); x.stroke(); } }
    if (joined) { x.shadowBlur = 0; x.lineWidth = R * 0.022; x.beginPath(); x.moveTo(0, top); x.lineTo(0, bot); x.stroke();   // the stem, pointed at both ends
      x.beginPath(); x.moveTo(0, top - S * 0.08); x.quadraticCurveTo(S * 0.06, top + S * 0.06, 0, top + S * 0.16); x.quadraticCurveTo(-S * 0.06, top + S * 0.06, 0, top - S * 0.08); x.fill(); }
  }
  x.restore();
}
// a pixel mask of the clean art: upright (as served) or turned right (as poured: top to the right, tip to the left)
function artTemplate(k, upright) {
  const N = ART_N, m = new Uint8Array(N * N);
  const H = (u, v, cy, s) => { const X = u / s, Y = -(v - cy) / s; return Math.pow(X * X + Y * Y - 1, 3) - X * X * Y * Y * Y <= 0; };   // heart: lobes up
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const sx = (x / (N - 1)) * 2 - 1, sy = (y / (N - 1)) * 2 - 1, u = upright ? sx : sy, v = upright ? sy : -sx; let on = false;
    if (k === 'heart') on = H(u, v, -0.02, 0.6);
    else if (k === 'tulip') on = H(u, v, -0.58, 0.18) || H(u, v, 0.0, 0.22) || (H(u, v, 0.14, 0.38) && !H(u, v, 0.06, 0.29)) || (H(u, v, 0.3, 0.55) && !H(u, v, 0.2, 0.45));
    else if (k === 'rosetta') { const t = clamp((v + 0.62) / 1.18, 0, 1), w = 0.12 + 0.5 * Math.pow(t, 0.9);
      on = (Math.abs(u) < 0.035 && v > -0.7 && v < 0.62) || (v > -0.62 && v < 0.58 && Math.abs(u) < w && Math.sin((v + Math.abs(u) * 0.75) * 24) > -0.15); }
    m[y * N + x] = on ? 1 : 0;
  }
  return m;
}
// Judge the three steps and turn them into a clean standard art; only clearly wrong moves show.
function artScore(a) {
  const k = a.target, flaws = [], easy = mode() === 'easy' || G.tutorial;
  const sunk = why => ({ pattern: k, score: 0.1, art: false, spec: { kind: 'sunk', cx: 0, cy: 0, size: 0.4 }, why });
  if (k === 'heart' && a.hold < 0.25) return sunk('You never held the close pour, so no white showed. Press and hold in the middle after the base.');
  if (k === 'tulip' && !a.hits) return sunk('No dots pressed, so no white showed. Press each dot as it glows.');
  if (k === 'rosetta' && a.leaves < 2) return sunk('No up-and-down swipes, so no leaves formed. Hold and swipe up and down.');
  let size = 0.45, layers = 0, leaves = 0, rot = 0, lop = 0, cx = 0, bonus0 = 0;
  const br = a.baseRel == null ? 0.5 : a.baseRel;
  if (br < ART_BASE[0] - 0.06) flaws.push([0.88, 'The base was thin, so the art came out small. Let go in the green zone.']);
  if (br > ART_BASE[1] + 0.06) flaws.push([0.88, 'The base was too full, so the art had little room. Let go a bit sooner.']);
  const bs = br < ART_BASE[0] - 0.06 || br > ART_BASE[1] + 0.06 ? 0.85 : 1;
  if (k === 'heart') { size = clamp(0.18 + a.hold * 0.2, 0.3, 0.62) * bs; if (a.hold < 0.8) flaws.push([0.8, 'Small heart: hold until the ring turns green.']); if (a.hold > 3) flaws.push([0.85, 'It spread to the rim: let go when the ring turns green.']); }
  if (k === 'tulip') { layers = a.hits; size = 0.55 * bs; if (layers < 3) flaws.push([layers === 2 ? 0.8 : 0.6, `Only ${layers} layer${layers > 1 ? 's' : ''}: press all three dots as they glow.`]); }
  if (k === 'rosetta') { leaves = Math.min(12, a.leaves); size = 0.42 * bs; if (leaves < 6) flaws.push([0.55 + 0.05 * leaves, `Only ${leaves} leaves: keep swiping up and down while the guide moves right.`]); }
  const P = a.pullRes, pull = !!(P && P.ok);
  const side = Math.PI / 2;                                // all three are drawn sideways, tip to the left
  rot = side;
  if (!pull) flaws.push([0.55, k === 'rosetta' ? 'No pull-through, so the leaves never joined. Swipe right to left along the arrow at the end.' : k === 'heart' ? 'No drag to the left, so it stayed a round blob. Keep holding and drag left at the end.' : 'No pull-through, so it stayed a round blob. Swipe right to left along the arrow at the end.']);
  else if (k === 'heart') {
    const deg = Math.abs(P.ang) * 180 / Math.PI;
    if (deg > 35) { rot = side - P.ang * 0.5; lop = clamp((deg - 35) / 40, 0.1, 0.3); flaws.push([0.88, 'Your drag went off at a slant, so the heart came out lopsided. Drag straight to the left.']); }
    else if (Math.abs(P.off) > 0.35) { lop = 0.15; flaws.push([0.9, 'Your drag missed the middle, so one side is bigger. Drag left through the centre.']); }
    if (P.len < 0.25) flaws.push([0.94, 'Short drag: pull a little further to the left.']);
  } else {
    const deg = Math.abs(P.ang) * 180 / Math.PI;
    if (deg > 22) { rot = side + P.ang * 0.6; lop = clamp((deg - 22) / 40, 0.1, 0.35); flaws.push([0.85, `Your swipe went off at an angle, so the ${LATTE_ART[k].name.toLowerCase()} came out lopsided. Follow the arrow straight to the left.`]); }
    else if (Math.abs(P.off) > 0.28) { lop = clamp((Math.abs(P.off) - 0.28) / 0.4 + 0.1, 0.1, 0.3); flaws.push([0.88, 'Your swipe missed the middle, so one side is bigger. Swipe left through the centre.']); }
    if (P.len < 0.5) flaws.push([0.92, 'Short pull: swipe the whole length of the arrow.']);
  }
  let bonus = bonus0 + (a.knocks > 0 ? 0.02 : 0) + (gpPitcher() ? 2 : tier('pitcher')) * 0.02;   // a trophy pitcher pours like the best pitcher
  if (a.sensor && a.tiltT > 0.8) {                         // the tilt: tipped while pouring, levelled during the drag
    const fr = a.tiltGood / a.tiltT, tl = pull && P.tl;
    if (fr < 0.35) { size *= 0.82; flaws.push([0.78, 'The cup stayed level while you poured, so the milk never pooled and the art came out thin. Tip the phone toward the pitcher (right side down) as you pour.']); }
    else if (tl && tl.t0 < ART_LEVEL) { size *= 1.18; lop = Math.max(lop, 0.1); } if (fr >= 0.35 && tl && tl.t0 < ART_LEVEL) flaws.push([0.85, 'You levelled the cup before the drag, so the art spread flat. Keep it tipped until you drag, then level it as you drag left.']);
    else if (tl && tl.t1 > Math.max(ART_LEVEL, tl.t0 * 0.5)) { cx = clamp(0.15 + tl.t1 / 60, 0.22, 0.36); lop = Math.max(lop, 0.22); flaws.push([0.74, 'The cup was still tipped when the drag ended, so the art slid to one side. Bring the phone back to level as you drag left.']); }
    else if (tl) bonus += 0.03;
  }
  let score = 1; for (const f of flaws) score *= f[0];
  score = clamp(score + bonus, 0.1, 1);
  const worst = flaws.slice().sort((p, q) => p[0] - q[0])[0];
  return { pattern: k, score, art: true, poured: true, why: worst ? worst[1] : score >= 0.9 ? 'Beautiful pour.' : 'Nice pour.',
    spec: { kind: k, cx, cy: 0, size, rot, lop, layers, leaves, pull } };
}
function artClose(res, skipped) {
  const a = art; if (!a) return;
  if (a.raf) cancelAnimationFrame(a.raf); if (a.h) a.h.stop();
  $('artBox').hidden = true; G.artOpen = false; art = null;
  if (res && res.art && res.spec && !skipped) {                 // best pour of each art, for the brag card
    const B = S.stats.artBest = S.stats.artBest || {}, k = res.pattern, sp = res.spec;
    if (!B[k] || res.score > B[k].s) { B[k] = { s: Math.round(res.score * 100) / 100, sp: { kind: sp.kind, size: sp.size, rot: sp.rot, lop: sp.lop, layers: sp.layers, leaves: sp.leaves, pull: sp.pull, cx: sp.cx || 0, cy: 0 } }; save(); }
  }
  if (res && res.art && !skipped) bcStatsSync();               // send the new best art soon, Practice included
  if (res && res.art && !a.practice && G.res && G.res.arts) G.res.arts.push({ k: res.pattern, s: skipped ? 0 : Math.round(res.score * 100) / 100 });
  if (a.practice) { last = performance.now(); return; }
  const p = a.p; p.job = null;
  finishPour(p, skipped ? null : res, a.c);
  const back = [...Array(pitcherCount()).keys()].find(i => !pitAt('rest', i)); if (p.loc.k === 'wand' && back != null) p.loc = { k: 'rest', i: back };
  last = performance.now(); renderAll();
}

function openArtPractice() {
  openArt(null, null, null, true);
}

// ---------- calibration ----------
function openArtCalibration(back) {
  artSensorsOn(); const st = artSet();
  let el = $('artBox'); if (!el) { el = document.createElement('div'); el.id = 'artBox'; document.body.appendChild(el); }
  el.hidden = false; if (artCal) clearInterval(artCal.iv); artCal = { back, knock0: artSensor.knocks, knockFlash: 0 };
  const iosAsk = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  el.innerHTML = `<div class="artCard cal"><h2>Latte art controls</h2>
    <div class="calLevel"><svg viewBox="-50 -50 100 100"><circle r="46" fill="#fbf8f2" stroke="#d9cfbf" stroke-width="3"/><circle r="36" fill="#6b3d20"/><circle id="calDot" r="9" fill="#fbf4e6"/></svg>
      <p id="calRead">Waiting for the tilt sensor…</p></div>
    ${iosAsk ? '<button class="ghost" id="calPerm">Allow motion sensors</button>' : ''}
    <button class="ghost" id="calLevelBtn">Hold the phone flat, then tap: set as level</button>
    <div class="setrow"><span>Tilt strength</span><input type="range" id="calTilt" min="0.3" max="2" step="0.1" value="${st.tilt}"></div>
    <div class="setrow"><span>Knock sensitivity</span><input type="range" id="calKnock" min="0" max="3" step="1" value="${st.knock}"></div>
    <p class="note" id="calKnockTxt">Knock the phone gently on the table to test.</p>
    <div class="setrow"><span>Spout above fingertip</span><input type="range" id="calOff" min="0" max="90" step="2" value="${st.offset}"></div>
    <p class="note">Phone screens can't feel a fingernail, so you pour with your fingertip and the spout is drawn this far above it, like a nail tip.</p>
    <div class="setrow"><span>Use motion sensors</span><input type="checkbox" id="calMotion" ${st.motion ? 'checked' : ''}></div>
    <div class="setrow"><span>Optional art</span><select id="calAsk"><option value="ask">Ask me</option><option value="never">Never ask</option></select></div>
    </div><div class="calBar"><button class="big" id="calDone">Done</button></div>`;
  $('calDone').onclick = () => { clearInterval(artCal.iv); const b = artCal.back; artCal = null; if (b) b(); else $('artBox').hidden = true; };
  artCalTilt(st);
}
function artCalTilt(st) {
  $('calAsk').value = st.ask;
  if ($('calPerm')) $('calPerm').onclick = () => artAskMotion();
  $('calLevelBtn').onclick = () => { if (artSensor.beta != null) { st.b0 = artSensor.beta; st.g0 = artSensor.gamma; save(); toast('Level set', 'good'); } else toast('No tilt sensor found. Touch controls still work.'); };
  $('calTilt').oninput = e => { st.tilt = +e.target.value; save(); };
  $('calKnock').oninput = e => { st.knock = +e.target.value; save(); };
  $('calOff').oninput = e => { st.offset = +e.target.value; save(); };
  $('calMotion').onchange = e => { st.motion = e.target.checked; save(); };
  $('calAsk').onchange = e => { st.ask = e.target.value; save(); };
  artCal.iv = setInterval(() => {
    const d = $('calDot'), r = $('calRead'), k = $('calKnockTxt'); if (!d) return;
    d.setAttribute('cx', (artSensor.tx * 30).toFixed(1)); d.setAttribute('cy', (artSensor.ty * 30).toFixed(1));
    if (artSensor.beta != null) r.textContent = `Tilt: ${Math.round(artSensor.gamma - st.g0)}° side, ${Math.round(artSensor.beta - st.b0)}° forward`;
    const n = artSensor.knocks - artCal.knock0; k.textContent = n ? `Knocks felt: ${n}` : 'Knock the phone gently on the table to test.';
  }, 100);
}
{ const b = $('artCalMenu'); if (b) b.onclick = () => { $('drawer').hidden = true; openArtCalibration(null); }; }
{ const b = $('artPracMenu'); if (b) b.onclick = () => { $('drawer').hidden = true; openArtPractice(); }; }
Object.assign(window.__bc, { artDraw, artPaint, artLive, artPull, artPhase, artHold, openArt, openArtPractice, artStep: dt => artStep(dt), artFinish, artClose, artScore, artTemplate, artDemo, artIcon, artKnock, artSensor, openArtCalibration });
Object.defineProperty(window.__bc, 'art', { get: () => art });
