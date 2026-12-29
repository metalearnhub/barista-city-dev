// ---------------- Bean calibration: dial in each new bag in three test shots ----------------
// You set grind, dose and yield. The shot time comes out of those, and the taste lands somewhere between sour and bitter.
// Hit the sweet middle. Each bean has its own recipe, each new bag shifts it a little, and resting or stale beans shift the grind.
// The best of the three shots is the bag's calibration score: it sets the origin tip and earns the Calibrated certificate.
const CAL_T = {             // grind (1 fine … 20 coarse), dose g, brew ratio
  'passroad': { g: 12, d: 18, r: 1.8 }, 'passroad-x': { g: 11, d: 18.5, r: 1.9 },
  'ulap': { g: 9, d: 18, r: 2.2 }, 'ulap-x': { g: 8, d: 18, r: 2.3 },
  'baraco': { g: 13, d: 19, r: 1.8 }, 'baraco-x': { g: 12, d: 18.5, r: 1.9 }
};
const CAL_SHOTS = 3, CAL_TIME = 28;
// What one bag wants: the bean's recipe, this bag's harvest shift, and its age (resting beans want coarser, stale beans finer).
function calTarget(bag) {
  const t = CAL_T[bag.b] || { g: 11, d: 18, r: 2 };
  if (!bag.off) { bag.off = { g: Math.floor(Math.random() * 3) - 1, r: Math.round((Math.random() * 0.2 - 0.1) * 100) / 100 }; }
  const age = freshOf(bag).d, ag = age < 7 ? 1 : age > 28 ? -1 : 0;
  const g = clamp(t.g + bag.off.g + ag, 2, 19), d = t.d, r = Math.round((t.r + bag.off.r) * 100) / 100;
  return { g, d, r, y: Math.round(d * r) };
}
// One test shot. Finer grind, a bigger dose or a longer yield all slow the shot down.
function calPull(bag, set) {
  const T = calTarget(bag);
  const t = Math.round(clamp(CAL_TIME + (T.g - set.g) * 2.4 + (set.d - T.d) * 1.6 + (set.y - T.y) * 0.22, 9, 60) * 10) / 10;
  const ratio = set.y / set.d;
  const e = 0.55 * (t - CAL_TIME) / 5 + 0.45 * (ratio - T.r) / 0.3;      // + over-extracted (bitter), − under (sour)
  const body = (set.d - T.d) / 1.2;                                     // + heavy, − thin
  const score = Math.round(clamp(100 - Math.abs(e) * 26 - Math.abs(t - CAL_TIME) / 5 * 10 - Math.abs(ratio - T.r) / 0.3 * 8 - Math.abs(body) * 14, 0, 100));
  return { t, e, body, score, ratio };
}
function calTaste(p) {
  const a = Math.abs(p.e);
  const taste = a < 0.15 ? 'Sweet and balanced' : p.e > 0 ? (a > 0.8 ? 'Harsh and bitter' : 'A little bitter') : (a > 0.8 ? 'Sour and thin' : 'A little sour');
  const body = Math.abs(p.body) < 0.45 ? '' : p.body > 0 ? ' Heavy and muddy.' : ' Watery body.';
  const run = p.t < 22 ? ' It ran fast and tastes hollow.' : p.t > 34 ? ' It ran slow and tastes heavy.' : '';
  return taste + '.' + run + body;
}
// The hint after a shot. Easy names the move, Barista says the direction, Pro gets the taste only.
function calHint(bag, set, p) {
  const m = mode(), T = calTarget(bag);
  if (m === 'pro') return '';
  if (p.score >= 95) return 'That is the sweet spot. Lock in this recipe.';
  const parts = [];
  if (Math.abs(p.body) >= 0.45) parts.push(m === 'easy' ? `dose about ${T.d} g` : (p.body > 0 ? 'use a little less coffee' : 'use a little more coffee'));
  const tOff = p.t - CAL_TIME, rOff = set.y / set.d - T.r;
  if (Math.abs(tOff) >= 2.5) parts.push(m === 'easy' ? `grind ${Math.max(1, Math.round(Math.abs(tOff) / 2.4))} step${Math.round(Math.abs(tOff) / 2.4) > 1 ? 's' : ''} ${tOff > 0 ? 'coarser' : 'finer'}` : (tOff > 0 ? 'grind coarser, the shot ran slow' : 'grind finer, the shot ran fast'));
  if (Math.abs(rOff) >= 0.15) parts.push(m === 'easy' ? `pull about ${T.y} g` : (rOff > 0 ? 'pull a shorter yield' : 'pull a longer yield'));
  if (!parts.length) parts.push(m === 'easy' ? 'nudge the grind one step' : 'small moves now');
  return 'Try: ' + parts.join(', ') + '.';
}
const calMul = bag => { const c = bag && bag.cal; if (!c || c.best == null) return 0.8; return c.best >= 95 ? 1.3 : c.best >= 85 ? 1.15 : c.best >= 70 ? 1 : 0.8; };
const calNeeded = bag => !!bag && !(bag.cal && bag.cal.done);
function calZones(T) {
  return { g: [T.g - 1.5, T.g + 1.5], d: [T.d - 0.75, T.d + 0.75], y: [T.y - 3, T.y + 3], t: [CAL_TIME - 3, CAL_TIME + 3] };
}
const CAL_RANGE = { g: [1, 20, 1], d: [16, 21, 0.5], y: [24, 54, 1] };

let calSet = null, calBack = null, calBag = null;
function openCalibrate(bid, back) {
  if (!featOn('farms')) { openHome(); return; }                   // early access: comes with farm partners
  if (G.running && !G.practice) { toast('Dial in your beans between shifts'); return; }
  const bag = openBag(bid); if (!bag) { toast('Buy a bag first'); return; }
  calBack = back || null; calBag = bag;
  bag.cal = bag.cal || { shots: [], best: null, done: false };
  const rec = (S.farm.recipe || {})[bid];
  calSet = calSet && calSet.bid === bid ? calSet : Object.assign({ bid }, rec || { g: 11, d: 18, y: 36 });
  save(); renderCal();
}
function calSlider(k, label, unit, zones, show) {
  const [lo, hi, st] = CAL_RANGE[k], v = calSet[k], z = zones[k];
  const pct = x => (clamp(x, lo, hi) - lo) / (hi - lo) * 100;
  const zone = show ? `background:linear-gradient(90deg,transparent ${pct(z[0])}%,rgba(124,196,107,.45) ${pct(z[0])}%,rgba(124,196,107,.45) ${pct(z[1])}%,transparent ${pct(z[1])}%),rgba(255,255,255,.1)` : '';
  const shown = k === 'g' ? `${v} · ${v <= 7 ? 'fine' : v >= 14 ? 'coarse' : 'medium'}` : k === 'y' ? `${v} g · 1:${(v / calSet.d).toFixed(1)}` : `${v} ${unit}`;
  return `<div class="calRow"><div class="calHd"><span class="calL">${label}</span><b class="calV" id="calV${k}">${shown}</b></div>
    <div class="calCtl"><button class="calStep" data-cs="${k}" data-dir="-1" aria-label="Less ${label}">−</button>
    <span class="calTrack" style="${zone}"><input type="range" min="${lo}" max="${hi}" step="${st}" value="${v}" data-cr="${k}" aria-label="${label}"></span>
    <button class="calStep" data-cs="${k}" data-dir="1" aria-label="More ${label}">+</button></div></div>`;
}
function calTri(shots) {
  // sour bottom-left, bitter bottom-right, sweet top; the sweet circle sits in the middle
  const pt = p => { const x = 130 + clamp(p.e, -1.6, 1.6) * 62, y = 30 + Math.min(1, Math.abs(p.e) / 1.4) * 70 + Math.min(10, Math.abs(p.body) * 8); return [x, y]; };
  const pts = shots.map(s => pt(s.p));
  return `<svg viewBox="0 0 260 128" class="calTri" aria-label="Taste triangle"><polygon points="130,8 244,118 16,118" fill="rgba(255,255,255,.05)" stroke="rgba(247,239,226,.3)"/>
    <circle cx="130" cy="36" r="17" fill="rgba(124,196,107,.32)"/><text x="130" y="40" text-anchor="middle" class="calTx">sweet</text>
    <text x="12" y="126" class="calTx">sour</text><text x="248" y="126" text-anchor="end" class="calTx">bitter</text>
    ${pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#e0a05e" stroke-width="2" stroke-dasharray="3 3"/>` : ''}
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 8 : 5}" fill="${i === pts.length - 1 ? '#e0a05e' : '#8a6a52'}" stroke="#2b170d" stroke-width="1.5"/><text x="${p[0]}" y="${p[1] + 3.5}" text-anchor="middle" class="calN">${i + 1}</text>`).join('')}</svg>`;
}
function renderCal() {
  const b = BEAN[calSet.bid], bag = calBag; if (!bag) { openPantry(); return; }
  const c = bag.cal, T = calTarget(bag), zones = calZones(T), m = mode(), n = c.shots.length, last = c.shots[n - 1];
  const showZones = m === 'easy' || (m === 'barista' && n > 0);
  const left = CAL_SHOTS - n, enough = bag.g >= calSet.d;
  openSheet(`<span class="k">DIAL IN A NEW BAG</span><h2>${b.name}</h2>
    <p class="note">${c.done ? `Calibrated at ${c.best}%. This bag is set.` : `Shot ${Math.min(n + 1, CAL_SHOTS)} of ${CAL_SHOTS}. Find the sweet spot. Each test shot uses ${calSet.d} g from the bag.`}</p>
    ${calSlider('g', 'Grind', '', zones, showZones)}${calSlider('d', 'Dose', 'g', zones, showZones)}${calSlider('y', 'Yield', 'g', zones, showZones)}
    <div class="calRow calTime"><div class="calHd"><span class="calL">Shot time</span><b class="calV" id="calVt">${last ? last.p.t + ' s' : 'pull to see'}</b></div><span class="calTrack ro" style="${showZones ? `background:linear-gradient(90deg,transparent ${(zones.t[0] - 15) / 30 * 100}%,rgba(124,196,107,.45) ${(zones.t[0] - 15) / 30 * 100}%,rgba(124,196,107,.45) ${(zones.t[1] - 15) / 30 * 100}%,transparent ${(zones.t[1] - 15) / 30 * 100}%),rgba(255,255,255,.1)` : ''}">${last ? `<i id="calTimeDot" style="left:${clamp(last.p.t - 15, 0, 30) / 30 * 100}%"></i>` : ''}</span></div>
    ${calTri(c.shots)}
    <div class="calSay" id="calSay">${last ? `<b>Shot ${n}: ${last.p.score}%.</b> ${calTaste(last.p)} ${calHint(bag, last.set, last.p)}` : `<b>${m === 'easy' ? 'Green zones show where this bean likes to be.' : m === 'barista' ? 'Pull a first shot to see where you land.' : 'No hints in Pro. Taste and adjust.'}</b> Shots near ${CAL_TIME} seconds taste sweetest.`}</div>
    <span class="jnBar gold thick"><i style="width:${c.best || 0}%"></i></span><p class="note">Best so far ${c.best == null ? '–' : c.best + '%'} · Bronze 70% · Silver 85% · Gold 95%</p>
    <div id="calShot" class="calShot" hidden><span class="calCup"><i></i></span><b id="calClock">0.0 s</b></div>
    ${c.done ? '<button class="big warm" id="calBack">Back to the bean</button>'
      : `<div class="pair"><button class="big" id="calPull" ${left > 0 && enough ? '' : 'disabled'}>${enough ? `Pull test shot ${n + 1}` : 'Not enough beans left'}</button><button class="big warm" id="calLock" ${n ? '' : 'disabled'}>Lock in ${c.best == null ? '' : c.best + '%'}</button></div>
         <button class="big ghost" id="calBack" style="margin-top:8px">Later</button>`}`, false);
  document.querySelectorAll('[data-cr]').forEach(inp => inp.oninput = () => { calSet[inp.dataset.cr] = +inp.value; calLive(); });
  document.querySelectorAll('[data-cs]').forEach(bt => bt.onclick = () => { const k = bt.dataset.cs, [lo, hi, st] = CAL_RANGE[k]; calSet[k] = clamp(Math.round((calSet[k] + st * +bt.dataset.dir) * 10) / 10, lo, hi); const inp = document.querySelector(`[data-cr="${k}"]`); if (inp) inp.value = calSet[k]; SFX.play('click'); calLive(); });
  if ($('calPull')) $('calPull').onclick = () => calDoShot();
  if ($('calLock')) $('calLock').onclick = () => calFinish();
  $('calBack').onclick = () => { SFX.play('pop'); (calBack || (() => openBean(calSet.bid)))(); };
}
function calLive() {
  const v = calSet;
  if ($('calVg')) $('calVg').textContent = `${v.g} · ${v.g <= 7 ? 'fine' : v.g >= 14 ? 'coarse' : 'medium'}`;
  if ($('calVd')) $('calVd').textContent = `${v.d} g`;
  if ($('calVy')) $('calVy').textContent = `${v.y} g · 1:${(v.y / v.d).toFixed(1)}`;
}
function calDoShot() {
  const bag = calBag; if (!bag || bag.cal.done || bag.cal.shots.length >= CAL_SHOTS || bag.g < calSet.d) return;
  const set = { g: calSet.g, d: calSet.d, y: calSet.y }, p = calPull(bag, set);
  bag.g = Math.max(0, bag.g - set.d);
  bag.cal.shots.push({ set, p }); bag.cal.best = Math.max(bag.cal.best == null ? 0 : bag.cal.best, p.score);
  S.farm.recipe = S.farm.recipe || {}; S.farm.recipe[calSet.bid] = set;
  save(); SFX.play('tamp');
  const box = $('calShot'), clock = $('calClock'), btn = $('calPull'); if (btn) btn.disabled = true;
  if (!box || window.__bcFastCal) { calAfterShot(); return; }
  box.hidden = false; const t0 = performance.now(), dur = 1600;
  const step = now => { const k = clamp((now - t0) / dur, 0, 1); clock.textContent = (p.t * k).toFixed(1) + ' s'; box.style.setProperty('--fill', k);
    if (k < 1) requestAnimationFrame(step); else setTimeout(calAfterShot, 250); };
  requestAnimationFrame(step);
}
function calAfterShot() {
  const bag = calBag;
  SFX.play(bag.cal.shots[bag.cal.shots.length - 1].p.score >= 85 ? 'bell' : 'click');
  if (bag.cal.shots.length >= CAL_SHOTS || bag.cal.best >= 95) { calFinish(); return; }
  renderCal();
}
function calFinish() {
  const bag = calBag, bid = calSet.bid, b = BEAN[bid];
  const c = bag && bag.cal; if (!c || c.best == null) { openBean(bid); return; }
  S.farm.bags = S.farm.bags.filter(x => x === bag || x.g >= DOSE_G);   // a bag emptied by test shots still keeps its score until it's used
  c.done = true;
  const r = farmRec(bid); r.calBest = Math.max(r.calBest || 0, c.best); if (c.best >= 95) r.cal95 = (r.cal95 || 0) + 1;
  farmCertCheck(bid); save(); SFX.play(c.best >= 85 ? 'claim' : 'pop');
  const tier = c.best >= 95 ? 3 : c.best >= 85 ? 2 : c.best >= 70 ? 1 : 0;
  jnFx(`<span class="k">BAG CALIBRATED</span><span class="jnIc huge">${tier ? farmSeal(tier, 84) : beanArt(b, 84)}</span><h2>${c.best}%</h2><p class="note">${b.name}</p>
    <p>${c.best >= 95 ? 'Perfect dial. Origin tips ×1.3 for this bag.' : c.best >= 85 ? 'A great dial. Origin tips ×1.15 for this bag.' : c.best >= 70 ? 'A good dial. Full origin tips for this bag.' : 'Not quite there. Origin tips ×0.8 for this bag. The next bag is a new chance.'}</p>
    <p class="note">Your recipe is saved: grind ${calSet.g}, ${calSet.d} g in, ${calSet.y} g out. The next bag starts from it.</p>
    <button class="big" id="calDone">Done</button>`);
  try { jnCheck(); bcStatsSync(); } catch (e) {}
  $('calDone').onclick = () => { SFX.play('pop'); jnFxClose(); (calBack || (() => openBean(bid)))(); };
}
