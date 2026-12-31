// =====================================================================
// Trainee helpers and calmer pacing (Dev build 140, Gameplay update; his list item 4 "trainee helpers", Dec 31).
// Helpers (Café upgrade 'helpers': 1, 2 or 3 of them) work beside you. You hand them an order by dragging the order card
// onto their name (or tap the order, then tap the helper). They set up the right cup with the syrup, ice and cold milk,
// and make the simple drinks (espresso, americano, long black) whole. As they train they level up:
//   Trainee: only what you hand over. Simple drinks whole; on other orders the cup, ice, syrup and cold milk.
//   Junior:  also pulls the shot and adds water on bigger drinks, and suggests orders ("Take Mara's latte?"): tap to say yes.
//   Senior:  makes simple drinks by itself (never anything with steamed milk; a tap on the helper turns auto off and on).
// Calm guards: at most 2 helper cups wait on your counter (each tagged with what is left: "Needs milk + art" or "Ready to serve");
// tap a busy helper to take the order back; one new mode per helper level, each with one short tip.
// They never steam or froth milk, never pour latte art and never hand the drink over: you serve it, so the stars,
// tips and rating stay yours. Free helpers also do chores: clear table cups, knock out used pucks, pour out old milk,
// and (Junior and up) hand waiting-area items to guests who are running low.
// Calmer pacing from Barista rank (level 6): fewer guests, more patient ones, great drinks (latte art above all) keep the
// whole line happy, quality earns fame, and a quick bar earns a "bar clear" bonus. Levels 1 to 5 are unchanged.
// Hidden in the tutorial and practice replays; in recipe practice only with the With helpers switch (Dev build 142, his ask),
// and practice changes no helper training, coins or stats.
// =====================================================================
const HP_NAMES = ['Toto', 'Ning', 'Jojo'];                        // invented trainee names
const HP_LV = [null, { n: 'Trainee', xp: 0 }, { n: 'Junior', xp: 60 }, { n: 'Senior', xp: 180 }];
const HP_SIMPLE = ['espresso', 'americano', 'longblack'];         // a trainee makes these whole
const HP_DUR = { full: [0, 14, 10, 7], prep: [0, 5, 9, 7] };      // seconds a helper takes, by level
const HP_XP = { full: 10, prep: 6, good: 4 };
const HP_PASS = 2;                                                // at most 2 helper cups wait on your counter; helpers wait after that
const hpWaiting = () => W.cups.filter(c => c.hp != null && c.loc && c.loc.k === 'slot').length;                     // training XP: per order, +good when you serve it at 4 stars or more
const hpOn = () => tier('helpers') > 0;
const hpLive = () => hpOn() && G.running && !G.tutorial && !G.replay && (!G.practice || !!G.pracHelp);   // recipe practice: only with the With helpers switch (build 142)
const hpPracOn = () => !!(S.settings && S.settings.pracHelp) && hpOn();
const hpS = () => { if (!S.hp || !Array.isArray(S.hp.xp)) S.hp = Object.assign({ xp: [0, 0, 0], auto: true }, S.hp || {}, { xp: (S.hp && Array.isArray(S.hp.xp)) ? S.hp.xp : [0, 0, 0] }); if (S.hp.auto == null) S.hp.auto = true; return S.hp; };
const hpLvl = i => { const x = hpS().xp[i] || 0; return x >= HP_LV[3].xp ? 3 : x >= HP_LV[2].xp ? 2 : 1; };
const hpCount = () => Math.min(3, tier('helpers'));
const hpG = () => (G.hp = G.hp || { h: [], t: 0, made: 0, prep: 0, chores: 0 });
const hpH = i => { const H = hpG().h; return H[i] || (H[i] = { job: null, rest: 0, sug: null }); };
const hpAuto = i => hpLvl(i) >= 3 && hpS().auto !== false;
// calmer pacing: from Barista rank in a real shift
const calmOn = () => S.lvl >= 6 && G.running && !G.tutorial && !G.practice && !G.replay;
const calmK = () => calmOn() ? Math.min(S.lvl, 20) - 5 : 0;      // 1 at level 6 up to 15 at level 20

// ---------------- What a helper puts in the cup ----------------
function hpShot(kind, lv) {
  const T = SHOTS[kind || 'double'], off = [0, 2.4, 1.3, 0.5][lv], sg = Math.random() < 0.5 ? -1 : 1;
  return { yield: (T.yield[0] + T.yield[1]) / 2 + sg * off * rnd(0.7, 1), time: (T.time[0] + T.time[1]) / 2 + rnd(-1, 1) * off * 1.4,
    dose: 18, tamp: 15, dist: [0, 0.87, 0.92, 0.97][lv], channel: false, screen: 0, mist: 0, wdt: 0 };
}
// the drink a helper of level lv hands back for this order: cup, ice, syrup, cold milk; shot and water when allowed
function hpBuild(s, lv) {
  const d = newDrink(); d.cup = s.cup;
  const L = (k, ml, color) => d.layers.push({ k, ml, color });
  const shotOk = !!s.shot && (lv >= 2 || HP_SIMPLE.includes(s.id)), wetOk = lv >= 2 || HP_SIMPLE.includes(s.id);
  if (s.ice) { d.ice = true; L('ice', 60, 'rgba(220,240,250,.55)'); }
  for (const [k, n] of Object.entries(s.pumps)) { d.pumps[k] = n; L('syr-' + k, n * PUMP_ML, SYRUPS[k].color); }
  if (wetOk && s.water && s.waterFirst) { d.water = s.water; d.waterBeforeShot = true; L('water', s.water, '#a8c6d0'); }
  if (wetOk && s.coldWater) { d.coldWater = s.coldWater; L('cwater', s.coldWater, '#bcd9e4'); }
  if (wetOk && s.coldBrew) { d.coldBrew = s.coldBrew; L('cbrew', s.coldBrew, '#3a2215'); }
  const milk = () => { if (s.milk && s.cold) { d.milk = { type: s.milkType, ml: s.milk, temp: 5, foam: 0, silky: 1, cold: true }; L('milk', s.milk, MILKS[s.milkType].color); } };
  if (s.shotLast) milk();
  if (shotOk) { d.shot = hpShot(s.shot, lv); d.shotAt = G.t; L('shot', d.shot.yield, d.milk ? '#6b3d20' : '#3b2014'); if (d.milk) d.shotAfterMilk = true; }
  if (wetOk && s.water && !s.waterFirst) { d.water = s.water; L('water', s.water, '#5a3522'); }
  if (!s.shotLast) milk();
  return d;
}
// 'full' when the helper's cup is the whole drink, else 'prep' (you add steamed milk, art, toppings and the rest)
function hpScope(s, lv) {
  if (s.art || s.toppings.length || s.whip || (s.milk && !s.cold)) return 'prep';
  if (lv < 2 && !HP_SIMPLE.includes(s.id)) return 'prep';
  return missingParts(s, hpBuild(s, lv)).length ? 'prep' : 'full';
}
function hpCan(i, g) {
  if (!hpLive() || !g || g.state !== 'waiting' || g.star || g.hpJob || cupFor(g)) return false;
  const h = hpH(i); return !h.job && i < hpCount() && hpWaiting() < HP_PASS;
}

// ---------------- Handing over and finishing ----------------
function hpAssign(i, g, how) {
  if (!hpCan(i, g)) {
    if (g && g.hpJob) toast(`${HP_NAMES[g.hpJob - 1]} is already on ${g.name}'s order.`);
    else if (g && cupFor(g)) toast(`You already started ${g.name}'s drink.`);
    else if (g && g.star) toast(`${g.name} is a star guest: make that one yourself.`);
    else if (hpH(i).job) toast(`${HP_NAMES[i]} is busy. Try again in a moment.`);
    else if (hpWaiting() >= HP_PASS) toast(`Two helper cups are already waiting on your counter. Serve one, then hand over the next.`);
    return false;
  }
  const lv = hpLvl(i), scope = hpScope(g.spec, lv), h = hpH(i);
  h.job = { k: 'drink', gid: g.id, scope, t0: G.t, dur: HP_DUR[scope][lv] * (mode() === 'easy' ? 0.85 : 1), name: g.name, drink: g.spec.name };
  h.sug = null; g.hpJob = i + 1;
  SFX.play('tap'); addGFloat(g.slot, 58, `${HP_NAMES[i]} is on it`, '#ffe08a', 12);
  if (how !== 'auto' && !S.hpTip2) { S.hpTip2 = 1; toast(scope === 'full' ? `${HP_NAMES[i]} makes the ${g.spec.name.toLowerCase()} and puts it on your counter. You serve it, so the stars and tips are yours.` : `${HP_NAMES[i]} sets up ${g.name}'s cup and puts it on your counter. Then you do the milk, the art and the serving.`, 'good'); }
  hpSync(true); liveGuests();
  return true;
}
function hpFinishDrink(i, h) {
  const j = h.job, g = G.guests.find(x => x.id === j.gid);
  if (!g || g.state !== 'waiting') { h.job = null; h.rest = G.t + 0.5; return; }   // the guest left
  if (cupFor(g)) { g.hpJob = 0; h.job = null; return; }                            // you made it yourself meanwhile
  const slot = freeSlot();
  if (slot < 0) { if (!j.wait) { j.wait = true; toast(`${HP_NAMES[i]} has ${g.name}'s cup ready, but your counter is full. Free a spot.`, 'warn'); } return; }
  const lv = hpLvl(i), d = hpBuild(g.spec, lv);
  const c = { id: 'c' + W.nid++, drink: d, loc: { k: 'slot', i: slot }, job: null, forId: g.id, hp: i };
  W.cups.push(c); g.hpJob = 0; h.job = null; h.rest = G.t + 0.6;
  SFX.play(CUPS[d.cup].glass ? 'glass' : 'cup');
  const [x, y] = cupPos(c); addFloat(x, y - 56, j.scope === 'full' ? `${HP_NAMES[i]}: ready to serve` : `${HP_NAMES[i]}: ready for you`, '#ffe08a', 11);
  const G2 = hpG(); if (j.scope === 'full') G2.made++; else G2.prep++;
  if (!G.practice) S.stats.hpDrinks = (S.stats.hpDrinks || 0) + 1;
  hpTrain(i, HP_XP[j.scope]);
  liveScene(); liveGuests();
}
function hpTrain(i, n) {
  if (G.practice) return;                                          // practice changes no helper training
  const was = hpLvl(i); hpS().xp[i] = (hpS().xp[i] || 0) + n; const now = hpLvl(i);
  if (now > was) {
    SFX.play('sparkle');
    toast(now === 2 ? `${HP_NAMES[i]} is a Junior helper now: pulls the shot on bigger drinks and suggests orders for you to approve.` : `${HP_NAMES[i]} is a Senior helper now: makes espresso, americano and other simple drinks by itself. Tap ${HP_NAMES[i]} to turn auto off or on.`, 'good');
  }
}
// you served a cup a helper worked on: training XP when it was a good drink (the stars and coins are yours)
function hpServed(c, g, ev) {
  if (c.hp == null || !hpOn()) return;
  if (ev.stars >= 4) hpTrain(c.hp, HP_XP.good);
}

// ---------------- Chores ----------------
const hpHeld = it => (drag && drag.it === it) || (picked && picked.it === it);
function hpChore(i, h) {
  const lv = hpLvl(i);
  if (tbLive()) { const t = tbTables().find(t => t.s.some(s => s.dirty)); if (t && !hpG().h.some(o => o.job && o.job.t === t)) { h.job = { k: 'table', t, t0: G.t, dur: 2.2 }; return true; } }
  const p = W.pfs.find(p => p.st === 'used' && !p.job && !hpHeld('pf:' + p.id) && !hpG().h.some(o => o.job && o.job.pf === p));
  if (p) { h.job = { k: 'puck', pf: p, t0: G.t, dur: 2 }; return true; }
  const win = [20, 26, 40][tier('thermo')];
  const m = W.pits.find(q => q.milk && q.milk.steamed && !q.job && G.t - q.milk.at > win + 3 && !hpHeld('pit:' + q.id) && !hpG().h.some(o => o.job && o.job.pit === q));
  if (m) { h.job = { k: 'milk', pit: m, t0: G.t, dur: 1.6 }; return true; }
  if (lv >= 2 && lzLive()) {
    const low = [...G.guests.filter(g => g.state === 'waiting').map(g => ({ g })), ...lzList().filter(l => l.state === 'sitting').map(l => ({ l }))]
      .map(o => Object.assign(o, { who: o.g || o.l })).filter(o => o.who.patience / o.who.maxP < 0.4 && !(o.who.lzBusy && o.who.lzBusy.until > G.t))
      .sort((a, b) => a.who.patience / a.who.maxP - b.who.patience / b.who.maxP)[0];
    if (low) {
      const free = lzItems().filter(k => !lzCd(k) && k !== lzPick && !(lzDrag && lzDrag.k === k));
      const k = free.includes('game') && low.who.patience / low.who.maxP < 0.25 ? 'game' : free.includes('mag') ? 'mag' : free[0];
      if (k) { h.job = { k: 'host', item: k, who: low.who, lounge: !!low.l, t0: G.t, dur: 1 }; return true; }
    }
  }
  return false;
}
function hpFinishChore(i, h) {
  const j = h.job; h.job = null; h.rest = G.t + 0.8;
  if (j.k === 'table') { if (tbClear(j.t)) { (G.tbFloats = G.tbFloats || []).push({ x: tbTableX(j.t), text: `${HP_NAMES[i]} cleared it`, t0: G.t }); hpG().chores++; } }
  else if (j.k === 'puck') { const p = j.pf; if (p.st === 'used' && !p.job && !hpHeld('pf:' + p.id)) { p.st = 'empty'; p.prep = null; p.chan = false; SFX.play('knock'); addFloat(KNOCK[0], KNOCK[1] - 40, `${HP_NAMES[i]} knocked out a puck`, '#ffe08a', 11); hpG().chores++; } }
  else if (j.k === 'milk') { const q = j.pit; if (q.milk && q.milk.steamed && !q.job && !hpHeld('pit:' + q.id)) { q.milk = null; SFX.play('pour'); addFloat(KNOCK[0], KNOCK[1] - 40, `${HP_NAMES[i]} poured out old milk`, '#ffe08a', 11); hpG().chores++; } }
  else if (j.k === 'host') {
    const keep = lzPick;
    if (lzUse(j.item, j.who, j.lounge)) { hpG().chores++; if (!S.hpTip3) { S.hpTip3 = 1; toast(`${HP_NAMES[i]} gave ${j.who.name} the ${LZ[j.item].word} so they wait happily.`); } }
    if (keep && keep !== j.item) lzPick = keep;
  }
  liveScene(); liveGuests();
}

// ---------------- Every frame of a real shift ----------------
function hpTick() {
  if (!hpLive()) return;
  const n = hpCount();
  for (let i = 0; i < n; i++) {
    const h = hpH(i);
    if (h.job && G.t - h.job.t0 >= h.job.dur) { if (h.job.k === 'drink') hpFinishDrink(i, h); else hpFinishChore(i, h); }
    if (h.job || G.t < h.rest) { h.sug = null; continue; }
    const open = G.guests.filter(g => hpCan(i, g) && !g.hpNo && G.t - g.bornAt >= 1.5).sort((a, b) => (hpScope(b.spec, hpLvl(i)) === 'full') - (hpScope(a.spec, hpLvl(i)) === 'full') || a.bornAt - b.bornAt);
    const simple = open.filter(g => hpScope(g.spec, hpLvl(i)) === 'full');   // auto only ever takes whole simple drinks, never anything with steamed milk
    if (simple.length && hpAuto(i)) { hpAssign(i, simple[0], 'auto'); continue; }
    if (hpChore(i, h)) { h.sug = null; continue; }
    h.sug = hpLvl(i) >= 2 && open.length ? open[0].id : null;
  }
  hpSync();
}
function hpShiftStart() {
  G.hp = null; hpS();
  if (!hpOn() || !hpLive()) return;
  if (!S.hpTip) { S.hpTip = 1; toast(`${HP_NAMES[0]} started today. Drag an order card onto ${HP_NAMES[0]}, or tap the order and then ${HP_NAMES[0]}, to hand it over. Helpers never steam milk or pour art, and you always serve.`, 'good'); }
}

// ---------------- The helper row (under the guest strip) ----------------
function hpApronSVG(lv) {
  const col = ['#2aa392', '#2aa392', '#e2564a', '#f2b632'][lv];
  return `<svg viewBox="-12 -14 24 30" aria-hidden="true"><path d="M-5 -10q5 6 10 0" fill="none" stroke="${col}" stroke-width="2"/><path d="M-8 -6h16l2 18q0 3-3 3h-14q-3 0-3-3z" fill="${col}"/><path d="M-8 -6q-5-2-5-7M8 -6q5-2 5-7" fill="none" stroke="${col}" stroke-width="1.6"/><rect x="-5" y="3" width="10" height="6" rx="1.5" fill="rgba(255,255,255,.35)"/>${lv >= 2 ? `<path d="M0 -4l1.4 2.8 3 .4-2.2 2 .6 3-2.8-1.5-2.8 1.5.6-3-2.2-2 3-.4z" fill="#fff"/>` : ''}</svg>`;
}
function hpChipText(i) {
  const h = hpH(i), j = h.job, f = G.guests.find(g => g.id === G.focusId && hpCan(i, g));
  if (j && j.k === 'drink') return j.wait ? 'Needs a free counter spot' : `${j.scope === 'full' ? 'Making' : 'Setting up'} ${j.name}'s ${j.drink.toLowerCase()} · ${Math.max(0, Math.ceil(j.dur - (G.t - j.t0)))}s`;
  if (j) return j.k === 'host' ? `Giving ${j.who.name} the ${LZ[j.item].word}` : { table: 'Clearing a table', puck: 'Knocking out a puck', milk: 'Pouring out old milk' }[j.k];
  if (f) return `Hand over ${f.name}'s order`;
  if (h.sug) { const g = G.guests.find(x => x.id === h.sug); if (g) return `Take ${g.name}'s ${g.spec.name.toLowerCase()}?`; }
  return hpLvl(i) >= 3 ? (hpAuto(i) ? 'Auto: simple drinks' : 'Auto off: hand orders over') : 'Free';
}
function hpSync(force) {
  const sc = $('scene'); if (!sc) return;
  let row = $('hpRow');
  if (!hpLive()) { if (row) row.hidden = true; return; }
  const G2 = hpG(); if (!force && row && !row.hidden && G.t - G2.t < 0.2) return; G2.t = G.t;
  if (!row) { row = document.createElement('div'); row.id = 'hpRow'; row.addEventListener('click', hpRowClick); }
  if (row.parentNode !== sc) sc.insertBefore(row, $('sceneWrap'));
  row.hidden = false;
  const html = [...Array(hpCount()).keys()].map(i => {
    const lv = hpLvl(i), h = hpH(i), x = hpS().xp[i] || 0, nx = HP_LV[lv + 1], p = nx ? Math.round((x - HP_LV[lv].xp) / (nx.xp - HP_LV[lv].xp) * 100) : 100;
    const f = G.guests.find(g => g.id === G.focusId && hpCan(i, g)), glow = !h.job && (f || h.sug);
    return `<button class="hpChip${glow ? ' hpGlow' : ''}${h.job ? ' hpBusy' : ''}" data-hp="${i}" type="button"><span class="hpApr">${hpApronSVG(lv)}</span><span class="hpTx"><b>${HP_NAMES[i]} <em>${HP_LV[lv].n}</em></b><small>${hpChipText(i)}</small></span><i class="hpXp" style="width:${p}%"></i></button>`;
  }).join('');
  if (row._html !== html) { row.innerHTML = html; row._html = html; }
}
function hpRowClick(e) {
  const b = e.target.closest && e.target.closest('[data-hp]'); if (!b || !hpLive()) return;
  const i = +b.dataset.hp, h = hpH(i), f = G.guests.find(g => g.id === G.focusId && hpCan(i, g));
  if (f) { hpAssign(i, f, 'tap'); return; }
  if (h.sug) { const g = G.guests.find(x => x.id === h.sug); if (g && hpAssign(i, g, 'sug')) return; }
  if (h.job && h.job.k === 'drink') {                               // take the order back and make it yourself
    const g = G.guests.find(x => x.id === h.job.gid); if (g) { g.hpJob = 0; g.hpNo = true; }   // not offered or auto-taken again
    h.job = null; h.rest = G.t + 1.5; SFX.play('tap'); toast(`You took ${g ? g.name + "'s order" : 'the order'} back from ${HP_NAMES[i]}.`); hpSync(true); liveGuests(); return;
  }
  if (h.job) { SFX.play('tap'); toast(`${HP_NAMES[i]}: ${hpChipText(i).toLowerCase()}.`); return; }
  const lv = hpLvl(i);
  if (lv >= 3) { hpS().auto = !hpS().auto; SFX.play('tap'); toast(hpS().auto ? `Auto on: ${HP_NAMES[i]} makes simple drinks by itself. Anything with steamed milk stays yours, and you always serve.` : `Auto off: hand orders to ${HP_NAMES[i]} yourself.`); save(); hpSync(true); return; }
  const x = hpS().xp[i] || 0, nx = HP_LV[lv + 1];
  SFX.play('tap');
  toast(`${HP_NAMES[i]}, ${HP_LV[lv].n}: ${x - HP_LV[lv].xp} of ${nx.xp - HP_LV[lv].xp} training to ${nx.n}. ${lv === 1 ? 'Hands-over: espresso, americano and long black made whole; any other order gets its cup, syrup, ice and cold milk.' : 'Also pulls the shot on bigger drinks. Tap when they suggest an order.'}`);
}
// drag an order card from the guest strip onto a helper
let hpDragT = null;
function hpTicketStart(e, g) {
  if (!hpLive() || g.star || g.hpJob || cupFor(g)) return;
  hpDragT = { g, x0: e.clientX, y0: e.clientY, id: e.pointerId, moved: false };
  window.addEventListener('pointermove', hpTicketMove); window.addEventListener('pointerup', hpTicketUp); window.addEventListener('pointercancel', hpTicketEnd);
}
function hpTicketMove(e) {
  const d = hpDragT; if (!d || e.pointerId !== d.id) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 10) { d.moved = true; const r = $('hpRow'); if (r) r.classList.add('hpDrop'); }
  if (!d.moved) return;
  let el = $('hpGhost');
  if (!el) { el = document.createElement('div'); el.id = 'hpGhost'; el.textContent = `${d.g.name} · ${d.g.spec.name}`; document.body.appendChild(el); }
  el.style.transform = `translate(${e.clientX - 50}px,${e.clientY - 34}px)`;
}
function hpTicketUp(e) {
  const d = hpDragT; if (!d || e.pointerId !== d.id) return;
  hpTicketEnd();
  if (!d.moved) return;
  const el = document.elementFromPoint ? document.elementFromPoint(e.clientX, e.clientY) : null, b = el && el.closest && el.closest('[data-hp]');
  if (b) hpAssign(+b.dataset.hp, d.g, 'drag'); else toast(`Drop ${d.g.name}'s order on a helper's name to hand it over.`);
}
function hpTicketEnd() {
  window.removeEventListener('pointermove', hpTicketMove); window.removeEventListener('pointerup', hpTicketUp); window.removeEventListener('pointercancel', hpTicketEnd);
  hpDragT = null; const el = $('hpGhost'); if (el) el.remove(); const r = $('hpRow'); if (r) r.classList.remove('hpDrop');
}
// the tag over a helper cup on your counter: what is left for you
function hpNeeds(c, o) {
  const s = o.spec, d = c.drink, n = [];
  if (s.shot && !d.shot) n.push('shot');
  if (s.milk && !d.milk) n.push(s.cold ? 'cold milk' : 'milk');
  if (s.water && !d.water) n.push('water');
  if (s.stir && !d.stirred) n.push('stir'); if (s.blend && !d.blended) n.push('blend'); if (s.coldFoam && !d.coldFoam) n.push('cold foam');
  if (s.art && !d.art) n.push('art');
  if (s.whip && !d.whip) n.push('whip'); if (s.toppings.some(k => !d.toppings.includes(k))) n.push('topping');
  return n;
}
function hpTag(c, o, x, y, w) {
  if (c.hp == null || !o || c.loc.k !== 'slot') return '';
  const n = hpNeeds(c, o), txt = n.length ? 'Needs ' + n.slice(0, 2).join(' + ') : 'Ready to serve', tw = Math.max(52, txt.length * 5.6 + 12);
  return `<g pointer-events="none"><rect x="${x - tw / 2}" y="${y - w - 34}" width="${tw}" height="15" rx="7.5" fill="${n.length ? '#ffe08a' : '#2aa392'}" stroke="#3a2116" stroke-width="1"/><text x="${x}" y="${y - w - 23}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${n.length ? '#3a2116' : '#fff'}">${txt}</text></g>`;
}
// a little apron on the order card while a helper works on it
function hpMark(g, bw) {
  if (!g.hpJob || !hpLive()) return '';
  return `<g transform="translate(${bw / 2 - 6},34)"><circle r="8" fill="#ffe08a" stroke="#3a2116" stroke-width="1"/><text y="3.5" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">${HP_NAMES[g.hpJob - 1][0]}</text></g>`;
}

// ---------------- Calmer pacing and quality-first pay (from level 6) ----------------
function calmSpawnBase() {                                        // seconds between guests
  if (!calmOn()) return clamp(26 - S.lvl * 0.8 - (S.rep - 3) * 2, 10, 28);
  return clamp(26 - 6 * 0.8 - (S.rep - 3) * 2, 10, 32) * (1 + 0.04 * calmK());
}
const calmPatience = () => 1 + 0.03 * calmK();                    // guests wait longer as you rank up
// after a real serve: the line, fame for masterpieces, the bar-clear bonus. Returns extra coins.
function calmServe(g, ev, c, sp, mul) {
  if (!calmOn() || !G.res) return 0;
  const R = G.res, art = c.drink.art && c.drink.art.poured !== false ? c.drink.art : null;
  let f = ev.stars === 5 ? 0.10 : ev.stars === 4 ? 0.05 : 0;
  if (art && art.score >= 0.8 && ev.stars >= 4) f = 0.15;
  if (f) {
    let n = 0;
    for (const o of G.guests) if (o !== g && o.state === 'waiting') { o.patience = Math.min(o.maxP, o.patience + o.maxP * f); n++; }
    for (const l of lzList()) if (l.state === 'sitting') { l.patience = Math.min(l.maxP, l.patience + l.maxP * f); n++; }
    if (n) { R.lineUps = (R.lineUps || 0) + 1; if (!S.calmTip) { S.calmTip = 1; toast(art && f === 0.15 ? 'Everyone in line saw that latte art: they are happy to wait a little longer.' : 'A great drink keeps the whole line happy: they wait a little longer.', 'good'); } }
  }
  let extra = 0;
  if (ev.stars === 5 && (!art || art.score >= 0.8)) {                // a masterpiece: every third one adds fame
    R.master = (R.master || 0) + 1;
    if (R.master % 3 === 0 && (R.masterFame || 0) < 5 && S.gpc) { S.gpc.fame = (S.gpc.fame || 0) + 1; R.masterFame = (R.masterFame || 0) + 1; addGFloat(g.slot, 74, '+1 fame', '#ffd76a', 13); }
  }
  const others = G.guests.some(o => o !== g && o.state !== 'leaving') || lzWaiting();
  if (!others && sp >= 0.4 && R.served - (R.lastClear || 0) >= 2) {   // bar clear: you are waiting for guests, not the other way round
    extra = Math.round((4 + Math.min(S.lvl, 20) * 0.3) * mul);
    R.clears = (R.clears || 0) + 1; R.clearCoins = (R.clearCoins || 0) + extra; R.lastClear = R.served; R.points += 30;
    addGFloat(g.slot, 100, `Bar clear +${extra}`, '#7fe0cf', 14);
    if (!S.clearTip) { S.clearTip = 1; toast('Bar clear: nobody is waiting. A quick, clean bar earns a bonus.', 'good'); }
  }
  return extra;
}
function hpSummary() {
  const R = G.res; if (!R) return '';
  const H = G.hp, parts = [];
  if (hpOn() && H && (H.made || H.prep || H.chores)) parts.push(`Your helpers made ${H.made} drink${H.made === 1 ? '' : 's'}, set up ${H.prep} cup${H.prep === 1 ? '' : 's'} and did ${H.chores} chore${H.chores === 1 ? '' : 's'}.`);
  if (R.master) parts.push(`${R.master} masterpiece${R.master === 1 ? '' : 's'}${R.masterFame ? ` (+${R.masterFame} fame)` : ''}.`);
  if (R.clears) parts.push(`${R.clears} bar clear${R.clears === 1 ? '' : 's'} (+${R.clearCoins} coins).`);
  return parts.length ? `<p class="note" style="text-align:center">${parts.join(' ')}</p>` : '';
}

// ---------------- Names on cups (Dev build 140, his ask: "it's confusing which ones from the customer on the counter matches the cups") ----------------
// Like a real café that writes names on cups: every guest at the counter gets a colour and a shape next to their name,
// shown on a name badge in the line, and the same colour, shape and name go on their cup wherever it is (counter, under
// the group, cold bar, helper cups). Shapes as well as colours, so colour-blind players can match them too.
// A cup with someone else's name on it is not served to the wrong guest.
const TAGS = [
  { col: '#E69F00', ink: '#3a2116', shape: 'circle' }, { col: '#0072B2', ink: '#fff', shape: 'square' },
  { col: '#009E73', ink: '#fff', shape: 'triangle' },  { col: '#CC79A7', ink: '#3a2116', shape: 'diamond' },
  { col: '#D55E00', ink: '#fff', shape: 'star' },      { col: '#56B4E9', ink: '#3a2116', shape: 'heart' }
];
function tagPick() {                                              // the first colour nobody in the line is using
  const used = G.guests.filter(g => g.state !== 'leaving').map(g => g.tag);
  for (let i = 0; i < TAGS.length; i++) if (!used.includes(i)) return i;
  return G.guests.length % TAGS.length;
}
function tagShape(i, x, y, r, fill, stroke) {
  const T = TAGS[i] || TAGS[0], f = fill || T.col, st = stroke ? ` stroke="${stroke}" stroke-width="1"` : '';
  switch (T.shape) {
    case 'square': return `<rect x="${x - r * 0.85}" y="${y - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" rx="${r * 0.25}" fill="${f}"${st}/>`;
    case 'triangle': return `<path d="M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}z" fill="${f}"${st}/>`;
    case 'diamond': return `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}z" fill="${f}"${st}/>`;
    case 'star': { let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; d += (k ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}z" fill="${f}"${st}/>`; }
    case 'heart': return `<path d="M${x} ${y + r * 0.85}C${x - r * 1.4} ${y - r * 0.1} ${x - r * 0.7} ${y - r * 1.2} ${x} ${y - r * 0.45}C${x + r * 0.7} ${y - r * 1.2} ${x + r * 1.4} ${y - r * 0.1} ${x} ${y + r * 0.85}z" fill="${f}"${st}/>`;
    default: return `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${st}/>`;
  }
}
// the name badge a guest wears in the line
function tagBadge(g, bw) {
  if (g.tag == null || g.state !== 'waiting') return '';
  const T = TAGS[g.tag], w = Math.min(bw - 4, 64), nm = g.name.length > 7 ? g.name.slice(0, 6) + '.' : g.name;
  return `<g transform="translate(0,${GH - 9})" pointer-events="none"><rect x="${-w / 2}" y="-6.5" width="${w}" height="13" rx="6.5" fill="${T.col}" stroke="#fff" stroke-width="1.2"/>${tagShape(g.tag, -w / 2 + 8, 0, 4.2, '#fff')}${tagShape(g.tag, -w / 2 + 8, 0, 2.6)}<text x="${5}" y="3.6" text-anchor="middle" font-size="9.5" font-weight="800" fill="${T.ink}">${nm}</text></g>`;
}
// the name written on a cup: a badge with the shape (in place of the cup number) and the name under the cup
function tagCup(c, o, x, y, w) {
  if (!o || o.tag == null) return '';
  const T = TAGS[o.tag], bx = x - w / 2 - 2, by = y - w - 4, slot = c.loc.k === 'slot';
  let s = `<circle cx="${bx}" cy="${by}" r="10" fill="#fff" stroke="${T.col}" stroke-width="2.5"/>${tagShape(o.tag, bx, by, 6)}`;
  const nw = slot ? 68 : 50, ny = slot ? y + 6 : y + 3, nh = slot ? 17 : 13;
  s += `<rect x="${x - nw / 2}" y="${ny}" width="${nw}" height="${nh}" rx="${nh / 2}" fill="${T.col}"/><text x="${x}" y="${ny + nh - (slot ? 4.5 : 3.5)}" text-anchor="middle" font-size="${slot ? 11.5 : 9.5}" font-weight="800" fill="${T.ink}">${o.name}</text>`;
  return s;
}
// a cup with another waiting guest's name on it: say so instead of serving it to the wrong person
function tagWrong(c, g) {
  if (!c || !g || !c.forId || c.forId === g.id || G.tutorial || G.practice) return false;
  const o = G.guests.find(x => x.id === c.forId && x.state === 'waiting'); if (!o) return false;
  toast(`That cup says ${o.name}. ${g.name} is waiting for their own ${g.spec.name.toLowerCase()}.`, 'warn'); SFX.play('fail');
  return true;
}
