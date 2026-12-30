// ---------------- Gameplay stats (opt-in): sent to the developer so he can see how players do ----------------
// Nothing is sent until the player says yes on the notice (S.settings.shareStats === true). Queued offline-safe.
const BC_TQ = 'barista-city-statsq-v1', BC_PIDK = 'barista-city-pid';
(function () { try { const k = new URLSearchParams(location.search).get('k'); if (k && /^[A-Za-z0-9_-]{10,64}$/.test(k)) localStorage.setItem('barista-city-dltoken', k); } catch (e) {} })();
function bcPid(make) {
  let id = null; try { id = localStorage.getItem(BC_PIDK); } catch (e) {}
  if (!id && make) {
    const r = (crypto && crypto.getRandomValues) ? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('') : Math.random().toString(16).slice(2) + Date.now().toString(16);
    id = 'p-' + r.slice(0, 24); try { localStorage.setItem(BC_PIDK, id); } catch (e) {}
  }
  return id;
}
// Farm partners, beans, calibration and certificates for the developer's CRM (only sent with Share gameplay stats on).
function bcFarmSnap() {
  const f = S.farm; if (!f) return null;
  try {
    const partners = {}; for (const id in f.partners) partners[id] = { name: FARM[id] ? FARM[id].name : id, trust: farmTrust(id), pts: f.partners[id].pts || 0 };
    const beans = {};
    const touch = id => beans[id] || (beans[id] = { name: BEAN[id] ? BEAN[id].name : id, grams: 0, bags: 0 });
    f.bags.forEach(x => { if (x.g > 0) { const b = touch(x.b); b.grams += x.g; b.bags++; const fr = freshOf(x); if (fr && fr.t && !b.fresh) b.fresh = fr.t; if (x.cal && x.cal.best != null) b.calNow = x.cal.best; } });
    for (const id in f.rec) { const r = f.rec[id], b = touch(id); b.cups = r.cups || 0; b.good = r.good || 0; b.avg = r.last && r.last.length ? Math.round(r.last.reduce((a, c) => a + c, 0) / r.last.length * 100) / 100 : null; b.calBest = r.calBest || 0; b.cal95 = r.cal95 || 0; }
    for (const id in f.certs) { const b = touch(id); b.certs = Object.assign({}, f.certs[id]); }
    for (const id in (f.recipe || {})) { const b = touch(id); b.recipe = f.recipe[id]; }
    return { partners, beans, active: f.active || null, letters: Object.assign({}, f.letters), mastery: farmMastery(), certs: farmCertCount(1) };
  } catch (e) { return null; }
}
function bcSnap() {
  const st = S.stats, ab = st.artBest || {};
  let jc = null; try { jc = S.jn ? jnCur() : null; } catch (e) {}
  return { jn: S.jn ? { stage: S.jn.stage, cleared: S.jn.cleared.length, claimed: Object.values(S.jn.claimed).filter(v => v === 1).length, total: JN.length, name: jc ? jc.name : null } : null,
    feat: Object.keys(BC_FEATS).filter(featOn), farm: bcFarmSnap(), camps: campSnap(), gpc: gpSnap(), stars: starSnap(), lvl: S.lvl, xp: S.xp, coins: S.coins, rep: Math.round(S.rep * 100) / 100, mode: S.settings.mode, gear: S.gear, tutDone: !!S.tutDone,
    quests: (S.quests || []).map(q => ({ kind: q.kind, need: q.need, prog: q.prog })),
    stats: { served: st.served, five: st.five, shifts: st.shifts, walkouts: st.walkouts, bestShift: st.bestShift, bestArt: st.bestArt, bestStreak: st.bestStreak || 0, bestCombo: st.bestCombo || 0,
      perfectShots: st.perfectShots || 0, quests: st.quests || 0, cleanShifts: st.cleanShifts || 0, playSec: Math.round(st.playSec || 0), drinks: st.drinks || {}, est: st.est || null,
      artBest: Object.fromEntries(Object.keys(ab).map(k => [k, { s: ab[k].s }])) } };
}
function bcQueue(ev) {
  if (S.settings.shareStats !== true) return;
  let q = []; try { q = JSON.parse(localStorage.getItem(BC_TQ) || '[]'); } catch (e) {}
  if (ev.kind === 'sync') q = q.filter(e => e.kind !== 'sync');      // only the newest snapshot update matters
  q.push(Object.assign({ at: new Date().toISOString() }, ev)); q = q.slice(-40);
  try { localStorage.setItem(BC_TQ, JSON.stringify(q)); } catch (e) {}
  bcFlush();
}
let bcFlushing = false;
function bcFlush() {
  if (bcFlushing || S.settings.shareStats !== true || navigator.onLine === false || !window.fetch) return;
  let q = []; try { q = JSON.parse(localStorage.getItem(BC_TQ) || '[]'); } catch (e) {}
  if (!q.length) return;
  const batch = q.slice(0, 30); bcFlushing = true;
  let tok = null; try { tok = localStorage.getItem('barista-city-dltoken'); } catch (e) {}
  fetch(BC_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ action: 'stats', pid: bcPid(true), name: (S.settings.name || '').slice(0, 40), env: BC_ENV, version: BC_VERSION, build: BC_BUILD, token: tok,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, device: bcDevice(), events: batch }) })
    .then(r => { if (r.ok) { let cur = []; try { cur = JSON.parse(localStorage.getItem(BC_TQ) || '[]'); } catch (e) {} localStorage.setItem(BC_TQ, JSON.stringify(cur.slice(batch.length))); } })
    .catch(() => {}).then(() => { bcFlushing = false; });
}
// a snapshot update a few seconds after a change (card name, a latte art pour), so the CRM doesn't wait for the next shift
let bcSyncT = 0;
function bcStatsSync(now) {
  if (S.settings.shareStats !== true) return;
  clearTimeout(bcSyncT);
  if (now) { bcQueue({ kind: 'sync', snap: bcSnap() }); return; }
  bcSyncT = setTimeout(() => bcQueue({ kind: 'sync', snap: bcSnap() }), 4000);
}
// play time = time the game is open and on screen (not only shifts), capped per stretch
let bcActive = document.hidden ? 0 : Date.now();
function bcPlayTick() {
  if (!bcActive) return;
  const now = Date.now(), add = Math.min((now - bcActive) / 1000, 3 * 3600);
  bcActive = document.hidden ? 0 : now;
  if (add > 0) { S.stats.playSec = (S.stats.playSec || 0) + add; save(); }
}
// leaving the app: send what's queued with sendBeacon, which survives the page closing
function bcLeave() {
  bcPlayTick(); clearTimeout(bcSyncT);
  if (S.settings.shareStats !== true || bcFlushing || !navigator.sendBeacon) return;
  let q = []; try { q = JSON.parse(localStorage.getItem(BC_TQ) || '[]').filter(e => e.kind !== 'sync'); } catch (e) {}
  q.push({ at: new Date().toISOString(), kind: 'sync', snap: bcSnap() });
  const batch = q.slice(-30);
  let tok = null; try { tok = localStorage.getItem('barista-city-dltoken'); } catch (e) {}
  const body = JSON.stringify({ action: 'stats', pid: bcPid(true), name: (S.settings.name || '').slice(0, 40), env: BC_ENV, version: BC_VERSION, build: BC_BUILD, token: tok,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, device: bcDevice(), events: batch });
  let ok = false; try { ok = navigator.sendBeacon(BC_API, new Blob([body], { type: 'text/plain' })); } catch (e) {}
  try { localStorage.setItem(BC_TQ, JSON.stringify(ok ? [] : q)); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) bcLeave(); else bcActive = Date.now(); });
window.addEventListener('pagehide', bcLeave);
setInterval(() => { if (!document.hidden) bcPlayTick(); }, 60000);
function bcStatsShift(R, grade, avg, secs) {
  bcQueue({ kind: 'shift', snap: bcSnap(), shift: { grade, points: R.points, served: R.served, walkouts: R.walkouts, avgStars: Math.round(avg * 100) / 100, stars: R.stars.slice(0, 60),
    coins: R.coins, tips: R.tips, xp: R.xp, combo: R.combos || 0, rush: R.rush, quests: R.quests, perfShots: R.perfShots || 0, perfMilks: R.perfMilks || 0, drinks: R.drinks || {},
    arts: (R.arts || []).slice(0, 30), secs: Math.round(secs), lvl0: R.lvl0, lvl: S.lvl, mode: S.settings.mode, early: !!R.early } });
}
function bcStatsNotice(after) {
  openSheet(`<h2>Help improve Barista City</h2>
    <p>Can the game send your play stats to the developer? He uses them to see how players do and to tune the game.</p>
    <p class="note">It sends your level, coins, drinks served, star ratings, shift results, latte art scores, farm partners, beans, calibration scores, recipes and certificates, game settings, the name on your Brag card if you set one, your device type, language, and your approximate city and country from your connection. It never sends your email, contacts or photos, but if you gave your email for updates, the developer sees your stats next to it. Giving your email on the download page turns stats on. You can turn this off anytime in Settings, and that also deletes what was sent.</p>
    <div class="pair"><button class="big" id="shareYes">Share my stats</button><button class="big warm" id="shareNo">No thanks</button></div>`, false);
  const done = v => { bcSetShare(v); closeSheet(); if (after) after(); };
  $('shareYes').onclick = () => done(true); $('shareNo').onclick = () => done(false);
}
function bcSetShare(v) {
  const was = S.settings.shareStats === true; S.settings.shareStats = !!v; S.settings.shareSeen = true; save();
  if (v && !was) bcQueue({ kind: 'open', snap: bcSnap() });
  if (!v && was) { const id = bcPid(false); try { localStorage.removeItem(BC_TQ); } catch (e) {} if (id) fetch(BC_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'stats_delete', pid: id }) }).catch(() => {}); }
}
// on open: send a summary if they agreed; ask once (after the tutorial, outside a shift, with no other sheet open) if they haven't been asked
setTimeout(() => { if (S.settings.shareStats === true) bcQueue({ kind: 'open', snap: bcSnap() }); }, 3000);

// ---- Stats with email (Dec 30). Giving an email on the download page now also shares game stats (the page says so next to the box).
// The page leaves a flag on this device and adds st=1 to the game link (for a link opened on another device). Applied once: after that the Settings switch decides.
const BC_STATSOKK = 'barista-city-statsok';
(function bcStatsFromGet() {
  let ok = false; try { ok = new URLSearchParams(location.search).get('st') === '1' || localStorage.getItem(BC_STATSOKK) === '1'; } catch (e) {}
  if (!ok) return;
  try { localStorage.removeItem(BC_STATSOKK); } catch (e) {}
  if (S.settings.statsAuto) return;
  S.settings.statsAuto = Date.now(); S.settings.statsAutoNote = true; S.settings.statsEmailAsked = true;
  S.settings.shareStats = true; S.settings.shareSeen = true; save();      // the open summary above sends the first snapshot
})();
// One offer card per break between shifts. Other offer cards can call bcBreakTake() too, so two never stack in one break.
function bcBreakFree() { return window.bcOfferBreak !== ((S.stats && S.stats.shifts) || 0); }
function bcBreakTake() { const n = (S.stats && S.stats.shifts) || 0; if (window.bcOfferBreak === n) return false; window.bcOfferBreak = n; return true; }
// Between shifts: tutorial done, no shift running, on the bar or a tab's main screen, and no other pop-up, tour or overlay up.
function bcFreeNow() {
  if (!S.tutDone || (G.running && !G.ended) || G.artOpen || TOUR || (typeof INBOX !== 'undefined' && INBOX && INBOX.popping)) return false;
  if (!$('sheet').hidden && !($('sheet').classList.contains('hub') && NAV.root)) return false;
  if (document.querySelector('.pauseBox:not([hidden]), #pause:not([hidden])')) return false;
  return !['inPop', 'jnFx', 'chOv', 'mvDev', 'tour', 'gdPop'].some(id => { const el = $(id); return el && !el.hidden && el.style.display !== 'none'; });
}
// a pop-up card over the screen they are on (same look as update notes; id inPop so notes and messages wait their turn)
function bcStatsPop(k, title, body, note, yes, no, onYes, onNo) {
  if (typeof INBOX !== 'undefined' && INBOX) INBOX.popping = true;
  const el = document.createElement('div'); el.id = 'inPop'; el.className = 'inPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="inCard stPop"><span class="inK">${k}</span><b>${title}</b><p>${body}</p><p class="stPopNote">${note}</p><button class="inOk" id="stPopYes">${yes}</button><button class="stPopNo" id="stPopNo">${no}</button></div>`;
  document.body.appendChild(el);
  try { SFX.play('ding'); } catch (e) {}
  const close = fn => { try { SFX.play('pop'); } catch (e) {} el.remove(); if (typeof INBOX !== 'undefined' && INBOX) INBOX.popping = false; fn(); };
  $('stPopYes').onclick = () => close(onYes); $('stPopNo').onclick = () => close(onNo);
  return el;
}
const BC_STATS_WHAT = 'Your level, scores, drinks, latte art, shift results, device type and rough location, shown next to your email. Turn them off anytime in Settings, and what was sent is deleted.';
// New download that gave an email: say once that stats are on, with Turn off right there.
function bcStatsOnNote() {
  S.settings.statsAutoNote = false; save();
  return bcStatsPop('GAME STATS', 'Your game stats are on', 'You gave your email on the download page, so your play stats go to the developer to help tune the game.', BC_STATS_WHAT,
    'Got it', 'Turn off', () => {}, () => { bcSetShare(false); toast('Stats sharing is off. What was sent is being deleted.'); });
}
// Players who gave an email before this change: asked once, between shifts, never turned on without a tap.
function bcStatsEmailCard() {
  S.settings.statsEmailAsked = true; save();
  return bcStatsPop('HELP IMPROVE BARISTA CITY', 'Share your game stats?', 'You\u2019re on the update list. Sharing your play stats too helps the developer see how players do and tune the game.', BC_STATS_WHAT,
    'Share my stats', 'Not now', () => { bcSetShare(true); toast('Thanks! Your stats will help tune the game.', 'good'); },
    () => { if (S.settings.shareStats !== true) { S.settings.shareSeen = true; save(); } });
}
const bcOpenAt = Date.now(), bcAskFast = !!window.__bcAskFast;            // tests run the checks fast
const bcAskTimer = setInterval(() => {
  const hasEmail = typeof bcEmailFile === 'function' && !!bcEmailFile();
  const note = S.settings.statsAutoNote === true && S.settings.shareStats === true;
  const emailAsk = hasEmail && S.settings.shareStats !== true && !S.settings.statsEmailAsked;
  const plainAsk = !hasEmail && !S.settings.shareSeen;
  if (!note && !emailAsk && !plainAsk) { if (hasEmail || S.settings.shareSeen) clearInterval(bcAskTimer); return; }
  if (!bcFreeNow()) return;
  if (note) { if (bcBreakTake()) bcStatsOnNote(); return; }
  if (emailAsk) { if (Date.now() - bcOpenAt > (bcAskFast ? 200 : 20000) && bcBreakTake()) bcStatsEmailCard(); return; }
  if ($('sheet').hidden && bcBreakTake()) bcStatsNotice();
}, bcAskFast ? 100 : 5000);
window.addEventListener('online', () => bcFlush());
Object.assign(window.__bc, { bcBreakFree, bcStatsEmailCard, bcStatsOnNote, bcBreakTake, bcFreeNow, bcSnap, bcQueue, bcFlush, bcStatsNotice, bcSetShare, bcPid, bcStatsSync, bcLeave, bcPlayTick });
