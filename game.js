// Barista City — a hands-on barista game. You stand behind the bar and drag the real tools:
// portafilter, grinder, tamper, cups, pitcher, milk, syrups. Machines run by themselves while you juggle orders.
'use strict';
{
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1);
const SAVE_KEY = 'barista-city-v1';

// ---------------- Save ----------------
const fresh = () => ({ v: 2, lvl: 1, xp: 0, coins: 40, rep: 3, gear: {}, quests: [],
  stats: { served: 0, five: 0, shifts: 0, walkouts: 0, bestShift: 0, bestArt: 0, drinks: {} },
  settings: { mode: 'easy', music: 0.5, amb: 0.6, sfx: 0.85, muted: false }, welcomed: false, tutDone: false });
let S = fresh();
try { const raw = localStorage.getItem(SAVE_KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) {}
S.settings = Object.assign(fresh().settings, S.settings || {});
S.stats = Object.assign(fresh().stats, S.stats || {});
// Prep tools (Dev build 126): the WDT tool and the puck screen became their own upgrade lines. An old WDT keeps a basic WDT,
// an old palm distributor keeps the WDT and becomes the new distributor, and the old bottomless portafilter's screen comes along.
if (!S.prepV) { const g = S.gear = S.gear || {}, d = g.dist || 0; if (d >= 1) { g.wdt = Math.max(g.wdt || 0, 1); g.dist = d >= 2 ? 1 : 0; } if ((g.portafilter || 0) >= 1) g.screen = Math.max(g.screen || 0, 1); S.prepV = 1; }
if (!S.settings.mode) S.settings.mode = S.settings.coach === false ? 'pro' : 'easy';
// One-time fill for saves made before the Brag stats existed: only what the old save proves, marked as "at least".
if (!S.stats.backfill && S.stats.served > 0 && ['bestStreak', 'perfectShots', 'quests', 'cleanShifts'].some(k => S.stats[k] === undefined)) {
  const st = S.stats, est = {}, qs = S.quests || [];
  const sq = qs.find(q => q && q.kind === 'shot'); if (sq && sq.prog > (st.perfectShots || 0)) { st.perfectShots = Math.max(st.perfectShots || 0, sq.prog); est.shots = 1; }
  if (st.five > 0) { const f = Math.ceil(st.five / (st.served - st.five + 1)); if (f > (st.bestStreak || 0)) { st.bestStreak = f; est.streak = f; } }
  const later = qs.filter(q => q && (q.kind === 'art' || q.kind === 'plant' || q.kind === 'milk' || (q.kind === 'coins' && q.need > 70) || (q.kind === 'drink' && q.need > 2))).length;
  if (later > (st.quests || 0)) { st.quests = Math.max(st.quests || 0, later); est.quests = 1; }
  if (st.shifts - st.walkouts > (st.cleanShifts || 0)) { st.cleanShifts = Math.max(st.cleanShifts || 0, st.shifts - st.walkouts); est.clean = 1; }
  st.est = est; st.backfill = new Date().toISOString().slice(0, 10);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
}
function save() { if (window.__bcHold) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }   // __bcHold: an import is reloading the page, so nothing may write over it
const tier = id => S.gear[id] || 0;
const mode = () => G.tutorial ? 'easy' : (S.settings.mode || 'easy');
const coachOn = () => mode() !== 'pro';
const MODES = {
  easy: { name: 'Easy', text: 'The item to drag glows with a path to where it goes. Machines start as soon as you load them. Patient guests. Coins ×0.9.', pay: 0.9 },
  barista: { name: 'Barista', text: 'The hint bar tells you the next step, without the glow. You tap to start each machine and choose the foam.', pay: 1 },
  pro: { name: 'Pro', text: 'No hints at all. Tap a guest to read the order. 15% more coins.', pay: 1.15 } };

// ---------------- Runtime state ----------------
const G = { running: false, practice: false, tutorial: false, t: 0, dur: 210, spawnIn: 2, guests: [], activeId: null, nextId: 1, res: null, ended: false };
let jobs = [];             // running machine work
let choice = null;         // open choice panel {g, key}
let resultTimer = null;
const newDrink = () => ({ cup: null, layers: [], shot: null, water: 0, waterBeforeShot: false, milk: null, pumps: {},
  toppings: [], whip: false, ice: false, iceCream: false, art: null, shotAfterMilk: false,
  coldWater: 0, coldBrew: 0, stirred: false, blended: false, coldFoam: null });
const active = () => G.guests.find(g => g.id === G.activeId && g.state !== 'leaving') || null;
const capacity = () => 3 + tier('counter');
const groupCount = () => [1, 2, 2, 3][tier('machine')];
// Espresso machine tiers (Dev build 82, his ask): speed you can feel, steadier milk and shots on better machines,
// smart group screens on the top tier (shown on Easy and Barista; Pro can switch them off in Settings).
// steam/brew = seconds; foam = foam spread (± % points); temp = milk temperature spread (± °C), th = how much each
// thermometer tier narrows it; shot = shot yield/time spread multiplier (the scale sets the base); q = shot quality bonus.
// Build 83 (his ask: new things go only to players with an invite): the new machines ride on the early-access grant
// (featOn('farms')); every other player keeps the old machine values (MACH_OLD), exactly as before.
const MACH = { steam: [7, 5.8, 4.8, 4], brew: [9.5, 8.2, 7, 6], foam: [4.2, 3.2, 2.2, 1.2], temp: [5, 4, 3, 2], th: [1, 0.5, 0.2], shot: [1.25, 1, 0.8, 0.6], q: [0, 0.03, 0.06, 0.09] };
const MACH_OLD = { steam: [7, 6, 5.5, 5], brew: [9.5, 8.5, 8, 7.5], foam: [2, 2, 2, 2], temp: [4, 4, 4, 4], th: [1, 0.5, 0.25], shot: [1, 1, 1, 1], q: [0, 0.03, 0.06, 0.09] };
const machNew = () => featOn('farms');
const mach = k => (machNew() ? MACH : MACH_OLD)[k][k === 'th' ? tier('thermo') : tier('machine')];
const smartScreens = () => machNew() && tier('machine') === 3 && (mode() !== 'pro' || S.settings.smartScreen !== false);
const wandCount = () => tier('machine') >= 1 || tier('pitcher') >= 2 ? 2 : 1;
// Prep tools (Dev build 126, his ask). add = how much each tool evens the coffee bed (0.85 by hand, 1 = perfect);
// dur = seconds the tool takes; spray loss = grams static keeps in the grinder (no spray, then each tier);
// screen ch = channeling chance multiplier, time = shot time spread multiplier, q = shot quality bonus.
const PREP = { wdt: { add: [0, 0.09, 0.12, 0.15], dur: [0, 1.2, 0.9, 0.5] }, dist: { add: [0, 0.06], dur: [0, 0.7] },
  spray: { loss: [0.3, 0.12, 0.04, 0], add: [0, 0.02, 0.03, 0.04] }, screen: { ch: [1, 0.55, 0.3, 0.12], time: [1, 0.85, 0.7, 0.6], q: [0, 0.01, 0.02, 0.03] } };
const autoMist = () => tier('spray') === 3, autoScreen = () => tier('screen') === 3;
function prepBed(pr) {
  const add = (pr.wdt ? PREP.wdt.add[pr.wdt] : 0) + (pr.lev ? PREP.dist.add[1] : 0) + (pr.mist ? PREP.spray.add[pr.mist] : 0);
  return Math.min(1.02, 0.85 + add + rnd(-0.05, 0.04) * (1 - 0.6 * Math.min(1, add / 0.2)));
}
// a less even bed lets water find a path through it; a puck screen spreads the water and stops most of it
const chanChance = (bed, scr) => clamp((0.88 - bed) * 3.5, 0, 0.5) * PREP.screen.ch[scr || 0];

function toast(msg, cls = '') {
  const d = document.createElement('div'); d.textContent = msg; if (cls) d.className = cls;
  $('toast').appendChild(d); setTimeout(() => d.remove(), 2600);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
}
function volume(d) { return d.layers.reduce((a, l) => a + l.ml, 0) + (d.milk && !d.milk.cold ? d.milk.ml * d.milk.foam / 100 : 0); }
// ---------------- Early access: new features unlock per device after the player accepts an emailed invite ----------------
// The code ships to everyone; a feature only shows when this device holds a grant from the server (bc edge function:
// features / invite / claim). The grant list is cached in localStorage so the game starts offline with the right features.
// Not a hard lock: the code is in the page. It decides what the game shows, not who can read the code.
const BC_FEATK = 'barista-city-feat-v1', BC_UNLOCKK = 'barista-city-unlock', BC_FEATDEV = 'barista-city-feat-dev';
const BC_FEATS = {
  farms: { name: 'Farm partners & bean calibration', short: 'Farm partners',
    pts: ['Partner with three Philippine coffee farms and read their letters', 'Keep a bean pantry, buy bags at your Farm stall and earn origin tips', 'Dial in each new bag in 3 test shots: grind, dose, yield and taste', 'Earn bean certificates and two new Journey stages', 'Faster espresso machines with steadier milk, and smart drip-tray screens on the Brevora Tre'] },
  camps: { name: 'Barista camps & 16 new latte arts', short: 'Barista camps',
    pts: ['Enroll in six barista camps, each with its own coach', 'Learn 16 new latte arts: swan, crown, 8-layer tulip, bear, unicorn, 3D foam art and more', 'Pass three-cup tests to graduate Bronze, Silver or Gold', 'Earn camp certificates, camp-only portraits and latte cups', 'Guests order your new arts and tip more for them', 'Compete in the Golden Pitcher Cup against six rival baristas for trophies, real plaques, trophy pitchers and fame', 'Star guests walk in once your café is famous: they rate you and sign your autograph book'] } };
// Beta 1.9.0 (his ask Dec 30, "Everything for everyone"): every feature is out for every player, no invite needed.
// Set BC_FEAT_OPEN to false to bring the invite gate back for a future feature.
// (Tests set window.BC_FEAT_GATE = true before the game loads to check the old invite flow, which stays in the code for later.)
const BC_FEAT_OPEN = !window.BC_FEAT_GATE;
let BC_FEAT = {};
try { BC_FEAT = JSON.parse(localStorage.getItem(BC_FEATK) || '{}') || {}; } catch (e) { BC_FEAT = {}; }
// Dev only: ?feat=all turns every feature on for testing on this device, ?feat=off turns that back off.
let BC_FEAT_ALL = false;
try {
  if (window.BC_ENV === 'dev') {
    const f = new URLSearchParams(location.search).get('feat');
    if (f === 'all') localStorage.setItem(BC_FEATDEV, 'all'); else if (f === 'off') localStorage.removeItem(BC_FEATDEV);
    BC_FEAT_ALL = localStorage.getItem(BC_FEATDEV) === 'all';
  }
} catch (e) {}
// First open on this device (for the "update waiting" notice in a player's first 7 days). Devices from before this build start counting now.
const BC_FIRSTK = 'barista-city-first', BC_NUDGEK = 'barista-city-ftnudge', BC_ASKEDK = 'barista-city-early-asked';
try { if (!localStorage.getItem(BC_FIRSTK)) localStorage.setItem(BC_FIRSTK, String(Date.now())); } catch (e) {}
// Email on file for this device (set here, by the download page, or found on the server by device id / download link), so we never ask twice.
const BC_EMAILK = 'barista-city-email';
const bcMask = e => { const [u, d] = String(e || '').split('@'); return u && d ? u[0] + '***@' + d : ''; };
function bcEmailFile() { try { const o = JSON.parse(localStorage.getItem(BC_EMAILK) || 'null'); return o && o.m ? o : null; } catch (e) { return null; } }
function bcEmailKeep(masked, early) { try { if (window.bcTrack) window.bcTrack('email'); } catch (e) {} try { const o = bcEmailFile() || {}; localStorage.setItem(BC_EMAILK, JSON.stringify({ m: masked || o.m, early: !!(early || o.early) })); } catch (e) {} }
function bcDlToken() { try { return localStorage.getItem('barista-city-dltoken') || null; } catch (e) { return null; } }
// Ties this device's game (pid) to the email left on the download page or in the game, so the CRM can show the same person.
// The download page writes the masked email into this browser too, so "email on file" alone doesn't mean the server knows
// which game it belongs to: until the server confirms the link (BC_ELINKK = this pid), ask once per open.
const BC_ELINKK = 'barista-city-emaillink';
function bcEmailLinked(pid) { try { return !!pid && localStorage.getItem(BC_ELINKK) === pid; } catch (e) { return false; } }
function bcEmailCheck() {                                   // once per open, only while we don't know yet
  if (!window.fetch) return;
  const file = bcEmailFile(), tok = bcDlToken(), pid = bcPid(!!(tok || file)); if (!pid) return;
  if (file && bcEmailLinked(pid)) return;
  bcSend({ action: 'email_status', pid, token: tok, on_file: !!file }).then(j => {
    if (j && j.has) { try { localStorage.setItem(BC_ELINKK, pid); } catch (e) {} bcEmailKeep(j.masked, j.early); if (j.early) { try { localStorage.setItem(BC_ASKEDK, '1'); } catch (e) {} } }
  }).catch(() => {});
}
function featOn(id) { return BC_FEAT_OPEN ? !!BC_FEATS[id] : BC_FEAT_ALL || !!BC_FEAT[id]; }
function featSet(list) {
  const nx = {}; (list || []).forEach(id => { if (BC_FEATS[id]) nx[id] = 1; });
  const gained = Object.keys(nx).filter(id => !BC_FEAT[id]), lost = Object.keys(BC_FEAT).filter(id => !nx[id]);
  BC_FEAT = nx; try { localStorage.setItem(BC_FEATK, JSON.stringify(nx)); } catch (e) {}
  return { gained, lost };
}
const featInShift = () => typeof G !== 'undefined' && G.running && !G.ended && !G.practice;
// A change of hash alone doesn't reload the page, so set the address first, then reload for real.
function featReload(hash) {
  const u = new URL(location.href); u.searchParams.delete('unlock'); u.hash = hash || '';
  try { history.replaceState(null, '', u.href); } catch (e) {}
  location.reload();
}
// bcSend with a time limit, so a slow network shows a message instead of waiting forever.
function featSend(body, ms) {
  return Promise.race([bcSend(body), new Promise((_, no) => setTimeout(() => no(new Error('This is taking too long. Check your connection and tap Get the update again.')), ms || 15000))]);
}

// The invite link opens the game with ?unlock=TOKEN (the download gate keeps it for a first visit).
function featPendingToken() {
  let t = null;
  try { t = new URLSearchParams(location.search).get('unlock'); } catch (e) {}
  if (t && /^[A-Za-z0-9_-]{16,64}$/.test(t)) { try { localStorage.setItem(BC_UNLOCKK, t); } catch (e) {} }
  else { try { t = localStorage.getItem(BC_UNLOCKK); } catch (e) {} }
  if (location.search.includes('unlock=')) { try { const u = new URL(location.href); u.searchParams.delete('unlock'); history.replaceState(null, '', u.href); } catch (e) {} }
  return t && /^[A-Za-z0-9_-]{16,64}$/.test(t) ? t : null;
}
const featDrop = () => { try { localStorage.removeItem(BC_UNLOCKK); } catch (e) {} };
const featPts = id => `<ul class="ftPts">${(BC_FEATS[id] ? BC_FEATS[id].pts : []).map(p => `<li>${p}</li>`).join('')}</ul>`;
function featClaimUI(token) {
  if (featInShift()) { toast('Your update invite is waiting. Finish the shift to open it.', 'good'); return; }
  openSheet(`<div class="ftCard"><span class="ftK">EARLY ACCESS INVITE</span><h2>Get the update</h2><p class="note" id="ftInfo">Checking your invite…</p><div id="ftAct"></div></div>`, true);
  const pid = bcPid(true), act = h => { const a = $('ftAct'); if (a) a.innerHTML = h; }, info = h => { const a = $('ftInfo'); if (a) a.innerHTML = h; };
  const bad = msg => { featDrop(); info(msg); act(`<button class="big" id="ftOk">Back to the café</button>`); $('ftOk').onclick = () => { closeSheet(); openHome(); }; };
  featSend({ action: 'invite', pid, token }).then(j => {
    const f = BC_FEATS[j.feature] || { name: j.name || 'New feature', pts: [] };
    if (j.status === 'already') { featDrop(); featSet(Object.keys(BC_FEAT).concat(j.feature)); featReload('unlocked=' + j.feature); return; }
    if (j.status === 'invalid') return bad('This invite link isn\u2019t valid. Check that the whole link from the email was opened.');
    if (j.status === 'expired') return bad(`This invite for ${f.name} has expired. Reply to the email and ask for a new one.`);
    if (j.status === 'revoked') return bad('This invite was turned off by the developer.');
    if (j.status === 'full') return bad('This invite has already been used on its 3 devices. Reply to the email if you need it on another phone.');
    info(`<b>${f.name}</b> is ready for you.`);
    act(`${featPts(j.feature)}<p class="note">Tap below on the phone you play on. It unlocks on this device only${j.devices_left > 1 ? `, and the same email link works on ${j.devices_left - 1} more of your devices` : ''}. Your progress stays as it is.</p>
      <button class="big" id="ftGet">Get the update</button><button class="big warm" id="ftLater" style="margin-top:8px">Not now</button><p class="note" id="ftMsg"></p>`);
    $('ftLater').onclick = () => { closeSheet(); openHome(); };
    $('ftGet').onclick = async () => {
      $('ftGet').disabled = true; $('ftMsg').textContent = 'Unlocking…';
      try {
        const r = await featSend({ action: 'claim', pid, token });
        if (r.status === 'ok' || r.status === 'already') { featDrop(); featSet(Object.keys(BC_FEAT).concat(r.feature)); try { SFX.play('ding'); } catch (e) {} $('ftMsg').textContent = 'Unlocked! Opening it now…'; featReload('unlocked=' + r.feature); }
        else { $('ftMsg').textContent = r.status === 'full' ? 'This invite has already been used on its 3 devices.' : 'That didn\u2019t work. Please open the email link again.'; $('ftGet').disabled = false; }
      } catch (e) { $('ftMsg').textContent = e.message; $('ftGet').disabled = false; $('ftGet').textContent = 'Try again'; }
    };
  }).catch(e => { info(e.message + ' Your invite is kept, so it opens again next time.'); act(`<button class="big" id="ftOk">Back to the café</button>`); $('ftOk').onclick = () => { closeSheet(); openHome(); }; });
}
// The "unlocked" moment after the page comes back with the feature on.
function featCelebrate(id) {
  const f = BC_FEATS[id]; if (!f || !featOn(id)) return;
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {}
  openSheet(`<div class="ftCard ftWin"><div class="ftBurst" aria-hidden="true">${'<i></i>'.repeat(14)}</div><span class="ftK">UNLOCKED ON THIS DEVICE</span><h2>${f.name}</h2>${featPts(id)}
    <p class="note">You're one of the first players to get it. Tell the developer what you think in About &gt; Rate it.</p>
    <button class="big" id="ftGo">${id === 'camps' ? 'See the camps' : 'Meet the farms'}</button><button class="big warm" id="ftHome" style="margin-top:8px">Back to the café</button></div>`, true);
  try { SFX.play('ding'); } catch (e) {}
  $('ftGo').onclick = () => { closeSheet(); if (id === 'farms' && typeof openFarms === 'function') openFarms(); else if (id === 'camps' && typeof openCamps === 'function') openCamps(); else openHome(); };
  $('ftHome').onclick = () => { closeSheet(); openHome(); };
}
// On open and when coming back: ask the server which features this device holds.
function featRefresh() {
  const pid = bcPid(false); if (!pid || !window.fetch) return;
  bcSend({ action: 'features', pid }).then(j => {
    if (!j || !Array.isArray(j.features)) return;
    const ch = featSet(j.features); if (!ch.gained.length && !ch.lost.length) return;
    if (featInShift()) return;                                   // takes effect on the next open
    const key = 'bc-feat-' + JSON.stringify(BC_FEAT); let tried = false; try { tried = sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (e) {}
    if (!tried) featReload(ch.gained.length ? 'unlocked=' + ch.gained[0] : '');
  }).catch(() => {});
}
// A small card in a player's first 7 days when an update exists that this device doesn't have yet.
// At most 3 times, 2 days apart, never during a shift, never after they asked for invites.
function featNudgeDue() {
  if (featInShift() || typeof S === 'undefined' || !S.tutDone) return null;
  const miss = Object.keys(BC_FEATS).filter(id => !featOn(id)); if (!miss.length) return null;
  let first = 0, n = { c: 0, t: 0 }, asked = false;
  try { first = +localStorage.getItem(BC_FIRSTK) || 0; n = JSON.parse(localStorage.getItem(BC_NUDGEK) || '{"c":0,"t":0}'); asked = !!localStorage.getItem(BC_ASKEDK); } catch (e) {}
  const now = Date.now();
  if (asked || !first || now - first > 7 * 864e5 || n.c >= 3 || now - n.t < 2 * 864e5) return null;
  return miss[0];
}
function featNudge() {
  let force = false; try { force = window.BC_ENV === 'dev' && new URLSearchParams(location.search).get('nudge') === '1'; } catch (e) {}   // Dev only: ?nudge=1 previews the card
  const id = force ? Object.keys(BC_FEATS)[0] : featNudgeDue(); if (!id || document.getElementById('ftNudge')) return;
  try { const n = JSON.parse(localStorage.getItem(BC_NUDGEK) || '{"c":0,"t":0}'); localStorage.setItem(BC_NUDGEK, JSON.stringify({ c: (n.c || 0) + 1, t: Date.now() })); } catch (e) {}
  const el = document.createElement('div'); el.id = 'ftNudge'; el.className = 'ftNudge'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="ftNudgeTx"><b>Update waiting:</b> ${BC_FEATS[id].short}</span><button id="ftNudgeGo">See what's new</button><button id="ftNudgeX" aria-label="Not now">✕</button>`;
  document.body.appendChild(el);
  $('ftNudgeX').onclick = () => el.remove();
  const iv = setInterval(() => { if (!el.isConnected) return clearInterval(iv); if (featInShift() || Date.now() - t0 > 30000) { el.remove(); clearInterval(iv); } }, 1000), t0 = Date.now();
  $('ftNudgeGo').onclick = () => { el.remove(); featNudgeSheet(id); };
}
function featNudgeSheet(id) {
  const f = BC_FEATS[id];
  openSheet(`<div class="ftCard"><span class="ftK">UPDATE WAITING</span><h2>${f.name}</h2><p class="note">It's out now for players with an invite. Leave your email and the invite comes to you.</p>${featPts(id)}${featSettingsHtml()}<button class="ftLater" id="ftNudgeClose">Not now</button></div>`, true);
  featSettingsBind();
  $('ftNudgeClose').onclick = () => closeSheet();
}
function featStart() {
  if (BC_FEAT_OPEN) {                                           // nothing to unlock: an old invite link just says so
    const t0 = featPendingToken(); featDrop();
    try { if (/unlocked=/.test(location.hash)) history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {}
    if (t0) setTimeout(() => toast('Good news: farms, camps, the Golden Pitcher Cup and star guests are now on for every player. No invite needed.', 'good'), 1200);
    setTimeout(bcEmailCheck, 3500);
    return;
  }
  const m = location.hash.match(/unlocked=([a-z0-9-]+)/);
  const t = featPendingToken();
  if (m && featOn(m[1])) setTimeout(() => featCelebrate(m[1]), 700);
  else if (t) setTimeout(() => featClaimUI(t), 900);
  if (BC_FEAT_ALL) setTimeout(() => toast('Dev: every early-access feature is on (?feat=off to stop)'), 1200);
  setTimeout(featRefresh, 2500);
  setTimeout(bcEmailCheck, 3500);
  if (!m && !t) setTimeout(featNudge, /[?&]nudge=1/.test(location.search) ? 1500 : 6000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) featRefresh(); });
}
// Settings: what this device has unlocked, and the opt-in for invite emails.
function featSettingsHtml() {
  if (BC_FEAT_OPEN) return '';                                    // no invites any more: everything is on
  const on = Object.keys(BC_FEATS).filter(featOn), f = bcEmailFile();
  const head = `<h3>Early access</h3><p class="note">${on.length ? 'Unlocked on this device: ' + on.map(id => BC_FEATS[id].name).join(', ') + '. ' : ''}`;
  if (f && f.early) return head + `You're on the early access list. Invites go to ${f.m}.</p>`;
  if (f) return head + `New features come to players who accept an email invite first. We have your email (${f.m}), so there's nothing to type.</p>
    <label class="bcCheck"><input type="checkbox" id="ftEmailOk"> Yes, email me invites to try new Barista City features before everyone else.</label>
    <button class="big warm" id="ftJoin">Get early access invites</button><p class="note" id="ftJoinMsg"></p>`;
  return head + `${on.length ? '' : 'New features come to players who accept an email invite first. Leave your email to get invites.'}</p>
    <input id="ftEmail" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" style="width:100%;box-sizing:border-box">
    <label class="bcCheck"><input type="checkbox" id="ftEmailOk"> Yes, email me invites to try new Barista City features before everyone else.</label>
    <button class="big warm" id="ftJoin">Get early access invites</button><p class="note" id="ftJoinMsg"></p>`;
}
function featSettingsBind() {
  const b = $('ftJoin'); if (!b) return;
  b.onclick = async () => {
    const em = $('ftEmail') ? $('ftEmail').value.trim() : '', tx = $('ftJoinMsg');
    if (!$('ftEmailOk').checked) { tx.textContent = 'Tick the box so we know you want the invites.'; return; }
    tx.textContent = 'Sending…';
    try {
      if (!$('ftEmail')) { const j = await bcSend({ action: 'early', pid: bcPid(true), token: bcDlToken() }); if (!j || !j.has) { try { localStorage.removeItem(BC_EMAILK); } catch (e) {} tx.textContent = "We couldn't find your email. Open Settings again to type it."; return; } try { localStorage.setItem(BC_ELINKK, bcPid(true)); } catch (e) {} bcEmailKeep(j.masked, true); }
      else { const j = await bcSend({ action: 'email', email: em, agree: true, early: true, pid: bcPid(true), token: bcDlToken(), source: 'early-access', consent_text: 'Yes, email me invites to try new Barista City features before everyone else.' }); try { localStorage.setItem(BC_ELINKK, bcPid(true)); } catch (e) {} bcEmailKeep((j && j.masked) || bcMask(em.toLowerCase()), true); }
      try { localStorage.setItem(BC_ASKEDK, '1'); } catch (e) {} const nz = document.getElementById('ftNudge'); if (nz) nz.remove(); tx.textContent = "You're on the early access list. The invite comes by email; open its link on this phone."; }
    catch (e) { tx.textContent = e.message; }
  };
}
function genSpec(lv) {
  const pool = unlockedDrinks(lv);
  const weights = pool.map(d => (1 + (d.lvl >= lv - 1 ? 0.8 : 0)) * tbDrinkW(d));   // weather on the patio (tables.js)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0), d = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { d = pool[i]; break; } }
  return specFor(d, lv, true);
}
function specFor(d, lv, mods) {
  const s = { id: d.id, name: d.name, cup: d.cup, shot: d.shot || null, water: d.water || 0, waterFirst: !!d.waterFirst,
    milk: d.milk || 0, foam: d.foam || 'none', milkType: d.milkType || 'whole', cold: !!d.cold, temp: [55, 65],
    pumps: Object.assign({}, d.pumps || {}), toppings: [...(d.toppings || [])], whip: !!d.whip, ice: !!d.ice,
    iceCream: !!d.iceCream, shotLast: !!d.shotLast, artOk: !!d.art, art: null, mods: [], price: d.price,
    coldWater: d.coldWater || 0, coldBrew: d.coldBrew || 0, stir: !!d.stir, coldFoam: !!d.coldFoam, foamMilk: d.foamMilk || null, blend: !!d.blend };
  if (!mods) return s;
  if (s.milk && !d.milkType && lv >= 2 && Math.random() < 0.35) {
    s.milkType = pick(['oat', 'oat', 'almond', 'soy', 'skim']); s.mods.push(MILKS[s.milkType].name);
  }
  if (s.milk && !s.cold && lv >= 3 && Math.random() < 0.1) {
    if (Math.random() < 0.5) { s.temp = [66, 72]; s.mods.push('Extra hot'); } else { s.temp = [45, 52]; s.mods.push('Kids temp'); }
  }
  if (['latte', 'cappuccino', 'flatwhite', 'breve', 'americano', 'icedlatte', 'coldbrew', 'icedamericano'].includes(s.id) && Math.random() < 0.32) {
    const syr = Object.entries(SYRUPS).filter(([k, v]) => v.kind === 'syrup' && v.lvl <= lv).map(([k]) => k);
    const k = pick(syr), n = { demi: 1, glass: 1, cap: 1, tulip: 2, latte: 3, iced: 3 }[s.cup];
    s.pumps[k] = n; s.mods.push(`${SYRUPS[k].name} ×${n}`);
  }
  if (['cappuccino', 'latte', 'mocha', 'flatwhite'].includes(s.id) && Math.random() < 0.28) {
    const k = pick(Object.keys(TOPPINGS).filter(k => k !== 'drizzle' && TOPPINGS[k].lvl <= lv && !s.toppings.includes(k)));
    if (k) { s.toppings.push(k); s.mods.push(`${TOPPINGS[k].name} on top`); }
  }
  if (s.id === 'mocha' && Math.random() < 0.35) { s.whip = true; s.mods.push('Whipped cream'); }
  if (s.artOk && lv >= 3 && Math.random() < 0.38) {
    const pats = Object.keys(LATTE_ART).filter(k => k !== 'free' && LATTE_ART[k].lvl <= lv);
    const cp = campOrderArts();                                   // graduated camp arts (early access) join the orders
    s.art = cp.length && Math.random() < 0.45 ? pick(cp) : pick(pats); s.mods.push(`${LATTE_ART[s.art].name} art please`);
  }
  return s;
}
function specLine(s) {
  const p = [CUPS[s.cup].name + ' ' + CUPS[s.cup].size];
  if (s.iceCream) p.push('1 scoop ice cream');
  if (s.ice) p.push('ice');
  for (const [k, n] of Object.entries(s.pumps)) p.push(`${SYRUPS[k].name} ×${n}`);
  if (s.water && s.waterFirst) p.push(`${s.water} ml hot water first`);
  if (s.coldWater) p.push(`${s.coldWater} ml cold water`);
  if (s.coldBrew) p.push(`${s.coldBrew} ml cold brew`);
  if (s.shot && !s.shotLast) p.push(SHOTS[s.shot].name.toLowerCase() + ' ' + SHOTS[s.shot].yield.join('–') + ' g');
  if (s.water && !s.waterFirst) p.push(`${s.water} ml hot water`);
  if (s.milk) p.push(`${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}${s.cold ? ' (cold)' : ', ' + FOAMS[s.foam].name.toLowerCase() + ' ' + FOAMS[s.foam].range.join('–') + '%, ' + s.temp.join('–') + ' °C'}`);
  if (s.shot && s.shotLast) p.push('shots poured on top last');
  if (s.stir) p.push('stir with the bar spoon');
  if (s.blend) p.push('blend until smooth');
  if (s.coldFoam) p.push(`cold foam on top (${MILKS[s.foamMilk || s.milkType].name.toLowerCase()})`);
  if (s.whip) p.push('whipped cream');
  for (const k of s.toppings) p.push(TOPPINGS[k].name.toLowerCase());
  if (s.art) p.push(LATTE_ART[s.art].name.toLowerCase() + ' latte art');
  return p.join(' · ');
}

const SKINS = ['#f3d2b3', '#e5b48f', '#c98d62', '#a46a43', '#7a4b2d', '#5a361f'];
const HAIRS = ['#2a1a12', '#4b2e1c', '#7a4a24', '#c58b3f', '#e3c27a', '#8a8a8a', '#a3362b', '#1e1e2a'];
const SHIRTS = ['#2aa392', '#e2564a', '#3c6fb4', '#f2b632', '#8e5bb5', '#5c8a3c', '#e98aa6', '#2f3b52', '#d98a3a'];
function inRange(v, [a, b]) { return v >= a && v <= b; }
function bandScore(v, [a, b], tol) { if (mode() === 'easy') tol *= 1.7; if (v >= a && v <= b) return 1; const d = v < a ? a - v : v - b; return clamp(1 - d / tol, 0, 1); }
function starRow(n) {
  const p = '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/>';
  return `<div class="stars">${[1, 2, 3, 4, 5].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}">${p}</svg>`).join('')}</div>`;
}
function checkList(items) {
  return `<ul class="checks">${items.map(i => `<li class="${i.s >= 0.85 ? 'g' : i.s >= 0.5 ? 'm' : 'b'}"><i>${i.s >= 0.85 ? '✓' : i.s >= 0.5 ? '~' : '✗'}</i><span>${i.label}<small>${i.note}</small></span><em>${Math.round(i.s * 100)}%</em></li>`).join('')}</ul>`;
}
function cupSVG(cupId, d, opt = {}) {
  if (!cupId) return `<svg viewBox="0 0 64 72"><ellipse cx="32" cy="66" rx="22" ry="4" fill="rgba(0,0,0,.25)"/><path d="M14 24h36l-4 40H18z" fill="none" stroke="rgba(247,239,226,.35)" stroke-width="2" stroke-dasharray="4 3"/></svg>`;
  const c = CUPS[cupId], w = c.w * 22, h = c.h * 44, top = 66 - h, bot = 64, bw = w * (c.glass ? 0.85 : 0.72);
  const body = `M${32 - w} ${top} L${32 + w} ${top} L${32 + bw} ${bot - 4} Q${32 + bw} ${bot} ${32 + bw - 4} ${bot} L${32 - bw + 4} ${bot} Q${32 - bw} ${bot} ${32 - bw} ${bot - 4} Z`;
  const inner = `M${32 - w + 2} ${top + 1} L${32 + w - 2} ${top + 1} L${32 + bw - 2} ${bot - 2} L${32 - bw + 2} ${bot - 2} Z`;
  const id = 'c' + Math.random().toString(36).slice(2, 8), H = bot - 2 - (top + 1);
  let y = bot - 2, layers = '';
  const L = d ? d.layers : [];
  for (const l of L) { const lh = l.ml / c.ml * H; if (lh <= 0) continue; y -= lh; layers += `<rect x="0" y="${y}" width="64" height="${lh + 0.6}" fill="${l.color}"/>`;
    if (l.k === 'shot' && lh > 1.5) layers += `<rect x="0" y="${y}" width="64" height="${Math.min(2.5, lh * 0.3)}" fill="#c98a4b" opacity=".85"/>`; }
  if (d && d.milk && !d.milk.cold && d.milk.foam > 0) { const fh = d.milk.ml * d.milk.foam / 100 / c.ml * H; y -= fh; layers += `<rect x="0" y="${y}" width="64" height="${fh + 0.6}" fill="#f8f0e2"/>`; }
  if (d && d.ice && !d.blended) for (let i = 0; i < 4; i++) layers += `<rect x="${24 + (i % 2) * 9}" y="${bot - 12 - i * 8}" width="8" height="7" rx="1.5" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.6)" stroke-width=".6"/>`;
  const surf = Math.max(top - 2, y);
  let extra = '';
  if (d && d.whip) extra += `<path d="M${32 - w + 3} ${surf} q4 -8 8 -3 q4 -9 9 -2 q5 -8 9 0 q4 -6 6 3 z" fill="#fffaf0" stroke="#e9dcc4" stroke-width=".6"/>`;
  if (d) d.toppings.forEach((k, j) => { for (let i = 0; i < 7; i++) extra += `<circle cx="${32 - w * 0.6 + (i * 37 + j * 11) % (w * 1.2)}" cy="${surf + (d.whip ? -4 : 0.8) + (i % 3) * 0.6}" r="${k === 'drizzle' ? 1.2 : 0.8}" fill="${TOPPINGS[k].color}"/>`; });
  const glass = c.glass;
  const handle = glass ? '' : `<path d="M${32 + w - 1} ${top + h * 0.18} q${10} 0 ${9} ${h * 0.3} q-1 ${h * 0.25} -${9 + (w - bw) * 0.6} ${h * 0.3}" fill="none" stroke="#f4ece0" stroke-width="3.2"/>`;
  const saucer = ['demi', 'cap', 'tulip'].includes(cupId) ? `<ellipse cx="32" cy="${bot + 1.5}" rx="${w + 8}" ry="3.4" fill="#efe6d8" stroke="#cdbfa9" stroke-width=".6"/>` : `<ellipse cx="32" cy="${bot + 2}" rx="${w + 3}" ry="2.4" fill="rgba(0,0,0,.25)"/>`;
  const over = d && d.cup && volume(d) > c.ml * 1.04 ? `<path d="M${32 + w} ${top} q2 6 0 12" stroke="${(L[L.length - 1] || {}).color || '#d7b48c'}" stroke-width="2.5" fill="none"/>` : '';
  return `<svg viewBox="0 0 64 72"><defs><clipPath id="${id}"><path d="${inner}"/></clipPath></defs>${saucer}${handle}
    <path d="${body}" fill="${glass ? 'rgba(220,235,240,.18)' : '#f4ece0'}" stroke="${glass ? 'rgba(255,255,255,.7)' : '#d8cbb6'}" stroke-width="1.2"/>
    <g clip-path="url(#${id})">${glass ? '' : `<path d="${inner}" fill="#e9dfcf"/>`}${layers}</g>
    ${glass ? '' : `<path d="${inner}" fill="none" stroke="rgba(0,0,0,.08)"/>`}${extra}${over}
    ${glass ? `<path d="M${32 - w + 3} ${top + 4} L${32 - bw + 3} ${bot - 6}" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>` : ''}</svg>`;
}
function idealDrink(s) {
  const d = newDrink(); d.cup = s.cup;
  if (s.iceCream) { d.iceCream = true; d.layers.push({ k: 'icecream', ml: 70, color: '#fbf1d6' }); }
  if (s.ice) { d.ice = true; d.layers.push({ k: 'ice', ml: 60, color: 'rgba(220,240,250,.55)' }); }
  for (const [k, n] of Object.entries(s.pumps)) d.layers.push({ k: 'syr-' + k, ml: n * PUMP_ML, color: SYRUPS[k].color });
  if (s.water && s.waterFirst) d.layers.push({ k: 'water', ml: s.water, color: '#a8c6d0' });
  const shotMl = s.shot ? (SHOTS[s.shot].yield[0] + SHOTS[s.shot].yield[1]) / 2 : 0;
  const milk = () => { if (s.milk) { d.milk = { type: s.milkType, ml: s.milk, foam: s.cold ? 0 : (FOAMS[s.foam].range[0] + FOAMS[s.foam].range[1]) / 2, temp: s.cold ? 5 : 60, cold: s.cold }; d.layers.push({ k: 'milk', ml: s.milk, color: s.shotLast ? MILKS[s.milkType].color : '#d7b48c' }); } };
  if (s.shotLast) milk();
  if (s.shot) d.layers.push({ k: 'shot', ml: shotMl, color: s.shotLast ? '#6b3d20' : '#3b2014' });
  if (s.water && !s.waterFirst) d.layers.push({ k: 'water', ml: s.water, color: '#5a3522' });
  if (!s.shotLast) milk();
  if (s.coldWater) { const i = d.layers.findIndex(l => l.k === 'shot'); d.layers.splice(i < 0 ? d.layers.length : i, 0, { k: 'cwater', ml: s.coldWater, color: '#bcd9e4' }); d.coldWater = s.coldWater; }
  if (s.coldBrew) d.coldBrew = s.coldBrew;
  if (s.coldBrew) d.layers.push({ k: 'cbrew', ml: s.coldBrew, color: '#3a2215' });
  if (s.stir) coldMix(d, false);
  if (s.blend) coldMix(d, true);
  if (s.coldFoam) d.layers.push({ k: 'cfoam', ml: 50, color: '#fdfaf3' });
  d.whip = s.whip; d.toppings = [...s.toppings];
  return d;
}

const MOUTHS = ['M-5 -50 q5 -4 10 0', 'M-4.5 -51 h9', 'M-5.5 -52 q5.5 5 11 0'];
function guestSVG(g) {
  const L = g.look, x = slotX(g.slot), leaving = g.state === 'leaving';
  const tx = g.state === 'walking' && !g.placed ? -60 : leaving && g.gone ? 470 : x;
  const hairs = [
    `<path d="M-17 -62 q0 -19 17 -19 q17 0 17 19 q-6 -9 -17 -9 q-11 0 -17 9z" fill="${L.hair}"/>`,
    `<path d="M-17 -60 q0 -21 17 -21 q17 0 17 21 q-5 -10 -17 -10 q-12 0 -17 10z" fill="${L.hair}"/><circle cx="0" cy="-84" r="8" fill="${L.hair}"/>`,
    `<path d="M-19 -40 v-22 q0 -20 19 -20 q19 0 19 20 v22 h-6 v-24 q-13 -6 -26 0 v24z" fill="${L.hair}"/>`,
    `${[-14, -7, 0, 7, 14].map((cx, i) => `<circle cx="${cx}" cy="${-74 - (i % 2) * 4}" r="7.5" fill="${L.hair}"/>`).join('')}`,
    `<path d="M-17 -64 q2 -16 17 -16 q15 0 17 16 z" fill="${L.hair}"/><path d="M-18 -66 q18 -10 36 0" stroke="${L.hair}" stroke-width="3" fill="none"/>`,
    `<path d="M-16 -66 q4 -14 16 -14 q12 0 16 14 q-8 -5 -16 -5 q-8 0 -16 5z" fill="${L.hair}"/>`
  ];
  const accs = ['', `<g fill="none" stroke="#1a1a1a" stroke-width="1.6"><circle cx="-6.5" cy="-60" r="4.5"/><circle cx="6.5" cy="-60" r="4.5"/><path d="M-2 -60h4"/></g>`,
    `<path d="M-19 -62 q0 -23 19 -23 q19 0 19 23" fill="none" stroke="#2b2b2b" stroke-width="3"/><rect x="-22" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/><rect x="15" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/>`,
    `<path d="M-18 -66 q0 -18 18 -18 q18 0 18 18 z" fill="${pick(SHIRTS)}"/><rect x="-19" y="-69" width="38" height="5" rx="2.5" fill="rgba(0,0,0,.25)"/>`, '', ''];
  const T = g.type;
  const badge = T === 'critic' ? `<rect x="-11" y="-22" width="22" height="9" rx="2" fill="#fff"/><text x="0" y="-15.5" font-size="6.5" text-anchor="middle" fill="#333" font-weight="800">PRESS</text>` :
    T === 'rush' ? `<path d="M-3 -34 l3 22 l3 -22 l-3 -4z" fill="#2f3b52"/>` : T === 'snob' ? `<path d="M-9 -36 q9 7 18 0" stroke="#fff" stroke-width="2.5" fill="none"/>` : '';
  return `<g class="guest${g.id === G.activeId ? ' active' : ''}" data-gid="${g.id}" style="transform:translate(${tx}px,150px)">
    <g class="bob" style="animation-delay:-${(g.id * 0.37) % 2}s">
    <ellipse class="halo" cx="0" cy="-4" rx="34" ry="8" fill="rgba(42,163,146,.55)"/>
    <path d="M-27 10 q0 -44 27 -44 q27 0 27 44z" fill="${L.shirt}"/>
    ${badge}
    <rect x="-6" y="-44" width="12" height="10" fill="${L.skin}"/>
    <circle cx="0" cy="-60" r="17" fill="${L.skin}"/>
    ${hairs[L.style]}
    <circle cx="-6.5" cy="-60" r="2.1" fill="#2a1a12"/><circle cx="6.5" cy="-60" r="2.1" fill="#2a1a12"/>
    <circle cx="-11" cy="-53" r="3" fill="#e98a8a" opacity=".35"/><circle cx="11" cy="-53" r="3" fill="#e98a8a" opacity=".35"/>
    <path class="mouth" d="${MOUTHS[2]}" stroke="#5a2a1a" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${accs[L.acc]}
    ${leaving ? '' : `<g transform="translate(0,-98)"><circle r="12" fill="#fbf4e6"/><circle class="ring-bg" r="9"/><circle class="ring" r="9" stroke-dasharray="56.5 56.5"/>
      <path d="M-4 -3h8l-1 6h-6z M4 -2q3 0 2.5 2.5q-.5 2 -3 1.5" fill="#6b3f26" stroke="#6b3f26" stroke-width="1"/></g>`}
    </g></g>`;
}
function sceneStatic() {
  const dec = tier('decor'), menu = unlockedDrinks(S.lvl).slice(-5).map(d => d.name);
  let s = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0e0"/><stop offset="1" stop-color="#f6d9b0"/></linearGradient>
    <pattern id="tiles" width="14" height="7" patternUnits="userSpaceOnUse"><rect width="14" height="7" fill="#f3ede2"/><path d="M0 6.5h14M7 0v7" stroke="#d9cfbf" stroke-width=".8"/></pattern>
    <radialGradient id="lamp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="rgba(255,214,140,.45)"/><stop offset="1" stop-color="rgba(255,214,140,0)"/></radialGradient></defs>
    <rect width="400" height="260" fill="#e7cfaa"/><rect y="0" width="400" height="12" fill="#cfa77a"/>
    <rect y="96" width="400" height="60" fill="url(#tiles)"/>
    <rect x="16" y="22" width="92" height="70" rx="4" fill="#5c3a28"/><rect x="21" y="27" width="82" height="60" fill="url(#sky)"/>
    <path d="M21 87 v-20 h12 v-12 h10 v32 M48 87 v-28 h14 v28 M66 87 v-16 h16 v-8 h10 v24 h11" fill="#b78f74" opacity=".7"/>
    <path d="M62 27v60M21 57h82" stroke="#5c3a28" stroke-width="3"/>
    <rect x="286" y="20" width="98" height="72" rx="4" fill="#6b3f26"/><rect x="291" y="25" width="88" height="62" fill="#22302c"/>
    <text x="335" y="39" font-family="Baloo 2, sans-serif" font-size="11" fill="#f7efe2" text-anchor="middle" font-weight="800">Menu</text>
    ${menu.map((m, i) => `<text x="297" y="${51 + i * 8}" font-size="6.5" fill="#e8e2d0" font-family="Nunito, sans-serif">${m}</text><text x="373" y="${51 + i * 8}" font-size="6.5" fill="#f2b632" text-anchor="end">${DRINK[menu[i]] ? '' : ''}</text>`).join('')}
    <g fill="#8a5a3a"><rect x="128" y="46" width="138" height="4" rx="1"/><rect x="128" y="78" width="138" height="4" rx="1"/></g>
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${134 + i * 22}" y="${30 - (i % 2) * 3}" width="13" height="${16 + (i % 2) * 3}" rx="2" fill="${['#c9822f', '#7a4a24', '#e9d6a7', '#4a2717', '#a995cf', '#9c6a3c'][i]}"/><rect x="${133 + i * 22}" y="${27 - (i % 2) * 3}" width="15" height="4" rx="1" fill="#3a2116"/>`).join('')}
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${134 + i * 19} 66 h12 l-1.5 12 h-9z" fill="#f4ece0"/><path d="M${146 + i * 19} 68 q4 1 1 6" stroke="#f4ece0" stroke-width="1.6" fill="none"/>`).join('')}
    ${[120, 200, 280].map(x => `<path d="M${x} 0 v18" stroke="#3a2116" stroke-width="1.2"/><path d="M${x - 9} 26 q9 -12 18 0z" fill="#2aa392"/><ellipse cx="${x}" cy="66" rx="48" ry="70" fill="url(#lamp)"/>`).join('')}`;
  if (dec >= 1) s += [24, 112, 390].map(x => `<path d="M${x} 0 v14" stroke="#6b4a35"/><path d="M${x - 8} 14 h16 l-2 8 h-12z" fill="#c9784a"/>${[-7, -3, 1, 5].map((o, i) => `<path d="M${x + o} 20 q${(i % 2 ? 4 : -4)} 12 ${(i % 2 ? 1 : -2)} ${20 + i * 3}" stroke="#4f8a3c" stroke-width="2.4" fill="none"/>`).join('')}`).join('');
  if (dec >= 2) s += `<rect x="236" y="96" width="34" height="26" fill="#f2b632" stroke="#5c3a28" stroke-width="2"/><circle cx="253" cy="109" r="7" fill="#e2564a"/><rect x="200" y="100" width="26" height="20" fill="#2aa392" stroke="#5c3a28" stroke-width="2"/><path d="M204 116 l6 -8 l5 5 l4 -4 l4 7z" fill="#f7efe2"/>`;
  if (dec >= 3) s += `<path d="M300 140 v-30 q0 -8 10 -8 h60 q10 0 10 8 v30z" fill="#7d2e3e"/><rect x="296" y="124" width="88" height="16" rx="6" fill="#962f45"/>`;
  if (tier('sign')) s += `<text x="62" y="50" font-family="Baloo 2, sans-serif" font-size="13" font-weight="800" fill="#ff7ab0" text-anchor="middle" style="filter:drop-shadow(0 0 3px #ff4f9a)">OPEN</text>`;
  return s;
}
// ---------------- Workflow: the steps of each drink, in barista order ----------------
const STEP = {
  cup:      { name: 'Place cup',      icon: 'cup',    res: null },
  ice:      { name: 'Scoop ice',      icon: 'ice',    res: null },
  icecream: { name: 'Ice cream',      icon: 'ice',    res: null },
  syrup:    { name: 'Add syrup',      icon: 'syrup',  res: null },
  water:    { name: 'Hot water',      icon: 'water',  res: 'spout' },
  grind:    { name: 'Grind',          icon: 'grind',  res: 'grinder' },
  tamp:     { name: 'Tamp',           icon: 'tamp',   res: null },
  brew:     { name: 'Pull shot',      icon: 'brew',   res: 'group' },
  steam:    { name: 'Steam milk',     icon: 'milk',   res: 'wand' },
  coldmilk: { name: 'Cold milk',      icon: 'milk',   res: null },
  coldwater:{ name: 'Cold water',     icon: 'water',  res: null },
  coldbrew: { name: 'Cold brew',      icon: 'pour',   res: null },
  stir:     { name: 'Stir',           icon: 'syrup',  res: null },
  blend:    { name: 'Blend',          icon: 'grind',  res: 'blender' },
  froth:    { name: 'Cold foam',      icon: 'milk',   res: 'frother' },
  pour:     { name: 'Pour milk',      icon: 'pour',   res: null },
  whip:     { name: 'Whipped cream',  icon: 'top',    res: null },
  top:      { name: 'Topping',        icon: 'top',    res: null }
};
function buildSteps(s) {
  const k = ['cup'];
  if (s.ice) k.push('ice');
  if (s.iceCream) k.push('icecream');
  if (Object.keys(s.pumps).length) k.push('syrup');
  if (s.water && s.waterFirst) k.push('water');
  if (s.coldWater) k.push('coldwater');
  if (s.coldBrew) k.push('coldbrew');
  if (s.cold && s.milk) k.push('coldmilk');
  if (s.shotLast && s.milk) k.push('steam', 'pour');
  if (s.shot) k.push('grind', 'tamp', 'brew');
  if (s.water && !s.waterFirst) k.push('water');
  if (s.milk && !s.cold && !s.shotLast) k.push('steam', 'pour');
  if (s.stir) k.push('stir');
  if (s.blend) k.push('blend');
  if (s.coldFoam) k.push('froth');
  if (s.whip) k.push('whip');
  if (s.toppings.length) k.push('top');
  return k;
}
function deps(g, key) {
  const st = g.steps, has = k => st.includes(k), s = g.spec;
  const pre = ['ice', 'icecream', 'syrup'].filter(has);
  switch (key) {
    case 'cup': case 'grind': case 'steam': return [];
    case 'tamp': return ['grind'];
    case 'ice': case 'icecream': case 'syrup': return ['cup'];
    case 'water': return s.waterFirst ? ['cup', ...pre] : ['brew'];
    case 'coldmilk': return ['cup', ...pre];
    case 'brew': return ['tamp', 'cup', ...pre, ...(s.waterFirst ? ['water'] : []), ...(has('coldmilk') ? ['coldmilk'] : []), ...(s.shotLast && has('pour') ? ['pour'] : [])];
    case 'pour': return ['steam', 'cup', ...pre, ...(s.shotLast ? [] : has('brew') ? ['brew'] : [])];
    case 'whip': case 'top': return st.filter(k => !['whip', 'top'].includes(k));
  }
  return [];
}
const isDone = (g, k) => g.state_[k] === 'done';
const ready = g => g.steps.every(k => isDone(g, k));
function stepDetail(g, key) {
  const s = g.spec, sh = s.shot ? SHOTS[s.shot] : null;
  switch (key) {
    case 'cup': return `${CUPS[s.cup].name} ${CUPS[s.cup].size}`;
    case 'ice': return 'Ice goes in first';
    case 'icecream': return 'One scoop of vanilla';
    case 'syrup': return Object.entries(s.pumps).map(([k, n]) => `${SYRUPS[k].name} ×${n}`).join(', ');
    case 'water': return `${s.water} ml${s.waterFirst ? ', before the shot' : ''}`;
    case 'grind': return tier('spray') && !autoMist() ? 'Mist the beans, 18 g into the portafilter' : '18 g into the portafilter';
    case 'tamp': return [tier('wdt') ? 'WDT' : '', tier('dist') ? 'level' : tier('wdt') ? '' : 'level by hand', 'press 15 kg', tier('screen') && !autoScreen() ? 'puck screen on' : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
    case 'brew': return `${sh.name}: ${Math.round((sh.yield[0] + sh.yield[1]) / 2)} g in ~${Math.round((sh.time[0] + sh.time[1]) / 2)} s`;
    case 'steam': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, ${FOAMS[s.foam].name.toLowerCase()}, ${Math.round((s.temp[0] + s.temp[1]) / 2)} °C`;
    case 'coldmilk': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, no steaming`;
    case 'pour': return s.artOk ? (s.art ? `${LATTE_ART[s.art].name} latte art` : 'with latte art') : s.shotLast ? 'Shots go on top after' : 'Into the cup';
    case 'coldwater': return `${s.coldWater} ml from the cold bar fridge`;
    case 'coldbrew': return `${s.coldBrew} ml from the cold bar fridge`;
    case 'stir': return 'Bar spoon, after the shot and milk are in';
    case 'blend': return 'Pour into the blender and blend until smooth';
    case 'froth': return `Froth ${MILKS[s.foamMilk || s.milkType].name.toLowerCase()} in the milk frother, spoon it on top`;
    case 'whip': return 'On top';
    case 'top': return s.toppings.map(k => TOPPINGS[k].name).join(', ');
  }
  return '';
}

// ---------------- Scoring ----------------
function missingParts(s, d) {
  const m = [];
  if (s.shot && !d.shot) m.push('a shot of espresso');
  if (s.milk && !d.milk) m.push(s.cold ? 'cold milk' : 'steamed milk');
  if (s.water && !d.water) m.push('hot water');
  if (s.ice && !d.ice) m.push('ice');
  if (s.iceCream && !d.iceCream) m.push('a scoop of ice cream');
  if (s.coldWater && !d.coldWater) m.push('cold water');
  if (s.coldBrew && !d.coldBrew) m.push('cold brew');
  if (s.stir && !d.stirred) m.push('a stir with the bar spoon');
  if (s.blend && !d.blended) m.push('a spin in the blender');
  if (s.coldFoam && !d.coldFoam) m.push('cold foam');
  if (s.whip && !d.whip) m.push('whipped cream');
  return m;
}
function evaluate(g, drink) {
  const s = g.spec, d = drink || g.drink, items = [];
  const add = (label, sc, w, note) => items.push({ label, s: clamp(sc, 0, 1), w, note: note || '' });
  const missing = missingParts(s, d);
  if (missing.length) add('Missing', 0, 4, 'This drink needs ' + missing.join(', '));
  const order = [];
  if (d.syrupAfterShot) order.push('syrup goes in before the shot');
  if (s.ice && d.iceLate) order.push('ice goes in first');
  if (order.length) add('Build order', 0.55, 1, order.join('; '));
  if (s.cold && d.milk && !d.milk.cold) add('Cold milk', 0.2, 1.5, 'Iced drinks use cold milk, never steamed');
  if (!s.cold && s.milk && d.milk && d.milk.cold) add('Steamed milk', 0.2, 1.5, `${s.name} needs steamed milk`);
  if (!s.milk && d.milk) add('Milk', 0.4, 1, `${s.name} has no milk`);
  if (!s.water && d.water) add('Water', 0.4, 1, `${s.name} has no added water`);
  if (!s.shot && d.shot) add('Shot', 0.6, 1, '');
  add('Cup', d.cup === s.cup ? 1 : 0.3, 1, d.cup === s.cup ? CUPS[s.cup].name : `${s.name} goes in a ${CUPS[s.cup].name.toLowerCase()} (${CUPS[s.cup].size})`);
  if (s.shot && d.shot) {
    const T = SHOTS[s.shot], sh = d.shot;
    const ys = bandScore(sh.yield, T.yield, 6), ts = bandScore(sh.time, T.time, 8);
    const ds = Math.abs(sh.dose - 18) <= 0.5 ? 1 : 0.8, dis = 0.9 + 0.1 * clamp((sh.dist - 0.85) / 0.15, 0, 1), tps = inRange(sh.tamp, [13, 17]) ? 1 : 0.8;
    let sc = ys * 0.35 + ts * 0.3 + ds * 0.15 + tps * 0.1 + dis * 0.1 - (sh.channel ? 0.12 : 0);
    sc *= 1 + mach('q') + (tier('portafilter') ? 0.03 : 0) + PREP.screen.q[sh.screen || 0];
    const notes = [];
    if (!inRange(sh.yield, T.yield)) notes.push(`${fmt1(sh.yield)} g out, aim ${T.yield.join('–')} g (a better scale helps)`);
    if (sh.channel) notes.push('channeling: water found a path through the puck. ' + (!sh.wdt ? (tier('wdt') ? 'Stir with the WDT tool first' : 'A WDT tool breaks up the clumps') : !sh.screen ? (tier('screen') ? 'Lay the puck screen on before you brew' : 'A puck screen spreads the water') : 'Better prep tools make it rarer'));
    if (ds < 1) notes.push(`dose ${fmt1(sh.dose)} g: ` + (sh.dose < 17.5 && !sh.mist ? (tier('spray') ? 'mist the beans before you grind, so static keeps less coffee' : 'static kept some coffee in the grinder (a bean mist spray stops it)') : 'a better grinder doses closer to 18 g'));
    if (d.staleShot) { sc -= 0.15; notes.push('the shot waited too long and lost its crema: steam the milk while it pulls'); }
    add(T.name, sc, 3, notes.join('; ') || `${fmt1(sh.yield)} g in ${Math.round(sh.time)} s`);
    g.shotScore = sc;
  }
  if (s.water && d.water) add('Hot water', s.waterFirst && !d.waterBeforeShot ? 0.6 : 1, 1, s.waterFirst ? 'Water first keeps the crema on top' : `${s.water} ml`);
  if (s.milk && d.milk) {
    const m = d.milk;
    add('Milk', m.type === s.milkType ? 1 : 0, 1.5, m.type === s.milkType ? MILKS[m.type].name : `They asked for ${MILKS[s.milkType].name.toLowerCase()}`);
    if (!s.cold) {
      const F = FOAMS[s.foam];
      let fs = bandScore(m.foam, F.range, 10), fn = `${Math.round(m.foam)}% foam, ${F.name.toLowerCase()} is ${F.range.join('–')}%`;
      if (m.silky < 0.5) { fs -= 0.25; fn = `the milk waited ${Math.round(m.waited)} s and the foam separated: pour soon after steaming`; }
      add('Foam', fs, 1.5, fn);
      const ts = bandScore(m.temp, s.temp, 8); add('Temperature', ts, 1, `${Math.round(m.temp)} °C, aim ${s.temp.join('–')} °C`);
      g.milkScore = (fs + ts) / 2;
    }
  }
  const keys = new Set([...Object.keys(s.pumps), ...Object.keys(d.pumps)]);
  if (keys.size) { let sc = 1; const notes = [];
    for (const k of keys) { const need = s.pumps[k] || 0, got = d.pumps[k] || 0; if (need !== got) { sc -= need === 0 ? 0.4 : got === 0 ? 0.6 : 0.25 * Math.abs(need - got); notes.push(`${SYRUPS[k].name}: ${got} of ${need} pumps`); } }
    add('Syrup', sc, 1.5, notes.join('; ') || Object.entries(s.pumps).map(([k, n]) => `${SYRUPS[k].name} ×${n}`).join(', ')); }
  const tk = new Set([...s.toppings, ...d.toppings]);
  if (tk.size) { let sc = 1; const notes = [];
    for (const k of tk) { const need = s.toppings.includes(k), got = d.toppings.includes(k); if (need && !got) { sc -= 0.5; notes.push(`add ${TOPPINGS[k].name.toLowerCase()}`); } if (!need && got) { sc -= 0.3; notes.push(`no ${TOPPINGS[k].name.toLowerCase()}`); } }
    add('Toppings', sc, 1, notes.join('; ') || [...tk].map(k => TOPPINGS[k].name).join(', ')); }
  coldScore(s, d, add);
  if (s.shotLast && d.shot && d.milk) add('Layers', d.shotAfterMilk ? 1 : 0.5, 1, d.shotAfterMilk ? 'Shots on top. Beautiful layers.' : 'Milk first, then the shots on top');
  if (s.art) { const a = d.art; add('Latte art', a ? (a.pattern === s.art ? a.score : a.score * 0.5) : 0, 2, a ? `${LATTE_ART[a.pattern].name} ${Math.round(a.score * 100)}%${a.pattern !== s.art ? `, they wanted a ${LATTE_ART[s.art].name.toLowerCase()}` : ''}` : `They wanted a ${LATTE_ART[s.art].name.toLowerCase()}`); }
  if (!s.shot && !s.milk && !s.coldBrew) add('Drink', 1, 1, '');
  let q = items.reduce((a, i) => a + i.s * i.w, 0) / items.reduce((a, i) => a + i.w, 0);
  if (!s.art && d.art) q += d.art.score * 0.04;
  q -= GUEST_TYPES[g.type].strict;
  if (mode() === 'easy') q += (1 - q) * 0.2;
  q = clamp(q, 0, 1);
  const stars = q >= 0.9 ? 5 : q >= 0.78 ? 4 : q >= 0.62 ? 3 : q >= 0.45 ? 2 : 1;
  return { items, q, stars };
}

// ---------------- XP, levels, quests ----------------
function addXp(n) {
  const before = S.lvl;
  S.xp += n;
  while (S.xp >= xpNeed(S.lvl)) { S.xp -= xpNeed(S.lvl); S.lvl++; }
  while (S.xp < 0 && S.lvl > 1) { S.lvl--; S.xp += xpNeed(S.lvl); }
  if (S.lvl === 1 && S.xp < 0) S.xp = 0;
  if (S.lvl > before) {
    SFX.play('levelup');
    const nd = DRINKS.filter(d => d.lvl > before && d.lvl <= S.lvl).map(d => d.name);
    toast(`Level ${S.lvl}! ${rankName(S.lvl)}${nd.length ? ' · New: ' + nd.join(', ') : ''}`, 'good');
    if (G.res) G.res.lvlUp = true;
  } else if (S.lvl < before) {
    SFX.play('leveldown'); toast(`Dropped to level ${S.lvl}. Slow down and nail the basics.`, 'warn');
    if (G.res) G.res.lvlDown = true;
  }
  updateTop();
}
function newQuest(exclude) {
  for (let i = 0; i < 30; i++) { const q = pick(QUESTS)(S.lvl); if (q && !exclude.includes(q.kind)) return Object.assign(q, { prog: 0 }); }
  return Object.assign(QUESTS[1](S.lvl), { prog: 0 });
}
function fillQuests() { while (S.quests.length < 3) S.quests.push(newQuest(S.quests.map(q => q.kind))); }
function questEvent(kind, val) {
  S.quests.forEach((q, i) => {
    if (q.kind !== kind) return;
    if (kind === 'drink' && q.drink !== val) return;
    if (kind === 'coins') q.prog = Math.max(q.prog, val); else q.prog++;
    if (q.prog >= q.need) { S.coins += q.coins; toast(`Quest done: ${q.text} · +${q.coins} coins`, 'good'); SFX.play('sparkle'); if (G.res) G.res.quests++; S.stats.quests = (S.stats.quests || 0) + 1; S.quests[i] = null; addXp(q.xp); }
  });
  S.quests = S.quests.filter(Boolean); fillQuests(); save();
}

// ---------------- People ----------------
const HAIR = [
  c => `<path d="M-17 -62 q0 -19 17 -19 q17 0 17 19 q-6 -9 -17 -9 q-11 0 -17 9z" fill="${c}"/>`,
  c => `<path d="M-17 -60 q0 -21 17 -21 q17 0 17 21 q-5 -10 -17 -10 q-12 0 -17 10z" fill="${c}"/><circle cx="0" cy="-84" r="8" fill="${c}"/>`,
  c => `<path d="M-19 -40 v-22 q0 -20 19 -20 q19 0 19 20 v22 h-6 v-24 q-13 -6 -26 0 v24z" fill="${c}"/>`,
  c => [-14, -7, 0, 7, 14].map((cx, i) => `<circle cx="${cx}" cy="${-74 - (i % 2) * 4}" r="7.5" fill="${c}"/>`).join(''),
  c => `<path d="M-17 -64 q2 -16 17 -16 q15 0 17 16 z" fill="${c}"/>`,
  c => `<path d="M-16 -66 q4 -14 16 -14 q12 0 16 14 q-8 -5 -16 -5 q-8 0 -16 5z" fill="${c}"/>`
];
const ACC = [() => '', () => `<g fill="none" stroke="#1a1a1a" stroke-width="2"><circle cx="-6.5" cy="-60" r="4.5"/><circle cx="6.5" cy="-60" r="4.5"/><path d="M-2 -60h4"/></g>`,
  () => `<path d="M-19 -62 q0 -23 19 -23 q19 0 19 23" fill="none" stroke="#2b2b2b" stroke-width="3"/><rect x="-22" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/><rect x="15" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/>`,
  L => `<path d="M-18 -66 q0 -18 18 -18 q18 0 18 18 z" fill="${L.hat}"/><rect x="-19" y="-69" width="38" height="5" rx="2.5" fill="rgba(0,0,0,.25)"/>`, () => '', () => ''];
const FACE = ['M-6 -49 q6 -5 12 0', 'M-5 -51 h10', 'M-6.5 -53 q6.5 7 13 0'];
const BARISTA_LOOK = { skin: '#e5b48f', hair: '#3a2116', style: 4, shirt: '#f7efe2', acc: 0 };
function person(L, o = {}) {
  const walking = o.walk != null, sw = walking ? Math.sin(o.walk) * 4.5 : 0, bob = walking ? -Math.abs(Math.cos(o.walk)) * 2 : 0;
  const by = o.sit ? 9 : 0, pants = o.barista ? '#2f2622' : L.pants || '#3b3350';
  let s = `<ellipse cx="0" cy="0" rx="13" ry="4" fill="rgba(0,0,0,.22)"/><g transform="translate(0,${bob})${o.flip ? ' scale(-1,1)' : ''}">`;
  if (!o.sit) s += `<rect x="${-7 + sw * 0.5}" y="-18" width="6" height="17" rx="3" fill="${pants}"/><rect x="${1 - sw * 0.5}" y="-18" width="6" height="17" rx="3" fill="${pants}"/>`;
  s += `<path d="M-12 ${-14 + by} q0 -21 12 -21 q12 0 12 21z" fill="${L.shirt}"/>`;
  if (o.barista) s += `<path d="M-8 ${-30 + by} h16 v15 q-8 3 -16 0z" fill="#2aa392"/><path d="M-6 ${-31 + by} l6 -4 l6 4" stroke="#2aa392" stroke-width="2" fill="none"/>`;
  const arm = o.work ? Math.sin(G.t * 18) * 3 : walking ? -sw * 0.6 : 0;
  s += `<rect x="-15" y="${-31 + by + arm}" width="5" height="13" rx="2.5" fill="${L.skin}"/><rect x="10" y="${-31 + by - arm}" width="5" height="13" rx="2.5" fill="${L.skin}"/>`;
  s += `<g transform="translate(0,${-46 + by}) scale(.62) translate(0,60)">
    <circle cx="0" cy="-60" r="17" fill="${L.skin}"/>${HAIR[L.style](L.hair)}
    <circle cx="-6.5" cy="-60" r="2.3" fill="#2a1a12"/><circle cx="6.5" cy="-60" r="2.3" fill="#2a1a12"/>
    <circle cx="-11" cy="-53" r="3" fill="#e98a8a" opacity=".4"/><circle cx="11" cy="-53" r="3" fill="#e98a8a" opacity=".4"/>
    <path d="${FACE[o.mood == null ? 2 : o.mood]}" stroke="#5a2a1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${ACC[L.acc || 0](L)}${o.barista ? `<path d="M-17 -70 q17 -12 34 0 v-6 q-17 -10 -34 0z" fill="#2aa392"/><rect x="-19" y="-71" width="40" height="5" rx="2.5" fill="#1d7a6d"/>` : ''}</g>`;
  if (o.carry) s += `<g transform="translate(${o.flip ? -16 : 16},${-30 + by})"><ellipse cx="0" cy="6" rx="11" ry="3" fill="#c9b9a0"/>${miniCup(o.carry, 0, -10, 16)}</g>`;
  return s + '</g>';
}
const HEART = 'M0 2.2 C-3.4 -1 -1.6 -4.2 0 -2.2 C1.6 -4.2 3.4 -1 0 2.2z';
function hearts(x, y, h) {
  let s = '';
  for (let i = 0; i < 5; i++) { const f = clamp(h - i, 0, 1); s += `<g transform="translate(${x - 16 + i * 8},${y}) scale(1.35)"><path d="${HEART}" fill="rgba(0,0,0,.35)"/>${f > 0 ? `<path d="${HEART}" fill="#ff5a6e" transform="scale(${0.45 + f * 0.55})"/>` : ''}</g>`; }
  return s;
}
// ---------------- Premium gear look (Dev build 54, his ask): chrome, brushed steel, brass, walnut ----------------
// Same layout and touch areas as before; only the drawings change. Brands are invented for the game
// (Brevora machines, Molvane grinders, Livello, Pressa, Grammo, Cignetta). Higher tiers get a light sweep,
// top tiers add sparkles, so a screenshot shows a high-level bar.
const PM_DEFS = `<linearGradient id="pmChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".55" stop-color="#9aa4ad"/><stop offset="1" stop-color="#e4e8eb"/></linearGradient>
<linearGradient id="pmChromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e979f"/><stop offset=".35" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#bfc6cc"/><stop offset="1" stop-color="#7f8891"/></linearGradient>
<linearGradient id="pmSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3ab"/><stop offset=".3" stop-color="#eef1f3"/><stop offset=".65" stop-color="#c2c9cf"/><stop offset="1" stop-color="#8a939b"/></linearGradient>
<linearGradient id="pmRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0705f"/><stop offset="1" stop-color="#b83a2f"/></linearGradient>
<linearGradient id="pmIvory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#d9c9ac"/></linearGradient>
<linearGradient id="pmOnyx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a40"/><stop offset="1" stop-color="#141317"/></linearGradient>
<linearGradient id="pmOnyxS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1a1f"/><stop offset=".3" stop-color="#4a4952"/><stop offset="1" stop-color="#121115"/></linearGradient>
<linearGradient id="pmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#e0a93c"/><stop offset="1" stop-color="#9c6a1c"/></linearGradient>
<linearGradient id="pmCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a95d3a"/><stop offset=".35" stop-color="#f2b493"/><stop offset=".7" stop-color="#c97a53"/><stop offset="1" stop-color="#8a4529"/></linearGradient>
<linearGradient id="pmWalnut" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3420"/><stop offset=".4" stop-color="#9a6440"/><stop offset="1" stop-color="#4a2a18"/></linearGradient>
<linearGradient id="pmGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,.6)"/><stop offset=".3" stop-color="rgba(255,255,255,.14)"/><stop offset="1" stop-color="rgba(255,255,255,.38)"/></linearGradient>
<linearGradient id="pmMarble" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f3"/><stop offset="1" stop-color="#d8cfc2"/></linearGradient>
<linearGradient id="pmVelvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa491"/><stop offset="1" stop-color="#14594f"/></linearGradient>
<linearGradient id="pmSweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,0)"/><stop offset=".5" stop-color="rgba(255,255,255,.55)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>
<linearGradient id="pmSweep2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,250,225,0)"/><stop offset=".5" stop-color="rgba(255,250,225,.85)"/><stop offset="1" stop-color="rgba(255,250,225,0)"/></linearGradient>
<radialGradient id="pmGlowT" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(80,230,205,.6)"/><stop offset="1" stop-color="rgba(80,230,205,0)"/></radialGradient>
<radialGradient id="pmGlowP" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,92,170,.5)"/><stop offset="1" stop-color="rgba(255,92,170,0)"/></radialGradient>
<pattern id="pmBrushed" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5h6M0 2h4" stroke="#fff" stroke-opacity=".22" stroke-width=".5"/><path d="M2 1.3h4" stroke="#000" stroke-opacity=".08" stroke-width=".5"/></pattern>`;
// how premium a tier is: 0 plain, 1 shine, 2 shine + sparkles (top tier)
const pmRank = id => { const g = GEAR_BY[id], t = tier(id), p = t / (g.tiers.length - 1); return t === 0 ? 0 : p >= 1 ? 2 : p >= 0.5 ? 1 : 0; };
// a light sweep over a shape (CSS-animated transform, for the static scene); clip = an SVG path for the shape
let pmClipN = 0;
function pmSweep(clip, x, y, w, h, rank) {
  if (!rank) return '';
  const id = 'pmC' + (++pmClipN);
  return `<clipPath id="${id}"><path d="${clip}"/></clipPath><g clip-path="url(#${id})" pointer-events="none"><rect class="pmSweep${rank === 2 ? ' pmSweep2' : ''}" x="${x - w * 0.4}" y="${y - 10}" width="${w * 0.35}" height="${h + 20}" fill="url(#${rank === 2 ? 'pmSweep2' : 'pmSweep'})" transform="skewX(-18)" style="--w:${(w * 1.5).toFixed(0)}px"/></g>`;
}
// sparkles (CSS-animated, static scene)
function pmSparks(pts) { return pts.map(([x, y, d], i) => `<path class="pmTw" style="animation-delay:${(d ?? i * 0.7).toFixed(2)}s;transform-origin:${x}px ${y}px" d="M${x} ${y - 6}l1.4 4.6 4.6 1.4-4.6 1.4-1.4 4.6-1.4-4.6-4.6-1.4 4.6-1.4z" fill="#fff" pointer-events="none"/>`).join(''); }
// a sparkle for the live scene, which is redrawn every frame: its size follows the clock instead of CSS
function pmGlint(x, y, phase = 0, size = 1) {
  if (window.matchMedia && pmGlint.rm == null) pmGlint.rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = (performance.now() / 1000 + phase) % 2.6, k = pmGlint.rm ? 0.7 : Math.max(0, Math.sin(t / 2.6 * Math.PI * 2)) * size;
  if (k < 0.05) return '';
  return `<path pointer-events="none" d="M${x} ${y - 6 * k}l${1.4 * k} ${4.6 * k} ${4.6 * k} ${1.4 * k}-${4.6 * k} ${1.4 * k}-${1.4 * k} ${4.6 * k}-${1.4 * k}-${4.6 * k}-${4.6 * k}-${1.4 * k} ${4.6 * k}-${1.4 * k}z" fill="#fff" opacity="${Math.min(1, k + 0.2).toFixed(2)}"/>`;
}
const pmPlate = (x, y, w, txt, bg, ink, fs = 8) => `<rect x="${x - w / 2}" y="${y - 7}" width="${w}" height="14" rx="3" fill="${bg}"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="${fs}" letter-spacing=".6" fill="${ink}">${txt}</text>`;
function pmGauge(x, y, r, rim = 'url(#pmChrome)', needle = -0.7) {
  return `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="${rim}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fbf6ec"/>` +
    [-2.2, -1.6, -1, -0.4, 0.2].map(a => `<line x1="${(x + Math.cos(a) * r * .72).toFixed(1)}" y1="${(y + Math.sin(a) * r * .72).toFixed(1)}" x2="${(x + Math.cos(a) * r * .9).toFixed(1)}" y2="${(y + Math.sin(a) * r * .9).toFixed(1)}" stroke="#3a2116" stroke-width="1"/>`).join('') +
    `<path d="M${x} ${y}L${(x + Math.cos(needle) * r * .8).toFixed(1)} ${(y + Math.sin(needle) * r * .8).toFixed(1)}" stroke="#e2564a" stroke-width="1.8" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2" fill="#3a2116"/>`;
}

// ---------- grinder (box 4..100 x 4..210, spout at x 52 down to the fork at y 182) ----------
function pmGrinder() {
  const t = tier('grinder'), rank = pmRank('grinder');
  const beans = n => Array.from({ length: n }, (_, i) => `<ellipse cx="${36 + (i % 4) * 10 + (Math.floor(i / 4) % 2) * 4}" cy="${33 - Math.floor(i / 4) * 8}" rx="4.6" ry="3.4" fill="#6b3a22" transform="rotate(${(i * 37) % 60 - 30} ${36 + (i % 4) * 10} ${33 - Math.floor(i / 4) * 8})"/>`).join('');
  let s = '';
  const hopper = t === 1 ? 'M20 4h64l-10 38h-44z' : 'M26 6h52l-9 34h-34z';
  s += `<path d="${hopper}" fill="url(#pmGlass)" stroke="#c9d3da" stroke-width="2.5"/>${beans(t === 1 ? 12 : 8)}`;
  const body = t === 2 ? 'url(#pmChromeV)' : 'url(#pmOnyx)';
  s += `<rect x="28" y="38" width="48" height="6" rx="2" fill="url(#pmChrome)"/>`;
  s += `<rect x="12" y="42" width="80" height="94" rx="11" fill="${body}"/>`;
  if (t === 2) s += `<rect x="12" y="42" width="80" height="94" rx="11" fill="url(#pmBrushed)"/>`;
  else s += `<path d="M12 53a11 11 0 0 1 11-11h6v94h-6a11 11 0 0 1-11-11z" fill="#fff" opacity=".12"/>`;
  if (t === 1) s += `<rect x="12" y="42" width="80" height="14" rx="6" fill="url(#pmChrome)"/><text x="52" y="53" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="9" fill="#3a2116">MOLVANE 83</text>`;
  // dose screen and ready light (same place as before)
  s += `<rect x="22" y="${t === 1 ? 60 : 52}" width="60" height="22" rx="4" fill="#0d1f1c" stroke="${t === 2 ? '#5be3c7' : '#2b2b2e'}" stroke-width="1"/><text x="52" y="${t === 1 ? 76 : 68}" text-anchor="middle" font-size="13" font-weight="800" fill="#5be3c7">18.0g</text>`;
  if (t === 0) s += `<circle cx="52" cy="104" r="15" fill="url(#pmChrome)"/><circle cx="52" cy="104" r="9" fill="#26262a"/><path d="M52 104l6-5" stroke="#e2564a" stroke-width="2.4" stroke-linecap="round"/>`;
  else s += `<circle cx="52" cy="104" r="15" fill="url(#pmChrome)"/><circle cx="52" cy="104" r="11" fill="#2aa392"/><path d="M46 104l4 4 8-9" stroke="#fff" stroke-width="3" fill="none"/>`;
  s += pmPlate(52, 126, t === 2 ? 64 : 48, t === 2 ? 'MOLVANE ESATTO' : 'MOLVANE', t === 2 ? '#141317' : 'rgba(0,0,0,0)', t === 2 ? '#ffd56b' : '#e8d8c0', t === 2 ? 7 : 8);
  s += `<path d="M44 136h16l-2 20h-12z" fill="url(#pmSteel)"/><path d="M28 180h48" stroke="url(#pmChrome)" stroke-width="5" stroke-linecap="round"/><rect x="24" y="184" width="56" height="6" rx="3" fill="${t === 2 ? 'url(#pmOnyx)' : '#3a3a3e'}"/>`;
  if (rank) s += pmSweep('M12 53a11 11 0 0 1 11-11h58a11 11 0 0 1 11 11v72a11 11 0 0 1-11 11h-58a11 11 0 0 1-11-11z', 12, 42, 80, 94, rank);
  if (rank === 2) s += pmSparks([[86, 46, 0], [18, 98, 1.1], [80, 132, 1.9]]);
  return s;
}

// ---------- espresso machine (body 156..340 x 22..130, groups at groupXs(), wands at wandXs()) ----------
function pmMachine(gx) {
  const t = tier('machine'), rank = pmRank('machine'), mx0 = 156, mx1 = 340, W = mx1 - mx0;
  const body = ['url(#pmRed)', 'url(#pmRed)', 'url(#pmIvory)', 'url(#pmOnyx)'][t], trim = ['url(#pmChrome)', 'url(#pmChrome)', 'url(#pmGold)', 'url(#pmGold)'][t];
  let s = '';
  // cup rail with warming cups on top (two-group and up)
  if (t >= 1) {
    s += `<rect x="${mx0 + 10}" y="14" width="${W - 20}" height="4" rx="2" fill="${trim}"/>`;
    const n = t === 3 ? 6 : 4; for (let i = 0; i < n; i++) { const x = mx0 + 26 + i * (W - 52) / (n - 1), c = t === 3 ? '#2b2a30' : '#fbf8f2'; s += `<path d="M${x - 6} 6h12l-1.5 8h-9z" fill="${c}"/><ellipse cx="${x}" cy="6" rx="6" ry="1.6" fill="${t === 3 ? '#4a4952' : '#e8dcc8'}"/>`; }
  }
  // spring levers rise from the top of the body
  if (t === 2) gx.forEach(x => { s += `<path d="M${x} 24L${x + 16} 2" stroke="url(#pmChromeV)" stroke-width="5" stroke-linecap="round"/><ellipse cx="${x + 17}" cy="2" rx="6" ry="8" fill="url(#pmWalnut)" transform="rotate(35 ${x + 17} 2)"/>`; });
  const bodyPath = `M${mx0} 130V36a14 14 0 0 1 14-14h${W - 28}a14 14 0 0 1 14 14V130z`;
  s += `<path d="${bodyPath}" fill="${body}"/><path d="M${mx0} 130V36a14 14 0 0 1 14-14h6V130z" fill="#fff" opacity=".16"/>`;
  if (t === 3) s += `<rect x="${mx0 + 8}" y="30" width="${W - 16}" height="28" rx="6" fill="url(#pmChrome)"/><rect x="${mx0 + 8}" y="30" width="${W - 16}" height="28" rx="6" fill="url(#pmBrushed)"/>`;
  if (t === 1) s += `<rect x="${mx0 + 8}" y="32" width="${W - 16}" height="24" rx="6" fill="url(#pmChrome)" opacity=".9"/>`;
  s += `<rect x="${mx0}" y="114" width="${W}" height="16" fill="${trim}"/><rect x="${mx0}" y="114" width="${W}" height="16" fill="url(#pmBrushed)"/>`;
  // gauge (left) and brand plate (where "BARISTA CITY" used to be)
  s += pmGauge(178, 44, 11, t >= 2 ? 'url(#pmGold)' : 'url(#pmChrome)');
  const brand = ['BREVORA', 'BREVORA DUETTO', 'BREVORA LEVA', 'BREVORA TRE'][t];
  s += pmPlate(262, 44, [56, 84, 76, 74][t], brand, ['url(#pmChrome)', '#8f2f26', 'url(#pmGold)', '#141317'][t], ['#8f2f26', '#fbe7e2', '#3a2116', '#ffd56b'][t], 8.5);
  if (t === 3) gx.forEach(x => { s += `<rect x="${x - 13}" y="82" width="26" height="9" rx="2" fill="#0d1f1c"/><text x="${x}" y="89" text-anchor="middle" font-size="7" font-weight="800" fill="#5be3c7">93.5°</text>`; });
  // group heads
  gx.forEach(x => { s += `<rect x="${x - 17}" y="130" width="34" height="13" rx="5" fill="url(#pmChrome)"/><rect x="${x - 13}" y="141" width="26" height="5" rx="2" fill="url(#pmSteel)"/>`; });
  // hot water tap
  s += `<rect x="${waterX() - 8}" y="130" width="16" height="10" rx="2" fill="url(#pmChrome)"/><rect x="${waterX() - 3}" y="140" width="6" height="12" fill="url(#pmSteel)"/>`;
  // drip tray with grate
  s += `<rect x="${mx0 - 2}" y="${TRAY_Y + 2}" width="${W + 4}" height="8" rx="3" fill="url(#pmChrome)"/>` + Array.from({ length: Math.floor(W / 8) }, (_, i) => `<rect x="${mx0 + 4 + i * 8}" y="${TRAY_Y + 4}" width="4" height="4" rx="1" fill="#7d868e" opacity=".55"/>`).join('');
  // steam wands
  const tip = t >= 2 ? 'url(#pmWalnut)' : '#2b2b2e', th = tier('thermo');
  wandXs().forEach(x => { const y0 = x > 376 ? 52 : 70;
    s += `<rect x="${mx1 - 4}" y="${y0 - 7}" width="9" height="11" rx="2" fill="${tip}"/><path d="M${mx1} ${y0} q${x - mx1} 0 ${x - mx1} 26 v76" stroke="url(#pmChromeV)" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
    s += th === 2 ? `<circle cx="${x}" cy="172" r="12" fill="url(#pmGlowT)"/><circle cx="${x}" cy="172" r="7" fill="#0d1f1c" stroke="#5be3c7" stroke-width="2"/><text x="${x}" y="174.5" text-anchor="middle" font-size="6" font-weight="800" fill="#5be3c7">60</text>` : `<circle cx="${x}" cy="172" r="7" fill="${tip}"/>`; });
  if (rank) s += pmSweep(bodyPath, mx0, 22, W, 108, rank);
  if (rank === 2) s += pmSparks([[mx0 + 14, 30, 0], [mx1 - 12, 112, 0.9], [262, 30, 1.6], [mx0 + 40, 120, 2.2]]);
  return s;
}

// ---------- prep tools at the bar (Dev build 126, his ask: WDT, spray and puck screen in basic, advanced and premium) ----------
// WDT (Livello): Ago = walnut knob and 4 needles, Ago Fino = onyx handle and 10 fine needles in a steel stand,
// Orbita = spinning needles in an onyx body. Distributor (Livello Palmo): brushed steel puck. Spray (Rugiada): plastic
// mist bottle, amber glass atomizer, auto-mist nozzle on the grinder. Puck screen (Rete): steel mesh, sintered, magnetic.
function pmWdt(x, y, spin = 0, sc = 1, shelf = false) {
  const t = tier('wdt') || 1;
  if (t === 3) {
    const nd = Array.from({ length: 6 }, (_, k) => { const a = spin * Math.PI / 180 + k * Math.PI / 3, ox = Math.cos(a) * 4.5; return `<path d="M${ox.toFixed(1)} -16 v15" stroke="#e8edf1" stroke-width="${(1 + Math.sin(a) * 0.35).toFixed(2)}" opacity="${(0.65 + Math.sin(a) * 0.35).toFixed(2)}"/>`; }).join('');
    return `<g transform="translate(${x},${y}) scale(${sc})">${nd}<rect x="-8" y="-40" width="16" height="22" rx="5" fill="url(#pmOnyx)"/><rect x="-8.5" y="-21" width="17" height="5" rx="2" fill="url(#pmChromeV)"/><rect x="-8" y="-34" width="16" height="3" fill="url(#pmGold)"/><circle cy="-42" r="3.4" fill="url(#pmGold)"/><text y="-24.5" text-anchor="middle" font-size="3.4" font-weight="800" fill="#ffd56b">ORBITA</text>${pmGlint(8, -40, 0.7, .8)}</g>`;
  }
  if (t === 2) {
    const nd = Array.from({ length: 10 }, (_, k) => `<path d="M${(-4.5 + k).toFixed(1)} -21 v20" stroke="#e6ebef" stroke-width=".55"/>`).join('');
    const stand = shelf ? `<path d="M-10 -11 h20 l-1.5 11 h-17z" fill="url(#pmChromeV)"/><path d="M-10 -11 h20" stroke="#fff" stroke-width=".8" opacity=".7"/>` : '';
    return `<g transform="translate(${x},${y}) scale(${sc})">${nd}<rect x="-5" y="-44" width="10" height="20" rx="5" fill="url(#pmOnyx)"/><rect x="-6.5" y="-25" width="13" height="4" rx="1" fill="url(#pmGold)"/><circle cy="-44" r="2.2" fill="url(#pmGold)"/>${stand}</g>`;
  }
  return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-7.5" y="-42" width="15" height="18" rx="7" fill="url(#pmWalnut)"/><rect x="-8" y="-25" width="16" height="4" rx="1" fill="url(#pmGold)"/>${[-4.5, -1.5, 1.5, 4.5].map(o => `<path d="M${o} -21 v20" stroke="#dfe4e8" stroke-width="1.2"/>`).join('')}</g>`;
}
function pmPalm(x, y, spin = 0, sc = 1) {
  return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-15" y="-16" width="30" height="16" rx="5" fill="url(#pmChromeV)"/><rect x="-15" y="-16" width="30" height="16" rx="5" fill="url(#pmBrushed)"/><ellipse cy="-16" rx="15" ry="4.5" fill="url(#pmOnyx)"/><path d="M${(-9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16 L${(9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16" stroke="#8a9096" stroke-width="2"/><rect x="-11" y="-9" width="22" height="5" rx="1" fill="#141317"/><text y="-5.3" text-anchor="middle" font-size="3.6" font-weight="800" fill="#ffd56b">LIVELLO</text>${pmGlint(11, -18, 0.4, .8)}</g>`;
}
function pmDist(x, y, spin = 0, sc = 1) { return pmPalm(x, y, spin, sc); }
// spray bottle standing with its base at x, y (about 18 wide, 50 tall)
function pmSpray(x, y, sc = 1, tilt = 0) {
  const t = tier('spray') || 1;
  const body = t === 2 ? `<path d="M-8 -30 q0 -4 4 -5 h8 q4 1 4 5 v27 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="#b9772f"/><path d="M-8 -30 q0 -4 4 -5 h8 q4 1 4 5 v27 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="url(#pmGlass)"/><rect x="-5.5" y="-22" width="11" height="9" rx="1.5" fill="#fbf4e6"/><text y="-16" text-anchor="middle" font-size="3" font-weight="800" fill="#7a4a1a">RUGIADA</text><rect x="-3" y="-39" width="6" height="5" fill="url(#pmChromeV)"/><rect x="-4" y="-46" width="8" height="7" rx="2" fill="url(#pmChrome)"/><path d="M4 -43 h3" stroke="#8a939b" stroke-width="1.6"/>${pmGlint(6, -30, 1.1, .6)}`
    : `<path d="M-8 -28 q0 -4 4 -5 h8 q4 1 4 5 v25 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="#eaf5f8" stroke="#a9c3cc" stroke-width=".8"/><rect x="-8" y="-20" width="16" height="9" fill="#2aa392"/><text y="-14" text-anchor="middle" font-size="3.2" font-weight="800" fill="#fff">RUGIADA</text><rect x="-3" y="-37" width="6" height="5" fill="#d6e4e8"/><path d="M-5 -37 v-6 h9 l4 3 v2 h-6 v1z" fill="#fff" stroke="#a9c3cc" stroke-width=".8"/><path d="M-1 -37 q-1 5 -4 6" stroke="#2aa392" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  return `<g transform="translate(${x},${y}) scale(${sc}) rotate(${tilt})">${body}</g>`;
}
// auto-mist canister on the grinder (top tier): a small steel tank with a line to the hopper
function pmAutoMist() {
  return `<path d="M12 20 q2 -14 12 -12" stroke="url(#pmChromeV)" stroke-width="2" fill="none"/><rect x="5" y="18" width="13" height="22" rx="4" fill="url(#pmChromeV)"/><rect x="5" y="18" width="13" height="22" rx="4" fill="url(#pmBrushed)"/><path d="M11.5 24 q-3 5 0 7 q3 -2 0 -7z" fill="#5fb8e0"/><circle cx="11.5" cy="36" r="1.4" fill="#5be3c7"/>`;
}
function pmMistCloud(t) {   // t: 0..1 after a mist
  const o = Math.max(0, 1 - t);
  return `<g pointer-events="none" opacity="${o.toFixed(2)}">${[[40, 20], [52, 14], [64, 22], [48, 28], [60, 30]].map(([cx, cy], i) => `<circle cx="${cx + Math.sin(i * 2 + t * 6) * 3}" cy="${cy - t * 10}" r="${5 + t * 6}" fill="rgba(190,230,248,.55)"/>`).join('')}</g>`;
}
// puck screen seen from the front, hanging on its wall hook (r = radius)
function pmScreenFace(x, y, r = 12, t = tier('screen') || 1) {
  const mesh = t === 2 ? `<circle cx="${x}" cy="${y}" r="${r - 2}" fill="#9aa1a8"/>` + Array.from({ length: 12 }, (_, k) => `<circle cx="${(x + Math.cos(k * 2.4) * (k % 3 + 1) * r * 0.22).toFixed(1)}" cy="${(y + Math.sin(k * 2.4) * (k % 3 + 1) * r * 0.22).toFixed(1)}" r=".7" fill="#c9d0d6"/>`).join('')
    : `<circle cx="${x}" cy="${y}" r="${r - 2}" fill="#d9dee2"/>` + [-0.6, -0.3, 0, 0.3, 0.6].map(o => `<path d="M${x - r * 0.75} ${(y + o * r).toFixed(1)}h${r * 1.5}M${(x + o * r).toFixed(1)} ${y - r * 0.75}v${r * 1.5}" stroke="#9aa3ab" stroke-width=".5"/>`).join('');
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pmChrome)"/>${mesh}<circle cx="${x}" cy="${y}" r="${r - 2}" fill="none" stroke="#7d868e" stroke-width=".8"/>${t === 2 ? pmGlint(x + r * 0.6, y - r * 0.6, 2.1, .6) : ''}`;
}
// the screen lying flat on a puck (relative to the portafilter's centre, inside its scale)
const pmScreenFlat = (used, t) => `<ellipse cx="0" cy="-.3" rx="10.6" ry="2.4" fill="${used ? '#a7a097' : t >= 3 ? 'url(#pmGold)' : 'url(#pmChrome)'}"/><path d="M-8 -.3h16M-6 -1.4h12M-6 .8h12" stroke="${used ? '#6d655c' : '#8a939b'}" stroke-width=".4"/>`;
// magnetic screens in every group head (top tier)
function pmGroupScreens(gx) { return gx.map(x => `<ellipse cx="${x}" cy="${GROUP_Y - 3}" rx="12" ry="2.4" fill="url(#pmGold)"/><path d="M${x - 8} ${GROUP_Y - 3}h16" stroke="#9c6a1c" stroke-width=".5"/>`).join(''); }

// ---------- tamper (at TAMP, drawn every frame) ----------
function pmTamper(x, ty) {
  const t = tier('tamper');
  if (t) return `<path d="M${x - 8} ${ty - 6}V${ty - 22}a8 8 0 0 1 16 0V${ty - 6}z" fill="url(#pmOnyx)"/><text x="${x}" y="${ty - 13}" text-anchor="middle" font-size="7" font-weight="800" fill="#ffd56b">P</text><rect x="${x - 10}" y="${ty - 7}" width="20" height="4" rx="1.5" fill="url(#pmGold)"/><rect x="${x - 12}" y="${ty - 3}" width="24" height="4" fill="url(#pmChromeV)"/>` +
    `<rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmChromeV)"/><rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmBrushed)"/>${pmGlint(x + 13, ty - 2, 1.2, .9)}`;
  return `<path d="M${x - 8} ${ty - 1}V${ty - 20}a8 8 0 0 1 16 0V${ty - 1}z" fill="url(#pmWalnut)"/><rect x="${x - 3}" y="${ty - 2}" width="6" height="3" fill="url(#pmSteel)"/><rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmChromeV)"/>`;
}

// ---------- scale on the drip tray ----------
function pmScale(x, g) {
  const t = tier('scale');
  return `<rect x="${x - 20}" y="${TRAY_Y - 3}" width="40" height="7" rx="2" fill="${t === 2 ? 'url(#pmChromeV)' : 'url(#pmOnyxS)'}"/>${t === 2 ? `<ellipse cx="${x}" cy="${TRAY_Y + 10}" rx="22" ry="8" fill="url(#pmGlowT)"/>` : ''}<rect x="${x - 16}" y="${TRAY_Y + 4}" width="32" height="11" rx="2" fill="#0d1f1c" stroke="${t === 2 ? '#5be3c7' : '#2b2b2e'}" stroke-width=".8"/><text x="${x}" y="${TRAY_Y + 12.5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${t === 2 ? '#5be3c7' : '#fbf6ec'}">${g.toFixed(1)}g</text>${t === 2 ? pmGlint(x + 18, TRAY_Y - 4, x / 50, .8) : ''}`;
}

// ---------- Brevora Tre smart group screen (Dev build 82, his ask) ----------
// The drip tray under each group weighs what sits on it, like real high-end machines and bar scales:
// top line = the cup on the tray (none, empty or full), big line = the shot pulling now or the last shot from this group
// (weight and time, teal when it landed in the target, amber when it missed).
function pmGroupScreen(x, i) {
  const p = pfAt({ k: 'group', i }), c = cupAt('tray', i), j = p && p.job && p.job.k === 'brew' ? p.job : null, last = (W.grpShot || [])[i];
  const ready = p && p.st === 'tamped' && !p.job;
  let top, tc = '#9fb3ae', big, bc = '#5be3c7';
  if (!c) { top = 'NO CUP'; tc = ready ? '#ffb547' : '#9fb3ae'; }
  else if (volume(c.drink) < 1) top = 'CUP EMPTY';
  else top = `CUP ${Math.round(volume(c.drink))}ml`;
  if (j) { big = `${j.layer.ml.toFixed(1)}g ${Math.floor(j.t * (SHOTS[j.shot].time[0] + SHOTS[j.shot].time[1]) / 2 / j.dur)}s`; bc = '#fbf6ec'; }
  else if (last) { big = `${Math.round(last.y)}g ${Math.round(last.tm)}s`; bc = last.ok ? '#5be3c7' : '#ffb547'; }
  else { big = ready ? 'READY' : '--'; bc = ready ? '#5be3c7' : '#6f827d'; }
  const w = groupCount() === 3 ? 42 : 50, y = TRAY_Y + 3;
  return `<g pointer-events="none"><rect x="${x - w / 2 - 1.5}" y="${y - 1.5}" width="${w + 3}" height="25" rx="4" fill="url(#pmChromeV)"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="22" rx="3" fill="#0b1a18"/>` +
    `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing=".3" fill="${tc}">${top}</text>` +
    `<text x="${x}" y="${y + 18.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${bc}">${big}</text>${last && last.ok && !j ? pmGlint(x + w / 2 - 2, y + 1, i * 0.7, .7) : ''}</g>`;
}

// ---------- the counter's premium edge (tiers 1+) and the wall pieces ----------
function pmCounterBand() {
  const t = tier('counter'); if (!t) return '';
  if (t === 1) return `<rect y="338" width="${VW}" height="128" fill="rgba(0,0,0,.10)"/><rect y="338" width="${VW}" height="3" fill="url(#pmGold)" opacity=".8"/>`;
  return `<rect y="340" width="${VW}" height="124" fill="url(#pmMarble)" opacity="${t === 3 ? 1 : .92}"/><path d="M0 372q60 8 120 0t140 6 140-4M0 420q80-6 170 2t230-6" stroke="#cfc4b6" stroke-width="1.6" fill="none"/><rect y="336" width="${VW}" height="5" fill="url(#pmGold)"/><rect y="464" width="${VW}" height="4" fill="url(#pmGold)"/>` +
    (t === 3 ? pmSweep(`M0 340H${VW}V464H0z`, 0, 340, VW, 124, 2) : '');
}
const pmSlotStroke = () => tier('counter') >= 2 ? 'rgba(90,51,32,.45)' : 'rgba(255,255,255,.22)';
const pmSlotFill = () => tier('counter') >= 2 ? 'rgba(90,51,32,.12)' : 'rgba(0,0,0,.25)';
function pmWallArt() {
  return `<rect x="106" y="32" width="48" height="56" rx="3" fill="url(#pmGold)"/><rect x="111" y="37" width="38" height="46" fill="#f6dcb4"/><circle cx="124" cy="54" r="8" fill="#e8885a"/><path d="M111 83q10-16 18-6t20-12v18z" fill="#2aa392"/><circle cx="140" cy="47" r="4" fill="#f2b632"/>`;
}
function pmNeon() {
  return `<rect x="104" y="3" width="50" height="26" rx="6" fill="#1b1220"/><ellipse cx="129" cy="16" rx="26" ry="12" fill="url(#pmGlowP)"/>` +
    `<path d="M109 12q-2 0-2 2v4q0 3 3 3h4q3 0 3-3v-4q0-2-2-2z" fill="none" stroke="#7af0db" stroke-width="1.5"/><path d="M117 14q3.5 0 3.5 3t-3.5 3" fill="none" stroke="#7af0db" stroke-width="1.5"/>` +
    `<text x="137" y="21" text-anchor="middle" font-size="10.5" font-weight="800" fill="none" stroke="#ff6fb5" stroke-width="1.2" font-family="'Baloo 2',sans-serif">OPEN</text>` + pmSparks([[150, 7, 0.3]]);
}

// ---------- pitcher colours (steel, onyx, copper) ----------
const pmPitcherFill = () => ['url(#pmSteel)', 'url(#pmOnyxS)', 'url(#pmCopper)'][tier('pitcher')];
const pmPitcherEdge = () => ['#8a949c', '#1f2124', '#8a4529'][tier('pitcher')];
// ---------------- Premium gear drawings for the shop (same as the Upgrade collection page) ----------------
// Barista City premium gear drawings. Every drawing is an SVG string in a 240 x 180 box, floor at y 166.
// Brands are invented for the game: Brevora (machines), Molvane (grinders), Livello (WDT and distribution),
// Pressa (tampers), Grammo (scales), Cignetta (pitchers), Rugiada (bean mist), Rete (puck screens), Nudo (portafilters). No real brand marks are used.
const GA_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gaChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".55" stop-color="#9aa4ad"/><stop offset="1" stop-color="#e4e8eb"/></linearGradient>
<linearGradient id="gaChromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e979f"/><stop offset=".35" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#bfc6cc"/><stop offset="1" stop-color="#7f8891"/></linearGradient>
<linearGradient id="gaRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0705f"/><stop offset="1" stop-color="#b83a2f"/></linearGradient>
<linearGradient id="gaRedS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9503f"/><stop offset=".25" stop-color="#f47f6d"/><stop offset="1" stop-color="#a8342a"/></linearGradient>
<linearGradient id="gaIvory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#ddcfb5"/></linearGradient>
<linearGradient id="gaOnyx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a40"/><stop offset="1" stop-color="#141317"/></linearGradient>
<linearGradient id="gaOnyxS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1a1f"/><stop offset=".3" stop-color="#4a4952"/><stop offset="1" stop-color="#121115"/></linearGradient>
<linearGradient id="gaGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#e0a93c"/><stop offset="1" stop-color="#9c6a1c"/></linearGradient>
<linearGradient id="gaCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a95d3a"/><stop offset=".35" stop-color="#f2b493"/><stop offset=".7" stop-color="#c97a53"/><stop offset="1" stop-color="#8a4529"/></linearGradient>
<linearGradient id="gaWalnut" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3420"/><stop offset=".4" stop-color="#9a6440"/><stop offset="1" stop-color="#4a2a18"/></linearGradient>
<linearGradient id="gaSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3ab"/><stop offset=".3" stop-color="#eef1f3"/><stop offset=".65" stop-color="#c2c9cf"/><stop offset="1" stop-color="#8a939b"/></linearGradient>
<linearGradient id="gaGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,.55)"/><stop offset=".3" stop-color="rgba(255,255,255,.12)"/><stop offset="1" stop-color="rgba(255,255,255,.35)"/></linearGradient>
<linearGradient id="gaMarble" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f3"/><stop offset="1" stop-color="#ddd5ca"/></linearGradient>
<linearGradient id="gaTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cc0ac"/><stop offset="1" stop-color="#1d7a6d"/></linearGradient>
<linearGradient id="gaVelvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa491"/><stop offset="1" stop-color="#14594f"/></linearGradient>
<pattern id="gaBrushed" width="6" height="3" patternUnits="userSpaceOnUse"><rect width="6" height="3" fill="none"/><path d="M0 .5h6M0 2h4" stroke="#fff" stroke-opacity=".22" stroke-width=".5"/><path d="M2 1.3h4" stroke="#000" stroke-opacity=".08" stroke-width=".5"/></pattern>
<radialGradient id="gaGlowP" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,92,170,.55)"/><stop offset="1" stop-color="rgba(255,92,170,0)"/></radialGradient>
<radialGradient id="gaGlowT" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(80,230,205,.6)"/><stop offset="1" stop-color="rgba(80,230,205,0)"/></radialGradient>
</defs></svg>`;

const GA = (() => {
  const F = 166;
  const shadow = (cx, rx) => `<ellipse cx="${cx}" cy="${F + 3}" rx="${rx}" ry="6" fill="#000" opacity=".22"/>`;
  const svg = body => `<svg viewBox="0 0 240 180" role="img">${body}</svg>`;
  const ghost = label => svg(`<rect x="50" y="40" width="140" height="110" rx="16" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="3" stroke-dasharray="8 8"/><text x="120" y="102" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="15" fill="currentColor" fill-opacity=".55">${label}</text>`);
  const plate = (x, y, w, txt, bg = 'url(#gaChrome)', ink = '#3a2116', fs = 8) =>
    `<rect x="${x - w / 2}" y="${y - 7}" width="${w}" height="14" rx="3" fill="${bg}"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="${fs}" letter-spacing=".6" fill="${ink}">${txt}</text>`;
  const gauge = (x, y, r, rim = 'url(#gaChrome)', needle = -0.7) => `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="${rim}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fbf6ec"/>` +
    [-2.2, -1.6, -1, -0.4, 0.2].map(a => `<line x1="${x + Math.cos(a) * r * .72}" y1="${y + Math.sin(a) * r * .72}" x2="${x + Math.cos(a) * r * .9}" y2="${y + Math.sin(a) * r * .9}" stroke="#3a2116" stroke-width="1"/>`).join('') +
    `<path d="M${x - Math.cos(needle) * 2} ${y - Math.sin(needle) * 2}L${x + Math.cos(needle - Math.PI / 2 * 0) * r * .8} ${y + Math.sin(needle) * r * .8}" stroke="#e2564a" stroke-width="1.6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="1.8" fill="#3a2116"/><path d="M${x - r * .7} ${y + r * .2}a${r * .75} ${r * .75} 0 0 1 ${r * 1.4} 0" fill="none" stroke="#2aa392" stroke-width="1.5" opacity=".5"/>`;
  const cup = (x, y, s = 1, col = '#fbf8f2') => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-7 -9h14l-1.5 9h-11z" fill="${col}"/><path d="M7 -7a3.5 3.5 0 0 1 0 6" fill="none" stroke="${col}" stroke-width="2"/><ellipse cx="0" cy="-9" rx="7" ry="1.8" fill="#e8dcc8"/></g>`;
  const group = (x, y, handle = '#1d1816', spouts = true, bottomless = false) =>
    `<rect x="${x - 13}" y="${y}" width="26" height="7" rx="2" fill="url(#gaChrome)"/><rect x="${x - 10}" y="${y + 7}" width="20" height="5" fill="url(#gaSteel)"/>` +
    `<path d="M${x - 14} ${y + 12}h28l-3 9h-22z" fill="url(#gaSteel)"/><rect x="${x + 12}" y="${y + 13}" width="30" height="6" rx="3" fill="${handle}"/>` +
    (bottomless ? `<path d="M${x - 9} ${y + 21}q9 7 18 0" fill="#c98a4b"/>` : spouts ? `<path d="M${x - 5} ${y + 21}l-2 5M${x + 5} ${y + 21}l2 5" stroke="#8e979f" stroke-width="2.4" stroke-linecap="round"/>` : '');
  const wand = (x, y, len = 46, side = 1, tip = '#2b2b2e') => `<path d="M${x} ${y}h${6 * side}q${6 * side} 0 ${6 * side} 8v${len}" fill="none" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/><circle cx="${x + 12 * side}" cy="${y + 8 + len}" r="3" fill="${tip}"/><rect x="${x - 3}" y="${y - 6}" width="7" height="9" rx="2" fill="${tip}"/>`;
  const tray = (x, w, y) => `<rect x="${x}" y="${y}" width="${w}" height="12" rx="3" fill="url(#gaChrome)"/>` + Array.from({ length: Math.floor(w / 9) }, (_, i) => `<rect x="${x + 6 + i * 9}" y="${y + 3}" width="4" height="6" rx="1" fill="#7d868e" opacity=".55"/>`).join('');
  const beans = (cx, cy, n, sp = 9) => Array.from({ length: n }, (_, i) => { const r = Math.floor(i / 4), c = i % 4; return `<ellipse cx="${cx - 13 + c * sp + (r % 2) * 4}" cy="${cy - r * 7}" rx="4.2" ry="3" fill="#6b3a22" transform="rotate(${(i * 37) % 60 - 30} ${cx - 13 + c * sp + (r % 2) * 4} ${cy - r * 7})"/>`; }).join('');

  // ---------- espresso machines ----------
  function machine(t) {
    const n = [1, 2, 2, 3][t], W = [92, 150, 160, 196][t], x0 = 120 - W / 2, top = [70, 58, 70, 52][t], base = 136;
    const body = ['url(#gaRed)', 'url(#gaRed)', 'url(#gaIvory)', 'url(#gaOnyx)'][t], side = ['url(#gaRedS)', 'url(#gaRedS)', 'url(#gaIvory)', 'url(#gaOnyxS)'][t];
    const trim = ['url(#gaChrome)', 'url(#gaChrome)', 'url(#gaGold)', 'url(#gaGold)'][t];
    let s = shadow(120, W / 2 + 18);
    // cup rail on top
    if (t >= 1) { s += `<rect x="${x0 + 6}" y="${top - 9}" width="${W - 12}" height="4" rx="2" fill="${trim}"/>`; for (let i = 0; i < (t === 3 ? 6 : 4); i++) s += cup(x0 + 22 + i * ((W - 44) / ((t === 3 ? 6 : 4) - 1)), top - 9, .9, t === 3 ? '#26262a' : '#fbf8f2'); }
    // feet and base
    s += `<rect x="${x0 + 6}" y="${base + 20}" width="12" height="10" rx="2" fill="#26262a"/><rect x="${x0 + W - 18}" y="${base + 20}" width="12" height="10" rx="2" fill="#26262a"/>`;
    s += `<rect x="${x0 - 4}" y="${base}" width="${W + 8}" height="22" rx="5" fill="${t === 3 ? 'url(#gaOnyx)' : 'url(#gaChrome)'}"/>`;
    s += tray(x0 + 8, W - 16, base + 4);
    // body
    s += `<path d="M${x0} ${base}V${top + 10}q0-10 10-10h${W - 20}q10 0 10 10V${base}z" fill="${body}"/>`;
    s += `<path d="M${x0} ${base}V${top + 10}q0-10 10-10h8V${base}z" fill="#fff" opacity=".18"/>`;
    s += `<rect x="${x0}" y="${top + 34}" width="${W}" height="5" fill="${trim}"/>`;
    if (t === 3) { s += `<rect x="${x0 + 6}" y="${top + 6}" width="${W - 12}" height="24" rx="5" fill="url(#gaChrome)"/><rect x="${x0 + 6}" y="${top + 6}" width="${W - 12}" height="24" rx="5" fill="url(#gaBrushed)"/>`; }
    if (t >= 1) s += `<rect x="${x0 - 4}" y="${base}" width="${W + 8}" height="4" fill="url(#gaBrushed)"/>`;
    // brand plate and gauges
    const brand = ['BREVORA UNO', 'BREVORA DUETTO', 'BREVORA LEVA', 'BREVORA TRE'][t];
    if (t === 0) { s += gauge(x0 + 20, top + 17, 9); s += plate(x0 + 60, top + 17, 50, 'BREVORA', 'url(#gaChrome)', '#8f2f26', 8); }
    if (t === 1) { s += gauge(x0 + 22, top + 17, 10); s += gauge(x0 + W - 22, top + 17, 10, 'url(#gaChrome)', -1.3); s += plate(120, top + 17, 74, 'BREVORA DUETTO', 'url(#gaChrome)', '#8f2f26', 8); }
    if (t === 2) { s += gauge(x0 + 20, top + 17, 10, 'url(#gaGold)'); s += gauge(x0 + W - 20, top + 17, 10, 'url(#gaGold)', -1.2); s += plate(120, top + 17, 70, 'BREVORA LEVA', 'url(#gaGold)', '#3a2116', 8); }
    if (t === 3) { s += plate(120, top + 18, 80, 'BREVORA TRE', '#141317', '#ffd56b', 9); s += gauge(x0 + 20, top + 18, 8, 'url(#gaGold)'); s += gauge(x0 + W - 20, top + 18, 8, 'url(#gaGold)', -1.2); }
    // groups
    const gy = top + 44;
    for (let i = 0; i < n; i++) {
      const gx = x0 + (i + 0.5) * W / n;
      if (t === 3) s += `<rect x="${gx - 14}" y="${top + 47}" width="28" height="11" rx="3" fill="#0d1f1c"/><text x="${gx}" y="${top + 55.5}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="8" fill="#5be3c7">93.5°</text>`;
      if (t === 2) {   // spring lever
        s += `<rect x="${gx - 9}" y="${gy - 2}" width="18" height="16" rx="3" fill="url(#gaChrome)"/>`;
        s += `<path d="M${gx} ${gy}L${gx + 18} ${top - 48}" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/><ellipse cx="${gx + 19}" cy="${top - 52}" rx="7" ry="9" fill="url(#gaWalnut)" transform="rotate(20 ${gx + 19} ${top - 52})"/>`;
        s += group(gx, gy + 14, 'url(#gaWalnut)');
      } else s += group(gx, t === 3 ? gy + 16 : gy + 6, t === 3 ? 'url(#gaWalnut)' : '#1d1816', true, false);
      if (t >= 1) s += cup(gx, base + 2, 1.05, t === 3 ? '#26262a' : '#fbf8f2');
    }
    // wands
    s += wand(x0 + W - 4, top + 40, t === 0 ? 40 : 46, 1, t >= 2 ? 'url(#gaWalnut)' : '#2b2b2e');
    if (n >= 2 || t >= 1) s += wand(x0 + 4, top + 40, t === 0 ? 40 : 46, -1, t >= 2 ? 'url(#gaWalnut)' : '#2b2b2e');
    if (t === 3) s += `<rect x="${x0 + W / 2 - 6}" y="${top + 72}" width="12" height="10" rx="2" fill="url(#gaChrome)"/><path d="M${x0 + W / 2} ${top + 82}v6" stroke="#9aa4ad" stroke-width="3"/>`;
    return svg(s);
  }

  // ---------- grinders ----------
  function grinder(t) {
    let s = shadow(120, 46);
    if (t === 0) {
      s += `<path d="M98 22h44l-8 34h-28z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 50, 10, 8);
      s += `<rect x="104" y="54" width="32" height="8" fill="url(#gaChrome)"/><path d="M92 62h56v66q0 8-8 8h-40q-8 0-8-8z" fill="url(#gaOnyx)"/><path d="M92 62h10v74h-2q-8 0-8-8z" fill="#fff" opacity=".12"/>`;
      s += `<circle cx="120" cy="84" r="11" fill="url(#gaChrome)"/><circle cx="120" cy="84" r="6" fill="#26262a"/><line x1="120" y1="84" x2="126" y2="80" stroke="#e2564a" stroke-width="2"/>`;
      s += plate(120, 110, 50, 'MOLVANE', '#141317', '#e8d8c0', 8);
      s += `<rect x="114" y="136" width="12" height="8" fill="url(#gaSteel)"/><path d="M96 144h48v6q0 6-6 6h-36q-6 0-6-6z" fill="url(#gaChrome)"/><rect x="88" y="156" width="64" height="10" rx="3" fill="url(#gaOnyx)"/>`;
    } else if (t === 1) {
      s += `<path d="M90 6h60l-10 40h-40z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 40, 16, 9);
      s += `<rect x="96" y="44" width="48" height="10" rx="2" fill="url(#gaChrome)"/><path d="M84 54h72v82q0 10-10 10h-52q-10 0-10-10z" fill="url(#gaOnyx)"/>`;
      s += `<rect x="84" y="54" width="72" height="18" fill="url(#gaChrome)"/><text x="120" y="67" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">MOLVANE 83</text>`;
      s += `<circle cx="120" cy="98" r="15" fill="url(#gaChrome)"/><circle cx="120" cy="98" r="9" fill="#1d1816"/>` + Array.from({ length: 12 }, (_, i) => `<line x1="${120 + Math.cos(i * .52) * 12}" y1="${98 + Math.sin(i * .52) * 12}" x2="${120 + Math.cos(i * .52) * 14.5}" y2="${98 + Math.sin(i * .52) * 14.5}" stroke="#7d868e" stroke-width="1.2"/>`).join('') + `<line x1="120" y1="98" x2="127" y2="93" stroke="#e2564a" stroke-width="2"/>`;
      s += `<rect x="112" y="124" width="16" height="10" fill="url(#gaSteel)"/><path d="M100 136l-8 14h56l-8-14z" fill="url(#gaChrome)"/><rect x="80" y="154" width="80" height="12" rx="4" fill="url(#gaOnyx)"/>`;
    } else {
      s += `<path d="M98 8h44l-6 30h-32z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 32, 8, 8);
      s += `<rect x="82" y="38" width="76" height="98" rx="12" fill="url(#gaChromeV)"/><rect x="82" y="38" width="76" height="98" rx="12" fill="url(#gaBrushed)"/><rect x="90" y="46" width="60" height="30" rx="6" fill="#0d1f1c"/><text x="120" y="68" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="17" fill="#5be3c7">18.0g</text>`;
      s += `<circle cx="120" cy="94" r="8" fill="#2aa392"/><path d="M116 94l3 3 5-6" stroke="#fff" stroke-width="2" fill="none"/>`;
      s += plate(120, 116, 64, 'MOLVANE ESATTO', '#141317', '#ffd56b', 7.5);
      s += `<path d="M104 136h32l-4 8h-24z" fill="url(#gaSteel)"/><rect x="88" y="150" width="64" height="5" rx="2" fill="#141317"/><rect x="84" y="155" width="72" height="11" rx="4" fill="url(#gaChrome)"/><text x="120" y="164" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="6.5" fill="#3a2116">SCALE</text>`;
    }
    return svg(s);
  }

  // ---------- distribution ----------
  function dist(t) {
    const basket = (cy, uneven) => `<ellipse cx="120" cy="${cy + 8}" rx="44" ry="13" fill="url(#gaSteel)"/><ellipse cx="120" cy="${cy}" rx="44" ry="14" fill="url(#gaChrome)"/><ellipse cx="120" cy="${cy}" rx="37" ry="11" fill="#5a3320"/>` +
      (uneven ? `<path d="M88 ${cy}q8-9 18-3t18-4 22 6" fill="none" stroke="#8a5634" stroke-width="5" stroke-linecap="round"/><circle cx="135" cy="${cy - 2}" r="3" fill="#7a4a2c"/><circle cx="104" cy="${cy + 3}" r="2.5" fill="#7a4a2c"/>` : `<ellipse cx="120" cy="${cy}" rx="34" ry="9" fill="none" stroke="#7a4a2c" stroke-width="1.5"/><ellipse cx="120" cy="${cy}" rx="22" ry="6" fill="none" stroke="#7a4a2c" stroke-width="1.2"/>`);
    let s = shadow(120, 50);
    if (t === 0) s += basket(138, true) + `<path d="M140 128c6-28 14-56 18-70 3-9 14-7 13 2l-6 40c8-2 16 2 17 10l2 18" fill="#e9b48f" stroke="#c98a6a" stroke-width="2"/><path d="M155 62q3-3 6 0" stroke="#fff" stroke-width="1.5" opacity=".6" fill="none"/>`;
    if (t === 1) s += basket(146, false) + `<ellipse cx="120" cy="116" rx="44" ry="13" fill="url(#gaSteel)"/><rect x="76" y="88" width="88" height="28" fill="url(#gaChromeV)"/><rect x="76" y="88" width="88" height="28" fill="url(#gaBrushed)"/><ellipse cx="120" cy="88" rx="44" ry="13" fill="url(#gaOnyx)"/>` +
      Array.from({ length: 4 }, (_, i) => `<path d="M${92 + i * 18} 82q6 6 12 0" fill="none" stroke="#5a5962" stroke-width="2"/>`).join('') + `<text x="120" y="107" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">LIVELLO PALMO</text>`;
    return svg(s);
  }

  // ---------- prep tools (Dev build 126): bean mist spray (Rugiada), WDT (Livello), puck screen (Rete) ----------
  const bed = (cx, cy, kind) => `<ellipse cx="${cx}" cy="${cy + 8}" rx="44" ry="13" fill="url(#gaSteel)"/><ellipse cx="${cx}" cy="${cy}" rx="44" ry="14" fill="url(#gaChrome)"/><ellipse cx="${cx}" cy="${cy}" rx="37" ry="11" fill="#5a3320"/>` +
    (kind === 'clumps' ? [[-18, -2, 5], [6, 3, 4], [20, -3, 4.5], [-4, -5, 3.5], [-24, 4, 3]].map(([dx, dy, r]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r}" fill="#3e2214"/><circle cx="${cx + dx - r * .3}" cy="${cy + dy - r * .3}" r="${r * .35}" fill="#7a4a2c"/>`).join('')
      : kind === 'fluffy' ? Array.from({ length: 22 }, (_, i) => `<circle cx="${cx + Math.cos(i * 2.4) * (i % 5 + 1) * 6}" cy="${cy + Math.sin(i * 2.4) * (i % 5 + 1) * 1.8}" r="1.1" fill="#7a4a2c"/>`).join('')
      : `<ellipse cx="${cx}" cy="${cy}" rx="30" ry="8" fill="none" stroke="#7a4a2c" stroke-width="1.4"/><ellipse cx="${cx}" cy="${cy}" rx="18" ry="5" fill="none" stroke="#7a4a2c" stroke-width="1.1"/>`);
  function spray(t) {
    let s = shadow(120, 46);
    if (t === 0) {
      s += `<rect x="96" y="20" width="48" height="40" rx="8" fill="url(#gaOnyx)"/><path d="M112 60h16l-3 34h-10z" fill="url(#gaSteel)"/>` +
        [[106, 70], [134, 76], [109, 88], [131, 92], [104, 100], [138, 104], [120, 104]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 + (i % 3) * .5}" fill="#5a3320"/>`).join('') +
        `<path d="M86 64l8 8-6 2 8 10" stroke="#f2b632" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M156 70l-8 8 6 2-8 10" stroke="#f2b632" stroke-width="3" fill="none" stroke-linejoin="round"/>` +
        `<path d="M90 130h60l-6 34h-48z" fill="url(#gaSteel)"/><path d="M98 132q8-12 14-4t12-6 18 8" fill="#5a3320"/><circle cx="104" cy="126" r="3" fill="#3e2214"/><circle cx="134" cy="124" r="3.5" fill="#3e2214"/>`;
    } else if (t === 1) {
      s += `<path d="M98 74q0-10 10-12h24q10 2 10 12v86q0 6-6 6h-32q-6 0-6-6z" fill="#eaf5f8" stroke="#a9c3cc" stroke-width="2"/><rect x="98" y="96" width="44" height="34" fill="url(#gaTeal)"/>` +
        `<text x="120" y="111" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#fff">RUGIADA</text><text x="120" y="124" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#dff7f2">BEAN MIST</text>` +
        `<rect x="110" y="48" width="20" height="14" fill="#d6e4e8"/><path d="M104 48v-18h30l14 9v6h-18v3z" fill="#fff" stroke="#a9c3cc" stroke-width="2"/><path d="M116 48q-2 14-12 18" stroke="#2aa392" stroke-width="6" fill="none" stroke-linecap="round"/>` +
        [[160, 34, 5], [172, 28, 6], [176, 42, 5], [186, 34, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bfe8fb" opacity=".7"/>`).join('');
    } else if (t === 2) {
      s += `<path d="M100 80q0-12 12-14h16q12 2 12 14v80q0 6-6 6h-28q-6 0-6-6z" fill="#b9772f"/><path d="M100 80q0-12 12-14h16q12 2 12 14v80q0 6-6 6h-28q-6 0-6-6z" fill="url(#gaGlass)"/>` +
        `<rect x="106" y="100" width="28" height="36" rx="3" fill="#fbf4e6"/><text x="120" y="115" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="7.5" fill="#7a4a1a">RUGIADA</text><text x="120" y="127" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="7.5" fill="#b9772f">VETRO</text>` +
        `<rect x="112" y="50" width="16" height="16" fill="url(#gaChromeV)"/><rect x="108" y="34" width="24" height="18" rx="5" fill="url(#gaChrome)"/><path d="M132 42h12" stroke="#8e979f" stroke-width="4" stroke-linecap="round"/>` +
        Array.from({ length: 14 }, (_, i) => `<circle cx="${152 + (i % 5) * 9 + (i % 2) * 3}" cy="${32 + Math.floor(i / 5) * 9 + (i % 3)}" r="${2 - (i % 5) * .25}" fill="#bfe8fb" opacity=".8"/>`).join('');
    } else {
      s += `<path d="M84 14h72l-10 46h-52z" fill="url(#gaGlass)" stroke="#c9d3da" stroke-width="3"/>` + Array.from({ length: 10 }, (_, i) => `<ellipse cx="${100 + (i % 5) * 10}" cy="${48 - Math.floor(i / 5) * 9}" rx="5" ry="3.6" fill="#6b3a22"/>`).join('') +
        `<rect x="88" y="60" width="64" height="106" rx="12" fill="url(#gaChromeV)"/><rect x="88" y="60" width="64" height="106" rx="12" fill="url(#gaBrushed)"/>` +
        `<rect x="160" y="40" width="26" height="54" rx="9" fill="url(#gaChromeV)"/><path d="M173 54q-8 12 0 18q8-6 0-18z" fill="#5fb8e0"/><circle cx="173" cy="84" r="3" fill="#5be3c7"/><path d="M168 40q-4-24-24-22" stroke="url(#gaChromeV)" stroke-width="5" fill="none"/>` +
        Array.from({ length: 8 }, (_, i) => `<circle cx="${104 + (i % 4) * 10}" cy="${26 + Math.floor(i / 4) * 8}" r="1.8" fill="#bfe8fb" stroke="#5fb8e0" stroke-width=".8"/>`).join('') +
        plate(120, 120, 56, 'RUGIADA AUTO', '#141317', '#9fe3f7', 7.5);
    }
    return svg(s);
  }
  function wdt(t) {
    let s = shadow(120, 52);
    if (t === 0) s += bed(120, 140, 'clumps') + `<text x="120" y="92" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="13" fill="currentColor" fill-opacity=".6">clumps</text>`;
    if (t === 1) s += bed(120, 146, 'clumps') + `<rect x="100" y="34" width="40" height="32" rx="16" fill="url(#gaWalnut)"/><rect x="102" y="64" width="36" height="9" rx="3" fill="url(#gaGold)"/>` +
      [-12, -4, 4, 12].map(o => `<line x1="${120 + o}" y1="73" x2="${120 + o}" y2="138" stroke="#c9d0d6" stroke-width="2.2"/>`).join('') + plate(120, 50, 36, 'LIVELLO', 'rgba(0,0,0,0)', '#ffe08a', 7);
    if (t === 2) s += bed(92, 146, 'even') + `<ellipse cx="170" cy="118" rx="20" ry="5" fill="#2b2b2e"/>` +
      `<rect x="162" y="56" width="16" height="44" rx="8" fill="url(#gaOnyx)"/><circle cx="170" cy="56" r="5" fill="url(#gaGold)"/><rect x="158" y="98" width="24" height="7" rx="2" fill="url(#gaGold)"/>` +
      Array.from({ length: 10 }, (_, i) => `<line x1="${161 + i * 2}" y1="105" x2="${161 + i * 2}" y2="150" stroke="#e6ebef" stroke-width=".9"/>`).join('') +
      `<path d="M150 118h40l-4 48h-32z" fill="url(#gaChromeV)"/><path d="M150 118h40" stroke="#fff" stroke-width="1.5" opacity=".7"/>` + plate(170, 146, 34, 'FINO', 'rgba(0,0,0,0)', '#3a2116', 7);
    if (t === 3) s += bed(120, 148, 'fluffy') + `<ellipse cx="120" cy="124" rx="26" ry="5" fill="none" stroke="#c9d0d6" stroke-width="1.5" stroke-dasharray="4 4"/>` +
      Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3 + 0.4, ox = Math.cos(a) * 14; return `<line x1="${120 + ox}" y1="96" x2="${120 + ox}" y2="${136 + Math.sin(a) * 4}" stroke="#e6ebef" stroke-width="2" opacity="${0.55 + Math.sin(a) * 0.4}"/>`; }).join('') +
      `<rect x="96" y="30" width="48" height="56" rx="12" fill="url(#gaOnyx)"/><rect x="94" y="84" width="52" height="12" rx="4" fill="url(#gaChromeV)"/><rect x="96" y="44" width="48" height="6" fill="url(#gaGold)"/><circle cx="120" cy="26" r="9" fill="url(#gaGold)"/>` +
      `<text x="120" y="70" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#ffd56b">ORBITA</text><path d="M66 92a54 16 0 0 1 22-12M174 92a54 16 0 0 0-22-12" stroke="#2aa392" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    return svg(s);
  }
  function screen(t) {
    let s = shadow(120, 56);
    if (t === 0) s += bed(120, 140, 'even') + `<path d="M120 30v92" stroke="#9cc6d8" stroke-width="7" stroke-dasharray="10 5"/><circle cx="120" cy="138" r="9" fill="#2a170d"/><path d="M128 136q10 4 18 0M112 140q-8 4-16 0" stroke="#d9a36a" stroke-width="2" fill="none"/>` +
      `<text x="120" y="22" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="11" fill="currentColor" fill-opacity=".6">water hits one spot</text>`;
    const disc = (fill, holes, label, ink) => `<ellipse cx="120" cy="124" rx="70" ry="24" fill="url(#gaSteel)"/><ellipse cx="120" cy="118" rx="70" ry="24" fill="url(#gaChrome)"/><ellipse cx="120" cy="118" rx="62" ry="20" fill="${fill}"/>${holes}` +
      plate(120, 154, 64, label, 'rgba(0,0,0,0)', ink, 8);
    if (t === 1) s += disc('#d9dee2', Array.from({ length: 9 }, (_, i) => `<path d="M${68 + i * 13} ${118 - Math.sqrt(Math.max(0, 1 - ((i - 4) / 4.6) ** 2)) * 18}v${Math.sqrt(Math.max(0, 1 - ((i - 4) / 4.6) ** 2)) * 36}" stroke="#9aa3ab" stroke-width="1"/>`).join('') + [-12, -6, 0, 6, 12].map(o => `<path d="M${120 - Math.sqrt(Math.max(0, 1 - (o / 20) ** 2)) * 60} ${118 + o}h${Math.sqrt(Math.max(0, 1 - (o / 20) ** 2)) * 120}" stroke="#9aa3ab" stroke-width="1"/>`).join(''), 'RETE 1.0', '#3a2116');
    if (t === 2) s += disc('#9aa1a8', Array.from({ length: 60 }, (_, i) => `<circle cx="${120 + Math.cos(i * 2.4) * (i % 6 + 1) * 9.5}" cy="${118 + Math.sin(i * 2.4) * (i % 6 + 1) * 3}" r=".9" fill="#d5dade"/>`).join(''), 'RETE SINTER', '#3a2116');
    if (t === 3) s += `<rect x="70" y="30" width="100" height="40" rx="8" fill="url(#gaChromeV)"/><rect x="84" y="70" width="72" height="16" fill="url(#gaSteel)"/><ellipse cx="120" cy="92" rx="44" ry="10" fill="url(#gaChrome)"/><ellipse cx="120" cy="96" rx="40" ry="8" fill="url(#gaGold)"/>` +
      Array.from({ length: 7 }, (_, i) => `<path d="M${92 + i * 9.3} 92v8" stroke="#9c6a1c" stroke-width=".8"/>`).join('') +
      `<path d="M112 112v18a8 8 0 0 0 16 0v-18" stroke="#e2564a" stroke-width="8" fill="none"/><rect x="108" y="108" width="8" height="8" fill="url(#gaChrome)"/><rect x="124" y="108" width="8" height="8" fill="url(#gaChrome)"/>` +
      plate(120, 50, 70, 'RETE MAGNETE', '#141317', '#ffd56b', 7.5) + plate(120, 156, 90, 'stays in the group', 'rgba(0,0,0,0)', '#7a5a3a', 7);
    return svg(s);
  }

  // ---------- tampers ----------
  function tamper(t) {
    let s = shadow(120, 40);
    if (t === 0) s += `<path d="M106 28q14-18 28 0l6 70h-40z" fill="url(#gaWalnut)"/><path d="M110 30q5-6 10-8" stroke="#fff" opacity=".3" stroke-width="3" fill="none"/><rect x="112" y="96" width="16" height="16" fill="url(#gaSteel)"/><ellipse cx="120" cy="134" rx="38" ry="8" fill="url(#gaSteel)"/><rect x="82" y="112" width="76" height="22" fill="url(#gaChromeV)"/><ellipse cx="120" cy="112" rx="38" ry="8" fill="url(#gaChrome)"/>` + plate(120, 124, 44, 'PRESSA 58', 'rgba(0,0,0,0)', '#3a2116', 8);
    if (t === 1) s += `<path d="M104 18q16-20 32 0l6 64h-44z" fill="url(#gaOnyx)"/><rect x="98" y="80" width="44" height="10" rx="2" fill="url(#gaGold)"/><rect x="92" y="90" width="56" height="28" rx="4" fill="url(#gaChromeV)"/>` +
      Array.from({ length: 5 }, (_, i) => `<rect x="${97 + i * 10}" y="94" width="5" height="20" rx="2" fill="#8e979f" opacity=".55"/>`).join('') +
      `<ellipse cx="120" cy="140" rx="38" ry="8" fill="url(#gaSteel)"/><rect x="82" y="120" width="76" height="20" fill="url(#gaChromeV)"/><ellipse cx="120" cy="120" rx="38" ry="8" fill="url(#gaChrome)"/>` + plate(120, 131, 70, 'PRESSA CLICK 15 KG', 'rgba(0,0,0,0)', '#3a2116', 7) + `<text x="120" y="52" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd56b">P</text>`;
    return svg(s);
  }

  // ---------- portafilters ----------
  function portafilter(t) {
    let s = shadow(110, 70);
    s += `<rect x="128" y="88" width="88" height="16" rx="8" fill="${t ? 'url(#gaWalnut)' : '#1d1816'}"/><rect x="120" y="90" width="14" height="12" fill="url(#gaSteel)"/>`;
    s += `<path d="M42 78h84l-8 30q-34 14-68 0z" fill="url(#gaSteel)"/><ellipse cx="84" cy="78" rx="42" ry="10" fill="url(#gaChrome)"/><ellipse cx="84" cy="78" rx="35" ry="7" fill="#5a3320"/>`;
    if (t === 0) s += `<path d="M76 112l-6 14h-8l4-14zM92 112l6 14h8l-4-14z" fill="url(#gaSteel)"/><circle cx="66" cy="130" r="3" fill="#c98a4b"/><circle cx="102" cy="130" r="3" fill="#c98a4b"/>`;
    if (t === 1) s += `<ellipse cx="84" cy="110" rx="30" ry="5" fill="#2b2b2e"/><path d="M70 112q14 26 28 0" fill="#c98a4b"/><path d="M80 118v18M88 118v18" stroke="#b87a3d" stroke-width="3" stroke-linecap="round"/>`;
    s += plate(174, 96, 40, t ? 'NUDO' : 'BREVORA', 'rgba(0,0,0,0)', t ? '#ffd56b' : '#c9b39a', 7);
    return svg(s);
  }

  // ---------- scales ----------
  function scale(t) {
    let s = shadow(120, 60);
    if (t === 0) s += tray(60, 120, 128) + `<rect x="60" y="140" width="120" height="16" rx="4" fill="url(#gaSteel)"/><rect x="104" y="143" width="32" height="10" rx="2" fill="#0d1f1c"/><text x="120" y="151" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7.5" fill="#5be3c7">36g?</text>` + cup(120, 128, 1.6);
    if (t === 1) s += `<rect x="58" y="120" width="124" height="36" rx="8" fill="url(#gaOnyx)"/><rect x="64" y="114" width="112" height="10" rx="4" fill="url(#gaOnyxS)"/><rect x="72" y="128" width="96" height="20" rx="4" fill="#0d1f1c"/><text x="96" y="143" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#5be3c7">0:28</text><text x="146" y="143" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#fbf6ec">36.0g</text>` + plate(120, 117, 48, 'GRAMMO', 'rgba(0,0,0,0)', '#c9b39a', 6.5) + cup(120, 114, 1.6);
    if (t === 2) s += `<ellipse cx="120" cy="140" rx="70" ry="14" fill="url(#gaGlowT)"/><rect x="56" y="118" width="128" height="38" rx="10" fill="url(#gaChromeV)"/><rect x="62" y="112" width="116" height="10" rx="5" fill="url(#gaOnyx)"/><rect x="70" y="126" width="100" height="22" rx="5" fill="#0d1f1c"/><text x="120" y="142" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#5be3c7">36.0g  AUTO</text><circle cx="172" cy="137" r="3" fill="#5be3c7"/>` + plate(120, 163, 66, 'GRAMMO AUTO', 'rgba(0,0,0,0)', '#3a2116', 7) + cup(120, 112, 1.6);
    return svg(s);
  }

  // ---------- pitchers ----------
  function pitcherShape(x, y, s, fill, spout) {
    const sp = spout === 'sharp' ? `l20-14l-6 16` : `l14-10l-2 14`;
    return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30 -60h52${sp}l-6 56q-1 8-9 8h-34q-8 0-9-8z" fill="${fill}"/><path d="M-30 -60l4 64q1 6 6 6h4l-4-70z" fill="#fff" opacity=".28"/><path d="M-31 -46q-24 2-22 22t24 18" fill="none" stroke="${fill}" stroke-width="7"/><ellipse cx="-4" cy="-60" rx="26" ry="5" fill="#000" opacity=".18"/></g>`;
  }
  function pitcher(t) {
    let s = shadow(120, 50);
    if (t === 0) s += pitcherShape(124, 160, 1.15, 'url(#gaSteel)', 'wide') + plate(120, 120, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#5a5962', 7);
    if (t === 1) s += pitcherShape(124, 160, 1.15, 'url(#gaOnyxS)', 'sharp') + plate(120, 120, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#e8d8c0', 7) + `<text x="120" y="134" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#c9b39a">PUNTA</text>`;
    if (t === 2) s += shadow(70, 30) + pitcherShape(72, 162, .9, 'url(#gaSteel)', 'sharp') + pitcherShape(140, 164, 1.25, 'url(#gaCopper)', 'sharp') + plate(136, 118, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#5a2a14', 7) + `<text x="136" y="132" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#5a2a14">GARA 600</text>`;
    return svg(s);
  }

  // ---------- thermometers ----------
  function thermo(t) {
    let s = shadow(120, 50);
    if (t === 0) s += pitcherShape(124, 160, 1.1, 'url(#gaSteel)', 'wide') + `<path d="M64 128c4-18 16-26 30-24l20 4c6 1 6 9 0 10l-16-1 18 6c6 2 4 10-2 9l-20-3" fill="#e9b48f" stroke="#c98a6a" stroke-width="2"/><text x="64" y="58" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="18" fill="currentColor" fill-opacity=".6">~60°?</text>`;
    if (t === 1) s += pitcherShape(124, 160, 1.1, 'url(#gaSteel)', 'wide') + `<line x1="112" y1="40" x2="112" y2="130" stroke="url(#gaChromeV)" stroke-width="4"/><rect x="104" y="64" width="16" height="8" rx="2" fill="url(#gaChrome)"/>` + gauge(112, 30, 14, 'url(#gaChrome)', -1.2) + `<text x="140" y="34" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="12" fill="currentColor" fill-opacity=".7">60°C</text>`;
    if (t === 2) s += `<path d="M150 6v60q0 10-10 10h-20" fill="none" stroke="url(#gaChromeV)" stroke-width="9" stroke-linecap="round"/><rect x="138" y="2" width="24" height="14" rx="4" fill="url(#gaOnyx)"/>` +
      `<circle cx="108" cy="70" r="24" fill="url(#gaGlowT)"/><circle cx="108" cy="70" r="14" fill="#0d1f1c" stroke="url(#gaChrome)" stroke-width="3"/><text x="108" y="74" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#5be3c7">60°</text>` +
      `<path d="M120 76v28" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/>` + pitcherShape(124, 164, 1, 'url(#gaSteel)', 'sharp') + `<path d="M108 104q4 -10 10 -4q6 -8 10 2" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>` + plate(120, 26, 70, 'BREVORA AUTOSTEAM', 'rgba(0,0,0,0)', 'currentColor', 6.5);
    return svg(s);
  }

  // ---------- café ----------
  function counter(t) {
    const n = t + 3; let s = `<rect x="6" y="96" width="228" height="22" rx="4" fill="url(#gaMarble)"/><path d="M30 100q30 6 60 2t70 4 60-4" stroke="#cfc4b6" stroke-width="1.5" fill="none"/><rect x="6" y="118" width="228" height="44" fill="url(#gaWalnut)"/><rect x="6" y="118" width="228" height="5" fill="url(#gaGold)"/>`;
    for (let i = 0; i < n; i++) { const x = 20 + (i + .5) * 200 / n; s += `<ellipse cx="${x}" cy="108" rx="${Math.min(15, 90 / n)}" ry="4" fill="#000" opacity=".12"/>` + cup(x, 106, 1.3); s += `<circle cx="${x}" cy="140" r="9" fill="url(#gaGold)"/><text x="${x}" y="144" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">${i + 1}</text>`; }
    return svg(s);
  }
  function plant(x, y, s = 1) { return `<g transform="translate(${x},${y}) scale(${s})"><line x1="0" y1="-40" x2="0" y2="-12" stroke="#5a3320" stroke-width="1.5"/><path d="M-12 -12h24l-4 16h-16z" fill="#c9653f"/>` + [-16, -8, 0, 8, 16].map((dx, i) => `<path d="M${dx / 3} 2q${dx} ${12 + i * 3} ${dx * 1.2} ${28 + (i % 2) * 10}" fill="none" stroke="#3f9a5a" stroke-width="3.4" stroke-linecap="round"/>`).join('') + `</g>`; }
  function art(x, y) { return `<rect x="${x}" y="${y}" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="${x + 5}" y="${y + 5}" width="46" height="34" fill="#f6dcb4"/><circle cx="${x + 18}" cy="${y + 17}" r="7" fill="#e8885a"/><path d="M${x + 5} ${y + 39}q12-16 22-8t24-10v18z" fill="#2aa392"/>`; }
  function decor(t) {
    if (t === 0) return svg(`<rect x="20" y="10" width="200" height="150" fill="#f3ede2"/><path d="M20 10h200M20 160h200" stroke="#d9cfbf"/><circle cx="120" cy="60" r="2.5" fill="#8a7a66"/><text x="120" y="110" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="14" fill="#a69580">Bare walls</text>`);
    let s = `<rect x="10" y="4" width="220" height="162" rx="6" fill="#efe3cf"/><rect x="10" y="130" width="220" height="36" fill="url(#gaWalnut)"/>`;
    s += plant(46, 48) + plant(194, 48);
    if (t >= 2) s += art(92, 26) + `<rect x="152" y="40" width="26" height="34" rx="2" fill="url(#gaGold)"/><rect x="155" y="43" width="20" height="28" fill="#2aa392"/><circle cx="165" cy="54" r="5" fill="#f2b632"/>`;
    if (t >= 3) s += `<ellipse cx="120" cy="164" rx="80" ry="5" fill="#000" opacity=".25"/><path d="M48 118q0-18 18-18h108q18 0 18 18v12H48z" fill="url(#gaVelvet)"/><rect x="40" y="112" width="20" height="42" rx="10" fill="url(#gaVelvet)"/><rect x="180" y="112" width="20" height="42" rx="10" fill="url(#gaVelvet)"/><rect x="56" y="128" width="128" height="22" rx="6" fill="#1f7a6b"/>` + [82, 120, 158].map(x => `<circle cx="${x}" cy="112" r="2" fill="#0f4a41"/>`).join('') + `<rect x="54" y="150" width="6" height="12" fill="url(#gaGold)"/><rect x="180" y="150" width="6" height="12" fill="url(#gaGold)"/><path d="M200 84v76M196 84h8" stroke="url(#gaGold)" stroke-width="3"/><path d="M188 66h24l-6 18h-12z" fill="#f2d08a"/><ellipse cx="200" cy="84" rx="22" ry="8" fill="rgba(255,214,140,.35)"/>`;
    return svg(s);
  }
  function lounge(t) {
    if (t === 0) return ghost('No waiting area yet');
    const seats = t + 1, bw = 64 + seats * 24, bx = t >= 2 ? 14 : 40;
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="6" y="138" width="228" height="28" fill="url(#gaWalnut)"/>`;
    s += `<rect x="${bx}" y="104" width="${bw}" height="22" rx="8" fill="#a8543a"/><rect x="${bx}" y="92" width="${bw}" height="16" rx="7" fill="#c96a4a"/><rect x="${bx}" y="126" width="${bw}" height="8" fill="#6e3c26"/><rect x="${bx + 4}" y="134" width="6" height="12" fill="#6e3c26"/><rect x="${bx + bw - 10}" y="134" width="6" height="12" fill="#6e3c26"/>`;
    for (let i = 0; i < seats; i++) s += `<rect x="${bx + 6 + i * (bw - 12) / seats}" y="80" width="${(bw - 12) / seats - 4}" height="16" rx="6" fill="#d98364"/>`;
    // magazine rack
    const mx = bx + bw + 8; s += `<rect x="${mx}" y="96" width="34" height="42" rx="2" fill="url(#gaWalnut)"/>` + [['#e2564a', -10], ['#2aa392', 0], ['#5b6fd6', 10]].map(([c, r], i) => `<g transform="rotate(${r} ${mx + 17} 110)"><rect x="${mx + 6 + i * 4}" y="${78 + i * 2}" width="16" height="22" rx="1.5" fill="${c}"/><rect x="${mx + 8 + i * 4}" y="${80 + i * 2}" width="12" height="3.5" fill="#fff"/></g>`).join('') + `<text x="${mx + 17}" y="126" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="8" fill="#ffe08a">CREMA</text>`;
    if (t >= 2) s += `<ellipse cx="188" cy="150" rx="30" ry="5" fill="#000" opacity=".2"/><rect x="186" y="122" width="4" height="26" fill="#6e3c26"/><ellipse cx="188" cy="120" rx="30" ry="8" fill="url(#gaWalnut)"/><g transform="translate(176,108) skewX(-20)"><rect width="26" height="12" fill="#f6dcb4" stroke="#8a5a36"/>` + [0, 1, 2, 3, 4].map(i => `<rect x="${i * 5.2}" y="${i % 2 ? 6 : 0}" width="5.2" height="6" fill="#c9653f"/>`).join('') + `</g><rect x="206" y="104" width="9" height="9" rx="2" fill="#fff" stroke="#3a2116"/><circle cx="210.5" cy="108.5" r="1.3" fill="#3a2116"/>`;
    if (t >= 3) s += `<rect x="18" y="16" width="120" height="58" rx="4" fill="#2b2140"/><rect x="23" y="21" width="110" height="48" rx="3" fill="none" stroke="#ff6fb5" stroke-width="2" stroke-dasharray="4 3"/><path d="M58 50 C44 38 52 28 58 35 C64 28 72 38 58 50z" fill="#ff6fb5"/><text x="102" y="42" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd76a">#Barista</text><text x="102" y="56" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd76a">City</text><line x1="160" y1="88" x2="160" y2="40" stroke="#555" stroke-width="3"/><circle cx="160" cy="30" r="14" fill="none" stroke="#fff6d8" stroke-width="5"/><circle cx="160" cy="30" r="5" fill="#3a3a44"/><path d="M150 90h20" stroke="#555" stroke-width="3"/>`;
    else s += `<rect x="150" y="22" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="155" y="27" width="46" height="34" fill="#f6dcb4"/><circle cx="168" cy="40" r="7" fill="#e8885a"/><path d="M155 61q12-16 22-8t24-10v18z" fill="#2aa392"/>`;
    return svg(s);
  }
  function tipjar(t) {
    if (t === 0) return ghost('No tip jar yet');
    return svg(shadow(120, 34) + `<path d="M92 50h56v8q8 6 8 20v62q0 18-18 18h-36q-18 0-18-18V78q0-14 8-20z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2.5"/>` +
      [[108, 150], [126, 152], [118, 140], [134, 140], [104, 138], [122, 128]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="4" fill="url(#gaGold)" stroke="#9c6a1c" stroke-width="1"/>`).join('') +
      `<path d="M112 116h20v10h-20z" fill="#7fbf7a" transform="rotate(-12 122 121)"/><rect x="90" y="44" width="60" height="8" rx="3" fill="url(#gaChrome)"/><rect x="96" y="88" width="48" height="20" rx="4" fill="#fbf6ec"/><text x="120" y="102" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#c74a3d">Grazie!</text>`);
  }
  function croissant(x, y, s = 1) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-16 4q-6-14 6-16 10-10 20 0 12 2 6 16-16-6-32 0z" fill="#e0a14c"/><path d="M-6 -11q2 8 0 15M4 -11q-2 8 0 15" stroke="#b8752e" stroke-width="2" fill="none"/></g>`; }
  function pastry(t) {
    if (t === 0) return ghost('No pastry case yet');
    return svg(shadow(120, 76) + `<rect x="38" y="150" width="164" height="14" rx="3" fill="url(#gaWalnut)"/><path d="M40 150V74q0-26 26-26h108q26 0 26 26v76z" fill="url(#gaGlass)" stroke="#c9d0d6" stroke-width="3"/>` +
      `<rect x="44" y="108" width="152" height="4" fill="url(#gaChrome)"/>` + croissant(72, 100) + croissant(108, 100) + croissant(146, 100, .9) +
      `<circle cx="78" cy="140" r="11" fill="#7a4a2c"/><circle cx="78" cy="140" r="6" fill="#f6dcb4"/><circle cx="110" cy="140" r="11" fill="#e2564a"/><path d="M100 136q10 6 20 0" stroke="#fff" stroke-width="2" fill="none"/><rect x="132" y="130" width="34" height="18" rx="3" fill="#f2d08a"/><path d="M132 136h34" stroke="#c98a4b" stroke-width="3"/><circle cx="182" cy="140" r="9" fill="#5a3320"/>` +
      `<rect x="44" y="52" width="10" height="94" fill="#fff" opacity=".25"/>` + plate(120, 162, 56, 'FORNO', 'rgba(0,0,0,0)', '#ffe08a', 8));
  }
  function sign(t) {
    if (t === 0) return svg(shadow(120, 54) + `<path d="M76 160l26-130h36l26 130" fill="none" stroke="url(#gaWalnut)" stroke-width="8"/><rect x="82" y="34" width="76" height="104" rx="4" fill="url(#gaWalnut)"/><rect x="88" y="40" width="64" height="92" rx="2" fill="#2b2b2e"/>` +
      `<text x="120" y="64" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#f3ede2">Coffee</text><path d="M98 72h44" stroke="#f3ede2" stroke-width="1.5" stroke-dasharray="3 3"/><text x="120" y="90" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#f2b632">Latte</text><text x="120" y="104" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#f3ede2">Flat white</text><text x="120" y="118" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#e2564a">Mocha</text>`);
    return svg(`<rect x="10" y="10" width="220" height="150" rx="10" fill="#1b1220"/><ellipse cx="120" cy="80" rx="110" ry="60" fill="url(#gaGlowP)"/><ellipse cx="96" cy="82" rx="60" ry="40" fill="url(#gaGlowT)"/>` +
      `<path d="M58 58q-14 0-14 14v16q0 14 14 14h18q14 0 14-14V72q0-14-14-14z" fill="none" stroke="#7af0db" stroke-width="5"/><path d="M90 66q16 0 16 14t-16 14" fill="none" stroke="#7af0db" stroke-width="5"/><path d="M54 52q4-8 0-14M66 52q4-8 0-14M78 52q4-8 0-14" fill="none" stroke="#7af0db" stroke-width="3" stroke-linecap="round"/>` +
      `<text x="166" y="94" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="34" fill="none" stroke="#ff6fb5" stroke-width="2.4">OPEN</text><text x="120" y="138" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="14" fill="#ffd56b">BARISTA CITY</text>`);
  }

  // inside tables and the patio (Dev build 138)
  function chairs(cx, y, col) { return [-1, 1].map(k => `<g transform="translate(${cx + k * 26},${y})"><rect x="-8" y="-4" width="16" height="6" rx="2" fill="${col}"/><rect x="${k > 0 ? 5 : -8}" y="-30" width="3" height="28" rx="1.5" fill="${col}"/><rect x="-7" y="2" width="2.4" height="16" fill="${col}"/><rect x="4.6" y="2" width="2.4" height="16" fill="${col}"/></g>`).join(''); }
  function table(cx, y, top, leg, w = 30) { return `<rect x="${cx - 2}" y="${y}" width="4" height="${F - y}" fill="${leg}"/><ellipse cx="${cx}" cy="${F}" rx="12" ry="3" fill="${leg}"/><ellipse cx="${cx}" cy="${y}" rx="${w}" ry="7" fill="${top}"/>`; }
  function tables(t) {
    if (t === 0) return ghost('No tables yet');
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="6" y="140" width="228" height="26" fill="url(#gaWalnut)"/>`;
    if (t >= 3) s += `<rect x="20" y="18" width="200" height="60" rx="4" fill="#bfe3f2" stroke="url(#gaWalnut)" stroke-width="6"/><path d="M120 18v60M20 48h200" stroke="url(#gaWalnut)" stroke-width="3"/>`;
    else s += `<rect x="150" y="22" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="155" y="27" width="46" height="34" fill="#f6dcb4"/><path d="M155 61q12-16 22-8t24-10v18z" fill="#c9653f"/>`;
    const xs = t === 1 ? [120] : t === 2 ? [72, 168] : [52, 120, 188];
    for (const x of xs) s += shadow(x, 34) + chairs(x, 132, '#6e3c26') + table(x, 116, 'url(#gaWalnut)', '#3a2116', t === 3 ? 22 : 30) + cup(x - 8, 114, 0.8) + cup(x + 9, 114, 0.8);
    return svg(s);
  }
  function patio(t) {
    if (t === 0) return ghost('No patio yet');
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#bfe3f2"/><circle cx="200" cy="34" r="14" fill="#ffd34d"/><rect x="6" y="132" width="228" height="34" fill="#c9c2b6"/>` + [30, 70, 110, 150, 190].map(x => `<path d="M${x} 132v34" stroke="#a69f93" stroke-width="1.5"/>`).join('');
    if (t >= 3) s += `<path d="M6 20h228v18H6z" fill="#2aa392"/>` + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${6 + i * 33} 38q16 12 33 0" fill="#1f7a6b"/>`).join('') + `<path d="M14 46q106 22 212 0" fill="none" stroke="#5a5a60" stroke-width="1"/>` + [30, 64, 98, 132, 166, 200].map((x, i) => `<circle cx="${x}" cy="${50 + Math.sin(i / 5 * Math.PI) * 9}" r="3.4" fill="#ffe08a"/>`).join('') + `<rect x="10" y="38" width="5" height="128" fill="#5a5a60"/><rect x="225" y="38" width="5" height="128" fill="#5a5a60"/>`;
    const xs = t === 1 ? [120] : t === 2 ? [72, 168] : [52, 120, 188];
    for (const x of xs) {
      if (t === 2) s += `<line x1="${x}" y1="58" x2="${x}" y2="116" stroke="#6e6e74" stroke-width="3"/><path d="M${x - 40} 64q40 -34 80 0z" fill="#e2564a"/><path d="M${x - 40} 64q10 -6 20 0q10 -6 20 0q10 -6 20 0q10 -6 20 0" fill="#fff" opacity=".4"/>`;
      s += shadow(x, 32) + chairs(x, 132, '#3f7d6e') + table(x, 116, '#e9e4da', '#5a5a60', t === 3 ? 22 : 28) + cup(x - 8, 114, 0.8) + cup(x + 9, 114, 0.8);
    }
    return svg(s);
  }

  // trainee helpers (Dev build 140): aprons with name tags on a hook rail (no characters drawn)
  function helpers(t) {
    if (t === 0) return ghost('No helpers yet');
    const cols = ['#2aa392', '#e2564a', '#f2b632'], names = ['TOTO', 'NING', 'JOJO'], xs = t === 1 ? [120] : t === 2 ? [80, 160] : [56, 120, 184];
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="18" y="30" width="204" height="10" rx="4" fill="url(#gaWalnut)"/>`;
    xs.forEach((x, i) => { const c = cols[i];
      s += `<circle cx="${x}" cy="35" r="4" fill="url(#gaChrome)"/><path d="M${x - 16} 52q16 -22 32 0" fill="none" stroke="${c}" stroke-width="4"/><path d="M${x - 24} 54h48l6 84q0 8 -8 8h-44q-8 0 -8 -8z" fill="${c}"/>` +
        `<path d="M${x - 24} 62q-16 6 -20 26M${x + 24} 62q16 6 20 26" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><rect x="${x - 15}" y="104" width="30" height="20" rx="4" fill="rgba(255,255,255,.3)"/>` +
        `<rect x="${x - 21}" y="70" width="42" height="16" rx="4" fill="#fbf6ec"/><text x="${x}" y="82" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#3a2116">${names[i]}</text>`; });
    return svg(s);
  }

  return { machine, grinder, dist, tamper, portafilter, scale, pitcher, thermo, counter, decor, lounge, tables, patio, helpers, tipjar, pastry, sign, spray, wdt, screen };
})();

// brand model and short boost tags for each tier (also used by the Upgrade collection page)
const GA_LOOK = {
  machine: [['Brevora Uno', ['1 group', '1 wand']], ['Brevora Duetto', ['2 groups', '2 wands', '+3% shots']], ['Brevora Leva', ['Lever pulls', '+6% shots', 'Faster shots']], ['Brevora Tre', ['3 groups', '+9% shots', 'Fastest steam']]],
  grinder: [['Molvane Cono', ['About 3 s', 'Dose may drift']], ['Molvane 83', ['About 2 s', 'Closer to 18 g']], ['Molvane Esatto', ['Exactly 18.0 g', 'Under 2 s']]],
  spray: [['Static grinder', ['Static', 'Light dose']], ['Rugiada Mist', ['Less static', 'Fuller dose']], ['Rugiada Vetro', ['Almost no static', 'No clumps']], ['Rugiada Auto', ['No static', 'No step', 'Every grind']]],
  wdt: [['Clumpy bed', ['Clumps stay']], ['Livello Ago', ['4 needles', 'Fewer channeled shots']], ['Livello Ago Fino', ['10 fine needles', 'No clumps', 'Faster']], ['Livello Orbita', ['Spinning needles', '0.5 s', 'Perfect bed']]],
  dist: [['Your finger', ['Uneven top']], ['Livello Palmo', ['Flat top', 'Faster tamp']]],
  screen: [['Bare puck', ['Water hits one spot']], ['Rete 1.0', ['Less channeling', 'Steadier time', '+1% shots']], ['Rete Sinter', ['Rare channeling', 'Very steady', '+2% shots']], ['Rete Magnete', ['In the group', 'No step', '+3% shots']]],
  tamper: [['Pressa 58', ['12 to 18 kg']], ['Pressa Click', ['Always 15 kg']]],
  portafilter: [['Brevora spouted', ['Classic']], ['Nudo bottomless', ['+3% shots', 'Spots channeling']]],
  scale: [['Drip-tray scale', ['±2 g']], ['Grammo Timer', ['±1 g', 'Shot timer']], ['Grammo Auto', ['Auto-stop', 'Exact yield']]],
  pitcher: [['Cignetta 350', ['Simple art']], ['Cignetta Punta', ['Finer lines']], ['Cignetta Gara 600', ['Best art', '2 pitchers']]],
  thermo: [['Your hand', ['A few degrees off']], ['Termo Clip', ['±2 °C', 'Milk keeps longer']], ['Brevora AutoSteam', ['Perfect temp', 'Milk keeps 2×']]],
  counter: [['Marble bar · 3', ['3 guests']], ['Marble bar · 4', ['+1 guest']], ['Marble bar · 5', ['+2 guests']], ['Marble bar · 6', ['+3 guests']]],
  decor: [['Bare walls', ['No bonus']], ['Hanging plants', ['Guests wait +10%']], ['Art wall', ['Guests wait +20%']], ['Velvet lounge', ['Guests wait +30%']]],
  lounge: [['Empty corner', ['Full counter: guests walk past']], ['Reading nook', ['2 seats', 'Magazines: +30% patience']], ['Game corner', ['3 seats', 'Board game: 20 s no waiting']], ['Selfie lounge', ['4 seats', 'Selfie wall: +15%, +1 fame']]],
  tables: [['Bare floor', ['Everything to go']], ['Corner table', ['2 seats', 'Table tips']], ['Café pair', ['4 seats', 'More guests come in']], ['Window dining room', ['6 seats', 'Up to 40% more guests']]],
  patio: [['Plain sidewalk', ['No outside seats']], ['Bistro table', ['2 seats outside', 'Seen from the street', 'Closed in rain']], ['Umbrella patio', ['4 seats outside', 'Open in rain']], ['Covered terrace', ['6 seats outside', 'Any weather', 'Tips +50%']]],
  helpers: [['Just you', ['Every drink and chore']], ['Toto, trainee', ['1 helper', 'Cups, syrup, simple drinks', 'Clears tables']], ['Toto and Ning', ['2 helpers', 'Two orders at once']], ['Toto, Ning and Jojo', ['3 helpers', 'A calm bar']]],
  tipjar: [['No tip jar', ['No tips']], ['Grazie jar', ['+20% tips']]],
  pastry: [['No pastries', ['No bonus']], ['Forno case', ['+2 coins a guest']]],
  sign: [['Chalk board', ['No bonus']], ['Neon sign', ['+20% guests']]]
};
// the upgraded machines (early access, build 83): speed and quality on every card
const GA_MACH_NEW = [['Brevora Uno', ['1 group', 'Steam 7 s', 'Shot 9.5 s']], ['Brevora Duetto', ['2 groups', 'Steam 5.8 s', 'Shot 8.2 s', 'Steadier milk', '+3% shots']], ['Brevora Leva', ['Lever pulls', 'Steam 4.8 s', 'Shot 7 s', 'Steadier still', '+6% shots']], ['Brevora Tre', ['3 groups', 'Steam 4 s', 'Shot 6 s', 'Smart screens', 'Most consistent', '+9% shots']]];
const gaL = id => id === 'machine' && machNew() ? GA_MACH_NEW : GA_LOOK[id];
const tierText = (id, k) => { const t = GEAR_BY[id].tiers[k]; return id === 'machine' && machNew() && t.textNew ? t.textNew : t.text; };
// the drawing of one tier, with the shine class for upgraded and top tiers
function gaPic(id, t, big) {
  const g = GEAR_BY[id], p = t / (g.tiers.length - 1), sh = t === 0 ? 0 : p >= 1 ? 2 : p >= 0.5 ? 1 : 0;
  const sp = sh === 2 ? [0, 1, 2].map(k => `<i class="gaSp" style="left:${14 + k * 31}%;top:${14 + (k * 29) % 50}%;animation-delay:${k * 0.8}s"></i>`).join('') : '';
  return `<div class="gaPic${big ? ' big' : ''}${sh ? ' gaSh' + sh : ''}">${t > 0 && t === g.tiers.length - 1 ? '<span class="gaTop">Top tier</span>' : ''}${GA[id](t)}${sp}</div>`;
}
(function () { const d = document.createElement('div'); d.innerHTML = GA_DEFS; document.body.appendChild(d.firstChild); })();

// =====================================================================
// The bar, hands on. The whole bar on one screen: grinder, machine, wands
// on top, your counter below, add-ins in pop-up drawers. Drag items, or
// tap one to pick it up and tap where it goes.
// =====================================================================
const VW = 400, WH = 560, VY0 = 0;
const groupXs = () => ({ 1: [228], 2: [202, 258], 3: [190, 236, 282] }[groupCount()]);
const waterX = () => ({ 1: 300, 2: 314, 3: 322 }[groupCount()]);
const wandXs = () => wandCount() === 2 ? [358, 388] : [370];
const pitcherCount = () => Math.max(wandCount(), tier('pitcher') >= 2 ? 2 : 1);
const GRIND = [52, 200], TAMP = [122, 228], TRAY_Y = 224, GROUP_Y = 146, BREW_Y = 104;
const slotN = () => Math.min(6, capacity()), slotXs = () => { const n = slotN(), w = 400 / n; return Array.from({ length: n }, (_, i) => w * i + w / 2); }, SLOT_Y = 440;
const stackX = i => 34 + i * 66.4, STACK_Y = 304;
const unlockedSyrups = () => Object.keys(SYRUPS).filter(k => SYRUPS[k].lvl <= S.lvl);
const unlockedTops = () => Object.keys(TOPPINGS).filter(k => TOPPINGS[k].lvl <= S.lvl);
const unlockedMilks = () => Object.keys(MILKS).filter(k => k === 'whole' || k === 'skim' || (k === 'half' ? S.lvl >= 9 : S.lvl >= 2));
const restX = i => pitcherCount() === 1 ? 344 : [320, 370][i], REST_Y = 552;
const KNOCK = [50, 238], DIST = [130, 138];
// prep tools (build 126): spray stands under the grinder, WDT and distributor share the wall shelf, the puck screen hangs on a hook
const SPRAY = [14, 214], SCREEN_P = [165, 182];
const wdtX = () => tier('dist') ? 115 : 130, distX = () => tier('wdt') ? 143 : 130;
const prepTool = it => it === 'spray' || it === 'wdt' || it === 'dist' || it === 'screen';
// where a prep tool can go right now: spray onto the grinder, WDT and distributor onto a dosed puck, screen onto a tamped puck
function prepSpot(it) {
  if (it === 'spray') return !W.mist && !W.pfs.some(p => p.job && p.job.k === 'grind') ? 'grinder' : null;
  const p = pfAt({ k: 'tamp' }); if (!p || p.job) return null; const pr = p.prep || {};
  if (it === 'wdt' && p.st === 'dosed' && !pr.wdt) return 'pf:' + p.id;
  if (it === 'dist' && p.st === 'dosed' && !pr.lev) return 'pf:' + p.id;
  if (it === 'screen' && p.st === 'tamped' && !pr.screen) return 'pf:' + p.id;
  return null;
}
const PREP_WHY = { spray: 'Mist the beans before you grind: drag the spray onto the grinder', wdt: 'Put the dosed portafilter on the tamp mat, then stir it with the WDT tool', dist: 'Put the dosed portafilter on the tamp mat, then level it', screen: 'Tamp the coffee first, then lay the puck screen on it' };
const DRAWERS = [
  { k: 'milk', name: 'Milk', x: 39, items: () => unlockedMilks().map(k => 'milk:' + k), icon: (x, y) => `<path d="M${x - 10} ${y + 10} v-20 l5 -7 h10 l5 7 v20z" fill="#fbf7ef" stroke="#b9ad98"/><rect x="${x - 10}" y="${y - 6}" width="20" height="7" fill="#2aa392"/>` },
  { k: 'syr', name: 'Syrups', x: 113, items: () => unlockedSyrups().map(k => 'syr:' + k), icon: (x, y) => `<rect x="${x - 9}" y="${y - 8}" width="18" height="20" rx="4" fill="#c9822f"/><rect x="${x - 2}" y="${y - 16}" width="4" height="8" fill="#ccc"/><rect x="${x - 2}" y="${y - 18}" width="10" height="3" fill="#ccc"/>` },
  { k: 'top', name: 'Toppings', x: 187, items: () => unlockedTops().map(k => 'top:' + k), icon: (x, y) => `<rect x="${x - 9}" y="${y - 8}" width="18" height="20" rx="5" fill="#e8e8ee"/><rect x="${x - 9}" y="${y - 13}" width="18" height="7" rx="3" fill="#a0522d"/>` },
  { k: 'extra', name: 'Extras', x: 261, items: () => ['ice', 'whip'].concat(S.lvl >= 11 ? ['icecream'] : []), icon: (x, y) => `<rect x="${x - 11}" y="${y - 6}" width="10" height="10" rx="2" fill="#dff1f7"/><rect x="${x + 1}" y="${y - 10}" width="10" height="10" rx="2" fill="#dff1f7"/><rect x="${x - 4}" y="${y + 3}" width="10" height="10" rx="2" fill="#dff1f7"/>` },
];
const drawerOf = it => { const k = it.split(':')[0]; return k === 'milk' ? 'milk' : k === 'syr' ? 'syr' : k === 'top' ? 'top' : ['ice', 'whip', 'icecream'].includes(k) ? 'extra' : null; };
let drawer = null;
function drawerCells(dk) {
  const d = DRAWERS.find(x => x.k === dk), items = d.items(), n = items.length, cols = n <= 3 ? n : n <= 6 ? 3 : 5, rows = Math.ceil(n / cols);
  const cw = 380 / cols, ch = Math.min(124, 194 / rows);
  return items.map((it, i) => ({ it, x: 10 + cw * (i % cols) + cw / 2, y: 54 + ch * Math.floor(i / cols) + ch * 0.66, cw, ch }));
}
const SHORTLBL = { cocoa: ['Cocoa', 'powder'], cinnamon: ['Cinnamon'], nutmeg: ['Nutmeg'], drizzle: ['Caramel', 'drizzle'], shavings: ['Choc', 'shavings'],
  vanilla: ['Vanilla'], caramel: ['Caramel'], hazelnut: ['Hazelnut'], lavender: ['Lavender'], brownsugar: ['Brown', 'sugar'], pumpkin: ['Pumpkin', 'spice'],
  choc: ['Chocolate', 'sauce'], white: ['White', 'chocolate'], condensed: ['Condensed', 'milk'], 'Half &amp; half': ['Half &amp;', 'half'], 'Whipped cream': ['Whipped', 'cream'] };
function itemLabel(k, x, y) { const L = SHORTLBL[k] || [k]; return L.map((w, j) => `<text class="ilbl" x="${x}" y="${y + j * 14}" text-anchor="middle">${w}</text>`).join(''); }

// ---------------- World ----------------
const W = { pfs: [], cups: [], pits: [], sel: null, nid: 1 };
function resetWorld() {
  stopAllJobs(); if (typeof closeMachine === 'function' && machOpen) closeMachine();
  W.pfs = groupXs().map((x, i) => ({ id: 'p' + i, loc: { k: 'group', i }, st: 'empty', job: null, prep: null }));
  W.cups = []; W.sel = null; picked = null; W.grpShot = []; W.mist = false; W.mess = 0;
  W.pits = Array.from({ length: pitcherCount() }, (_, i) => ({ id: 'm' + i, loc: { k: 'rest', i }, milk: null, job: null }));
  W.station = 'hot'; W.fj = { milk: null, job: null };   // the cold bar (cold.js): which bar you see, and the milk frother's jug
}
const cupById = id => W.cups.find(c => c.id === id);
const pfById = id => W.pfs.find(p => p.id === id);
const pitById = id => W.pits.find(p => p.id === id);
const pfAt = k => W.pfs.find(p => p.loc.k === k.k && (k.i == null || p.loc.i === k.i));
const cupAt = (k, i) => W.cups.find(c => c.loc.k === k && (i == null || c.loc.i === i));
const pitAt = (k, i) => W.pits.find(p => p.loc.k === k && p.loc.i === i);
const orderOf = c => c && G.guests.find(g => g.id === c.forId && g.state === 'waiting');
const cupFor = g => W.cups.find(c => c.forId === g.id);
function allJobs() { const a = []; for (const o of [...W.pfs, ...W.cups, ...W.pits]) if (o.job) a.push(o); return a; }
function stopAllJobs() { for (const o of [...W.pfs, ...W.cups, ...W.pits, ...(W.fj ? [W.fj] : [])]) { if (o.job && o.job.h) o.job.h.stop(); o.job = null; } }
function pfPos(p) {
  const L = p.loc;
  if (L.k === 'group') return [groupXs()[L.i], GROUP_Y + 10];
  if (L.k === 'grinder') return GRIND;
  if (L.k === 'tamp') return [TAMP[0], TAMP[1] - 6];
  return [0, 0];
}
function cupPos(c) {
  const L = c.loc;
  if (L.k === 'slot') return [slotXs()[L.i], SLOT_Y];
  if (L.k === 'tray') return [groupXs()[L.i], TRAY_Y];
  if (L.k === 'water') return [waterX(), TRAY_Y];
  if (L.k === 'blend') return [BLEND[0], BLEND[1] - 36];
  return [0, 0];
}
const cupW = c => c.loc.k === 'blend' ? 46 : c.loc.k === 'slot' ? [66, 66, 66, 66, 66, 58, 52][slotN()] : groupCount() === 3 ? 36 : 42;
function pitPos(p) { return p.loc.k === 'wand' ? [wandXs()[p.loc.i], 224] : [restX(p.loc.i), REST_Y]; }
const pitScale = p => p.loc.k === 'wand' ? (wandCount() === 2 ? 0.64 : 0.92) : 1.1;
const pfScale = p => p.loc.k === 'group' && groupCount() === 3 ? 1.1 : 1.3;

// ---------------- Drawing helpers ----------------
const cupCache = new Map();
function cupStr(d) {
  const key = JSON.stringify([d.cup, d.layers.map(l => [l.color, Math.round(l.ml / 4)]), d.milk && [d.milk.foam | 0, d.milk.cold], d.toppings, d.whip, d.ice, d.art && d.art.pattern, d.blended]);
  let s = cupCache.get(key);
  if (!s) { s = cupSVG(d.cup, d); cupCache.set(key, s); if (cupCache.size > 300) cupCache.delete(cupCache.keys().next().value); }
  return s;
}
function drawCup(d, x, bottom, w) {
  return cupStr(d).replace('<svg viewBox="0 0 64 72">', `<svg x="${(x - w / 2).toFixed(1)}" y="${(bottom - w * 68 / 64).toFixed(1)}" width="${w}" height="${(w * 72 / 64).toFixed(1)}" viewBox="0 0 64 72">`);
}
function miniCup(d, x, y, w) { return d && d.cup ? drawCup(d, x, y + w * 68 / 64, w) : ''; }
function pfSVG(p, x, y, sc = 1.35) {
  const bed = { empty: '', dosing: `<ellipse cx="0" cy="-1" rx="${7 * Math.min(1, (p.job ? p.job.t / p.job.dur : 1))}" ry="3" fill="#5a3320"/>`,
    dosed: '<path d="M-11 0 q11 -9 22 0z" fill="#5a3320"/><circle cx="-3" cy="-3" r="1" fill="#3a2116"/><circle cx="4" cy="-2" r="1" fill="#3a2116"/>',
    tamped: '<ellipse cx="0" cy="0" rx="11" ry="2.6" fill="#4a2a17"/>', used: '<ellipse cx="0" cy="0" rx="11" ry="2.6" fill="#2a1a10"/><circle cx="-4" cy="-.5" r="1" fill="#6b4a35"/>' }[p.job && p.job.k === 'grind' ? 'dosing' : p.st] || '';
  const scr = p.prep && p.prep.screen && (p.st === 'tamped' || p.st === 'used') ? pmScreenFlat(p.st === 'used', p.prep.screen) : '';
  const hole = p.st === 'used' && p.chan && !scr ? '<path d="M1 -1.2 l2.5 1 l-1.5 1.2" stroke="#d9a36a" stroke-width=".9" fill="none"/><circle cx="2.5" cy="-.2" r="1.1" fill="#120a06"/>' : '';
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc})"><rect x="12" y="-2" width="30" height="7" rx="3.5" fill="${tier('portafilter') ? 'url(#pmWalnut)' : '#1d1816'}"/><rect x="38" y="-2.5" width="6" height="8" rx="3" fill="${tier('portafilter') ? 'url(#pmGold)' : '#1a1a1a'}"/><rect x="11" y="-1" width="4" height="5" fill="url(#pmChromeV)"/>
    ${tier('portafilter') ? '<path d="M-14 -2 h28 v4 q0 6 -6 7 h-16 q-6 -1 -6 -7z" fill="none" stroke="url(#pmChromeV)" stroke-width="2.4"/><path d="M-10 4 q10 6 20 0" fill="#c9a07a" stroke="#8a6a4a" stroke-width=".8"/>' : '<path d="M-14 -2 h28 v4 q0 6 -6 7 h-16 q-6 -1 -6 -7z" fill="url(#pmSteel)" stroke="#7d868e" stroke-width="1"/><path d="M-5 9 l-1.5 5 M5 9 l1.5 5" stroke="url(#pmChromeV)" stroke-width="3" stroke-linecap="round"/>'}<ellipse cx="0" cy="-2" rx="13" ry="3.4" fill="url(#pmChrome)"/>${bed}${hole}${scr}${tier('portafilter') ? pmGlint(-12, -4, p.id * 0.9, .6) : ''}</g>`;
}
function pitcherSVG(p, x, y, sc = 1, tilt = 0) {
  const m = p.milk, h = m ? clamp(m.ml / 350, 0.2, 1) * 26 : 0, fh = m && !m.cold ? h * (m.foam || 0) / 100 : 0;
  const col = m ? MILKS[m.type].color : '#fff', id = 'pc' + p.id, pt = tier('pitcher'), body = pmPitcherFill(), edge = pmPitcherEdge(), th = tier('thermo');
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc}) rotate(${tilt})"><clipPath id="${id}"><path d="M-14 -38 h28 l3 36 h-34z"/></clipPath>
    <path d="${pt ? 'M-16 -40 h32 l9 -6 l-6 10 l2 33 q0 3 -3 3 h-32 q-3 0 -3 -3z' : 'M-16 -40 h32 l5 -3 l-3 7 l3 34 q0 3 -3 3 h-32 q-3 0 -3 -3z'}" fill="${body}" stroke="${edge}" stroke-width="1.5"/>
    <path d="M-16 -32 q-11 3 -9 14 q1 8 9 9" stroke="${edge}" stroke-width="3.5" fill="none"/>
    <g clip-path="url(#${id})"><rect x="-20" y="${-2 - h}" width="40" height="${h}" fill="${col}"/><rect x="-20" y="${-2 - h - fh}" width="40" height="${fh}" fill="#fffdf8"/></g>
    <path d="M-13 -38 l2 34" stroke="#fff" stroke-opacity="${pt === 1 ? .18 : .45}" stroke-width="3" stroke-linecap="round"/>
    ${th === 1 ? '<path d="M9 -44 v-8" stroke="url(#pmChromeV)" stroke-width="2.2"/><circle cx="9" cy="-56" r="6" fill="url(#pmChrome)"/><circle cx="9" cy="-56" r="4.4" fill="#fbf6ec"/><path d="M9 -56 l2.5 -2.5" stroke="#e2564a" stroke-width="1.3"/>' : ''}
    ${pt === 2 ? pmGlint(14, -40, p.id * 1.3, .9) : ''}
    ${m ? `<text y="-16" text-anchor="middle" font-size="8" font-weight="800" fill="#3a2116" opacity=".8">${MILKS[m.type].name.split(' ')[0].replace('Half', 'H&amp;H')}</text>` : ''}</g>`;
}
function ring(x, y, p, col, r = 9) { const c = 2 * Math.PI * r; return `<g transform="translate(${x},${y})"><circle r="${r + 3}" fill="#fbf4e6"/><circle r="${r}" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="3.5"/><circle r="${r}" fill="none" stroke="${col}" stroke-width="3.5" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90)"/></g>`; }
const SHORT = { latte: 'Latte', conpanna: 'Con panna', caramelmac: 'Caramel mac', piccolo: 'Piccolo', spanish: 'Spanish latte', breve: 'Breve', mocha: 'Mocha', whitemocha: 'White mocha', icedlatte: 'Iced latte', icedcap: 'Iced cappuccino', cfcoldbrew: 'Foam cold brew', icedspanish: 'Iced Spanish', longblack: 'Long black', flatwhite: 'Flat white' };
const shortName = s => SHORT[s.id] || s.name;

// ---------------- Static scene ----------------
function bgSVG() {
  const dec = tier('decor'), t = tier('machine');
  const body = ['#c74a3d', '#d0d4d8', '#e9e2d4', '#26262a'][t], trim = ['#8f2f26', '#9aa0a6', '#b08a4a', '#c98a4b'][t];
  const gcol = ['#2b2b2e', '#c8ccd0', '#e2564a'][tier('grinder')];
  let s = `<defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5634"/><stop offset="1" stop-color="#5c3520"/></linearGradient>
    <linearGradient id="wood2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a44"/><stop offset="1" stop-color="#7a4a2c"/></linearGradient>
    <pattern id="tiles" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#f3ede2"/><path d="M0 9.5h20M10 0v10" stroke="#d9cfbf" stroke-width=".9"/></pattern>${PM_DEFS}</defs>
    <rect x="-400" y="-200" width="1200" height="1000" fill="#5c3520"/>
    <rect width="${VW}" height="232" fill="url(#tiles)"/>
`;
  if (station() === 'cold') s += coldBg(); else {
  // grinder
  s += `<g data-it="grinder"><rect x="4" y="4" width="96" height="206" fill="transparent"/>${pmGrinder()}</g>`;
  // wall between grinder and machine: neon sign, art (decor 2+)
  if (tier('sign')) s += pmNeon();
  if (dec >= 2) s += pmWallArt();
  // little wall shelf for the distribution tool
  if (tier('wdt') || tier('dist')) { const both = tier('wdt') && tier('dist');
    s += `<rect x="${both ? 101 : DIST[0] - 24}" y="${DIST[1]}" width="${both ? 56 : 48}" height="5" rx="2" fill="url(#pmWalnut)"/>`;
    if (tier('wdt')) s += `<text x="${wdtX()}" y="${DIST[1] + 15}" text-anchor="middle" font-size="${both ? 9.5 : 11}" font-weight="800" fill="#7a5a3a">WDT</text>`;
    if (tier('dist')) s += `<text x="${distX()}" y="${DIST[1] + 15}" text-anchor="middle" font-size="${both ? 9.5 : 11}" font-weight="800" fill="#7a5a3a">Level</text>`; }
  if (autoMist()) s += pmAutoMist();
  if (tier('screen') && !autoScreen()) s += `<path d="M${SCREEN_P[0] - 4} ${SCREEN_P[1] - 20} h8 v3 h-3 v5 h-2 v-5 h-3z" fill="url(#pmChromeV)"/><text x="${SCREEN_P[0]}" y="${SCREEN_P[1] + 25}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#7a5a3a">Screen</text>`;
  if (tier('spray') && !autoMist()) s += `<ellipse cx="${SPRAY[0]}" cy="${SPRAY[1] + 1}" rx="11" ry="2.5" fill="rgba(0,0,0,.18)"/>`;
  // machine
  const gx = groupXs();
  s += pmMachine(gx);
  if (autoScreen()) s += pmGroupScreens(gx);
  // back counter
  s += `<rect y="230" width="${VW}" height="24" fill="url(#wood2)"/><rect y="228" width="${VW}" height="4" fill="#c08a5c"/>
    <rect x="${TAMP[0] - 24}" y="${TAMP[1] + 2}" width="48" height="10" rx="4" fill="url(#pmOnyx)"/>`;
  s += `<g data-it="knock"><rect x="4" y="216" width="90" height="40" fill="transparent"/><rect x="14" y="230" width="72" height="22" rx="5" fill="#1f1f22"/><rect x="20" y="234" width="60" height="5" fill="#555"/><text class="lbl2" x="50" y="249" text-anchor="middle" fill="#ddd">Knock box</text></g>`;
  s += `<text class="lbl2" x="${TAMP[0]}" y="250" text-anchor="middle">Tamp</text><text class="lbl2" x="${waterX()}" y="250" text-anchor="middle">Water</text><text class="lbl2" x="${wandXs().length > 1 ? 374 : wandXs()[0]}" y="250" text-anchor="middle">Steam</text>`;
  }
  // front counter
  s += `<rect y="254" width="${VW}" height="${WH - 254}" fill="url(#wood)"/><rect y="254" width="${VW}" height="2" fill="#3a2116"/>
    <rect y="338" width="${VW}" height="128" fill="rgba(0,0,0,.14)"/><rect y="470" width="${VW}" height="2" fill="rgba(255,255,255,.08)"/>${pmCounterBand()}`;
  CUP_ORDER.forEach((k, i) => { const x = stackX(i), d = newDrink(); d.cup = k;
    s += `<g data-it="stack:${k}"><rect x="${x - 33}" y="258" width="66" height="80" fill="transparent"/>${drawCup(d, x, STACK_Y + 6, 46)}${drawCup(d, x, STACK_Y, 46)}${drawCup(d, x, STACK_Y - 6, 46)}
      <text class="ilbl ilbls" x="${x}" y="${STACK_Y + 24}" text-anchor="middle">${CUPS[k].name.replace('Gibraltar glass', 'Gibraltar').replace('Cappuccino cup', 'Cappuccino').replace('Tulip cup', 'Tulip').replace('Latte mug', 'Latte mug').replace('Iced glass', 'Iced glass')}</text></g>`; });
  const srx = Math.min(42, 200 / slotN() - 8); slotXs().forEach(x => { s += `<ellipse cx="${x}" cy="${SLOT_Y}" rx="${srx}" ry="10" fill="${pmSlotFill()}"/><ellipse cx="${x}" cy="${SLOT_Y}" rx="${srx}" ry="10" fill="none" stroke="${pmSlotStroke()}" stroke-width="1.5" stroke-dasharray="5 4"/>`; });
  // drawers: milk, syrups, toppings, extras
  for (const d of DRAWERS) s += `<g data-it="drawer:${d.k}"><rect x="${d.x - 35}" y="478" width="70" height="78" rx="12" fill="#3a2116" stroke="#a87a52" stroke-width="2"/><g transform="translate(${d.x},510) scale(1.5) translate(${-d.x},-510)">${d.icon(d.x, 510)}</g><text class="ilbl" x="${d.x}" y="548" text-anchor="middle">${d.name}</text></g>`;
  for (let i = 0; i < pitcherCount(); i++) s += `<ellipse cx="${restX(i)}" cy="${REST_Y}" rx="22" ry="5" fill="rgba(0,0,0,.3)"/>`;
  return s;
}

// ---------------- Guests strip (always on top) ----------------
const GH = 66;
function guestXs() { const n = capacity(), w = 400 / n; return Array.from({ length: 6 }, (_, i) => w * (i % n) + w / 2); }
function liveGuests() {
  const el = $('gstrip'); if (!el) return;
  const gx = guestXs(), over = drag && drag.overGuest, n = capacity(), bw = Math.min(84, 392 / n - 4);
  const dec = tier('decor');
  let s = `<rect width="400" height="${GH}" fill="#e7cfaa"/>`;
  if (dec >= 3) s += `<rect x="40" y="32" width="320" height="28" rx="12" fill="url(#pmVelvet)"/><rect x="40" y="26" width="320" height="12" rx="6" fill="#1f7a6b"/>${[90, 150, 210, 270, 330].map(x => `<circle cx="${x}" cy="31" r="1.6" fill="#0f4a41"/>`).join('')}<rect x="38" y="${GH - 9}" width="5" height="4" fill="url(#pmGold)"/><rect x="357" y="${GH - 9}" width="5" height="4" fill="url(#pmGold)"/>`;
  if (dec >= 1) s += [10, tier("tipjar") ? 356 : 390].map(x => `<path d="M${x} 0 v8" stroke="url(#pmGold)" stroke-width="1.5"/><path d="M${x - 7} 8 h14 l-2 8 h-10z" fill="#c9653f"/><rect x="${x - 7}" y="8" width="14" height="2" fill="url(#pmGold)"/>${[-5, -1, 3, 6].map((o, i) => `<path d="M${x + o} 15 q${i % 2 ? 4 : -4} 10 ${i % 2 ? 1 : -2} ${14 + i * 4}" stroke="#3f9a5a" stroke-width="2.2" stroke-linecap="round" fill="none"/>`).join('')}`).join('');
  s += `<rect y="${GH - 5}" width="400" height="5" fill="#b47c52"/>`;
  if (tier('pastry')) s += `<rect x="1" y="${GH - 7}" width="32" height="3" fill="url(#pmWalnut)"/><path d="M2 ${GH - 7}V${GH - 22}q0-5 5-5h20q5 0 5 5V${GH - 7}z" fill="url(#pmGlass)" stroke="url(#pmChrome)" stroke-width="1.4"/><rect x="3" y="${GH - 16}" width="28" height="1.2" fill="url(#pmChrome)"/><path d="M6 ${GH - 18} q5 -6 10 0z" fill="#e0a14c"/><path d="M18 ${GH - 18} q5 -6 10 0z" fill="#e0a14c"/><circle cx="10" cy="${GH - 10.5}" r="3.4" fill="#7a4a2c"/><circle cx="20" cy="${GH - 10.5}" r="3.4" fill="#e2564a"/><rect x="25" y="${GH - 13}" width="5" height="5" fill="#f2d08a"/>`;
  if (tier('tipjar')) { const n = Math.min(6, Math.floor((G.res && G.res.tips || 0) / 4)); s += `<path d="M376 ${GH - 28} h18 v20 q0 3 -3 3 h-12 q-3 0 -3 -3z" fill="url(#pmGlass)" stroke="#b9c2c9" stroke-width="1.2"/><rect x="375" y="${GH - 30}" width="20" height="3" rx="1" fill="url(#pmChrome)"/>${Array.from({ length: n }, (_, i) => `<ellipse cx="${380 + (i % 3) * 5}" cy="${GH - 10 - Math.floor(i / 3) * 4}" rx="3" ry="1.6" fill="url(#pmGold)" stroke="#9c6a1c" stroke-width=".5"/>`).join('')}<rect x="378" y="${GH - 24}" width="14" height="7" rx="1.5" fill="#fbf6ec"/><text x="385" y="${GH - 18.6}" text-anchor="middle" font-size="5" font-weight="800" fill="#c74a3d">Grazie</text>`; }
  if (!G.guests.some(g => g.state !== 'leaving')) s += `<text x="200" y="${GH / 2 + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#8a6a4a">${G.running ? 'Guests line up here' : ''}</text>`;
  const hint = curHint && curHint.show && curHint.to && curHint.to.startsWith('guest:') ? +curHint.to.split(':')[1] : null;
  for (const g of G.guests) {
    const x = g.state === 'walking' ? -40 + Math.min(1, (G.t - g.bornAt) / 0.9) * (gx[g.slot] + 40) : g.state === 'leaving' ? gx[g.slot] + Math.min(1, (G.t - g.leftAt) / 0.9) * 460 : gx[g.slot];
    const f = clamp(g.patience / g.maxP, 0, 1), mood = g.state === 'leaving' ? g.mood : f > 0.5 ? 2 : f > 0.25 ? 1 : 0, col = f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a';
    const lzOver = lzDrag && lzDrag.moved && lzDrag.over && lzDrag.over.g === g;
    const hi = over === g.id || lzOver || hint === g.id || ((picked && picked.it.startsWith('cup:') || lzPick) && g.state === 'waiting');
    s += `<g data-g="${g.id}" transform="translate(${x.toFixed(1)},0)">${hi ? `<rect class="${over === g.id || lzOver ? 'gover' : 'gtarget'}" x="${-bw / 2 - 2}" y="1" width="${bw + 4}" height="${GH - 3}" rx="10"/>` : ''}
      ${g.star && typeof starFace === 'function' ? starFace(g, GH) : `<g transform="translate(0,${GH + 2}) scale(0.55)">${person(g.look, { sit: true, mood })}</g>`}`;
    if (g.state === 'waiting') s += `<g transform="translate(0,14)"><rect x="${-bw / 2}" y="-11" width="${bw}" height="24" rx="8" fill="#fff" stroke="${g.id === G.focusId ? '#2aa392' : '#3a2116'}" stroke-width="${g.id === G.focusId ? 2.5 : 1.3}"/>
        <text x="0" y="3" text-anchor="middle" font-size="${bw < 70 ? 10 : 11}" font-weight="800" fill="#3a2116"${shortName(g.spec).length * (bw < 70 ? 5.7 : 6.3) > bw - 8 ? ` textLength="${bw - 8}" lengthAdjust="spacingAndGlyphs"` : ''}>${shortName(g.spec)}</text>
        <rect x="${-bw / 2 + 5}" y="9" width="${bw - 10}" height="3" rx="1.5" fill="#e6dccb"/><rect x="${-bw / 2 + 5}" y="9" width="${((bw - 10) * f).toFixed(1)}" height="3" rx="1.5" fill="${col}"/>
        ${g.spec.mods.length ? `<circle cx="${bw / 2 - 2}" cy="-9" r="6" fill="#f2b632"/><text x="${bw / 2 - 2}" y="-5.5" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">+</text>` : ''}</g>`;
    if (g.state === 'waiting') s += tagBadge(g, bw) + lzBadge(g, bw) + tbMark(g, bw) + hpMark(g, bw);
    s += '</g>';
  }
  G.gfloats = (G.gfloats || []).filter(o => G.t - o.t0 < 1.4);
  for (const o of G.gfloats) { const t = G.t - o.t0; s += `<text x="${guestXs()[o.slot]}" y="${Math.min(GH - 6, o.y * 0.6) - t * 14}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="${o.size}" fill="${o.color}" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - t, 0, 1)}">${o.text}</text>`; }
  const tt = tbTop(), lt = lzTop(), top = tt + lt, H = GH + top;   // tables row (tables.js), waiting area (lounge.js), counter
  if (el._h !== H) { el.setAttribute('viewBox', `0 0 400 ${H}`); el.classList.toggle('lzOn', !!top); el.classList.toggle('tbOn', !!tt && !!lt); el._h = H; }
  el.innerHTML = top ? (tt ? tbSVG() : '') + (lt ? `<g transform="translate(0,${tt})">${lzSVG()}</g>` : '') + `<g transform="translate(0,${top})">${s}</g>` : s;
}
function addGFloat(slot, y, text, color = '#f2b632', size = 16) { (G.gfloats = G.gfloats || []).push({ slot, y, text, color, size, t0: G.t }); }
function guestAtClient(cx, cy) {
  const el = $('gstrip'); if (!el) return null;
  const p = lzPt(cx, cy); if (!p || p.y < lzTop() - 4) return null;
  const x = p.x, gx = guestXs();
  let best = null, bd = 60;
  for (const g of G.guests) if (g.state === 'waiting') { const d = Math.abs(gx[g.slot] - x); if (d < bd) { bd = d; best = g; } }
  return best;
}

// ---------------- Camera: the whole bar always fits ----------------
const cam = { y: 0, target: 0, h: WH };
function camMax() { return 0; }
function setCam() {}
function camShow() {}
function tickCam() { if (!tickCam.set) { const svg = $('room'); if (svg) { svg.setAttribute('viewBox', `0 ${VY0} ${VW} ${WH - VY0}`); tickCam.set = true; } } }

// ---------------- Dynamic scene ----------------
function renderScene() {
  $('scene').innerHTML = `<svg id="gstrip" viewBox="0 0 400 ${GH}" preserveAspectRatio="xMidYMid meet"></svg>
    <div id="sceneWrap"><svg id="room" viewBox="0 ${VY0} ${VW} ${WH - VY0}" preserveAspectRatio="xMidYMid meet"><g id="bg">${bgSVG()}</g><g id="dyn"></g><g id="dragL" pointer-events="none"></g></svg></div>`;
  const svg = $('room');
  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerup', onUp);
  svg.addEventListener('pointercancel', onCancel);
  $('gstrip').addEventListener('pointerdown', onGuestTap);
  svg.addEventListener('pointerdown', () => { if (lzPick) { lzPick = null; liveGuests(); } }, true);   // a tap on the bar drops a held waiting-area item
  tickCam.set = false; tickCam(0);
  liveScene(); liveGuests();
}
let curHint = null;
function liveScene() {
  const dyn = $('dyn'); if (!dyn) return;
  const h0 = curHint && curHint.show ? curHint : null;
  const dragging = drag && drag.moved ? drag.it : null, holding = dragging || (picked && picked.it), hide = id => dragging === id;
  let s = '';
  const hot = station() === 'hot';
  if (hot) {
  // scale on the drip tray (barista scale, smart scale)
  if (smartScreens()) groupXs().forEach((x, i) => { s += pmGroupScreen(x, i); });
  else if (tier('scale')) groupXs().forEach((x, i) => {
    const p = pfAt({ k: 'group', i }), c = cupAt('tray', i), g = p && p.job && p.job.k === 'brew' ? p.job.layer.ml : c && c.drink.shot ? c.drink.shot.yield : 0;
    s += pmScale(x, g);
  });
  // portafilters
  for (const p of W.pfs) {
    if (hide('pf:' + p.id)) continue;
    const [x, y] = pfPos(p);
    s += `<g data-it="pf:${p.id}">${pfHit(p, x, y)}${picked && picked.it === 'pf:' + p.id ? `<ellipse class="pickring" cx="${x + 12}" cy="${y}" rx="40" ry="20"/>` : ''}${pfSVG(p, x, y, pfScale(p))}</g>`;
    if (p.job) s += ring(x - 30, y - 22, clamp(p.job.t / p.job.dur, 0, 1), '#2aa392');
    if (p.job && p.job.k === 'grind') s += `<path class="stream" d="M52 158 v${y - 162}" stroke="#4a2a1a" stroke-width="5" stroke-dasharray="3 3"/>`;
    if (p.job && p.job.k === 'brew' && p.job.t > p.job.dur * 0.15) s += tier('portafilter') ? `<path class="stream" d="M${x} ${y + 10} V${TRAY_Y - 26}" stroke="#7a4524" stroke-width="5" stroke-dasharray="7 2"/>` : `<path class="stream" d="M${x - 5} ${y + 8} V${TRAY_Y - 26} M${x + 5} ${y + 8} V${TRAY_Y - 26}" stroke="#6b3d20" stroke-width="3" stroke-dasharray="6 3"/>`;
  }
  // tamper
  const tp = pfAt({ k: 'tamp' }), tj = tp && tp.job && tp.job.k === 'tamp' ? clamp(tp.job.t / tp.job.dur, 0, 1) : 0;
  const ty = tp ? TAMP[1] - 40 + (tj ? Math.sin(tj * Math.PI) * 16 : 0) : TAMP[1] - 34;
  let jobArt = '';   // a prep tool at work over the puck, drawn in front of the tamper
  { // prep tools: static from the grinder, clumps, an uneven top, and water that hits the puck in one spot
    const both = tier('wdt') && tier('dist'), tjob = tp && tp.job ? tp.job.k : null, jt = tp && tp.job ? clamp(tp.job.t / tp.job.dur, 0, 1) : 0, [px, py] = tp ? pfPos(tp) : [0, 0];
    const tool = (it, x, w, art) => `<g data-it="${it}"><rect x="${x - w / 2}" y="${DIST[1] - 48}" width="${w}" height="64" fill="transparent"/>${picked && picked.it === it ? `<circle class="pickring" cx="${x}" cy="${DIST[1] - 16}" r="${both ? 15 : 22}"/>` : ''}${art}</g>`;
    if (tier('wdt') && !hide('wdt')) {
      if (tjob === 'wdt') jobArt = pmWdt(px + (tier('wdt') < 3 ? Math.sin(jt * 40) * 5 : 0), py - 6, tier('wdt') === 3 ? jt * 1440 : 0);
      else s += tool('wdt', wdtX(), both ? 28 : 52, pmWdt(wdtX(), DIST[1], 0, 1, true));
    }
    if (tier('dist') && !hide('dist')) {
      if (tjob === 'dist') jobArt = pmPalm(px, py - 6, jt * 720);
      else s += tool('dist', distX(), both ? 28 : 52, pmPalm(distX(), DIST[1], 0, both ? 0.86 : 1));
    }
    if (tier('spray') && !autoMist() && !hide('spray')) s += `<g data-it="spray"><rect x="0" y="148" width="31" height="68" fill="transparent"/>${picked && picked.it === 'spray' ? `<ellipse class="pickring" cx="${SPRAY[0]}" cy="${SPRAY[1] - 22}" rx="16" ry="30"/>` : ''}${pmSpray(SPRAY[0], SPRAY[1])}</g>`;
    if (W.mist) s += [[36, 18], [47, 27], [58, 15], [66, 26], [42, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#bfe8fb" stroke="#5fb8e0" stroke-width=".6" pointer-events="none"/>`).join('');
    if (W.mistAt != null && G.t - W.mistAt < 0.9) s += pmMistCloud((G.t - W.mistAt) / 0.9);
    const gj = W.pfs.find(p => p.job && p.job.k === 'grind'); if (gj && autoMist() && gj.job.t < 0.5) s += pmMistCloud(gj.job.t / 0.5);
    for (let i = 0; i < (W.mess || 0); i++) s += `<circle cx="${[22, 84, 27, 80, 19, 88, 31, 75, 24][i]}" cy="${[188, 191, 193, 186, 191, 194, 196, 195, 197][i]}" r="${1 + (i % 3) * 0.4}" fill="#4a2a1a" opacity=".8" pointer-events="none"/>`;
    if (tier('screen') && !autoScreen() && !hide('screen')) s += `<g data-it="screen"><rect x="${SCREEN_P[0] - 15}" y="${SCREEN_P[1] - 22}" width="30" height="52" fill="transparent"/>${picked && picked.it === 'screen' ? `<circle class="pickring" cx="${SCREEN_P[0]}" cy="${SCREEN_P[1]}" r="17"/>` : ''}${pmScreenFace(SCREEN_P[0], SCREEN_P[1], 12)}</g>`;
  }
  s += `<g data-it="tamper"><rect x="${TAMP[0] - 24}" y="${ty - 36}" width="48" height="66" fill="transparent"/>${pmTamper(TAMP[0], ty)}</g>`;
  s += jobArt;
  // the machine: tap to open the bar view
  const readyN = W.cups.filter(c => { const o = orderOf(c); return o && missingParts(o.spec, c.drink).length === 0 && pumpsOk(o.spec, c.drink) && topsOk(o.spec, c.drink); }).length + W.pits.filter(p => p.milk && p.milk.steamed && !p.job).length;
  const busyN = allJobs().length;
  s += `<g data-it="machine"><rect x="160" y="22" width="176" height="66" fill="transparent"/><rect x="206" y="58" width="112" height="18" rx="9" fill="rgba(0,0,0,.35)"/><text x="262" y="71" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">TAP FOR BAR VIEW</text></g>`;
  if (readyN || busyN) s += `<g data-it="machine" class="${readyN ? 'badgePulse' : ''}"><circle cx="334" cy="26" r="14" fill="${readyN ? '#f2b632' : '#2aa392'}" stroke="#fff" stroke-width="2.5"/><text x="334" y="31" text-anchor="middle" font-size="14" font-weight="800" fill="${readyN ? '#3a2116' : '#fff'}">${readyN || busyN}</text></g>`;
  groupXs().forEach((x, i) => {
    const p = pfAt({ k: 'group', i }), busy = p && p.job && p.job.k === 'brew';
    s += `<g data-it="brew:${i}"><circle cx="${x}" cy="${BREW_Y}" r="${groupCount() === 3 ? 19 : 21}" fill="transparent"/><circle cx="${x}" cy="${BREW_Y}" r="14" fill="${busy ? '#2aa392' : '#f4f0e8'}" stroke="#555" stroke-width="2.5"/><path d="M${x - 4} ${BREW_Y - 6} l10 6 l-10 6z" fill="${busy ? '#fff' : '#3a2116'}"/></g>`;
  });
  wandXs().forEach((x, i) => { s += `<g data-it="wand:${i}"><rect x="${x - (wandCount() === 2 ? 14 : 22)}" y="100" width="${wandCount() === 2 ? 28 : 44}" height="130" fill="transparent"/></g>`; });
  s += `<g data-it="water"><rect x="${waterX() - 16}" y="126" width="32" height="100" fill="transparent"/><rect x="${waterX() - 13}" y="${BREW_Y - 13}" width="26" height="26" fill="transparent"/><circle cx="${waterX()}" cy="${BREW_Y}" r="10" fill="#9cc6d8" stroke="#555" stroke-width="2"/></g>`;
  } else s += coldScene(holding, hide, h0);
  // cups
  for (const c of W.cups) {
    if (hide('cup:' + c.id) || !cupVisible(c) || c.loc.k === 'blend') continue;
    const [x, y] = cupPos(c), w = cupW(c), o = orderOf(c);
    const hw = c.loc.k === 'slot' ? Math.max(w, 46) + 8 : w + 8, ht = c.loc.k === 'slot' ? 16 : 8;
    s += `<g data-it="cup:${c.id}"><rect x="${x - hw / 2}" y="${y - w - ht}" width="${hw}" height="${w + ht + 14}" fill="transparent"/>${c === W.sel || (picked && picked.it === 'cup:' + c.id) ? `<ellipse class="pickring" cx="${x}" cy="${y}" rx="${w / 2 + 8}" ry="8"/>` : ''}${drawCup(c.drink, x, y, w)}`;
    if (o && o.tag == null && c.loc.k === 'slot') s += `<rect x="${x - 34}" y="${y + 6}" width="68" height="17" rx="8" fill="${o.look.shirt}"/><text x="${x}" y="${y + 18.5}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">${o.name}</text>`;
    if (o && c.loc.k === 'slot' && missingParts(o.spec, c.drink).length === 0 && pumpsOk(o.spec, c.drink) && topsOk(o.spec, c.drink)) s += `<g class="spark"><path d="M${x + 26} ${y - 60} l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z" fill="#fff"/></g>`;
    s += hpTag(c, o, x, y, w);   // helper cups: what is left for you (helpers.js)
    if (c.job) s += ring(x + w / 2 + 6, y - w, clamp(c.job.t / c.job.dur, 0, 1), '#2aa392', 7);
    if (c.job && c.job.k === 'stir') s += stirArt(x, y, w, c.job);
    if (c.job && c.job.k === 'water') s += `<path class="stream" d="M${waterX()} 152 V${y - 26}" stroke="#9cc6d8" stroke-width="3" stroke-dasharray="6 3"/>`;
    const num = W.cups.indexOf(c) + 1;
    if (o && o.tag != null) s += tagCup(c, o, x, y, w);              // the guest's name, colour and shape on the cup (helpers.js)
    else s += `<circle cx="${x - w / 2 - 2}" cy="${y - w - 4}" r="10" fill="#3a2116" stroke="#fff" stroke-width="2"/><text x="${x - w / 2 - 2}" y="${y - w + 0.5}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${num}</text>`;
    const cl = cremaLeft(c);
    if (cl != null) { const ry = y - w + (c.job ? 22 : 0); s += `<g class="${cl < 8 ? 'badgePulse' : ''}">${ring(x + w / 2 + 6, ry, clamp(cl / 28, 0, 1), cl < 8 ? '#e2564a' : '#c98a4b', 8)}<text x="${x + w / 2 + 6}" y="${ry + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">${Math.ceil(cl)}</text></g>`; }
    s += '</g>';
  }
  // pitchers
  for (const p of W.pits) {
    if (hide('pit:' + p.id) || (!hot && p.loc.k === 'wand' && !(p.job && p.job.k === 'pour'))) continue;
    if (p.job && p.job.k === 'pour') {
      const c = cupById(p.job.cup); if (c && !cupVisible(c)) continue; if (c) { const [cx, cy] = cupPos(c), w = cupW(c); s += `${pitcherSVG(p, cx + w * 0.45, cy - w * 0.9, 1, -60)}<path class="stream" d="M${cx + 6} ${cy - w * 1.25} q-4 10 -4 ${w * 0.4}" stroke="${MILKS[p.milk.type].color}" stroke-width="5" fill="none" stroke-dasharray="6 3"/>`; continue; }
    }
    const [x, y] = pitPos(p), sc = pitScale(p);
    s += `<g data-it="pit:${p.id}"><rect x="${x - (p.loc.k === 'wand' ? (wandCount() === 2 ? 14 : 22) : 24)}" y="${y - 64}" width="${p.loc.k === 'wand' ? (wandCount() === 2 ? 28 : 44) : 48}" height="70" fill="transparent"/>${picked && picked.it === 'pit:' + p.id ? `<ellipse class="pickring" cx="${x}" cy="${y}" rx="30" ry="9"/>` : ''}${pitcherSVG(p, x, y, sc)}</g>`;
    if (p.job && p.job.k === 'steam') { s += ring(x - 30, y - 56, clamp(p.job.t / p.job.dur, 0, 1), '#2aa392');
      for (let i = 0; i < 3; i++) s += `<circle class="steamPuff" style="animation-delay:-${i * 0.4}s" cx="${x - 5 + i * 5}" cy="${y - 56}" r="8" fill="rgba(255,255,255,.85)"/>`;
      s += `<rect x="${x - 22}" y="${y + 2}" width="44" height="16" rx="8" fill="rgba(0,0,0,.55)"/><text x="${x}" y="${y + 14}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${Math.round(5 + p.job.t / p.job.dur * (p.job.temp - 5))}°C</text>`; }
    if (p.milk && p.milk.steamed && !p.job) { const age = G.t - p.milk.at, win = [20, 26, 40][tier('thermo')]; s += `<rect x="${x - 22}" y="${y + 6}" width="44" height="6" rx="3" fill="rgba(0,0,0,.35)"/><rect x="${x - 22}" y="${y + 6}" width="${(44 * clamp(1 - age / win, 0, 1)).toFixed(1)}" height="6" rx="3" fill="${age > win * 0.7 ? '#e2564a' : '#f2b632'}"/>`; }
  }
  // an open drawer: big items to drag onto a cup (or tap, then tap a cup)
  if (drawer) {
    const d = DRAWERS.find(x => x.k === drawer), title = { milk: 'Milk: drag a carton onto the pitcher', syr: 'Syrups & sauces: drag onto a cup', top: 'Toppings: drag onto a cup', extra: 'Extras: drag onto a cup' }[drawer];
    s += `<g data-it="drawerbg"><rect x="4" y="4" width="392" height="248" rx="16" fill="#2a170d" fill-opacity=".97" stroke="#c9a27a" stroke-width="2.5"/><text x="18" y="34" font-size="15" font-weight="800" fill="#fff6e6">${title}</text></g>
      <g data-it="drawerclose"><rect x="336" y="4" width="60" height="50" fill="transparent"/><circle cx="370" cy="30" r="17" fill="#5a3a28" stroke="#c9a27a" stroke-width="2"/><path d="M363 23 l14 14 M377 23 l-14 14" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>`;
    for (const c of drawerCells(drawer)) {
      const on = (picked && picked.it === c.it) || (h0 && h0.from === c.it);
      s += `<g data-it="${c.it}"><rect x="${c.x - c.cw / 2 + 3}" y="${c.y - c.ch * 0.66 + 2}" width="${c.cw - 6}" height="${c.ch - 4}" rx="10" fill="${on ? 'rgba(242,182,50,.22)' : 'rgba(255,255,255,.05)'}" stroke="${on ? '#f2b632' : 'rgba(255,255,255,.12)'}" stroke-width="2"/>${trayArt(c.it, c.x, c.y, Math.min(1.4, c.ch / 92))}${itemLabel(trayLabel(c.it), c.x, c.y + 16)}</g>`;
    }
  }
  // what you're holding from a tray: shown on its tray button, nothing covers the bar
  if (picked && picked.it === 'ice' && !hot) s += `<rect class="pickring" x="${ICEBIN[0] - 36}" y="${ICEBIN[1] - 62}" width="72" height="70" rx="12"/>`;
  else if (picked && drawerOf(picked.it)) { const d = DRAWERS.find(x => x.k === drawerOf(picked.it));
    s += `<rect class="pickring" x="${d.x - 37}" y="476" width="74" height="82" rx="13"/><g transform="translate(0,-4)">${trayArt(picked.it, d.x, 500, 0.75)}</g>`; }
  // drop targets while holding something
  if (holding) for (const t of dropTargets(holding)) s += `<circle class="target${drag && drag.over === t.key ? ' over' : ''}" cx="${t.x}" cy="${t.y}" r="${Math.min(34, t.r * 0.55)}"/>`;
  // picked source highlight (static items)
  if (picked && /^stack/.test(picked.it)) { const p = keyPos(picked.it); if (p) s += `<circle class="pickring" cx="${p[0]}" cy="${p[1]}" r="30"/>`; }
  // hint glow and path
  const h = curHint;
  if (h && h.from && !holding && h.show) {
    const a = keyPos(h.from), b = h.to && !h.to.startsWith('guest:') ? keyPos(h.to) : h.to && a ? [a[0], VY0 + 4] : null;
    if (a) s += `<circle class="hintglow" cx="${a[0]}" cy="${a[1]}" r="${h.fromR || 32}"/>`;
    if (a && b) { const mx = (a[0] + b[0]) / 2 + (Math.abs(a[1] - b[1]) < 40 ? 0 : 30), my = Math.min(a[1], b[1]) - 50; s += `<path class="hintpath" d="M${a[0]} ${a[1]} Q${mx} ${my} ${b[0]} ${b[1]}"/>${h.to.startsWith('guest:') ? '' : `<circle class="hintdot" cx="${b[0]}" cy="${b[1]}" r="20"/>`}`;
      const p = (G.t * 0.7) % 1, q = 1 - p, px = q * q * a[0] + 2 * q * p * mx + p * p * b[0], py = q * q * a[1] + 2 * q * p * my + p * p * b[1];
      s += `<g transform="translate(${px.toFixed(1)},${py.toFixed(1)})"><circle r="11" fill="rgba(255,255,255,.85)"/><circle r="6" fill="#f2b632"/></g>`; }
    else if (a) s += `<g transform="translate(${a[0]},${a[1] - (h.fromR || 32) - 6 + Math.sin(G.t * 7) * 5})"><path d="M-9 -18 h18 v-9 h-18z M-16 -18 L0 0 L16 -18z" fill="#f2b632" stroke="#3a2116" stroke-width="2" stroke-linejoin="round"/></g>`;
  }
  // floating text
  G.floats = (G.floats || []).filter(o => G.t - o.t0 < 1.4);
  for (const o of G.floats) { const t = G.t - o.t0; s += `<text x="${o.x}" y="${o.y - t * 30}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="${o.size}" fill="${o.color}" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - t, 0, 1)}">${o.text}</text>`; }
  dyn.innerHTML = s;
}
function addFloat(x, y, text, color = '#f2b632', size = 18) { (G.floats = G.floats || []).push({ x, y, text, color, size, t0: G.t }); }
function keyPos(key) {
  if (!key) return null;
  const [k, v] = key.split(':'), i = +v;
  switch (k) {
    case 'stack': return [stackX(CUP_ORDER.indexOf(v)), STACK_Y - 26];
    case 'slot': return [slotXs()[i], SLOT_Y - 30];
    case 'tray': return [groupXs()[i], TRAY_Y - 22];
    case 'water': return [waterX(), TRAY_Y - 22];
    case 'cup': { const c = cupById(v); if (!c) return null; const [x, y] = cupPos(c); return [x, y - cupW(c) / 2]; }
    case 'pf': { const p = pfById(v); if (!p) return null; const [x, y] = pfPos(p); return [x + 8, y]; }
    case 'pit': { const p = pitById(v); if (!p) return null; const [x, y] = pitPos(p); return [x, y - 28]; }
    case 'grinder': return [52, 104];
    case 'grind': return GRIND;
    case 'tamp': return [TAMP[0], TAMP[1] - 14];
    case 'tamper': return [TAMP[0], TAMP[1] - 50];
    case 'group': return [groupXs()[i], GROUP_Y + 8];
    case 'brew': return [groupXs()[i], BREW_Y];
    case 'wand': return [wandXs()[i], 190];
    case 'blend': return [BLEND[0], BLEND[1] - 70];
    case 'blender': return [BLEND[0], BLEND[1] - 18];
    case 'cbrew': return [CB_X, BOTTLE_Y - 36];
    case 'cwater': return [CW_X, BOTTLE_Y - 36];
    case 'spoon': return [SPOON[0], SPOON[1] - 60];
    case 'fj': return [FJ[0], FJ[1] - 30];
    case 'frother': return [FROTHER[0], FROTHER[1] - 40];
    case 'ice': if (station() === 'cold') return [ICEBIN[0], ICEBIN[1] - 30];   // falls through to the Extras drawer on the hot bar
    case 'syr': case 'top': case 'milk': case 'icecream': case 'whip': {
      const dk = drawerOf(key);
      if (drawer === dk) { const c = drawerCells(dk).find(c => c.it === key); if (c) return [c.x, c.y - 26]; }
      const d = DRAWERS.find(x => x.k === dk); return [d.x, 510]; }
    case 'drawer': { const d = DRAWERS.find(x => x.k === v); return d ? [d.x, 510] : null; }
    case 'knock': case 'knock2': return station() === 'cold' ? [SINK[0], SINK[1] - 6] : [KNOCK[0], KNOCK[1]];
    case 'rest': return [restX(i), REST_Y - 26];
    case 'machine': return [262, 64];
    case 'spray': return [SPRAY[0], SPRAY[1] - 26];
    case 'wdt': return [wdtX(), DIST[1] - 20];
    case 'dist': return [distX(), DIST[1] - 10];
    case 'screen': return SCREEN_P;
  }
  return null;
}

// ---------------- Pointer: drag, or tap to pick and tap to place ----------------
let drag = null, picked = null, pan = null;
function svgPoint(e) { const svg = $('room'), m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
const DRAGGABLE = /^(pf|cup|pit|stack|milk|syr|top|ice|icecream|whip|dist|wdt|spray|screen|cbrew|cwater|spoon|fj|frother)(:|$)/;
function onDown(e) {
  SFX.init(); startAudio();
  if (drag || pan) return;
  let el = e.target.closest && e.target.closest('[data-it]');
  if (!el && document.elementsFromPoint) for (const x of document.elementsFromPoint(e.clientX, e.clientY)) { const c = x.closest && x.closest('#room [data-it]'); if (c) { el = c; break; } }
  const [x, y] = svgPoint(e);
  try { $('room').setPointerCapture(e.pointerId); } catch (er) {}
  e.preventDefault();
  if (!G.running) return;
  if (!el) { pan = { id: e.pointerId, sy: e.clientY, cy: cam.y, x, y, moved: false }; return; }
  const it = el.dataset.it;
  drag = { it, id: e.pointerId, sx: x, sy: y, cx: e.clientX, cy0: e.clientY, x, y, moved: false, over: null, overGuest: null, t0: performance.now() };
}
function onMove(e) {
  if (pan && e.pointerId === pan.id) {
    const dy = e.clientY - pan.sy; if (Math.abs(dy) > 6) pan.moved = true;
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const [x, y] = svgPoint(e); drag.x = x; drag.y = y; drag.clx = e.clientX; drag.cly = e.clientY;
  if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy0) > 5 && DRAGGABLE.test(drag.it) && canPick(drag.it)) {
    drag.moved = true; picked = null; if (drawerOf(drag.it)) drawer = null; $('dragL').innerHTML = dragArt(drag.it); SFX.play('tap'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (er) {}
  }
  if (drag.moved) {
    $('dragL').setAttribute('transform', `translate(${x.toFixed(1)},${(y - 30).toFixed(1)})`);
    const og = drag.it.startsWith('cup:') ? guestAtClient(e.clientX, e.clientY) : null;
    drag.overGuest = og ? og.id : null;
    const t = og ? null : bestTarget(drag.it, x, y); const k = t ? t.key : null;
    if (k !== drag.over) { drag.over = k; if (k) SFX.play('tap'); }
  }
  e.preventDefault();
}
function onUp(e) {
  if (pan && e.pointerId === pan.id) {
    const p = pan; pan = null;
    if (!p.moved) {   // a tap on empty space: place what you are holding, or let go of it
      if (picked) { const t = bestTarget(picked.it, p.x, p.y, 1.4); if (t) { const it = picked.it; if (!/^(syr|top)/.test(it)) picked = null; dropOn(it, t.key); } else { picked = null; } } else drawer = null;
    }
    liveScene(); return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; $('dragL').innerHTML = '';
  try { $('room').releasePointerCapture(e.pointerId); } catch (er) {}
  if (!d.moved) tapAt(d.it, d.sx, d.sy);
  else {
    const g = d.it.startsWith('cup:') ? guestAtClient(d.clx, d.cly) : null;
    if (g) serveCup(cupById(d.it.split(':')[1]), g);
    else { const t = bestTarget(d.it, d.x, d.y); if (t) dropOn(d.it, t.key); else SFX.play('tap'); }
  }
  liveScene(); applyHint();
}
function onCancel() { drag = null; pan = null; const l = $('dragL'); if (l) l.innerHTML = ''; liveScene(); }
function onGuestTap(e) {
  SFX.init(); startAudio();
  if (!G.running) return;
  if (tbDown(e)) return;   // the tables row (tables.js)
  if (lzDown(e)) return;   // the waiting area (lounge.js)
  const g = guestAtClient(e.clientX, e.clientY); if (!g) return;
  try { hpTicketStart(e, g); } catch (er) {}   // drag the order card onto a helper (helpers.js)
  if (picked && picked.it.startsWith('cup:')) { const c = cupById(picked.it.split(':')[1]); picked = null; serveCup(c, g); liveScene(); return; }
  if (W.sel && W.cups.includes(W.sel) && orderOf(W.sel) === g && missingParts(g.spec, W.sel.drink).length === 0) { serveCup(W.sel, g); return; }
  G.focusId = g.id; SFX.play('tap'); showRecipe(g);
}
// A tap: place what you hold on the tapped spot, or pick the tapped item up, or use the tapped tool.
function tapAt(it, x, y) {
  if (it.startsWith('drawer:')) { const k = it.split(':')[1]; drawer = drawer === k ? null : k; picked = null; SFX.play('tap'); liveScene(); return; }
  if (it === 'drawerclose') { drawer = null; picked = null; SFX.play('tap'); return; }
  if (it === 'drawerbg') return;
  if (picked) {
    const t = bestTarget(picked.it, x, y, 1.4);
    if (t && picked.it !== it) { const pit = picked.it; if (!/^(syr|top)/.test(pit)) picked = null; dropOn(pit, t.key); return; }
    if (picked.it === it) { picked = null; SFX.play('tap'); return; }
  }
  if (coldTap(it)) return;
  if (prepTool(it)) { const to = prepSpot(it); if (to) { dropOn(it, to); return; } picked = { it }; SFX.play('tap'); toast(PREP_WHY[it]); return; }
  if (/^(pf|cup|pit)(:|$)/.test(it) && canPick(it) && !quickTap(it)) { picked = { it }; W.sel = it.startsWith('cup:') ? cupById(it.split(':')[1]) : W.sel; SFX.play('tap'); if (it.startsWith('cup:')) { const o = orderOf(W.sel); if (o) showRecipe(o); } return; }
  if (drawerOf(it) && !it.startsWith('milk:')) {   // take it out of the tray; the tray closes so every cup is in view
    drawer = null;
    picked = { it }; SFX.play('tap'); toast(`Holding ${trayLabel(it).replace('&amp;', '&')}. Tap a cup to add it.`); return;
  }
  picked = null;
  tapIt(it);
}
// Some taps on items do their tool action instead of picking up (tamp, brew a locked portafilter).
function quickTap(it) {
  const [k, v] = it.split(':');
  if (k === 'pf') { const p = pfById(v); if (p.loc.k === 'tamp' && p.st === 'dosed') { tapIt(it); return true; } if (p.loc.k === 'group' && p.st === 'tamped') { tapIt(it); return true; } if (p.loc.k === 'grinder' && p.st === 'empty' && !p.job) { tapIt('grinder'); return true; } }
  if (k === 'pit') { const p = pitById(v); if (p.loc.k === 'wand' && p.milk && !p.milk.steamed) { tapIt('wand:' + p.loc.i); return true; } }
  return false;
}
function canPick(it) {
  const [k, v] = it.split(':');
  if (k === 'pf') { const p = pfById(v); return p && !p.job; }
  if (k === 'cup') { const c = cupById(v); return c && !c.job && !W.pits.some(p => p.job && p.job.cup === c.id) && !W.pfs.some(p => p.job && p.job.k === 'brew' && p.job.cup === c.id); }
  if (k === 'pit') { const p = pitById(v); return p && !p.job; }
  if (k === 'fj') return !!(W.fj && W.fj.milk && !W.fj.job);
  if (k === 'spoon') return !W.cups.some(c => c.job && c.job.k === 'stir');
  return true;
}
function dragArt(it) {
  if (it === 'dist') return pmPalm(0, 20, 0, 1.4);
  if (it === 'wdt') return pmWdt(0, 20, 0, 1.4);
  if (it === 'spray') return pmSpray(0, 30, 1.3, -20);
  if (it === 'screen') return pmScreenFace(0, 0, 16);
  { const a = coldDragArt(it); if (a) return a; }
  const [k, v] = it.split(':');
  if (k === 'pf') return pfSVG(pfById(v), 0, 0, 1.6);
  if (k === 'cup') { const c = cupById(v); return drawCup(c.drink, 0, 30, 70); }
  if (k === 'stack') { const d = newDrink(); d.cup = v; return drawCup(d, 0, 30, 64); }
  if (k === 'pit') return pitcherSVG(pitById(v), 0, 30, 1.3);
  if (k === 'milk') return `<path d="M-16 30 v-44 l7 -11 h18 l7 11 v44z" fill="${MILKS[v].color}" stroke="#b9ad98" stroke-width="1.5" transform="rotate(-25)"/>`;
  if (k === 'syr') return `<g transform="rotate(-30)"><rect x="-14" y="-25" width="28" height="50" rx="6" fill="${SYRUPS[v].color}" stroke="#333"/><rect x="-4" y="-39" width="8" height="14" fill="#333"/></g>`;
  if (k === 'top') return `<g transform="rotate(150)"><rect x="-13" y="-22" width="26" height="44" rx="7" fill="#e8e8ee" stroke="#999"/><rect x="-13" y="-30" width="26" height="11" rx="4" fill="${TOPPINGS[v].color}"/></g>`;
  if (k === 'ice') return `<g><path d="M-20 -8 h30 l8 12 h-38z" fill="#c9d3d9"/>${[0, 1, 2].map(i => `<rect x="${-16 + i * 11}" y="-17" width="10" height="10" rx="3" fill="#fff"/>`).join('')}</g>`;
  if (k === 'icecream') return '<circle r="15" fill="#fbf1d6" stroke="#d9c79c"/>';
  if (k === 'whip') return '<g transform="rotate(160)"><rect x="-11" y="-30" width="22" height="60" rx="8" fill="#e8e8f0" stroke="#999"/></g>';
  return '';
}
function freeSlot() { for (let i = 0; i < slotN(); i++) if (!cupAt('slot', i)) return i; return -1; }
function dropTargets(it) {
  const [k, v] = it.split(':'), T = [];
  const add = (key, r) => { const p = keyPos(key); if (p) T.push({ key, x: p[0], y: p[1], r }); };
  const hot = station() === 'hot', vis = () => W.cups.filter(cupVisible);
  const cupSpots = () => { slotXs().forEach((x, i) => { if (!cupAt('slot', i)) add('slot:' + i, 62); }); if (hot) { groupXs().forEach((x, i) => { if (!cupAt('tray', i)) add('tray:' + i, groupCount() === 3 ? 30 : 38); }); if (!cupAt('water')) add('water', 30); } else if (coldHas('blend') && !cupAt('blend')) add('blend', 70); };
  if (k === 'stack') cupSpots();
  if (k === 'cup') { cupSpots(); add('knock', 54); }
  if (k === 'pf') { const p = pfById(v);
    if (!pfAt({ k: 'grinder' }) && p.st === 'empty') { add('grind', 70); T.push({ key: 'grind', x: 52, y: 106, r: 80 }); }
    if (!pfAt({ k: 'tamp' }) && p.st === 'dosed') add('tamp', 54);
    groupXs().forEach((x, i) => { if (!pfAt({ k: 'group', i })) add('group:' + i, groupCount() === 3 ? 32 : 44); });
    if (p.st !== 'empty') add('knock', 60); }
  if (k === 'pit') { const p = pitById(v);
    if (p.milk && !p.milk.steamed && hot) wandXs().forEach((x, i) => { if (!pitAt('wand', i)) add('wand:' + i, 60); });
    if (p.milk) vis().forEach(c => add('cup:' + c.id, 50));
    for (let i = 0; i < pitcherCount(); i++) if (!pitAt('rest', i)) add('rest:' + i, 46);
    if (p.milk) add('knock', 54); }
  if (k === 'milk') { W.pits.filter(p => !p.milk && !p.job && (hot || p.loc.k !== 'wand')).forEach(p => add('pit:' + p.id, 52)); vis().forEach(c => add('cup:' + c.id, 48)); if (!hot && coldHas('froth') && !W.fj.milk && !W.fj.job) add('fj', 56); }
  if (['syr', 'top', 'ice', 'icecream', 'whip'].includes(k)) vis().forEach(c => add('cup:' + c.id, 54));
  coldTargets(k, add, vis);
  if (hot && prepTool(k)) { const to = prepSpot(k); if (to) add(to, to === 'grinder' ? 90 : 70); }
  return T;
}
// Nearest legal spot to the item (or to the finger), with generous reach.
function bestTarget(it, x, y, reach = 1) {
  let best = null, bd = 1e9;
  for (const t of dropTargets(it)) for (const [px, py] of [[x, y], [x, y - 30]]) { const d = Math.hypot(t.x - px, t.y - py); if (d < t.r * reach && d < bd) { bd = d; best = t; } }
  return best;
}
const nearestTarget = bestTarget;

function trayLabel(it) { const [k, v] = it.split(':'); if (k === 'milk') return MILKS[v].name.split(' ')[0].replace('Half', 'Half &amp; half'); if (k === 'syr' || k === 'top') return v; return { ice: 'Ice', whip: 'Whipped cream', icecream: 'Gelato' }[k]; }
function trayArt(it, x, y, sc) {
  const [k, v] = it.split(':'), g = inner => `<g transform="translate(${x},${y}) scale(${sc.toFixed(2)})">${inner}</g>`;
  if (k === 'milk') { const ci = Object.keys(MILKS).indexOf(v); return g(`<path d="M-16 0 v-40 l7 -11 h18 l7 11 v40z" fill="${MILKS[v].color}" stroke="#b9ad98" stroke-width="1.5"/><rect x="-16" y="-34" width="32" height="13" fill="${['#2aa392', '#3c6fb4', '#d9a441', '#c9784a', '#7aa34a', '#e98aa6'][ci]}"/><text y="-24" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">MILK</text>`); }
  if (k === 'syr') return g(`<rect x="-15" y="-48" width="30" height="48" rx="7" fill="${SYRUPS[v].color}" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/><rect x="-4" y="-61" width="8" height="13" fill="#333"/><rect x="-4" y="-64" width="16" height="4" fill="#333"/><rect x="-10" y="-34" width="20" height="16" rx="3" fill="#fbf4e6"/><circle cy="-26" r="4.5" fill="${SYRUPS[v].color}" stroke="rgba(0,0,0,.3)"/>`);
  if (k === 'top') return g(`<rect x="-14" y="-42" width="28" height="42" rx="7" fill="#e8e8ee" stroke="#999" stroke-width="1.5"/><rect x="-14" y="-50" width="28" height="11" rx="4" fill="${TOPPINGS[v].color}"/>${[-6, 0, 6].map(o => `<circle cx="${o}" cy="-45" r="1.4" fill="#fff"/>`).join('')}<circle cy="-18" r="8" fill="${TOPPINGS[v].color}"/>`);
  if (k === 'ice') return g(`<rect x="-22" y="-40" width="44" height="40" rx="6" fill="#cfe6ef" stroke="#8ab"/>${[0, 1, 2, 3].map(i => `<rect x="${-15 + (i % 2) * 16}" y="${-34 + Math.floor(i / 2) * 16}" width="13" height="13" rx="3" fill="#fff" opacity=".9"/>`).join('')}`);
  if (k === 'whip') return g(`<rect x="-11" y="-48" width="22" height="48" rx="8" fill="#e8e8f0" stroke="#999"/><rect x="-4" y="-60" width="8" height="12" fill="#555"/>`);
  if (k === 'icecream') return g(`<rect x="-20" y="-34" width="40" height="34" rx="6" fill="#f3e6cf" stroke="#c9b48c"/><circle cy="-36" r="12" fill="#fbf1d6"/>`);
  return '';
}

function distArt(x, y, spin = 0, sc = 1) { return pmDist(x, y, spin, sc); }

// Touch areas that never overlap a neighbour: the basket plus a bit of handle.
function pfHit(p, x, y) {
  const L = p.loc.k;
  if (L === 'group') { const n = groupCount(), w = n === 1 ? 70 : Math.min(52, (groupXs()[1] - groupXs()[0]) - 6); return `<rect x="${x + 6 - w / 2}" y="${y - 28}" width="${w}" height="50" fill="transparent"/>`; }
  if (L === 'grinder') return `<rect x="22" y="${y - 28}" width="74" height="42" fill="transparent"/>`;
  if (L === 'tamp') return `<rect x="${x - 26}" y="${y - 28}" width="72" height="44" fill="transparent"/>`;
  return '';
}
// ---------------- Actions ----------------
function placeCup(c, key) {
  const [k, v] = key.split(':');
  c.loc = k === 'water' || k === 'blend' ? { k } : { k, i: +v };
  SFX.play(CUPS[c.drink.cup].glass ? 'glass' : 'cup'); W.sel = c;
  if (k === 'water' && autoMachines()) startWater(c);
  if (k === 'blend' && autoMachines()) startBlend(c);
  if (k === 'tray' && autoMachines()) { const p = pfAt({ k: 'group', i: +v }); if (p && p.st === 'tamped' && !p.job) startBrew(+v); }
}
const autoMachines = () => mode() === 'easy' || G.tutorial;
function newCup(type, key) {
  const d = newDrink(); d.cup = type;
  const c = { id: 'c' + W.nid++, drink: d, loc: null, job: null, forId: null };
  const open = G.guests.filter(g => g.state === 'waiting' && !cupFor(g) && !g.hpJob);   // not an order a helper is making (helpers.js)
  const o = open.find(g => g.id === G.focusId && g.spec.cup === type) || open.find(g => g.spec.cup === type) || null;
  if (o) c.forId = o.id;
  W.cups.push(c); placeCup(c, key);
  if (!o && open.length) toast(`Nobody is waiting for a ${CUPS[type].name.toLowerCase()}. Check the order bubbles.`, 'warn');
  return c;
}
function dropOn(it, key) {
  if (key === 'knock2') key = 'knock';
  if (it.startsWith('milk:')) drawer = null;
  const [k, v] = it.split(':'), [tk, tv] = key.split(':');
  if (k === 'stack') { newCup(v, key); return; }
  if (k === 'cup') {
    const c = cupById(v);
    if (tk === 'guest') { serveCup(c, G.guests.find(g => g.id === +tv)); return; }
    if (tk === 'knock') { W.cups = W.cups.filter(x => x !== c); if (W.sel === c) W.sel = null; SFX.play('clank'); toast('Cup thrown out'); return; }
    placeCup(c, key); return;
  }
  if (k === 'wdt' || k === 'dist') { const p = pfById(tv); if (p && p.st === 'dosed' && !p.job) { p.job = { k, t: 0, dur: k === 'wdt' ? PREP.wdt.dur[tier('wdt')] : PREP.dist.dur[1] }; picked = null; SFX.play('scoop'); } return; }
  if (k === 'spray') { if (tk === 'grinder' && !W.mist && !W.pfs.some(p => p.job && p.job.k === 'grind')) { W.mist = true; W.mistAt = G.t; picked = null; SFX.play('pour'); addFloat(52, 30, 'Beans misted', '#9fd8f0', 12); } return; }
  if (k === 'screen') { const p = pfById(tv); if (p && p.st === 'tamped' && !p.job && p.loc.k === 'tamp' && !(p.prep && p.prep.screen)) { (p.prep = p.prep || { dose: 18, dist: 0.9, tamp: 15 }).screen = tier('screen'); picked = null; SFX.play('click'); addFloat(TAMP[0], TAMP[1] - 70, 'Puck screen on', '#7fe0cf', 12); } return; }
  if (k === 'pf') {
    const p = pfById(v);
    if (tk === 'grind') { p.loc = { k: 'grinder' }; SFX.play('click'); if (autoMachines()) startGrind(p); return; }
    if (tk === 'tamp') { p.loc = { k: 'tamp' }; SFX.play('click'); return; }
    if (tk === 'group') { p.loc = { k: 'group', i: +tv }; SFX.play('lock'); if (autoMachines() && p.st === 'tamped' && cupAt('tray', +tv)) startBrew(+tv); return; }
    if (tk === 'knock') { const back = groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); p.st = 'empty'; p.prep = null; p.chan = false; p.loc = back >= 0 ? { k: 'group', i: back } : { k: 'grinder' }; SFX.play('knock'); return; }
  }
  if (k === 'pit') {
    const p = pitById(v);
    if (tk === 'wand') { p.loc = { k: 'wand', i: +tv }; SFX.play('click'); if (autoMachines()) startSteam(p); return; }
    if (tk === 'cup') { pourInto(p, cupById(tv)); return; }
    if (tk === 'rest') { p.loc = { k: 'rest', i: +tv }; SFX.play('click'); return; }
    if (tk === 'knock') { p.milk = null; SFX.play('pour'); toast('Milk poured out'); return; }
  }
  if (coldDrop(k, v, tk, tv)) return;
  if (k === 'milk') {
    if (tk === 'pit') { const p = pitById(tv); p.milk = { type: v, ml: 300, foam: 0, temp: 5, steamed: false, cold: true }; SFX.play('pour'); return; }
    if (tk === 'cup') { coldMilk(cupById(tv), v); return; }
  }
  const c = tk === 'cup' && cupById(tv);
  if (!c) return;
  W.sel = c;
  if (k === 'syr') addPump(c, v);
  if (k === 'top') { if (!c.drink.toppings.includes(v)) c.drink.toppings.push(v); SFX.play('shake'); }
  if (k === 'whip') { c.drink.whip = true; SFX.play('whip'); }
  if (k === 'ice') { if (!c.drink.ice) { c.drink.ice = true; if (c.drink.layers.length) c.drink.iceLate = true; c.drink.layers.unshift({ k: 'ice', ml: 60, color: 'rgba(220,240,250,.55)' }); } SFX.play('ice'); }
  if (k === 'icecream') { if (!c.drink.iceCream) { c.drink.iceCream = true; c.drink.layers.unshift({ k: 'icecream', ml: 70, color: '#fbf1d6' }); } SFX.play('scoop'); }
}
function addPump(c, k) {
  const d = c.drink; d.pumps[k] = (d.pumps[k] || 0) + 1;
  if (d.shot) d.syrupAfterShot = true;
  const l = d.layers.find(l => l.k === 'syr-' + k); if (l) l.ml += PUMP_ML; else d.layers.push({ k: 'syr-' + k, ml: PUMP_ML, color: SYRUPS[k].color });
  SFX.play('pump'); const [x, y] = cupPos(c); addFloat(x, y - 50, `${SYRUPS[k].name} ×${d.pumps[k]}`, '#fff', 11);
}
function tapIt(it) {
  const [k, v] = it.split(':');
  if (coldTapIt(k, v)) return;
  if (k === 'guest') { const g = G.guests.find(g => g.id === +v); if (g && g.state === 'waiting') { G.focusId = g.id; SFX.play('tap'); showRecipe(g); } return; }
  if (k === 'grinder') { const p = pfAt({ k: 'grinder' }); if (!p) { toast('Drag an empty portafilter under the grinder first'); return; } if (p.st === 'empty' && !p.job) startGrind(p); return; }
  if (k === 'tamper' || (k === 'pf' && pfById(v) && pfById(v).loc.k === 'tamp')) { const p = pfAt({ k: 'tamp' }); if (!p) { toast('Put the dosed portafilter on the tamping mat first'); return; } if (p.st === 'dosed' && !p.job) startTamp(p); return; }
  if (k === 'brew') { startBrew(+v); return; }
  if (k === 'pf') { const p = pfById(v); if (p.loc.k === 'group') startBrew(p.loc.i); else if (p.loc.k === 'grinder') tapIt('grinder'); return; }
  if (k === 'wand') { const p = pitAt('wand', +v); if (!p) { toast('Drag a pitcher of milk to the steam wand'); return; } if (!p.milk.steamed && !p.job) startSteam(p); return; }
  if (k === 'water') { const c = cupAt('water'); if (!c) { toast('Put a cup under the hot water spout first'); return; } if (!c.job) startWater(c); return; }
  if (k === 'cup') { W.sel = cupById(v); SFX.play('tap'); const o = orderOf(W.sel); if (o) showRecipe(o); return; }
  if (k === 'stack') { const i = freeSlot(); if (i < 0) { toast('Your counter is full'); return; } if (canPick(it)) newCup(v, 'slot:' + i); return; }
  if (k === 'syr' || k === 'top' || k === 'whip' || k === 'ice' || k === 'icecream') {
    const c = W.sel && W.cups.includes(W.sel) ? W.sel : null;
    if (!c) { toast('Tap a cup first, or drag this onto a cup'); return; }
    dropOn(it, 'cup:' + c.id); return;
  }
  if (k === 'milk') { const p = W.pits.find(p => !p.milk && !p.job); if (p) dropOn(it, 'pit:' + p.id); else toast('Every pitcher has milk in it. Pour or empty one first.'); return; }
  if (k === 'knock') toast('Drag a used portafilter here to knock out the puck');
  if (k === 'machine') openMachine();
}
let recipeUntil = 0;
function showRecipe(g) {
  recipeUntil = G.t + 5;
  $('hintText').innerHTML = `<b>${g.name}: ${g.spec.name}</b>${g.here && tbLive() ? ` · for here${g.pref === 'out' ? ', outside' : ''}` : ''} · ${mode() === 'pro' ? (g.spec.mods.join(' · ') || 'Classic recipe') : specLine(g.spec)}`;
  $('hint').className = 'recipe';
}

// ---------------- Machines that run by themselves ----------------
function startGrind(p) {
  p.job = { k: 'grind', t: 0, dur: [3.2, 2.3, 1.6][tier('grinder')], h: SFX.loop('grind') };
}
function startTamp(p) { const pr = p.prep || {}; p.job = { k: 'tamp', t: 0, dur: (pr.lev ? 0.8 : pr.wdt ? 1 : 1.2) * (tier('tamper') ? 0.85 : 1) }; SFX.play('tamp'); }
function startBrew(i) {
  const p = pfAt({ k: 'group', i });
  if (!p) { toast('Lock a tamped portafilter into this group first'); return; }
  if (p.job) return;
  if (p.st === 'used') { toast('That puck is used. Knock it out and grind fresh coffee.', 'warn'); return; }
  if (p.st !== 'tamped') { toast(p.st === 'empty' ? 'The portafilter is empty. Grind and tamp first.' : 'Tamp the coffee before you brew'); return; }
  const c = cupAt('tray', i);
  if (!c) { toast('Slide a cup under the group first'); return; }
  const o = orderOf(c), sh = (o && o.spec.shot) || 'double';
  p.job = { k: 'brew', t: 0, dur: mach('brew') * (sh === 'lungo' ? 1.3 : sh === 'ristretto' ? 0.7 : 1), cup: c.id, shot: sh, h: SFX.loop('brew') };
  SFX.play('lock');
  p.job.layer = { k: 'shot', ml: 0, color: c.drink.milk ? '#6b3d20' : '#3b2014' };
  c.drink.layers.push(p.job.layer);
}
function startSteam(p) {
  if (!p.milk || p.milk.steamed || p.job) return;
  const go = foam => {
    const ml = p.milk.ml;
    p.job = { k: 'steam', t: 0, dur: mach('steam'), foam, temp: 60, h: SFX.loop('steam') };
    p.job.h.set({ mode: 'stretch', temp: 10 });
  };
  if (autoMachines() || mode() === 'barista' && false) { go(foamTarget()); return; }
  openFoamChoice(go);
}
function foamTarget() {
  for (const g of G.guests.filter(g => g.state === 'waiting').sort((a, b) => a.bornAt - b.bornAt)) { const c = cupFor(g); if (g.spec.milk && !g.spec.cold && !(c && c.drink.milk)) return g.spec.foam; }
  return 'med';
}
function startWater(c) {
  if (c.job) return;
  const o = orderOf(c), ml = (o && o.spec.water) || 120;
  c.job = { k: 'water', t: 0, dur: 2.2, ml, h: SFX.loop('water') };
  if (!c.drink.shot) c.drink.waterBeforeShot = true;
  c.job.layer = { k: 'water', ml: 0, color: c.drink.shot ? '#5a3522' : '#a8c6d0' }; c.drink.layers.push(c.job.layer);
}
function pourInto(p, c) {
  if (!p.milk || !c) return;
  if (!p.milk.steamed && !p.milk.cold) return;
  if (p.milk.cold && !p.milk.steamed) { coldMilk(c, p.milk.type, true); p.milk = null; return; }
  { const d = c.drink, o = orderOf(c), s = o ? o.spec : null, artOk = s ? s.artOk : ['cap', 'latte', 'tulip', 'glass'].includes(d.cup);
    if (artOk && d.shot && !d.milk && p.milk.foam > 8 && !window.__bcAutoArt && typeof openArt === 'function') {
      const need = s && s.art; if (need || (artSet().ask !== 'never' && !G.tutorial)) { W.sel = c; openArt(p, c, need); return; } } }
  p.job = { k: 'pour', t: 0, dur: 1.6, cup: c.id, h: SFX.loop('pour') };
  W.sel = c;
}
function coldMilk(c, type, fromPitcher) {
  if (!c || c.drink.milk) { toast('This cup already has milk'); return; }
  const o = orderOf(c), ml = o && o.spec.milk ? o.spec.milk : Math.round(CUPS[c.drink.cup].ml * 0.5);
  c.drink.milk = { type, ml, temp: 5, foam: 0, silky: 1, cold: true };
  c.drink.layers.push({ k: 'milk', ml, color: MILKS[type].color });
  if (c.drink.shot) c.drink.shotAfterMilk = false;
  SFX.play('pour'); W.sel = c;
}
function finishPour(p, artRes, cupGiven) {
  const c = cupGiven || cupById(p.job.cup); if (!c) { p.milk = null; return; }
  const d = c.drink, m = p.milk, o = orderOf(c), s = o ? o.spec : null;
  const ml = s && s.milk ? s.milk : Math.max(20, Math.round(CUPS[d.cup].ml - volume(d)) * 0.85);
  const wait = G.t - m.at, win = [20, 26, 40][tier('thermo')], stale = wait > win;
  d.milk = { type: m.type, ml, temp: m.temp - Math.max(0, wait - 8) * 0.4, foam: m.foam * (stale ? 0.6 : 1), silky: stale ? 0.3 : 1, cold: false, waited: wait };
  d.layers.push({ k: 'milk', ml, color: d.shot ? '#d7b48c' : MILKS[m.type].color });
  if (d.shotAt != null && G.t - d.shotAt > 28) d.staleShot = true;
  const artOk = s ? s.artOk : ['cap', 'latte', 'tulip', 'glass'].includes(d.cup);
  if (artRes !== undefined) { if (artRes) d.art = Object.assign({}, artRes, { score: clamp(artRes.score - (stale ? 0.2 : 0), 0.1, 1) }); }
  else if (artOk && d.shot && m.foam > 8) {
    const pat = (s && s.art) || 'heart';
    const F = s ? FOAMS[s.foam].range : [18, 28], fit = m.foam >= F[0] - 3 && m.foam <= F[1] + 3 ? 0.1 : -0.1;
    d.art = { pattern: pat, score: clamp(0.72 + [0, 0.08, 0.15][tier('pitcher')] + fit + (stale ? -0.3 : 0) + rnd(-0.06, 0.06) - (pat === 'rosetta' ? 0.04 : pat === 'tulip' ? 0.02 : 0), 0.1, 1) };
  }
  p.milk = null;
  SFX.play(d.art && d.art.score >= 0.8 ? 'sparkle' : 'glass');
  if (d.art) { const [x, y] = cupPos(c); addFloat(x, y - 56, `${LATTE_ART[d.art.pattern].name} ${Math.round(d.art.score * 100)}%`, '#fff', 12); }
}
function tickJobs(dt) {
  let changed = false;
  for (const p of W.pfs) {
    const j = p.job; if (!j) continue; j.t += dt;
    if (j.k === 'brew') { const c = cupById(j.cup), T = SHOTS[j.shot], f = clamp(j.t / j.dur, 0, 1); j.layer.ml = Math.max(0, (f - 0.2) / 0.8) * (T.yield[0] + T.yield[1]) / 2; if (j.h) j.h.set(f > 0.2 ? 0.8 : 0.1); if (!c) { if (j.h) j.h.stop(); p.job = null; p.st = 'used'; continue; } }
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); p.job = null; changed = true;
    if (j.k === 'grind') { const t = tier('grinder'), st = tier('spray'), mist = autoMist() || W.mist, loss = mist ? rnd(0, 1) * PREP.spray.loss[st] : rnd(0.05, PREP.spray.loss[0]);
      p.st = 'dosed'; p.prep = { dose: 18 + rnd(-1, 1) * [0.7, 0.35, 0.05][t] - loss, mist: mist ? st : 0 }; W.mist = false; SFX.play('click');
      if (!mist) W.mess = Math.min(9, (W.mess || 0) + 1);
      if (st) addFloat(52, 150, mist ? (autoMist() ? 'Auto-mist: no static' : 'No static') : `Static: −${loss.toFixed(1)} g`, mist ? '#9fd8f0' : '#f2b632', 11); }
    if (j.k === 'wdt') { const pr = p.prep = p.prep || { dose: 18 }; pr.wdt = tier('wdt'); addFloat(TAMP[0], TAMP[1] - 70, ['', 'WDT: most clumps gone', 'WDT: no clumps', 'Even, fluffy bed'][pr.wdt], '#7fe0cf', 12); SFX.play('tap'); }
    if (j.k === 'dist') { (p.prep = p.prep || { dose: 18 }).lev = 1; addFloat(TAMP[0], TAMP[1] - 70, 'Level bed', '#7fe0cf', 12); SFX.play('tap'); }
    if (j.k === 'tamp') { p.st = 'tamped'; const pr = p.prep = p.prep || { dose: 18 }; Object.assign(pr, { dist: prepBed(pr), tamp: tier('tamper') ? 15 : rnd(12.5, 17.5) }); SFX.play('knock'); const tags = [tier('tamper') ? '15 kg' : ''].filter(Boolean); if (tags.length) addFloat(TAMP[0], TAMP[1] - 70, tags.join(' · '), '#7fe0cf', 12); }
    if (j.k === 'brew') {
      const c = cupById(j.cup), T = SHOTS[j.shot], v = [2.2, 1.2, 0.5][tier('scale')] * mach('shot'), pr = p.prep || { dose: 18, dist: 0.9, tamp: 15 };
      const scr = autoScreen() ? 3 : (pr.screen || 0), channel = Math.random() < chanChance(pr.dist, scr);
      const y = (T.yield[0] + T.yield[1]) / 2 + rnd(-1, 1) * v, tm = (T.time[0] + T.time[1]) / 2 + rnd(-1, 1) * v * 1.5 * PREP.screen.time[scr] - (channel ? 4 : 0);
      c.drink.shot = { yield: y, time: tm, dose: pr.dose, tamp: pr.tamp, dist: pr.dist, channel, screen: scr, mist: pr.mist || 0, wdt: pr.wdt || 0 }; j.layer.ml = y; p.chan = channel;
      c.drink.shotAt = G.t; if (c.drink.milk) c.drink.shotAfterMilk = true;
      p.st = 'used'; SFX.play('click');
      (W.grpShot = W.grpShot || [])[p.loc.i] = { y, tm, ok: inRange(y, T.yield) && inRange(tm, T.time) && !channel };
      { const [bx] = pfPos(p), tg = channel ? 'Channeled shot' : tier('scale') === 2 ? `Auto-stop ${y.toFixed(0)} g` : tier('scale') ? `${y.toFixed(0)} g in ${tm.toFixed(0)} s` : (tier('portafilter') || scr) ? 'Even extraction' : ''; if (tg && !smartScreens()) addFloat(bx, TRAY_Y - 60, tg, channel ? '#e2564a' : '#7fe0cf', 11); }
    }
  }
  for (const p of W.pits) {
    const j = p.job; if (!j) continue; j.t += dt;
    if (j.k === 'steam' && j.h) j.h.set({ mode: j.t / j.dur < 0.4 ? 'stretch' : 'texture', temp: 10 + j.t / j.dur * 52 });
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); changed = true;
    if (j.k === 'steam') { const F = FOAMS[j.foam].range, tv = mach('temp') * mach('th'), m = p.milk;
      p.job = null; p.milk = { type: m.type, ml: m.ml, foam: (F[0] + F[1]) / 2 + rnd(-1, 1) * mach('foam') * (MILKS[m.type].foamy || 1), temp: 60 + rnd(-1, 1) * tv, steamed: true, cold: false, at: G.t, foamKind: j.foam }; SFX.play('click'); if (tier('thermo')) { const [px, py] = pitPos(p); addFloat(px, py - 60, (tier('thermo') === 2 ? 'Auto-stop ' : '') + Math.round(p.milk.temp) + '°C', '#7fe0cf', 11); } }
    else if (j.k === 'pour') { finishPour(p); p.job = null; const back = [...Array(pitcherCount()).keys()].find(i => !pitAt('rest', i)); if (p.loc.k === 'wand' && back != null) p.loc = { k: 'rest', i: back }; }
  }
  for (const c of W.cups) {
    const j = c.job; if (!j) continue; j.t += dt;
    if (j.k === 'water') j.layer.ml = clamp(j.t / j.dur, 0, 1) * j.ml;
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); c.job = null; changed = true;
    if (j.k === 'water') c.drink.water = j.ml; else coldCupDone(c, j);
  }
  if (coldTick(dt)) changed = true;
  return changed;
}
function pumpsOk(s, d) { const ks = new Set([...Object.keys(s.pumps), ...Object.keys(d.pumps)]); for (const k of ks) if ((s.pumps[k] || 0) !== (d.pumps[k] || 0)) return false; return true; }
function topsOk(s, d) { return s.toppings.every(k => d.toppings.includes(k)); }

// ---------------- Guests ----------------
function spawnGuest(spec, opts = {}) {
  const lv = G.replay ? G.replay.lv : S.lvl;                     // a practice replay uses its stage's menu and guests (replay.js)
  const types = Object.entries(GUEST_TYPES).filter(([k, t]) => !t.lvl || t.lvl <= lv);
  let r = Math.random() * types.reduce((a, [, t]) => a + t.w, 0), type = 'regular';
  for (const [k, t] of types) { r -= t.w; if (r <= 0) { type = k; break; } }
  spec = spec || (G.replay ? rpSpec() : genSpec(lv));
  const used = G.guests.filter(g => g.state !== 'leaving').map(g => g.slot); let slot = 0; while (used.includes(slot)) slot++;
  if (opts.type) type = opts.type;
  const steps = buildSteps(spec).length;
  const maxP = (70 + steps * 16 + (spec.art ? 10 : 0)) * GUEST_TYPES[type].patience * (1 + 0.1 * tier('decor')) * (mode() === 'easy' ? 1.5 : 1) * calmPatience();   // calmer from level 6 (helpers.js)
  const g = { id: G.nextId++, name: opts.name || pick(NAMES), type: opts.type || type, spec, patience: maxP * (opts.pf || 1), maxP, slot, state: 'walking', bornAt: G.t, rush: isRush(), drink: newDrink(),
    look: opts.look || { skin: pick(SKINS), hair: pick(HAIRS), style: Math.floor(Math.random() * 6), shirt: pick(SHIRTS), acc: Math.floor(Math.random() * 6), hat: pick(SHIRTS) } };
  if (G.practice || G.tutorial) g.type = 'regular';
  try { tbRollHere(g); } catch (e) {}                             // for here or to go (tables.js)
  try { g.tag = tagPick(); } catch (e) {}                         // colour and shape for the name on their cup (helpers.js)
  G.guests.push(g); if (!opts.quiet) SFX.play('door');
  return g;
}
function removeGuest(g, how) {
  g.state = 'leaving'; g.left = how; g.leftAt = G.t;
  for (const c of W.cups) if (c.forId === g.id) c.forId = null;
  if (G.focusId === g.id) G.focusId = null;
}
function isRush() { const f = G.t / G.dur; return G.running && !G.practice && !G.tutorial && f > 0.35 && f < 0.65; }
function walkout(g) {
  if (G.practice || G.tutorial) return;
  if (G.replay) { rpWalkout(g); return; }
  G.res.walkouts++; S.stats.walkouts++; S.rep = clamp(S.rep * 0.9 + 0.4, 0, 5);
  g.mood = 0; SFX.play('walkout'); toast(`${g.name} got tired of waiting and left`, 'warn');
  G.res.xp -= 12; addXp(-12); G.combo = 0;
  try { starWalkout(g); } catch (e) {}
  removeGuest(g, 'walkout');
}
function serveCup(c, g) {
  if (!g || g.state !== 'waiting') return;
  if (tagWrong(c, g)) return;                                     // another guest's name is on this cup (helpers.js)
  W.cups = W.cups.filter(x => x !== c); if (W.sel === c) W.sel = null;
  SFX.play('bell');
  const ev = evaluate(g, c.drink); ev.artScore = c.drink.art ? c.drink.art.score : 0; const sp = clamp(g.patience / g.maxP, 0, 1), T = GUEST_TYPES[g.type], mul = MODES[mode()].pay;
  const combo = !G.practice && !G.tutorial && G.t - (G.lastServe || -99) < 12 ? (G.combo || 1) + 1 : 1; G.combo = combo; G.lastServe = G.t;
  let coins = 0, tip = 0, xp = 0;
  if (G.replay) rpServe(g, ev, c, sp, combo, mul);                // practice replay: points only, no progress (replay.js)
  else if (!G.practice && !G.tutorial) {
    coins = Math.round(g.spec.price * (0.6 + ev.q * 0.8) * mul);
    tip = Math.round(g.spec.price * ev.q * ev.q * (calmOn() ? 0.4 + 0.6 * sp : sp) * T.tip * (tier('tipjar') ? 1.2 : 1) * mul);
    if (!g.spec.art && c.drink.art && c.drink.art.poured) { const at = Math.round((1 + 5 * c.drink.art.score) * mul); tip += at; addGFloat(g.slot, 40, `+${at} art tip`, '#fbf4e6', 13); }
    if (tier('pastry') && ev.stars >= 4) { coins += 2; addGFloat(g.slot, 30, '+2 pastry', '#e0b060', 13); }
    if (typeof farmOnServe === 'function') { try { tip += farmOnServe(g, ev, mul); } catch (e) {} }
    try { tip += campTip(g, c, mul); } catch (e) {}
    try { tip += gpTip(g, c, tip); } catch (e) {}                   // plaques and fame (cup.js)
    try { tip += starServed(g, ev, c, tip); } catch (e) {}           // star guests rate and sign (stars.js)                 // camp arts: bigger art tips (camps.js)   // partner bean: origin tip, trust, certificates
    const points = Math.round((ev.q * 100 + sp * 40 + (c.drink.art ? c.drink.art.score * 30 : 0)) * mul);
    xp = [0, -8, 1, 6, 10, 14][ev.stars] + (c.drink.art && c.drink.art.score > 0.8 ? 3 : 0);
    if (combo >= 2) { const b = (Math.min(combo, calmOn() ? 5 : 99) - 1) * 4; coins += b; G.res.combos = Math.max(G.res.combos || 0, combo); addGFloat(g.slot, 62, `Combo ×${combo}`, '#b9a6ff', 16); SFX.play('combo'); }
    try { coins += calmServe(g, ev, c, sp, mul); } catch (e) {}   // the line, masterpiece fame, bar clear (helpers.js)
    try { hpServed(c, g, ev); } catch (e) {}
    const R = G.res; R.served++; R.stars.push(ev.stars); R.coins += coins + tip; R.tips += tip; R.points += points; R.xp += xp; if (g.rush) R.rush++;
    S.coins += coins + tip; S.rep = clamp(S.rep * 0.9 + ev.stars * 0.1, 0, 5);
    S.stats.served++; if (ev.stars === 5) S.stats.five++;
    S.stats.streak5 = ev.stars === 5 ? (S.stats.streak5 || 0) + 1 : 0; S.stats.bestStreak = Math.max(S.stats.bestStreak || 0, S.stats.streak5);
    if (combo >= 2) S.stats.bestCombo = Math.max(S.stats.bestCombo || 0, combo);
    if (g.shotScore >= 0.9) S.stats.perfectShots = (S.stats.perfectShots || 0) + 1;
    if (g.shotScore >= 0.9 && c.drink.shot && c.drink.shot.mist && c.drink.shot.wdt && c.drink.shot.screen) S.stats.prepShots = (S.stats.prepShots || 0) + 1;   // full prep (prep tools, build 122)
    S.stats.drinks[g.spec.id] = (S.stats.drinks[g.spec.id] || 0) + 1;
    if (g.shotScore >= 0.9) R.perfShots = (R.perfShots || 0) + 1; if (g.milkScore >= 0.9) R.perfMilks = (R.perfMilks || 0) + 1; if (R.drinks) R.drinks[g.spec.id] = (R.drinks[g.spec.id] || 0) + 1;
    if (c.drink.art) S.stats.bestArt = Math.max(S.stats.bestArt, c.drink.art.score);
    if (c.drink.art && c.drink.art.score >= 0.7) S.stats.artServed = (S.stats.artServed || 0) + 1;   // for the camps unlock
    try { achServe(g, ev, c); } catch (e) {}                         // achievement cards: praise and counts (achieve.js)
    questEvent('drink', g.spec.id); if (ev.stars === 5) questEvent('five');
    if (g.shotScore >= 0.9) questEvent('shot'); if (g.milkScore >= 0.9) questEvent('milk');
    if (c.drink.art && c.drink.art.score >= 0.75) questEvent('art');
    if (c.drink.milk && PLANT_MILKS.includes(c.drink.milk.type)) questEvent('plant');
    if (g.rush) questEvent('rush');
    addXp(xp); addGFloat(g.slot, 84, `+${coins + tip}`, '#f2b632', 18);
    setTimeout(() => SFX.play(ev.stars >= 3 ? 'coin' : 'fail'), 300);
  }
  addGFloat(g.slot, 46, '★'.repeat(ev.stars), '#f2b632', 18);
  g.mood = ev.stars >= 4 ? 2 : ev.stars >= 3 ? 1 : 0;
  const words = ['', 'Not quite', 'Could be better', 'Good drink', 'Great drink!', 'Perfect cup!'];
  const worst = ev.items.filter(i => i.s < 0.85).sort((a, b) => a.s - b.s)[0];
  if (!G.practice && !G.tutorial) toast(`${g.name}: ${words[ev.stars]}${worst ? ' · ' + worst.label + ': ' + worst.note : ''}`, ev.stars <= 2 ? 'warn' : ev.stars >= 4 ? 'good' : '');
  if (!G.practice && !G.tutorial && !G.replay) { try { tbSeat(g, ev); } catch (e) {} }   // a for-here guest takes the drink to a table (tables.js)
  removeGuest(g, 'served');
  if (G.tutorial) { tutorialDone(ev); return; }
  if (G.practice) { setTimeout(() => showResult(g, ev), 600); return; }
  updateTop(); save();
}
function showResult(g, ev) {
  const words = ['', 'Not quite', 'Could be better', 'Good drink', 'Great drink!', 'Perfect cup!'];
  openSheet(`<h2>${words[ev.stars]}</h2><p class="note">${g.spec.name} · quality ${Math.round(ev.q * 100)}%</p>${starRow(ev.stars)}${checkList(ev.items)}
    <button class="big" id="resOk">Back to recipes</button>`, true);
  $('resOk').onclick = () => { closeSheet(); endPractice(); openRecipes(); };
}

// ---------------- Foam choice (Barista and Pro) ----------------
function openFoamChoice(go) {
  const box = $('choiceBox');
  box.innerHTML = `<div class="choice"><b>How much foam?</b><small class="note">Thin for flat whites and cortados, silky for lattes, thick for cappuccinos, a dollop for macchiatos.</small>
    <div class="pair">${['thin', 'med', 'thick', 'dollop'].map(k => `<button class="big warm" data-f="${k}">${FOAMS[k].name}</button>`).join('')}</div><button class="big red" id="fNo">Cancel</button></div>`;
  box.hidden = false;
  box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { box.hidden = true; go(b.dataset.f); });
  $('fNo').onclick = () => { box.hidden = true; };
}

// ---------------- Hints: what to drag where ----------------
function waitingOrders() { return G.guests.filter(g => g.state === 'waiting' && !g.hpJob).sort((a, b) => (a.id === G.focusId ? -1 : 0) - (b.id === G.focusId ? -1 : 0) || a.bornAt - b.bornAt); }
// The milk spec for the hint bar: amount, foam and temperature this order needs
function milkHint(s) { const F = FOAMS[s.foam]; return `${s.milk} ml, ${F.name.toLowerCase()} ${F.range.join('–')}%, ${s.temp.join('–')} °C`; }
function milkSteps(g, c, why = '') {
  const s = g.spec, mh = milkHint(s), fn = FOAMS[s.foam].name.toLowerCase();
  const ready = W.pits.find(p => p.milk && p.milk.steamed && !p.job && G.t - p.milk.at < [20, 26, 40][tier('thermo')]);
  if (ready) return c ? { text: `Pour the steamed milk (${fn}): drag the pitcher onto ${g.name}'s cup`, from: 'pit:' + ready.id, to: 'cup:' + c.id } : null;
  const steaming = W.pits.find(p => p.job && p.job.k === 'steam');
  if (steaming) return { wait: true, text: 'The milk is steaming…' };
  const stale = W.pits.find(p => p.milk && p.milk.steamed && !p.job);
  if (stale) return { text: 'That milk waited too long and separated. Pour it out in the knock box.', from: 'pit:' + stale.id, to: 'knock' };
  const onWand = W.pits.find(p => p.loc.k === 'wand' && p.milk && !p.milk.steamed);
  if (onWand) return { text: autoMachines() ? `Tap the steam wand: ${mh}${why}` : `Tap the steam wand and pick ${fn} ${FOAMS[s.foam].range.join('–')}%: ${s.milk} ml, ${s.temp.join('–')} °C${why}`, from: 'wand:' + onWand.loc.i };
  const wrong = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type !== s.milkType && !W.pits.some(q => q !== p && !q.milk));
  if (wrong) return { text: 'That pitcher has the wrong milk. Pour it out.', from: 'pit:' + wrong.id, to: 'knock' };
  const filled = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type === s.milkType);
  const freeWand = wandXs().findIndex((x, i) => !pitAt('wand', i));
  if (filled && freeWand >= 0) return { text: `Hang the pitcher on the steam wand${why} · ${mh}`, from: 'pit:' + filled.id, to: 'wand:' + freeWand };
  const empty = W.pits.find(p => !p.milk && !p.job);
  if (empty) return { text: `Fill a pitcher with ${MILKS[s.milkType].name.toLowerCase()}${why} · ${mh}`, from: 'milk:' + s.milkType, to: 'pit:' + empty.id };
  return { wait: true, text: 'Waiting for a free pitcher…' };
}
function shotSteps(g, c) {
  const pfs = W.pfs;
  if (c.loc.k !== 'tray') {
    const ready = groupXs().findIndex((x, i) => !cupAt('tray', i) && pfAt({ k: 'group', i }) && pfAt({ k: 'group', i }).st === 'tamped');
    const free = ready >= 0 ? ready : groupXs().findIndex((x, i) => !cupAt('tray', i) && !(pfAt({ k: 'group', i }) && pfAt({ k: 'group', i }).job));
    if (free >= 0 && (ready >= 0 || pfs.some(p => p.st === 'tamped' || p.st === 'dosed' || (p.job && p.job.k !== 'brew')))) return { text: `Slide ${g.name}'s cup under the group head`, from: 'cup:' + c.id, to: 'tray:' + free };
  }
  const gi = c.loc.k === 'tray' ? c.loc.i : -1;
  const inG = gi >= 0 ? pfAt({ k: 'group', i: gi }) : null;
  if (inG && inG.job && inG.job.k === 'brew') return { wait: true, text: 'The shot is pulling…' };
  if (inG && inG.st === 'tamped') return { text: 'Tap the brew button to pull the shot', from: 'brew:' + gi, fromR: 16 };
  const onMat0 = pfAt({ k: 'tamp' });
  if (onMat0 && onMat0.st === 'tamped' && !onMat0.job && tier('screen') && !autoScreen() && !(onMat0.prep && onMat0.prep.screen)) return { text: 'Lay the puck screen on the tamped coffee', from: 'screen', to: 'pf:' + onMat0.id };
  const tamped = pfs.find(p => p.st === 'tamped' && p.loc.k !== 'group');
  if (tamped) { const tg = gi >= 0 && !inG ? gi : groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); if (tg >= 0) return { text: 'Lock the portafilter into the group head', from: 'pf:' + tamped.id, to: 'group:' + tg }; }
  const onMat = pfAt({ k: 'tamp' });
  if (onMat && onMat.job) return { wait: true, text: { wdt: 'Stirring out the clumps…', dist: 'Leveling the coffee…' }[onMat.job.k] || 'Tamping…' };
  if (onMat && onMat.st === 'dosed' && tier('wdt') && !(onMat.prep && onMat.prep.wdt)) return { text: tier('wdt') === 3 ? 'Drag the spinning WDT onto the coffee' : 'Drag the WDT tool onto the coffee to break up clumps', from: 'wdt', to: 'pf:' + onMat.id };
  if (onMat && onMat.st === 'dosed' && tier('dist') && !(onMat.prep && onMat.prep.lev)) return { text: 'Drag the distributor onto the coffee to level it', from: 'dist', to: 'pf:' + onMat.id };
  if (onMat && onMat.st === 'dosed') return { text: 'Tap the tamper to press the coffee flat (15 kg)', from: 'tamper', fromR: 22 };
  const onG = pfAt({ k: 'grinder' });
  if (onG && onG.job) return { wait: true, text: 'The grinder is dosing 18 g…' };
  if (onG && onG.st === 'dosed' && !onMat) return { text: 'Drag the dosed portafilter to the tamping mat', from: 'pf:' + onG.id, to: 'tamp' };
  const mistIt = tier('spray') && !autoMist() && !W.mist;
  if (onG && onG.st === 'empty' && mistIt) return { text: 'Mist the beans with the spray before you grind', from: 'spray', to: 'grinder' };
  if (onG && onG.st === 'empty') return { text: 'Tap the grinder to dose 18 g of coffee', from: 'grinder', fromR: 30 };
  if (inG && inG.st === 'used') return { text: 'Knock out the used puck', from: 'pf:' + inG.id, to: 'knock' };
  if (!onG) {
    const empty = (inG && inG.st === 'empty' && !inG.job) ? inG : pfs.find(p => p.st === 'empty' && !p.job);
    if (empty && mistIt) return { text: 'Mist the beans with the spray, then grind', from: 'spray', to: 'grinder' };
    if (empty) return { text: 'Drag an empty portafilter under the grinder', from: 'pf:' + empty.id, to: 'grind' };
    const used = pfs.find(p => p.st === 'used' && !p.job);
    if (used) return { text: 'Knock out the used puck so you can grind fresh coffee', from: 'pf:' + used.id, to: 'knock' };
  }
  return { wait: true, text: 'Every portafilter is busy…' };
}
const planFor = g => stationFix(planHere(g));   // a step on the other bar becomes "switch bars" (cold.js)
function planHere(g) {
  const s = g.spec, c = cupFor(g);
  if (!c) { const i = freeSlot(); return i >= 0 ? { text: `Drag ${/^[aeiou]/i.test(CUPS[s.cup].name) ? 'an' : 'a'} ${CUPS[s.cup].name.toLowerCase()} (${CUPS[s.cup].size}) onto your counter for ${g.name}`, from: 'stack:' + s.cup, to: 'slot:' + i } : { wait: true, text: 'Your counter is full. Serve or throw out a cup.' }; }
  const d = c.drink;
  if (s.ice && !d.ice) return { text: 'Scoop ice into the glass first', from: 'ice', to: 'cup:' + c.id };
  if (s.iceCream && !d.iceCream) return { text: 'Add a scoop of gelato', from: 'icecream', to: 'cup:' + c.id };
  for (const [k, n] of Object.entries(s.pumps)) if ((d.pumps[k] || 0) < n) return { text: `Syrup goes in before the shot: ${SYRUPS[k].name.toLowerCase()} ${(d.pumps[k] || 0)} of ${n} pumps`, from: 'syr:' + k, to: 'cup:' + c.id };
  if (s.water && s.waterFirst && !d.water) return waterSteps(c, ' first, so the crema stays on top');
  if (s.coldWater && !d.coldWater) return { text: `Pour ${s.coldWater} ml cold water from the fridge over the ice`, from: 'cwater', to: 'cup:' + c.id };
  if (s.coldBrew && !d.coldBrew) return { text: `Pour ${s.coldBrew} ml cold brew from the fridge over the ice`, from: 'cbrew', to: 'cup:' + c.id };
  if (s.cold && s.milk && !d.milk) return { text: `Pour cold ${MILKS[s.milkType].name.toLowerCase()} over the ice`, from: 'milk:' + s.milkType, to: 'cup:' + c.id };
  if (s.shotLast && s.milk && !d.milk) return milkSteps(g, c, ' (milk first for this one)');
  if (s.shot && !d.shot) {
    const sp = shotSteps(g, c);
    if (sp.wait && s.milk && !s.cold && !d.milk) { const mp = milkSteps(g, null, ' while the shot is going'); if (mp && !mp.wait) return mp; }
    return sp;
  }
  if (s.water && !s.waterFirst && !d.water) return waterSteps(c, '');
  if (s.milk && !s.cold && !d.milk) return milkSteps(g, c);
  { const cs = coldSteps(g, c); if (cs) return cs; }
  if (s.whip && !d.whip) return { text: 'Top it with whipped cream', from: 'whip', to: 'cup:' + c.id };
  for (const k of s.toppings) if (!d.toppings.includes(k)) return { text: `Finish with ${TOPPINGS[k].name.toLowerCase()}`, from: 'top:' + k, to: 'cup:' + c.id };
  return { text: `${g.name}'s ${s.name.toLowerCase()} is ready. Drag it up to ${g.name}!`, from: 'cup:' + c.id, to: 'guest:' + g.id, urgent: true };
}
function waterSteps(c, why) {
  if (c.job) return { wait: true, text: 'Pouring hot water…' };
  if (c.loc.k !== 'water') return cupAt('water') ? { wait: true, text: 'The water spout is busy…' } : { text: `Put the cup under the hot water spout${why}`, from: 'cup:' + c.id, to: 'water' };
  return { text: 'Tap the hot water spout', from: 'water', fromR: 20 };
}
function nextHint() {
  if (!G.running) return { text: S.tutDone ? 'The café is closed.' : 'Learn the bar in a short guided latte.' };
  const os = waitingOrders();
  if (!os.length) return { text: G.tutorial ? 'Your first guest is coming in…' : 'Waiting for the next guest…' };
  let firstWait = null;
  for (const g of os) { const p = planFor(g); if (!p.wait) return Object.assign(p, { g }); if (!firstWait) firstWait = Object.assign(p, { g }); }
  return firstWait;
}
let hintKey = '';
function applyHint() {
  const go = $('goBtn'); if (go) { go.hidden = G.running; go.textContent = S.tutDone ? 'Open the café' : 'Start the tutorial'; }
  const m = mode(), h = nextHint();
  if (G.t < recipeUntil && G.running) { if (h) h.show = m === 'easy' || G.tutorial; curHint = m === 'pro' && !G.tutorial ? null : h; stationBtn(); return; }
  if (h) h.show = m === 'easy' || G.tutorial;
  curHint = m === 'pro' && !G.tutorial && G.running ? null : h;
  const text = curHint ? (G.tutorial && curHint.from ? tutWhy(curHint) : curHint.text) : '';
  if (curHint && curHint.show && !drag && !pan) {
    const hk = curHint.text;
    if (picked && curHint.from && curHint.from === picked.it && curHint.to && !curHint.to.startsWith('guest:')) { const p = keyPos(curHint.to); if (p) camShow(p[1]); }
    else if (!picked && curHint.from && hk !== applyHint.lastCam) { applyHint.lastCam = hk; const p = keyPos(curHint.from); if (p) camShow(p[1]); }
  }
  if (text !== hintKey) { hintKey = text; $('hintText').textContent = text; }
  $('hint').className = curHint && curHint.urgent ? 'urgent' : G.tutorial ? 'tut' : '';
  stationBtn();
}
const TUT_WHY = {
  stack: 'Every drink starts with the right cup.', grind: 'Baristas grind fresh for every shot.', grinder: '18 g of coffee goes into the portafilter.',
  tamp: 'Tamping makes a flat, even bed.', tamper: 'Even pressure means water flows evenly through the coffee.', group: 'Lock it in tight.',
  brew: 'A double shot: about 36 g of espresso in 28 seconds.', tray: 'The shot pours straight into the cup.', milk: 'Steam only what you need.',
  wand: 'Real baristas steam while the shot pulls, so both finish together.', pit: '', guest: 'Serve it while it is hot!'
};
function tutWhy(h) { const base = (h.to || h.from).split(':')[0], k = h.from.split(':')[0]; const extra = TUT_WHY[base] || TUT_WHY[k] || ''; return h.text + (extra ? '. ' + extra : ''); }

// ---------------- Tutorial ----------------
function startTutorial() {
  closeSheet(); resetWorld();
  Object.assign(G, { running: true, practice: false, tutorial: true, replay: null, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], lounge: [], lz: {}, focusId: null, ended: false, res: null, floats: [] });
  renderAll();
  const s = specFor(DRINK.latte, 20, false); s.art = 'heart';
  G.tutSpec = s; G.tutSpawnAt = 0.4;
}
function tutorialDone(ev) {
  G.tutorial = false; G.running = false; S.tutDone = true; save(); renderAll();
  openSheet(`<h2>You made a latte!</h2>${starRow(ev.stars)}
    <p>That's the real workflow with your own hands: cup, grind, tamp, lock in and pull the shot, steam the milk while it pulls, pour, serve.</p>
    <ul class="checks"><li class="g"><i>1</i><span>Machines keep running<small>The grinder, the shot and the steam wand work by themselves. Start the next drink while they run.</small></span></li>
    <li class="g"><i>2</i><span>Tap shortcuts<small>Tap a cup stack to put a cup down. Tap a cup, then tap syrups or toppings to add them.</small></span></li>
    <li class="g"><i>3</i><span>Serve fresh, serve fast<small>Shots and steamed milk lose quality if they wait. Serving back to back is a combo.</small></span></li></ul>
    <button class="big" id="tutGo">Open the café</button>`, true);
  $('tutGo').onclick = startShift;
}

// ---------------- Shift flow ----------------
function startShift() {
  SFX.init(); startAudio(); closeSheet();
  if (!S.tutDone) { startTutorial(); return; }
  resetWorld();
  Object.assign(G, { running: true, practice: false, tutorial: false, replay: null, t: 0, dur: 200 + Math.min(S.lvl, 20) * 6, spawnIn: 1, guests: [], lounge: [], lz: {}, focusId: null, ended: false, floats: [], combo: 0, lastServe: -99,
    res: { served: 0, walkouts: 0, stars: [], coins: 0, tips: 0, points: 0, xp: 0, rush: 0, quests: 0, combos: 0, lvl0: S.lvl, perfShots: 0, perfMilks: 0, drinks: {}, arts: [], t0: Date.now() } });
  renderAll(); toast('Café is open!', 'good');
  try { farmShiftStart(); } catch (e) {}
  try { starShiftStart(); } catch (e) {}
  try { tbShiftStart(); } catch (e) {}
  try { hpShiftStart(); } catch (e) {}
}
function startPractice(id) {
  SFX.init(); startAudio(); closeSheet(); resetWorld();
  Object.assign(G, { running: true, practice: true, tutorial: false, replay: null, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], lounge: [], lz: {}, focusId: null, ended: false, res: null, floats: [], hp: null, pracHelp: hpPracOn() });   // With helpers switch (helpers.js)
  renderAll();
  spawnGuest(specFor(DRINK[id], S.lvl, false), { name: 'Practice' });
}
function endPractice() { G.practice = false; G.running = false; G.guests = []; resetWorld(); renderAll(); }
function endShift() {
  if (G.replay) { rpEnd(); return; }
  try { tbSettle(); } catch (e) {}                                // guests still at the tables pay and go (tables.js)
  G.running = false; G.ended = true; resetWorld();
  const R = G.res, avg = R.stars.length ? R.stars.reduce((a, b) => a + b, 0) / R.stars.length : 0;
  const clean = R.walkouts === 0 && R.served > 0 && !R.early;
  if (clean) questEvent('clean');
  questEvent('coins', R.coins);
  try { if (window.bcTrack) window.bcTrack('shift'); } catch (e) {}
  S.stats.shifts++; S.stats.bestShift = Math.max(S.stats.bestShift, R.points); if (clean) S.stats.cleanShifts = (S.stats.cleanShifts || 0) + 1;
  let grade = R.served === 0 ? 'D' : avg >= 4.6 && R.walkouts === 0 ? 'S' : avg >= 4 && R.walkouts <= 1 ? 'A' : avg >= 3.2 ? 'B' : avg >= 2.4 ? 'C' : 'D';
  if (R.early && grade === 'S') grade = 'A';
  if (grade === 'S') S.coins += 40;
  const secs = R.t0 ? (Date.now() - R.t0) / 1000 : 0; bcPlayTick();   // play time is counted while the game is on screen
  save(); updateTop(); renderAll();
  try { bcStatsShift(R, grade, avg, secs); } catch (e) {}
  try { jnCheck(); } catch (e) {}
  openSheet(`<h2>${R.early ? 'Shift ended early' : 'Shift complete'}</h2><div class="grade">${grade}</div>
    <p class="note" style="text-align:center">${R.early ? `You closed up early${R.left ? ` and ${R.left} waiting guest${R.left > 1 ? 's' : ''} went home` : ''}. You kept everything you earned.` : grade === 'S' ? 'Flawless service. +40 coin bonus.' : grade === 'A' ? 'A great shift.' : grade === 'B' ? 'Solid work. Watch the details.' : 'Tough shift. Start the machines early and keep them busy.'}</p>
    <div class="res"><div><b>${R.served}</b><span>guests served</span></div><div><b>${R.walkouts}</b><span>walked out</span></div><div><b>${avg ? avg.toFixed(1) : '–'}</b><span>average stars</span></div>
    <div><b>${R.coins}</b><span>coins (${R.tips} tips)</span></div><div><b>×${R.combos || 1}</b><span>best combo</span></div><div><b>${R.xp >= 0 ? '+' : ''}${R.xp}</b><span>XP</span></div></div>
    <p>${R.lvlUp ? `You reached <b>level ${S.lvl}</b>, ${rankName(S.lvl)}.` : R.lvlDown ? `You dropped to level ${S.lvl}.` : `Level ${S.lvl}: ${S.xp} / ${xpNeed(S.lvl)} XP.`} Café rating ${S.rep.toFixed(1)} stars.</p>
    ${typeof jnSummary === 'function' ? jnSummary() : ''}
    ${typeof farmSummary === 'function' ? farmSummary() : ''}
    ${typeof starSummary === 'function' ? starSummary() : ''}
    ${typeof tbSummary === 'function' ? tbSummary() : ''}
    ${typeof hpSummary === 'function' ? hpSummary() : ''}
    <div class="pair"><button class="big" id="againBtn">Next shift</button><button class="big warm" id="shopBtn2">Upgrades</button></div>
    <button class="big ghost bragGo" id="bragBtn2">Brag about it</button>
    <button class="big ghost" id="homeBtn2" style="margin-top:8px">Go outside</button>`, true);
  $('againBtn').onclick = startShift; $('shopBtn2').onclick = openShop; $('bragBtn2').onclick = () => openBrag(); $('homeBtn2').onclick = () => openHome();
  jnBind(jnSumRefresh); try { farmBindSummary(() => openHome()); } catch (e) {}
}

// ---------------- Main loop ----------------
let last = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try { tick(dt); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (G.paused || G.artOpen || G.gdOpen) { if (++frameN % 3 === 0) { liveScene(); liveGuests(); } return; }
  if (frameN % 150 === 0) saveShift();
  if (G.running) {
    G.t += dt;
    if (G.tutorial && G.tutSpec && G.t >= G.tutSpawnAt) { const g = spawnGuest(G.tutSpec, { name: 'Mia' }); G.tutSpec = null; G.focusId = g.id; }
    for (const g of G.guests) if (g.state === 'walking' && G.t - g.bornAt >= 0.9) g.state = 'waiting';
    if (!G.practice && !G.tutorial) {
      if (!G.replay) { try { starTick(); } catch (e) {} }
      G.spawnIn -= dt;
      const here = G.guests.filter(g => g.state !== 'leaving').length;
      if (G.spawnIn <= 0 && G.t < G.dur) {
        if (here < capacity() && !lzWaiting()) spawnGuest(); else if (!G.replay) loungeAdd();   // a full counter: the waiting area (lounge.js)
        const base = G.replay ? clamp(26 - G.replay.lv * 0.8 - 2, 10, 28) : calmSpawnBase();   // calmer from level 6 (helpers.js)
        G.spawnIn = base * (mode() === 'easy' ? 1.25 : 1) * (isRush() ? 0.6 : 1) / (tier('sign') ? 1.2 : 1) / (G.replay ? 1 : tbPull()) * (G.busy ? 0.8 : 1) * rnd(0.8, 1.2);
      }
      if (!G.replay) { loungeTick(dt); tablesTick(dt); try { hpTick(); } catch (e) { console.error(e); } }
      for (const g of G.guests) { if (g.state !== 'waiting' || g.frozenUntil > G.t) continue; g.patience -= dt; if (g.patience <= 0) walkout(g); }
      if (G.t >= G.dur && !G.guests.some(g => g.state !== 'leaving') && !lzWaiting() && !G.ended) endShift();
    }
    else if (G.practice && G.pracHelp) { try { hpTick(); } catch (e) { console.error(e); } }   // recipe practice with helpers (helpers.js)
  }
  G.guests = G.guests.filter(g => !(g.state === 'leaving' && (!G.running || G.t - g.leftAt > 1)));
  if (W.tamping) {}
  tickJobs(dt); tickCam(dt);
  if (++frameN % 2 === 0) { liveScene(); liveGuests(); }
  if (frameN % 6 === 0) { applyHint(); liveClock(); try { hpSync(); } catch (e) {} if (machOpen) renderMachine(); }
  if (frameN % 30 === 0) SFX.scene(G.running ? 'cafe' : 'street');
}
function liveClock() {
  { const cs = $('clockStat'); if (cs) { cs.classList.toggle('rp', !!(G.replay && G.running)); cs.setAttribute('aria-label', G.replay && G.running ? 'Practice replay clock' : 'Café clock'); } }
  if (G.running && !G.practice && !G.tutorial) {
    const mins = Math.min(1, G.t / G.dur) * 240, h = 7 + Math.floor(mins / 60), m = Math.floor(mins % 60);
    $('clock').textContent = G.t >= G.dur ? 'Closing' : `${h}:${String(m).padStart(2, '0')}`; $('rushTag').hidden = !isRush();
  } else { $('clock').textContent = G.tutorial ? 'Tutorial' : G.practice ? 'Practice' : 'Closed'; $('rushTag').hidden = true; }
}

// ---------------- Bar view: everything in progress, with numbers and countdowns ----------------
function cremaLeft(c) {
  const d = c.drink, o = orderOf(c);
  if (!d.shot || d.shotAt == null) return null;
  const needsMore = o ? (o.spec.milk && !d.milk) || (o.spec.water && !d.water) : false;
  if (!needsMore) return null;
  return 28 - (G.t - d.shotAt);
}
let machOpen = false, machKey = '';
function openMachine() { machOpen = true; machKey = ''; SFX.play('click'); renderMachine(); $('machineBox').hidden = false; }
function closeMachine() { machOpen = false; $('machineBox').hidden = true; }
function doHint(h) {
  if (!h || h.wait || !h.from) return false;
  if (h.to && h.to.startsWith('guest:')) { const c = cupById(h.from.split(':')[1]), g = G.guests.find(x => x.id === +h.to.split(':')[1]); if (!c || !g) return false; serveCup(c, g); return true; }
  if (h.to) { if (!dropTargets(h.from).some(t => t.key === h.to)) return false; dropOn(h.from, h.to); }
  else tapIt(h.from);
  return true;
}
function cupSummary(c) {
  const d = c.drink, p = [];
  if (d.ice) p.push('ice'); if (d.iceCream) p.push('gelato');
  for (const [k, n] of Object.entries(d.pumps)) p.push(`${SYRUPS[k].name.toLowerCase()} ×${n}`);
  if (d.water && d.waterBeforeShot) p.push(`${d.water} ml water`);
  if (d.shot) p.push(`shot ${d.shot.yield.toFixed(0)} g`);
  if (d.water && !d.waterBeforeShot) p.push(`${d.water} ml water`);
  if (d.coldWater) p.push(`${d.coldWater} ml cold water`); if (d.coldBrew) p.push(`${d.coldBrew} ml cold brew`);
  if (d.milk) p.push(`${MILKS[d.milk.type].name.toLowerCase()}${d.milk.cold ? ' (cold)' : ` ${Math.round(d.milk.temp)} °C`}`);
  if (d.stirred) p.push('stirred'); if (d.blended) p.push('blended'); if (d.coldFoam) p.push('cold foam');
  if (d.art) p.push(LATTE_ART[d.art.pattern].name.toLowerCase());
  if (d.whip) p.push('whip'); for (const k of d.toppings) p.push(TOPPINGS[k].name.toLowerCase());
  return p.join(' · ') || 'empty';
}
function cd(secs) { return `<span class="cd${secs < 8 ? ' warn' : ''}" data-end="${(G.t + secs).toFixed(2)}">${Math.max(0, Math.ceil(secs))}s</span>`; }
function renderMachine() {
  const box = $('machineBox'); if (!box) return;
  const os = G.guests.filter(g => g.state === 'waiting');
  const key = JSON.stringify([os.map(g => [g.id, cupFor(g) && cupFor(g).id]), W.cups.map(c => [c.id, c.forId, cupSummary(c), !!c.job, c.loc.k]), W.pits.map(p => [p.id, p.milk && [p.milk.type, p.milk.steamed], !!p.job, p.loc.k]), W.pfs.map(p => [p.id, p.st, !!p.job, p.loc.k]), mode()]);
  if (key === machKey) { liveMachine(); return; }
  machKey = key;
  const h = nextHint();
  const steamed = W.pits.filter(p => p.milk && !p.job);
  let s = `<div class="mhead"><b>Bar view</b><span class="note">Everything in progress</span><button class="icon-btn" id="mClose" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  s += h && !h.wait && h.from ? `<button class="big" data-act="next">Do the next step: ${h.text.replace(/^Drag /, 'move ').replace(/^Tap /, 'tap ').slice(0, 70)}</button>` : `<p class="note">${h ? h.text : 'Nothing to do yet.'}</p>`;
  s += `<h4>Orders</h4>`;
  s += os.length ? os.map((g, i) => { const c = cupFor(g), miss = c ? missingParts(g.spec, c.drink) : null, f = clamp(g.patience / g.maxP, 0, 1), p = planFor(g);
    return `<div class="mrow"><span class="num" style="background:${g.look.shirt}">${g.name[0]}</span><div class="mtxt"><b>${g.name}: ${g.spec.name}</b><small>${c ? `Cup ${W.cups.indexOf(c) + 1}${miss.length ? ' · needs ' + miss.join(', ') : ' · ready to serve'}` : 'No cup yet'}</small>
      <span class="pat"><i style="width:${(f * 100).toFixed(0)}%;background:${f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a'}" data-pat="${g.id}"></i></span></div>
      ${!p.wait && p.from ? `<button class="mbtn" data-act="nextg:${g.id}">Next step</button>` : `<span class="note sm">${p.text.replace('…', '')}</span>`}</div>`; }).join('') : '<p class="note">No guests waiting.</p>';
  s += `<h4>Cups</h4>`;
  s += W.cups.length ? W.cups.map((c, i) => { const o = orderOf(c), cl = cremaLeft(c), j = c.job, brew = W.pfs.find(p => p.job && p.job.k === 'brew' && p.job.cup === c.id);
    return `<div class="mrow"><span class="num">${i + 1}</span><div class="mtxt"><b>${CUPS[c.drink.cup].name}${o ? ' for ' + o.name : ''}</b><small>${cupSummary(c)}</small>
      ${brew ? `<small>Shot pulling ${cd(brew.job.dur - brew.job.t)}</small>` : ''}${j ? `<small>Hot water ${cd(j.dur - j.t)}</small>` : ''}${cl != null ? `<small>Crema fades in ${cd(cl, cl < 8)}</small>` : ''}
      <div class="chips">${os.map(g => `<button class="mchip${c.forId === g.id ? ' on' : ''}" data-act="assign:${c.id}:${g.id}">For ${g.name}</button>`).join('')}
      ${steamed.filter(p => !c.drink.milk).map(p => `<button class="mchip" data-act="pour:${p.id}:${c.id}">Pour pitcher ${W.pits.indexOf(p) + 1}</button>`).join('')}
      ${o && !brew && !j ? `<button class="mchip serve" data-act="serve:${c.id}:${o.id}">Serve to ${o.name}</button>` : ''}
      ${!brew && !j ? `<button class="mchip bad" data-act="dcup:${c.id}">Discard</button>` : ''}</div></div></div>`; }).join('') : '<p class="note">No cups out yet.</p>';
  s += `<h4>Milk</h4>`;
  s += W.pits.map((p, i) => { const m = p.milk, win = [20, 26, 40][tier('thermo')];
    return `<div class="mrow"><span class="num milk">${i + 1}</span><div class="mtxt"><b>Pitcher ${i + 1}${p.loc.k === 'wand' ? ' on the steam wand' : ''}</b>
      <small>${!m ? 'Empty' : p.job && p.job.k === 'steam' ? `Steaming ${MILKS[m.type].name.toLowerCase()} ${cd(p.job.dur - p.job.t)}` : p.job ? 'Pouring' : m.steamed ? `Steamed ${MILKS[m.type].name.toLowerCase()}, ${FOAMS[m.foamKind || 'med'].name.toLowerCase()} · fresh for ${cd(win - (G.t - m.at), win - (G.t - m.at) < 8)}` : `Cold ${MILKS[m.type].name.toLowerCase()}, ready to steam`}</small></div>
      ${m && !p.job ? `<button class="mchip bad" data-act="dpit:${p.id}">Discard</button>` : ''}</div>`; }).join('');
  s += `<h4>Portafilters</h4>`;
  s += W.pfs.map((p, i) => { const where = { group: `in group ${p.loc.i + 1}`, grinder: 'under the grinder', tamp: 'on the tamping mat' }[p.loc.k];
    const st = p.job ? { grind: 'grinding', tamp: 'tamping', brew: 'pulling a shot' }[p.job.k] : { empty: 'clean and empty', dosed: 'dosed, needs tamping', tamped: 'tamped, ready to brew', used: 'used puck' }[p.st];
    return `<div class="mrow"><span class="num pf">${i + 1}</span><div class="mtxt"><b>Portafilter ${i + 1} ${where}</b><small>${st}${p.job ? ' ' + cd(p.job.dur - p.job.t) : ''}</small></div>
      ${!p.job && p.st !== 'empty' ? `<button class="mchip bad" data-act="dpf:${p.id}">${p.st === 'used' ? 'Knock out' : 'Discard'}</button>` : ''}</div>`; }).join('');
  box.innerHTML = s;
  $('mClose').onclick = closeMachine;
  box.querySelectorAll('[data-act]').forEach(el => el.onclick = () => machineAct(el.dataset.act));
}
function liveMachine() {
  const box = $('machineBox');
  for (const g of G.guests) { const el = box.querySelector(`[data-pat="${g.id}"]`); if (el) el.style.width = (clamp(g.patience / g.maxP, 0, 1) * 100).toFixed(0) + '%'; }
  box.querySelectorAll('[data-end]').forEach(el => { const left = +el.dataset.end - G.t; el.textContent = Math.max(0, Math.ceil(left)) + 's'; el.classList.toggle('warn', left < 8); });
}
function machineAct(a) {
  const [k, x, y] = a.split(':');
  SFX.play('tap');
  if (k === 'next') { if (!doHint(nextHint())) toast('Nothing to do right now'); }
  if (k === 'nextg') { const g = G.guests.find(g => g.id === +x); if (g && !doHint(planFor(g))) toast('Waiting on a machine'); }
  if (k === 'assign') { const c = cupById(x), gid = +y; for (const o of W.cups) if (o !== c && o.forId === gid) o.forId = null; c.forId = c.forId === gid ? null : gid; }
  if (k === 'pour') pourInto(pitById(x), cupById(y));
  if (k === 'serve') { serveCup(cupById(x), G.guests.find(g => g.id === +y)); }
  if (k === 'dcup') { const c = cupById(x); W.cups = W.cups.filter(o => o !== c); if (W.sel === c) W.sel = null; SFX.play('clank'); }
  if (k === 'dpit') { const p = pitById(x); p.milk = null; SFX.play('pour'); }
  if (k === 'dpf') dropOn('pf:' + x, 'knock');
  machKey = ''; renderMachine(); liveScene();
}
// =====================================================================
// The cold bar (Dev build 135, his ask: "cold bar (new recipes, spoon mixer, frother)").
// A second bar behind your counter. Your front counter (cup stack, slots, drawers, pitchers) stays the same;
// the back bar switches between the hot bar (grinder, machine, steam) and the cold bar (fridge with cold brew and
// cold water, ice bin, blender, bar spoon, milk frother, sink). Machines keep running on the bar you are not looking at.
// Everything is dragged by hand: bottles and the spoon onto a cup, a cup onto the blender, milk into the frothing jug,
// the frother into the jug, the jug onto a cup. Tools open by level: bar 7, spoon 8, frother 9, blender 12.
// =====================================================================
const COLD_LV = { bar: 7, spoon: 8, froth: 9, blend: 12 };
const coldOn = () => S.lvl >= COLD_LV.bar;
const coldHas = k => S.lvl >= COLD_LV[k];
function station() { return coldOn() && W.station === 'cold' ? 'cold' : 'hot'; }
const CB_X = 30, CW_X = 74, BOTTLE_Y = 150, ICEBIN = [138, 226], BLEND = [211, 226], SPOON = [267, 226], FJ = [318, 226], FROTHER = [378, 150], SINK = [377, 210];
const COLD_KEYS = ['blend', 'blender', 'spoon', 'fj', 'frother', 'cbrew', 'cwater'];
const HOT_KEYS = ['grinder', 'grind', 'tamp', 'tamper', 'group', 'brew', 'wand', 'water', 'tray', 'pf', 'spray', 'wdt', 'dist', 'screen', 'machine'];
const coldTool = it => /^(cbrew|cwater|spoon|fj|frother|blender|locked)(:|$)/.test(it);

// ---------------- Which bar ----------------
function cupVisible(c) { const k = c.loc.k; return k === 'slot' || (station() === 'hot' ? k === 'tray' || k === 'water' : k === 'blend'); }
function setStation(st) {
  if (!coldOn() || (st !== 'hot' && st !== 'cold') || st === station()) return;
  W.station = st; picked = null; drawer = null;
  if (drag) { drag = null; const l = $('dragL'); if (l) l.innerHTML = ''; }
  const bg = $('bg'); if (bg) bg.innerHTML = bgSVG();
  SFX.play('swoosh');
  if (st === 'cold' && !S.coldSeen) { S.coldSeen = 1; save(); toast('The cold bar: fridge, ice, blender, bar spoon and frother. Shots and milk keep going on the hot bar.', 'good'); }
  liveScene(); applyHint();
}
// the bar a hint key lives on (null = the front counter, seen from both)
function keyStation(key) {
  if (!key) return null;
  const [k, v] = key.split(':');
  if (HOT_KEYS.includes(k)) return 'hot';
  if (COLD_KEYS.includes(k)) return 'cold';
  if (k === 'cup') { const c = cupById(v); return !c || c.loc.k === 'slot' ? null : c.loc.k === 'blend' ? 'cold' : 'hot'; }
  if (k === 'pit') { const p = pitById(v); return p && p.loc.k === 'wand' ? 'hot' : null; }
  return null;
}
// A step on the other bar becomes "switch bars"; a cup that has to cross bars goes back to the counter first.
function stationFix(p) {
  if (!p || p.wait || !coldOn() || !p.from) return p;
  const a = keyStation(p.from), b = p.to && !p.to.startsWith('guest:') ? keyStation(p.to) : null;
  if (a && b && a !== b) {
    const i = freeSlot();
    if (i < 0) return { wait: true, text: 'Your counter is full. Serve or throw out a cup.' };
    const cupKey = /^cup:/.test(p.from) ? p.from : p.to;
    return stationFix({ text: 'Bring the glass back to your counter first', from: cupKey, to: 'slot:' + i });
  }
  const need = a || b;
  if (need && need !== station()) return { text: `Tap ${need === 'cold' ? 'Cold bar' : 'Hot bar'}, then ${p.text.charAt(0).toLowerCase() + p.text.slice(1)}`, from: 'station:' + need, sw: need };
  return p;
}
// how many things are done and waiting on a bar (the dot on the switch)
function readyOn(st) {
  if (st === 'hot') return W.cups.filter(c => (c.loc.k === 'tray' || c.loc.k === 'water') && !c.job && !W.pfs.some(p => p.job && p.job.cup === c.id) && (c.drink.shot || c.drink.water)).length
    + W.pits.filter(p => p.loc.k === 'wand' && p.milk && p.milk.steamed && !p.job).length;
  return W.cups.filter(c => c.loc.k === 'blend' && c.drink.blended && !c.job).length + (W.fj && W.fj.milk && W.fj.milk.frothed ? 1 : 0);
}
const ICO_SNOW = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3.6 10.5l3.6-.6-1.2-3.4M20.4 13.5l-3.6.6 1.2 3.4M3.6 13.5l3.6.6-1.2 3.4M20.4 10.5l-3.6-.6 1.2-3.4"/></svg>';
const ICO_HOT = '<svg viewBox="0 0 24 24"><path d="M4 10h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 010 5H17"/><path d="M8 3c-1 1.5 1 2.5 0 4M12 3c-1 1.5 1 2.5 0 4"/></svg>';
(function stationBtnMake() {
  const h = $('hint'); if (!h || $('stationBtn')) return;
  const b = document.createElement('button'); b.id = 'stationBtn'; b.type = 'button'; b.hidden = true;
  b.innerHTML = '<span class="stIco"></span><span class="stLbl"></span><i class="stDot" hidden></i>';
  h.insertBefore(b, $('goBtn'));
  b.onclick = () => { SFX.init(); setStation(station() === 'hot' ? 'cold' : 'hot'); };
})();
let stKey = '';
function stationBtn() {
  const b = $('stationBtn'); if (!b) return;
  const on = !!(G.running && coldOn()); b.hidden = !on; if (!on) { stKey = ''; return; }
  const to = station() === 'hot' ? 'cold' : 'hot', n = readyOn(to), glow = !!(curHint && curHint.sw === to && curHint.show), fresh = to === 'cold' && !S.coldSeen;
  const key = [to, n, glow, fresh].join();
  if (key === stKey) return; stKey = key;
  b.className = to + (glow || fresh ? ' glow' : '');
  b.querySelector('.stIco').innerHTML = to === 'cold' ? ICO_SNOW : ICO_HOT;
  b.querySelector('.stLbl').textContent = to === 'cold' ? 'Cold bar' : 'Hot bar';
  const dot = b.querySelector('.stDot'); dot.hidden = !n; dot.textContent = n ? String(n) : '';
  b.setAttribute('aria-label', `Switch to the ${to} bar${n ? `, ${n} ready there` : ''}`);
}

// ---------------- Actions ----------------
function pourCold(c, kind) {
  if (!c) return;
  const d = c.drink, o = orderOf(c), s = o ? o.spec : null;
  if (kind === 'cbrew') {
    if (d.coldBrew) { toast('This glass already has cold brew'); return; }
    const ml = (s && s.coldBrew) || 220; d.coldBrew = ml; d.layers.push({ k: 'cbrew', ml, color: '#3a2215' });
  } else {
    if (d.coldWater) { toast('This glass already has cold water'); return; }
    const ml = (s && s.coldWater) || 180; d.coldWater = ml; d.layers.push({ k: 'cwater', ml, color: d.shot ? '#5a3522' : '#bcd9e4' });
  }
  picked = null; W.sel = c; SFX.play('pour');
  const [x, y] = cupPos(c); addFloat(x, y - 56, kind === 'cbrew' ? 'Cold brew' : 'Cold water', '#9fd8f0', 11);
}
function startStir(c) {
  if (!c || c.job) return;
  if (!c.drink.layers.some(l => l.k !== 'ice')) { toast('Nothing to stir yet'); return; }
  c.job = { k: 'stir', t: 0, dur: 1.2 }; picked = null; W.sel = c; SFX.play('stir');
}
function startBlend(c) {
  if (!c) { toast('Drag a glass onto the blender first'); return; }
  if (c.job) return;
  if (c.drink.blended) { toast('Already blended. Drag it to your counter or up to the guest.'); return; }
  if (!c.drink.layers.length) { toast('The glass is empty. Fill it, then blend.'); return; }
  c.job = { k: 'blend', t: 0, dur: 3.2, h: SFX.loop('blend') }; W.sel = c;
}
function startFroth() {
  const f = W.fj;
  if (!coldHas('froth')) return;
  if (!f.milk) { toast('Pour cold milk into the frothing jug first'); return; }
  if (f.milk.frothed || f.job) return;
  f.job = { k: 'froth', t: 0, dur: 2.6, h: SFX.loop('froth') }; picked = null;
}
function pourFoam(c) {
  const f = W.fj; if (!c || !f.milk || !f.milk.frothed) return;
  const d = c.drink;
  if (d.coldFoam) { toast('This glass already has cold foam'); return; }
  d.coldFoam = { type: f.milk.type, ml: 50 }; d.layers.push({ k: 'cfoam', ml: 50, color: '#fdfaf3' });
  f.milk = null; W.sel = c; SFX.play('pour');
  const [x, y] = cupPos(c); addFloat(x, y - 60, 'Cold foam', '#fff', 11);
}
// mix the layers into one colour: stirring keeps the ice and the foam apart, blending spins everything (ice too) together
function rgbOf(col) {
  if (col[0] === '#') return [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16), 1];
  const m = col.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] != null ? +m[3] : 1];
}
function coldMix(d, blend) {
  const keep = l => l.k === 'cfoam' || (!blend && (l.k === 'ice' || l.k === 'icecream'));
  const mix = d.layers.filter(l => !keep(l)); if (!mix.length) return;
  let ml = 0, ws = 0, r = 0, g = 0, b = 0;
  for (const l of mix) { const c = rgbOf(l.color), w = l.ml * c[3]; ml += l.ml; ws += w; r += c[0] * w; g += c[1] * w; b += c[2] * w; }
  ws = ws || 1; r /= ws; g /= ws; b /= ws;
  if (blend) { r += (244 - r) * 0.3; g += (234 - g) * 0.3; b += (222 - b) * 0.3; }
  const hex = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  d.layers = [...d.layers.filter(l => keep(l) && l.k !== 'cfoam'), { k: blend ? 'blend' : 'mix', ml: Math.round(blend ? ml * 1.15 : ml), color: '#' + hex(r) + hex(g) + hex(b) }, ...d.layers.filter(l => l.k === 'cfoam')];
  if (blend) d.blended = true; else d.stirred = true;
}
// what was still missing when a glass was stirred or blended (it should go last)
function coldEarly(c, blend) {
  const o = orderOf(c); if (!o) return '';
  const s = o.spec, d = c.drink, m = [];
  if (blend && s.ice && !d.ice) m.push('ice');
  for (const [k, n] of Object.entries(s.pumps)) if ((d.pumps[k] || 0) < n) { m.push(SYRUPS[k].name.toLowerCase()); break; }
  if (s.shot && !d.shot) m.push('the shot');
  if (s.milk && !d.milk) m.push('the milk');
  if (s.coldBrew && !d.coldBrew) m.push('the cold brew');
  return m.join(', ');
}
function coldCupDone(c, j) {
  const d = c.drink, [x, y] = cupPos(c);
  if (j.k === 'stir') {
    d.stirEarly = coldEarly(c, false);
    if (d.coldFoam) { d.coldFoam = null; d.layers = d.layers.filter(l => l.k !== 'cfoam'); toast('The cold foam got stirred in. Stir first, then add the foam.', 'warn'); }
    coldMix(d, false); addFloat(x, y - 60, 'Stirred', '#9fd8f0', 12);
  }
  if (j.k === 'blend') { d.blendEarly = coldEarly(c, true); coldMix(d, true); SFX.play('click'); addFloat(BLEND[0], BLEND[1] - 130, 'Smooth!', '#9fd8f0', 13); }
}
function coldTick(dt) {
  const f = W.fj, j = f && f.job; if (!j) return false;
  j.t += dt; if (j.t < j.dur) return false;
  if (j.h) j.h.stop(); f.job = null;
  if (f.milk) { f.milk.frothed = true; f.milk.at = G.t; }
  SFX.play('click'); addFloat(FJ[0], FJ[1] - 70, 'Cold foam ready', '#fff', 11);
  return true;
}

// ---------------- Drops and taps (called from logic.js and geo.js) ----------------
function coldDrop(k, v, tk, tv) {
  const c = tk === 'cup' ? cupById(tv) : null;
  if (k === 'cbrew' || k === 'cwater') { if (c) pourCold(c, k); return true; }
  if (k === 'spoon') { if (c) startStir(c); return true; }
  if (k === 'frother') { if (tk === 'fj') startFroth(); return true; }
  if (k === 'fj') {
    if (tk === 'knock') { W.fj.milk = null; SFX.play('pour'); toast('Frothing jug emptied'); return true; }
    if (c) pourFoam(c); return true;
  }
  if (k === 'milk' && tk === 'fj') {
    if (W.fj.milk || W.fj.job) { toast('The frothing jug already has milk'); return true; }
    W.fj.milk = { type: v, ml: 120, frothed: false }; SFX.play('pour'); drawer = null;
    if (autoMachines()) startFroth();
    return true;
  }
  return false;
}
function coldTargets(k, add, vis) {
  if (station() !== 'cold') return;
  if (k === 'cbrew' || k === 'cwater') vis().forEach(c => add('cup:' + c.id, 54));
  if (k === 'spoon' && coldHas('spoon')) vis().filter(c => !c.job && c.drink.layers.some(l => l.k !== 'ice')).forEach(c => add('cup:' + c.id, 54));
  if (k === 'fj' && W.fj.milk && !W.fj.job) { if (W.fj.milk.frothed) vis().forEach(c => add('cup:' + c.id, 54)); add('knock', 50); }
  if (k === 'frother' && coldHas('froth') && W.fj.milk && !W.fj.milk.frothed && !W.fj.job) add('fj', 62);
}
// tapAt (geo.js): a tap on a cold bar tool, with nothing in hand that goes there
function coldTap(it) {
  if (!coldTool(it)) return false;
  const [k, v] = it.split(':');
  if (k === 'locked') { toast(`${{ spoon: 'The bar spoon', froth: 'The milk frother', blend: 'The blender' }[v]} opens at level ${COLD_LV[v]}`); return true; }
  if (k === 'blender') { picked = null; startBlend(cupAt('blend')); return true; }
  if (k === 'frother') { picked = null; startFroth(); return true; }
  if (k === 'fj') {
    const f = W.fj;
    if (f.milk && !f.milk.frothed && !f.job) { startFroth(); return true; }
    if (f.milk && f.milk.frothed) { picked = { it }; SFX.play('tap'); toast('Holding the cold foam. Tap a glass to top it.'); return true; }
    toast(f.job ? 'Frothing…' : 'Drag cold milk from the Milk drawer into the frothing jug'); return true;
  }
  picked = picked && picked.it === it ? null : { it }; SFX.play('tap');
  if (picked) toast({ cbrew: 'Holding the cold brew. Tap a glass to pour it.', cwater: 'Holding the cold water. Tap a glass to pour it.', spoon: 'Holding the bar spoon. Tap a glass to stir it.' }[k]);
  return true;
}
// tapIt (logic.js): hint steps with no drop target
function coldTapIt(k, v) {
  if (k === 'station') { setStation(v); return true; }
  if (k === 'blender') { startBlend(cupAt('blend')); return true; }
  if (k === 'frother' || k === 'fj') { startFroth(); return true; }
  if (k === 'locked') { coldTap('locked:' + v); return true; }
  return false;
}

// ---------------- Hints ----------------
function coldSteps(g, c) {
  const s = g.spec, d = c.drink;
  if (s.stir && !d.stirred) {
    if (c.job) return { wait: true, text: c.job.k === 'stir' ? 'Stirring…' : 'Waiting for the glass…' };
    return { text: 'Stir with the bar spoon so nothing sinks: drag it into the glass', from: 'spoon', to: 'cup:' + c.id };
  }
  if (s.blend && !d.blended) return blendSteps(c);
  if (s.coldFoam && !d.coldFoam) return foamSteps(g, c);
  return null;
}
function blendSteps(c) {
  if (c.job) return { wait: true, text: c.job.k === 'blend' ? 'Blending…' : 'Waiting for the glass…' };
  if (c.loc.k !== 'blend') return cupAt('blend') ? { wait: true, text: 'The blender is in use. Take the blended drink off first.' } : { text: 'Drag the glass onto the blender', from: 'cup:' + c.id, to: 'blend' };
  return { text: 'Tap the blender to blend until smooth', from: 'blender', fromR: 34 };
}
function foamSteps(g, c) {
  const s = g.spec, t = s.foamMilk || s.milkType, f = W.fj;
  if (f.job) return { wait: true, text: 'Frothing the cold foam…' };
  if (f.milk && f.milk.type !== t) return { text: 'The frothing jug has the wrong milk. Pour it out in the sink.', from: 'fj', to: 'knock' };
  if (f.milk && f.milk.frothed) return { text: 'Drag the frothing jug onto the glass to add the cold foam', from: 'fj', to: 'cup:' + c.id };
  if (f.milk) return { text: 'Froth it: drag the frother into the jug', from: 'frother', to: 'fj' };
  return { text: `Pour cold ${MILKS[t].name.toLowerCase()} into the frothing jug`, from: 'milk:' + t, to: 'fj' };
}

// ---------------- Scoring ----------------
function coldScore(s, d, add) {
  if (s.coldWater && d.coldWater) add('Cold water', 1, 1, `${d.coldWater} ml`);
  if (!s.coldWater && d.coldWater) add('Water', 0.4, 1, `${s.name} has no added water`);
  if (s.coldBrew && d.coldBrew) add('Cold brew', 1, 1.5, `${d.coldBrew} ml over ice`);
  if (!s.coldBrew && d.coldBrew) add('Cold brew', 0.4, 1, `${s.name} has no cold brew`);
  if (s.stir && d.stirred) add('Mixed', d.stirEarly ? 0.6 : 1, 1, d.stirEarly ? `Stir after everything is in (it was missing ${d.stirEarly}), so nothing sinks` : 'Stirred well, nothing sank to the bottom');
  if (s.blend && d.blended) add('Blend', d.blendEarly ? 0.5 : 1, 1.5, d.blendEarly ? `Blend last: ${d.blendEarly} went in after the blender` : 'Smooth and icy');
  if (!s.blend && d.blended) add('Blend', 0.3, 1.5, `${s.name} is not a blended drink`);
  if (s.coldFoam && d.coldFoam) { const t = s.foamMilk || s.milkType, okT = d.coldFoam.type === t;
    add('Cold foam', okT ? 1 : 0.6, 1.5, okT ? `${MILKS[t].name} cold foam` : `Cold foam is made with ${MILKS[t].name.toLowerCase()}`); }
  if (!s.coldFoam && d.coldFoam) add('Cold foam', 0.5, 1, `${s.name} has no cold foam`);
}

// ---------------- Drawing ----------------
function coldBottle(x, base, kind, sc = 1) {
  const brew = kind === 'cbrew', glass = brew ? '#4a2a17' : '#d8eef6', liq = brew ? '#2b170c' : '#a9d8ea', cap = brew ? '#1c1c1e' : '#2f7fb4';
  return `<g transform="translate(${x},${base}) scale(${sc})"><path d="M-13 0 v-46 q0 -6 6 -9 v-9 h14 v9 q6 3 6 9 v46 q0 3 -3 3 h-20 q-3 0 -3 -3z" fill="${glass}" stroke="${brew ? '#2a170c' : '#8fbcd0'}" stroke-width="1.4"/>
    <rect x="-11" y="-40" width="22" height="38" rx="2" fill="${liq}" opacity="${brew ? 1 : .7}"/><rect x="-8" y="-70" width="16" height="7" rx="2" fill="${cap}"/>
    <rect x="-12" y="-33" width="24" height="15" fill="${brew ? '#f3e2c4' : '#ffffff'}" opacity=".95"/><text y="-23" text-anchor="middle" font-size="8" font-weight="800" fill="${brew ? '#5a3320' : '#2f7fb4'}">${brew ? 'BREW' : 'H₂O'}</text>
    <path d="M-9 -44 v36" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/></g>`;
}
function coldSpoon(x, y, sc = 1, rot = 0) {   // y = bottom of the bowl
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${sc})"><path d="M0 -4 V-100" stroke="#aeb8bf" stroke-width="3.2"/><path d="M-.8 -6 V-98" stroke="#eef2f4" stroke-width="1"/>${[-90, -78, -66, -54, -42, -30].map(t => `<path d="M-2.2 ${t} l4.4 5" stroke="#8a949c" stroke-width="1"/>`).join('')}<circle cy="-103" r="4" fill="url(#pmChrome)"/><ellipse cy="0" rx="4" ry="6.5" fill="url(#pmChrome)" stroke="#8a949c" stroke-width=".8"/></g>`;
}
function coldJug(x, base, milk, sc = 1, foaming = 0) {
  const h = milk ? (milk.frothed ? 40 : 22) : 0, col = milk ? MILKS[milk.type].color : '#fff';
  return `<g transform="translate(${x},${base}) scale(${sc})"><path d="M-17 -54 h34 l-2 50 q0 4 -4 4 h-22 q-4 0 -4 -4z" fill="rgba(220,238,245,.35)" stroke="#9cc3d1" stroke-width="1.6"/>
    <path d="M-17 -46 q-10 2 -9 13 q1 9 9 9" stroke="#9cc3d1" stroke-width="3" fill="none"/>
    ${milk ? `<path d="M${-15 + (54 - h) * 0.04} ${-2 - h} h${30 - (54 - h) * 0.08} l-1 ${h - 1} q0 2 -2 2 h-24 q-2 0 -2 -2z" fill="${col}"/>${milk.frothed || foaming ? `<path d="M-14 ${-2 - h} h28 v${milk.frothed ? 16 : 6 * foaming} h-28z" fill="#fffdf8" opacity=".95"/>` : ''}` : ''}
    <path d="M-13 -50 l2 44" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>
    ${milk ? `<text y="-8" text-anchor="middle" font-size="7.5" font-weight="800" fill="#3a2116" opacity=".75">${MILKS[milk.type].name.split(' ')[0].replace('Half', 'H&amp;H')}</text>` : ''}</g>`;
}
function coldFrother(x, y, sc = 1, rot = 0) {   // y = whisk
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${sc})"><rect x="-6" y="-92" width="12" height="46" rx="5" fill="#2a2a2e"/><circle cy="-80" r="3" fill="#2aa392"/><path d="M0 -46 V-6" stroke="#aeb8bf" stroke-width="2.6"/><circle r="5.5" fill="none" stroke="#c9d0d5" stroke-width="1.8"/><circle r="2.5" fill="none" stroke="#c9d0d5" stroke-width="1.2"/></g>`;
}
function stirArt(x, y, w, j) {
  const a = Math.sin(j.t * 16) * 16;
  return `<g pointer-events="none">${coldSpoon(x + Math.sin(j.t * 16) * w * 0.12, y - 8, 0.7, a)}<path d="M${x - w * 0.25} ${y - w * 0.45} q${w * 0.25} 7 ${w * 0.5} 0" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none"/></g>`;
}
function coldDragArt(it) {
  const k = it.split(':')[0];
  if (k === 'cbrew' || k === 'cwater') return `<g transform="rotate(-30)">${coldBottle(0, 30, k, 1.25)}</g>`;
  if (k === 'spoon') return coldSpoon(0, 40, 0.9, -20);
  if (k === 'fj') return coldJug(0, 30, W.fj.milk, 1.25);
  if (k === 'frother') return coldFrother(0, 40, 1.1, -15);
  return '';
}
// static back of the cold bar
function coldBg() {
  let s = `<defs><pattern id="cbTiles" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#e6f1f4"/><path d="M0 9.5h20M10 0v10" stroke="#c4d9df" stroke-width=".9"/></pattern>
    <linearGradient id="cbFrost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7fb"/><stop offset="1" stop-color="#bfe0ec"/></linearGradient></defs>
    <rect width="${VW}" height="232" fill="url(#cbTiles)"/>`;
  // fridge
  s += `<rect x="4" y="8" width="96" height="218" rx="8" fill="url(#pmSteel)" stroke="#7d868e" stroke-width="1.5"/><rect x="10" y="24" width="84" height="196" rx="4" fill="url(#cbFrost)" stroke="#9cc3d1" stroke-width="1.5"/>
    <rect x="10" y="11" width="84" height="11" rx="3" fill="#1d2a30"/><text x="22" y="20" font-size="8" font-weight="800" fill="#7fe0cf">4 °C</text><text x="88" y="20" text-anchor="end" font-size="7.5" font-weight="800" fill="#cfe9f3" letter-spacing=".5">FROSTEL</text>
    <g transform="translate(52,52)" stroke="#8cc4d6" stroke-width="2" fill="none" stroke-linecap="round">${[0, 60, 120].map(r => `<path d="M0 -15 V15 M-4 -11 l4 3 4 -3 M-4 11 l4 -3 4 3" transform="rotate(${r})"/>`).join('')}</g>
    <rect x="10" y="${BOTTLE_Y}" width="84" height="5" fill="#9fb4bd"/><rect x="10" y="190" width="84" height="4" fill="#b9ccd3"/>
    <rect x="95" y="70" width="4" height="70" rx="2" fill="url(#pmChromeV)"/>`;
  // ice bin
  s += `<path d="M${ICEBIN[0] - 31} ${ICEBIN[1] - 52} h62 l-4 52 h-54z" fill="url(#pmSteel)" stroke="#7d868e" stroke-width="1.5"/>
    ${[[-22, -54], [-11, -58], [0, -55], [11, -59], [22, -54], [-16, -62], [5, -64], [16, -63]].map(([dx, dy], i) => `<rect x="${ICEBIN[0] + dx - 6}" y="${ICEBIN[1] + dy - 6}" width="12" height="11" rx="3" fill="${i % 2 ? '#ffffff' : '#e3f4fa'}" stroke="#a9d3e2" stroke-width=".8"/>`).join('')}
    <path d="M${ICEBIN[0] + 14} ${ICEBIN[1] - 66} l16 -22" stroke="#c9d0d5" stroke-width="5" stroke-linecap="round"/><path d="M${ICEBIN[0] + 4} ${ICEBIN[1] - 60} q6 -12 18 -6 l-6 10z" fill="url(#pmChrome)"/>`;
  // blender base
  s += `<path d="M${BLEND[0] - 24} ${BLEND[1]} h48 l-5 -28 h-38z" fill="#26262a"/><rect x="${BLEND[0] - 20}" y="${BLEND[1] - 31}" width="40" height="5" rx="2" fill="url(#pmChrome)"/>
    <circle cx="${BLEND[0]}" cy="${BLEND[1] - 13}" r="6" fill="url(#pmChrome)"/><circle cx="${BLEND[0]}" cy="${BLEND[1] - 13}" r="3" fill="#2aa392"/><text x="${BLEND[0]}" y="${BLEND[1] - 2}" text-anchor="middle" font-size="5.5" font-weight="800" fill="#cfd6db" letter-spacing=".6">GLACIO</text>`;
  // spoon rinse cup, frother hook, sink
  s += `<rect x="${SPOON[0] - 11}" y="${SPOON[1] - 30}" width="22" height="30" rx="4" fill="url(#pmGlass)" stroke="#9cc3d1" stroke-width="1.4"/><rect x="${SPOON[0] - 9}" y="${SPOON[1] - 16}" width="18" height="14" rx="2" fill="#bfe3f1" opacity=".7"/>
    <path d="M${FROTHER[0] - 10} 58 h20" stroke="#9aa4ab" stroke-width="4" stroke-linecap="round"/><path d="M${FROTHER[0]} 58 v6" stroke="#9aa4ab" stroke-width="3"/>
    <g data-it="knock"><rect x="${SINK[0] - 22}" y="${SINK[1] - 26}" width="44" height="46" fill="transparent"/><rect x="${SINK[0] - 18}" y="${SINK[1] - 8}" width="36" height="18" rx="5" fill="#9aa4ab" stroke="#6f7a81" stroke-width="1.2"/><rect x="${SINK[0] - 14}" y="${SINK[1] - 5}" width="28" height="10" rx="4" fill="#4f585e"/><path d="M${SINK[0] + 8} ${SINK[1] - 8} v-14 h-10 v5" stroke="url(#pmChromeV)" stroke-width="3" fill="none"/></g>`;
  // back counter with labels
  s += `<rect y="230" width="${VW}" height="24" fill="url(#wood2)"/><rect y="228" width="${VW}" height="4" fill="#c08a5c"/>`;
  s += [['Cold brew', CB_X], ['Water', CW_X], ['Ice', ICEBIN[0]], ['Blender', BLEND[0]], ['Spoon', SPOON[0]], ['Frother', FJ[0] + 6], ['Sink', SINK[0]]].map(([t, x]) => `<text class="lbl2" x="${x}" y="249" text-anchor="middle">${t}</text>`).join('');
  return s;
}
// the moving parts of the cold bar
function coldScene(holding, hide, h0) {
  let s = '';
  const pr = it => picked && picked.it === it;
  // bottles in the fridge
  for (const [it, x] of [['cbrew', CB_X], ['cwater', CW_X]]) if (!hide(it)) s += `<g data-it="${it}"><rect x="${x - 22}" y="${BOTTLE_Y - 78}" width="44" height="84" fill="transparent"/>${pr(it) ? `<ellipse class="pickring" cx="${x}" cy="${BOTTLE_Y - 32}" rx="22" ry="40"/>` : ''}${coldBottle(x, BOTTLE_Y - 3, it, 1)}</g>`;
  // ice bin: the scoop is the Extras ice
  s += `<g data-it="ice"><rect x="${ICEBIN[0] - 34}" y="${ICEBIN[1] - 92}" width="68" height="92" fill="transparent"/></g>`;
  // blender jar (with the glass's contents while a glass sits on it)
  { const c = cupAt('blend'), j = c && c.job && c.job.k === 'blend' ? c.job : null, wob = j ? Math.sin(j.t * 60) * 1.6 : 0, x = BLEND[0] + wob, top = BLEND[1] - 118, bot = BLEND[1] - 30;
    const jar = `M${x - 25} ${top} h50 l-8 ${bot - top} h-34z`;
    let fill = '';
    if (c) { let y = bot, H = bot - top - 4; for (const l of c.drink.layers) { const lh = Math.min(H, l.ml / 560 * H); y -= lh; fill += `<rect x="${x - 30}" y="${y.toFixed(1)}" width="60" height="${(lh + 0.6).toFixed(1)}" fill="${l.color}"/>`; }
      if (c.drink.ice && !c.drink.blended) for (let i = 0; i < 5; i++) fill += `<rect x="${x - 14 + (i % 3) * 10}" y="${bot - 12 - Math.floor(i / 3) * 10}" width="9" height="8" rx="2" fill="rgba(255,255,255,.55)"/>`;
      if (j) fill += [0, 1, 2, 3].map(i => `<circle cx="${x - 12 + ((j.t * 90 + i * 23) % 24)}" cy="${bot - 10 - ((j.t * 70 + i * 17) % (bot - top - 20))}" r="2.2" fill="rgba(255,255,255,.7)"/>`).join(''); }
    const inner = `<clipPath id="cbJar"><path d="${jar}"/></clipPath><g clip-path="url(#cbJar)">${fill}</g><path d="${jar}" fill="rgba(220,238,245,.28)" stroke="#9cc3d1" stroke-width="1.8"/><rect x="${x - 27}" y="${top - 9}" width="54" height="10" rx="3" fill="#26262a"/><path d="M${x + 22} ${top + 14} q16 4 12 30 q-2 14 -15 16" stroke="#9cc3d1" stroke-width="4" fill="none"/><path d="M${x - 19} ${top + 6} l6 ${bot - top - 12}" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/>`;
    if (!coldHas('blend')) s += `<g opacity=".45">${inner}</g>`;
    else if (c && !hide('cup:' + c.id)) {
      s += `<g data-it="cup:${c.id}"><rect x="${BLEND[0] - 36}" y="${top - 12}" width="72" height="${bot - top + 14}" fill="transparent"/>${c === W.sel || pr('cup:' + c.id) ? `<ellipse class="pickring" cx="${BLEND[0]}" cy="${bot}" rx="34" ry="9"/>` : ''}${inner}`;
      const o = orderOf(c); if (o) s += `<rect x="${BLEND[0] - 30}" y="${top - 30}" width="60" height="16" rx="8" fill="${o.look.shirt}"/><text x="${BLEND[0]}" y="${top - 18.5}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${o.name}</text>`;
      if (j) s += ring(BLEND[0] + 38, top + 6, clamp(j.t / j.dur, 0, 1), '#2aa392');
      if (c.drink.blended && !c.job) s += `<g class="spark"><path d="M${BLEND[0] + 30} ${top + 10} l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z" fill="#fff"/></g>`;
      s += '</g>';
    } else s += inner;
    if (coldHas('blend')) s += `<g data-it="blender"><rect x="${BLEND[0] - 28}" y="${BLEND[1] - 32}" width="56" height="34" fill="transparent"/></g>`; }
  // bar spoon in its rinse cup (it moves to a glass while stirring)
  { const busy = W.cups.some(c => c.job && c.job.k === 'stir');
    if (!coldHas('spoon')) s += `<g opacity=".45">${coldSpoon(SPOON[0], SPOON[1] - 8, 1)}</g>`;
    else if (!busy && !hide('spoon')) s += `<g data-it="spoon"><rect x="${SPOON[0] - 18}" y="${SPOON[1] - 116}" width="36" height="116" fill="transparent"/>${pr('spoon') ? `<ellipse class="pickring" cx="${SPOON[0]}" cy="${SPOON[1] - 60}" rx="17" ry="56"/>` : ''}${coldSpoon(SPOON[0], SPOON[1] - 8, 1)}</g>`; }
  // milk frother: jug + handheld frother
  { const f = W.fj, j = f.job, has = coldHas('froth');
    if (!has) s += `<g opacity=".45">${coldJug(FJ[0], FJ[1], null)}${coldFrother(FROTHER[0], FROTHER[1], 1)}</g>`;
    else {
      if (!hide('fj')) s += `<g data-it="fj"><rect x="${FJ[0] - 30}" y="${FJ[1] - 70}" width="60" height="72" fill="transparent"/>${pr('fj') ? `<ellipse class="pickring" cx="${FJ[0]}" cy="${FJ[1]}" rx="30" ry="8"/>` : ''}${coldJug(FJ[0], FJ[1], f.milk, 1, j ? clamp(j.t / j.dur, 0, 1) : 0)}</g>`;
      if (j) { s += `<g pointer-events="none">${coldFrother(FJ[0] + Math.sin(j.t * 40) * 1.5, FJ[1] - 12, 0.9, 8)}${[0, 1, 2].map(i => `<circle cx="${FJ[0] - 8 + i * 8}" cy="${FJ[1] - 40 - ((j.t * 40 + i * 7) % 14)}" r="2.4" fill="rgba(255,255,255,.85)"/>`).join('')}</g>` + ring(FJ[0] + 30, FJ[1] - 70, clamp(j.t / j.dur, 0, 1), '#2aa392'); }
      else if (!hide('frother')) s += `<g data-it="frother"><rect x="${FROTHER[0] - 18}" y="${FROTHER[1] - 92}" width="36" height="106" fill="transparent"/>${pr('frother') ? `<ellipse class="pickring" cx="${FROTHER[0]}" cy="${FROTHER[1] - 46}" rx="17" ry="50"/>` : ''}${coldFrother(FROTHER[0], FROTHER[1], 1)}</g>`;
    } }
  // locked tools: a tag and a tap that says when they open
  for (const [k, x, y, w, h] of [['spoon', SPOON[0], SPOON[1] - 58, 34, 116], ['froth', 348, FJ[1] - 80, 92, 160], ['blend', BLEND[0], BLEND[1] - 66, 64, 132]]) if (!coldHas(k))
    s += `<g data-it="locked:${k}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="transparent"/><rect x="${x - 24}" y="${y - 10}" width="48" height="20" rx="10" fill="rgba(42,23,13,.85)"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff6e6">Lv ${COLD_LV[k]}</text></g>`;
  return s;
}
// =====================================================================
// The waiting area (Dev build 136, Gameplay update; his list item "waiting area (board games, selfie wall, magazines)").
// A Café upgrade in the shop. When every counter spot is taken, new guests sit in the waiting area (a row on top of the
// guest strip) instead of walking past, and the first one moves up when a counter spot opens. Drag a magazine, the
// board game or the selfie wall onto any waiting guest (at the counter or in the waiting area), or tap it and then tap
// the guest, to keep them from walking out. The bar itself does not change.
// =====================================================================
const LH = 46;                                                    // height of the waiting-area row
const LZ = {
  mag:    { lv: 1, name: 'Magazines',   cd: 15, busy: 6,  word: 'magazine' },
  game:   { lv: 2, name: 'Board game',  cd: 25, busy: 20, word: 'board game' },
  selfie: { lv: 3, name: 'Selfie wall', cd: 30, busy: 5,  word: 'selfie wall' }
};
const LZ_W = 62;                                                  // width of one item tile
const lzOn = () => tier('lounge') > 0;
const lzLive = () => lzOn() && !G.tutorial && !G.practice && !G.replay;   // practice, tutorial and replays keep the plain strip
const lzTop = () => lzLive() ? LH : 0;
const stripH = () => GH + lzTop() + tbTop();          // tables row (tables.js) on top, then this row, then the counter
const lzSeats = () => [0, 2, 3, 4][tier('lounge')];
const lzItems = () => Object.keys(LZ).filter(k => LZ[k].lv <= tier('lounge'));
const lzItemX = i => 400 - (lzItems().length - i) * LZ_W;        // left edge of item tile i
const lzSeatW = () => (400 - lzItems().length * LZ_W) / Math.max(1, lzSeats());
const lzSeatX = i => lzSeatW() * i + lzSeatW() / 2;
const lzList = () => (G.lounge = G.lounge || []);
const lzWaiting = () => lzList().some(l => l.state !== 'leaving');
const lzCd = k => ((G.lz = G.lz || {})[k] || 0);
let lzDrag = null, lzPick = null;

// a guest arrives and every counter spot is taken: take a seat if one is free
function loungeAdd() {
  if (!lzLive()) return null;
  const used = lzList().filter(l => l.state !== 'leaving').map(l => l.seat); let seat = 0; while (used.includes(seat)) seat++;
  if (seat >= lzSeats()) return null;
  const types = Object.entries(GUEST_TYPES).filter(([k, t]) => !t.lvl || t.lvl <= S.lvl);
  let r = Math.random() * types.reduce((a, [, t]) => a + t.w, 0), type = 'regular';
  for (const [k, t] of types) { r -= t.w; if (r <= 0) { type = k; break; } }
  const maxP = 60 * GUEST_TYPES[type].patience * (1 + 0.1 * tier('decor')) * (mode() === 'easy' ? 1.5 : 1) * calmPatience();
  const l = { id: G.nextId++, name: pick(NAMES), type, seat, patience: maxP, maxP, state: 'walking', bornAt: G.t,
    look: { skin: pick(SKINS), hair: pick(HAIRS), style: Math.floor(Math.random() * 6), shirt: pick(SHIRTS), acc: Math.floor(Math.random() * 6), hat: pick(SHIRTS) } };
  lzList().push(l); SFX.play('door');
  if (!S.lzTip) { S.lzTip = 1; toast(`${l.name} is waiting for a spot. Drag a ${LZ.mag.word} onto anyone waiting so they stay longer.`); }
  return l;
}
// every frame of a real shift: patience, moving up to the counter, cooldowns
function loungeTick(dt) {
  const L = lzList(), lz = G.lz = G.lz || {};
  for (const k of Object.keys(lz)) lz[k] = Math.max(0, lz[k] - dt);
  for (const l of L) {
    if (l.state === 'walking' && G.t - l.bornAt >= 0.9) l.state = 'sitting';
    if (l.state !== 'sitting') continue;
    if (!(l.frozenUntil > G.t)) l.patience -= dt;
    if (l.patience <= 0) { l.state = 'leaving'; l.leftAt = G.t; G.res && (G.res.loungeLeft = (G.res.loungeLeft || 0) + 1); SFX.play('walkout'); toast(`${l.name} got tired of waiting for a spot and left`); }
  }
  const here = G.guests.filter(g => g.state !== 'leaving').length;
  if (here < capacity()) {
    const next = L.filter(l => l.state === 'sitting').sort((a, b) => a.bornAt - b.bornAt)[0];
    if (next) {
      next.state = 'gone';
      const g = spawnGuest(null, { name: next.name, type: next.type, look: next.look, pf: 0.6 + 0.4 * clamp(next.patience / next.maxP, 0, 1), quiet: true });
      if (g && next.selfie) g.selfie = true;
    }
  }
  G.lounge = L.filter(l => l.state !== 'gone' && !(l.state === 'leaving' && G.t - l.leftAt > 1));
  // the first time a guest runs low, show what the waiting area is for
  if (!S.lzTip2 && lzItems().some(k => !lzCd(k)) && G.guests.some(g => g.state === 'waiting' && g.patience / g.maxP < 0.35)) {
    S.lzTip2 = 1; const g = G.guests.find(g => g.state === 'waiting' && g.patience / g.maxP < 0.35);
    toast(`${g.name} is running out of patience. Drag a ${LZ.mag.word} from the waiting area onto them.`, 'warn');
  }
}
function lzSendHome() { let n = 0; for (const l of lzList()) if (l.state !== 'leaving') { n++; l.state = 'leaving'; l.leftAt = G.t; } return n; }

// hand an item to a waiting guest (who = counter guest, or a waiting-area guest when lounge is true)
function lzUse(k, who, lounge) {
  if (!G.running || !lzLive() || !LZ[k] || !lzItems().includes(k) || !who) return false;
  if (lounge ? who.state !== 'sitting' : who.state !== 'waiting') return false;
  if (lzCd(k) > 0) { toast(`The ${LZ[k].word} is in use. It's free again in ${Math.ceil(lzCd(k))} s.`); return false; }
  if (who.lzBusy && who.lzBusy.until > G.t) { toast(`${who.name} is still busy with the ${LZ[who.lzBusy.k].word}.`); return false; }
  const add = f => { who.patience = Math.min(who.maxP, who.patience + who.maxP * f); };
  let txt;
  if (k === 'mag') { add(0.3); txt = '+30% patience'; SFX.play('swoosh'); }
  else if (k === 'game') { who.frozenUntil = G.t + 20; txt = 'Playing: no waiting for 20 s'; SFX.play('knock'); setTimeout(() => SFX.play('knock'), 180); }
  else { add(0.15); who.selfie = true; if (S.gpc) S.gpc.fame = (S.gpc.fame || 0) + 1; txt = '+15% patience · +1 fame'; SFX.play('click'); setTimeout(() => SFX.play('sparkle'), 200); }
  who.lzBusy = { k, until: G.t + LZ[k].busy };
  G.lz[k] = LZ[k].cd; lzPick = null;
  S.stats.lounge = (S.stats.lounge || 0) + 1;
  if (lounge) (G.lfloats = G.lfloats || []).push({ x: lzSeatX(who.seat), text: txt, t0: G.t });
  else addGFloat(who.slot, 58, txt, '#7fe0cf', 12);
  liveGuests();
  return true;
}

// ---------------- Drawing ----------------
function lzIcon(k, s = 1) {
  if (k === 'mag') return `<g transform="scale(${s})"><rect x="-17" y="4" width="34" height="5" rx="1.5" fill="#8a5a36"/><path d="M-15 4l3-16h24l3 16" fill="none" stroke="#8a5a36" stroke-width="2"/>
    <g transform="rotate(-14 -6 4)"><rect x="-14" y="-14" width="14" height="18" rx="1.5" fill="#e2564a"/><rect x="-12" y="-12" width="10" height="3" fill="#fff"/><circle cx="-7" cy="-3" r="3" fill="#ffd76a"/></g>
    <g transform="rotate(10 6 4)"><rect x="0" y="-15" width="14" height="19" rx="1.5" fill="#2aa392"/><rect x="2" y="-13" width="10" height="3" fill="#fff"/><path d="M2 0q5-7 10 0" fill="#f6dcb4"/></g>
    <rect x="-6" y="-16" width="13" height="19" rx="1.5" fill="#5b6fd6"/><rect x="-4" y="-14" width="9" height="3" fill="#fff"/><rect x="-4" y="-8" width="9" height="1.6" fill="#cfd6ff"/><rect x="-4" y="-5" width="6" height="1.6" fill="#cfd6ff"/></g>`;
  if (k === 'game') return `<g transform="scale(${s})"><rect x="-18" y="-10" width="24" height="20" rx="2" fill="#f6dcb4" stroke="#8a5a36" stroke-width="1.5"/>
    ${[0, 1, 2, 3].map(i => [0, 1, 2].map(j => (i + j) % 2 ? `<rect x="${-16 + i * 5}" y="${-8 + j * 5.4}" width="5" height="5.4" fill="#c9653f"/>` : '').join('')).join('')}
    <circle cx="-11" cy="-3" r="2" fill="#2aa392"/><circle cx="1" cy="3" r="2" fill="#f2b632"/>
    <g transform="rotate(-12 12 -2)"><rect x="7" y="-8" width="11" height="11" rx="2.5" fill="#fff" stroke="#3a2116" stroke-width="1.2"/><circle cx="10" cy="-5" r="1.1" fill="#3a2116"/><circle cx="15" cy="0" r="1.1" fill="#3a2116"/><circle cx="12.5" cy="-2.5" r="1.1" fill="#3a2116"/></g>
    <g transform="rotate(16 14 8)"><rect x="9" y="3" width="9" height="9" rx="2" fill="#e2564a"/><circle cx="11.5" cy="5.5" r="1" fill="#fff"/><circle cx="15.5" cy="9.5" r="1" fill="#fff"/></g></g>`;
  return `<g transform="scale(${s})"><rect x="-18" y="-15" width="26" height="27" rx="2" fill="#2b2140"/><rect x="-16" y="-13" width="22" height="23" rx="1.5" fill="none" stroke="#ff6fb5" stroke-width="1.2" stroke-dasharray="2 1.5"/>
    <path d="M-5 -1.5 C-10 -6 -7.5 -10 -5 -7.4 C-2.5 -10 0 -6 -5 -1.5z" fill="#ff6fb5"/><text x="-5" y="8" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="5" fill="#ffd76a">#BaristaCity</text>
    <line x1="14" y1="12" x2="14" y2="-1" stroke="#555" stroke-width="1.4"/><circle cx="14" cy="-7" r="6" fill="none" stroke="#fff6d8" stroke-width="2.6"/><circle cx="14" cy="-7" r="2.2" fill="#3a3a44"/></g>`;
}
function lzSVG() {
  const t = G.t, items = lzItems(), seats = lzSeats(), sw = lzSeatW(), L = lzList();
  const low = G.running && (G.guests.some(g => g.state === 'waiting' && g.patience / g.maxP < 0.35) || L.some(l => l.state === 'sitting' && l.patience / l.maxP < 0.35));
  let s = `<rect width="400" height="${LH}" fill="#d8bb92"/><rect y="${LH - 12}" width="400" height="12" fill="#b9895e"/><path d="M0 ${LH - 12}h400" stroke="#9a6a44" stroke-width="1.2"/>`;
  s += ``;
  // bench, one cushion per seat
  const bx = 4, bw = sw * seats - 8;
  s += `<rect x="${bx}" y="${LH - 21}" width="${bw}" height="10" rx="4" fill="#a8543a"/><rect x="${bx}" y="${LH - 11}" width="${bw}" height="4" fill="#6e3c26"/>`;
  for (let i = 0; i < seats; i++) s += `<rect x="${lzSeatX(i) - sw / 2 + 7}" y="${LH - 24}" width="${sw - 14}" height="7" rx="3.5" fill="#c96a4a"/>`;
  for (const l of L) {
    const x0 = lzSeatX(l.seat), x = l.state === 'walking' ? -30 + Math.min(1, (t - l.bornAt) / 0.9) * (x0 + 30) : l.state === 'leaving' ? x0 - Math.min(1, (t - l.leftAt) / 0.9) * (x0 + 40) : x0;
    const f = clamp(l.patience / l.maxP, 0, 1), mood = l.state === 'leaving' ? 0 : f > 0.5 ? 2 : f > 0.25 ? 1 : 0, col = f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a';
    const hi = l.state === 'sitting' && ((lzDrag && lzDrag.moved && lzDrag.over && lzDrag.over.l === l) || lzPick);
    s += `<g data-lg="${l.id}" transform="translate(${x.toFixed(1)},0)">${hi ? `<rect class="${lzDrag && lzDrag.over && lzDrag.over.l === l ? 'gover' : 'gtarget'}" x="${-sw / 2 + 3}" y="1" width="${sw - 6}" height="${LH - 3}" rx="8"/>` : ''}
      <g transform="translate(0,${LH - 9}) scale(0.5)">${person(l.look, { sit: true, mood })}</g>`;
    if (l.state === 'sitting') {
      const bwid = Math.min(40, sw - 14);
      s += `<rect x="${-bwid / 2}" y="${LH - 6}" width="${bwid}" height="3" rx="1.5" fill="#e6dccb"/><rect x="${-bwid / 2}" y="${LH - 6}" width="${(bwid * f).toFixed(1)}" height="3" rx="1.5" fill="${l.frozenUntil > t ? '#7fa8ff' : col}"/>`;
      if (l.lzBusy && l.lzBusy.until > t) s += `<g transform="translate(${sw / 2 - 12},12)"><circle r="9" fill="#fff" stroke="#3a2116" stroke-width="1"/>${lzIcon(l.lzBusy.k, 0.42)}</g>`;
    }
    s += '</g>';
  }
  // item tiles
  items.forEach((k, i) => {
    const x = lzItemX(i), cd = lzCd(k), held = lzPick === k || (lzDrag && lzDrag.k === k), glow = !cd && low && !held;
    s += `<g data-lz="${k}"><rect x="${x + 2}" y="3" width="${LZ_W - 4}" height="${LH - 6}" rx="8" fill="#fff8ec" stroke="${held ? '#2aa392' : glow ? '#f2b632' : '#8a6a4a'}" stroke-width="${held ? 3 : glow ? 2.6 : 1.2}"${glow ? ` stroke-opacity="${(0.55 + 0.45 * Math.sin(t * 6)).toFixed(2)}"` : ''}/>
      <g transform="translate(${x + LZ_W / 2},${LH / 2 - 5})">${lzIcon(k, 0.82)}</g>
      <text x="${x + LZ_W / 2}" y="${LH - 7}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#3a2116">${LZ[k].name}</text>`;
    if (cd > 0) { const h = (LH - 6) * cd / LZ[k].cd; s += `<rect x="${x + 2}" y="${(3 + LH - 6 - h).toFixed(1)}" width="${LZ_W - 4}" height="${h.toFixed(1)}" rx="8" fill="rgba(58,33,22,.55)"/><text x="${x + LZ_W / 2}" y="${LH / 2 + 4}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" stroke="#3a2116" stroke-width="2.5" paint-order="stroke">${Math.ceil(cd)}s</text>`; }
    s += '</g>';
  });
  G.lfloats = (G.lfloats || []).filter(o => t - o.t0 < 1.4);
  for (const o of G.lfloats) { const a = t - o.t0; s += `<text x="${o.x}" y="${(22 - a * 12).toFixed(1)}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="11" fill="#7fe0cf" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - a, 0, 1)}">${o.text}</text>`; }
  return s;
}
// a counter guest's little badge while they read, play or pose
function lzBadge(g, bw) {
  let s = '';
  if (g.lzBusy && g.lzBusy.until > G.t) s += `<g transform="translate(${-bw / 2 + 8},${GH - 22})"><circle r="9" fill="#fff" stroke="#3a2116" stroke-width="1"/>${lzIcon(g.lzBusy.k, 0.42)}</g>`;
  return s;
}

// ---------------- Touch: drag an item onto a guest, or tap it and then tap the guest ----------------
// the point under the finger in strip units (handles the letterbox when the strip is height-limited)
function lzPt(cx, cy) {                                       // y counts from the top of the waiting-area row (below the tables row)
  const p = stripPt(cx, cy); if (!p) return null;
  return { x: p.x, y: p.y - tbTop() };
}
// who an item would go to at this point: { g } at the counter or { l } in the waiting area
function lzTargetAt(cx, cy) {
  const p = lzPt(cx, cy); if (!p || p.y < 0) return null;
  if (p.y < lzTop()) {
    let best = null, bd = lzSeatW() / 2 + 8;
    for (const l of lzList()) if (l.state === 'sitting') { const d = Math.abs(lzSeatX(l.seat) - p.x); if (d < bd) { bd = d; best = l; } }
    return best ? { l: best } : null;
  }
  const g = guestAtClient(cx, cy); return g ? { g } : null;
}
function lzItemAt(cx, cy) {
  if (!lzLive()) return null;
  const p = lzPt(cx, cy); if (!p || p.y < 0 || p.y >= LH) return null;
  const its = lzItems(); for (let i = 0; i < its.length; i++) if (p.x >= lzItemX(i) && p.x < lzItemX(i) + LZ_W) return its[i];
  return null;
}
function lzGhost(k, cx, cy) {
  let el = $('lzGhost');
  if (!k) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'lzGhost'; el.innerHTML = `<svg viewBox="-24 -20 48 40" width="64" height="54">${lzIcon(k)}</svg>`; document.body.appendChild(el); }
  el.style.transform = `translate(${cx - 32}px,${cy - 46}px)`;
}
// pointerdown on the strip, before the counter-guest tap: true when the waiting area took it
function lzDown(e) {
  if (!G.running || !lzLive()) return false;
  const k = lzItemAt(e.clientX, e.clientY);
  if (k) {
    picked = null;
    lzDrag = { k, x0: e.clientX, y0: e.clientY, moved: false, over: null, id: e.pointerId };
    window.addEventListener('pointermove', lzMove); window.addEventListener('pointerup', lzUp); window.addEventListener('pointercancel', lzCancel);
    return true;
  }
  const t = lzTargetAt(e.clientX, e.clientY);
  if (lzPick && t) { lzUse(lzPick, t.l || t.g, !!t.l); return true; }
  if (lzPick) { lzPick = null; liveGuests(); return !t; }
  if (t && t.l) { SFX.play('tap'); toast(`${t.l.name} is waiting for a spot at the counter.`); return true; }
  return false;
}
function lzMove(e) {
  if (!lzDrag || e.pointerId !== lzDrag.id) return;
  if (!lzDrag.moved && Math.hypot(e.clientX - lzDrag.x0, e.clientY - lzDrag.y0) > 8) lzDrag.moved = true;
  if (!lzDrag.moved) return;
  lzDrag.over = lzTargetAt(e.clientX, e.clientY);
  lzGhost(lzDrag.k, e.clientX, e.clientY);
}
function lzUp(e) {
  if (!lzDrag || e.pointerId !== lzDrag.id) return;
  const d = lzDrag; lzEnd();
  if (d.moved) { const t = lzTargetAt(e.clientX, e.clientY); if (t) lzUse(d.k, t.l || t.g, !!t.l); }
  else if (lzCd(d.k) > 0) toast(`The ${LZ[d.k].word} is in use. It's free again in ${Math.ceil(lzCd(d.k))} s.`);
  else { lzPick = lzPick === d.k ? null : d.k; SFX.play('tap'); if (lzPick) toast(`Holding the ${LZ[d.k].word}. Tap a waiting guest to give it to them.`); }
  liveGuests();
}
function lzCancel() { lzEnd(); liveGuests(); }
function lzEnd() { lzDrag = null; lzGhost(null); window.removeEventListener('pointermove', lzMove); window.removeEventListener('pointerup', lzUp); window.removeEventListener('pointercancel', lzCancel); }
// =====================================================================
// Inside and outside tables (Dev build 138, Gameplay update; his list item "inside/outside tables").
// Two Café upgrades in the shop: tables inside and a patio outside. Some guests order "for here": once you hand them
// the drink at the counter, they carry it to a free table themselves (you stay behind the bar, nobody walks drinks).
// They sit a while, then leave a table tip and an empty cup. Tap the table (or drag the cup to the bus tub) to clear it
// for the next guest. Guests sitting down make the café look busy, so more people come in, and the patio is seen from
// the street, so it pulls more than the tables inside. Each shift has weather once the patio is bought: sunny days fill
// the patio and bring more iced orders, rain closes a patio without umbrellas.
// The row sits on top of the guest strip: tables, then the waiting area (lounge.js), then the counter.
// =====================================================================
const TH = 40;                                                    // height of the tables row
const TUB_W = 40;                                                 // bus tub at the left end of the row
const tbIn = () => tier('tables'), tbOut = () => tier('patio');
const tbOn = () => tbIn() > 0 || tbOut() > 0;
const tbLive = () => tbOn() && !G.tutorial && !G.practice && !G.replay;   // practice, tutorial and replays keep the plain strip
const tbTop = () => tbLive() ? TH : 0;
const WEATHER = {
  sun:   { name: 'Sunny',  out: 0.7,  note: 'Sunny today: guests want the patio, and more of them order iced drinks.' },
  cloud: { name: 'Cloudy', out: 0.45, note: 'Cloudy today: a calm day out on the patio.' },
  rain:  { name: 'Rainy',  out: 0.4,  note: '' }
};
const patioOpen = () => tbOut() > 0 && (G.weather !== 'rain' || tbOut() >= 2);
function tbRollWeather() { const r = Math.random(); return r < 0.45 ? 'sun' : r < 0.8 ? 'cloud' : 'rain'; }
// the tables of this shift: 2 seats each, inside first, then outside
function tbTables() {
  const want = tbIn() + tbOut();
  if (!G.tables || G.tables.length !== want) {
    const old = G.tables || [], T = [];
    for (let i = 0; i < tbIn(); i++) T.push(old.find(t => t.area === 'in' && t.n === i) || { area: 'in', n: i, s: [{}, {}] });
    for (let i = 0; i < tbOut(); i++) T.push(old.find(t => t.area === 'out' && t.n === i) || { area: 'out', n: i, s: [{}, {}] });
    G.tables = T;
  }
  return G.tables;
}
// where things sit in the row
const tbDivW = () => tbIn() && tbOut() ? 10 : 0;
const tbTW = () => Math.min(74, (400 - TUB_W - tbDivW()) / Math.max(1, tbIn() + tbOut()));
function tbTableX(t) {                                            // centre of a table
  const w = tbTW();
  if (t.area === 'in') return TUB_W + w * t.n + w / 2;
  return 400 - w * (tbOut() - t.n) + w / 2;
}
const tbPatioX = () => tbOut() ? 400 - tbTW() * tbOut() - tbDivW() / 2 : 400;   // where the window to the patio is
const tbSeatX = (t, i) => tbTableX(t) + (i ? 1 : -1) * Math.min(17, tbTW() / 2 - 8);
const tbDiners = () => tbTables().flatMap(t => t.s.filter(s => s.d && s.d.state === 'sitting').map(s => s.d));
const tbDirty = () => tbTables().some(t => t.s.some(s => s.dirty));
let tbDrag = null;

// a new guest at the counter: for here or to go, and inside or outside
function tbRollHere(g) {
  if (!tbLive() || g.star) return;
  const want = g.type === "rush" ? 0.2 : g.type === "student" ? 0.7 : 0.5;
  if (Math.random() >= want) return;
  const canOut = patioOpen(), canIn = tbIn() > 0;
  if (!canOut && !canIn) return;
  g.here = true;
  g.pref = !canIn ? 'out' : !canOut ? 'in' : Math.random() < WEATHER[G.weather || 'cloud'].out ? 'out' : 'in';
}
// drink handed over: a "for here" guest carries it to a free table
function tbSeat(g, ev) {
  if (!tbLive() || !g.here || g.star || !G.res) return false;
  const free = area => tbTables().filter(t => t.area === area && (area === 'in' || patioOpen()))
    .flatMap(t => t.s.map((s, i) => ({ t, i, s, mate: t.s[1 - i].d }))).filter(x => !x.s.d && !x.s.dirty)
    .sort((a, b) => (a.mate ? 1 : 0) - (b.mate ? 1 : 0));        // an empty table first
  let spots = free(g.pref); if (!spots.length) spots = free(g.pref === 'out' ? 'in' : 'out');
  if (!spots.length) {
    G.res.noTable = (G.res.noTable || 0) + 1;
    toast(tbDirty() ? `${g.name} wanted to stay, but the free tables still have empty cups on them. They took it to go.` : `${g.name} wanted to stay, but every table is taken. They took it to go.`, tbDirty() ? 'warn' : '');
    return false;
  }
  const x = spots[0], area = x.t.area;
  x.s.d = { id: g.id, name: g.name, look: g.look, t0: G.t, stay: (area === 'out' ? rnd(28, 40) : rnd(36, 50)) * (calmOn() && ev.stars === 5 ? 1.25 : 1), stars: ev.stars,
    encore: calmOn() && ev.stars >= 4 && (ev.artScore || 0) >= 0.8 && Math.random() < 0.3, look2: g.look, type: g.type, price: g.spec.price,
    cold: !!g.spec.cold, area, state: 'sitting' };
  G.res.diners = (G.res.diners || 0) + 1; S.stats.diners = (S.stats.diners || 0) + 1;
  if (!S.tbTip) { S.tbTip = 1; toast(`${g.name} is staying for here and took a table ${area === 'out' ? 'outside' : 'inside'}. They leave a table tip when they go.`, 'good'); }
  return true;
}
// the tip a guest leaves on the table
function tbTipFor(d) {
  const f = [0, 0, 0, 0.15, 0.3, 0.45][d.stars] || 0;
  if (!f) return 0;
  return Math.max(1, Math.round(d.price * f * (d.area === 'out' && tbOut() >= 3 ? 1.5 : 1) * (tier('tipjar') ? 1.2 : 1) * MODES[mode()].pay));
}
function tbLeave(t, i, quiet) {
  const s = t.s[i], d = s.d; if (!d || d.state !== 'sitting') return 0;
  d.state = 'leaving'; d.leftAt = G.t; s.dirty = true;
  const tip = tbTipFor(d);
  if (tip && G.res) {
    G.res.coins += tip; G.res.tips += tip; G.res.tableTips = (G.res.tableTips || 0) + tip;
    S.coins += tip; S.stats.tableTips = (S.stats.tableTips || 0) + tip;
    if (!quiet) { (G.tbFloats = G.tbFloats || []).push({ x: tbSeatX(t, i), text: `+${tip} table tip`, t0: G.t }); SFX.play('coin'); }
  }
  if (!quiet && d.encore && G.running && G.t < G.dur - 20 && G.guests.filter(x => x.state !== 'leaving').length < capacity()) {   // loved the latte art: a second order (Dev build 140)
    const g2 = spawnGuest(null, { name: d.name, look: d.look2, type: d.type, quiet: true }); if (g2) { g2.encore = true; toast(`${d.name} loved that cup and came back for another.`, 'good'); }
  }
  if (!quiet && !S.tbTip2) { S.tbTip2 = 1; toast(`${d.name} left an empty cup. Tap the table, or drag the cup to the tub, so the next guest can sit there.`); }
  return tip;
}
// every frame of a real shift
function tablesTick() {
  if (!tbLive()) return;
  for (const t of tbTables()) t.s.forEach((s, i) => {
    if (s.d && s.d.state === 'sitting' && G.t - s.d.t0 >= s.d.stay) tbLeave(t, i);
    if (s.d && s.d.state === 'leaving' && G.t - s.d.leftAt > 0.8) s.d = null;
  });
}
// guests sitting down make the café look busy: new guests come in faster (the patio is seen from the street)
function tbPull() {
  if (!tbLive()) return 1;
  if (G.guests.filter(g => g.state !== 'leaving').length >= capacity()) return 1;   // a full counter does not pull more guests in (Dev build 140: calmer café)
  const D = tbDiners(), n = D.filter(d => d.area === 'in').length, o = D.length - n;
  return 1 + Math.min(0.4, n * 0.04 + o * 0.07);
}
// weather on the menu: sunny days bring iced orders, rainy days hot ones
function tbDrinkW(d) {
  if (!tbLive() || !G.weather || !tbOut()) return 1;
  return G.weather === 'sun' ? (d.cold ? 1.8 : 1) : G.weather === 'rain' ? (d.cold ? 0.6 : 1) : 1;
}
// clear the empty cups of one table into the tub
function tbClear(t) {
  let n = 0;
  t.s.forEach((s, i) => { if (s.dirty) { s.dirty = false; n++; (G.tbFly = G.tbFly || []).push({ x: tbSeatX(t, i), t0: G.t }); } });
  if (!n) return 0;
  G.tbTub = (G.tbTub || 0) + n; S.stats.bussed = (S.stats.bussed || 0) + n;
  SFX.play('clink');
  liveGuests();
  return n;
}
// closing time: everyone still sitting pays and goes, and the tables are cleared
function tbSettle() {
  if (!G.tables) return 0;
  let tip = 0;
  for (const t of G.tables) t.s.forEach((s, i) => { if (s.d && s.d.state === 'sitting') tip += tbLeave(t, i, true); s.d = null; s.dirty = false; });
  return tip;
}
function tbShiftStart() {
  G.tables = null; G.tbTub = 0; G.tbFly = []; G.tbFloats = [];
  G.weather = tbOut() ? tbRollWeather() : null;
  if (!tbOut()) return;
  if (G.weather === 'rain') toast(patioOpen() ? 'Rainy today: the umbrellas keep the patio open.' : 'Rainy today: the patio is closed. Umbrellas would keep it open.');
  else toast(WEATHER[G.weather].note);
}
function tbSummary() {
  const R = G.res; if (!R || !tbOn() || !(R.diners || R.noTable)) return '';
  return `<p class="note" style="text-align:center">${R.diners || 0} guest${R.diners === 1 ? '' : 's'} stayed for here and left <b>${R.tableTips || 0}</b> coins in table tips.${R.noTable ? ` ${R.noTable} wanted a table but found none free.` : ''}${G.weather ? ` Weather: ${WEATHER[G.weather].name.toLowerCase()}.` : ''}</p>`;
}

// ---------------- Drawing ----------------
function tbCup(dirty, s = 1) {
  return `<g transform="scale(${s})"><ellipse cx="0" cy="1" rx="7" ry="2" fill="${dirty ? '#d8cfc2' : '#fbf8f2'}"/><path d="M-4.5 -6h9l-1 6h-7z" fill="${dirty ? '#e9e2d6' : '#fbf8f2'}" stroke="#8a6a4a" stroke-width=".6"/>
    <path d="M4.4 -4.6a2.2 2.2 0 0 1 0 3.6" fill="none" stroke="#8a6a4a" stroke-width=".9"/><ellipse cx="0" cy="-6" rx="4.5" ry="1.2" fill="${dirty ? '#a47a54' : '#7a4a2c'}"/></g>`;
}
function tbWeatherIcon(w) {
  if (w === 'sun') return `<circle r="5.5" fill="#ffd34d"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<line x1="${(Math.cos(a) * 7.5).toFixed(1)}" y1="${(Math.sin(a) * 7.5).toFixed(1)}" x2="${(Math.cos(a) * 10).toFixed(1)}" y2="${(Math.sin(a) * 10).toFixed(1)}" stroke="#ffd34d" stroke-width="1.6" stroke-linecap="round"/>`; }).join('')}`;
  const cloud = `<path d="M-9 3a4 4 0 0 1 1-7.8a5.5 5.5 0 0 1 10.4-1.4a4 4 0 0 1 6.6 4.4a3 3 0 0 1-1 4.8z" fill="#fff"/>`;
  if (w === 'cloud') return cloud;
  return cloud + [-6, -1, 4].map((x, i) => `<line x1="${x}" y1="${5 + i % 2}" x2="${x - 1.5}" y2="${9 + i % 2}" stroke="#7fb4ff" stroke-width="1.4" stroke-linecap="round"/>`).join('');
}
function tbSVG() {
  const t = G.t, T = tbTables(), px = tbPatioX(), open = patioOpen(), w = G.weather || 'cloud';
  // floor inside, sky and paving outside
  let s = `<rect width="400" height="${TH}" fill="#caa47a"/><rect y="${TH - 9}" width="400" height="9" fill="#a8794e"/>`;
  for (let x = 6; x < px; x += 22) s += `<path d="M${x} ${TH - 9}v9" stroke="#956a42" stroke-width=".8"/>`;
  if (tbOut()) {
    const sky = w === 'sun' ? '#bfe3f2' : w === 'rain' ? '#8f9cab' : '#c9d3db';
    s += `<rect x="${px}" width="${400 - px}" height="${TH}" fill="${sky}"/><rect x="${px}" y="${TH - 9}" width="${400 - px}" height="9" fill="#b9b2a6"/>`;
    for (let x = px + 8; x < 400; x += 16) s += `<path d="M${x} ${TH - 9}v9" stroke="#9e978b" stroke-width=".8"/>`;
    if (w === 'rain') for (let i = 0; i < 14; i++) { const rx = px + ((i * 37 + t * 60) % (400 - px)), ry = ((i * 23 + t * 140) % TH); s += `<line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(rx - 2).toFixed(1)}" y2="${(ry + 5).toFixed(1)}" stroke="#dbe8ff" stroke-width="1" opacity=".8"/>`; }
    if (tbIn()) s += `<rect x="${px - tbDivW() / 2}" width="${tbDivW()}" height="${TH}" fill="#6e3c26"/><rect x="${px - 1.5}" y="2" width="3" height="${TH - 4}" fill="#9fd2e6" opacity=".7"/>`;
    s += `<g transform="translate(${400 - 10},9) scale(.8)">${tbWeatherIcon(w)}</g>`;
  }
  // bus tub
  const anyDirty = tbDirty(), held = tbDrag && tbDrag.moved;
  s += `<g data-tub="1"><rect x="3" y="4" width="${TUB_W - 6}" height="${TH - 8}" rx="7" fill="#fff8ec" stroke="${held ? '#2aa392' : anyDirty ? '#f2b632' : '#8a6a4a'}" stroke-width="${held ? 3 : anyDirty ? 2.4 : 1.2}"${anyDirty && !held ? ` stroke-opacity="${(0.55 + 0.45 * Math.sin(t * 6)).toFixed(2)}"` : ''}/>
    <path d="M8 ${TH - 22}h${TUB_W - 16}l-2.5 10h${-(TUB_W - 21)}z" fill="#5b6f7d"/><rect x="7" y="${TH - 24}" width="${TUB_W - 14}" height="3" rx="1.5" fill="#7d94a3"/>`;
  for (let i = 0; i < Math.min(3, G.tbTub || 0); i++) s += `<g transform="translate(${13 + i * 7},${TH - 23})">${tbCup(true, 0.6)}</g>`;
  s += `<text x="${TUB_W / 2}" y="${TH - 7}" text-anchor="middle" font-size="7" font-weight="800" fill="#3a2116">Tub</text></g>`;
  // tables, guests, cups
  for (const tb of T) {
    const cx = tbTableX(tb), closed = tb.area === 'out' && !open, dirty = tb.s.some(x => x.dirty);
    const over = tbDrag && tbDrag.t === tb;
    s += `<g data-tb="${tb.area}${tb.n}">`;
    if (dirty) s += `<rect class="${over ? 'gover' : 'gtarget'}" x="${cx - tbTW() / 2 + 2}" y="2" width="${tbTW() - 4}" height="${TH - 4}" rx="8"/>`;
    if (tb.area === 'out' && tbOut() >= 2) s += `<path d="M${cx - 22} 12q22 -14 44 0z" fill="${tbOut() >= 3 ? '#2aa392' : '#e2564a'}"/><path d="M${cx - 22} 12q5.5 -3 11 0q5.5 -3 11 0q5.5 -3 11 0q5.5 -3 11 0" fill="#fff" opacity=".35"/><line x1="${cx}" y1="5" x2="${cx}" y2="${TH - 14}" stroke="#6e6e74" stroke-width="1.2"/>`;
    tb.s.forEach((st, i) => {
      const sx = tbSeatX(tb, i);
      s += `<rect x="${sx - 5}" y="${TH - 16}" width="10" height="7" rx="2" fill="${tb.area === 'out' ? '#3f7d6e' : '#8a5a36'}" opacity="${closed ? 0.45 : 1}"/>`;
      const d = st.d;
      if (d) {
        const a = d.state === 'leaving' ? clamp(1 - (t - d.leftAt) / 0.8, 0, 1) : clamp((t - d.t0) / 0.6, 0, 1);
        const mood = d.stars >= 4 ? 2 : d.stars >= 3 ? 1 : 0;
        s += `<g opacity="${a.toFixed(2)}" transform="translate(${sx.toFixed(1)},${TH - 7}) scale(0.38)">${person(d.look, { sit: true, mood, flip: i === 1 })}</g>`;
      }
    });
    // table top and what is on it
    s += `<rect x="${cx - 1}" y="${TH - 16}" width="2" height="8" fill="#5a3a24"/><ellipse cx="${cx}" cy="${TH - 16}" rx="${Math.min(12, tbTW() / 2 - 14)}" ry="3.2" fill="${tb.area === 'out' ? '#e9e4da' : '#7a4a2c'}" stroke="${tb.area === 'out' ? '#9e978b' : '#5a3a24'}" stroke-width=".8" opacity="${closed ? 0.5 : 1}"/>`;
    tb.s.forEach((st, i) => {
      const cxp = cx + (i ? 4.5 : -4.5);
      if (st.dirty) s += `<g transform="translate(${cxp},${TH - 18})">${tbCup(true, 0.75)}</g>`;
      else if (st.d && st.d.state === 'sitting') s += `<g transform="translate(${cxp},${TH - 18})">${st.d.cold ? `<path d="M-3 -7h6l-.8 7h-4.4z" fill="#d9eef5" stroke="#8aa" stroke-width=".5"/><rect x="-2.6" y="-4" width="5.2" height="3.6" fill="#a2683f"/>` : tbCup(false, 0.75)}</g>`;
    });
    if (closed) s += `<text x="${cx}" y="${TH - 20}" text-anchor="middle" font-size="7" font-weight="800" fill="#fff" stroke="#3a2116" stroke-width="2" paint-order="stroke">Closed</text>`;
    s += '</g>';
  }
  // cups flying to the tub, tips floating up
  G.tbFly = (G.tbFly || []).filter(o => t - o.t0 < 0.45);
  for (const o of G.tbFly) { const k = (t - o.t0) / 0.45, x = o.x + (TUB_W / 2 - o.x) * k, y = TH - 18 - Math.sin(k * Math.PI) * 14; s += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${tbCup(true, 0.75)}</g>`; }
  G.tbFloats = (G.tbFloats || []).filter(o => t - o.t0 < 1.4);
  for (const o of G.tbFloats) { const a = t - o.t0; s += `<text x="${o.x}" y="${(20 - a * 12).toFixed(1)}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="10" fill="#f2b632" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - a, 0, 1)}">${o.text}</text>`; }
  return s;
}
// the little mark on a "for here" order card: a cup on a saucer, teal for inside, yellow for the patio
function tbMark(g, bw) {
  if (!g.here || !tbLive()) return '';
  return `<g transform="translate(${-bw / 2 + 2},5)"><circle r="6" fill="${g.pref === 'out' ? '#f2b632' : '#2aa392'}"/><path d="M-3 -2.2h5l-.6 3.4h-3.8z" fill="#fff"/><path d="M2 -1.4a1.4 1.4 0 0 1 0 2.2" fill="none" stroke="#fff" stroke-width=".9"/><path d="M-4 2.2h7" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>`;
}

// ---------------- Touch: tap a table with empty cups, or drag the cups to the tub ----------------
function stripPt(cx, cy) {                                        // the point under the finger in whole-strip units
  const el = $('gstrip'); if (!el) return null;
  const r = el.getBoundingClientRect(); if (cy < r.top || cy > r.bottom + 6 || cx < r.left || cx > r.right) return null;
  const H = stripH(), sx = r.width / 400, sy = r.height ? r.height / H : sx, sc = Math.min(sx, sy) || 1;
  return { x: (cx - r.left - (r.width - 400 * sc) / 2) / sc, y: (cy - r.top - (r.height - H * sc) / 2) / sc };
}
function tbTableAt(cx, cy) {
  const p = stripPt(cx, cy); if (!p || p.y < 0 || p.y >= TH) return null;
  if (p.x < TUB_W) return 'tub';
  let best = null, bd = tbTW() / 2 + 2;
  for (const t of tbTables()) { const d = Math.abs(tbTableX(t) - p.x); if (d < bd) { bd = d; best = t; } }
  return best;
}
function tbGhost(cx, cy) {
  let el = $('tbGhost');
  if (cx == null) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'tbGhost'; el.className = 'lzGhostLike'; el.innerHTML = `<svg viewBox="-12 -12 24 20" width="44" height="36">${tbCup(true, 1.4)}</svg>`; document.body.appendChild(el); }
  el.style.transform = `translate(${cx - 22}px,${cy - 40}px)`;
}
// pointerdown on the strip, before the waiting area and the counter: true when the tables row took it
function tbDown(e) {
  if (!G.running || !tbLive()) return false;
  const t = tbTableAt(e.clientX, e.clientY); if (!t) return false;
  if (t === 'tub') { SFX.play('tap'); toast(tbDirty() ? 'Tap a table with an empty cup, or drag the cup here.' : 'The bus tub: empty cups from the tables go here.'); return true; }
  if (t.s.some(s => s.dirty)) {
    tbDrag = { t, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
    window.addEventListener('pointermove', tbMove); window.addEventListener('pointerup', tbUp); window.addEventListener('pointercancel', tbCancel);
    return true;
  }
  const d = t.s.find(s => s.d && s.d.state === 'sitting');
  SFX.play('tap');
  if (d) toast(`${d.d.name} is enjoying their drink at this table.`);
  else if (t.area === 'out' && !patioOpen()) toast('The patio is closed in the rain. Umbrellas would keep it open.');
  else toast(`A free table ${t.area === 'out' ? 'outside' : 'inside'}. Guests who order for here sit down by themselves.`);
  return true;
}
function tbMove(e) {
  if (!tbDrag || e.pointerId !== tbDrag.id) return;
  if (!tbDrag.moved && Math.hypot(e.clientX - tbDrag.x0, e.clientY - tbDrag.y0) > 8) tbDrag.moved = true;
  if (tbDrag.moved) tbGhost(e.clientX, e.clientY);
}
function tbUp(e) {
  if (!tbDrag || e.pointerId !== tbDrag.id) return;
  const d = tbDrag; tbEnd();
  if (!d.moved || tbTableAt(e.clientX, e.clientY) === 'tub') tbClear(d.t);   // a tap clears too; a drag clears when it lands on the tub
  else toast('Drop the empty cup on the tub at the left, or just tap the table.');
  liveGuests();
}
function tbCancel() { tbEnd(); liveGuests(); }
function tbEnd() { tbDrag = null; tbGhost(null); window.removeEventListener('pointermove', tbMove); window.removeEventListener('pointerup', tbUp); window.removeEventListener('pointercancel', tbCancel); }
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
// ---------------- The Barista Journey: a guided path of stages, missions, rewards and unlock previews ----------------
// Missions read the player's real stats, so old saves get credit. Claimed missions and cleared stages are kept in S.jn.
const JN_ART = {
  heart: '<circle cx="20" cy="20" r="15" fill="#a8693c"/><path d="M20 29c-6-4-9-7-9-10.5a4.5 4.5 0 019-1.2 4.5 4.5 0 019 1.2C29 22 26 25 20 29z" fill="#fbf4e6"/>',
  tulip: '<circle cx="20" cy="20" r="15" fill="#a8693c"/><path d="M20 31c-6-2-9-5-9-8 2 3 6 4 9 4s7-1 9-4c0 3-3 6-9 8z M20 25c-5-1-7-3-7-6 2 2 4 3 7 3s5-1 7-3c0 3-2 5-7 6z M20 19c-3-1-5-3-5-5a3 3 0 015-1 3 3 0 015 1c0 2-2 4-5 5z" fill="#fbf4e6"/>',
  rosetta: '<circle cx="20" cy="20" r="15" fill="#a8693c"/><path d="M20 8v24" stroke="#fbf4e6" stroke-width="1.4"/>' + [10, 14, 18, 22, 26].map((y, i) => `<ellipse cx="${17 - i * 0.6}" cy="${y}" rx="${3 + i * 0.8}" ry="1.6" fill="#fbf4e6" transform="rotate(-18 20 ${y})"/><ellipse cx="${23 + i * 0.6}" cy="${y}" rx="${3 + i * 0.8}" ry="1.6" fill="#fbf4e6" transform="rotate(18 20 ${y})"/>`).join('')
};
const jnSvg = (inner, vb = '0 0 40 40') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const JN_ICON = {
  drink: id => { try { return cupSVG(DRINK[id].cup, idealDrink(specFor(DRINK[id], 20, false))); } catch (e) { return jnSvg('<path d="M10 14h20l-3 16H13z" fill="#fff"/>'); } },
  art: p => jnSvg(JN_ART[p]),
  syrup: col => jnSvg(`<rect x="14" y="13" width="12" height="20" rx="3" fill="${col}" stroke="#3a2116" stroke-width="1.2"/><rect x="18" y="5" width="4" height="8" fill="#3a2116"/><path d="M20 5h7v2.5h-5" fill="#3a2116"/><rect x="15.5" y="20" width="9" height="6" rx="1" fill="#fff" opacity=".85"/>`),
  top: col => jnSvg(`<path d="M13 15h14l-1 18H14z" fill="#e8e2d6" stroke="#3a2116" stroke-width="1.2"/><rect x="12" y="10" width="16" height="5" rx="1.5" fill="#3a2116"/><circle cx="20" cy="24" r="4" fill="${col}"/>`),
  guest: k => jnSvg(`<circle cx="20" cy="15" r="6" fill="#e0b48a"/><path d="M9 34c1-7 5-10 11-10s10 3 11 10z" fill="${k === 'critic' ? '#4a5568' : '#7a4a8c'}"/>${k === 'critic' ? '<rect x="24" y="24" width="8" height="10" rx="1" fill="#fff" stroke="#3a2116"/><path d="M25.5 27h5M25.5 29.5h5" stroke="#3a2116"/>' : '<path d="M12 11c2-6 14-6 16 0-5-1.5-11-1.5-16 0z" fill="#2b2b2b"/><circle cx="20" cy="6" r="1.6" fill="#2b2b2b"/>'}`),
  rank: () => jnSvg(`<path d="M13 4h14l-3 10h-8z" fill="#2aa392"/><circle cx="20" cy="23" r="10" fill="#f2b632" stroke="#9c6411" stroke-width="1.5"/><path d="M20 16.5l2 4.2 4.5.5-3.3 3.1.9 4.5L20 26.6l-4.1 2.2.9-4.5-3.3-3.1 4.5-.5z" fill="#fff6d8"/>`),
  quest: () => jnSvg(`<rect x="10" y="7" width="20" height="26" rx="3" fill="#fff" stroke="#3a2116" stroke-width="1.3"/><path d="M14 14h12M14 19h12M14 24h8" stroke="#3a2116" stroke-width="1.6"/><path d="M23 27l3 3 6-7" stroke="#2aa392" stroke-width="2.4" fill="none"/>`),
  chest: () => jnSvg(`<rect x="7" y="17" width="26" height="15" rx="2" fill="#a0612f" stroke="#5a3017" stroke-width="1.4"/><path d="M7 17c0-6 4-9 13-9s13 3 13 9z" fill="#c07a3c" stroke="#5a3017" stroke-width="1.4"/><rect x="7" y="17" width="26" height="3" fill="#f2b632"/><rect x="17.5" y="17" width="5" height="7" rx="1" fill="#f2b632" stroke="#9c6411"/>`),
  coin: () => jnSvg(`<circle cx="20" cy="20" r="13" fill="#f2b632" stroke="#9c6411" stroke-width="2"/><ellipse cx="20" cy="20" rx="5" ry="7.5" fill="#c98a4b"/><path d="M20 12.5c-2 4.5 2 10 0 15" stroke="#5a3320" stroke-width="1.3" fill="none"/>`),
  badge: n => jnSvg(`<path d="M20 4l13 6v9c0 8-6 13-13 16C13 32 7 27 7 19v-9z" fill="#2aa392" stroke="#134f47" stroke-width="1.5"/><text x="20" y="24" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="13" fill="#fff">${n}</text>`),
  check: () => jnSvg('<path d="M5 12l4 4 10-10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>', '0 0 24 24'),
  tool: k => jnSvg({ bar: '<rect x="9" y="5" width="22" height="30" rx="3" fill="#cfe9f3" stroke="#3a2116" stroke-width="1.3"/><path d="M20 11v14M14 14l12 8M14 22l12-8" stroke="#2f7d95" stroke-width="1.8" stroke-linecap="round"/>', spoon: '<path d="M20 34V8" stroke="#8a949c" stroke-width="2.5"/><ellipse cx="20" cy="34" rx="4" ry="5" fill="#cfd6db" stroke="#3a2116"/><circle cx="20" cy="7" r="3" fill="#cfd6db"/>', froth: '<rect x="16" y="4" width="8" height="14" rx="3" fill="#2a2a2e"/><path d="M20 18v12" stroke="#8a949c" stroke-width="2"/><circle cx="20" cy="32" r="4" fill="none" stroke="#3a2116" stroke-width="1.5"/>', blend: '<path d="M12 8h16l-3 18h-10z" fill="#cfe9f3" stroke="#3a2116" stroke-width="1.3"/><path d="M11 27h18l-2 8H13z" fill="#26262a"/>' }[k] || ''),
  lock: () => jnSvg('<rect x="6" y="11" width="12" height="9" rx="2" fill="currentColor"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/>', '0 0 24 24')
};
const jnIc = u => `<span class="jnIc">${JN_ICON[u.k](u.a)}</span>`;

// What a mission measures. Each returns [progress, need].
const jnSt = () => S.stats || {};
const jnArt = k => Math.round(((jnSt().artBest || {})[k] || {}).s * 100 || 0);
const jnGear = () => Object.values(S.gear || {}).reduce((a, t) => a + (t || 0), 0);
const jnDr = id => (jnSt().drinks || {})[id] || 0;
const JM = {
  shifts: n => [jnSt().shifts || 0, n], served: n => [jnSt().served || 0, n], five: n => [jnSt().five || 0, n],
  shots: n => [jnSt().perfectShots || 0, n], clean: n => [jnSt().cleanShifts || 0, n], combo: n => [jnSt().bestCombo || 0, n],
  quests: n => [jnSt().quests || 0, n], streak: n => [jnSt().bestStreak || 0, n], gear: n => [jnGear(), n],
  drink: (id, n) => [jnDr(id), n], art: (k, p) => [jnArt(k), p], machine: () => [tier('machine') >= 1 ? 1 : 0, 1],
  rep: r => [Math.round(S.rep * 10) / 10 >= r ? 1 : 0, 1], menu: () => [DRINKS.filter(d => jnDr(d.id) > 0).length, DRINKS.length]
};
// [id, text, coins, xp, go, measure, ...args]
const JN = [
  { n: 1, name: 'First day', lv: 2, chest: 50, m: [['s1a', 'Finish your first shift', 20, 15, 'play', 'shifts', 1], ['s1b', 'Serve 5 guests', 25, 15, 'play', 'served', 5], ['s1c', 'Pour a heart scoring 50%+', 30, 20, 'art', 'art', 'heart', 50], ['s1d', 'Buy your first upgrade', 30, 20, 'shop', 'gear', 1]],
    u: [{ k: 'drink', a: 'macchiato', t: 'Macchiato' }, { k: 'drink', a: 'conpanna', t: 'Espresso con panna' }, { k: 'syrup', a: '#9c6a3c', t: 'Hazelnut syrup' }, { k: 'quest', t: 'Plant milk quests' }] },
  { n: 2, name: 'Learning the ropes', lv: 3, chest: 60, m: [['s2a', 'Serve a macchiato', 20, 15, 'play', 'drink', 'macchiato', 1], ['s2b', 'Serve 3 five-star drinks', 30, 20, 'play', 'five', 3], ['s2c', 'Pull 5 perfect shots', 35, 25, 'play', 'shots', 5]],
    u: [{ k: 'rank', t: 'Junior barista' }, { k: 'drink', a: 'cortado', t: 'Cortado' }, { k: 'drink', a: 'longblack', t: 'Long black' }, { k: 'drink', a: 'cappuccino', t: 'Cappuccino' }, { k: 'quest', t: 'Latte art quests' }] },
  { n: 3, name: 'Milk matters', lv: 4, chest: 70, m: [['s3a', 'Serve 2 cappuccinos', 30, 20, 'play', 'drink', 'cappuccino', 2], ['s3b', 'Finish a shift with no walkouts', 40, 25, 'play', 'clean', 1], ['s3c', 'Hit a ×3 combo', 35, 25, 'play', 'combo', 3]],
    u: [{ k: 'drink', a: 'latte', t: 'Caffè latte' }, { k: 'drink', a: 'ristretto', t: 'Ristretto' }, { k: 'top', a: '#8a5a33', t: 'Nutmeg' }, { k: 'guest', a: 'snob', t: 'Coffee snobs' }] },
  { n: 4, name: 'Heart of the café', lv: 5, chest: 80, m: [['s4a', 'Serve 3 caffè lattes', 35, 25, 'play', 'drink', 'latte', 3], ['s4b', 'Pour a heart scoring 75%+', 40, 30, 'art', 'art', 'heart', 75], ['s4c', 'Finish 3 daily quests', 40, 30, 'play', 'quests', 3]],
    u: [{ k: 'art', a: 'tulip', t: 'Tulip latte art' }, { k: 'drink', a: 'flatwhite', t: 'Flat white' }, { k: 'drink', a: 'lungo', t: 'Lungo' }, { k: 'syrup', a: '#a995cf', t: 'Lavender syrup' }] },
  { n: 5, name: 'Tulip season', lv: 6, chest: 90, m: [['s5a', 'Pour a tulip scoring 60%+', 45, 30, 'art', 'art', 'tulip', 60], ['s5b', 'Own 3 upgrades', 45, 30, 'shop', 'gear', 3], ['s5c', 'Serve 50 drinks in total', 40, 30, 'play', 'served', 50]],
    u: [{ k: 'rank', t: 'Barista' }, { k: 'drink', a: 'mocha', t: 'Caffè mocha' }, { k: 'drink', a: 'piccolo', t: 'Piccolo latte' }, { k: 'top', a: '#3b2014', t: 'Chocolate shavings' }] },
  { n: 6, name: 'Sweet side', lv: 7, chest: 100, m: [['s6a', 'Serve 2 caffè mochas', 40, 30, 'play', 'drink', 'mocha', 2], ['s6b', 'Serve 3 five-star drinks in a row', 50, 35, 'play', 'streak', 3], ['s6c', 'Finish 8 shifts', 40, 30, 'play', 'shifts', 8]],
    u: [{ k: 'tool', a: 'bar', t: 'The cold bar' }, { k: 'drink', a: 'icedlatte', t: 'Iced latte' }, { k: 'drink', a: 'icedamericano', t: 'Iced americano' }, { k: 'syrup', a: '#7a4a24', t: 'Brown sugar syrup' }, { k: 'guest', a: 'critic', t: 'Food critics' }] },
  { n: 7, name: 'Iced and busy', lv: 8, chest: 110, m: [['s7a', 'Serve 2 iced lattes', 45, 30, 'play', 'drink', 'icedlatte', 2], ['s7b', 'Pull 20 perfect shots in total', 50, 35, 'play', 'shots', 20]],
    u: [{ k: 'art', a: 'rosetta', t: 'Rosetta latte art' }, { k: 'drink', a: 'caramelmac', t: 'Caramel macchiato' }, { k: 'drink', a: 'coldbrew', t: 'Cold brew' }, { k: 'drink', a: 'icedmocha', t: 'Iced mocha' }, { k: 'tool', a: 'spoon', t: 'Bar spoon' }] },
  { n: 8, name: 'The rosetta', lv: 9, chest: 120, m: [['s8a', 'Pour a rosetta scoring 50%+', 60, 40, 'art', 'art', 'rosetta', 50], ['s8b', 'Serve a caramel macchiato', 45, 30, 'play', 'drink', 'caramelmac', 1], ['s8c', 'Finish 12 shifts', 50, 35, 'play', 'shifts', 12]],
    u: [{ k: 'drink', a: 'breve', t: 'Breve latte' }, { k: 'drink', a: 'whitemocha', t: 'White mocha' }, { k: 'syrup', a: '#d9772f', t: 'Pumpkin spice syrup' }, { k: 'drink', a: 'icedcap', t: 'Iced cappuccino' }, { k: 'tool', a: 'froth', t: 'Milk frother' }] },
  { n: 9, name: 'Pro bar', lv: 10, chest: 150, m: [['s9a', 'Get the two-group machine', 60, 40, 'shop', 'machine'], ['s9b', 'Serve 100 drinks in total', 60, 40, 'play', 'served', 100], ['s9c', 'Serve a breve latte', 45, 30, 'play', 'drink', 'breve', 1]],
    u: [{ k: 'rank', t: 'Senior barista' }, { k: 'drink', a: 'spanish', t: 'Spanish latte' }, { k: 'drink', a: 'icedspanish', t: 'Iced Spanish latte' }] },
  { n: 10, name: 'Senior shift', lv: 11, chest: 160, m: [['s10a', 'Serve 2 Spanish lattes', 50, 35, 'play', 'drink', 'spanish', 2], ['s10b', 'Finish 5 shifts with no walkouts', 70, 45, 'play', 'clean', 5], ['s10c', 'Get your café rating to 4.5', 70, 45, 'play', 'rep', 4.5]],
    u: [{ k: 'drink', a: 'affogato', t: 'Affogato' }, { k: 'drink', a: 'cfcoldbrew', t: 'Cold foam cold brew' }] },
  { n: 11, name: 'Full menu', lv: 14, chest: 200, m: [['s11a', 'Serve an affogato', 50, 35, 'play', 'drink', 'affogato', 1], ['s11b', `Serve all ${DRINKS.length} drinks at least once`, 120, 60, 'play', 'menu'], ['s11c', 'Pour a rosetta scoring 80%+', 90, 50, 'art', 'art', 'rosetta', 80]],
    u: [{ k: 'rank', t: 'Head barista' }, { k: 'drink', a: 'caramelfrappe', t: 'Caramel frappé' }, { k: 'drink', a: 'mochafrappe', t: 'Mocha frappé' }, { k: 'tool', a: 'blend', t: 'Blender' }] },
  { n: 12, name: 'Head of the bar', lv: 18, rep: 4.5, chest: 300, m: [['s12a', 'Serve 300 drinks in total', 120, 60, 'play', 'served', 300], ['s12b', 'Serve 8 five-star drinks in a row', 120, 60, 'play', 'streak', 8], ['s12c', 'Own 12 upgrades', 120, 60, 'shop', 'gear', 12]],
    u: [{ k: 'rank', t: 'Master barista' }] },
  { n: 13, name: 'Coffee legend', lv: 21, chest: 500, m: [['s13a', 'Serve 500 drinks in total', 150, 70, 'play', 'served', 500], ['s13b', `Own every upgrade (${GEAR.reduce((a, g) => a + g.tiers.length - 1, 0)})`, 200, 80, 'shop', 'gear', GEAR.reduce((a, g) => a + g.tiers.length - 1, 0)]],
    u: [{ k: 'rank', t: 'Coffee legend' }] }
];
const jnStage = n => JN[n - 1];
const jnMis = m => ({ id: m[0], t: m[1], c: m[2], x: m[3], go: m[4], p: JM[m[5]](...m.slice(6)) });
const jnDone = mm => mm.p[0] >= mm.p[1];
const jnGateOk = s => S.lvl >= s.lv && (!s.rep || Math.round(S.rep * 10) / 10 >= s.rep);

// Save state. A save made before the journey existed starts at the stage that matches its level.
function jnInit() {
  if (S.jn && S.jn.v === 1) return;
  const jn = { v: 1, stage: 1, claimed: {}, seen: {}, cleared: [], catchup: 0 };
  let n = 1; while (n < JN.length && S.lvl >= jnStage(n).lv) n++;
  let count = 0;
  for (let i = 1; i < n; i++) { const s = jnStage(i); jn.cleared.push(i); s.m.forEach(m => { jn.claimed[m[0]] = 'past'; count++; }); }
  jn.stage = n; jn.catchup = Math.min(150, count * 10);
  jnStage(n).m.forEach(m => { if (jnDone(jnMis(m))) jn.seen[m[0]] = 1; });   // already done: claimable, no banner
  S.jn = jn; save();
}
jnInit();

function jnCur() { return jnStage(Math.min(S.jn.stage, JN.length)); }
function jnClaimable() {
  if (S.jn.catchup > 0) return true;
  const s = jnCur(); if (S.jn.cleared.includes(s.n)) return false;
  const ms = s.m.map(jnMis); if (ms.some(mm => jnDone(mm) && !S.jn.claimed[mm.id])) return true;
  return ms.every(mm => S.jn.claimed[mm.id]) && jnGateOk(s);
}

// ---------- banner: a mission done, or moved forward, during play ----------
let jnLastTick = 0, jnLastProg = {};
function jnBanner(title, sub, done) {
  let el = $('jnBanner');
  if (!el) { el = document.createElement('div'); el.id = 'jnBanner'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = done ? 'done' : '';
  el.innerHTML = `${jnIc({ k: 'quest' })}<span><b></b><small></small></span>`;
  el.querySelector('b').textContent = title; el.querySelector('small').textContent = sub;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(jnBanner.t); jnBanner.t = setTimeout(() => { el.hidden = true; }, done ? 3800 : 2600);
}
function jnCheck() {
  if (!S.jn) return;
  const s = jnCur(); if (S.jn.cleared.includes(s.n)) return;
  let any = false;
  for (const m of s.m) {
    const mm = jnMis(m); if (S.jn.claimed[mm.id]) continue;
    if (jnDone(mm) && !S.jn.seen[mm.id]) {
      S.jn.seen[mm.id] = 1; any = true; SFX.play('mission');
      jnBanner('Mission done: ' + mm.t, G.running && !G.practice ? `+${mm.c} coins · claim it after the shift` : `+${mm.c} coins · claim it on the home screen`, true);
    } else if (!jnDone(mm) && mm.p[1] > 1 && mm.p[1] <= 12 && G.running && !G.tutorial) {
      const was = jnLastProg[mm.id]; jnLastProg[mm.id] = mm.p[0];
      if (was != null && mm.p[0] > was && Date.now() - jnLastTick > 25000) { jnLastTick = Date.now(); jnBanner(mm.t, `${mm.p[0]} / ${mm.p[1]} · +${mm.c} coins`, false); }
    } else jnLastProg[mm.id] = mm.p[0];
  }
  if (any) save();
  jnDot();
}
function jnDot() { const b = $('menuBtn'); if (b) b.classList.toggle('jnDot', jnClaimable()); navPaint(); }
setInterval(jnCheck, 1000);

// ---------- mission rows ----------
function jnRow(mm, opts = {}) {
  const cl = S.jn.claimed[mm.id], done = jnDone(mm);
  const st = cl ? 'claimed' : done ? 'done' : '';
  const prog = mm.p[1] === 1 ? (done ? 'Done' : 'Not yet') : `${Math.min(mm.p[0], mm.p[1])} / ${mm.p[1]}${/scoring/.test(mm.t) ? '%' : ''}`;
  const act = opts.noAct ? '' : cl ? '' : done ? `<button class="jnClaim" data-jclaim="${mm.id}">Claim</button>` : `<button class="jnGo" data-jgo="${mm.go}">${{ play: 'Play', shop: 'Shop', art: 'Practice', farms: 'Beans' }[mm.go]}</button>`;
  return `<div class="jnRow ${st}"><span class="jnCk">${cl || done ? JN_ICON.check() : ''}</span>
    <span class="jnTx"><b>${mm.t}</b><small>${cl === 'past' ? 'Done before' : cl ? 'Claimed' : prog} · <span class="pill">+${mm.c}</span> <span class="pill xpP">${mm.x} XP</span></small>
    ${cl ? '' : `<span class="jnBar"><i style="width:${Math.min(100, mm.p[0] / mm.p[1] * 100)}%"></i></span>`}</span>${act}</div>`;
}
function jnGateRow(s) {
  const ok = jnGateOk(s), pct = S.lvl >= s.lv ? 100 : Math.min(100, ((S.lvl - 1) + S.xp / xpNeed(S.lvl)) / (s.lv - 1) * 100);
  return `<div class="jnRow gate ${ok ? 'done' : ''}"><span class="jnCk">${ok ? JN_ICON.check() : ''}</span><span class="jnTx"><b>Reach level ${s.lv}${s.rep ? ` with a ${s.rep} café rating` : ''}</b>
    <small>${ok ? 'Done' : `You're level ${S.lvl}${s.rep ? `, rating ${S.rep.toFixed(1)}` : ''}`} · opens the stage chest</small><span class="jnBar gold"><i style="width:${pct}%"></i></span></span></div>`;
}
function jnUnlocks(s, label) {
  return `<div class="jnUnl"><span class="lb">${label || `Unlocks at level ${s.lv}`}</span><div class="jnIcs">${s.u.map(u => `<span class="jnU">${jnIc(u)}<small>${u.t}</small></span>`).join('')}</div></div>`;
}
function jnBind(back) {
  document.querySelectorAll('[data-jclaim]').forEach(b => b.onclick = e => { e.stopPropagation(); jnClaim(b.dataset.jclaim, back); });
  document.querySelectorAll('[data-jgo]').forEach(b => b.onclick = () => jnGo(b.dataset.jgo));
  const ch = $('jnChest'); if (ch) ch.onclick = () => jnOpenChest(back);
  const cu = $('jnCatch'); if (cu) cu.onclick = () => jnCatchup(back);
  const mp = $('jnMap'); if (mp) mp.onclick = () => { SFX.play('swoosh'); openJourney(); };
}
function jnGo(go) {
  SFX.play('pop');
  if (go === 'shop') { openShop(); return; }
  if (go === 'farms') { openPantry(); return; }
  if (go === 'camps') { campTab = 'camps'; openCamps(); return; }
  if (go === 'stars' && typeof openStars === 'function') { openStars(true); return; }
  if (go === 'cup' || go === 'wall') { gpTab = go; openCup(); return; }
  if (go === 'art') { if (G.running && !G.practice) { closeSheet(); toast('Pour latte art for a guest, or practice after the shift'); return; } closeSheet(); openArtPractice(); return; }
  if (G.running) { closeSheet(); return; }
  startShift();
}

// The board on the home screen (and the core of the map's current stage).
function jnBoard() {
  const s = jnCur(), ms = s.m.map(jnMis), allClaimed = ms.every(mm => S.jn.claimed[mm.id]), cleared = S.jn.cleared.includes(s.n);
  const claimed = ms.filter(mm => S.jn.claimed[mm.id]).length;
  const catchup = S.jn.catchup > 0 ? `<div class="jnCatch"><span class="jnIc lg">${JN_ICON.chest()}</span><span><b>Welcome to the Barista Journey</b><small>You've already cleared ${S.jn.cleared.length} stage${S.jn.cleared.length === 1 ? '' : 's'}. Here's a catch-up chest.</small></span><button class="jnClaim" id="jnCatch">Open · ${S.jn.catchup}</button></div>` : '';
  if (cleared) return `${catchup}<div class="jnBoard"><div class="jnHd"><div><span class="k">THE BARISTA JOURNEY</span><h3>All ${JN.length} stages cleared</h3></div><button class="jnMapB" id="jnMap">Map</button></div><p class="note">You're a Coffee legend. Keep pouring for the top of the leaderboard.</p></div>`;
  return `${catchup}<div class="jnBoard"><div class="jnHd"><div><span class="k">STAGE ${s.n} OF ${JN.length}</span><h3>${s.name}</h3></div><button class="jnMapB" id="jnMap">Map</button></div>
    <span class="jnBar gold thick"><i style="width:${(claimed + (jnGateOk(s) ? 1 : 0)) / (ms.length + 1) * 100}%"></i></span>
    <div class="jnList">${ms.map(mm => jnRow(mm)).join('')}${jnGateRow(s)}</div>
    ${allClaimed && jnGateOk(s) ? `<button class="big jnChestB" id="jnChest">Open the stage chest · ${s.chest} coins</button>` : jnUnlocks(s, `Next at level ${s.lv} · stage chest ${s.chest} coins`)}</div>`;
}

// ---------- claiming ----------
function jnFx(html) {
  let el = $('jnFx'); if (!el) { el = document.createElement('div'); el.id = 'jnFx'; document.body.appendChild(el); }
  el.innerHTML = `<div class="jnRay"></div><div class="jnCard">${html}</div>`; el.hidden = false;
  return el;
}
function jnFxClose() { const el = $('jnFx'); if (el) el.hidden = true; }
function jnCountUp(from, to) {
  const el = $('coins'); if (!el) return; const t0 = performance.now(), d = 700, my = jnCountUp.n = (jnCountUp.n || 0) + 1;
  const step = t => { if (my !== jnCountUp.n) return; const k = Math.min(1, Math.max(0, (t - t0) / d)); el.textContent = fmtK(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); else updateTop(); };
  requestAnimationFrame(step);
  const cs = $('coinStat'); if (cs) { cs.classList.remove('jnPulse'); void cs.offsetWidth; cs.classList.add('jnPulse'); }
}
function jnFly(n) {
  const fx = $('jnFx'), cs = $('coinStat'); if (!fx || !cs) return;
  const r = cs.getBoundingClientRect(), W = window.innerWidth || 360, H = window.innerHeight || 640;
  for (let i = 0; i < n; i++) { const c = document.createElement('i'); c.className = 'jnCoin'; c.style.left = (W / 2 - 8 + rnd(-20, 20)) + 'px'; c.style.top = (H * 0.42) + 'px';
    c.style.setProperty('--dx', (r.left + r.width / 2 - W / 2) + 'px'); c.style.setProperty('--dy', (r.top + r.height / 2 - H * 0.42) + 'px'); c.style.animationDelay = (i * 0.05) + 's'; fx.appendChild(c); setTimeout(() => c.remove(), 1600); }
}
function jnReward(coins, xp) {
  const from = S.coins; S.coins += coins; if (xp) addXp(xp); save(); jnCountUp(from, S.coins); jnFly(Math.min(14, 4 + Math.round(coins / 10)));
}
function jnClaim(id, back) {
  const s = jnCur(), m = s.m.find(x => x[0] === id); if (!m) return;
  const mm = jnMis(m); if (S.jn.claimed[id] || !jnDone(mm)) return;
  S.jn.claimed[id] = 1; save(); SFX.play('claim');
  const el = jnFx(`<span class="jnIc huge">${JN_ICON.coin()}</span><h2>Mission complete</h2><p class="note"></p><div class="jnBig">+${mm.c}</div><span class="pill xpP">+${mm.x} XP</span><button class="big" id="jnCollect">Collect</button>`);
  el.querySelector('.note').textContent = mm.t;
  jnReward(mm.c, mm.x);
  $('jnCollect').onclick = () => { SFX.play('pop'); jnFxClose(); jnDot(); if (back) back(); if (typeof pushOffer === 'function') setTimeout(() => pushOffer(), 400); };
}
function jnCatchup(back) {
  const c = S.jn.catchup; if (!(c > 0)) return;
  S.jn.catchup = 0; save(); SFX.play('chest');
  jnFx(`<span class="jnIc huge">${JN_ICON.chest()}</span><h2>Catch-up chest</h2><p class="note">For the ${S.jn.cleared.length} stage${S.jn.cleared.length === 1 ? '' : 's'} you cleared before the journey began.</p><div class="jnBig">+${c} coins</div><div class="jnIcs">${S.jn.cleared.map(n => `<span class="jnIc">${JN_ICON.badge(n)}</span>`).join('')}</div><button class="big" id="jnCollect">Collect</button>`);
  jnReward(c, 0);
  $('jnCollect').onclick = () => { SFX.play('pop'); jnFxClose(); jnDot(); if (back) back(); };
}
function jnOpenChest(back) {
  const s = jnCur(); if (S.jn.cleared.includes(s.n) || !s.m.every(m => S.jn.claimed[m[0]]) || !jnGateOk(s)) return;
  S.jn.cleared.push(s.n); if (s.n < JN.length) { S.jn.stage = s.n + 1; const nx = jnStage(s.n + 1); nx.m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); }
  save(); SFX.play('chest');
  const nx = s.n < JN.length ? jnStage(s.n + 1) : null;
  jnFx(`<span class="k">STAGE ${s.n} CLEARED</span><span class="jnIc huge">${JN_ICON.chest()}</span><div class="jnBig">+${s.chest} coins</div><p>Badge earned: <b>${s.name}</b></p>
    ${jnUnlocks(s, `Now on your menu at level ${s.lv}`)}<button class="big" id="jnCollect">${nx ? `Start stage ${nx.n}: ${nx.name}` : 'You are a Coffee legend'}</button>`);
  jnReward(s.chest, 0);
  document.querySelectorAll('#jnFx .jnU').forEach((u, i) => { u.style.animationDelay = (0.5 + i * 0.25) + 's'; setTimeout(() => SFX.play('unlock'), 600 + i * 250); });
  $('jnCollect').onclick = () => { SFX.play('pop'); jnFxClose(); jnDot(); if (back) back(); };
  try { bcStatsSync(); } catch (e) {}
}

// ---------- the map ----------
function openJourney(focus) {
  const cur = jnCur().n, n = JN.length, gap = 92, H = n * gap + 70, W = 360;
  const pos = i => [i % 2 ? 72 : 288, H - 50 - (i - 1) * gap];      // stage 1 at the bottom
  let d = ''; for (let i = 1; i <= n; i++) { const [x, y] = pos(i); if (i === 1) d = `M${x} ${y}`; else { const [px, py] = pos(i - 1); d += ` C${px} ${py - gap * 0.55}, ${x} ${y + gap * 0.55}, ${x} ${y}`; } }
  const [cx, cy] = pos(cur);
  let done = ''; for (let i = 2; i <= cur; i++) { const [x, y] = pos(i), [px, py] = pos(i - 1); done += `${i === 2 ? `M${px} ${py}` : ''} C${px} ${py - gap * 0.55}, ${x} ${y + gap * 0.55}, ${x} ${y}`; }
  const nodes = JN.map(s => {
    const [x, y] = pos(s.n), cl = S.jn.cleared.includes(s.n), isCur = s.n === cur && !cl, lab = s.n % 2 ? 1 : -1;
    const fill = cl ? '#2aa392' : isCur ? '#f2b632' : '#4a2f21';
    const r = isCur ? 24 : 19;
    return `<g class="jnNode" data-jst="${s.n}" role="button" tabindex="0" aria-label="Stage ${s.n}: ${s.name}" transform="translate(${x} ${y})">
      ${isCur ? '<circle r="38" class="jnGlow"/>' : ''}<circle r="${r}" fill="${fill}" stroke="${isCur ? '#fff3c4' : '#1a0f0a'}" stroke-width="3"/>
      ${cl || isCur ? `<text y="7" text-anchor="middle" class="jnNum" fill="${isCur ? '#3a2116' : '#fff'}">${s.n}</text>` : '<g transform="translate(-9 -10)" style="color:#a88b72"><svg width="18" height="18" viewBox="0 0 24 24"><rect x="6" y="11" width="12" height="9" rx="2" fill="currentColor"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></g>'}
      <text x="${lab * 34}" y="-3" text-anchor="${lab > 0 ? 'start' : 'end'}" class="jnLab">${s.name}</text>
      <text x="${lab * 34}" y="14" text-anchor="${lab > 0 ? 'start' : 'end'}" class="jnSub">${cl ? rpNodeSub(s.n) : isCur ? 'You are here' : 'Level ' + s.lv + ' · chest ' + s.chest}</text></g>`;
  }).join('');
  openSheet(`<div class="jnMapHd"><span class="k">THE BARISTA JOURNEY</span><h2>Stage ${Math.min(cur, n)} of ${n}</h2><p class="note">Tap a stage to see its missions and what it unlocks. Replay any cleared stage as practice.</p><button class="jnMapB rpGemB" id="jnGemsB">${rpGemPlain('#b9a6ff', 22)} Gems ${rpGemCount()} / ${n}</button></div>
    <div class="jnMapWrap" id="jnMapWrap"><svg viewBox="0 0 ${W} ${H}" class="jnMapSvg" aria-label="Journey map">
      <path d="${d}" class="jnRoad"/><path d="${done}" class="jnRoadDone"/>${nodes}</svg></div>`, false);
  navSet('journey');
  document.querySelectorAll('[data-jst]').forEach(g => { const go = () => { SFX.play('pop'); openStage(+g.dataset.jst); }; g.onclick = go; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') go(); }; });
  if ($('jnHome')) $('jnHome').onclick = () => openHome();
  $('jnGemsB').onclick = () => { SFX.play('pop'); openGems(); };
  const wrap = $('jnMapWrap'), focusN = focus || cur;
  requestAnimationFrame(() => { try { const [, fy] = pos(focusN), sv = wrap.querySelector('svg'), sc = (sv && sv.clientWidth || wrap.clientWidth) / W; wrap.scrollTop = Math.max(0, fy * sc - wrap.clientHeight / 2); } catch (e) {} });
}
function openStage(n) {
  const s = jnStage(n), cur = jnCur().n, cl = S.jn.cleared.includes(n), isCur = n === cur && !cl, ms = s.m.map(jnMis);
  const state = cl ? 'Cleared' : isCur ? 'You are here' : n > cur ? 'Locked' : '';
  openSheet(`<span class="k">STAGE ${n} · ${state.toUpperCase()}</span><h2>${s.name}</h2>
    <p class="note">${cl ? `You cleared this stage and earned its badge.` : isCur ? 'Your current stage. Finish its missions and reach the level to open the chest.' : `Opens when you clear stage ${n - 1}.`}</p>
    ${cl ? rpStageBlock(n) : ''}
    ${jnUnlocks(s, cl ? `Unlocked at level ${s.lv}` : `What you'll get at level ${s.lv}`)}
    <h3>Missions</h3><div class="jnList">${ms.map(mm => isCur || cl ? jnRow(mm, { noAct: !isCur }) : `<div class="jnRow locked"><span class="jnCk"></span><span class="jnTx"><b>${mm.t}</b><small><span class="pill">+${mm.c}</span> <span class="pill xpP">${mm.x} XP</span></small></span></div>`).join('')}
      ${isCur ? jnGateRow(s) : `<div class="jnRow locked gate"><span class="jnCk"></span><span class="jnTx"><b>Reach level ${s.lv}${s.rep ? ` with a ${s.rep} café rating` : ''}</b><small>opens the chest</small></span></div>`}</div>
    <div class="jnRow chest"><span class="jnIc">${JN_ICON.chest()}</span><span class="jnTx"><b>Stage chest: ${s.chest} coins</b><small>and the "${s.name}" badge</small></span></div>
    <div class="pair" style="margin-top:12px"><button class="big warm" id="jnBackMap">Back to the map</button>${isCur ? `<button class="big jnOpen" id="jnHome2"><span class="jnOpenTx">${navRunning() ? 'Back to the bar' : 'Open the café'}</span></button>` : ''}</div>`, false);
  jnBind(() => openStage(n));
  $('jnBackMap').onclick = () => { SFX.play('swoosh'); openJourney(n); };
  if ($('jnHome2')) $('jnHome2').onclick = () => navPlay();
  if ($('rpGoBtn')) $('rpGoBtn').onclick = () => { if (navRunning()) { closeSheet(); return; } SFX.play('pop'); rpStart(n); };
  if ($('rpGemRow')) $('rpGemRow').onclick = () => { SFX.play('pop'); openGems(() => openStage(n)); };
}
// Missions on the Pause card: up to two still open in the current stage.
function jnPauseRows() {
  const s = jnCur(); if (S.jn.cleared.includes(s.n)) return '';
  const ms = s.m.map(jnMis).filter(mm => !S.jn.claimed[mm.id]).slice(0, 2);
  return ms.length ? `<div class="jnList jnPause">${ms.map(mm => jnRow(mm, { noAct: true })).join('')}</div>` : '';
}
// Missions block on the shift summary.
function jnSummary() {
  const s = jnCur(); if (S.jn.cleared.includes(s.n)) return '';
  const ms = s.m.map(jnMis), left = ms.filter(mm => !S.jn.claimed[mm.id] && !jnDone(mm)).length + (jnGateOk(s) ? 0 : 1);
  return `<h3 class="jnSumH">Stage ${s.n}: ${s.name}</h3><div class="jnList">${ms.map(mm => jnRow(mm)).join('')}</div>
    <p class="note">${left ? `${left} more to clear stage ${s.n} and open its ${s.chest}-coin chest.` : `Everything's done. Claim your missions and open the ${s.chest}-coin chest on the home screen.`}</p>`;
}
function jnBadge() { const c = S.jn && S.jn.cleared.length; return c ? (c >= JN.length ? 'Journey complete' : `Stage ${c}: ${jnStage(c).name}`) : ''; }
// The street outside the café, for the home screen.
const JN_STREET = `<svg viewBox="0 0 290 118" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="jnSk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a"/><stop offset="1" stop-color="#f59e6b"/></linearGradient></defs>
  <rect width="290" height="118" fill="url(#jnSk)"/><circle cx="238" cy="30" r="14" fill="#fff3c4" opacity=".9"/>
  <rect x="0" y="34" width="52" height="70" fill="#8a5a6e"/><rect x="200" y="26" width="90" height="78" fill="#6e4a64"/>${[0, 1, 2].map(i => `<rect x="${8 + i * 15}" y="44" width="9" height="12" fill="#ffe2a8"/><rect x="${210 + i * 26}" y="38" width="14" height="14" fill="#ffe2a8"/>`).join('')}
  <rect x="52" y="22" width="148" height="82" fill="#3f2a21"/><rect x="58" y="30" width="136" height="20" rx="3" fill="#1a0f0a"/><text x="126" y="45" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="14" fill="#f2b632">BARISTA CITY</text>
  <path d="M52 52h148l-6 12H58z" fill="#2aa392"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${58 + i * 20} 64h20l-3 6h-14z" fill="${i % 2 ? '#2aa392' : '#f7efe2'}"/>`).join('')}
  <rect x="64" y="72" width="54" height="32" fill="#ffd99a" opacity=".85"/><rect x="134" y="72" width="26" height="32" fill="#7a4a2c"/><circle cx="155" cy="89" r="1.6" fill="#f2b632"/><rect x="168" y="72" width="26" height="32" fill="#ffd99a" opacity=".85"/>
  <path d="M74 98h34M80 90c2-4 6-4 8 0" stroke="#7a4a2c" stroke-width="2" fill="none"/>
  <rect x="0" y="104" width="290" height="14" fill="#5d4a44"/><rect x="0" y="104" width="290" height="3" fill="#8b7a72"/>
  <rect x="22" y="58" width="3" height="46" fill="#2b1d18"/><circle cx="23.5" cy="57" r="5" fill="#fff3c4"/><path d="M118 104l-6-14h16z" fill="#1a0f0a"/><text x="120" y="100" text-anchor="middle" font-size="5" font-weight="800" fill="#f7efe2" font-family="Nunito">OPEN</text>
</svg>`;
// After a claim on the shift summary, redraw just the missions block in place.
function jnSumRefresh() {
  const j = document.querySelector('#sheetBody .jnList'); if (!j) return;
  const tmp = document.createElement('div'); tmp.innerHTML = jnSummary(); const nl = tmp.querySelector('.jnList');
  if (nl) j.replaceWith(nl); else j.remove();
  jnBind(jnSumRefresh);
}
// ---------------- Local farm partners: letters, bean cards, the Farm stall, partner trust and bean certificates ----------------
// Phase 1. The farms are invented stand-ins modeled on real Philippine growing regions; real farms replace them one by one
// only after each farm agrees in writing. The "Real origin" notes are sourced facts about the region, not about the farm.
// One game day = one shift: roast dates, resting and freshness count shifts, so time away costs nothing.
const FARMS = [
  { id: 'passroad', name: 'Pass Road Growers', place: 'Ilocos Sur', type: 'Fine Robusta', col: '#c9a273', leaf: '#4f7a3a',
    from: 'Manang Lorna, Pass Road Growers',
    letter: 'Word reached our hills that your café keeps serving five-star cups. Our pickers chose only the ripest red cherries this season. Would you try our Robusta?',
    gate: { t: 'Serve 15 five-star drinks', f: () => [(S.stats.five || 0), 15], lv: 3 },
    story: 'Forty families farm the slopes above an old mountain road. They dry their cherries whole on raised beds, which gives this Robusta its sweet, nutty body. It holds up well under milk.',
    real: { t: 'Real origin: Ilocos Sur farmers in Gregorio del Pilar and Sigay took the top 5 Robusta places at the 2023 Philippine Coffee Quality Competition.', src: 'MindaNews, June 2023', url: 'https://mindanews.com/business/2023/06/mindanao-coffee-farmers-sweep-pcqc-2023/' } },
  { id: 'ulap', name: 'Ulap Ridge Farm', place: 'Benguet', type: 'Highland Arabica', col: '#d8b98a', leaf: '#3d6b47',
    from: 'Kuya Ben, Ulap Ridge Farm',
    letter: 'Your café rating is the talk of the mountain trail. We grow Typica up in the clouds, washed and dried slowly. We think your milk and your hands would do it justice.',
    gate: { t: 'Reach a 4.5 café rating with 60+ drinks served', f: () => [Math.round(S.rep * 10) / 10 >= 4.5 && (S.stats.served || 0) >= 60 ? 1 : 0, 1], lv: 5 },
    story: 'The farm sits at 1,600 m where the mist comes in every afternoon. Old Typica trees ripen slowly in the cold, so the cup is bright and floral, like lemon peel and jasmine.',
    real: { t: 'Real origin: Benguet Arabica dates back to the 1870s, and the 2025 national Arabica champion came from La Trinidad, Benguet.', src: 'Wikipedia · Benguet coffee; BusinessWorld 2025', url: 'https://en.wikipedia.org/wiki/Benguet_coffee' } },
  { id: 'baraco', name: 'Baraco Hill Heritage', place: 'Batangas', type: 'Barako (Liberica)', col: '#a87c50', leaf: '#556b2f',
    from: 'Lolo Andoy, Baraco Hill Heritage',
    letter: 'My grandfather planted these Barako trees. Few cafés still serve them. You earned a certificate with another farm\'s beans, so we know you treat coffee with respect. Here is ours.',
    gate: { t: 'Earn any Bronze bean certificate and serve 150 drinks', f: () => [farmCertCount(1) >= 1 && (S.stats.served || 0) >= 150 ? 1 : 0, 1], lv: 7 },
    story: 'Barako trees grow taller than a house, and their big beans are picked from ladders. The cup is bold and smoky with a ripe jackfruit sweetness. Strong enough for kapeng barako lovers.',
    real: { t: 'Real origin: Lipa, Batangas was the country\'s first coffee capital from 1730. Barako is now under 1% of Philippine output and is on Slow Food\'s Ark of Taste.', src: 'Slow Food Foundation · Barako', url: 'https://www.fondazioneslowfood.com/en/ark-of-taste-slow-food/barako-coffee/' } }
];
const FARM = Object.fromEntries(FARMS.map(f => [f.id, f]));
// Two beans per farm: the regular lot (sample, then the stall at trust 3) and an exclusive lot (trust 8, a few bags a week).
// tip = extra coins on a 4 or 5 star cup made with the bean.
const BEANS = [
  { id: 'passroad', farm: 'passroad', name: 'Pass Road Robusta', rar: 'Fine', variety: 'Fine Robusta', process: 'Natural', alt: 700, roast: 'Medium', score: 82.5,
    notes: ['roasted almond', 'milk chocolate', 'brown sugar'], tip: 2, price: 35 },
  { id: 'passroad-x', farm: 'passroad', name: 'Tirad Ridge Honey Robusta', rar: 'Fine+', variety: 'Fine Robusta', process: 'Honey', alt: 850, roast: 'Medium', score: 84.5, ex: true,
    notes: ['caramel', 'cacao nib', 'dried date'], tip: 3, price: 55 },
  { id: 'ulap', farm: 'ulap', name: 'Ulap Ridge Typica', rar: 'Specialty', variety: 'Arabica Typica', process: 'Washed', alt: 1600, roast: 'Light-medium', score: 85.5,
    notes: ['lemon peel', 'jasmine', 'brown sugar'], tip: 4, price: 60 },
  { id: 'ulap-x', farm: 'ulap', name: 'Ulap Ridge Red Bourbon', rar: 'Specialty+', variety: 'Arabica Red Bourbon', process: 'Natural', alt: 1650, roast: 'Light', score: 87.0, ex: true,
    notes: ['strawberry', 'black tea', 'honey'], tip: 5, price: 85 },
  { id: 'baraco', farm: 'baraco', name: 'Baraco Hill Barako', rar: 'Fine', variety: 'Liberica (Barako)', process: 'Natural', alt: 300, roast: 'Medium-dark', score: 81.5,
    notes: ['dark chocolate', 'jackfruit', 'smoke'], tip: 3, price: 45 },
  { id: 'baraco-x', farm: 'baraco', name: 'Old Tree Barako', rar: 'Heritage lot', variety: 'Liberica, 60-year-old trees', process: 'Natural', alt: 320, roast: 'Medium', score: 84.0, ex: true,
    notes: ['tamarind', 'molasses', 'tobacco'], tip: 4, price: 70 }
];
const BEAN = Object.fromEntries(BEANS.map(b => [b.id, b]));
const BAG_G = 500, SAMPLE_G = 250, DOSE_G = 18, EX_WEEK = 2, SHIFT_TRUST_CAP = 10;
const TIERS = ['', 'Bronze', 'Silver', 'Gold', 'Heritage'];
const TIER_COL = [['#a8968a', '#7a685c'], ['#c98a4b', '#8a5a35'], ['#b9c2c8', '#7f8a91'], ['#f2b632', '#b07b14'], ['#2aa392', '#1d7a6d']];
const TIER_PTS = [0, 10, 25, 50, 100];
// Certificates in this update. Calibrated arrives with the calibration game.
const CERTS = [
  { id: 'prep', name: 'Well prepared', d: 'Cups of this bean that score 85% quality or better.', tiers: ['20 cups', '100 cups', '400 cups', '1,500 cups'],
    tier: r => { const n = r.good || 0; return n >= 1500 ? 4 : n >= 400 ? 3 : n >= 100 ? 2 : n >= 20 ? 1 : 0; },
    prog: r => { const n = r.good || 0, nx = [20, 100, 400, 1500].find(x => x > n); return nx ? `${n} / ${nx} cups` : `${n} cups`; } },
  { id: 'love', name: 'Loved by customers', d: 'Average stars for this bean over its last 50 cups.', tiers: ['★4.3 over 10+ cups', '★4.6 over 25+ cups', '★4.8 over 50 cups', '★4.9 over 50 cups, 300+ served'],
    tier: r => { const a = farmAvg(r), n = (r.last || []).length, c = r.cups || 0; return a >= 4.9 && n >= 50 && c >= 300 ? 4 : a >= 4.8 && n >= 50 ? 3 : a >= 4.6 && n >= 25 ? 2 : a >= 4.3 && n >= 10 ? 1 : 0; },
    prog: r => (r.last || []).length ? `★${farmAvg(r).toFixed(2)} over ${(r.last || []).length} cups` : 'No cups yet' },
  { id: 'cal', name: 'Calibrated', d: 'Your best dial-in score on a new bag, in three test shots.', tiers: ['70%', '85%', '95%', '95% on 5 bags'],
    tier: r => { const b = r.calBest || 0; return b >= 95 && (r.cal95 || 0) >= 5 ? 4 : b >= 95 ? 3 : b >= 85 ? 2 : b >= 70 ? 1 : 0; },
    prog: r => r.calBest ? `Best ${r.calBest}%${r.calBest >= 95 ? ` · ${r.cal95 || 0} of 5 bags at 95%` : ''}` : 'Not dialed in yet' }
];
const TRUST_REWARDS = [[1, 'Free 250 g sample and the farm\'s story'], [2, 'A second free sample bag'], [3, 'Regular bags at your Farm stall'],
  [5, '10% off this farm\'s bags'], [8, 'Exclusive lot, 2 bags a week'], [15, 'A blend with your café\'s name (later update)'], [20, 'Farm visit story (later update)']];

// ---------- save state ----------
function farmInit() {
  const f = S.farm && S.farm.v === 1 ? S.farm : { v: 1, letters: {}, partners: {}, bags: [], active: null, rec: {}, certs: {}, gain: {}, exWeek: {}, read: {} };
  for (const k of ['letters', 'partners', 'rec', 'certs', 'gain', 'exWeek', 'read']) f[k] = f[k] || {};
  f.bags = Array.isArray(f.bags) ? f.bags : [];
  S.farm = f;
}
farmInit();
const day = () => S.stats.shifts || 0;
const trustNeed = L => L <= 1 ? 0 : (L - 1) * (L + 4);          // points to reach level L: 6, 14, 24, 36, 50, 66, 84 ...
function trustLvl(pts) { let L = 1; while (trustNeed(L + 1) <= pts) L++; return L; }
function farmTrust(id) { const p = S.farm.partners[id]; return p ? trustLvl(p.pts || 0) : 0; }
function farmAvg(r) { const l = (r && r.last) || []; return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; }
function farmRec(id) { return S.farm.rec[id] || (S.farm.rec[id] = { cups: 0, good: 0, last: [], best: 0 }); }
function farmCertCount(minTier) { let n = 0; for (const b in S.farm.certs) for (const c in S.farm.certs[b]) if (S.farm.certs[b][c] >= minTier) n++; return n; }
function farmMastery() { let p = 0; for (const b in S.farm.certs) for (const c in S.farm.certs[b]) p += TIER_PTS[S.farm.certs[b][c]] || 0; return p; }
function farmPartners() { return FARMS.filter(f => S.farm.partners[f.id]); }
function beansOwned() { return BEANS.filter(b => S.farm.rec[b.id] || S.farm.bags.some(x => x.b === b.id)); }
function gramsOf(id) { return S.farm.bags.filter(x => x.b === id).reduce((a, x) => a + x.g, 0); }
function openBag(id) { return S.farm.bags.find(x => x.b === id && x.g > 0) || null; }
function addBag(id, g) { S.farm.bags.push({ b: id, g, roast: day() - 4, at: day() }); }
// Freshness by days since roast. It changes the origin tip, never the drink.
function freshOf(bag) {
  if (!bag) return { k: 0, t: '', d: 0, pct: 0 };
  const d = day() - bag.roast;
  if (d < 7) return { k: 0.8, t: `Day ${d} · still resting`, d, pct: 50 + d * 6 };
  if (d <= 21) return { k: 1, t: `Day ${d} · at its best`, d, pct: 100 - (d - 7) };
  if (d <= 35) return { k: 0.75, t: `Day ${d} · past its best`, d, pct: 80 - (d - 21) * 2 };
  return { k: 0.5, t: `Day ${d} · stale, tips halved`, d, pct: 30 };
}
const activeBean = () => { const a = S.farm.active; return a && BEAN[a] && gramsOf(a) >= DOSE_G ? BEAN[a] : null; };

// ---------- art ----------
const farmSeal = (t, size = 44) => { const [a, b] = TIER_COL[t]; return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true"><path d="M14 30l-4 16 8-4 6 6 2-16zM34 30l4 16-8-4-6 6-2-16z" fill="${b}"/><circle cx="24" cy="20" r="16" fill="${a}"/><circle cx="24" cy="20" r="11" fill="none" stroke="#fff8" stroke-width="2"/><ellipse cx="24" cy="20" rx="4.5" ry="6.5" fill="#5a3320"/><path d="M24 14c-2 4-2 8 0 12" stroke="#f4ead8" stroke-width="1.4" fill="none"/></svg>`; };
const beanArt = (b, size = 56) => { const f = FARM[b.farm]; return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="${b.ex ? '#f2b632' : '#f0c48a'}"/><path d="M3 40L17 21l8 9 11-16 25 26z" fill="${f.leaf}"/><path d="M36 14l-4 6 3-1 2 3 2-4z" fill="#f4ead8" opacity=".85"/><path d="M19 59c-4-8-3-17 3-24l2-3c5-2 11-2 16 0l2 3c6 7 7 16 3 24z" fill="${f.col}" stroke="#3a2116" stroke-width="1.6"/><path d="M23 31c5 2 13 2 18 0" stroke="#3a2116" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M24 30l-3-4M40 30l3-4" stroke="#3a2116" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="32" cy="46" rx="6" ry="8" fill="#3a2116" transform="rotate(-18 32 46)"/><path d="M33 39c-3 4-3 10-1 14" stroke="${f.col}" stroke-width="1.6" fill="none" transform="rotate(-18 32 46)"/></svg>`; };
const stampArt = `<svg class="fmStamp" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="#c0392b"/><circle cx="30" cy="30" r="21" fill="none" stroke="#f4ead8" stroke-width="2" stroke-dasharray="3 3"/><path d="M18 36c6-14 18-16 24-4-8-2-14 0-24 4z" fill="#f4ead8"/><path d="M30 22v16" stroke="#c0392b" stroke-width="2"/></svg>`;
if (typeof JN_ICON === 'object') JN_ICON.bean = id => beanArt(BEAN[id] || BEANS[0], 40);

// ---------- letters ----------
function farmGateOk(f) { const [a, n] = f.gate.f(); return S.lvl >= f.gate.lv && a >= n; }
function farmNextLetter() { return FARMS.find(f => !S.farm.letters[f.id] && farmGateOk(f)) || FARMS.find(f => S.farm.letters[f.id] === 'later') || null; }
function farmNewLetter() { return FARMS.find(f => !S.farm.letters[f.id] && farmGateOk(f)) || null; }
function farmNextGoal() { return FARMS.find(f => !S.farm.letters[f.id] && !farmGateOk(f)) || null; }
function openLetter(fid, back) {
  const f = FARM[fid]; if (!f || S.farm.partners[fid]) return;
  if (!S.farm.letters[fid]) { S.farm.letters[fid] = 'later'; save(); }
  const b = BEAN[fid]; SFX.play('mission');
  const el = jnFx(`<div class="fmLetter">${stampArt}<span class="k">A FARM NOTICED YOU</span><h2>${f.name}</h2><p class="fmFrom">${f.place} · ${f.type}</p>
    <p class="fmBody">"${f.letter}"</p><p class="fmSig">${f.from}</p>
    <div class="fmGift">${beanArt(b, 48)}<span><b>Free sample · ${SAMPLE_G} g</b><small>${b.name} · ${b.process.toLowerCase()} · ${b.notes.slice(0, 2).join(', ')}</small></span></div>
    <p class="fmSmall">Invented farm, modeled on real ${f.place} coffee.</p>
    <div class="pair"><button class="big ghost" id="fmLater">Later</button><button class="big" id="fmAccept">Accept beans</button></div></div>`);
  el.querySelector('.jnCard').classList.add('fmCard');
  $('fmLater').onclick = () => { SFX.play('pop'); jnFxClose(); if (back) back(); };
  $('fmAccept').onclick = () => farmAccept(fid, back);
}
function farmAccept(fid, back) {
  const f = FARM[fid]; if (S.farm.partners[fid]) return;
  S.farm.letters[fid] = 'yes'; S.farm.partners[fid] = { pts: 0, since: day(), gifts: 1 };
  addBag(fid, SAMPLE_G); farmRec(fid);
  if (!activeBean()) S.farm.active = fid;
  save(); SFX.play('claim');
  const b = BEAN[fid];
  jnFx(`<span class="k">NEW FARM PARTNER</span><span class="jnIc huge">${beanArt(b, 84)}</span><h2>${b.name}</h2><p class="note">${f.name} · trust level 1</p>
    <div class="fmNotes">${b.notes.map(n => `<span>${n}</span>`).join('')}</div>
    <p class="note">${S.farm.active === fid ? 'It\'s in your grinder now. Dial it in first: a good dial raises the origin tip on every 4 or 5 star cup.' : 'Open the bean pantry to put it in your grinder.'}</p>
    <button class="big" id="fmCal">Dial in the beans</button><button class="big ghost" id="fmGo">See the bean card</button>`);
  try { jnCheck(); bcStatsSync(); } catch (e) {}
  $('fmGo').onclick = () => { SFX.play('pop'); jnFxClose(); openBean(fid, back); };
  $('fmCal').onclick = () => { SFX.play('pop'); jnFxClose(); openCalibrate(fid, () => openBean(fid, back)); };
}

// ---------- in play ----------
function farmShiftStart() {
  if (!featOn('farms')) return;                                   // early access: farm partners unlock by email invite
  S.farm.gain = {}; S.farm.shiftLog = { cups: 0, tips: 0, trust: {}, certs: [], beans: {} };
  const b = activeBean();
  if (b) { setTimeout(() => toast(`Grinding ${b.name} today`, 'good'), 900); }
  else if (S.farm.active && BEAN[S.farm.active]) { setTimeout(() => toast(`Out of ${BEAN[S.farm.active].name}. Using the house blend.`, 'warn'), 900); }
}
// Called by serveCup for a paid cup. Returns the origin tip to add.
function farmOnServe(g, ev, mul) {
  if (!featOn('farms')) return 0;
  const b = activeBean(); if (!b) return 0;
  const bag = openBag(b.id); if (!bag) return 0;
  const fr = freshOf(bag);
  bag.g = Math.max(0, bag.g - DOSE_G); S.farm.bags = S.farm.bags.filter(x => x.g >= DOSE_G);
  const r = farmRec(b.id); r.cups++; if (ev.q >= 0.85) r.good++; r.last.push(ev.stars); if (r.last.length > 50) r.last.shift(); r.best = Math.max(r.best || 0, Math.round(ev.q * 100));
  const L = S.farm.shiftLog || (S.farm.shiftLog = { cups: 0, tips: 0, trust: {}, certs: [], beans: {} });
  L.cups++; L.beans[b.id] = (L.beans[b.id] || 0) + 1;
  let tip = 0;
  if (ev.stars >= 4) { tip = Math.max(1, Math.round(b.tip * fr.k * calMul(bag) * mul * (ev.stars === 5 ? 1.25 : 1))); L.tips += tip; addGFloat(g.slot, 104, `+${tip} origin`, '#b9ef9f', 13); }
  const fid = b.farm, p = S.farm.partners[fid], add = ev.stars === 5 ? 2 : ev.stars === 4 ? 1 : 0;
  if (p && add) {
    const got = S.farm.gain[fid] || 0, give = Math.min(add, SHIFT_TRUST_CAP - got);
    if (give > 0) {
      const was = trustLvl(p.pts); p.pts += give; S.farm.gain[fid] = got + give; L.trust[fid] = (L.trust[fid] || 0) + give;
      const now = trustLvl(p.pts); if (now > was) farmTrustUp(fid, now);
    }
  }
  farmCertCheck(b.id);
  if (gramsOf(b.id) < DOSE_G) { const nx = BEANS.find(x => x.id !== b.id && gramsOf(x.id) >= DOSE_G); S.farm.active = nx ? nx.id : b.id; toast(nx ? `Out of ${b.name}. Switched to ${nx.name}.` : `That was the last of ${b.name}. Back to the house blend.`, 'warn'); }
  return tip;
}
function farmTrustUp(fid, L) {
  const f = FARM[fid], rw = TRUST_REWARDS.find(r => r[0] === L);
  if (L === 2) { addBag(fid, SAMPLE_G); S.farm.partners[fid].gifts = 2; }
  try { jnBanner(`${f.name}: trust level ${L}`, rw ? rw[1] : 'They trust you a little more', true); SFX.play('unlock'); } catch (e) {}
}
function farmCertCheck(bid) {
  const r = farmRec(bid), have = S.farm.certs[bid] || (S.farm.certs[bid] = {});
  for (const c of CERTS) {
    if (c.soon) continue;
    const t = c.tier(r);
    if (t > (have[c.id] || 0)) {
      have[c.id] = t; const L = S.farm.shiftLog; if (L) L.certs.push([bid, c.id, t]);
      try { jnBanner(`Certificate: ${c.name} · ${TIERS[t]}`, BEAN[bid].name, true); SFX.play('mission'); } catch (e) {}
    }
  }
}
// After a shift: what the beans did, and a letter if one arrived.
function farmSummary() {
  if (!featOn('farms')) return '';
  const L = S.farm.shiftLog, nl = farmNewLetter();
  let h = '';
  if (L && L.cups) {
    const tr = Object.entries(L.trust).map(([f, n]) => `${FARM[f].name} +${n} trust (level ${farmTrust(f)})`).join(' · ');
    h += `<h3 class="jnSumH">Beans today</h3><div class="fmSum">${Object.entries(L.beans).map(([b, n]) => `<div class="fmSumRow">${beanArt(BEAN[b], 34)}<span><b>${BEAN[b].name}</b><small>${n} cup${n > 1 ? 's' : ''} · ${gramsOf(b)} g left</small></span></div>`).join('')}
      <p class="note">${L.tips} coins in origin tips${tr ? ' · ' + tr : ''}.</p>
      ${L.certs.length ? `<div class="fmCertsWon">${L.certs.map(([b, c, t]) => `<span>${farmSeal(t, 30)}<small><b>${CERTS.find(x => x.id === c).name} · ${TIERS[t]}</b>${BEAN[b].name}</small></span>`).join('')}</div>` : ''}</div>`;
  }
  if (nl) h += `<button class="big warm fmLetterBtn" data-fmletter="${nl.id}">${stampArt}A farm sent you a letter</button>`;
  return h;
}
function farmBindSummary(back) { document.querySelectorAll('[data-fmletter]').forEach(b => b.onclick = () => openLetter(b.dataset.fmletter, back)); }

// ---------- home screen block ----------
function farmHome() {
  if (!S.tutDone || !featOn('farms')) return '';
  const nl = farmNextLetter(), ps = farmPartners(), b = activeBean(), goal = farmNextGoal();
  if (!ps.length && !nl) {
    if (!goal) return '';
    const [a, n] = goal.gate.f(), lvOk = S.lvl >= goal.gate.lv;
    return `<div class="fmHome"><div class="fmHd">${beanArt(BEAN[goal.id], 44)}<span><span class="k">LOCAL FARMS ARE WATCHING</span><b>Win your first farm partner</b><small>${lvOk ? goal.gate.t : `Reach level ${goal.gate.lv}, then: ${goal.gate.t.toLowerCase()}`}</small></span></div>
      <span class="jnBar"><i style="width:${lvOk ? Math.min(100, a / n * 100) : Math.min(100, S.lvl / goal.gate.lv * 100)}%"></i></span></div>`;
  }
  return `<div class="fmHome"><div class="fmHd">${beanArt(b || BEAN[(ps[0] || FARMS[0]).id], 44)}<span><span class="k">FARM PARTNERS · ${ps.length} OF ${FARMS.length}</span><b>${b ? 'Grinding: ' + b.name : 'Grinding the house blend'}</b>
    <small>${b ? `${gramsOf(b.id)} g left · ${freshOf(openBag(b.id)).t}${(openBag(b.id).cal || {}).done ? ` · dialed ${openBag(b.id).cal.best}%` : ''}` : ps.length ? 'Pick a bean in your pantry, or buy a bag at the Farm stall' : 'A farm wants to send you beans'}</small></span></div>
    ${nl ? `<button class="big warm fmLetterBtn" data-fmletter="${nl.id}">${stampArt}${S.farm.letters[nl.id] === 'later' ? 'Read ' + nl.name + '\'s letter' : 'A farm sent you a letter'}</button>` : ''}
    ${b && calNeeded(openBag(b.id)) ? `<button class="big fmCalBtn" data-fmcal="${b.id}">Dial in this bag of ${b.name}</button>` : ''}
    ${ps.length ? '<div class="pair"><button class="big" id="fmPantryB">Bean pantry</button><button class="big warm" id="fmStallB">Farm stall</button></div>' : ''}</div>`;
}
function farmBindHome(back) {
  farmBindSummary(back);
  document.querySelectorAll('[data-fmcal]').forEach(x => x.onclick = () => { SFX.play('pop'); openCalibrate(x.dataset.fmcal, back); });
  if ($('fmPantryB')) $('fmPantryB').onclick = () => { SFX.play('pop'); openPantry(); };
  if ($('fmStallB')) $('fmStallB').onclick = () => { SFX.play('pop'); openStall(); };
}

// ---------- pantry, bean card, certificates ----------
function farmTabs(on) {
  return `<div class="tabs">${[['pantry', 'Bean pantry'], ['farms', 'Farms'], ['certs', 'Certificates'], ['stall', 'Farm stall']].map(([k, t]) => `<button data-fmt="${k}" class="${k === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
}
function farmBindTabs() { document.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => ({ pantry: openPantry, farms: openFarms, certs: openCerts, stall: openStall })[b.dataset.fmt]()); }
function openPantry() {
  if (!featOn('farms')) { openHome(); return; }
  const owned = beansOwned(), a = activeBean();
  const rows = owned.map(b => { const r = S.farm.rec[b.id] || {}, g = gramsOf(b.id), on = a && a.id === b.id, c = S.farm.certs[b.id] || {};
    const best = Math.max(0, ...Object.values(c));
    return `<button class="fmBeanRow${on ? ' on' : ''}${g < DOSE_G ? ' empty' : ''}" data-fmbean="${b.id}">${beanArt(b, 52)}<span><b>${b.name}</b><small>${FARM[b.farm].place} · ${b.notes.slice(0, 2).join(', ')}</small>
      <small>${g >= DOSE_G ? `${g} g · about ${Math.floor(g / DOSE_G)} cups` : 'Out of stock'}${r.cups ? ` · ${r.cups} served · ★${farmAvg(r).toFixed(1)}` : ''}</small></span>${on ? '<span class="pill fmOn">In grinder</span>' : g >= DOSE_G && calNeeded(openBag(b.id)) ? '<span class="pill fmDial">Dial in</span>' : best ? farmSeal(best, 30) : ''}</button>`; }).join('');
  openSheet(`<h2>Farm partners</h2>${farmTabs('pantry')}
    <div class="fmGrinder"><span class="k">IN YOUR GRINDER</span><b>${a ? a.name : 'House blend'}</b><small>${a ? `${freshOf(openBag(a.id)).t} · ${calNeeded(openBag(a.id)) ? 'not dialed in yet' : 'dialed ' + openBag(a.id).cal.best + '%'} · +${a.tip} origin tip on 4 and 5 star cups` : 'No origin tips or farm trust. Pick a partner bean below.'}</small></div>
    ${owned.length ? `<div class="list">${rows}</div>${a ? '<button class="big ghost" id="fmHouse">Use the house blend</button>' : ''}` : `<p class="note">No beans yet. ${farmNextLetter() ? 'A farm sent you a letter.' : 'Keep serving great cups and a farm will reach out.'}</p>`}
    <p class="note fmFine">Farms here are invented, each modeled on a real Philippine coffee region.</p>`, false);
  farmBindTabs();
  document.querySelectorAll('[data-fmbean]').forEach(b => b.onclick = () => { SFX.play('pop'); openBean(b.dataset.fmbean, openPantry); });
  if ($('fmHouse')) $('fmHouse').onclick = () => { S.farm.active = null; save(); SFX.play('pop'); openPantry(); };
}
let beanFace = 'front';
function openBean(id, back) {
  const b = BEAN[id], f = FARM[b.farm], r = S.farm.rec[id] || { cups: 0, good: 0, last: [] }, g = gramsOf(id), bag = openBag(id), fr = freshOf(bag), on = activeBean() && activeBean().id === id;
  const c = S.farm.certs[id] || {};
  const body = beanFace === 'front' ? `<div class="fmNotes dark">${b.notes.map(n => `<span>${n}</span>`).join('')}</div>
      <div class="fmSpecs"><div>Roast<b>${b.roast}</b></div><div>Best window<b>Day 7 to 21</b></div><div>Process<b>${b.process}</b></div><div>Cup score<b>${b.score.toFixed(1)}</b></div></div>
      <div class="fmFresh"><span class="k">${bag ? 'Freshness · ' + fr.t : 'Out of stock'}</span><span class="jnBar fmLeaf"><i style="width:${bag ? Math.max(5, Math.min(100, fr.pct)) : 0}%"></i></span></div>`
    : beanFace === 'specs' ? `<div class="fmSpecs"><div>Variety<b>${b.variety}</b></div><div>Altitude<b>${b.alt.toLocaleString()} m</b></div><div>Region<b>${f.place}</b></div><div>Rarity<b>${b.rar}</b></div>
      <div>Dose<b>${DOSE_G} g per cup</b></div><div>Origin tip<b>+${b.tip} coins</b></div><div>Your best cup<b>${r.best ? r.best + '%' : '–'}</b></div><div>Roasted<b>${bag ? `${fr.d} day${fr.d === 1 ? '' : 's'} ago` : '–'}</b></div></div>
      <p class="fmSmall">Day counts are shifts. Taste notes and scores are game values inspired by published lots.</p>`
    : `<p class="fmStory">${f.story}</p><p class="fmStory"><i>${f.real.t}</i><br><a href="${f.real.url}" target="_blank" rel="noopener">Source: ${f.real.src}</a></p><p class="fmSmall">${f.name} is an invented farm.</p>`;
  if (beanFace === 'story' && !S.farm.read[b.farm] && S.farm.partners[b.farm]) { S.farm.read[b.farm] = 1; S.farm.partners[b.farm].pts += 1; save(); toast(`${f.name} +1 trust for reading their story`, 'good'); }
  openSheet(`<div class="tabs">${['front', 'specs', 'story'].map(k => `<button data-bf="${k}" class="${beanFace === k ? 'on' : ''}">${{ front: 'Front', specs: 'Specs', story: 'Story' }[k]}</button>`).join('')}</div>
    <div class="fmCardBig"><div class="fmTop">${beanArt(b, 64)}<div><span class="fmRare">${b.rar}</span><h3>${b.name}</h3><small>${f.name} · ${f.place} · ${b.alt.toLocaleString()} m</small></div></div><div class="fmIn">${body}</div></div>
    <div class="fmRec"><span class="k">YOUR RECORD WITH THIS BEAN</span><b>${r.cups} cups · ${r.last.length ? '★' + farmAvg(r).toFixed(1) : 'no ratings yet'} · ${g} g in stock</b>
      <div class="fmSeals">${CERTS.map(x => { const t = c[x.id] || 0; return `<span class="${t ? '' : 'lock'}">${farmSeal(t || 0, 30)}<small>${x.name}${t ? ' · ' + TIERS[t] : x.soon ? ' · soon' : ''}</small></span>`; }).join('')}</div></div>
    ${g >= DOSE_G && calNeeded(bag) ? '<button class="big" id="fmCalB" style="margin-bottom:8px">Dial in this bag · 3 test shots</button>' : bag && bag.cal && bag.cal.done ? `<p class="note" style="text-align:center">This bag is dialed in at ${bag.cal.best}%.</p>` : ''}
    ${g >= DOSE_G ? (on ? '<p class="note" style="text-align:center">This bean is in your grinder.</p>' : '<button class="big warm" id="fmUse">Put it in the grinder</button>') : `<button class="big" id="fmBuy">Find it at the Farm stall</button>`}
    <button class="big ghost" id="fmBack" style="margin-top:8px">Back</button>`, false);
  document.querySelectorAll('[data-bf]').forEach(x => x.onclick = () => { beanFace = x.dataset.bf; openBean(id, back); });
  if ($('fmUse')) $('fmUse').onclick = () => { S.farm.active = id; save(); SFX.play('claim'); toast(`${b.name} is in the grinder`, 'good'); openBean(id, back); };
  if ($('fmBuy')) $('fmBuy').onclick = () => openStall();
  if ($('fmCalB')) $('fmCalB').onclick = () => { SFX.play('pop'); openCalibrate(id, () => openBean(id, back)); };
  $('fmBack').onclick = () => { beanFace = 'front'; (back || openPantry)(); };
}
function openFarms() {
  if (!featOn('farms')) { openHome(); return; }
  const rows = FARMS.map(f => {
    const p = S.farm.partners[f.id], L = farmTrust(f.id), lt = S.farm.letters[f.id];
    if (p) { const pts = p.pts || 0, lo = trustNeed(L), hi = trustNeed(L + 1), nx = TRUST_REWARDS.find(r => r[0] > L);
      return `<div class="fmFarm">${beanArt(BEAN[f.id], 46)}<span><b>${f.name}</b><small>${f.place} · ${f.type} · partner since day ${p.since}</small>
        <span class="fmTrust"><span class="pill xpP">Trust ${L}</span><span class="jnBar"><i style="width:${Math.min(100, (pts - lo) / (hi - lo) * 100)}%"></i></span></span>
        <small>${nx ? `Trust ${nx[0]}: ${nx[1]}` : 'Every trust level: a little more love from the farm'} · up to +${SHIFT_TRUST_CAP} a shift</small></span></div>`; }
    if (lt || farmGateOk(f)) return `<div class="fmFarm">${beanArt(BEAN[f.id], 46)}<span><b>${f.name}</b><small>${f.place} · sent you a letter</small><button class="chip" data-fmletter="${f.id}">Read the letter</button></span></div>`;
    const [a, n] = f.gate.f(), lvOk = S.lvl >= f.gate.lv;
    return `<div class="fmFarm locked">${jnSvg('<circle cx="20" cy="20" r="18" fill="#4a2f21"/><rect x="13" y="19" width="14" height="11" rx="2" fill="#a88b72"/><path d="M16 19v-3a4 4 0 018 0v3" fill="none" stroke="#a88b72" stroke-width="2.4"/>')}<span><b>${f.name}</b><small>${f.place} · ${f.type}</small>
      <small>${lvOk ? f.gate.t : `Level ${f.gate.lv}, then: ${f.gate.t.toLowerCase()}`}</small>${n > 1 && lvOk ? `<span class="jnBar"><i style="width:${Math.min(100, a / n * 100)}%"></i></span>` : ''}</span></div>`;
  }).join('');
  openSheet(`<h2>Farm partners</h2>${farmTabs('farms')}<p class="note">Serve their beans well. A 5 star cup adds 2 trust and a 4 star cup adds 1, up to ${SHIFT_TRUST_CAP} per farm each shift.</p>
    <div class="list">${rows}</div>
    <h3>Trust rewards</h3><div class="fmLadder">${TRUST_REWARDS.map(([l, t]) => `<div><b>Trust ${l}</b><small>${t}</small></div>`).join('')}</div>
    <p class="note fmFine">More farms from the Visayas and Mindanao are coming. These farms are invented, modeled on real regions.</p>`, false);
  farmBindTabs(); farmBindSummary(openFarms);
}
function openCerts() {
  const owned = beansOwned(), m = farmMastery();
  openSheet(`<h2>Farm partners</h2>${farmTabs('certs')}
    <div class="res"><div><b>${m}</b><span>mastery</span></div><div><b>${farmCertCount(1)}</b><span>certificates</span></div><div><b>${farmCertCount(3)}</b><span>Gold or better</span></div></div>
    <p class="note">Each bean has its own certificates, each with Bronze, Silver, Gold and Heritage tiers (10, 25, 50 and 100 mastery). Mastery never caps.</p>
    ${owned.length ? owned.map(b => { const r = S.farm.rec[b.id] || { last: [] }, c = S.farm.certs[b.id] || {};
      return `<div class="fmCertBean"><div class="fmCbHd">${beanArt(b, 36)}<b>${b.name}</b></div><div class="fmCertGrid">${CERTS.map(x => { const t = c[x.id] || 0;
        return `<div class="fmCert${t ? '' : ' lock'}">${farmSeal(t, 40)}<b>${x.name}</b><small>${x.soon ? 'Comes with the calibration game' : t ? TIERS[t] + (t < 4 ? ' · next: ' + x.tiers[t] : ' · top tier') : 'Bronze: ' + x.tiers[0]}</small>${x.soon ? '' : `<small class="fmProg">${x.prog(r)}</small>`}</div>`; }).join('')}</div></div>`; }).join('')
      : '<p class="note">Win a farm partner to start earning certificates.</p>'}`, false);
  farmBindTabs();
}

// ---------- the Farm stall ----------
function beanPrice(b) { return Math.round(b.price * (farmTrust(b.farm) >= 5 ? 0.9 : 1)); }
function exLeft(b) { const w = S.farm.exWeek[b.id]; if (!w || day() - w.from >= 7) return EX_WEEK; return Math.max(0, EX_WEEK - w.n); }
function openStall() {
  const ps = farmPartners();
  const items = ps.length ? ps.map(f => {
    const L = farmTrust(f.id), reg = BEAN[f.id], ex = BEANS.find(b => b.farm === f.id && b.ex);
    const row = (b, need, extra) => { const ok = L >= need, pr = beanPrice(b), left = b.ex ? exLeft(b) : 9;
      return `<div class="fmStallRow${ok ? '' : ' locked'}">${beanArt(b, 40)}<span><b>${b.name}</b><small>${BAG_G} g · about ${Math.floor(BAG_G / DOSE_G)} cups · +${b.tip} origin tip${extra || ''}</small></span>
        ${ok ? (left > 0 ? `<button class="buy" data-fmbuy="${b.id}" ${S.coins < pr ? 'disabled' : ''}>${pr} coins</button>` : '<span class="pill">Sold out this week</span>') : `<span class="pill">Trust ${need}</span>`}</div>`; };
    return `<div class="fmStallFarm"><div class="fmCbHd"><b>${f.name}</b><span class="pill xpP">Trust ${L}</span></div>${row(reg, 3, L >= 5 ? ' · 10% off' : '')}${row(ex, 8, L >= 8 ? ` · ${exLeft(ex)} of ${EX_WEEK} left this week` : '')}</div>`;
  }).join('') : '<p class="note">The stall opens when your first farm partner says yes.</p>';
  openSheet(`<h2>Upgrades</h2><p class="note">You have <b style="color:var(--gold)">${S.coins}</b> coins.</p>
    <div class="tabs">${['Espresso', 'Prep', 'Milk', 'Café', 'Farm stall'].map(g => `<button data-stg="${g}" class="${g === 'Farm stall' ? 'on' : ''}">${g}</button>`).join('')}</div>
    <p class="note">Bags arrive freshly roasted and taste best from day 7 to 21. Each shift is one day.</p><div class="list">${items}</div>
    <button class="big warm" id="fmToPantry" style="margin-top:10px">Bean pantry</button>`, false);
  document.querySelectorAll('[data-stg]').forEach(b => b.onclick = () => { if (b.dataset.stg === 'Farm stall') return; shopTab = b.dataset.stg; openShop(); });
  $('fmToPantry').onclick = () => openPantry();
  document.querySelectorAll('[data-fmbuy]').forEach(x => x.onclick = () => {
    const b = BEAN[x.dataset.fmbuy], pr = beanPrice(b), need = b.ex ? 8 : 3;
    if (S.coins < pr || farmTrust(b.farm) < need || (b.ex && exLeft(b) < 1)) return;
    S.coins -= pr; addBag(b.id, BAG_G); farmRec(b.id);
    if (b.ex) { const w = S.farm.exWeek[b.id]; S.farm.exWeek[b.id] = !w || day() - w.from >= 7 ? { from: day(), n: 1 } : { from: w.from, n: w.n + 1 }; }
    if (!activeBean()) S.farm.active = b.id;
    save(); SFX.play('coin'); toast(`Bought ${BAG_G} g of ${b.name}`, 'good'); updateTop(); openStall();
  });
}

// ---------- Origins chapter of the Barista Journey (stages 14 and 15) ----------
Object.assign(JM, {
  farmAcc: n => [farmPartners().length, n],
  beanCups: n => [Object.values(S.farm.rec).reduce((a, r) => a + (r.cups || 0), 0), n],
  trust: n => [Math.max(0, ...FARMS.map(f => farmTrust(f.id))), n],
  certs: (t, n) => [farmCertCount(t), n],
  calib: p => [Math.max(0, ...Object.values(S.farm.rec).map(r => r.calBest || 0)), p]
});
if (featOn('farms')) {                                            // early access: the Origins stages only exist once farms are unlocked
JN.push(
  { n: 14, name: 'First beans', lv: 22, chest: 350, m: [['s14a', 'Accept a farm\'s sample beans', 60, 40, 'farms', 'farmAcc', 1], ['s14b', 'Serve 20 cups of partner beans', 80, 45, 'play', 'beanCups', 20], ['s14c', 'Reach trust 3 with a farm', 90, 50, 'farms', 'trust', 3], ['s14d', 'Dial in a bag scoring 70%+', 70, 40, 'farms', 'calib', 70]],
    u: [{ k: 'bean', a: 'passroad-x', t: 'Exclusive lots' }, { k: 'rank', t: 'Origin barista' }] },
  { n: 15, name: 'Regulars notice', lv: 23, chest: 400, m: [['s15a', 'Earn 3 Bronze bean certificates', 90, 50, 'farms', 'certs', 1, 3], ['s15b', 'Win 3 farm partners', 100, 55, 'farms', 'farmAcc', 3], ['s15c', 'Earn a Silver bean certificate', 110, 60, 'farms', 'certs', 2, 1]],
    u: [{ k: 'bean', a: 'baraco-x', t: 'More farms next update' }] }
);
// Saves that finished stage 13 before the Origins chapter existed move on to stage 14.
if (S.jn && S.jn.stage === 13 && S.jn.cleared.includes(13)) { S.jn.stage = 14; JN[13].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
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
// ---------------- Barista camps (early access 'camps'): enroll, learn 16 new latte arts, graduate ----------------
// Each camp has a coach (an invented rival barista), 2 to 4 arts, a certificate (Bronze 70 / Silver 85 / Gold 95),
// a portrait only that camp gives, and a latte cup. Graduated arts join guest orders with bigger art tips.
// The new arts are poured on their own screen (campPour*) inside the latte art box: a base, then the art's moves
// (hold, dots, wiggle, trace, taps, drags, spoon), then a pull-through. Moves are set in the art's upright frame;
// while pouring the cup is turned right 90° (top of the art to the right), and it turns upright when served.
var CAMP_READY = false;                                          // set at the end of this file; guards calls made while the game is still loading
const CAMP_IMG = 'img/people/';
const CAMP_TIERS = ['', 'Bronze', 'Silver', 'Gold'];
const campTierOf = p => p >= 95 ? 3 : p >= 85 ? 2 : p >= 70 ? 1 : 0;
const CAMPS = [
  { id: 'heart', n: 'Heart House', col: '#e0607a', coach: 'Nena Basa', face: 'nena', city: 'Baguio', pic: 'camp-heart', lv: 6, fee: 250, arts: ['heartin', 'layheart'],
    hi: 'A good heart is quiet. Pour slower, anak.' },
  { id: 'petal', n: 'Petal School', col: '#d9822b', coach: 'Mika Lualhati', face: 'mika', city: 'Lipa, Batangas', pic: 'camp-petal', lv: 9, fee: 450, arts: ['tulip8', 'winged'],
    hi: 'Seven layers or it didn\'t happen. Today we do eight.' },
  { id: 'fern', n: 'Fern Camp', col: '#3f8f4e', coach: 'Jun Salcedo', face: 'jun', city: 'Davao', pic: 'camp-fern', lv: 12, fee: 700, arts: ['leaf', 'feather', 'rose', 'tree'],
    hi: 'Speed is part of the art. The guest is waiting.' },
  { id: 'wing', n: 'Wing Camp', col: '#2f6fb5', coach: 'Paolo Dagohoy', face: 'paolo', city: 'Cebu', pic: 'camp-wing', lv: 15, fee: 1000, arts: ['swan', 'crown'],
    hi: 'Let the wing breathe before the neck.' },
  { id: 'etch', n: 'Etch Studio', col: '#7a5ab8', coach: 'Karla Mendiola', face: 'karla', city: 'Quezon City', pic: 'camp-etch', lv: 17, fee: 1400, arts: ['ripple', 'bear', 'elephant'],
    hi: 'Milk is the canvas. The pick is the brush.' },
  { id: 'champ', n: 'Champions\' Camp', col: '#b8860b', coach: 'Teo Banaag', face: 'teo', city: 'Iloilo', pic: 'camp-champ', lv: 20, fee: 2000, arts: ['unicorn', 'seahorse', 'foam3d'], needCup: 'city',
    hi: 'Every champion was once a nervous beginner.' }
];
const CAMP = Object.fromEntries(CAMPS.map(c => [c.id, c]));

// ---------- the arts: drawn as SVG in an 84 box (cup centre 42,42, drink surface radius 33) ----------
const CW = '#fdf8ee', CC = '#94603a';
const cu = (x, y) => [(x - 42) / 33, (y - 42) / 33];                 // svg point -> upright cup units
const CH = 'M42 64 C18 48 18 28 31 26 C37 25 41 29 42 33 C43 29 47 25 53 26 C66 28 66 48 42 64z';
const chs = (s, f, dy) => `<path d="${CH}" fill="${f}" transform="translate(${(42 - 42 * s).toFixed(2)} ${(44 - 44 * s + (dy || 0)).toFixed(2)}) scale(${s.toFixed(3)})"/>`;
const cLayers = (n, top, bot, w0) => { let o = ''; w0 = w0 || 17; for (let i = 0; i < n; i++) { const y = bot - i * (bot - top) / Math.max(1, n), w = w0 - i * (9 / Math.max(1, n)); o += `<path d="M${(42 - w).toFixed(1)} ${(y - 6).toFixed(1)} q${w.toFixed(1)} 17 ${(2 * w).toFixed(1)} 0 q-${w.toFixed(1)} 3 -${(2 * w).toFixed(1)} 0z"/>`; } return o; };
const cFern = (n, y0, y1, w0, w1, cx, stem) => { cx = cx || 42; let o = stem === false ? '' : `<path d="M${cx} ${y0 + 4} L${cx} ${y1}" stroke="${CW}" stroke-width="1.6"/>`;
  for (let i = 0; i < n; i++) { const y = y0 - i * (y0 - y1) / n, w = w0 - (w0 - w1) * i / n; o += `<path d="M${(cx - w).toFixed(1)} ${(y - 3).toFixed(1)} q${w.toFixed(1)} 9 ${(2 * w).toFixed(1)} 0 q-${w.toFixed(1)} 2 -${(2 * w).toFixed(1)} 0z"/>`; } return o; };
const cPoly = (pts, w, col) => `<path d="M${pts.map(p => p.join(' ')).join(' L')}" stroke="${col || CW}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const r0 = m => m || { c: 0, s: 0 };
// each painter gets the move results (m[i].c = count / seconds, m[i].s = 0..1) and draws only what was poured
const CART = {
  heartin: { n: 'Heart in heart', camp: 'heart', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle until the ring turns green: the first heart.', 'Lift, then hold again in the middle: the second heart pushes the first into a ring.', 'Drag from right to left to pull it through.'],
    moves: [{ k: 'hold', at: [0, 0], win: [1, 2.6], miss: 'The first heart was too small: hold until the ring turns green.' },
      { k: 'hold', at: [0, 0.05], win: [0.6, 1.8], miss: 'No second heart: lift, then hold in the middle again.' }, { k: 'pull' }],
    paint: m => { const a = r0(m[0]), b = r0(m[1]); if (!a.c) return ''; const s = clamp(0.55 + Math.min(a.c, 2.6) * 0.2, 0.6, 1.08);
      return chs(s, CW, -1) + (b.c ? chs(s * clamp(0.4 + b.c * 0.18, 0.45, 0.68), CC, 1) + chs(s * clamp(0.28 + b.c * 0.14, 0.3, 0.5), CW, 2) : ''); } },
  layheart: { n: 'Layered heart', camp: 'heart', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle and rock gently up and down: each rock adds a ring.', 'Drag from right to left to pull it through.'],
    moves: [{ k: 'wiggle', n: 5, a: [0, 0.15], b: [0, -0.05], amp: 0.05, T: 4.5, miss: 'Few rings: rock in small, steady moves while you hold.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(6, r0(m[0]).c); if (!n) return ''; let o = ''; for (let i = 0; i < n; i++) o += chs(1.08 - i * (0.72 / 6), i % 2 ? CC : CW, i * 1.2); return o; } },
  tulip8: { n: '8-layer tulip', camp: 'petal', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Press each glowing dot as it lights up: 8 short pushes.', 'Drag from right to left through the stack.'],
    moves: [{ k: 'dots', pts: [0.7, 0.52, 0.34, 0.16, -0.02, -0.2, -0.38, -0.56].map(v => [0, v]), beat: 0.8, miss: 'Layers missing: press every dot as it glows.' }, { k: 'pull' }],
    paint: m => { const n = r0(m[0]).c; return n ? cLayers(Math.min(8, n), 30, 66) + (n >= 8 ? '<circle cx="42" cy="23" r="4.5"/>' : '') : ''; } },
  winged: { n: 'Wing tulip', camp: 'petal', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe wide side to side at the back: the wings.', 'Press the three glowing dots: the tulip inside the wings.', 'Drag from right to left to finish.'],
    moves: [{ k: 'wiggle', n: 4, a: [0, 0.55], b: [0, 0.3], amp: 0.25, T: 3.5, horiz: true, miss: 'Thin wings: swipe wide, the same distance both ways.' },
      { k: 'dots', pts: [[0, 0.2], [0, -0.05], [0, -0.3]], beat: 1.1, miss: 'The tulip inside was short: press all three dots.' }, { k: 'pull' }],
    paint: m => { const w = Math.min(3, Math.round(r0(m[0]).c * 0.75)), d = r0(m[1]).c;
      return [['M12 46 q30 20 60 0 q-30 9 -60 0z'], ['M16 53 q26 16 52 0 q-26 7 -52 0z'], ['M20 59 q22 12 44 0 q-22 5 -44 0z']].slice(0, w).map(p => `<path d="${p[0]}"/>`).join('') + (d ? cLayers(Math.min(3, d), 30, 48) + (d >= 3 ? '<circle cx="42" cy="24" r="5"/>' : '') : ''); } },
  leaf: { n: 'Leaf', camp: 'fern', diff: 'Easy',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down in one flowing move while the guide moves.', 'Drag from right to left to pull the leaf through.'],
    moves: [{ k: 'wiggle', n: 8, a: [0, 0.6], b: [0, -0.4], amp: 0.08, T: 4, miss: 'Gaps in the leaf: keep swiping without stopping.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(9, r0(m[0]).c); return n ? cFern(n, 66, 24, 17, 6) + (n >= 7 ? '<path d="M38 22 q4 -6 8 0 q-4 4 -8 0z"/>' : '') : ''; } },
  feather: { n: 'Feather', camp: 'fern', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe fast and small, up and down: fine lines close together.', 'Drag from right to left on the same curve.'],
    moves: [{ k: 'wiggle', n: 12, a: [-0.1, 0.65], b: [0.15, -0.6], amp: 0.045, T: 4, miss: 'Thick lines: smaller, faster swipes.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(14, r0(m[0]).c); return n ? `<g transform="rotate(-24 42 44)">${cFern(n, 70, 18, 10, 3)}</g>` : ''; } },
  rose: { n: 'Rose', camp: 'fern', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down for a short rosetta at the back.', 'Press the two glowing dots: tulip layers above it.', 'Drag from right to left through everything.'],
    moves: [{ k: 'wiggle', n: 6, a: [0, 0.65], b: [0, 0.15], amp: 0.07, T: 3.2, miss: 'Short rosetta: more swipes before the tulip.' },
      { k: 'dots', pts: [[0, 0.05], [0, -0.25]], beat: 1.1, miss: 'No tulip on top: press both dots.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(6, r0(m[0]).c), d = r0(m[1]).c; return (n ? cFern(n, 68, 44, 15, 9) : '') + (d ? cLayers(Math.min(2, d), 30, 44) + (d >= 2 ? '<circle cx="42" cy="24" r="5"/>' : '') : ''); } },
  tree: { n: 'Tree', camp: 'fern', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down from the top down: the leaves widen at the bottom.', 'Trace the trunk from the bottom up.', 'Tap the star at the top with the pick.'],
    moves: [{ k: 'wiggle', n: 7, a: [0, -0.45], b: [0, 0.6], amp: 0.08, T: 3.8, miss: 'Thin branches: keep swiping as the guide moves down.' },
      { k: 'trace', path: [[0, 0.7], [0, -0.55]], tol: 0.14, miss: 'No trunk: trace the line from the bottom up.' },
      { k: 'taps', pts: [[0, -0.85]], tool: 'pick', miss: 'No star: tap the top with the pick.' }],
    paint: m => { const n = Math.min(7, r0(m[0]).c); return (n ? cFern(n, 26, 62, 5, 17, 42, false).replace(/q([\d.]+) 9 /g, 'q$1 -9 ') : '') + (r0(m[1]).s >= 0.5 ? '<path d="M42 66 L42 20" stroke="' + CW + '" stroke-width="1.8"/><rect x="40" y="62" width="4" height="7" rx="1"/>' : '') + (r0(m[2]).s >= 0.5 ? '<path d="M42 12 l2.5 5 5.5 .8 -4 3.8 1 5.4 -5 -2.6 -5 2.6 1 -5.4 -4 -3.8 5.5 -.8z"/>' : ''); } },
  swan: { n: 'Swan', camp: 'wing', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down along the curve for the wing.', 'Trace the neck: a thin line curling up.', 'Tap the top of the neck for the head.'],
    moves: [{ k: 'wiggle', n: 4, a: [-0.45, 0.4], b: [-0.2, -0.2], amp: 0.1, T: 3.5, miss: 'A small wing: more swipes along the curve.' },
      { k: 'trace', path: [[56, 54], [66, 48], [68, 36], [66, 28], [60, 26]].map(p => cu(...p)), tol: 0.14, miss: 'No neck: trace the curl up from the wing.' },
      { k: 'taps', pts: [cu(58, 24)], miss: 'No head: tap the top of the neck.' }],
    paint: m => { const n = Math.min(4, r0(m[0]).c); return ['M22 56 q16 -8 34 -2 q-18 -2 -30 6z', 'M20 50 q18 -12 38 -4 q-20 -4 -34 8z', 'M22 44 q16 -12 34 -6 q-18 -2 -30 8z', 'M26 38 q14 -10 28 -6 q-14 0 -24 8z'].slice(0, n).map(d => `<path d="${d}"/>`).join('')
      + (r0(m[1]).s >= 0.5 ? `<path d="M56 54 q14 -4 12 -22 q-2 -8 -8 -6" stroke="${CW}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` : '') + (r0(m[2]).s >= 0.5 ? '<ellipse cx="58" cy="24" rx="5" ry="4"/>' : ''); } },
  crown: { n: 'Crown', camp: 'wing', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe wide side to side at the base: two arcs.', 'Swipe up and down up the middle: a slim rosetta.', 'Drag from right to left to finish.'],
    moves: [{ k: 'wiggle', n: 3, a: [0, 0.6], b: [0, 0.45], amp: 0.25, T: 2.8, horiz: true, miss: 'No arcs at the base: swipe wide side to side.' },
      { k: 'wiggle', n: 6, a: [0, 0.3], b: [0, -0.5], amp: 0.06, T: 3.2, miss: 'Short rosetta: keep swiping up the middle.' }, { k: 'pull' }],
    paint: m => { const a = Math.min(2, Math.round(r0(m[0]).c * 0.7)), n = Math.min(6, r0(m[1]).c);
      return ['M14 58 q28 16 56 0 q-28 7 -56 0z', 'M17 50 q25 14 50 0 q-25 6 -50 0z'].slice(0, a).map(d => `<path d="${d}"/>`).join('') + (n ? cFern(n, 48, 22, 10, 4) + (n >= 5 ? '<circle cx="42" cy="19" r="4"/>' : '') : ''); } },
  ripple: { n: 'Ripple', camp: 'etch', diff: 'Hard', full: true,
    how: ['Pour to the rim with a flat white top: let go late, in the green zone.', 'Trace the three chocolate rings with the sauce bottle.', 'Drag from the middle out, eight times, like a web.'],
    moves: [{ k: 'trace', path: campCircle(25 / 33), tol: 0.12, tool: 'sauce', miss: 'The outer ring broke: trace all the way round.' },
      { k: 'trace', path: campCircle(17 / 33), tol: 0.11, tool: 'sauce', miss: 'The middle ring broke: trace all the way round.' },
      { k: 'trace', path: campCircle(9 / 33), tol: 0.1, tool: 'sauce', miss: 'The inner ring broke: trace all the way round.' },
      { k: 'drags', n: 8, tool: 'pick', miss: 'Few web lines: drag from the middle out in eight directions.' }],
    paint: m => { let o = '<circle cx="42" cy="42" r="31"/>'; [25, 17, 9].forEach((r, i) => { const s = r0(m[i]).s; if (s > 0.1) o += `<circle cx="42" cy="42" r="${r}" fill="none" stroke="#5a3218" stroke-width="2.6" stroke-dasharray="${(2 * Math.PI * r * s).toFixed(1)} 999"/>`; });
      const d = r0(m[3]).c; for (let i = 0; i < Math.min(8, d); i++) { const a = i * Math.PI / 4; o += `<path d="M42 42 L${(42 + 31 * Math.cos(a)).toFixed(1)} ${(42 + 31 * Math.sin(a)).toFixed(1)}" stroke="#d8b48e" stroke-width="2"/>`; } return o; } },
  bear: { n: 'Bear', camp: 'etch', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle for a big round head. No cut.', 'Press the two glowing dots on top: the ears.', 'Tap the eyes and nose with the pick.'],
    moves: [{ k: 'hold', at: cu(42, 46), win: [1.2, 2.8], miss: 'A small head: hold until the ring turns green.' },
      { k: 'dots', pts: [cu(26, 28), cu(58, 28)], beat: 1.1, miss: 'An ear is missing: press both dots.' },
      { k: 'taps', pts: [cu(35, 42), cu(49, 42), cu(42, 51)], tool: 'pick', miss: 'Face missing: tap both eyes and the nose.' }],
    paint: m => { const h = r0(m[0]).c; if (!h) return ''; const r = clamp(10 + h * 4, 12, 20); let o = `<circle cx="42" cy="46" r="${r.toFixed(1)}"/>`; const e = r0(m[1]).c;
      if (e >= 1) o += '<circle cx="26" cy="28" r="7"/>'; if (e >= 2) o += '<circle cx="58" cy="28" r="7"/>'; const t = r0(m[2]).hit || [];
      if (e) o += `<g fill="${CC}">${e >= 1 ? '<circle cx="26" cy="28" r="3"/>' : ''}${e >= 2 ? '<circle cx="58" cy="28" r="3"/>' : ''}</g>`;
      o += `<g fill="${CC}">${t[0] ? '<circle cx="35" cy="42" r="2.5"/>' : ''}${t[1] ? '<circle cx="49" cy="42" r="2.5"/>' : ''}${t[2] ? '<ellipse cx="42" cy="51" rx="4" ry="3"/><path d="M38 56 q4 3 8 0" stroke="' + CC + '" stroke-width="1.8" fill="none"/>' : ''}</g>`; return o; } },
  elephant: { n: 'Elephant', camp: 'etch', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Press the two dots at the sides: big ears.', 'Hold between them for the head.', 'Trace the trunk down and curl it.', 'Tap the eyes with the pick.'],
    moves: [{ k: 'dots', pts: [cu(20, 40), cu(64, 40)], beat: 1.1, miss: 'An ear is missing: press both dots.' },
      { k: 'hold', at: cu(42, 38), win: [0.8, 2.2], miss: 'The ears swallowed the head: hold a little longer in the middle.' },
      { k: 'trace', path: [[42, 46], [41, 54], [43, 62], [46, 66], [51, 65]].map(p => cu(...p)), tol: 0.13, miss: 'No trunk: trace down from the head and curl it.' },
      { k: 'taps', pts: [cu(36, 36), cu(48, 36)], tool: 'pick', miss: 'No eyes: tap both with the pick.' }],
    paint: m => { const e = r0(m[0]).c, h = r0(m[1]).c, t = r0(m[3]).hit || []; let o = '';
      if (e >= 1) o += '<ellipse cx="20" cy="40" rx="11" ry="15"/>'; if (e >= 2) o += '<ellipse cx="64" cy="40" rx="11" ry="15"/>';
      if (h) o += `<circle cx="42" cy="38" r="${clamp(9 + h * 4, 10, 15).toFixed(1)}"/>`;
      if (r0(m[2]).s >= 0.5) o += `<path d="M42 46 q-2 14 4 20 q4 3 6 -1" stroke="${CW}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      o += `<g fill="${CC}">${t[0] ? '<circle cx="36" cy="36" r="2.2"/>' : ''}${t[1] ? '<circle cx="48" cy="36" r="2.2"/>' : ''}</g>`; return o; } },
  unicorn: { n: 'Unicorn', camp: 'champ', diff: 'Master',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold low in the cup for the body.', 'Swipe up and down above it: a small rosetta wing.', 'Trace the neck and head with the pick.', 'Trace the horn.'],
    moves: [{ k: 'hold', at: cu(38, 52), win: [0.9, 2.2], miss: 'The body blob ran small: hold until the ring turns green.' },
      { k: 'wiggle', n: 4, a: cu(36, 46), b: cu(24, 26), amp: 0.08, T: 3, miss: 'No wing: swipe up and down above the body.' },
      { k: 'trace', path: [[48, 50], [52, 40], [52, 28], [60, 28], [62, 34]].map(p => cu(...p)), tol: 0.13, tool: 'pick', miss: 'No neck or head: trace them with the pick.' },
      { k: 'trace', path: [cu(58, 24), cu(64, 14)], tol: 0.12, tool: 'pick', miss: 'No horn: trace the short line up.' }],
    paint: m => { const h = r0(m[0]).c; let o = h ? `<ellipse cx="38" cy="52" rx="${clamp(9 + h * 4, 10, 15).toFixed(1)}" ry="8"/><path d="M26 56 l-3 10 M32 58 l-1 10 M44 58 l1 10 M50 55 l3 9" stroke="${CW}" stroke-width="2.6" stroke-linecap="round"/><path d="M24 52 q-8 0 -10 6" stroke="${CW}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : '';
      const w = Math.min(4, r0(m[1]).c); if (w) o += cFern(w + 1, 44, 24, 9, 4, 30, false);
      if (r0(m[2]).s >= 0.5) o += '<path d="M48 48 q6 -10 4 -22 q8 2 10 8 l-6 2 q-1 8 -4 14z"/>';
      if (r0(m[3]).s >= 0.5) o += `<path d="M58 24 l6 -10" stroke="${CW}" stroke-width="2" stroke-linecap="round"/>`; return o; } },
  seahorse: { n: 'Sea horse', camp: 'champ', diff: 'Master',
    how: ['Hold to pour the base. Let go in the green zone.', 'Trace a thin S for the body and curl the tail.', 'Hold at the top for the head.', 'Drag the snout out with the pick.', 'Tap three bubbles beside it.'],
    moves: [{ k: 'trace', path: [[46, 20], [54, 23], [56, 30], [50, 38], [56, 46], [54, 58], [44, 66], [36, 62], [38, 57], [42, 57]].map(p => cu(...p)), tol: 0.13, miss: 'The tail didn\'t curl: slow down at the bottom of the S.' },
      { k: 'hold', at: cu(48, 24), win: [0.5, 1.6], miss: 'No head: hold a moment at the top.' },
      { k: 'trace', path: [cu(52, 25), cu(61, 23)], tol: 0.11, tool: 'pick', miss: 'No snout: drag it out with the pick.' },
      { k: 'taps', pts: [cu(26, 30), cu(22, 40), cu(25, 48)], tool: 'pick', miss: 'Missing bubbles: tap all three.' }],
    paint: m => { let o = ''; const b = r0(m[0]).s; if (b > 0.1) o += `<path d="M46 20 q10 2 10 10 q0 6 -6 8 q8 6 6 16 q-2 10 -12 12 q-8 1 -8 -6 q0 -5 5 -5 q4 0 4 3" stroke="${CW}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${(140 * b).toFixed(0)} 999"/><path d="M42 38 q-8 4 -6 12 q4 -2 6 -6z"/>`;
      if (r0(m[1]).c) o += '<circle cx="48" cy="24" r="5"/>'; if (r0(m[2]).s >= 0.5) o += `<path d="M50 26 l10 -3" stroke="${CW}" stroke-width="4" stroke-linecap="round"/><circle cx="49" cy="25" r="1.6" fill="${CC}"/>`;
      const t = r0(m[3]).hit || []; [[26, 30, 2.5], [22, 40, 2], [25, 48, 1.5]].forEach((p, i) => { if (t[i]) o += `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}"/>`; }); return o; } },
  foam3d: { n: '3D foam art', camp: 'champ', diff: 'Master', full: true,
    how: ['Pour the drink nearly to the rim: let go late, in the green zone.', 'Tap to spoon thick foam on top, five times, to build a head above the rim.', 'Tap the two ear spots to shape the ears.', 'Tap the eyes with the chocolate pick.'],
    moves: [{ k: 'spoon', n: 5, miss: 'The head slumped: build it with all five spoonfuls.' },
      { k: 'taps', pts: [cu(24, 18), cu(60, 18)], tool: 'spoon', miss: 'No ears: tap both ear spots.' },
      { k: 'taps', pts: [cu(34, 38), cu(50, 38)], tool: 'pick', miss: 'No face: tap both eyes.' }],
    paint: m => { const s = Math.min(5, r0(m[0]).c); if (!s) return ''; const k = 0.55 + s * 0.09; let o = `<g transform="translate(42 44) scale(${k.toFixed(2)}) translate(-42 -44)"><path d="M18 46 q0 -26 24 -26 q24 0 24 26 q0 8 -24 8 q-24 0 -24 -8z"/>`;
      const e = r0(m[1]).hit || []; if (e[0]) o += '<path d="M22 28 l2 -16 10 10z"/><path d="M25 24 l1 -7 4 4z" fill="#e8b4a6"/>'; if (e[1]) o += '<path d="M62 28 l-2 -16 -10 10z"/><path d="M59 24 l-1 -7 -4 4z" fill="#e8b4a6"/>';
      const f = r0(m[2]).hit || []; o += `<g fill="#5a3218">${f[0] ? '<circle cx="34" cy="38" r="2.6"/>' : ''}${f[1] ? '<circle cx="50" cy="38" r="2.6"/>' : ''}${f[0] && f[1] ? '<path d="M40 43 h4 l-2 3z"/>' : ''}</g>`;
      if (f[0] && f[1]) o += '<path d="M42 46 q-3 3 -6 1 M42 46 q3 3 6 1 M24 44 h-8 M24 47 l-7 2 M60 44 h8 M60 47 l7 2" stroke="#5a3218" stroke-width="1.4" fill="none"/>';
      return o + '</g>'; } }
};
function campCircle(r) { const p = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI * 2; p.push([r * Math.cos(a), r * Math.sin(a)]); } return p; }
const CART_IDS = Object.keys(CART);
// the art names join LATTE_ART so orders, results and the recipe book can name them; lvl 99 keeps them out of the
// level-based lists, and campCanPour decides who may pour them.
CART_IDS.forEach(k => { if (!LATTE_ART[k]) LATTE_ART[k] = { name: CART[k].n, lvl: 99, camp: true }; });
const CART_TIP = { Easy: 1.2, Medium: 1.5, Hard: 2, Master: 2.6 };

// a perfect run of every move, for icons, demos and the ghost guide
function campPerfect(k) { return CART[k].moves.map(mv => mv.k === 'hold' ? { c: (mv.win[0] + mv.win[1]) / 2, s: 1 } : mv.k === 'dots' ? { c: mv.pts.length, s: 1 } : mv.k === 'wiggle' ? { c: mv.n + 2, s: 1 }
  : mv.k === 'taps' ? { c: mv.pts.length, s: 1, hit: mv.pts.map(() => 1) } : mv.k === 'drags' ? { c: mv.n, s: 1 } : mv.k === 'spoon' ? { c: mv.n, s: 1 } : { c: 1, s: 1 }); }
const campSvg = (inner, crema) => `<svg viewBox="0 0 84 84" xmlns="http://www.w3.org/2000/svg">${crema ? '<circle cx="42" cy="42" r="40" fill="#efe7dd"/><circle cx="42" cy="42" r="33" fill="#8a5530"/>' : ''}<g fill="${CW}">${inner}</g></svg>`;
function campIcon(k, cls) { return `<span class="${cls || 'artIco'} cIco">${campSvg(CART[k].paint(campPerfect(k)), true)}</span>`; }

// ---------- save ----------
function campInit() {
  const c = S.camps = Object.assign({ v: 1, enr: {}, best: {}, grad: {}, gradAt: {}, drills: 0, served: 0, seen: {} }, S.camps || {});
  return c;
}
campInit();
const campGradCount = t => Object.values(S.camps.grad).filter(v => v >= (t || 1)).length;
const campArtCamp = k => CAMP[CART[k].camp];
function campCanPour(k) { return CAMP_READY && !!CART[k] && featOn('camps') && (!!S.camps.enr[CART[k].camp] || !!S.camps.grad[CART[k].camp]); }
function campOrderArts() { return CAMP_READY && featOn('camps') ? CART_IDS.filter(k => S.camps.grad[CART[k].camp]) : []; }
const campPassed = k => (S.camps.best[k] || 0) >= 70;
// Camps are for the long game (his ask): they unlock once, for a player on Barista or Pro who has high gear,
// or a strong record (perfect shots, latte arts served and a big shift). Once unlocked they stay open.
const CAMP_GATE = { gear: 14, mach: 2, shots: 300, arts: 60, pts: 3000 };
let CAMP_GATE_OFF = false;
try { if (window.BC_ENV === 'dev') { const q = new URLSearchParams(location.search).get('gate'); if (q === 'off') localStorage.setItem('barista-city-campgate', 'off'); else if (q === 'on') localStorage.removeItem('barista-city-campgate'); CAMP_GATE_OFF = localStorage.getItem('barista-city-campgate') === 'off'; } } catch (e) {}
function campGate() {
  const st = S.stats || {}, m = mode(), gear = Object.values(S.gear || {}).reduce((a, t) => a + (t || 0), 0), mach = tier('machine');
  const r = { modeOk: m === 'barista' || m === 'pro', gear, mach, shots: st.perfectShots || 0, arts: st.artServed || 0, pts: st.bestShift || 0 };
  r.gearOk = gear >= CAMP_GATE.gear && mach >= CAMP_GATE.mach; r.skillOk = r.shots >= CAMP_GATE.shots && r.arts >= CAMP_GATE.arts && r.pts >= CAMP_GATE.pts;
  r.ok = r.modeOk && (r.gearOk || r.skillOk); return r;
}
function campsUnlocked() {
  if (S.camps.unlocked || CAMP_GATE_OFF) return true;
  if (campGate().ok) { S.camps.unlocked = Date.now(); save(); return true; }
  return false;
}
function openCampsLocked() {
  const g = campGate(), bar = (v, n) => `<span class="cpBar"><i style="width:${Math.min(100, v / n * 100).toFixed(0)}%"></i></span>`;
  const li = (okk, t, v, n) => `<li class="${okk ? 'on' : ''}"><b>${okk ? '✓' : '○'}</b><span>${t}${n ? `<small>${Math.min(v, n).toLocaleString()} of ${n.toLocaleString()}</small>${bar(v, n)}` : ''}</span></li>`;
  openSheet(`<h2>Barista camps</h2><div class="cpGate"><span class="k">FOR SEASONED BARISTAS</span><p>Six coaches teach 16 new latte arts. Camps open once, for players who have proven themselves behind the bar.</p>
    <h3>1. Play on Barista or Pro</h3><ul class="cpReq">${li(g.modeOk, `Difficulty: ${MODES[mode()].name} now`)}</ul>
    <h3>2. Then one of these</h3><p class="note">High gear</p><ul class="cpReq">${li(g.mach >= CAMP_GATE.mach, 'Two-group espresso machine or better', g.mach, CAMP_GATE.mach)}${li(g.gear >= CAMP_GATE.gear, 'Upgrades owned', g.gear, CAMP_GATE.gear)}</ul>
    <p class="note">Or a strong record</p><ul class="cpReq">${li(g.shots >= CAMP_GATE.shots, 'Perfect shots pulled', g.shots, CAMP_GATE.shots)}${li(g.arts >= CAMP_GATE.arts, 'Latte arts served (70%+ scored)', g.arts, CAMP_GATE.arts)}${li(g.pts >= CAMP_GATE.pts, 'Best shift points', g.pts, CAMP_GATE.pts)}</ul>
    ${g.modeOk ? '' : '<button class="big warm" id="cpMode">Change difficulty</button>'}</div>`, false);
  if ($('cpMode')) $('cpMode').onclick = () => openSettings();
}
function campLv(c) { return c.id === 'petal' && S.gpc && S.gpc.beat && S.gpc.beat.nena ? 6 : c.lv; }          // Nena's recommendation (cup.js)
function campFee(c) { return c.id === 'etch' && S.gpc && S.gpc.beat && S.gpc.beat.karla ? Math.round(c.fee * 0.9) : c.fee; }   // Karla's letter
function campOpen(c) { return S.lvl >= campLv(c) && (!c.needGrad || campGradCount() >= c.needGrad) && (!c.needCup || !!(S.gpc && S.gpc.won && S.gpc.won[c.needCup])); }
function campWhy(c) { return S.lvl < campLv(c) ? `Opens at level ${campLv(c)}` : c.needCup ? 'Opens after you win the City Cup' : `Opens after ${c.needGrad} camp certificates`; }

// ---------- the pour ----------
// Every camp art pours like the heart, tulip and rosetta (his ask): same cup, fill the base in the centre, tip the phone
// toward the pitcher while you pour and bring it back to level on the finishing move. Only the pattern and the moment you
// level change. The face arts (bear, elephant) and the full-cup arts (ripple web, 3D foam art) pour into a level cup.
const CAMP_FLAT = ['bear', 'elephant'];
function campNoTilt(k) { const d = CART[k]; return !d || !!d.full || CAMP_FLAT.includes(k); }
function campLevelAt(d) { const pi = d.moves.findIndex(m => m.k === 'pull'); if (pi >= 0) return pi; const p = d.moves.map((m, i) => !m.tool ? i : -1).filter(i => i >= 0);
  const tr = p.find(i => d.moves[i].k === 'trace' && i > 0); return tr != null ? tr : p[p.length - 1]; }
function campLastPour(d) { let L = -1; d.moves.forEach((m, i) => { if (!m.tool) L = i; }); return L; }
function campTiltNow() { return artSensor.rg; }                   // phone upright, right side down = tipped toward the pitcher
// called by artStart (art.js) when the chosen art is a camp art
function campPourStart() {
  const a = art, el = $('artBox'), d = CART[a.target];
  a.camp = { k: a.target, def: d, ph: 'base', mi: 0, res: d.moves.map(() => ({ c: 0, s: 0 })), fill: 0, baseRel: null, t: 0, mt: 0, idle: 0, inp: { down: false, u: 0, v: 0 }, prev: false,
    pullOk: false, ghost: mode() === 'easy', pro: mode() === 'pro', msg: '', trail: [], img: {}, lastImg: null, wasDown: false,
    tilt: !campNoTilt(a.target), sensor: artSensor.has, tiltT: 0, tiltGood: 0, tiltPeak: 0, tiltNow: null, t0: null, t1: null, lvAt: campLevelAt(d), lastPour: campLastPour(d) };
  a.knocks = 0; a.settle = 0; a.slosh = [0, 0];
  a.stage = 'pour'; a.final = null; a.reveal = null;
  el.innerHTML = `<div class="artHud"><div><b>${d.n}</b> <span id="artStep"></span></div><div class="artFill"><i id="artFillBar"></i></div></div>
    <canvas id="artCv2"></canvas><div class="artBtns"><button id="artTap" class="ghost">Tap the cup</button><span class="note" id="cpTool"></span></div>`;
  $('artTap').onclick = () => artKnock();
  const cv = $('artCv2'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = cv.getBoundingClientRect(); cv.width = Math.max(200, r.width * dpr); cv.height = Math.max(200, r.height * dpr);
  a.cv = cv; a.dpr = dpr;
  const pt = e => { const rr = a.cv.getBoundingClientRect(), g = campGeo(), off = artSet().offset * a.dpr; const px = (e.clientX - rr.left) * a.dpr, py = (e.clientY - rr.top) * a.dpr - (campTool(a) === 'pitcher' ? off : off * 0.4);
    const sx = (px - g.cx) / g.R, sy = (py - g.cy) / g.R; return [sy, -sx, px, py]; };                    // screen -> upright (top of the art is to the right)
  cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} const [u, v, px, py] = pt(e); campInput(true, u, v); a.px = px; a.py = py; if (!a.h && SFX.loop) a.h = SFX.loop('pour'); if (a.h) a.h.set(campTool(a) === 'pitcher' ? 1 : 0); });
  cv.addEventListener('pointermove', e => { if (!a.camp.inp.down) return; e.preventDefault(); const [u, v, px, py] = pt(e); campInput(true, u, v); a.px = px; a.py = py; });
  const up = () => { campInput(false); if (a.h) a.h.set(0.05); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  a.last = performance.now(); if (!window.__bcNoRaf) a.raf = requestAnimationFrame(campFrame);
}
function campInput(down, u, v) { const C = art && art.camp; if (!C) return; C.inp.down = down; if (u != null) { C.inp.u = u; C.inp.v = v; } }
function campFrame(now) { const a = art; if (!a || !a.camp || a.stage !== 'pour') return; const dt = Math.min(0.05, (now - a.last) / 1000); a.last = now; campStep(dt); campDraw(); a.raf = requestAnimationFrame(campFrame); }
const campTool = a => { const C = a.camp; if (!C || C.ph !== 'move') return 'pitcher'; const mv = C.def.moves[C.mi]; return mv.tool || 'pitcher'; };
const cDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function campBaseZone(d) { return d.full ? [0.6, 0.78] : ART_BASE; }
function campStep(dt) {
  const a = art, C = a.camp, d = C.def, I = C.inp, went = I.down && !C.prev, left = !I.down && C.prev; C.prev = I.down; C.t += dt; C.mt += dt;
  a.slosh[0] += (artSensor.tx - a.slosh[0]) * Math.min(1, dt * 5); a.slosh[1] += (artSensor.ty - a.slosh[1]) * Math.min(1, dt * 5); if (a.settle > 0) a.settle = Math.max(0, a.settle - dt * 1.5);
  if (!C.sensor && artSensor.has) C.sensor = true;
  if (C.tilt && C.sensor && artSensor.has) { const tl = campTiltNow(); C.tiltNow = tl; C.tiltPeak = Math.max(tl, (C.tiltPeak || 0) - dt * 20);   // short grace, like the classic arts
    const pouring = I.down && (C.ph === 'base' || (C.ph === 'move' && !d.moves[C.mi].tool && C.mi < C.lvAt));
    if (pouring) { C.tiltT += dt; if (tl >= ART_TIP[0] && tl <= ART_TIP[1]) C.tiltGood += dt; } }
  let msg = '';
  if (C.ph === 'base') {
    const Z = campBaseZone(d);
    if (I.down) { C.fill = Math.min(0.85, C.fill + dt * 0.17); msg = C.fill < Z[0] ? 'Keep holding: the base is filling…' : C.fill <= Z[1] ? 'Let go now!' : 'Let go!'; } else msg = d.how[0];
    if ((left && C.fill >= 0.12) || C.fill >= 0.85) { C.baseRel = C.fill; campNext(); }
  } else if (C.ph === 'move') {
    const mv = d.moves[C.mi], r = C.res[C.mi], P = [I.u, I.v];
    if (I.down) { C.idle = 0; if (mv.tool !== 'pick' && mv.tool !== 'sauce') C.fill = Math.min(0.97, C.fill + dt * 0.04); } else C.idle += dt;
    if (mv.k === 'hold') {
      if (I.down) { r.c += dt; msg = r.c < mv.win[0] ? 'Keep holding…' : r.c <= mv.win[1] ? 'Ring is green: lift now!' : 'Lift now!'; } else msg = 'Press and hold in the middle.';
      if ((left && r.c > 0.2) || r.c > mv.win[1] + 1.6 || (C.idle > 6 && !r.c)) { r.s = r.c >= mv.win[0] && r.c <= mv.win[1] ? 1 : r.c < mv.win[0] ? clamp(r.c / mv.win[0], 0, 0.75) : 0.7; campNext(); }
    } else if (mv.k === 'dots') {
      C.beatT = (C.beatT == null ? -0.6 : C.beatT + dt); const i = C.beat || 0, on = C.beatT >= 0;
      if (on && I.down && !C.beatHit && cDist(P, mv.pts[i]) < 0.42) { C.beatHit = true; r.c++; if (SFX.play) SFX.play('tap'); }
      msg = !on ? 'Get ready: press each dot when it glows' : C.beatHit ? 'Nice. Lift and wait for the next dot.' : `Press dot ${i + 1} of ${mv.pts.length} now`;
      if (C.beatT >= mv.beat) { C.beat = i + 1; C.beatT = 0; C.beatHit = false; if (C.beat >= mv.pts.length) { r.s = r.c / mv.pts.length; campNext(); } }
    } else if (mv.k === 'wiggle') {
      const A = mv.a, B = mv.b, L = cDist(A, B) || 1, dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], pp = mv.horiz ? [1, 0] : [-dir[1], dir[0]];
      if (I.down) { C.lane = (C.lane || 0) + dt; const w = (P[0] - A[0]) * pp[0] + (P[1] - A[1]) * pp[1];
        if (C.flip == null) C.flip = w; const s = Math.sign(w - C.flip);
        if (s && s !== C.wdir && Math.abs(w - C.flip) >= mv.amp) { if (C.wdir) { r.c++; if (SFX.play) SFX.play('tap'); } C.wdir = s; C.flip = w; }
        else if (s === C.wdir) C.flip = s > 0 ? Math.max(C.flip, w) : Math.min(C.flip, w);
        msg = r.c < 2 ? (mv.horiz ? 'Swipe side to side…' : 'Swipe up and down…') : `${r.c} of ${mv.n}. Keep going…`; } else msg = mv.horiz ? 'Hold and swipe side to side across the guide.' : 'Hold and swipe up and down across the guide.';
      if ((C.lane || 0) >= mv.T || r.c >= mv.n + 2 || C.idle > 6) { r.s = clamp(r.c / mv.n, 0, 1); campNext(); }
    } else if (mv.k === 'trace') {
      if (!C.tr) C.tr = campDense(mv.path); if (!C.trHit) C.trHit = C.tr.map(() => 0);
      if (I.down) { C.tr.forEach((q, j) => { if (!C.trHit[j] && cDist(q, P) < mv.tol) C.trHit[j] = 1; }); C.trail.push([P[0], P[1]]); if (C.trail.length > 80) C.trail.shift(); }
      const cov = C.trHit.reduce((x, y) => x + y, 0) / C.tr.length; r.s = cov; r.c = cov;
      msg = cov < 0.05 ? (mv.tool === 'sauce' ? 'Trace the ring with the sauce.' : 'Trace the dotted line from the start.') : `${Math.round(cov * 100)}% traced…`;
      if (cov >= 0.98 || (left && cov > 0.25) || C.mt > 9 || C.idle > 5) { campNext(); }
    } else if (mv.k === 'taps') {
      r.hit = r.hit || mv.pts.map(() => 0); if (went) { const j = mv.pts.findIndex((q, j2) => !r.hit[j2] && cDist(q, P) < 0.2); if (j >= 0) { r.hit[j] = 1; r.c++; if (SFX.play) SFX.play('tap'); } else C.miss = (C.miss || 0) + 1; }
      r.s = r.c / mv.pts.length; msg = `Tap the glowing spot${mv.pts.length > 1 ? 's' : ''} (${r.c} of ${mv.pts.length})`;
      if (r.c >= mv.pts.length || C.mt > 8 || (C.miss || 0) > mv.pts.length + 4) { C.miss = 0; campNext(); }
    } else if (mv.k === 'spoon') {
      if (went && C.t - (C.lastSp || -9) > 0.2) { C.lastSp = C.t; r.c++; if (SFX.play) SFX.play('pop'); }
      r.s = Math.min(1, r.c / mv.n); msg = `Tap to add a spoonful (${r.c} of ${mv.n})`;
      if (r.c >= mv.n || C.mt > 8) campNext();
    } else if (mv.k === 'drags') {
      r.sec = r.sec || {}; if (went) C.dStart = P.slice();
      if (I.down && C.dStart && cDist(C.dStart, [0, 0]) < 0.3 && cDist(P, [0, 0]) > 0.55) { const sct = ((Math.round(Math.atan2(P[1], P[0]) / (Math.PI / 4)) % 8) + 8) % 8; if (!r.sec[sct]) { r.sec[sct] = 1; r.c++; if (SFX.play) SFX.play('tap'); } C.dStart = null; }
      r.s = r.c / mv.n; msg = `Drag from the middle out (${r.c} of ${mv.n})`;
      if (r.c >= mv.n || C.mt > 12 || C.idle > 5) campNext();
    } else if (mv.k === 'pull') {
      if (went) C.pStart = P.slice();
      if (I.down && C.pStart && P[1] - C.pStart[1] > 0.55) { r.s = 1; r.c = 1; C.pullOk = true; campNext(); return; }
      msg = I.down ? 'Keep dragging to the left…' : 'Drag from right to left along the arrow.';
      if (C.mt > 7 || (left && C.pStart && P[1] - C.pStart[1] < 0.55 && (C.pullTries = (C.pullTries || 0) + 1) >= 3)) campNext();
    }
  }
  if (msg && msg !== C.msg) { C.msg = msg; const t = $('artStep'); if (t) t.textContent = msg; }
  const fb = $('artFillBar'); if (fb) fb.style.width = (C.fill * 100).toFixed(0) + '%';
  const tl = $('cpTool'); if (tl) { const k = campTool(a), tx = k === 'pick' ? 'Etching pick' : k === 'sauce' ? 'Chocolate sauce' : k === 'spoon' ? 'Foam spoon' : ''; if (tl.textContent !== tx) tl.textContent = tx; }
}
function campDense(path) { const o = []; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], n = Math.max(2, Math.ceil(cDist(a, b) / 0.05)); for (let j = 0; j < n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } o.push(path[path.length - 1]); return o; }
function campNext() {
  const a = art, C = a.camp;
  if (C.tilt && C.sensor && C.ph === 'move' && C.mi === C.lastPour) C.t1 = artSensor.has ? campTiltNow() : null;   // level by the end of the last pour
  if (C.ph === 'base') { C.ph = 'move'; C.mi = 0; } else C.mi++;
  if (C.tilt && C.sensor && C.mi === C.lvAt && C.t0 == null) C.t0 = C.tiltPeak;                                      // still tipped as the finishing move starts
  C.mt = 0; C.idle = 0; C.beat = 0; C.beatT = null; C.beatHit = false; C.flip = null; C.wdir = 0; C.lane = 0; C.tr = null; C.trHit = null; C.trail = []; C.pStart = null; C.dStart = null; C.prev = false;
  C.inp.down = false;                                       // every move starts with a fresh press
  if (C.mi >= C.def.moves.length) campFinish();
}
function campScore(a) {
  const C = a.camp, d = C.def, Z = campBaseZone(d), br = C.baseRel == null ? 0.5 : C.baseRel, flaws = [];
  const baseOk = br >= Z[0] - 0.06 && br <= Z[1] + 0.06;
  if (!baseOk) flaws.push([0.85, br < Z[0] ? 'The base was thin, so the art came out small. Let go in the green zone.' : 'The base was too full, so the art had little room. Let go a bit sooner.']);
  const scores = []; d.moves.forEach((mv, i) => { if (mv.k === 'pull') return; const s = C.res[i].s || 0; scores.push(s); if (s < 0.8) flaws.push([0.4 + s * 0.6, mv.miss]); });
  const hasPull = d.moves.some(m => m.k === 'pull'); if (hasPull && !C.pullOk) flaws.push([0.55, 'No pull-through, so it stayed blurry and round. Drag from right to left at the end.']);
  const avg = scores.length ? scores.reduce((x, y) => x + y, 0) / scores.length : 1;
  let score = avg * (baseOk ? 1 : 0.85) * (hasPull && !C.pullOk ? 0.6 : 1);
  if (C.tilt && C.sensor && C.tiltT > 0.8) {                // the tilt, scored like the heart, tulip and rosetta
    const fr = C.tiltGood / C.tiltT, fin = hasPull ? 'pull-through' : 'last pour';
    if (fr < 0.35) { score *= 0.8; flaws.push([0.78, 'The cup stayed level while you poured, so the milk never pooled and the art came out thin. Tip the phone toward the pitcher (right side down) as you pour.']); }
    else if (C.t0 != null && C.t0 < ART_LEVEL) { score *= 0.92; flaws.push([0.85, `You levelled the cup too early, so the art spread flat. Keep it tipped until the ${fin}, then level it.`]); }
    else if (C.t1 != null && C.t1 > Math.max(ART_LEVEL, (C.t0 || 0) * 0.5)) { score *= 0.9; flaws.push([0.8, `The cup was still tipped at the end of the ${fin}, so the art slid to one side. Bring the phone back to level as you finish.`]); }
  }
  score += (a.knocks > 0 ? 0.02 : 0) + (gpPitcher() ? 2 : tier('pitcher')) * 0.02;   // tapping the cup and a better pitcher help, like the classic arts
  if (mode() === 'easy') score = Math.min(1, score * 1.06 + 0.03);
  score = clamp(score, 0.05, 1);
  const worst = flaws.sort((x, y) => x[0] - y[0])[0], ok = score >= 0.35 && scores.every(s => s > 0);
  const why = worst ? worst[1] : score >= 0.95 ? 'A clean pour. Your coach would frame this one.' : 'A good pour. Tighten each move for a higher score.';
  return { pattern: C.k, score: Math.round(score * 100) / 100, art: ok, spec: { kind: 'camp', k: C.k, pull: C.pullOk, cx: 0, cy: 0, size: 0.5 }, why, res: C.res.map(r => ({ c: r.c, s: r.s, hit: r.hit })) };
}
function campFinish() {
  const a = art; if (!a || a.stage !== 'pour') return; a.stage = 'reveal'; cancelAnimationFrame(a.raf); if (a.h) { a.h.stop(); a.h = null; }
  const res = campScore(a); a.res = res; a.final = true; a.reveal = 0; if (SFX.play) SFX.play(res.score >= 0.7 ? 'sparkle' : 'glass');
  const t0 = performance.now(), anim = now => { if (!art || art !== a) return; a.reveal = Math.min(1, (now - t0) / 800); campDraw(); if (a.reveal < 1) a.raf = requestAnimationFrame(anim); else campResult(); };
  if (window.__bcNoRaf || !a.cv.getContext || !a.cv.getContext('2d')) { a.reveal = 1; campResult(); } else a.raf = requestAnimationFrame(anim);
}
function campResult() {
  const a = art; if (!a) return; a.stage = 'done'; const res = a.res, el = $('artBox'), d = CART[res.pattern];
  const pic = `<div class="cpPic">${campSvg(d.paint(res.res), true)}</div>`;
  const ctx = a.campCtx;                                    // a camp drill or test (set by campDrill / campTest)
  if (ctx && ctx.cup) { gpPoured(ctx.cup, res, el); return; }   // a Golden Pitcher Cup round (cup.js)
  const head = res.art ? `${d.n} ${Math.round(res.score * 100)}%` : `${d.n} that didn't form`;
  if (ctx && ctx.test) {
    ctx.scores.push(res.art ? res.score : 0.1);
    const n = ctx.scores.length, last = n >= 3;
    el.innerHTML = `<div class="artCard">${pic}<h2>${head}</h2><p>${res.why}</p><p class="note">Test cup ${n} of 3</p>
      <button class="big" id="cpNext">${last ? 'See your result' : 'Next test cup'}</button></div>`;
    $('cpNext').onclick = () => { if (last) { campCloseBox(); campTestDone(ctx); } else campPour(ctx.k, ctx); };
    return;
  }
  el.innerHTML = `<div class="artCard">${pic}<h2>${head}</h2><p>${res.why}${res.art && !a.need && !a.practice ? ' Extra tip when you serve it.' : ''}</p>
    <button class="big" id="artOk">${ctx ? 'Back to camp' : 'Done'}</button><button class="ghost" id="artAgain">Pour again</button></div>`;
  $('artOk').onclick = () => { if (ctx) { S.camps.drills++; save(); campCloseBox(); openCampPage(ctx.camp); } else artClose(res.art ? res : null, false); };
  $('artAgain').onclick = () => { if (ctx) S.camps.drills++; campPourStart(); };
}
function campCloseBox() { const a = art; if (a && a.raf) cancelAnimationFrame(a.raf); if (a && a.h) a.h.stop(); $('artBox').hidden = true; G.artOpen = false; art = null; }

// ---------- drawing ----------
function campGeo() { const a = art, w = a.cv.width, h = a.cv.height, R = Math.min(w * 0.34, h * 0.32); return { w, h, R, cx: w / 2, cy: h * 0.5 }; }
function campImgFor(svg) {
  const a = art, C = a.camp; if (C.img[svg]) return C.img[svg];
  if (typeof Image === 'undefined') return null; const im = new Image();
  im.onload = () => { im.ok = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); C.img[svg] = im;
  const keys = Object.keys(C.img); if (keys.length > 40) delete C.img[keys[0]];
  return im;
}
function campDraw() {
  const a = art, C = a.camp, cv = a.cv, x = cv.getContext && cv.getContext('2d'); if (!x) return;
  const g = campGeo(), R = g.R; x.clearRect(0, 0, g.w, g.h);
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(g.cx, g.cy, R * 1.32, 0, 7); x.fill();
  const CL = gpCupLook();                                 // the latte cup you serve in (cup.js)
  x.fillStyle = CL.body; x.beginPath(); x.arc(g.cx, g.cy, R * 1.1, 0, 7); x.fill(); x.strokeStyle = CL.rim; x.lineWidth = R * (CL.gold ? 0.05 : 0.03); x.stroke();
  const turnE = a.final ? (a.reveal == null ? 1 : a.reveal) : 0, phi = Math.PI * (1 - turnE);   // handle left while pouring, right when served
  x.fillStyle = CL.body; x.beginPath(); x.ellipse(g.cx + Math.cos(phi) * R * 1.22, g.cy + Math.sin(phi) * R * 1.22, R * 0.16, R * 0.3, phi, 0, 7); x.fill(); x.stroke();
  const lvl = 0.55 + C.fill * 0.45, sr = R * (0.78 + lvl * 0.22), b0 = clamp(C.fill / 0.5, 0, 1);
  x.save(); x.beginPath(); x.arc(g.cx, g.cy, sr, 0, 7); x.clip();
  const cg = x.createRadialGradient(g.cx, g.cy, sr * 0.2, g.cx, g.cy, sr);
  cg.addColorStop(0, `rgb(${110 + b0 * 40},${62 + b0 * 30},${34 + b0 * 22})`); cg.addColorStop(0.75, `rgb(${128 + b0 * 30},${76 + b0 * 24},${40 + b0 * 18})`); cg.addColorStop(1, '#c49a6c');
  x.fillStyle = cg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  const sl = a.slosh || [0, 0], sg2 = x.createLinearGradient(g.cx - sl[0] * sr, g.cy - sl[1] * sr, g.cx + sl[0] * sr, g.cy + sl[1] * sr);
  sg2.addColorStop(0, 'rgba(0,0,0,0.22)'); sg2.addColorStop(1, 'rgba(255,255,255,0.1)'); x.fillStyle = sg2; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  if (C.sensor && C.tilt && !a.final && b0 > 0.05) { const m = Math.hypot(sl[0], sl[1]); if (m > 0.05) { const px = g.cx + sl[0] / m * sr * 0.55, py = g.cy + sl[1] / m * sr * 0.55;   // milk pooling on the low side
    const pg = x.createRadialGradient(px, py, 0, px, py, sr * 0.7); pg.addColorStop(0, `rgba(235,210,175,${Math.min(0.35, m * 0.5) * b0})`); pg.addColorStop(1, 'rgba(235,210,175,0)'); x.fillStyle = pg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2); } }
  // the art: upright frame, turned so its top points right while pouring
  const rot = Math.PI / 2 * (1 - turnE), res = a.final ? a.res.res : C.res, svg = campSvg(C.def.paint(res)), im = campImgFor(svg);
  if (im && im.ok) C.lastImg = im; const use = C.lastImg;
  x.save(); x.translate(g.cx + (a.final ? 0 : sl[0] * R * 0.13), g.cy + (a.final ? 0 : sl[1] * R * 0.13)); x.rotate(rot);
  const S2 = sr * 84 / 33 * 0.98;
  if (a.final && a.res && !a.res.spec.pull && C.def.moves.some(m => m.k === 'pull') && 'filter' in x) x.filter = 'blur(2px)';
  if (use) x.drawImage(use, -S2 / 2, -S2 / 2, S2, S2);
  x.filter = 'none';
  if (C.ghost && !a.final) { const gi = campImgFor(campSvg(C.def.paint(campPerfect(C.k)))); if (gi && gi.ok) { x.globalAlpha = 0.18; x.drawImage(gi, -S2 / 2, -S2 / 2, S2, S2); x.globalAlpha = 1; } }
  x.restore();
  if (!a.final) campGuides(x, g, sr);
  if (a.settle > 0) { x.strokeStyle = `rgba(255,255,255,${a.settle * 0.5})`; x.lineWidth = 3; x.beginPath(); x.arc(g.cx, g.cy, sr * (1 - a.settle * 0.3), 0, 7); x.stroke(); }
  x.restore();
  if (C.sensor && !a.final && (C.tilt ? C.tiltNow != null : artSensor.has)) {   // the level gauge, as on the classic arts
    const tn = C.tilt ? C.tiltNow : campTiltNow(), yb = g.cy - R * 1.5, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.07, lo = -10, hi = 45, X = dd => bx + bw * clamp((dd - lo) / (hi - lo), 0, 1);
    const lev = !C.tilt || (C.ph === 'move' && C.mi >= C.lvAt), z = lev ? [-ART_LEVEL, ART_LEVEL] : ART_TIP, okk = tn >= z[0] && tn <= z[1];
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh); x.fillStyle = '#3fd0a0'; x.fillRect(X(z[0]), yb, X(z[1]) - X(z[0]), bh);
    x.fillStyle = okk ? '#3fd0a0' : '#ffd27a'; x.beginPath(); x.arc(X(tn), yb + bh / 2, bh * 1.1, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
    x.font = `${Math.round(R * 0.1)}px sans-serif`; x.textAlign = 'center'; x.fillStyle = okk ? '#a8f0d4' : '#fff6e6';
    x.fillText(!C.tilt ? (okk ? 'Cup level ✓' : 'Keep the cup level for this one') : lev ? (okk ? 'Level ✓' : 'Level the phone as you finish') : okk ? 'Cup tipped ✓' : 'Tip the phone: right side down', g.cx, yb - bh * 0.9); x.textAlign = 'start';
  }
  if (C.ph === 'base' && !a.final) {                         // where to let go of the base
    const Z = campBaseZone(C.def), yb = g.cy + R * 1.45, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.09;
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh); x.fillStyle = '#3fd0a0'; x.fillRect(bx + bw * Z[0] / 0.85, yb, bw * (Z[1] - Z[0]) / 0.85, bh);
    x.fillStyle = '#fff'; x.fillRect(bx + bw * C.fill / 0.85 - 3, yb - bh * 0.5, 6, bh * 2);
  }
  if (a.px != null && !a.final && C.inp.down) campToolDraw(x, g, a.px, a.py, campTool(a));
}
// upright cup units -> screen (top of the art to the right while pouring)
const campScr = (g, sr, p) => [g.cx - p[1] * sr, g.cy + p[0] * sr];
function campGuides(x, g, sr) {
  const a = art, C = a.camp, t = C.t, pro = C.pro; if (C.ph !== 'move') return;
  const mv = C.def.moves[C.mi], r = C.res[C.mi], glow = 0.55 + 0.4 * Math.sin(t * 6);
  x.save(); x.lineCap = 'round';
  const dot = (p, on, done, rad) => { const [X, Y] = campScr(g, sr, p); x.strokeStyle = done ? '#3fd0a0' : on ? '#fff' : 'rgba(255,255,255,0.35)'; x.lineWidth = sr * 0.03; x.beginPath(); x.arc(X, Y, sr * (rad || 0.12) * (on ? 1 + 0.15 * Math.sin(t * 10) : 1), 0, 7); x.stroke(); if (on) { x.fillStyle = 'rgba(255,255,255,0.25)'; x.fill(); } };
  if (mv.k === 'hold') { const f = clamp(r.c / mv.win[0], 0, 1), ok = r.c >= mv.win[0] && r.c <= mv.win[1], [X, Y] = campScr(g, sr, mv.at);
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = sr * 0.04; x.beginPath(); x.arc(X, Y, sr * 0.5, 0, 7); x.stroke();
    x.strokeStyle = ok ? '#3fd0a0' : r.c > mv.win[1] ? '#f0a040' : '#fff'; x.beginPath(); x.arc(X, Y, sr * 0.5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); x.stroke(); }
  if (mv.k === 'dots') mv.pts.forEach((p, i) => dot(p, i === (C.beat || 0) && C.beatT >= 0, i < (C.beat || 0)));
  if (mv.k === 'taps') mv.pts.forEach((p, i) => dot(p, !(r.hit || [])[i], (r.hit || [])[i], 0.1));
  if (mv.k === 'wiggle' && !pro) { const A = campScr(g, sr, mv.a), B = campScr(g, sr, mv.b), k = clamp((C.lane || 0) / mv.T, 0, 1), P = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, w = sr * (mv.horiz ? 0.6 : 0.28);
    const px = mv.horiz ? 0 : -uy, py = mv.horiz ? 1 : ux;                        // horizontal in the art = up/down on screen while turned
    x.setLineDash([sr * 0.04, sr * 0.04]); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = sr * 0.015; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#fff'; x.lineWidth = sr * 0.03; x.beginPath(); x.moveTo(P[0] - px * w, P[1] - py * w); x.lineTo(P[0] + px * w, P[1] + py * w); x.stroke(); }
  if (mv.k === 'trace') { const pts = C.tr || campDense(mv.path), hit = C.trHit || [];
    pts.forEach((p, j) => { if (pro && j > 0 && j < pts.length - 1) return; const [X, Y] = campScr(g, sr, p); x.fillStyle = hit[j] ? '#3fd0a0' : `rgba(255,255,255,${j === 0 ? glow : 0.55})`; x.beginPath(); x.arc(X, Y, sr * (j === 0 ? 0.045 : 0.022), 0, 7); x.fill(); }); }
  if (mv.k === 'drags') { const sec = r.sec || {}; for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, p = [Math.cos(an) * 0.75, Math.sin(an) * 0.75], [X, Y] = campScr(g, sr, p), [cx, cy] = campScr(g, sr, [0, 0]);
    x.strokeStyle = sec[i] ? '#3fd0a0' : 'rgba(255,255,255,0.3)'; x.lineWidth = sr * 0.02; x.beginPath(); x.moveTo(cx, cy); x.lineTo(X, Y); x.stroke(); } }
  if (mv.k === 'spoon') { const [X, Y] = campScr(g, sr, [0, 0]); x.fillStyle = `rgba(255,255,255,${0.15 + 0.1 * Math.sin(t * 5)})`; x.beginPath(); x.arc(X, Y, sr * 0.55, 0, 7); x.fill(); }
  if (mv.k === 'pull') { const c = `rgba(120,240,200,${glow})`; x.strokeStyle = c; x.fillStyle = c; x.lineWidth = sr * 0.05;
    x.beginPath(); x.moveTo(g.cx + sr * 0.62, g.cy); x.lineTo(g.cx - sr * 0.62, g.cy); x.stroke(); x.beginPath(); x.moveTo(g.cx - sr * 0.78, g.cy); x.lineTo(g.cx - sr * 0.6, g.cy - sr * 0.1); x.lineTo(g.cx - sr * 0.6, g.cy + sr * 0.1); x.fill(); }
  x.restore();
}
function campToolDraw(x, g, sx, sy, k) {
  const s = g.R / 150; x.save();
  if (k === 'pitcher') { const tx = sx + 34 * s, ty = sy - 78 * s; x.strokeStyle = 'rgba(255,252,245,0.95)'; x.lineWidth = 9 * s; x.lineCap = 'round'; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(sx + 4 * s, ty + 20 * s, sx, sy); x.stroke();
    gpSparks(x, sx, sy, s, performance.now() / 1000); const TP = gpPitcher(), PCc = TP ? TP.pc : ['#f4f7f9', '#c9d1d6', '#9aa4ab'];
    x.translate(tx, ty); x.rotate(0.15); x.scale(1.25, 1.25); x.globalAlpha = 0.85; const gr = x.createLinearGradient(8 * s, 0, 52 * s, 0); gr.addColorStop(0, PCc[0]); gr.addColorStop(0.5, PCc[1]); gr.addColorStop(1, PCc[2]); x.fillStyle = gr;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10 * s, 2 * s, 14 * s, 10 * s); x.lineTo(46 * s, 10 * s); x.lineTo(50 * s, 62 * s); x.quadraticCurveTo(32 * s, 68 * s, 12 * s, 62 * s); x.lineTo(14 * s, 18 * s); x.quadraticCurveTo(6 * s, 8 * s, 0, 0); x.fill(); }
  else if (k === 'pick') { x.strokeStyle = '#d9dee3'; x.lineWidth = 4 * s; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 50 * s, sy - 70 * s); x.stroke(); x.fillStyle = '#7a4a2a'; x.fillRect(sx + 40 * s, sy - 100 * s, 12 * s, 34 * s); }
  else if (k === 'sauce') { x.fillStyle = '#4a2412'; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 14 * s, sy - 26 * s); x.lineTo(sx + 40 * s, sy - 90 * s); x.lineTo(sx + 70 * s, sy - 78 * s); x.lineTo(sx + 26 * s, sy - 20 * s); x.fill(); }
  else if (k === 'spoon') { x.fillStyle = '#d9dee3'; x.beginPath(); x.ellipse(sx, sy - 8 * s, 18 * s, 12 * s, 0, 0, 7); x.fill(); x.fillRect(sx + 10 * s, sy - 80 * s, 6 * s, 70 * s); }
  x.fillStyle = 'rgba(42,163,146,0.9)'; x.beginPath(); x.arc(sx, sy, 4 * s + 2, 0, 7); x.fill(); x.restore();
}
// a stepped demo of an art: each move appears in turn (Watch, and the art intro)
function campDemo(host, k, loop) {
  if (!host) return; const d = CART[k], P = campPerfect(k), steps = d.moves.length + 1; let i = 0;
  const show = () => { if (!host.isConnected) return clearInterval(iv); const m = d.moves.map((mv, j) => j < i ? P[j] : { c: 0, s: 0 });
    host.innerHTML = `${campSvg(d.paint(m), true)}<span class="cpDemoT">${i === 0 ? '1. ' + d.how[0] : (i + 1) + '. ' + d.how[Math.min(i, d.how.length - 1)]}</span>`;
    i++; if (i > steps) { i = 0; if (!loop) clearInterval(iv); } };
  show(); const iv = window.__bcNoRaf ? null : setInterval(show, 1400);
}

// ---------- camp screens ----------
const campFace = (f, cls) => `<img class="${cls || 'cpFace'}" src="${CAMP_IMG}${f}.jpg" alt="" loading="lazy">`;
let campTab = 'camps';
function campTabs(on) { return `<div class="tabs">${[['camps', 'Camps'], ['certs', 'Certificates'], ['photos', 'Camp photos'], ['cups', 'Latte cups']].map(([k, n]) => `<button class="tab${on === k ? ' on' : ''}" data-ctab="${k}">${n}</button>`).join('')}</div>`; }
function campBindTabs() { document.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => { campTab = b.dataset.ctab; openCamps(); }); }
function campStatus(c) {
  const g = S.camps.grad[c.id], en = S.camps.enr[c.id];
  if (g) return `<span class="cpBadge t${g}">${CAMP_TIERS[g]} graduate</span>`;
  if (en) return `<span class="cpBadge">Enrolled · ${c.arts.filter(campPassed).length} of ${c.arts.length} arts passed</span>`;
  if (!campOpen(c)) return `<span class="cpBadge off">${campWhy(c)}</span>`;
  return `<span class="cpBadge buy">${campFee(c).toLocaleString()} coins to enroll</span>`;
}
function openCamps() {
  if (!featOn('camps')) { openHome(); return; }
  if (!campsUnlocked()) return openCampsLocked();
  if (campTab === 'certs') return openCampCerts();
  if (campTab === 'photos') return openCampPhotos();
  if (campTab === 'cups') return openCampCups();
  openSheet(`<h2>Barista camps</h2>${campTabs('camps')}
    <p class="note">Enroll to learn new latte arts from a coach. Pass each art's test (3 cups, 70% average) to graduate: Bronze 70%, Silver 85%, Gold 95%. Graduated arts join guest orders with bigger art tips.</p>
    <div class="cpList">${CAMPS.map(c => `<button class="cpRow" data-camp="${c.id}" style="--cc:${c.col}">${campFace(c.face)}<span class="cpRowT"><b>${c.n}</b><small>Coach ${c.coach} · ${c.city}</small>
      <span class="cpArts">${c.arts.map(k => campIcon(k, 'cpMini')).join('')}</span>${campStatus(c)}</span></button>`).join('')}</div>`, false);
  campBindTabs();
  document.querySelectorAll('[data-camp]').forEach(b => b.onclick = () => openCampPage(b.dataset.camp));
}
function openCampPage(id) {
  const c = CAMP[id], en = S.camps.enr[id] || S.camps.grad[id], g = S.camps.grad[id], run = featInShift();
  const rows = c.arts.map(k => { const d = CART[k], best = S.camps.best[k] || 0;
    return `<div class="cpArt">${campIcon(k, 'cpIco')}<div class="cpArtT"><b>${d.n}</b><small>${d.diff} · ${best ? `best test ${best}%` : 'not tested yet'}${best >= 70 ? ' · passed' : ''}</small>
      ${en ? `<div class="cpBtns"><button class="ghost" data-cw="${k}">Watch</button><button class="ghost" data-cd="${k}" ${run ? 'disabled' : ''}>Drill</button><button class="warm" data-ct="${k}" ${run ? 'disabled' : ''}>Test</button></div>` : ''}</div></div>`; }).join('');
  openSheet(`<button class="ghost" id="cpBack">‹ All camps</button>
    <div class="cpHero" style="--cc:${c.col}"><img src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait" class="${g ? '' : 'cpLocked'}"><div><span class="k">BARISTA CAMP</span><h2>${c.n}</h2><p>Coach ${c.coach}, ${c.city}</p></div></div>
    <div class="cpCoach">${campFace(c.face)}<p>“${c.hi}”</p></div>
    ${en ? '' : campOpen(c) ? `<button class="big" id="cpEnroll" ${S.coins < campFee(c) || run ? 'disabled' : ''}>Enroll for ${campFee(c).toLocaleString()} coins</button><p class="note">${run ? 'Enroll between shifts.' : S.coins < campFee(c) ? `You need ${(campFee(c) - S.coins).toLocaleString()} more coins.` : 'You can drill as often as you like. Tests are free.'}</p>` : `<p class="note">${campWhy(c)}.</p>`}
    ${run && en ? '<p class="note">Drills and tests open between shifts.</p>' : ''}
    <h3>${c.arts.length} arts to learn</h3><div class="cpArts2">${rows}</div>
    <p class="note">${g ? `You graduated with ${CAMP_TIERS[g]}. Retake any test to raise it.` : `Graduate with Gold to get the gold-rim ${c.n} latte cup. Every graduate gets the camp portrait.`}</p>`, false);
  $('cpBack').onclick = openCamps;
  if ($('cpEnroll')) $('cpEnroll').onclick = () => campEnroll(id);
  document.querySelectorAll('[data-cw]').forEach(b => b.onclick = () => openCampWatch(b.dataset.cw));
  document.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => campPour(b.dataset.cd, { camp: id, k: b.dataset.cd }));
  document.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => campPour(b.dataset.ct, { camp: id, k: b.dataset.ct, test: true, scores: [] }));
}
function campEnroll(id) {
  const c = CAMP[id]; if (!campsUnlocked() || S.camps.enr[id] || !campOpen(c) || S.coins < campFee(c) || featInShift()) return;
  S.coins -= campFee(c); S.camps.enr[id] = Date.now(); save(); if (SFX.play) SFX.play('register'); updateTop(); toast(`Enrolled in ${c.n}`, 'good'); if (typeof bcStatsSync === 'function') bcStatsSync();
  openCampPage(id);
}
function openCampWatch(k) {
  const d = CART[k], c = campArtCamp(k);
  openSheet(`<button class="ghost" id="cpBack">‹ ${c.n}</button><div class="cpCoach">${campFace(c.face)}<p>Coach ${c.coach} pours the ${d.n.toLowerCase()} for you, one move at a time.</p></div>
    <div class="cpDemo" id="cpDemo"></div><ol class="cpHow">${d.how.map(s => `<li>${s}</li>`).join('')}</ol>
    <p class="note">While you pour, the cup is turned with its top to the right, like the classic arts. It turns upright when served.</p>
    <p class="note">${campNoTilt(k) ? 'This one pours into a level cup: keep the phone flat the whole time.' : `On a phone, tip it toward the pitcher (right side down) while you fill the centre and pour, then bring it back to level on the ${d.moves.some(m => m.k === 'pull') ? 'pull-through' : 'last pour'}.`}</p>
    <button class="big" id="cpDrill">Drill it now</button>`, false);
  campDemo($('cpDemo'), k, true);
  $('cpBack').onclick = () => openCampPage(c.id); $('cpDrill').onclick = () => campPour(k, { camp: c.id, k });
}
// a drill or a test cup: the latte art box with no guest
function campPour(k, ctx) {
  if (featInShift()) { toast('Drills and tests open between shifts.'); return; }
  if (!campsUnlocked()) { openCamps(); return; }
  try { artAskMotion(); } catch (e) {}                    // tilt sensors on, as the art intro does (asks on iPhone)
  closeSheet(); openArt(null, null, k, true); art.campCtx = ctx; art.target = k; artStart();
}
function campTestDone(ctx) {
  const k = ctx.k, avg = Math.round(ctx.scores.reduce((x, y) => x + y, 0) / ctx.scores.length * 100), prev = S.camps.best[k] || 0, c = CAMP[ctx.camp];
  if (avg > prev) S.camps.best[k] = avg;
  const passed = avg >= 70, allPassed = c.arts.every(campPassed), tier = allPassed ? campTierOf(Math.min(...c.arts.map(a => S.camps.best[a] || 0))) : 0;
  const was = S.camps.grad[c.id] || 0, up = tier > was;
  if (up) { S.camps.grad[c.id] = tier; S.camps.gradAt[c.id] = Date.now(); }
  save(); if (typeof bcStatsSync === 'function') bcStatsSync();
  if (up) { campGraduated(c, tier, was); return; }
  openSheet(`<div class="cpRes"><span class="k">${CART[k].n.toUpperCase()} TEST</span><h2>${avg}% average</h2>
    <p>${ctx.scores.map((s, i) => `Cup ${i + 1}: ${Math.round(s * 100)}%`).join(' · ')}</p>
    <p class="note">${passed ? (avg > prev ? `Passed. ${prev ? `Your best was ${prev}%.` : ''}` : `Passed. Your best is still ${prev}%.`) : 'You need a 70% average to pass. Drill it and try again.'}${passed && !allPassed ? ` ${c.arts.filter(a => !campPassed(a)).map(a => CART[a].n).join(' and ')} still to pass.` : ''}</p>
    <button class="big" id="cpBackCamp">Back to ${c.n}</button></div>`, true);
  $('cpBackCamp').onclick = () => openCampPage(c.id);
}
function campGraduated(c, tier, was) {
  if (SFX.play) SFX.play('fanfare');
  openSheet(`<div class="cpGrad"><span class="k">${was ? 'CERTIFICATE UPGRADED' : 'GRADUATED'}</span>${campCert(c, tier)}
    ${was ? '' : `<img class="cpGradPic" src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait"><p><b>New camp photo</b> for your café.</p>`}
    <div class="cpCupRow">${campCup(c, tier >= 3)}<p><b>${tier >= 3 ? `Gold-rim ${c.n} latte cup` : `${c.n} latte cup`}</b>${tier >= 3 ? '' : '<br><small>Graduate with Gold for the gold rim.</small>'}</p></div>
    <p class="note">Guests can now order ${c.arts.map(a => CART[a].n.toLowerCase()).join(', ')}.</p>
    <button class="big" id="cpGradOk">Back to camps</button></div>`, true);
  $('cpGradOk').onclick = () => { campTab = 'camps'; openCamps(); };
}
function campCert(c, tier) {
  const dt = new Date(S.camps.gradAt[c.id] || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  return `<div class="cpCert t${tier}" style="--cc:${c.col}"><div class="cpSeal">${CAMP_TIERS[tier][0]}</div><span class="k">BARISTA CITY · ${c.n.toUpperCase()}</span>
    <h3>Certificate of ${CAMP_TIERS[tier]}</h3><p>This certifies that <b>${(S.settings && S.settings.name) || 'our barista'}</b> has completed ${c.n} and can pour ${c.arts.map(a => CART[a].n.toLowerCase()).join(', ')}.</p>
    <div class="cpSign"><span>Coach ${c.coach}</span><small>${dt}</small></div></div>`;
}
function openCampCerts() {
  const got = CAMPS.filter(c => S.camps.grad[c.id]);
  openSheet(`<h2>Barista camps</h2>${campTabs('certs')}${got.length ? got.map(c => campCert(c, S.camps.grad[c.id])).join('') : '<p class="note">No camp certificates yet. Graduate from a camp to earn one.</p>'}`, false);
  campBindTabs();
}
function openCampPhotos() {
  openSheet(`<h2>Barista camps</h2>${campTabs('photos')}<p class="note">Each camp gives one portrait that no other camp gives.</p>
    <div class="cpPhotos">${CAMPS.map(c => S.camps.grad[c.id] ? `<figure><img src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait"><figcaption>${c.n}</figcaption></figure>` : `<figure class="cpLock"><span>?</span><figcaption>${c.n}</figcaption></figure>`).join('')}</div>`, false);
  campBindTabs();
}
function campCup(c, gold) {
  const id = 'cpg' + c.id;
  return `<svg class="cpCup" viewBox="0 0 140 110" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".3" stop-color="#ffe9a3"/><stop offset=".6" stop-color="#d49b22"/><stop offset="1" stop-color="#9a6612"/></linearGradient></defs>
    <ellipse cx="70" cy="96" rx="62" ry="11" fill="#000" opacity=".3"/><ellipse cx="70" cy="90" rx="60" ry="12" fill="${c.col}"/><ellipse cx="70" cy="90" rx="60" ry="12" fill="url(#${id})"/>
    <path d="M114 42 q22 -2 20 16 q-2 16 -26 14" stroke="${c.col}" stroke-width="7" fill="none"/><path d="M22 34 q4 52 48 54 q44 -2 48 -54z" fill="${c.col}"/><path d="M22 34 q4 52 48 54 q44 -2 48 -54z" fill="url(#${id})"/>
    <ellipse cx="70" cy="34" rx="48" ry="12" fill="${gold ? `url(#${id}g)` : '#f4efe8'}"/><ellipse cx="70" cy="35" rx="43" ry="9.5" fill="#8a5530"/>
    <g transform="translate(70 35) scale(.62 .2) translate(-42 -42)" fill="${CW}">${CART[c.arts[0]].paint(campPerfect(c.arts[0]))}</g>${gold ? `<path d="M30 60 q40 20 80 0" stroke="url(#${id}g)" stroke-width="2.5" fill="none"/>` : ''}</svg>`;
}
function openCampCups() {
  openSheet(`<h2>Barista camps</h2>${campTabs('cups')}<p class="note">Each camp gives its own porcelain latte cup. Graduate with Gold for the gold rim. Pick the cup you serve in on the café wall of the Golden Pitcher Cup.</p>
    <div class="cpCups">${CAMPS.map(c => { const t = S.camps.grad[c.id]; return `<figure class="${t ? '' : 'cpLock'}">${t ? campCup(c, t >= 3) : '<span>?</span>'}<figcaption>${c.n}${t >= 3 ? ' · gold rim' : ''}</figcaption></figure>`; }).join('')}</div>`, false);
  campBindTabs();
}
// a small card on the café home
function campHome() {
  if (!featOn('camps') || !S.tutDone) return '';
  const n = campGradCount(), enr = CAMPS.find(c => S.camps.enr[c.id] && !S.camps.grad[c.id]);
  return `<button class="cpHome" id="cpHomeBtn">${campFace(enr ? enr.face : 'nena')}<span><b>Barista camps</b><small>${!campsUnlocked() ? 'For seasoned baristas: see what opens them' : enr ? `Studying at ${enr.n}: ${enr.arts.filter(campPassed).length} of ${enr.arts.length} arts passed` : n ? `${n} of ${CAMPS.length} camps graduated` : 'Learn 16 new latte arts from six coaches'}</small></span></button>`;
}
function campBindHome() { const b = $('cpHomeBtn'); if (b) b.onclick = () => { campTab = 'camps'; openCamps(); }; }
// tips: graduated arts pay more when a guest ordered them
function campTip(g, c, mul) {
  if (!CAMP_READY) return 0; const d = c.drink, a = d && d.art; if (!a || !CART[a.pattern] || !featOn('camps')) return 0;
  const ordered = g.spec.art === a.pattern, k = CART_TIP[CART[a.pattern].diff] || 1;
  if (ordered) S.camps.served = (S.camps.served || 0) + 1;
  if (a.score < 0.5) return 0;
  const t = Math.round((ordered ? 3 : 1) * k * (1 + 3 * a.score) * mul); addGFloat(g.slot, 50, `+${t} ${CART[a.pattern].n.toLowerCase()} tip`, '#fbf4e6', 13); return t;
}
// what the CRM sees (only with Share gameplay stats on)
function campSnap() { const c = S.camps; return c ? { unlocked: !!c.unlocked, enr: Object.keys(c.enr), grad: Object.assign({}, c.grad), best: Object.assign({}, c.best), served: c.served || 0, drills: c.drills || 0 } : null; }

// ---------- Barista Journey: the Camps chapter (two stages, only with the early access) ----------
Object.assign(JM, {
  campEnr: n => [Object.keys(S.camps.enr).length, n], campUnl: () => [campsUnlocked() ? 1 : 0, 1],
  campPass: n => [CART_IDS.filter(campPassed).length, n],
  campGrad: (t, n) => [campGradCount(t), n],
  campServed: n => [S.camps.served || 0, n]
});
if (featOn('camps')) {
  const n0 = JN.length, lv0 = JN[n0 - 1].lv;
  JN.push(
    { n: n0 + 1, name: 'Camp student', lv: lv0 + 1, chest: 420, m: [[`c1u`, 'Unlock the barista camps', 80, 40, 'camps', 'campUnl'], [`c1a`, 'Enroll in a barista camp', 60, 40, 'camps', 'campEnr', 1], [`c1b`, 'Pass a camp art test', 90, 50, 'camps', 'campPass', 1], [`c1c`, 'Graduate from a camp', 110, 60, 'camps', 'campGrad', 1, 1]],
      u: [{ k: 'rank', t: 'Camp graduate' }] },
    { n: n0 + 2, name: 'Pour school', lv: lv0 + 3, chest: 500, m: [[`c2a`, 'Earn 3 camp certificates', 120, 60, 'camps', 'campGrad', 1, 3], [`c2b`, 'Earn a Gold camp certificate', 140, 70, 'camps', 'campGrad', 3, 1], [`c2c`, 'Serve 20 ordered camp arts', 120, 60, 'play', 'campServed', 20]],
      u: [{ k: 'rank', t: 'Golden Pitcher Cup next' }] }
  );
  if (S.jn && S.jn.stage === n0 && S.jn.cleared.includes(n0)) { S.jn.stage = n0 + 1; JN[n0].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
CAMP_READY = true;
document.querySelectorAll('[data-go="camps"]').forEach(b => { b.style.display = featOn('camps') ? '' : 'none'; });
function campExpose() {                                           // test hooks (pause.js calls this after window.__bc exists)
  try { Object.defineProperty(window.__bc || (window.__bc = {}), 'art', { get: () => art, configurable: true }); } catch (e) {}
  Object.assign(window.__bc || (window.__bc = {}), { CAMPS, CART, campPourStart, campStep, campInput, campNext, campScore, campNoTilt, campLevelAt, campFinish, openCamps, openCampPage, campEnroll, campPour, campTestDone, campTip, campOrderArts, campCanPour, campPerfect, campSnap, campInit, campGate, campsUnlocked });
}
// ---------------- The Golden Pitcher Cup: an invented latte art competition against invented rival baristas ----------------
// Phase 2 of the camps (same early access as the camps: featOn('camps')). Four cup levels, six rivals, three rounds,
// a judges' card, trophies, real-look plaques, latte cups you serve in, trophy milk pitchers and Fame.
var GP_READY = false;
const GP_LV = [
  { id: 'brgy', n: 'Barangay Cup', lv: 8, fee: 100, win: 300, trophy: 'Bronze', col: '#c98a4b', rivals: ['nena', 'mika'], skill: 0.70, fame: 10 },
  { id: 'city', n: 'City Cup', lv: 12, fee: 250, win: 700, trophy: 'Silver', col: '#b9c2c8', rivals: ['jun', 'karla'], skill: 0.78, fame: 25, plaque: 'city' },
  { id: 'reg', n: 'Regional Cup', lv: 16, fee: 500, win: 1500, trophy: 'Gold', col: '#f2b632', rivals: ['paolo'], skill: 0.85, fame: 50, plaque: 'reg' },
  { id: 'nat', n: 'National final', lv: 20, fee: 900, win: 3000, trophy: 'Golden Pitcher', col: '#ffd76a', rivals: ['teo'], skill: 0.91, fame: 100, plaque: 'nat' }
];
const GPL = Object.fromEntries(GP_LV.map(l => [l.id, l]));
const GP_RIV = [
  { k: 'nena', n: 'Nena Basa', city: 'Baguio', sig: 'heartin', q: 'A good heart is quiet. Pour slower, anak.', win: 'Your hearts are calm. That is rare. Here, my letter for Mika at Petal School.', lose: 'You rushed it. A heart forms when you let it.',
    gift: 'Petal School opens for you now, three levels early.' },
  { k: 'mika', n: 'Mika Lualhati', city: 'Lipa, Batangas', sig: 'tulip8', q: 'Seven layers or it didn\'t happen.', win: 'Fine, fine. You earned it. My friends at Baraco Hill will send you something.', lose: 'Count your layers. I counted mine.',
    gift: 'Baraco Hill sends you a free bag of Barako beans (300 coins if you don\'t have farm partners yet).' },
  { k: 'jun', n: 'Jun Salcedo', city: 'Davao', sig: 'leaf', q: 'Speed is part of the art. The guest is waiting.', win: 'Fast and clean. Take my pace tip: never stop moving between cups.', lose: 'Too slow. The judges noticed.',
    gift: 'His pace tip: your Pace score in the cup goes up for good.' },
  { k: 'karla', n: 'Karla Mendiola', city: 'Quezon City', sig: 'ripple', q: 'Milk is the canvas. The pick is the brush.', win: 'You have an artist\'s hand. Come draw with me at Etch Studio.', lose: 'Your lines wobbled. Steady the wrist.',
    gift: 'Her letter takes 10% off the Etch Studio fee.' },
  { k: 'paolo', n: 'Paolo Dagohoy', city: 'Cebu', sig: 'swan', q: 'Let the wing breathe before the neck.', win: 'That swan flew. Brevora asked me to pass you this.', lose: 'Your wing was crowded. Give it room.',
    gift: 'Brevora sponsors you with 1,000 coins.' },
  { k: 'teo', n: 'Teo Banaag', city: 'Iloilo', sig: 'crown', q: 'Every champion was once a nervous beginner.', win: 'Champion. I knew it the day you walked into my camp.', lose: 'Close. Come back stronger. I will be here.',
    gift: 'The Ember Dragon trophy pitcher is yours.' }
];
const GPR = Object.fromEntries(GP_RIV.map(r => [r.k, r]));
const GP_ROUNDS = ['', 'Set art', 'Free pour', 'Mirror pair'];
const GP_BARS = ['Shape', 'Symmetry', 'Contrast', 'Clean cup', 'Pace'];
const GP_DIFF = { Easy: 0, Medium: 8, Hard: 16, Master: 24 };
// plaques: milestone clubs (cups served) and cup plaques
const GP_PLQ = [
  { id: 'p1k', t: '1,000 POUR CLUB', s: 'for serving 1,000 cups', board: 'url(#gpPWal)', plate: 'url(#gpMSilv)', med: 'url(#gpMSilv)', ink: '#2b2f34', head: 'url(#gpMSilv)', panel: 'url(#gpPGlass)', how: 'Serve 1,000 cups', has: () => (S.stats.served || 0) >= 1000, need: () => [S.stats.served || 0, 1000] },
  { id: 'city', t: 'CITY CUP', s: 'City Cup Champion', board: 'url(#gpPWal)', plate: 'url(#gpMSilv)', med: 'url(#gpMSilv)', ink: '#2b2f34', head: 'url(#gpMSilv)', panel: 'url(#gpPGlass)', how: 'Win the City Cup', has: () => !!S.gpc.won.city },
  { id: 'reg', t: 'REGIONAL CUP', s: 'Regional Cup Champion', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPGlass)', how: 'Win the Regional Cup', has: () => !!S.gpc.won.reg },
  { id: 'p10k', t: '10,000 POUR CLUB', s: 'for serving 10,000 cups', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPGlass)', how: 'Serve 10,000 cups', has: () => (S.stats.served || 0) >= 10000, need: () => [S.stats.served || 0, 10000] },
  { id: 'nat', t: 'GOLDEN PITCHER', s: 'National Cup Champion', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPRed)', how: 'Win the National final', has: () => !!S.gpc.won.nat }
];
// trophy pitchers: pour like your best pitcher and leave their own sparks on the latte art screen
const GP_PITCH = {
  ember: { n: 'Ember Dragon', short: 'EMBER', pc: ['#4c4c58', '#141317', '#050507', '#000'], ink: '#ffb020', spark: ['#ff7a1a', '#ffcf4a'], trail: 'Fire sparks', how: 'Win the National final', has: () => !!S.gpc.won.nat || !!S.gpc.beat.teo },
  glaze: { n: 'Gold Glaze Sampaguita', short: 'GLAZE', pc: ['#fff1c0', '#d49b22', '#9a6612', '#6b4508'], ink: '#6b4508', spark: ['#ffe9a3', '#fff'], trail: 'Gold glitter', how: 'Gold in all six camps', has: () => campGradCount(3) >= CAMPS.length, need: () => [campGradCount(3), CAMPS.length] },
  moon: { n: 'Moon Phoenix', short: 'MOON', pc: ['#ffffff', '#a9b1b9', '#6d747c', '#4a5058'], ink: '#5b4bff', spark: ['#9ff0ff', '#5b4bff'], trail: 'Blue light', how: 'Beat all six rivals', has: () => GP_RIV.every(r => S.gpc.beat[r.k]), need: () => [GP_RIV.filter(r => S.gpc.beat[r.k]).length, 6] },
  copper: { n: 'Copper Barako', short: 'BARAKO', pc: ['#ffd2b0', '#b8582a', '#70321a', '#4a1e08'], ink: '#4a1e08', spark: ['#6b8f3a', '#b0281a'], trail: 'Coffee leaves', how: 'Join the 10,000 Pour Club', has: () => (S.stats.served || 0) >= 10000, need: () => [S.stats.served || 0, 10000] }
};
const GP_PIT_IDS = ['ember', 'glaze', 'moon', 'copper'];
// drawings from the approved preview: metal gradients, plaques and the four etched pitchers
const GP_DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gpPWal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4a2a"/><stop offset=".5" stop-color="#5a321b"/><stop offset="1" stop-color="#3e2112"/></linearGradient>
<linearGradient id="gpPLac" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c2c30"/><stop offset="1" stop-color="#0b0b0d"/></linearGradient>
<linearGradient id="gpPRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a1022"/><stop offset="1" stop-color="#3a0610"/></linearGradient>
<linearGradient id="gpPGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#202226"/><stop offset="1" stop-color="#050506"/></linearGradient>
<linearGradient id="gpMGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".25" stop-color="#ffe9a3"/><stop offset=".5" stop-color="#d49b22"/><stop offset=".75" stop-color="#fff1c0"/><stop offset="1" stop-color="#9a6612"/></linearGradient>
<linearGradient id="gpMSilv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d747c"/><stop offset=".25" stop-color="#f6f8fa"/><stop offset=".5" stop-color="#a9b1b9"/><stop offset=".75" stop-color="#ffffff"/><stop offset="1" stop-color="#737a82"/></linearGradient>
<linearGradient id="gpMBlack" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050507"/><stop offset=".22" stop-color="#4c4c58"/><stop offset=".45" stop-color="#0e0e12"/><stop offset=".72" stop-color="#6a6a78"/><stop offset="1" stop-color="#060608"/></linearGradient>
<linearGradient id="gpMCop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a2e12"/><stop offset=".25" stop-color="#ffb98a"/><stop offset=".5" stop-color="#b8582a"/><stop offset=".75" stop-color="#ffd2b0"/><stop offset="1" stop-color="#70321a"/></linearGradient>
<linearGradient id="gpFire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff4a12"/><stop offset=".5" stop-color="#ffb020"/><stop offset="1" stop-color="#fff2a0"/></linearGradient>
<linearGradient id="gpMoon" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5b4bff"/><stop offset="1" stop-color="#9ff0ff"/></linearGradient>
<linearGradient id="gpGloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gpShine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gpPorc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".3" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
</defs></svg>`;

const gpPitcherIcon=m=>`<g transform="scale(.14) translate(-115 -128)" fill="${m}"><path d="M160 48 L84 48 Q62 46 30 34 Q46 52 56 66 Q44 110 48 160 Q50 200 74 208 L148 208 Q170 200 172 160 Q176 110 160 48 Z"/><path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="${m}" stroke-width="16" fill="none"/></g>`;
const gpPlaqueSVG=p=>`<svg viewBox="0 0 240 300" role="img" aria-label="${p.t} plaque">
<rect x="10" y="14" width="224" height="282" rx="12" fill="#000" opacity=".45"/>
<rect x="4" y="4" width="224" height="282" rx="12" fill="${p.board}"/>
<rect x="4" y="4" width="224" height="282" rx="12" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
${[40,90,150,210,250].map(y=>`<path d="M10 ${y} q110 ${y%3?6:-6} 212 0" stroke="#000" stroke-opacity=".12" fill="none"/>`).join('')}
<rect x="22" y="22" width="188" height="246" rx="4" fill="${p.panel}"/>
<rect x="22" y="22" width="188" height="246" rx="4" fill="url(#gpGloss)"/>
${[[30,30],[202,30],[30,260],[202,260]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="6" fill="url(#gpMGold)"/><circle cx="${c[0]-1.5}" cy="${c[1]-1.5}" r="2" fill="#fff" opacity=".7"/>`).join('')}
<circle cx="116" cy="82" r="38" fill="${p.med}"/><circle cx="116" cy="82" r="31" fill="none" stroke="${p.ink}" stroke-opacity=".5" stroke-width="1.5"/>
<g transform="translate(116 84) scale(1.7)">${gpPitcherIcon(p.ink)}</g>
<text x="116" y="146" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="19" fill="${p.head}" letter-spacing="1">${p.t}</text>
<text x="116" y="164" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="11" fill="#d9c3b0">${p.s}</text>
<rect x="44" y="182" width="144" height="66" rx="4" fill="${p.plate}"/>
${[0,1,2,3,4,5,6,7,8,9,10].map(i=>`<path d="M44 ${186+i*6} h144" stroke="#fff" stroke-opacity=".12"/>`).join('')}
<text x="116" y="202" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="9" fill="${p.ink}">PRESENTED TO</text>
<text x="116" y="220" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="14" fill="${p.ink}">${p.who}</text>
<text x="116" y="238" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="9" fill="${p.ink}">BARISTA CITY · ${p.yr}</text>
${[[50,188],[182,188],[50,242],[182,242]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="2" fill="#000" opacity=".35"/>`).join('')}
</svg>`;
// pitcher body (spout left, handle right)
const GP_BODY='M160 48 L84 48 Q62 46 30 34 Q46 52 56 66 Q44 110 48 160 Q50 200 74 208 L148 208 Q170 200 172 160 Q176 110 160 48 Z';
const GP_DRAGON=(()=>{const P=[[116,80],[90,90],[74,112],[88,134],[122,140],[150,154],[146,180],[116,190],[88,194],[70,202]];
const cr=(p0,p1,p2,p3,t)=>[0,1].map(k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t));
let pts=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p3=P[Math.min(P.length-1,i+2)];for(let t=0;t<1;t+=.125)pts.push(cr(p0,P[i],P[i+1],p3,t))}pts.push(P[P.length-1]);
const n=pts.length;let body='',spikes='',scales='';
pts.forEach((q,i)=>{const r=9-6.5*i/n;body+=`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${r.toFixed(1)}" fill="url(#gpFire)"/>`;
 if(i%2==0&&i<n-1){const nx=pts[i+1][0]-q[0],ny=pts[i+1][1]-q[1],L=Math.hypot(nx,ny)||1,ux=-ny/L,uy=nx/L;
  spikes+=`<path d="M${(q[0]+ux*r*.7-nx/L*3).toFixed(1)} ${(q[1]+uy*r*.7-ny/L*3).toFixed(1)} L${(q[0]+ux*(r+7)).toFixed(1)} ${(q[1]+uy*(r+7)).toFixed(1)} L${(q[0]+ux*r*.7+nx/L*3).toFixed(1)} ${(q[1]+uy*r*.7+ny/L*3).toFixed(1)}z" fill="#ffcf4a" stroke="#2a0a02" stroke-width=".8"/>`;
  scales+=`<path d="M${(q[0]-ux*r*.6).toFixed(1)} ${(q[1]-uy*r*.6).toFixed(1)} Q${(q[0]+nx/L*r*.6).toFixed(1)} ${(q[1]+ny/L*r*.6).toFixed(1)} ${(q[0]+ux*r*.6).toFixed(1)} ${(q[1]+uy*r*.6).toFixed(1)}" stroke="#5a1a04" stroke-width="1.2" fill="none"/>`}});
const claws=[[80,124,-1],[136,148,1]].map(c=>`<path d="M${c[0]} ${c[1]} l${-8*c[2]} 8 m0 0 l-3 4 m3 -4 l1 5 m-1 -5 l4 3" stroke="#ffcf4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('');
const head=`<g transform="translate(116 80)"><path d="M-6 -8 Q8 -14 20 -6 L30 -4 Q26 2 18 2 L28 6 Q20 12 8 8 Q-4 8 -8 2z" fill="url(#gpFire)" stroke="#2a0a02" stroke-width="1.2"/>
<path d="M0 -10 q-4 -10 -12 -14 M8 -12 q0 -10 -6 -16" stroke="#ffcf4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<path d="M-6 -4 q-10 -2 -16 4 M-6 2 q-10 4 -14 12" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<circle cx="10" cy="-5" r="2" fill="#2a0a02"/><circle cx="10.6" cy="-5.6" r=".7" fill="#fff"/>
<path d="M30 2 q10 -6 18 -2 q-6 2 -4 8 q8 -2 10 4 q-10 0 -14 4 q-2 -8 -10 -8z" fill="url(#gpFire)" opacity=".95"/></g>`;
return `<g>${spikes}${body}${scales}${claws}${head}</g>`})();
const GP_FLORAL=`<g fill="none" stroke="#6b4508" stroke-width="2.2" stroke-linecap="round">
<path d="M70 196 C90 170 80 140 110 120 C140 100 150 80 140 60"/><path d="M94 160 q-18 -6 -22 -20 M118 118 q18 -2 26 10 M132 80 q-16 -4 -20 -16"/></g>
${[[72,140],[146,130],[112,64],[100,176],[150,92]].map(p=>`<g transform="translate(${p[0]} ${p[1]})">${[0,72,144,216,288].map(a=>`<ellipse rx="4" ry="9" cy="-8" transform="rotate(${a})" fill="#fff6d0" stroke="#6b4508" stroke-width="1.2"/>`).join('')}<circle r="3" fill="#6b4508"/></g>`).join('')}`;
const GP_PHOENIX=`<g fill="none" stroke="url(#gpMoon)" stroke-width="3" stroke-linecap="round">
<path d="M110 190 C104 160 120 140 112 112 C106 92 116 76 128 70"/>
${[0,1,2,3,4,5].map(i=>`<path d="M112 ${140-i*8} q${-30-i*4} ${-10-i*3} ${-40-i*2} ${-34}"/><path d="M114 ${140-i*8} q${30+i*4} ${-10-i*3} ${40+i*2} ${-34}"/>`).join('')}
<path d="M110 190 q-14 6 -24 -2 M110 190 q12 8 24 0 M110 190 q0 10 -4 14"/></g>
<path d="M126 70 l12 -2 -6 6z" fill="url(#gpMoon)"/><circle cx="124" cy="69" r="2" fill="url(#gpMoon)"/>`;
const GP_BRANCH=`<g stroke="#4a1e08" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M76 198 C96 160 120 150 124 110 C128 84 116 70 130 56"/></g>
${[[92,170,-40],[104,150,30],[118,128,-30],[124,100,35],[120,78,-35]].map(l=>`<ellipse cx="${l[0]}" cy="${l[1]}" rx="12" ry="5" transform="rotate(${l[2]} ${l[0]} ${l[1]})" fill="#ffd2b0" stroke="#4a1e08" stroke-width="1.4"/>`).join('')}
${[[100,162],[106,166],[126,116],[132,120]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#b0281a" stroke="#4a1e08" stroke-width="1"/>`).join('')}`;
const GP_PIT0=[
 {id:'ember',n:'Ember Dragon',fin:'url(#gpMBlack)',et:GP_DRAGON,how:'Win the National final',trail:'Fire sparks',rim:'url(#gpMGold)'},
 {id:'glaze',n:'Gold Glaze Sampaguita',fin:'url(#gpMGold)',et:GP_FLORAL,how:'Gold in all six camps',trail:'Gold glitter',rim:'url(#gpMGold)'},
 {id:'moon',n:'Moon Phoenix',fin:'url(#gpMSilv)',et:GP_PHOENIX,how:'Beat all six rivals',trail:'Blue light',rim:'url(#gpMSilv)'},
 {id:'copper',n:'Copper Barako',fin:'url(#gpMCop)',et:GP_BRANCH,how:'Join the 10,000 Pour Club',trail:'Coffee leaves',rim:'url(#gpMCop)'}
];
const gpPitcherSVG=p=>`<svg viewBox="0 0 220 230" role="img" aria-label="${p.n} milk pitcher">
<defs><clipPath id="gpcl-${p.id}"><path d="${GP_BODY}"/></clipPath></defs>
<ellipse cx="110" cy="212" rx="70" ry="9" fill="#000" opacity=".5"/>
<path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="${p.fin}" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="#000" stroke-opacity=".25" stroke-width="4" fill="none" stroke-linecap="round" transform="translate(3 2)"/>
<path d="${GP_BODY}" fill="${p.fin}"/>
<g clip-path="url(#gpcl-${p.id})">${p.et}
<rect x="-60" y="20" width="40" height="220" fill="url(#gpShine)" transform="skewX(-18)"/></g>
<path d="M160 48 L84 48 Q62 46 30 34" stroke="${p.rim}" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="${GP_BODY}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>
</svg>`;


// ---------- save ----------
function gpInit() {
  S.gpc = Object.assign({ v: 1, won: {}, beat: {}, tries: 0, rounds: 0, roundsWon: 0, wins: 0, fame: 0, pitcher: null, serve: null, inCup: 0, troph: [], seenPlq: {}, best: 0 }, S.gpc || {});
  return S.gpc;
}
gpInit();
function gpOn() { return GP_READY && featOn('camps'); }
function gpUnlocked() { return gpOn() && campsUnlocked() && campGradCount() >= 1; }
function gpArts() { return CART_IDS.filter(k => campPassed(k) && (S.camps.enr[CART[k].camp] || S.camps.grad[CART[k].camp])); }
function gpLvOpen(l) { const i = GP_LV.indexOf(l); return S.lvl >= l.lv && (i === 0 || !!S.gpc.won[GP_LV[i - 1].id]); }
function gpLvWhy(l) { const i = GP_LV.indexOf(l); if (i > 0 && !S.gpc.won[GP_LV[i - 1].id]) return `Win the ${GP_LV[i - 1].n} first`; if (S.lvl < l.lv) return `Opens at level ${l.lv}`; return ''; }
function gpPlaques() { return GP_PLQ.filter(p => p.has()); }
function gpPitchers() { return GP_PIT_IDS.filter(id => GP_PITCH[id].has()); }
function gpBonus() { const p = Math.min(15, gpPlaques().length * 5), f = Math.min(10, Math.floor((S.gpc.fame || 0) / 20)); return { plq: p, fame: f, all: p + f }; }
const gpWho = () => (S.settings && S.settings.name) || 'Our barista';
// new plaques and pitchers earned anywhere (cups served, camps, wins): announce once and add fame
function gpCheckNew(quiet) {
  if (!gpOn()) return []; const got = [];
  GP_PLQ.forEach(p => { if (p.has() && !S.gpc.seenPlq[p.id]) { S.gpc.seenPlq[p.id] = Date.now(); S.gpc.fame += 15; got.push(`${p.t.replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())} plaque`); } });
  GP_PIT_IDS.forEach(id => { if (GP_PITCH[id].has() && !S.gpc.seenPlq['pit-' + id]) { S.gpc.seenPlq['pit-' + id] = Date.now(); got.push(`${GP_PITCH[id].n} pitcher`); } });
  if (got.length) { save(); if (!quiet) toast(`New on your café wall: ${got.join(', ')}`, 'good'); }
  return got;
}
// the trophy pitcher in use on the latte art screen (null = your normal pitcher)
function gpPitcher() { if (!gpOn() || !S.gpc.pitcher) return null; const p = GP_PITCH[S.gpc.pitcher]; return p && p.has() ? p : null; }
// the latte cup you serve in (rim and handle colour on the latte art screen)
function gpCupLook() {
  const d = { body: '#fbf8f2', rim: '#d9cfbf', gold: false };
  if (!gpOn() || !S.gpc.serve) return d;
  if (S.gpc.serve === 'champ') return S.gpc.won.nat ? { body: '#1b1b1f', rim: '#d4a72c', gold: true } : d;
  if (String(S.gpc.serve).startsWith('star-')) { const k = S.gpc.serve.slice(5); return typeof starCups === 'function' && starCups().some(s => s.k === k) ? starCupLook(k) : d; }
  const c = CAMP[S.gpc.serve], t = c && S.camps.grad[c.id]; if (!t) return d;
  return { body: c.col, rim: t >= 3 ? '#d4a72c' : '#00000033', gold: t >= 3 };
}
// sparks behind the trophy pitcher's stream
function gpSparks(x, sx, sy, k, t) {
  const p = gpPitcher(); if (!p) return;
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + t * 3, r = (8 + ((t * 40 + i * 13) % 26)) * k; x.fillStyle = p.spark[i % 2]; x.globalAlpha = 0.55 + 0.4 * Math.sin(t * 7 + i); x.beginPath(); x.arc(sx + Math.cos(a) * r, sy - 6 * k + Math.sin(a) * r * 0.6, (1.4 + (i % 3)) * k, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
// tips: plaques (+5% each, up to +15%) and fame (+1% per 20, up to +10%) on every tip; count drinks served in a latte cup
function gpTip(g, c, tip) {
  if (!gpOn()) return 0; let extra = 0;
  if (S.gpc.serve && c.drink && c.drink.art && gpCupLook().body !== '#fbf8f2') S.gpc.inCup = (S.gpc.inCup || 0) + 1;
  const b = gpBonus(); if (b.all && tip > 0) { extra = Math.round(tip * b.all / 100); if (extra > 0) addGFloat(g.slot, 70, `+${extra} fame tip`, '#ffd76a', 13); }
  if ((S.stats.served || 0) % 50 === 0) gpCheckNew(false);
  return extra;
}
function gpSnap() { const c = S.gpc; return c ? { won: Object.keys(c.won), beat: Object.keys(c.beat), tries: c.tries, wins: c.wins, rounds: c.rounds, roundsWon: c.roundsWon, fame: c.fame, pitcher: c.pitcher, serve: c.serve, inCup: c.inCup, plaques: gpPlaques().map(p => p.id) } : null; }

// ---------- a match ----------
const gpRand = () => Math.random();
function gpRivalFor(l) { return l.rivals.find(k => !S.gpc.beat[k]) || l.rivals[S.gpc.tries % l.rivals.length]; }
function gpEnter(id) {
  const l = GPL[id]; if (!gpUnlocked() || !gpLvOpen(l) || featInShift()) return;
  if (!gpArts().length) { toast('Pass a camp art test first: the cup uses your camp arts.'); return; }
  if (S.coins < l.fee) { toast(`You need ${l.fee} coins to enter.`); return; }
  S.coins -= l.fee; S.gpc.tries++; save(); updateTop(); if (SFX.play) SFX.play('register');
  const M = { lv: id, rival: gpRivalFor(l), round: 1, w: 0, l: 0, log: [] };
  gpRoundIntro(M);
}
function gpRoundIntro(M) {
  const l = GPL[M.lv], r = GPR[M.rival], arts = gpArts(), n = M.round;
  const head = `<div class="gpVs"><div><span class="gpMe">You</span><b>You</b><span>${M.w} won</span></div><span class="gpVsMid">Round ${n} of 3</span><div>${campFace(r.k)}<b>${r.n.split(' ')[0]}</b><span>${M.l} won</span></div></div>`;
  if (n === 1) {
    M.set = M.set || arts[Math.floor(gpRand() * arts.length)];
    openSheet(`<div class="gpRound"><span class="k">${l.n.toUpperCase()} · ROUND 1 · SET ART</span>${head}
      <div class="cpCoach">${campFace(r.k)}<p>“${r.q}”</p></div>
      <p>The judges name an art you've learned. Pour it once. ${r.n.split(' ')[0]} pours it too.</p>
      <div class="gpSet">${campIcon(M.set, 'cpIco')}<b>${CART[M.set].n}</b></div>
      <button class="big" id="gpGo">Pour the ${CART[M.set].n.toLowerCase()}</button></div>`, true);
    $('gpGo').onclick = () => gpPour(M, M.set);
    return;
  }
  const pick = arts.map(k => `<button class="gpPick" data-gp="${k}">${campIcon(k, 'cpMini')}<span><b>${CART[k].n}</b><small>${CART[k].diff}${GP_DIFF[CART[k].diff] ? ` · +${GP_DIFF[CART[k].diff]} bonus` : ''} · best ${S.camps.best[k] || 0}%</small></span></button>`).join('');
  openSheet(`<div class="gpRound"><span class="k">${l.n.toUpperCase()} · ROUND ${n} · ${GP_ROUNDS[n].toUpperCase()}</span>${head}
    <p>${n === 2 ? 'Pick your best art. Harder arts get a small bonus from the judges.' : 'Pick one art and pour it twice. The judges score how alike your two cups are.'}</p>
    <div class="gpPicks">${pick}</div></div>`, true);
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { if (n === 3) M.mirror = { k: b.dataset.gp, s: [] }; gpPour(M, b.dataset.gp); });
}
function gpPour(M, k) { M.k = k; campPour(k, { cup: M, k }); }
function gpBarsFor(s, pace) { const j = () => (gpRand() - 0.5) * 12; return [s * 100 + j(), s * 100 + j(), s * 100 + j(), 62 + s * 34 + j(), pace].map(v => Math.round(clamp(v, 20, 100))); }
function gpRivalPour(M) {
  const l = GPL[M.lv], r = GPR[M.rival], n = M.round, k = n === 1 ? M.set : n === 3 ? M.mirror.k : r.sig;
  let s = clamp(l.skill + (gpRand() - 0.5) * 0.16, 0.3, 0.99);
  if (n === 3) { const s2 = clamp(l.skill + (gpRand() - 0.5) * 0.16, 0.3, 0.99); s = (s + s2) / 2 - Math.abs(s - s2) * 0.5; }
  const bars = gpBarsFor(s, Math.round(clamp(60 + l.skill * 38 + (gpRand() - 0.5) * 10, 30, 100)));
  const bonus = n === 2 ? GP_DIFF[CART[k].diff] || 0 : 0;
  return { k, s, bars, bonus, tot: bars.reduce((a, b) => a + b, 0) + bonus };
}
function gpMine(M, s, dur) {
  const d = CART[M.k], par = d.moves.length * 2.5 + 5, base = dur ? clamp(100 - Math.max(0, dur - par) * 4, 40, 100) : 60 + s * 35;
  const pace = Math.round(clamp(base + (S.gpc.beat.jun ? 6 : 0), 20, 100)), bars = gpBarsFor(s, pace), bonus = M.round === 2 ? GP_DIFF[d.diff] || 0 : 0;
  return { k: M.k, s, bars, bonus, tot: bars.reduce((a, b) => a + b, 0) + bonus };
}
// called from campResult (camps.js) when a cup pour finishes
function gpPoured(M, res, el) {
  const a = art, dur = a && a.camp ? a.camp.t : 0, s0 = res.art ? res.score : res.score * 0.5;
  const pic = `<div class="cpPic">${campSvg(CART[res.pattern].paint(res.res), true)}</div>`;
  if (M.round === 3 && M.mirror && M.mirror.s.length === 0) {
    M.mirror.s.push(s0); M.mirror.dur = dur;
    el.innerHTML = `<div class="artCard">${pic}<h2>First cup ${Math.round(s0 * 100)}%</h2><p>${res.why}</p><p class="note">Now pour its twin. The judges score how alike they are.</p><button class="big" id="gpTwin">Pour the second cup</button></div>`;
    $('gpTwin').onclick = () => gpPour(M, M.mirror.k); return;
  }
  let s = s0;
  if (M.round === 3 && M.mirror) { const s1 = M.mirror.s[0]; s = clamp((s1 + s0) / 2 - Math.abs(s1 - s0) * 0.5, 0.05, 1); }
  const me = gpMine(M, s, M.round === 3 && M.mirror ? (M.mirror.dur + dur) / 2 : dur), rv = gpRivalPour(M), won = me.tot >= rv.tot, r = GPR[M.rival];
  if (won) M.w++; else M.l++; M.log.push({ me, rv, won });
  S.gpc.rounds++; if (won) S.gpc.roundsWon++; save();
  const done = M.w >= 2 || M.l >= 2 || M.round >= 3;
  const rows = GP_BARS.map((b, i) => `<tr><td>${b}</td><td class="${me.bars[i] >= rv.bars[i] ? 'win' : ''}">${me.bars[i]}</td><td class="${rv.bars[i] > me.bars[i] ? 'win' : ''}">${rv.bars[i]}</td></tr>`).join('') + (me.bonus || rv.bonus ? `<tr><td>Art bonus</td><td>${me.bonus}</td><td>${rv.bonus}</td></tr>` : '');
  el.innerHTML = `<div class="artCard gpCard"><span class="k">ROUND ${M.round} · ${GP_ROUNDS[M.round].toUpperCase()}</span>
    <div class="gpSide"><figure>${pic}<figcaption>You · ${CART[me.k].n}</figcaption></figure><figure><div class="cpPic">${campSvg(CART[rv.k].paint(campPerfect(rv.k)), true)}</div><figcaption>${r.n.split(' ')[0]} · ${CART[rv.k].n}</figcaption></figure></div>
    <table class="gpJudge"><tr><th>Judges' card</th><th>You</th><th>${r.n.split(' ')[0]}</th></tr>${rows}<tr class="tot"><td>Total</td><td>${me.tot}</td><td>${rv.tot}</td></tr></table>
    <h2>${won ? 'You take the round' : `${r.n.split(' ')[0]} takes the round`}</h2><p class="note">Rounds: you ${M.w}, ${r.n.split(' ')[0]} ${M.l}.${M.round === 3 && M.mirror ? ` Your two cups: ${Math.round(M.mirror.s[0] * 100)}% and ${Math.round(s0 * 100)}%.` : ''}</p>
    <button class="big" id="gpNext">${done ? 'See the result' : `Round ${M.round + 1}: ${GP_ROUNDS[M.round + 1]}`}</button></div>`;
  if (SFX.play) SFX.play(won ? 'ding' : 'glass');
  $('gpNext').onclick = () => { campCloseBox(); if (done) gpFinish(M); else { M.round++; gpRoundIntro(M); } };
}
function gpFinish(M) {
  const l = GPL[M.lv], r = GPR[M.rival], won = M.w >= 2, first = won && !S.gpc.won[l.id], newRival = won && !S.gpc.beat[r.k];
  let coins = 0, fame = 2, gift = '';
  if (won) {
    coins = first ? l.win : Math.round(l.win / 2); fame = first ? l.fame : Math.max(3, Math.round(l.fame / 5));
    S.gpc.wins++; if (first) { S.gpc.won[l.id] = Date.now(); S.gpc.troph.push({ lv: l.id, at: Date.now(), rival: r.k }); }
    if (newRival) { S.gpc.beat[r.k] = Date.now(); gift = gpGift(r.k); }
    if (featOn('farms') && typeof farmPartners === 'function') { try { farmPartners().forEach(f => { S.farm.partners[f.id].pts = (S.farm.partners[f.id].pts || 0) + (first ? 3 : 1); }); } catch (e) {} }
  }
  S.coins += coins; S.gpc.fame += fame; save(); updateTop(); const extra = gpCheckNew(true); if (typeof bcStatsSync === 'function') bcStatsSync();
  if (SFX.play) SFX.play(won ? 'fanfare' : 'swoosh');
  const weak = !won && M.log.length ? GP_BARS[M.log.map(x => x.me.bars).reduce((acc, b) => acc.map((v, i) => v + b[i]), [0, 0, 0, 0, 0]).reduce((bi, v, i, arr) => v < arr[bi] ? i : bi, 0)] : '';
  openSheet(`<div class="gpRes ${won ? 'won' : ''}"><span class="k">${l.n.toUpperCase()}</span>
    ${won ? gpTrophySVG(l, 120) : campFace(r.k, 'gpBig')}
    <h2>${won ? (first ? `${l.trophy} trophy! You won the ${l.n}` : `You won the ${l.n} again`) : `${r.n} wins this time`}</h2>
    <div class="cpCoach">${campFace(r.k)}<p>“${won ? r.win : r.lose}”</p></div>
    ${won ? `<p><b>+${coins.toLocaleString()} coins</b> and <b>+${fame} fame</b>.${first && l.plaque ? ' A new plaque goes up on your café wall.' : ''}</p>` : `<p class="note">You still get +${fame} fame for entering. Rivals give advice: work on your ${weak.toLowerCase()} and drill your arts at camp.</p>`}
    ${gift ? `<div class="gpGift"><b>${r.n.split(' ')[0]}'s gift</b><p>${gift}</p></div>` : ''}
    ${extra.length ? `<p class="note">New on your café wall: ${extra.join(', ')}.</p>` : ''}
    <button class="big" id="gpBackCup">${won && first && l.id !== 'nat' ? `See the ${GP_LV[GP_LV.indexOf(l) + 1].n}` : 'Back to the cup'}</button><button class="ghost wide" id="gpWall">See your café wall</button></div>`, true);
  $('gpBackCup').onclick = () => { gpTab = 'cup'; openCup(); };
  $('gpWall').onclick = () => { gpTab = 'wall'; openCup(); };
}
function gpGift(k) {
  const r = GPR[k];
  if (k === 'mika') { let bag = false; try { if (featOn('farms') && S.farm && S.farm.partners && S.farm.partners.baraco) { addBag('baraco', BAG_G); farmRec('baraco'); bag = true; } } catch (e) {} if (!bag) S.coins += 300; return bag ? 'Baraco Hill sent a free 500 g bag of Barako to your pantry.' : 'Baraco Hill sent 300 coins, until you partner with a farm.'; }
  if (k === 'paolo') { S.coins += 1000; return 'Brevora sponsors you: +1,000 coins.'; }
  if (k === 'teo') { S.gpc.pitcher = S.gpc.pitcher || 'ember'; return 'The Ember Dragon trophy pitcher is yours, and it\'s in your hand on the latte art screen.'; }
  return r.gift;
}

// ---------- screens ----------
let gpTab = 'cup';
function gpTabs(on) { return `<div class="tabs">${[['cup', 'The cup'], ['rivals', 'Rivals'], ['wall', 'Café wall'], ['stars', 'Star guests']].map(([k, n]) => `<button class="tab${on === k ? ' on' : ''}" data-gtab="${k}">${n}</button>`).join('')}</div>`; }
function gpBindTabs() { document.querySelectorAll('[data-gtab]').forEach(b => b.onclick = () => { gpTab = b.dataset.gtab; openCup(); }); }
function gpFameBar() { const b = gpBonus(); return `<div class="gpFame"><b>${(S.gpc.fame || 0).toLocaleString()}</b><span>Fame</span><small>+${b.all}% on every tip (plaques +${b.plq}%, fame +${b.fame}%)</small></div>`; }
function openCup() {
  if (!gpOn()) { openHome(); return; }
  if (!campsUnlocked()) return openCampsLocked();
  if (!gpUnlocked()) {
    openSheet(`<h2>Golden Pitcher Cup</h2><div class="cpGate"><span class="k">LATTE ART COMPETITION</span><p>Pour against six rival baristas in four cup levels for trophies, plaques and trophy pitchers.</p>
      <p>The cup opens once you graduate from your first barista camp. You compete with the arts you learn at camp.</p><button class="big" id="gpCamps">Go to the camps</button></div>`, false);
    $('gpCamps').onclick = () => { campTab = 'camps'; openCamps(); }; return;
  }
  gpCheckNew(true);
  if (gpTab === 'rivals') return openCupRivals();
  if (gpTab === 'wall') return openCafeWall();
  if (gpTab === 'stars' && typeof openStars === 'function') return openStars();
  const run = featInShift();
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('cup')}${gpFameBar()}
    <p class="note">Three rounds against a rival: a set art, a free pour and a mirror pair. Win 2 of 3 to take the level. You pour your camp arts.</p>
    <div class="gpLvls">${GP_LV.map(l => { const open = gpLvOpen(l), won = S.gpc.won[l.id], r = GPR[gpRivalFor(l)];
      return `<div class="gpLv ${won ? 'won' : ''} ${open ? '' : 'off'}" style="--tc:${l.col}">${gpTrophySVG(l, 54, !won)}<div class="gpLvT"><b>${l.n}</b>
        <small>${open ? `Rival: ${r.n} · ${l.fee} coins to enter` : gpLvWhy(l)}</small><small>Win: ${l.trophy} trophy${l.plaque ? ', plaque' : ''}, ${l.win.toLocaleString()} coins, +${l.fame} fame${l.id === 'nat' ? ', Ember Dragon pitcher' : ''}</small>
        ${open ? `<button class="${won ? 'ghost' : 'warm'}" data-gpe="${l.id}" ${run || S.coins < l.fee ? 'disabled' : ''}>${won ? 'Enter again' : 'Enter'}</button>` : ''}</div></div>`; }).join('')}</div>
    ${run ? '<p class="note">The cup opens between shifts.</p>' : ''}`, false);
  gpBindTabs();
  document.querySelectorAll('[data-gpe]').forEach(b => b.onclick = () => gpEnter(b.dataset.gpe));
}
function openCupRivals() {
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('rivals')}<p class="note">Six rival baristas. Beat each one once to get their recommendation or gift.</p>
    <div class="gpRivals">${GP_RIV.map(r => { const lv = GP_LV.find(l => l.rivals.includes(r.k)), b = S.gpc.beat[r.k];
      return `<div class="gpRiv ${b ? 'won' : ''}">${campFace(r.k)}<div><span class="k">${lv.n.toUpperCase()}</span><b>${r.n}</b><small>${r.city} · signature ${CART[r.sig].n.toLowerCase()}</small><q>${r.q}</q>
        <p class="note">${b ? `✓ Beaten. ${r.gift}` : `Beat ${r.n.split(' ')[0]}: ${r.gift}`}</p></div></div>`; }).join('')}</div>`, false);
  gpBindTabs();
}
function gpTrophySVG(l, w, dim) {
  const id = 'gpt' + l.id + (dim ? 'd' : ''), c = l.col;
  return `<svg class="gpTro${dim ? ' dim' : ''}" viewBox="0 0 80 100" width="${w}" aria-label="${l.trophy} trophy"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".35" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs>
    <path d="M18 14 h44 v10 q0 26 -22 30 q-22 -4 -22 -30z" fill="${c}"/><path d="M18 14 h44 v10 q0 26 -22 30 q-22 -4 -22 -30z" fill="url(#${id})"/>
    <path d="M18 20 q-14 0 -12 12 q2 10 16 12" stroke="${c}" stroke-width="4" fill="none"/><path d="M62 20 q14 0 12 12 q-2 10 -16 12" stroke="${c}" stroke-width="4" fill="none"/>
    <rect x="35" y="54" width="10" height="16" fill="${c}"/><rect x="24" y="70" width="32" height="8" rx="2" fill="${c}"/><rect x="18" y="78" width="44" height="14" rx="3" fill="#3a2418"/><rect x="26" y="82" width="28" height="6" rx="1" fill="${c}" opacity=".8"/>
    ${l.id === 'nat' ? `<g transform="translate(40 32) scale(1.2)">${gpPitcherIcon('#7a4a10')}</g>` : `<text x="40" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#3a2418" font-family="system-ui">${l.trophy[0]}</text>`}</svg>`;
}
function openCafeWall() {
  const yr = new Date().getFullYear(), plq = GP_PLQ.map(p => p.has() ? `<figure>${gpPlaqueSVG(Object.assign({ who: gpWho(), yr }, p))}<figcaption><b>${p.t.replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())}</b></figcaption></figure>`
    : `<figure class="cpLock"><span>?</span><figcaption>${p.how}${p.need ? ` · ${Math.min(...p.need()).toLocaleString()} of ${p.need()[1].toLocaleString()}` : ''}</figcaption></figure>`).join('');
  const cups = [...CAMPS.map(c => ({ id: c.id, n: c.n, t: S.camps.grad[c.id], svg: S.camps.grad[c.id] ? campCup(c, S.camps.grad[c.id] >= 3) : '' })),
    { id: 'champ', n: 'Champion cup', t: S.gpc.won.nat ? 3 : 0, svg: S.gpc.won.nat ? campCup({ id: 'champx', col: '#1b1b1f', arts: ['crown'] }, true) : '', how: 'Win the National final' },
    ...(typeof STARS !== 'undefined' ? STARS.map(st => { const has = starCups().some(s => s.k === st.k); return { id: 'star-' + st.k, n: `${st.n.split(' ')[0]}'s signed cup`, t: has ? 3 : 0, svg: has ? campCup({ id: 'st' + st.k, col: st.col, arts: ['heartin'] }, true) : '', how: `Three 5-star visits from ${st.n.split(' ')[0]}` }; }) : [])];
  const pits = GP_PIT_IDS.map(id => { const p = GP_PITCH[id], has = p.has(), use = S.gpc.pitcher === id;
    return `<figure class="${has ? '' : 'cpLock'} ${use ? 'gpUse' : ''}">${has ? gpPitcherSVG(GP_PIT0.find(x => x.id === id)) : '<span>?</span>'}<figcaption><b>${p.n}</b><br><small>${has ? p.trail : p.how}${!has && p.need ? ` · ${Math.min(...p.need()).toLocaleString()} of ${p.need()[1].toLocaleString()}` : ''}</small>${has ? `<button class="${use ? 'warm' : 'ghost'}" data-gpp="${id}">${use ? 'In your hand' : 'Pour with it'}</button>` : ''}</figcaption></figure>`; }).join('');
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('wall')}${gpFameBar()}${GP_DEFS}
    <h3>Trophies</h3><div class="gpShelf">${GP_LV.map(l => `<figure>${gpTrophySVG(l, 64, !S.gpc.won[l.id])}<figcaption>${S.gpc.won[l.id] ? l.n : '?'}</figcaption></figure>`).join('')}</div>
    <h3>Plaques</h3><p class="note">Every plaque on your wall adds 5% to your tips, up to 15%.</p><div class="gpPlaques">${plq}</div>
    <h3>Latte cups</h3><p class="note">Pick the cup you serve in. Guests see it, and it shows on the latte art screen.</p>
    <div class="cpCups">${cups.map(c => c.t ? `<figure class="${S.gpc.serve === c.id ? 'gpUse' : ''}">${c.svg}<figcaption>${c.n}<button class="${S.gpc.serve === c.id ? 'warm' : 'ghost'}" data-gps="${c.id}">${S.gpc.serve === c.id ? 'Serving in it' : 'Serve in it'}</button></figcaption></figure>` : `<figure class="cpLock"><span>?</span><figcaption>${c.how || c.n}</figcaption></figure>`).join('')}</div>
    ${S.gpc.serve ? '<button class="ghost wide" id="gpPlain">Serve in plain white cups</button>' : ''}
    <h3>Trophy pitchers</h3><p class="note">You win these, you can't buy them. Each pours like your best pitcher and leaves its own sparks.</p><div class="gpPits">${pits}</div>
    ${S.gpc.pitcher ? '<button class="ghost wide" id="gpPitOff">Use my normal pitcher</button>' : ''}`, false);
  gpBindTabs();
  document.querySelectorAll('[data-gps]').forEach(b => b.onclick = () => { S.gpc.serve = b.dataset.gps; save(); openCafeWall(); });
  document.querySelectorAll('[data-gpp]').forEach(b => b.onclick = () => { S.gpc.pitcher = b.dataset.gpp; save(); openCafeWall(); });
  if ($('gpPlain')) $('gpPlain').onclick = () => { S.gpc.serve = null; save(); openCafeWall(); };
  if ($('gpPitOff')) $('gpPitOff').onclick = () => { S.gpc.pitcher = null; save(); openCafeWall(); };
}
// a small card on the café home
function gpHome() {
  if (!gpOn() || !S.tutDone || !campsUnlocked()) return '';
  const next = GP_LV.find(l => !S.gpc.won[l.id]);
  return `<button class="cpHome gpHomeBtn" id="gpHomeBtn">${gpTrophySVG(next || GP_LV[3], 40, !!next && !S.gpc.won.brgy)}<span><b>Golden Pitcher Cup</b><small>${!gpUnlocked() ? 'Graduate from a camp to compete' : next ? `${gpLvOpen(next) ? 'Next' : 'Coming up'}: ${next.n} · fame ${S.gpc.fame}` : `Champion · fame ${S.gpc.fame}`}</small></span></button>`;
}
function gpBindHome() { const b = $('gpHomeBtn'); if (b) b.onclick = () => { gpTab = 'cup'; openCup(); }; }

// ---------- Barista Journey: two more stages (only with the early access) ----------
Object.assign(JM, {
  gpEnter: n => [S.gpc.tries || 0, n], gpRound: n => [S.gpc.roundsWon || 0, n], gpWon: id => [S.gpc.won[id] ? 1 : 0, 1],
  gpInCup: n => [S.gpc.inCup || 0, n], gpFame: n => [S.gpc.fame || 0, n]
});
if (featOn('camps')) {
  const n0 = JN.length, lv0 = JN[n0 - 1].lv;
  JN.push(
    { n: n0 + 1, name: 'Cup debut', lv: lv0 + 1, chest: 600, m: [['g1a', 'Enter the Golden Pitcher Cup', 80, 40, 'cup', 'gpEnter', 1], ['g1b', 'Win a cup round', 100, 50, 'cup', 'gpRound', 1], ['g1c', 'Win the Barangay Cup', 150, 70, 'cup', 'gpWon', 'brgy']],
      u: [{ k: 'rank', t: 'Cup competitor' }] },
    { n: n0 + 2, name: 'Plaque on the wall', lv: lv0 + 3, chest: 800, m: [['g2a', 'Win the City Cup', 200, 90, 'cup', 'gpWon', 'city'], ['g2b', 'Serve 30 latte art drinks in a latte cup', 120, 60, 'wall', 'gpInCup', 30], ['g2c', 'Reach 100 fame', 150, 70, 'cup', 'gpFame', 100]],
      u: [{ k: 'rank', t: 'Café of champions' }] }
  );
  if (S.jn && S.jn.stage === n0 && S.jn.cleared.includes(n0)) { S.jn.stage = n0 + 1; JN[n0].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
GP_READY = true;
document.querySelectorAll('[data-go="cup"]').forEach(b => { b.style.display = featOn('camps') ? '' : 'none'; });
function gpExpose() {
  Object.assign(window.__bc || (window.__bc = {}), { GP_LV, GP_RIV, GP_PLQ, GP_PITCH, gpInit, gpUnlocked, gpArts, gpLvOpen, gpEnter, gpRoundIntro, gpPoured, gpFinish, gpBonus, gpTip, gpCheckNew, gpPitcher, gpCupLook, gpSnap, gpPlaques, gpPitchers, openCup, openCafeWall, openCupRivals, gpHome, campOpen, campFee, GP_DEFS, GP_PIT0, gpPlaqueSVG, gpPitcherSVG, gpTrophySVG });
}
// ---------------- Star guests (phase 3 of the camps, early access 'camps') ----------------
// Invented celebrities (original characters, no look-alikes) walk in during a shift once your café has fame.
// You see their face and how they like their coffee. They rate your café in the café feed, beside invented rival
// cafés, and sign their photo card when you serve them well. Three 5-star visits earn their signed latte cup.
var STAR_READY = false;
const STAR_FAME = 25;                                               // fame needed before stars start to visit
const STARS = [
  { k: 'lia', n: 'Lia Santelices', kind: 'Café vlogger', like: 'Spanish latte, less sweet', col: '#e0607a', drink: 'spanish', mods: s => { s.pumps.condensed = 1; s.mods.push('Less sweet: 1 pump'); },
    about: 'Rates every café she visits on her channel.', rivals: [['Kapihan Uno', 4], ['Brew Lane', 3]],
    lines: { 5: 'Spanish latte, less sweet, exactly the way I asked. Better than Kapihan Uno down the street. Signed!', 4: 'Really good, just a little off from how I take it. I\'ll be back.', 3: 'It was okay. Kapihan Uno still wins for me.', 1: 'Not what I ordered. Not going on my channel.' } },
  { k: 'marco', n: 'Marco Villaflor', kind: 'Teleserye actor', like: 'Caffè latte, oat milk, latte art on top', col: '#2a1a12', drink: 'latte', mods: s => { s.milkType = 'oat'; s.mods.push('Oat milk'); },
    art: true, about: 'Comes in between shoots and brings a crowd.', rivals: [['Tasa Corner', 4], ['Kapihan Uno', 3]],
    lines: { 5: 'Oat latte with art like that? My whole crew is coming tomorrow. Signed!', 4: 'Great latte. The art could be sharper, but I loved it.', 3: 'Fine for a quick one between takes.', 1: 'I waited for that? My manager won\'t be happy.' } },
  { k: 'tinay', n: 'DJ Tinay Arceo', kind: 'Morning radio host', like: 'Double espresso, fast', col: '#0e9f8e', drink: 'espresso', mods: s => { s.mods.push('In a hurry, on air in 10'); }, fast: true,
    about: 'Shouts out the best café of the week on air.', rivals: [['Brew Lane', 4], ['Tasa Corner', 2]],
    lines: { 5: 'Fast and perfect! You\'re my café of the week on air tomorrow. Signed!', 4: 'Quick and tasty. Almost shout-out worthy.', 3: 'Okay, but Brew Lane pulls a better shot.', 1: 'I was late for my show. No shout-out today.' } },
  { k: 'bong', n: 'Chef Bong Lazaro', kind: 'TV cooking host', like: 'Long black, no sugar', col: '#7a4a2a', drink: 'longblack', mods: s => { s.mods.push('No sugar, judge mode on'); },
    about: 'Judges your beans as hard as your art.', rivals: [['Tasa Corner', 3], ['Kapihan Uno', 3]],
    lines: { 5: 'Clean, bold, balanced. This is how a long black should taste. Signed!', 4: 'Good extraction. Your water order needs care, but well done.', 3: 'Drinkable. Tasa Corner is about the same.', 1: 'Sour and thin. I\'d send that back on my show.' } }
];
const STAR = Object.fromEntries(STARS.map(s => [s.k, s]));
function starInit() { S.stars = Object.assign({ v: 1, visits: {}, five: {}, signed: {}, signedAt: {}, feed: [], busy: false, served: 0 }, S.stars || {}); return S.stars; }
starInit();
function starOn() { return STAR_READY && featOn('camps') && typeof gpOn === 'function' && gpOn(); }
function starEligible() { return STARS.filter(s => typeof DRINK !== 'undefined' && DRINK[s.drink] && DRINK[s.drink].lvl <= S.lvl); }
function starSigned() { return STARS.filter(s => S.stars.signed[s.k]); }
function starCups() { return STARS.filter(s => (S.stars.five[s.k] || 0) >= 3); }

// ---------- a visit ----------
function starShiftStart() {
  G.star = null; G.starRoll = null; G.busy = false;
  if (!starOn()) return;
  if (S.stars.busy) { G.busy = true; S.stars.busy = false; save(); }      // a signature last shift: a busier café this shift
  const fame = (S.gpc && S.gpc.fame) || 0; if (fame < STAR_FAME || !starEligible().length) return;
  const p = Math.min(0.6, 0.25 + fame / 400) + (G.busy ? 0.15 : 0);
  if (Math.random() < p) G.starRoll = 0.25 + Math.random() * 0.35;           // when in the shift the star walks in
}
function starTick() {
  if (!starOn() || G.star || G.starRoll == null || !G.running || G.practice || G.tutorial) return;
  if (G.t < G.dur * G.starRoll || G.t >= G.dur * 0.9) return;
  const here = G.guests.filter(g => g.state !== 'leaving').length; if (here >= capacity()) return;
  starArrive();
}
function starPick() { const el = starEligible(), fresh = el.filter(s => !S.stars.signed[s.k]); return pick(fresh.length ? fresh : el); }
function starSpec(st) {
  const s = specFor(DRINK[st.drink], S.lvl, false); st.mods(s);
  if (st.art && s.artOk) { const cp = typeof campOrderArts === 'function' ? campOrderArts() : [], pats = Object.keys(LATTE_ART).filter(k => k !== 'free' && LATTE_ART[k].lvl <= S.lvl);
    s.art = cp.includes('swan') ? 'swan' : cp.length ? pick(cp) : pick(pats); s.mods.push(`${LATTE_ART[s.art].name} art please`); }
  return s;
}
function starArrive(k) {
  const st = k ? STAR[k] : starPick(); if (!st) return null;
  const g = spawnGuest(starSpec(st), { name: st.n }); g.star = st.k; g.type = 'regular';
  g.maxP = g.patience = g.maxP * (st.fast ? 0.9 : 1.3);
  G.star = st.k; S.stars.visits[st.k] = (S.stars.visits[st.k] || 0) + 1; save();
  if (SFX.play) SFX.play('fanfare'); toast(`★ ${st.n} just walked in! ${st.like}.`, 'good');
  return g;
}
// called from serveCup (logic.js) after the drink is judged; returns the extra tip
function starServed(g, ev, c, tip) {
  if (!g || !g.star || !starOn()) return 0; const st = STAR[g.star], stars = ev.stars;
  S.stars.served++; let fame = stars >= 5 ? 20 : stars >= 4 ? 10 : stars >= 3 ? 3 : 0, signed = false, cup = false;
  if (stars >= 4) { signed = !S.stars.signed[st.k]; S.stars.signed[st.k] = (S.stars.signed[st.k] || 0) + 1; if (signed) S.stars.signedAt[st.k] = Date.now(); S.stars.busy = true; }
  if (stars >= 5) { S.stars.five[st.k] = (S.stars.five[st.k] || 0) + 1; cup = S.stars.five[st.k] === 3; }
  S.gpc.fame = (S.gpc.fame || 0) + fame;
  starFeed(st, stars);
  const extra = Math.round(Math.max(tip, 4) * (stars >= 5 ? 2 : stars >= 4 ? 1 : 0));
  if (extra) addGFloat(g.slot, 76, `+${extra} star tip`, '#ffd76a', 14);
  G.starDone = { k: st.k, stars, signed, cup, fame };
  setTimeout(() => toast(stars >= 4 ? `${st.n} rated you ${'★'.repeat(stars)}${signed ? ' and signed your autograph book!' : ''}${cup ? ' You earned their signed latte cup!' : ''}` : `${st.n} rated you ${'★'.repeat(Math.max(1, stars))}. ${STAR[st.k].lines[Math.max(1, Math.min(3, stars))]}`, stars >= 4 ? 'good' : 'warn'), 600);
  if (typeof bcStatsSync === 'function') try { bcStatsSync(); } catch (e) {}
  return extra;
}
function starWalkout(g) { if (!g || !g.star || !starOn()) return; const st = STAR[g.star]; starFeed(st, 1); G.starDone = { k: st.k, stars: 1, left: true }; save(); }
function starFeed(st, stars) {
  const line = st.lines[stars >= 5 ? 5 : stars >= 4 ? 4 : stars >= 3 ? 3 : 1];
  S.stars.feed.unshift({ k: st.k, stars: Math.max(1, stars), line, at: Date.now() }); S.stars.feed = S.stars.feed.slice(0, 30);
}
function starSummary() {
  const d = G.starDone; if (!starOn() || !d) return ''; const st = STAR[d.k];
  return `<div class="stSum"><img src="${CAMP_IMG}${st.k}.jpg" alt=""><div><b>${st.n} ${d.left ? 'left without a coffee' : `rated you ${'★'.repeat(d.stars)}`}</b><small>${d.left ? 'Star guests wait a little longer, but not forever.' : st.lines[d.stars >= 5 ? 5 : d.stars >= 4 ? 4 : d.stars >= 3 ? 3 : 1]}</small>${d.signed ? '<small>New signature in your autograph book. Next shift will be busier.</small>' : ''}${d.cup ? `<small>You earned ${st.n.split(' ')[0]}'s signed latte cup.</small>` : ''}<button class="stOpen" data-go="stars">${d.signed ? 'Open the autograph book' : 'See the review'}</button></div></div>`;
}
// the star in the guest strip: their portrait instead of a drawn guest
function starFace(g, GH) {
  const id = 'stc' + g.id, cy = GH - 22;
  return `<defs><clipPath id="${id}"><circle cx="0" cy="${cy}" r="19"/></clipPath></defs><circle cx="0" cy="${cy}" r="21" fill="#ffd76a"/>
    <image href="${CAMP_IMG}${g.star}.jpg" x="-19" y="${cy - 19}" width="38" height="38" clip-path="url(#${id})" preserveAspectRatio="xMidYMin slice"/>
    <circle cx="15" cy="${cy - 15}" r="7" fill="#ffd76a" stroke="#3a2116" stroke-width="1"/><text x="15" y="${cy - 11.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">★</text>`;
}
// the signed latte cup of a star, served in from the café wall
function starCupLook(k) { const st = STAR[k]; return st ? { body: '#fbf4ea', rim: st.col, gold: true } : null; }

// ---------- screens ----------
function starCard(st) {
  const sg = S.stars.signed[st.k], dt = sg ? new Date(S.stars.signedAt[st.k] || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
  return `<div class="sgCard ${sg ? '' : 'stLock'}" style="--sc:${st.col}"><img src="${CAMP_IMG}${st.k}.jpg" alt="${st.n}"><div class="sgCardT"><span class="k">${st.kind.toUpperCase()}</span><b>${st.n}</b>
    <small><b>Likes:</b> ${st.like}</small><small>${st.about}</small>
    ${sg ? `<div class="stSign">${st.n.split(' ').slice(-2).join(' ')}</div><small>Signed ${dt} · ${S.stars.five[st.k] || 0} of 3 five-star visits${(S.stars.five[st.k] || 0) >= 3 ? ' · signed cup earned' : ''}</small>` : `<small>${S.stars.visits[st.k] ? `Visited ${S.stars.visits[st.k]}× · serve 4 stars or better to get the signature` : 'Not visited yet'}</small>`}</div></div>`;
}
// how long ago a review was posted
function starAgo(t) { const m = Math.max(0, Math.round((Date.now() - (t || Date.now())) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
// The star guests page. solo = its own page (café hub tile, shift summary, Journey); otherwise the Star guests tab of the cup.
function openStars(solo) {
  const fame = (S.gpc && S.gpc.fame) || 0, feed = S.stars.feed || [], sg = starSigned(), seen = STARS.filter(s => S.stars.visits[s.k]).length;
  const intro = fame < STAR_FAME && !seen
    ? `Star guests start visiting once your café has ${STAR_FAME} fame. You have ${fame}. Win Golden Pitcher Cup rounds and earn plaques to get there.`
    : `${seen ? `${seen} of ${STARS.length} stars have visited, ${sg.length} signed. ` : 'No star has visited yet. '}A star can walk in during any shift, with their face in the line. Serve them 4 stars or better for a signature, and three 5-star visits for their signed latte cup.`;
  const head = solo ? `<h2>Star guests</h2>` : `<h2>Golden Pitcher Cup</h2>${gpTabs('stars')}`;
  openSheet(`${head}<p class="note">${intro}</p>
    <h3>Autograph book · ${sg.length} of ${STARS.length}</h3><div class="stBook">${STARS.map(starCard).join('')}</div>
    <h3>Café feed · ${feed.length} review${feed.length === 1 ? '' : 's'}</h3><div class="stFeed">${feed.length ? feed.map(f => { const st = STAR[f.k]; if (!st) return ''; return `<div class="stPost"><img src="${CAMP_IMG}${f.k}.jpg" alt=""><div><b>${st.n}</b> rated your café <span class="stSt">${'★'.repeat(f.stars)}${'☆'.repeat(5 - f.stars)}</span> <small>${starAgo(f.at)}</small><p>“${f.line}”</p>
      <small>${st.n.split(' ')[0]} also rated ${st.rivals.map(([n, r]) => `${n} ${'★'.repeat(r)}`).join(' · ')}</small></div></div>`; }).join('') : '<p class="note">No star reviews yet. When a star guest drinks your coffee, their rating and what they said about your café show here.</p>'}</div>
    ${solo ? '<button class="big ghost" data-go="cup">Golden Pitcher Cup</button>' : ''}`, false);
  if (!solo) gpBindTabs();
}
// the face on the café hub tile: the latest star who signed, else the first star
function starTileArt() { const sg = starSigned(), k = (sg.length ? sg[sg.length - 1] : STARS[0]).k; return `<img class="nvFace" src="${CAMP_IMG}${k}.jpg" alt="">`; }
function starTileSub() { const f = (S.gpc && S.gpc.fame) || 0, r = (S.stars.feed || []).length, n = starSigned().length; return f < STAR_FAME && !r && !n ? `Visits start at ${STAR_FAME} fame` : `${n} of ${STARS.length} signed · ${r} review${r === 1 ? '' : 's'}`; }

// ---------- Barista Journey: one more stage (only with the early access) ----------
Object.assign(JM, { stServed: n => [S.stars.served || 0, n], stSigned: n => [starSigned().length, n], stFive: n => [Object.values(S.stars.five).reduce((a, b) => a + b, 0), n] });
if (featOn('camps')) {
  const n0 = JN.length, lv0 = JN[n0 - 1].lv;
  JN.push({ n: n0 + 1, name: 'Star treatment', lv: lv0 + 1, chest: 900, m: [['s1a', 'Serve a star guest', 120, 60, 'stars', 'stServed', 1], ['s1b', 'Get a star\u2019s signature', 160, 80, 'stars', 'stSigned', 1], ['s1c', 'Serve 3 five-star drinks to star guests', 200, 90, 'stars', 'stFive', 3]],
    u: [{ k: 'rank', t: 'Celebrity café' }] });
  if (S.jn && S.jn.stage === n0 && S.jn.cleared.includes(n0)) { S.jn.stage = n0 + 1; JN[n0].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
STAR_READY = true;
function starSnap() { const s = S.stars; return s ? { visits: Object.assign({}, s.visits), signed: Object.keys(s.signed), five: Object.assign({}, s.five), served: s.served || 0 } : null; }
function starExpose() { Object.assign(window.__bc || (window.__bc = {}), { STARS, starInit, starOn, starShiftStart, starTick, starArrive, starServed, starWalkout, starSummary, starFace, openStars, starTileSub, starTileArt, starSnap, starCups, starSigned }); }
// ---------------- Practice replays: play a cleared Journey stage again for points, practice stars and hidden gems ----------------
// A replay is a real shift on the same bar, with that stage's menu and guests. It never changes per-drink coins, XP,
// café rating, missions, daily quests or achievements, so old stages can't be farmed for progress.
// Coins come only from: the first time each practice star is earned on a stage, the first time each gem is found,
// and small practice tips on the first RP_PAID_DAY replays of each day.
const RP_PAID_DAY = 3, RP_TIP_SHARE = 0.5, RP_TIP_CAP = 40, RP_STAR_COINS = [0, 20, 30, 50], RP_GEM_COINS = 40, RP_ALL_GEMS = 300, RP_GOAL_PTS = 150, RP_CLEAN_PTS = 100;
function rpInit() { if (!S.rp || S.rp.v !== 1) S.rp = { v: 1, best: {}, stars: {}, goals: {}, gems: {}, played: {}, day: '', paid: 0, runs: 0, keeper: 0 }; }
rpInit();

// The menu of a stage: what the player had while working on it (level of the stage before).
const rpLv = n => n <= 1 ? 1 : jnStage(n - 1).lv;
const rpR = () => (G.res || {});
// Practice goals: [text, kind, ...args]. A run earns one practice star per goal met.
const RG = {
  served: n => R => [R.served, n], five: n => R => [R.five, n], shots: n => R => [R.perfShots, n], milks: n => R => [R.perfMilks, n],
  combo: n => R => [R.combos || 0, n], streak: n => R => [R.bestStreak, n], distinct: n => R => [Object.keys(R.drinks).length, n],
  drink: (id, n) => R => [R.drinks[id] || 0, n], art: (k, p) => R => [Math.round((R.art[k] || 0) * 100), p],
  clean: () => R => [R.done && !R.early && R.served > 0 && R.walkouts === 0 ? 1 : 0, 1]
};
const RP_GOALS = {
  1: [['Serve 5 guests', 'served', 5], ['Pull 3 perfect shots', 'shots', 3], ['Finish with no walkouts', 'clean']],
  2: [['Serve 2 macchiatos', 'drink', 'macchiato', 2], ['Serve 3 five-star drinks', 'five', 3], ['Pull 3 perfect shots', 'shots', 3]],
  3: [['Serve 2 cappuccinos', 'drink', 'cappuccino', 2], ['Finish with no walkouts', 'clean'], ['Hit a ×3 combo', 'combo', 3]],
  4: [['Serve 2 caffè lattes', 'drink', 'latte', 2], ['Pour a heart scoring 75%+ for a guest', 'art', 'heart', 75], ['Serve 4 five-star drinks', 'five', 4]],
  5: [['Pour a tulip scoring 60%+ for a guest', 'art', 'tulip', 60], ['Serve 8 guests', 'served', 8], ['Steam 3 perfect milks', 'milks', 3]],
  6: [['Serve 2 caffè mochas', 'drink', 'mocha', 2], ['Serve 3 five-star drinks in a row', 'streak', 3], ['Finish with no walkouts', 'clean']],
  7: [['Serve 2 iced lattes', 'drink', 'icedlatte', 2], ['Pull 6 perfect shots', 'shots', 6], ['Hit a ×3 combo', 'combo', 3]],
  8: [['Pour a rosetta scoring 50%+ for a guest', 'art', 'rosetta', 50], ['Serve a caramel macchiato', 'drink', 'caramelmac', 1], ['Finish with no walkouts', 'clean']],
  9: [['Serve 10 guests', 'served', 10], ['Serve a breve latte', 'drink', 'breve', 1], ['Hit a ×4 combo', 'combo', 4]],
  10: [['Serve 2 Spanish lattes', 'drink', 'spanish', 2], ['Finish with no walkouts', 'clean'], ['Serve 4 five-star drinks in a row', 'streak', 4]],
  11: [['Serve an affogato', 'drink', 'affogato', 1], ['Serve 6 different drinks', 'distinct', 6], ['Pour a rosetta scoring 80%+ for a guest', 'art', 'rosetta', 80]],
  12: [['Serve 12 guests', 'served', 12], ['Serve 5 five-star drinks in a row', 'streak', 5], ['Finish with no walkouts', 'clean']],
  13: [['Serve 14 guests', 'served', 14], ['Serve 8 five-star drinks', 'five', 8], ['Hit a ×5 combo', 'combo', 5]]
};
const RP_GOALS_LATE = [['Serve 12 guests', 'served', 12], ['Finish with no walkouts', 'clean'], ['Serve 4 five-star drinks in a row', 'streak', 4]];
const rpGoals = n => (RP_GOALS[n] || RP_GOALS_LATE).map((g, i) => ({ i, t: g[0], k: g[1], p: RG[g[1]](...g.slice(2)), a: g.slice(2) }));
const rpGoalDone = (gd, R) => { const p = gd.p(R); return p[0] >= p[1]; };

// Hidden gems: one per stage, found only in that stage's replay. The clue shows after the first replay.
// test(R, x): x is { g, ev, c } after a serve, or { end: true } when the run ends.
const rpLast = (R, k) => R.last.slice(-k);
const RP_GEMS = {
  1: { name: 'Crema pearl', col: '#f3e3c8', clue: 'Two small cups, back to back, both perfect.', test: R => { const l = rpLast(R, 2); return l.length === 2 && l.every(o => o.id === 'espresso' && o.st === 5); } },
  2: { name: 'Spotted agate', col: '#c9a27c', clue: 'A spot of milk, done just right.', test: (R, x) => x.g && x.g.spec.id === 'macchiato' && x.ev.stars === 5 },
  3: { name: 'Velvet moonstone', col: '#dfe6f2', clue: 'Thick, silky foam with a pretty pour, in the cup it belongs in.', test: (R, x) => x.g && x.g.spec.id === 'cappuccino' && x.g.milkScore >= 0.9 && x.ev.stars === 5 && x.c.drink.art && x.c.drink.art.score >= 0.7 },
  4: { name: 'Rose quartz', col: '#f2a7b8', clue: 'A heart nobody wants to drink.', test: R => (R.art.heart || 0) >= 0.9 },
  5: { name: 'Tulip topaz', col: '#f2c14e', clue: 'Petals so neat they look printed.', test: R => (R.art.tulip || 0) >= 0.85 },
  6: { name: 'Cocoa onyx', col: '#5a3320', clue: 'Chocolate likes a cloud on top.', test: (R, x) => x.g && x.g.spec.id === 'mocha' && x.g.spec.whip && x.ev.stars >= 4 },
  7: { name: 'Ice crystal', col: '#a8e3f0', clue: 'Cold drinks like to travel in pairs.', test: R => { const l = rpLast(R, 2); return l.length === 2 && l.every(o => o.id === 'icedlatte' && o.st >= 4); } },
  8: { name: 'Fern emerald', col: '#3fb27f', clue: 'Leaves so sharp you could count them.', test: R => (R.art.rosetta || 0) >= 0.85 },
  9: { name: 'Twin garnet', col: '#b8323f', clue: 'Keep the bell ringing without a break.', test: R => (R.combos || 0) >= 6 },
  10: { name: 'Milk opal', col: '#f4efe6', clue: 'Sweet milk, a perfect cup and a pretty pour.', test: (R, x) => x.g && x.g.spec.id === 'spanish' && x.ev.stars === 5 && x.c.drink.art && x.c.drink.art.score >= 0.7 },
  11: { name: 'Menu prism', col: '#b9a6ff', clue: 'Show off the whole menu in one go.', test: R => Object.keys(R.drinks).length >= 8 },
  12: { name: 'Head jade', col: '#2aa392', clue: 'Ten perfect cups with no slip.', test: R => R.bestStreak >= 10 },
  13: { name: 'Legend diamond', col: '#e8f4ff', clue: 'A long, busy day with no walkouts and almost every cup perfect.', test: (R, x) => x.end && !R.early && R.served >= 12 && R.walkouts === 0 && R.stars.reduce((a, b) => a + b, 0) / R.stars.length >= 4.8 }
};
const RP_GEMS_LATE = [
  { name: 'Origin sapphire', col: '#3f6fd8', clue: 'Six perfect cups in a row.', test: R => R.bestStreak >= 6 },
  { name: 'Harvest amber', col: '#e08a2c', clue: 'Keep the bell ringing seven times.', test: R => (R.combos || 0) >= 7 },
  { name: 'Camp citrine', col: '#e9d24a', clue: 'Sixteen happy guests in one run.', test: R => R.served >= 16 },
  { name: 'Pour peridot', col: '#9fd04a', clue: 'Ten perfect cups, in any order.', test: R => R.five >= 10 },
  { name: 'Trophy ruby', col: '#d8324a', clue: 'Ten shots pulled just right.', test: R => R.perfShots >= 10 },
  { name: 'Plaque tanzanite', col: '#6a5acd', clue: 'Ten different drinks in one run.', test: R => Object.keys(R.drinks).length >= 10 },
  { name: 'Star spinel', col: '#ff6f91', clue: 'Eight pitchers of perfect milk.', test: R => R.perfMilks >= 8 }
];
const rpGem = n => RP_GEMS[n] || RP_GEMS_LATE[(n - 14) % RP_GEMS_LATE.length];
function rpGemSvg(n, sz) {
  const gm = rpGem(n), found = !!S.rp.gems[n], w = sz || 40;
  if (!found) return `<svg viewBox="0 0 40 40" width="${w}" height="${w}" aria-hidden="true"><path d="M12 8h16l8 9-16 18L4 17z" fill="#3a2418" stroke="#6b4a36" stroke-width="1.6" stroke-dasharray="3 2"/><text x="20" y="24" text-anchor="middle" font-family="Baloo 2,sans-serif" font-weight="800" font-size="13" fill="#a88b72">?</text></svg>`;
  return `<svg viewBox="0 0 40 40" width="${w}" height="${w}" aria-hidden="true"><path d="M12 8h16l8 9-16 18L4 17z" fill="${gm.col}" stroke="#2b1a12" stroke-width="1.5"/><path d="M4 17h32M12 8l-2 9 10 18 10-18-2-9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.1"/><path d="M14 10l-3.5 6h7z" fill="#fff" opacity=".6"/><circle cx="31" cy="9" r="1.6" fill="#fff"/></svg>`;
}
const rpGemPlain = (col, w) => `<svg viewBox="0 0 40 40" width="${w}" height="${w}" aria-hidden="true"><path d="M12 8h16l8 9-16 18L4 17z" fill="${col}" stroke="#2b1a12" stroke-width="1.5"/><path d="M4 17h32M12 8l-2 9 10 18 10-18-2-9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.1"/></svg>`;
const rpGemCount = () => JN.filter(s => S.rp.gems[s.n]).length;

// ---------- starting, serving and ending a replay ----------
function rpStart(n) {
  if (G.running) { toast('Finish the shift first'); return; }
  const s = jnStage(n); if (!s || !S.jn.cleared.includes(n)) return;
  SFX.init(); startAudio(); closeSheet(); resetWorld();
  const lv = rpLv(n), defs = rpGoals(n);
  const theme = defs.filter(d => d.k === 'drink').map(d => d.a[0]).filter(id => DRINK[id] && DRINK[id].lvl <= lv);
  const artG = defs.find(d => d.k === 'art'), artK = artG && LATTE_ART[artG.a[0]] && LATTE_ART[artG.a[0]].lvl <= lv ? artG.a[0] : null;
  Object.assign(G, { running: true, practice: false, tutorial: false, t: 0, dur: 150 + Math.min(n, 13) * 5, spawnIn: 1, guests: [], lounge: [], lz: {}, focusId: null, ended: false, floats: [], combo: 0, lastServe: -99,
    star: null, starRoll: null, busy: false, replay: { n, lv, theme, art: artK, seen: {} },
    res: { served: 0, walkouts: 0, stars: [], coins: 0, tips: 0, points: 0, xp: 0, rush: 0, quests: 0, combos: 0, lvl0: S.lvl, perfShots: 0, perfMilks: 0, drinks: {}, arts: [], t0: Date.now(),
      five: 0, streak: 0, bestStreak: 0, art: {}, pay: 0, last: [], gems: [] } });
  S.rp.played[n] = (S.rp.played[n] || 0) + 1; save();
  renderAll(); toast(`Practice replay · Stage ${n}: ${s.name}`, 'good');
}
// Guests' orders lean toward the drinks and latte art this stage was about.
function rpSpec() {
  const rp = G.replay, lv = rp.lv;
  const s = rp.theme.length && Math.random() < 0.4 ? specFor(DRINK[pick(rp.theme)], lv, true) : genSpec(lv);
  if (rp.art && s.artOk && s.art !== rp.art && Math.random() < 0.55) { s.mods = s.mods.filter(m => !/ art please$/.test(m)); s.art = rp.art; s.mods.push(`${LATTE_ART[rp.art].name} art please`); }
  return s;
}
function rpServe(g, ev, c, sp, combo, mul) {
  const R = G.res, d = c.drink;
  const points = Math.round((ev.q * 100 + sp * 40 + (d.art ? d.art.score * 30 : 0)) * mul) + (combo >= 2 ? (combo - 1) * 10 : 0);
  R.served++; R.stars.push(ev.stars); R.points += points; R.pay += Math.round(g.spec.price * (0.6 + ev.q * 0.8) * mul);
  if (ev.stars === 5) R.five++;
  R.streak = ev.stars === 5 ? R.streak + 1 : 0; R.bestStreak = Math.max(R.bestStreak, R.streak);
  if (combo >= 2) { R.combos = Math.max(R.combos || 0, combo); addGFloat(g.slot, 62, `Combo ×${combo}`, '#b9a6ff', 16); SFX.play('combo'); }
  if (g.shotScore >= 0.9) R.perfShots++; if (g.milkScore >= 0.9) R.perfMilks++;
  R.drinks[g.spec.id] = (R.drinks[g.spec.id] || 0) + 1;
  if (d.art && d.art.pattern && d.art.poured !== false) R.art[d.art.pattern] = Math.max(R.art[d.art.pattern] || 0, d.art.score || 0);
  R.last = [...R.last.slice(-4), { id: g.spec.id, st: ev.stars }];
  addGFloat(g.slot, 84, `+${points} pts`, '#9fd8f0', 18);
  setTimeout(() => SFX.play(ev.stars >= 3 ? 'coin' : 'fail'), 300);
  rpCheck({ g, ev, c });
}
function rpWalkout(g) {
  const R = G.res; R.walkouts++; R.streak = 0; G.combo = 0;
  g.mood = 0; SFX.play('walkout'); toast(`${g.name} got tired of waiting and left`, 'warn');
  removeGuest(g, 'walkout');
}
function rpGemFound(n) {
  if (S.rp.gems[n]) return;
  const gm = rpGem(n); S.rp.gems[n] = Date.now(); S.coins += RP_GEM_COINS; G.res.gems.push(n);
  let all = false; if (!S.rp.keeper && rpGemCount() >= JN.length) { S.rp.keeper = 1; S.coins += RP_ALL_GEMS; all = true; }
  save(); updateTop(); SFX.play('sparkle');
  jnBanner(`Hidden gem found: ${gm.name}`, all ? `+${RP_GEM_COINS + RP_ALL_GEMS} coins · every gem found!` : `+${RP_GEM_COINS} coins · it's in your gem case`, true);
}
// Banners for practice goals done during the run, and the stage's hidden gem.
function rpCheck(x) {
  const rp = G.replay, R = G.res; if (!rp || !R) return;
  for (const gd of rpGoals(rp.n)) {
    if (gd.k === 'clean' || rp.seen[gd.i] || !rpGoalDone(gd, R)) continue;
    rp.seen[gd.i] = 1; SFX.play('mission'); jnBanner('Practice goal done: ' + gd.t, `Stage ${rp.n} replay · +${RP_GOAL_PTS} points at the end`, true);
  }
  try { if (rpGem(rp.n).test(R, x || {})) rpGemFound(rp.n); } catch (e) {}
}
function rpEnd() {
  const R = G.res, rp = G.replay; if (!rp || !R) return;
  G.running = false; G.ended = true; resetWorld();
  R.done = 1;
  const n = rp.n, s = jnStage(n);
  try { if (rpGem(n).test(R, { end: true })) rpGemFound(n); } catch (e) {}
  const defs = rpGoals(n), met = defs.map(gd => rpGoalDone(gd, R)), got = met.filter(Boolean).length;
  const clean = R.served > 0 && R.walkouts === 0 && !R.early;
  const score = R.points + got * RP_GOAL_PTS + (clean ? RP_CLEAN_PTS : 0);
  const prevBest = S.rp.best[n] || 0, isBest = R.served > 0 && score > prevBest;
  if (isBest) S.rp.best[n] = score;
  const prevStars = S.rp.stars[n] || 0; let starCoins = 0;
  for (let k = prevStars + 1; k <= got; k++) starCoins += RP_STAR_COINS[k];
  S.rp.stars[n] = Math.max(prevStars, got);
  let mask = S.rp.goals[n] || 0; met.forEach((m, i) => { if (m) mask |= 1 << i; }); S.rp.goals[n] = mask;
  const today = new Date().toDateString(); if (S.rp.day !== today) { S.rp.day = today; S.rp.paid = 0; }
  let tips = 0; if (R.served > 0 && S.rp.paid < RP_PAID_DAY) { tips = Math.min(RP_TIP_CAP, Math.round(R.pay * RP_TIP_SHARE)); if (tips > 0) S.rp.paid++; }
  S.coins += starCoins + tips; S.rp.runs = (S.rp.runs || 0) + 1;
  G.replay = null;
  save(); updateTop(); renderAll();
  const avg = R.stars.length ? R.stars.reduce((a, b) => a + b, 0) / R.stars.length : 0;
  const stars = [1, 2, 3].map(k => `<span class="rpStar${k <= got ? ' on' : ''}">★</span>`).join('');
  const gemRow = R.gems.length ? R.gems.map(g => `<div class="jnRow done rpGemRow"><span class="rpGemIc">${rpGemSvg(g, 34)}</span><span class="jnTx"><b>Hidden gem: ${rpGem(g).name}</b><small>+${RP_GEM_COINS} coins${S.rp.keeper && g === R.gems[R.gems.length - 1] && rpGemCount() >= JN.length ? ` and +${RP_ALL_GEMS} for finding every gem` : ''}</small></span></div>`).join('') : '';
  const coinLines = [starCoins ? `+${starCoins} coins for new practice stars` : '', tips ? `+${tips} practice tips` : (R.served > 0 ? `No practice tips: you've had today's ${RP_PAID_DAY} paid replays. Points, stars and gems still count.` : '')].filter(Boolean);
  openSheet(`<span class="k">PRACTICE REPLAY · STAGE ${n}</span><h2>${s.name}</h2>
    <div class="rpStars" aria-label="${got} of 3 practice stars">${stars}</div>
    <div class="rpScore"><b>${score.toLocaleString()}</b><span>${!R.served ? 'No guests served, so no score this time' : isBest ? (prevBest ? 'New best score!' : 'Your first score here') : `points · your best is ${prevBest.toLocaleString()}`}</span></div>
    <div class="res"><div><b>${R.served}</b><span>guests served</span></div><div><b>${R.walkouts}</b><span>walked out</span></div><div><b>${avg ? avg.toFixed(1) : '–'}</b><span>average stars</span></div></div>
    <h3>Practice goals</h3><div class="jnList">${defs.map((gd, i) => rpGoalRow(gd, met[i])).join('')}</div>
    ${gemRow ? `<div class="jnList" style="margin-top:8px">${gemRow}</div>` : ''}
    ${coinLines.length ? `<p class="note">${coinLines.join(' · ')}</p>` : ''}
    <p class="note">Replays don't change your level, café rating, missions or quests.</p>
    <div class="pair"><button class="big" id="rpAgain">Play again</button><button class="big warm" id="rpGemsB">Gem case</button></div>
    <button class="big ghost" id="rpMapB" style="margin-top:8px">Back to the map</button>`, true);
  $('rpAgain').onclick = () => rpStart(n); $('rpGemsB').onclick = () => { SFX.play('pop'); openGems(() => openJourney(n)); }; $('rpMapB').onclick = () => { SFX.play('swoosh'); openJourney(n); };
}
function rpGoalRow(gd, done, prog) {
  const p = prog ? gd.p(rpR()) : null;
  const sub = done ? 'Done' : p && gd.k !== 'clean' ? `${Math.min(p[0], p[1])} / ${p[1]}${gd.k === 'art' ? '%' : ''}` : gd.k === 'clean' ? (prog ? (rpR().walkouts ? 'A guest walked out' : 'So far, so good') : 'Not this time') : 'Not yet';
  return `<div class="jnRow ${done ? 'done' : ''}"><span class="jnCk">${done ? JN_ICON.check() : ''}</span><span class="jnTx"><b>${gd.t}</b><small>${sub} · <span class="pill">+${RP_GOAL_PTS} pts</span></small></span></div>`;
}
// Goals on the Pause card during a replay.
function rpPauseRows() {
  const rp = G.replay; if (!rp) return '';
  return `<div class="jnList jnPause">${rpGoals(rp.n).map(gd => rpGoalRow(gd, gd.k !== 'clean' && rpGoalDone(gd, rpR()), true)).join('')}</div>`;
}

// ---------- on the Journey: a stage's replay block, the map labels and the gem case ----------
function rpStageBlock(n) {
  const st = S.rp.stars[n] || 0, best = S.rp.best[n] || 0, mask = S.rp.goals[n] || 0, gm = rpGem(n), found = !!S.rp.gems[n], played = S.rp.played[n] || 0;
  return `<div class="rpBlock"><div class="rpHd"><span><span class="k">PRACTICE REPLAY</span><b>${[1, 2, 3].map(k => `<span class="rpStar sm${k <= st ? ' on' : ''}">★</span>`).join('')}</b></span><small>${best ? `Best ${best.toLocaleString()} pts` : 'Not played yet'}</small></div>
    <p class="note">Play this stage again with its menu and guests. Each goal you meet is a practice star. Your first 1, 2 and 3 stars here pay ${RP_STAR_COINS[1]}, ${RP_STAR_COINS[2]} and ${RP_STAR_COINS[3]} coins. Your level, rating and missions stay as they are.</p>
    <div class="jnList">${rpGoals(n).map(gd => `<div class="jnRow ${mask & (1 << gd.i) ? 'claimed' : ''}"><span class="jnCk">${mask & (1 << gd.i) ? JN_ICON.check() : ''}</span><span class="jnTx"><b>${gd.t}</b><small><span class="pill">+${RP_GOAL_PTS} pts</span></small></span></div>`).join('')}
      <button class="jnRow rpGemRow${found ? ' done' : ''}" id="rpGemRow"><span class="rpGemIc">${rpGemSvg(n, 34)}</span><span class="jnTx"><b>${found ? gm.name : 'Hidden gem'}</b><small>${found ? 'Found · in your gem case' : played ? `Clue: ${gm.clue}` : 'Replay this stage to get a clue'}</small></span></button></div>
    <button class="big rpGo" id="rpGoBtn">${navRunning() ? 'Finish the shift first' : 'Replay as practice'}</button></div>`;
}
function rpNodeSub(n) {
  const st = S.rp.stars[n] || 0, pl = S.rp.played[n];
  return (pl ? 'Cleared · ' + '★'.repeat(st) + '☆'.repeat(3 - st) : 'Cleared · replay it') + (S.rp.gems[n] ? ' · gem' : '');
}
function openGems(back) {
  const found = rpGemCount(), N = JN.length;
  openSheet(`<span class="k">HIDDEN GEMS</span><h2>Gem case</h2>
    <p class="note">Every Journey stage hides one gem. Replay a cleared stage as practice to hunt for it. Each gem pays ${RP_GEM_COINS} coins once, and finding all ${N} pays ${RP_ALL_GEMS} more${S.rp.keeper ? '. You found them all: Gem keeper!' : '.'}</p>
    <div class="rpCount"><b>${found}</b> of ${N} found</div>
    <div class="rpCase">${JN.map(s => { const gm = rpGem(s.n), f = !!S.rp.gems[s.n], cl = S.jn.cleared.includes(s.n), pl = S.rp.played[s.n];
      return `<button class="rpCell${f ? ' on' : ''}" data-rpgem="${s.n}"${cl ? '' : ' disabled'}>${rpGemSvg(s.n, 46)}<b>${f ? gm.name : 'Stage ' + s.n}</b><small>${f ? s.name : !cl ? 'Clear the stage first' : pl ? gm.clue : 'Replay to get a clue'}</small></button>`; }).join('')}</div>
    <button class="big warm" id="rpGemsBack" style="margin-top:12px">${back ? 'Back' : 'Back to the map'}</button>`, false);
  document.querySelectorAll('[data-rpgem]').forEach(b => b.onclick = () => { SFX.play('pop'); openStage(+b.dataset.rpgem); });
  $('rpGemsBack').onclick = () => { SFX.play('swoosh'); if (back) back(); else openJourney(); };
}
// ---------------- Your barista: a female or male character whose look grows with the barista level (Dev build 112-113, Dijae's ask) ----------------
// First run: pick female or male, name (optional, empty = the level title), a glowing reveal with a welcome voice, then the tutorial or the recipes.
// Players who already play get the same setup once (Not now keeps it away; Me > Your barista opens it any time).
// Save: S.char = { g: 'f'|'m', at: 'YYYY-MM-DD', seen: look index last shown, items: {} }   (items: room for the marketplace later)
//       S.charAsk = 1 once an existing player said Not now.  The name stays in S.settings.name (brag card, camps, cup already read it).
// Same face and age at every level (his ask Dec 30: "not the age looks"): only outfit, gear, glow and sparkles grow.
// One look per barista level (RANKS in data.js): 0 Trainee, 1 Junior, 2 Barista, 3 Senior, 4 Head, 5 Master, 6 Coffee legend.
// Real art: Dijae's Gemini pictures go in img/char/f1.jpg ... f7.jpg and m1.jpg ... m7.jpg (number = look index + 1).
// List each file in CH_PICS when it is added; until then the game draws its own stand-in with the same colors and gear.
const CH_PICS = { f: [1, 2, 3, 4, 5, 6, 7], m: [1, 2, 3, 4, 5, 6, 7] };              // e.g. f: [1, 2, 3] once f1.jpg, f2.jpg, f3.jpg are in img/char/
const CH_VOICE_FILE = '';                         // e.g. 'audio/welcome.mp3' if a recorded welcome line is added; empty = the device's own voice
const CH_LOOKS = [
  { bg: ['#f8eddb', '#dcc09a'], shirt: '#f7f3ec', apron: '#c9a77c', strap: '#8a6a48', acc: '#c98a4b', hold: 'paper', note: 'White tee, canvas apron and a paper name tag' },
  { bg: ['#e2f5ea', '#9fd4b9'], shirt: '#f7f3ec', apron: '#2f6b4a', strap: '#22503a', acc: '#2aa392', hold: 'pitcher', note: 'Green apron with a pocket, a pen and a bean pin' },
  { bg: ['#ffe4c8', '#ee9f5c'], shirt: '#2b2522', apron: '#7a4a2a', strap: '#4a2a16', acc: '#e0753a', hold: 'heart', towel: 1, glow: 0.18, note: 'Leather apron, bar towel and a heart pour' },
  { bg: ['#d3f0eb', '#56b2a5'], shirt: '#a9c1d8', apron: '#2d4868', strap: '#1f3550', acc: '#c87a3c', hold: 'porta', rivets: 1, glow: 0.28, sparks: 2, note: 'Chambray shirt, denim apron with copper rivets' },
  { bg: ['#d2ddf4', '#3e5fa8'], shirt: '#fbfbfb', vest: '#5a3a26', acc: '#d9a21b', hold: 'tulip', badge: 1, glow: 0.38, sparks: 3, note: 'White shirt, brown vest and a gold name badge' },
  { bg: ['#ecd6ef', '#7a4a8a'], jacket: '#34303a', trim: '#e8b84a', acc: '#e8b84a', hold: 'rosetta', glow: 0.6, sparks: 4, note: 'Charcoal chef jacket with gold trim' },
  { bg: ['#fff3c8', '#e0a52a'], jacket: '#f3e6cc', trim: '#d39a22', acc: '#f2b632', hold: 'gold', glow: 0.9, medal: 1, sparks: 6, note: 'Cream and gold coat, a medal and a golden pitcher' }
];
const CH_G = { f: { word: 'Female', skin: '#f3cba5', skin2: '#e0a983', hair: '#3a2218', hair2: '#6e4632' }, m: { word: 'Male', skin: '#d69b70', skin2: '#ba7d55', hair: '#1c1310', hair2: '#43312a' } };
const chTier = lv => { let t = 0; RANKS.forEach(([l], i) => { if (lv >= l) t = i; }); return Math.min(t, CH_LOOKS.length - 1); };
const chName = () => ((S.settings && S.settings.name) || '').trim() || rankName(S.lvl);
const chPicUrl = (g, t) => (CH_PICS[g] || []).indexOf(t + 1) >= 0 ? `img/char/${g}${t + 1}.jpg` : '';
const chRM = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
let chN = 0;
const chEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// The drawn stand-in: a half-body anime-style barista. o.bg = round backdrop, o.std = standalone file (xmlns + size, for the brag card canvas).
function chSVG(g, t, o) {
  o = o || {}; const G2 = CH_G[g] || CH_G.f, L = CH_LOOKS[t] || CH_LOOKS[0], id = 'ch' + (++chN), sk = G2.skin, sk2 = G2.skin2, hr = G2.hair, hr2 = G2.hair2;
  const p = [];
  p.push(`<defs><radialGradient id="${id}b" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="${L.bg[0]}"/><stop offset="1" stop-color="${L.bg[1]}"/></radialGradient>
    <radialGradient id="${id}w" cx="50%" cy="48%" r="50%"><stop offset="0" stop-color="#fff6c8" stop-opacity="${L.glow || 0}"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a160c"/><stop offset="1" stop-color="${g === 'f' ? '#8a5a34' : '#6a4228'}"/></linearGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hr2}"/><stop offset=".55" stop-color="${hr}"/></linearGradient>
    <clipPath id="${id}c"><circle cx="100" cy="100" r="100"/></clipPath></defs>`);
  p.push(`<g clip-path="url(#${id}c)">`);
  if (o.bg !== false) p.push(`<circle cx="100" cy="100" r="100" fill="url(#${id}b)"/>`);
  if (L.glow) p.push(`<circle cx="100" cy="100" r="96" fill="url(#${id}w)"/>`);
  // ponytail behind the head
  if (g === 'f') p.push(`<path d="M116 44c34-8 52 22 44 58-5 24 4 38-8 50-11-22-14-50-24-78z" fill="url(#${id}h)"/>`);
  // neck and body
  p.push(`<path d="M88 112h24v36H88z" fill="${sk2}"/>`);
  const body = L.jacket || L.shirt;
  p.push(`<path d="M16 200c2-38 34-54 84-56 50 2 82 18 84 56z" fill="${body}"/>`);
  p.push(`<path d="M16 200c2-38 34-54 84-56" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`);
  if (!L.jacket) p.push(`<path d="M84 145q16 16 32 0" fill="${sk2}" stroke="rgba(0,0,0,.15)" stroke-width="1.5"/>`);
  if (L.towel) p.push(`<path d="M34 162c10-10 24-13 32-9l-5 26c-8-5-18-4-27 1z" fill="#f2ede3"/><path d="M38 166l25-6M36 172l25-6" stroke="#5a86b8" stroke-width="2.4"/>`);
  if (L.apron) {
    p.push(`<path d="M72 156L88 140M128 156L112 140" stroke="${L.strap}" stroke-width="5" stroke-linecap="round"/>`);
    p.push(`<path d="M70 155h60l7 45H63z" fill="${L.apron}"/><path d="M70 155h60" stroke="rgba(0,0,0,.2)" stroke-width="2"/>`);
    if (t === 2) p.push(`<path d="M70 158l60 40M130 158l-60 40" stroke="${L.strap}" stroke-width="4" opacity=".7"/>`);
    if (L.rivets) p.push(`<circle cx="74" cy="160" r="2.6" fill="${L.acc}"/><circle cx="126" cy="160" r="2.6" fill="${L.acc}"/><path d="M70 182h62" stroke="#d6a35c" stroke-width="1.4" stroke-dasharray="3 3"/>`);
    if (t === 0) p.push(`<rect x="110" y="164" width="16" height="10" rx="1.5" fill="#fffdf6" transform="rotate(-6 118 169)"/><path d="M113 168h10M113 171h7" stroke="#c9b39a" stroke-width="1"/>`);
    if (t === 1) p.push(`<rect x="86" y="174" width="26" height="16" rx="2" fill="rgba(0,0,0,.18)"/><path d="M106 166v12" stroke="#f7efe2" stroke-width="2.4" stroke-linecap="round"/>`);
    if (t >= 1) p.push(`<ellipse cx="80" cy="166" rx="4" ry="5.2" fill="#8a5232" transform="rotate(-20 80 166)"/><path d="M78 162c2 3 2 6 4 8" stroke="#3a2116" stroke-width="1" fill="none"/>`);
    if (t === 3) p.push(`<circle cx="120" cy="168" r="4.6" fill="#e8eef2" stroke="#2aa392" stroke-width="1.6"/>`);
  }
  if (L.vest) {
    p.push(`<path d="M28 200c2-30 24-46 58-52l10 52zM172 200c-2-30-24-46-58-52l-10 52z" fill="${L.vest}"/>`);
    p.push(g === 'm' ? `<path d="M96 146h8l3 6-4 36-3 4-3-4-4-36z" fill="${L.acc}"/>` : `<path d="M88 148q12 10 24 0l-4 10q-8 5-16 0z" fill="${L.acc}"/><circle cx="100" cy="158" r="4" fill="${L.acc}"/>`);
    if (L.badge) p.push(`<rect x="120" y="166" width="22" height="9" rx="3" fill="#f2c95a" stroke="#a8781e" stroke-width="1"/>`);
    p.push(`<circle cx="98" cy="178" r="1.8" fill="#e9dcc8"/><circle cx="98" cy="190" r="1.8" fill="#e9dcc8"/>`);
  }
  if (L.jacket) {
    p.push(`<path d="M84 146l16 18 16-18" fill="none" stroke="${L.trim}" stroke-width="2.6"/><path d="M112 162v38" stroke="${L.trim}" stroke-width="2.4"/>`);
    p.push(`<circle cx="120" cy="172" r="2.4" fill="${L.trim}"/><circle cx="120" cy="186" r="2.4" fill="${L.trim}"/><circle cx="130" cy="172" r="2.4" fill="${L.trim}"/><circle cx="130" cy="186" r="2.4" fill="${L.trim}"/>`);
    p.push(`<path d="M26 196c6-14 16-26 30-30M174 196c-6-14-16-26-30-30" fill="none" stroke="${L.trim}" stroke-width="2" opacity=".8"/>`);
    p.push(`<ellipse cx="74" cy="166" rx="4" ry="5.2" fill="${L.trim}" transform="rotate(-20 74 166)"/>`);
    if (t === 6) p.push(`<path d="M44 186c8-6 10-14 6-20M156 186c-8-6-10-14-6-20" fill="none" stroke="${L.trim}" stroke-width="1.6"/>`);
  }
  if (L.medal) p.push(`<path d="M88 146l12 26 12-26" fill="none" stroke="#c0392b" stroke-width="5"/><circle cx="100" cy="178" r="8" fill="#f2c95a" stroke="#b07d1e" stroke-width="2"/><path d="M100 173l1.6 3.4 3.7.5-2.7 2.5.7 3.6-3.3-1.8-3.3 1.8.7-3.6-2.7-2.5 3.7-.5z" fill="#fff3c8"/>`);
  // held item, low on the right, with a hand under it
  const hx = 148, hy = 182;
  p.push(`<ellipse cx="${hx - 2}" cy="${hy + 12}" rx="12" ry="8" fill="${sk}"/>`);
  if (L.hold === 'paper') p.push(`<path d="M${hx - 9} ${hy - 14}h18l-3 26h-12z" fill="#fffdf6" stroke="#d8ccb8" stroke-width="1"/><path d="M${hx - 8} ${hy - 6}h16l-1 8h-14z" fill="#b07a4c"/><rect x="${hx - 10}" y="${hy - 17}" width="20" height="4" rx="2" fill="#e9e1d2"/>`);
  else if (L.hold === 'pitcher' || L.hold === 'gold') { const m = L.hold === 'gold' ? ['#f6d26a', '#c9921e'] : ['#e4e9ec', '#9aa6ad'];
    p.push(`<path d="M${hx - 10} ${hy - 12}h16l3 24h-22z" fill="${m[0]}" stroke="${m[1]}" stroke-width="1.4"/><path d="M${hx + 6} ${hy - 12}l6-4" stroke="${m[1]}" stroke-width="2.4" stroke-linecap="round"/><path d="M${hx + 8} ${hy - 4}q8 4 2 12" fill="none" stroke="${m[1]}" stroke-width="2.4"/>`); }
  else if (L.hold === 'porta') p.push(`<circle cx="${hx}" cy="${hy - 2}" r="10" fill="#c3ccd2" stroke="#78848b" stroke-width="1.6"/><circle cx="${hx}" cy="${hy - 2}" r="6" fill="#3a2116"/><path d="M${hx - 10} ${hy + 2}l-22 10" stroke="#2b2522" stroke-width="6" stroke-linecap="round"/>`);
  else { // a cup of latte art: heart, tulip or rosetta (gold rim on the master's cup)
    const rim = L.hold === 'rosetta' ? '#e8b84a' : '#e9e1d2';
    p.push(`<path d="M${hx - 13} ${hy - 8}h26c0 12-6 18-13 18s-13-6-13-18z" fill="#fffdf6" stroke="#d8ccb8" stroke-width="1"/><ellipse cx="${hx}" cy="${hy - 8}" rx="13" ry="5" fill="${rim}"/><ellipse cx="${hx}" cy="${hy - 8}" rx="11" ry="3.8" fill="#9a5f36"/>`);
    if (L.hold === 'heart') p.push(`<path d="M${hx} ${hy - 5.5}c-5-2.6-5-6 -2.3-6.2c1.2 0 2 .7 2.3 1.6c.3-.9 1.1-1.6 2.3-1.6c2.7.2 2.7 3.6-2.3 6.2z" fill="#f7ecdc"/>`);
    else if (L.hold === 'tulip') p.push(`<ellipse cx="${hx}" cy="${hy - 10}" rx="3.4" ry="1.4" fill="#f7ecdc"/><ellipse cx="${hx}" cy="${hy - 7.6}" rx="4.6" ry="1.5" fill="#f7ecdc"/><path d="M${hx} ${hy - 11}v6" stroke="#f7ecdc" stroke-width=".8"/>`);
    else p.push(`<path d="M${hx - 7} ${hy - 8}h14" stroke="#f7ecdc" stroke-width="2.6" stroke-dasharray="1.6 1"/><path d="M${hx - 8} ${hy - 8}h17" stroke="#f7ecdc" stroke-width=".7"/>`);
  }
  // head
  p.push(`<ellipse cx="66" cy="90" rx="5" ry="8" fill="${sk2}"/><ellipse cx="134" cy="90" rx="5" ry="8" fill="${sk2}"/>`);
  p.push(`<path d="M66 80c0-28 16-36 34-36s34 8 34 36c0 24-14 44-34 46-20-2-34-22-34-46z" fill="${sk}"/>`);
  p.push(`<path d="M72 112c8 10 18 14 28 14" fill="none" stroke="${sk2}" stroke-width="2" opacity=".6"/>`);
  // eyes: big anime eyes, both open
  for (const ex of [86, 114]) {
    p.push(`<ellipse cx="${ex}" cy="93" rx="8.2" ry="9.4" fill="#fff"/><ellipse cx="${ex}" cy="94" rx="6.4" ry="7.8" fill="url(#${id}i)"/><ellipse cx="${ex}" cy="95" rx="3.2" ry="4.2" fill="#1a0c06"/>`);
    p.push(`<circle cx="${ex + 2.4}" cy="90.4" r="2.4" fill="#fff"/><circle cx="${ex - 2.4}" cy="98" r="1.2" fill="#fff" opacity=".85"/>`);
    p.push(`<path d="M${ex - 9.5} ${g === 'f' ? 87 : 88}q9.5-8 19 0" fill="none" stroke="#1a0c06" stroke-width="${g === 'f' ? 3 : 2.6}" stroke-linecap="round"/>`);
    if (g === 'f') p.push(`<path d="M${ex + (ex < 100 ? -9 : 9)} 87l${ex < 100 ? -3.5 : 3.5} -3" stroke="#1a0c06" stroke-width="2" stroke-linecap="round"/>`);
    p.push(`<path d="M${ex - 7} ${g === 'f' ? 77 : 76}q7 ${g === 'f' ? -4 : -3} 14 0" fill="none" stroke="${hr}" stroke-width="${g === 'f' ? 2 : 3}" stroke-linecap="round"/>`);
  }
  p.push(`<path d="M100 101l-1.6 4.4h2.4" fill="none" stroke="${sk2}" stroke-width="1.6" stroke-linecap="round"/>`);
  p.push(g === 'f' ? `<path d="M92 111q8 7 16 0q-8 3-16 0z" fill="#c24a4a" stroke="#7a2a22" stroke-width="1.2" stroke-linejoin="round"/>` : `<path d="M91 111q9 7 18 0" fill="none" stroke="#5a2a1a" stroke-width="2.2" stroke-linecap="round"/>`);
  p.push(`<ellipse cx="78" cy="105" rx="6" ry="3.2" fill="#ff8a8a" opacity="${g === 'f' ? 0.35 : 0.18}"/><ellipse cx="122" cy="105" rx="6" ry="3.2" fill="#ff8a8a" opacity="${g === 'f' ? 0.35 : 0.18}"/>`);
  // hair on top
  if (g === 'f') {
    p.push(`<path d="M64 86c-4-38 18-52 38-52 24 0 42 16 36 52-6-18-18-28-38-28-16 0-28 8-36 28z" fill="url(#${id}h)"/>`);
    p.push(`<path d="M66 80c6-26 32-36 60-26-16 2-28 14-34 32-6-12-16-12-26-6z" fill="${hr}"/>`);
    p.push(`<path d="M66 82c-4 18-2 30 2 38 2-16 2-26 4-36zM134 82c4 18 2 30-2 38-2-16-2-26-4-36z" fill="${hr}"/>`);
    p.push(`<path d="M80 50c10-8 26-10 40-4" fill="none" stroke="${hr2}" stroke-width="3" stroke-linecap="round" opacity=".9"/>`);
    p.push(`<circle cx="124" cy="46" r="5" fill="${t >= 4 ? '#f2c95a' : L.acc}" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`);
    if (t >= 1) p.push(`<rect x="74" y="64" width="12" height="4" rx="2" fill="${t >= 4 ? '#f2c95a' : '#f7efe2'}" transform="rotate(-28 80 66)"/>`);
  } else {
    p.push(`<path d="M64 88c-6-38 16-56 38-56 26 0 44 18 34 56-2-12-6-20-12-26l-6 9-8-11-10 11-8-11-8 11-8-7c-6 6-10 14-12 24z" fill="url(#${id}h)"/>`);
    p.push(`<path d="M78 46c12-8 30-8 42 0" fill="none" stroke="${hr2}" stroke-width="3" stroke-linecap="round" opacity=".9"/>`);
    p.push(`<path d="M64 84v12M136 84v12" stroke="${hr}" stroke-width="4" stroke-linecap="round"/>`);
  }
  if (L.sparks) for (const [sx, sy, r] of [[168, 40, 9], [28, 48, 7], [176, 120, 6], [22, 128, 5], [150, 18, 4], [44, 22, 5]].slice(0, L.sparks)) p.push(`<path d="M${sx} ${sy - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z" fill="#fffbe0"/>`);
  p.push('</g>');
  const head = o.std ? `<svg xmlns="http://www.w3.org/2000/svg" width="${o.std}" height="${o.std}" viewBox="0 0 200 200">` : `<svg class="chSvg" viewBox="0 0 200 200" aria-hidden="true">`;
  return head + p.join('') + '</svg>';
}
// The picture for a look: Dijae's art when it is in CH_PICS, the drawn stand-in otherwise (and if the file fails to load).
function chPic(g, t, alt) {
  const u = chPicUrl(g, t), a = chEsc(alt || `${CH_G[g] ? CH_G[g].word : ''} barista, ${rankName(RANKS[t] ? RANKS[t][0] : 1)}`);
  if (!u) return `<span class="chPic" role="img" aria-label="${a}">${chSVG(g, t)}</span>`;
  return `<span class="chPic" role="img" aria-label="${a}"><img src="${u}" alt="" onerror="this.parentNode.innerHTML=this.parentNode.dataset.svg||''" decoding="async"></span>`.replace('class="chPic"', `class="chPic" data-svg="${chEsc(chSVG(g, t))}"`);
}
// A canvas copy for the brag card. Calls back when ready; returns the cached canvas (or null while loading / if the browser blocks it).
const CH_CV = {};
function chCanvas(g, t, cb) {
  const k = g + t; if (CH_CV[k] !== undefined) return CH_CV[k] || null;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  CH_CV[k] = null; const im = new Image(), u = chPicUrl(g, t);
  const fin = ok => { let c = null; if (ok) { try { c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); if (!x) c = null; else { x.drawImage(im, 0, 0, 512, 512); x.getImageData(0, 0, 1, 1); } } catch (e) { c = null; } }
    CH_CV[k] = c || false; if (c && cb) cb(); };
  im.onload = () => fin(true); im.onerror = () => { if (u && im.src.indexOf('data:') !== 0) { im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chSVG(g, t, { std: 512 })); } else fin(false); };
  im.src = u || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chSVG(g, t, { std: 512 }));
  return null;
}
// The welcome line: a recorded file if one is set, else the phone's own speech voice. Quiet when the game is muted.
function chSay(text) {
  if (S.settings.muted) return;
  try {
    if (CH_VOICE_FILE) { const a = new Audio(CH_VOICE_FILE); a.volume = Math.min(1, (S.settings.sfx == null ? 0.85 : S.settings.sfx) + 0.15); const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); return; }
    const ss = window.speechSynthesis; if (!ss || typeof SpeechSynthesisUtterance === 'undefined') return;
    ss.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.98; u.pitch = 1.05; u.volume = Math.min(1, (S.settings.sfx == null ? 0.85 : S.settings.sfx) + 0.15);
    const vs = (ss.getVoices && ss.getVoices()) || [], pref = ['Samantha', 'Google US English', 'Karen', 'Moira', 'Microsoft Aria', 'Microsoft Jenny', 'Tessa'];
    const v = pref.map(n => vs.find(x => x.name && x.name.indexOf(n) >= 0)).find(Boolean) || vs.find(x => /^en(-|_)/i.test(x.lang || ''));
    if (v) u.voice = v; ss.speak(u);
  } catch (e) {}
}
const CHR = { g: null };
function chClose() { const o = $('chOv'); if (o) o.remove(); document.body.classList.remove('chOn'); try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
function chOverlay(html) {
  let o = $('chOv'); if (!o) { o = document.createElement('div'); o.id = 'chOv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'chTitle'); document.body.appendChild(o); }
  o.className = 'chOv' + (chRM() ? ' rm' : ''); o.innerHTML = `<div class="chBox">${html}</div>`; document.body.classList.add('chOn'); o.scrollTop = 0; return o;
}
// mode: 'new' (first run, no skip), 'ask' (existing player, once, with Not now), 'edit' (from Me > Your barista)
function charSetup(mode) {
  mode = mode || 'edit'; CHR.mode = mode; CHR.g = S.char ? S.char.g : null;
  const t = chTier(S.lvl), rk = rankName(S.lvl), nm = (S.settings.name || '').trim();
  const head = mode === 'new' ? '<p class="chK">WELCOME TO BARISTA CITY</p><h2 id="chTitle">Who\u2019s behind the bar?</h2><p class="chSub">Pick your barista. Your look gets better every time you reach a new barista level.</p>'
    : mode === 'ask' ? '<p class="chK">NEW IN BARISTA CITY</p><h2 id="chTitle">Meet your barista</h2><p class="chSub">Pick a female or male barista. You\u2019ll see them on your level card and your brag card, dressed for your level.</p>'
    : '<p class="chK">YOUR BARISTA</p><h2 id="chTitle">Change your barista</h2><p class="chSub">Switch between female and male, or change the name. Your level and progress stay the same.</p>';
  const o = chOverlay(`${head}
    <div class="chCards" role="radiogroup" aria-label="Your barista">${['f', 'm'].map(g => `<button class="chCard${CHR.g === g ? ' on' : ''}" data-chg="${g}" role="radio" aria-checked="${CHR.g === g}">${chPic(g, t)}<b>${CH_G[g].word}</b><small>${rk}</small></button>`).join('')}</div>
    <label class="chLbl" for="chName">Barista name <small>optional</small></label>
    <input id="chName" class="chIn" maxlength="24" autocomplete="off" value="${chEsc(nm)}" placeholder="${chEsc(rk)}">
    <p class="chHelp">Leave it empty and you go by your level: <b>${rk}</b>.</p>
    <button type="button" class="big chGo${CHR.g ? '' : ' off'}" id="chGo" aria-disabled="${CHR.g ? 'false' : 'true'}">${mode === 'edit' ? 'Save my barista' : 'Create my barista'}</button>
    ${mode === 'ask' ? '<button class="ghost wide chLater" id="chLater">Not now</button>' : mode === 'edit' ? '<button class="ghost wide chLater" id="chLater">Cancel</button>' : ''}
    <p class="chFine" id="chPickTip">${CHR.g ? '' : 'Tap female or male to choose.'}</p>`);
  // Look everything up inside this overlay: another screen (a friend's challenge sheet) can hold an element with the same id,
  // and $() would then find that one. The button is never truly disabled, so a tap always lands, also in in-app browsers.
  const q = sel => o.querySelector(sel), go = q('#chGo'), tip = q('#chPickTip'), cards = o.querySelectorAll('[data-chg]');
  const pick = b => {
    CHR.g = b.dataset.chg; cards.forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    go.classList.remove('off'); go.setAttribute('aria-disabled', 'false'); tip.textContent = ''; try { SFX.play('pop'); } catch (e) {}
  };
  cards.forEach(b => b.onclick = () => pick(b));
  go.onclick = () => {
    if (!CHR.g) { tip.textContent = 'Tap female or male first, then Create.'; const c = q('.chCards'); if (c) { c.classList.remove('chNudge'); void c.offsetWidth; c.classList.add('chNudge'); } return; }
    const nameIn = q('#chName'), v = ((nameIn && nameIn.value) || '').trim().slice(0, 24), had = !!S.char;
    if (v !== (S.settings.name || '')) { S.settings.name = v; try { bcStatsSync(); } catch (e) {} }
    S.char = Object.assign({ items: {} }, S.char || {}, { g: CHR.g, at: S.char && S.char.at || new Date().toISOString().slice(0, 10), seen: t });
    save();
    charReveal(mode === 'edit' && had ? 'edit' : mode);
  };
  if (q('#chLater')) q('#chLater').onclick = () => { if (mode === 'ask') { S.charAsk = 1; save(); } chClose(); };
}
// The glowing reveal: a silhouette in a spotlight, a ring of light, a flash, then the barista in full color with glitter.
// kind: 'new' | 'ask' | 'edit' | 'up' (a new look after reaching a new barista level)
function charReveal(kind) {
  if (!S.char) return;
  const t = chTier(S.lvl), g = S.char.g, nm = chName(), rk = rankName(S.lvl), L = CH_LOOKS[t], tut = !S.tutDone;
  S.char.seen = t; save();
  const sp = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, r = 0.38 + (i % 3) * 0.08;
    return `<i class="chSp" style="left:${(50 + Math.cos(a) * r * 100).toFixed(1)}%;top:${(50 + Math.sin(a) * r * 100).toFixed(1)}%;animation-delay:${(1.5 + (i % 6) * 0.22).toFixed(2)}s;--s:${(0.6 + (i % 4) * 0.25).toFixed(2)}"></i>`; }).join('');
  const msg = kind === 'up' ? `New look unlocked! You\u2019re now a ${rk}. ${L.note}.`
    : kind === 'edit' ? `Looking sharp, ${chEsc(nm)}. Your barista is saved.`
    : tut ? `Welcome to Barista City, ${chEsc(nm)}! Start your journey with the tutorial, or try our recipes to learn.`
    : `Welcome to Barista City, ${chEsc(nm)}! Your café is waiting. Open it, or try our recipes to learn something new.`;
  const say = kind === 'up' ? `Congratulations, ${nm}! You're now a ${rk}.` : kind === 'edit' ? `Looking sharp, ${nm}!`
    : tut ? `Welcome to Barista City, ${nm}! Start your journey with the tutorial, or try our recipes to learn.` : `Welcome to Barista City, ${nm}! Your café is waiting.`;
  const btns = kind === 'up' || kind === 'edit' ? '<button class="big" id="chDone">Nice!</button>'
    : tut ? '<button class="big" id="chTut">Start the tutorial</button><button class="big warm" id="chRec">Try the recipes</button><button class="ghost wide chLater" id="chLook">Look around first</button>'
    : '<button class="big" id="chOpen">Open the café</button><button class="big warm" id="chRec">Try the recipes</button><button class="ghost wide chLater" id="chDone">Back to the menu</button>';
  chOverlay(`<div class="chReveal${kind === 'up' ? ' up' : ''}">
      <div class="chStage"><i class="chRays"></i><i class="chRing"></i><i class="chFlash"></i><span class="chFig">${chPic(g, t, `Your barista: ${nm}, ${rk}`)}</span>${sp}</div>
      <div class="chTxt"><p class="chK">${kind === 'up' ? 'NEW LOOK' : 'YOUR BARISTA'}</p><h2 id="chTitle">${chEsc(nm)}</h2><span class="chRank">${rk} · Level ${S.lvl}</span>
      <p class="chWel">${msg}</p></div>
      <div class="chBtns">${btns}</div></div>`);
  try { SFX.play('sparkle'); setTimeout(() => { try { SFX.play(kind === 'up' ? 'unlock' : 'chest'); } catch (e) {} }, chRM() ? 0 : 1350); } catch (e) {}
  chSay(say);
  const go = f => () => { S.welcomed = true; save(); chClose(); f(); };
  if ($('chTut')) $('chTut').onclick = go(() => startShift());
  if ($('chOpen')) $('chOpen').onclick = go(() => startShift());
  if ($('chRec')) $('chRec').onclick = go(() => openRecipes());
  if ($('chLook')) $('chLook').onclick = go(() => {});
  if ($('chDone')) $('chDone').onclick = go(() => {});
}
// Called from openHome: first run, the one-time ask for existing players, or a new look after a level-up. Returns true if it opened.
function charCheck() {
  if ((G.running && !G.ended) || G.tutorial || $('chOv')) return !!$('chOv');
  if (!S.char) { if (!S.welcomed) { charSetup('new'); return true; } if (!S.charAsk) { charSetup('ask'); return true; } return false; }
  if (chTier(S.lvl) > (S.char.seen == null ? chTier(S.lvl) : S.char.seen)) { charReveal('up'); return true; }
  return false;
}
// The round portrait used on the level card (meBlock), with the level number on a chip.
function chBadge() {
  if (!S.char) return '';
  return `<span class="meAv chAv">${chPic(S.char.g, chTier(S.lvl), `Your barista: ${chName()}`)}<b class="chLv">${S.lvl}</b></span>`;
}
// ---------------- Game navigation: bottom tab bar, home hub tiles, the "Me" screen ----------------
// The tab bar shows on the menu screens (the café hub and everything opened from it). It never shows on the bar
// during a shift, so the whole bar stays on one screen. Invite-only places (farms, camps, cup) only show with featOn.
var NAV = { tab: 'home', root: false, hub: false };
const NAV_ORDER = ['home', 'journey', 'shop', 'more'];
const NAV_ICON = {
  home: '<svg viewBox="0 0 32 32"><path class="f1" d="M5 14h22v13a2 2 0 01-2 2H7a2 2 0 01-2-2z"/><path class="f2" d="M3 13l3-8h20l3 8c0 2.2-1.8 3.5-3.6 3.5S22 15 22 13c0 2-1.6 3.5-3.6 3.5S15 15 15 13c0 2-1.7 3.5-3.6 3.5S8 15 8 13c0 2-1.6 3.5-3.4 3.5S1.5 15 3 13z"/><rect class="f3" x="13" y="20" width="6" height="9" rx="1"/></svg>',
  journey: '<svg viewBox="0 0 32 32"><path class="f1" d="M4 7l7-3 10 3 7-3v21l-7 3-10-3-7 3z"/><path class="ln" d="M8 22c3-1 3-6 7-6s4 5 8-1"/><path class="f2" d="M23 5c-2.8 0-5 2.1-5 4.8 0 3.5 5 8.2 5 8.2s5-4.7 5-8.2C28 7.1 25.8 5 23 5z"/><circle class="f3" cx="23" cy="9.8" r="1.9"/></svg>',
  play: '<svg viewBox="0 0 32 32"><path class="f1" d="M5 11h17v8a8 8 0 01-8 8h-1a8 8 0 01-8-8z"/><path class="ln w" d="M22 13h2.5a3.5 3.5 0 010 7H21"/><ellipse class="f2" cx="13.5" cy="11" rx="8.5" ry="2.2"/><path class="ln w" d="M10 6c0-1.5 1.5-1.5 1.5-3M15 6c0-1.5 1.5-1.5 1.5-3"/></svg>',
  shop: '<svg viewBox="0 0 32 32"><rect class="f1" x="5" y="4" width="22" height="9" rx="2.5"/><rect class="f2" x="7" y="13" width="18" height="15" rx="2"/><path class="f3" d="M12 15h8v3a4 4 0 01-8 0z"/><circle class="f3" cx="10" cy="8.5" r="1.8"/><circle class="f3" cx="22" cy="8.5" r="1.8"/><rect class="f1" x="12" y="23" width="8" height="3" rx="1"/></svg>',
  more: '<svg viewBox="0 0 32 32"><circle class="f2" cx="16" cy="11" r="6"/><path class="f1" d="M5 28c0-6 5-10 11-10s11 4 11 10z"/><path class="f3" d="M12.5 10.5c1.5 1.4 5.5 1.4 7 0" /></svg>'
};
// big tile art for the hub (original drawings)
const NAV_ART = {
  quests: '<svg viewBox="0 0 64 64"><rect x="12" y="8" width="40" height="50" rx="6" fill="#f7efe2"/><rect x="22" y="4" width="20" height="9" rx="3" fill="#c98a4b"/><path d="M19 24l4 4 7-8M19 37l4 4 7-8" stroke="#2aa392" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="34" y="23" width="12" height="4" rx="2" fill="#c9b39a"/><rect x="34" y="36" width="12" height="4" rx="2" fill="#c9b39a"/><path d="M48 44l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#f2b632" stroke="#8c5a2c" stroke-width="1.2"/></svg>',
  recipes: '<svg viewBox="0 0 64 64"><path d="M6 14c9-3 17-2 26 3v39c-9-5-17-6-26-3z" fill="#e8d8c0"/><path d="M58 14c-9-3-17-2-26 3v39c9-5 17-6 26-3z" fill="#f7efe2"/><path d="M32 17v39" stroke="#8c5a2c" stroke-width="2"/><path d="M11 22c5-1 10-1 15 1M11 29c5-1 10-1 15 1M11 36c5-1 10-1 15 1" stroke="#c9b39a" stroke-width="2.4" stroke-linecap="round"/><path d="M38 28h14v6a7 7 0 01-14 0z" fill="#6b3f26"/><ellipse cx="45" cy="28" rx="7" ry="2" fill="#c98a4b"/><path d="M42 23c0-2 2-2 2-4M47 23c0-2 2-2 2-4" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".8"/></svg>',
  practice: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="50" rx="24" ry="6" fill="#000" opacity=".25"/><ellipse cx="32" cy="34" rx="24" ry="20" fill="#f7efe2"/><ellipse cx="32" cy="32" rx="19" ry="15" fill="#8a5232"/><ellipse cx="32" cy="32" rx="16" ry="12" fill="#b0703f"/><path d="M32 41c-8-5-11-9-11-12.5a5 5 0 0111-1.5 5 5 0 0111 1.5C43 32 40 36 32 41z" fill="#fbf4e6"/><path d="M32 41V27" stroke="#d6b48c" stroke-width="1.4"/></svg>',
  brag: '<svg viewBox="0 0 64 64"><rect x="18" y="6" width="28" height="52" rx="6" fill="#1a0f0a" stroke="#f7efe2" stroke-width="2.5"/><rect x="22" y="13" width="20" height="34" rx="2" fill="#2aa392"/><path d="M32 19l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2-4.5-4.4 6.2-.9z" fill="#f2b632"/><circle cx="32" cy="52" r="2.4" fill="#f7efe2"/><path d="M8 18l5 3M7 30h6M8 42l5-3M56 18l-5 3M57 30h-6M56 42l-5-3" stroke="#f2b632" stroke-width="2.6" stroke-linecap="round"/></svg>',
  shop: '<svg viewBox="0 0 64 64"><rect x="8" y="10" width="48" height="16" rx="4" fill="#b9c2c8"/><rect x="12" y="26" width="40" height="28" rx="3" fill="#8a949b"/><path d="M22 30h20v6a10 10 0 01-20 0z" fill="#3a2116"/><circle cx="18" cy="18" r="3.4" fill="#2aa392"/><circle cx="46" cy="18" r="3.4" fill="#e2564a"/><rect x="24" y="47" width="16" height="5" rx="2" fill="#5a6066"/><path d="M50 4l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L41 11l6-1z" fill="#f2b632"/></svg>'
};
function navGoals() { return { home: () => openHome(), journey: () => openJourney(), play: () => navPlay(), shop: () => openShop(), more: () => openMore(),
  farms: () => openPantry(), camps: () => { campTab = 'camps'; openCamps(); }, cup: () => { gpTab = 'cup'; openCup(); }, stars: () => openStars(true),
  recipes: () => openRecipes(), quests: () => openQuests(), settings: () => openSettings(), brag: () => openBrag(),
  practice: () => openArtPractice(), inbox: () => openInbox(), controls: () => openArtCalibration(null), about: () => openAbout(), rate: () => openAbout('rate'),
  install: () => { if (window.bcInstall) window.bcInstall(); },
  barista: () => { gdClose(); if (navRunning()) { toast('Set up your barista after this shift'); return; } charSetup(S.char ? 'edit' : 'ask'); },
  level: () => navStat('level'), coins: () => navStat('coins'), rating: () => navStat('rating'), fame: () => navStat('fame') }; }
// A top-bar number (or the level badge) opens its guide as a pop-up over whatever is on screen; the page underneath never changes.
// Tapping the same number again, the X or the dark area closes it. During a shift the clock and the guests wait while it is open.
var GD = { k: null };
const GD_PILL = { level: 'lvlBadge', coins: 'coinStat', rating: 'repStat', fame: 'fameStat' };
function navStat(k) {
  if (GD.k === k) { gdClose(); return; }
  const html = k === 'level' ? meBlock() : k === 'coins' ? gdCoins() : k === 'rating' ? gdRating() : gdFame();
  if (!html) { gdClose(); return; }
  let p = $('gdPop');
  if (!p) {
    p = document.createElement('div'); p.id = 'gdPop'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
    p.innerHTML = '<div id="gdBox"><button id="gdClose" class="icon-btn" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div id="gdBody"></div></div>';
    document.body.appendChild(p);
    p.addEventListener('click', e => { if (e.target === p || (e.target.closest && e.target.closest('#gdClose'))) gdClose(); });
  }
  $('gdBody').innerHTML = html; $('gdBox').classList.toggle('gdLv', k === 'level'); p.hidden = false; $('gdBox').scrollTop = 0;
  GD.k = k; document.body.classList.add('gdOn');
  for (const [kk, id] of Object.entries(GD_PILL)) { const b = $(id); if (b) { b.classList.toggle('gdSel', kk === k); b.setAttribute('aria-expanded', kk === k ? 'true' : 'false'); } }
  if (G.running && !G.ended) G.gdOpen = true;
}
function gdClose() {
  const p = $('gdPop'); if (p) p.hidden = true;
  GD.k = null; G.gdOpen = false; document.body.classList.remove('gdOn');
  for (const id of Object.values(GD_PILL)) { const b = $(id); if (b) { b.classList.remove('gdSel'); b.setAttribute('aria-expanded', 'false'); } }
}
function openCoins() { navStat('coins'); }
function openRating() { navStat('rating'); }
function openFame() { navStat('fame'); }
function navGo(k) {
  const f = navGoals()[k]; if (!f) return;
  if (k === 'farms' || k === 'camps' || k === 'cup' || k === 'stars') { S.navSeen = S.navSeen || {}; if (!S.navSeen[k]) { S.navSeen[k] = 1; save(); } }
  try { SFX.play(navIsTab() ? 'nav' : 'ui'); } catch (e) {}
  f();
}
function navIsTab() { return !!NAV.tabTap; }
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-go]'); if (!b || b.disabled) return; e.preventDefault(); if (b.closest('#gdPop')) { gdClose(); if (G.running && !G.ended) NAV.hub = true; } NAV.tabTap = !!b.closest('#nav'); navGo(b.dataset.go); NAV.tabTap = false; });
// ---- every button sounds, and every tap lands ----
// A button whose own code plays no sound gets a light click. A tap that the browser drops (a finger lifted on the
// same button, with no click following) is turned into a click, so buttons on pop-ups never feel dead.
const UI_SEL = 'button, a[href], [role="button"], label.stRow, label.bcCheck, .jnNode';
let uiClick = null, uiDown = null;
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest(UI_SEL); uiClick = { el: b, t: performance.now() }; if (b) b.__uiN = SFX.played; }, true);
window.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest(UI_SEL); if (!b || b.disabled || b.closest('#scene')) return; if (SFX.played === b.__uiN) SFX.play('ui'); });
document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const b = e.target && e.target.closest && e.target.closest('button'); uiDown = b && !b.disabled && !b.closest('#scene') ? { el: b, x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
document.addEventListener('pointerup', e => {
  const d = uiDown; uiDown = null; if (!d || e.pointerType === 'mouse') return;
  const b = e.target && e.target.closest && e.target.closest('button');
  if (b !== d.el || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || performance.now() - d.t > 900) return;
  setTimeout(() => { if (!document.contains(b) || b.disabled) return; if (uiClick && uiClick.el === b && uiClick.t >= d.t) return; b.click(); }, 320);
}, true);
function navRunning() { return G.running && !G.practice && !G.tutorial && !G.ended; }
function navPlay() { if (navRunning()) { closeSheet(); return; } startShift(); }
// invite-only places this player can see (exactly the featOn gates the old menu used)
function navPlaces() {
  const out = [];
  if (featOn('farms')) out.push({ k: 'farms', t: 'Farm partners', s: () => { const n = typeof farmPartners === 'function' ? farmPartners().length : 0; return n ? `${n} of ${FARMS.length} partners · beans` : 'Win your first farm'; }, art: () => beanArt(BEAN[FARMS[0].id], 60), c: 'green' });
  if (featOn('camps')) out.push({ k: 'camps', t: 'Barista camps', s: () => { const enr = CAMPS.find(c => S.camps.enr[c.id] && !S.camps.grad[c.id]); return !campsUnlocked() ? 'For seasoned baristas' : enr ? `Studying at ${enr.n}` : `${campGradCount()} of ${CAMPS.length} graduated`; }, art: () => campFace('nena', 'nvFace'), c: 'violet', id: 'cpHomeBtn' });
  if (featOn('camps')) out.push({ k: 'cup', t: 'Golden Pitcher Cup', s: () => { const nx = GP_LV.find(l => !S.gpc.won[l.id]); return !gpUnlocked() ? 'Graduate a camp to enter' : nx ? `Next: ${nx.n} · fame ${S.gpc.fame}` : `Champion · fame ${S.gpc.fame}`; }, art: () => gpTrophySVG(GP_LV[3], 46), c: 'gold', id: 'gpHomeBtn' });
  if (featOn('camps') && typeof starTileSub === 'function') out.push({ k: 'stars', t: 'Star guests', s: () => starTileSub(), art: () => starTileArt(), c: 'rose', id: 'stHomeBtn' });
  return out;
}
function navNew(k) { return !(S.navSeen && S.navSeen[k]); }
function navAffordable() { return GEAR.filter(g => { const nx = g.tiers[tier(g.id) + 1]; return g.group !== 'Farm stall' && nx && S.coins >= nx.cost; }).length; }
function navQuestNear() { return (S.quests || []).filter(q => q.prog / q.need >= 0.6 && q.prog < q.need).length; }
function navTile(o) {
  const sub = typeof o.s === 'function' ? o.s() : o.s, art = typeof o.art === 'function' ? o.art() : o.art;
  const tag = o.badge ? `<i class="nvTag${o.badge === 'NEW' ? ' new' : ''}">${o.badge}</i>` : '';
  return `<button class="nvTile c-${o.c}${o.wide ? ' wide' : ''}" data-go="${o.k}"${o.id ? ` id="${o.id}"` : ''}><span class="nvArt">${art}</span><span class="nvTx"><b>${o.t}</b><small>${sub}</small></span>${tag}</button>`;
}
// the tiles on the café hub
function navHubTiles() {
  const qd = (S.quests || []).filter(q => q.prog >= q.need).length, near = navQuestNear(), unl = DRINKS.filter(d => d.lvl <= S.lvl).length;
  const tiles = [
    { k: 'quests', t: 'Daily quests', s: S.quests.length ? `${S.quests.length} active${near ? ` · ${near} almost done` : ''}` : 'New quests soon', art: NAV_ART.quests, c: 'teal', badge: near ? String(near) : '' },
    { k: 'recipes', t: 'Recipe book', s: `${unl} of ${DRINKS.length} drinks`, art: NAV_ART.recipes, c: 'amber' },
    { k: 'practice', t: 'Practice latte art', s: 'Pour with no guests', art: NAV_ART.practice, c: 'rose' },
    { k: 'brag', t: 'Brag & challenge', s: 'Share your best card', art: NAV_ART.brag, c: 'blue' }
  ];
  const places = navPlaces().map(p => Object.assign(p, { badge: navNew(p.k) ? 'NEW' : '' }));
  return { tiles, places };
}
// ---- paint: active tab, badges, Play label, top-bar extras ----
function navBadge(k, v) {
  const b = document.querySelector(`#nav [data-go="${k}"] .nvB`); if (!b) return;
  b.hidden = !v; b.textContent = v === true ? '' : (v || ''); b.classList.toggle('dot', v === true);
}
function navPaint() {
  if (typeof NAV === 'undefined' || !NAV || !$('nav') || !S.jn) return;
  document.querySelectorAll('#nav [data-go]').forEach(b => { const on = b.dataset.go === NAV.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  navBadge('journey', jnClaimable() ? '!' : '');
  const af = navAffordable(); navBadge('shop', af ? String(af) : '');
  navBadge('home', NAV.tab !== 'home' && navPlaces().some(p => navNew(p.k)) ? true : '');
  const ur = typeof inboxUnread === 'function' ? inboxUnread() : 0; navBadge('more', ur ? String(ur) : '');
  if (typeof inboxPop === 'function' && !G.running) setTimeout(inboxPop, 700);
  const hub = document.body.classList.contains('hubOn');
  const fs = $('fameStat'); if (fs) { const on = hub && typeof gpOn === 'function' && gpOn() && S.gpc; fs.hidden = !on; if (on) $('fame').textContent = fmtK(S.gpc.fame || 0); topFit(); }
  const cs = $('clockStat'); if (cs) cs.classList.toggle('nvAway', hub && !G.running);
  const x = $('sheetClose'); if (x) x.classList.toggle('nvHide', hub && NAV.root);
}
// called by openSheet: is this a menu screen (tab bar on) or a sheet over the bar during play?
function navSheet(modal, prevOpen) {
  NAV.root = false;
  const hub = !modal && (!G.running || G.ended || NAV.hub);
  $('nav').hidden = !hub; document.body.classList.toggle('hubOn', hub); $('sheet').classList.toggle('hub', hub);
  const body = $('sheetBody'); body.classList.remove('slL', 'slR', 'swap');
  if (hub && prevOpen) { $('sheetBox').style.animation = 'none'; void body.offsetWidth; body.classList.add('swap'); } else $('sheetBox').style.animation = '';
  navPaint();
}
function navClosed() { NAV.hub = false; NAV.root = false; $('nav').hidden = true; document.body.classList.remove('hubOn'); $('sheet').classList.remove('hub'); navPaint(); }
// a tab's main screen calls this right after openSheet
function navSet(t, root) {
  const old = NAV.tab; NAV.tab = t; NAV.root = root !== false;
  const body = $('sheetBody');
  if (old !== t && $('sheet').classList.contains('hub')) { body.classList.remove('swap', 'slL', 'slR'); void body.offsetWidth; body.classList.add(NAV_ORDER.indexOf(t) > NAV_ORDER.indexOf(old) ? 'slR' : 'slL'); }
  navPaint();
}
// the X on a menu screen goes back to its tab; on a tab's own screen there is no X (use the tabs or Play)
function navBack() { if ($('sheet').classList.contains('hub') && !NAV.root) { navGoals()[NAV.tab](); return true; } return false; }
// ---- the "Me" screen: profile, difficulty, settings, controls, about ----
function navRow(k, ic, t, s, extra) { return `<button class="nvRow" data-go="${k}"><span class="nvRi">${ic}</span><span class="nvTx"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${extra || ''}<svg class="nvChev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`; }
const NAV_RI = {
  settings: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/><path d="M19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7.6 7.6 0 01-2 1.2l-.3 2h-4l-.3-2a7.6 7.6 0 01-2-1.2l-1.9.7-2-3.4 1.6-1.2a7.7 7.7 0 010-2.9L2.6 9.4l2-3.4 1.9.7a7.6 7.6 0 012-1.2l.3-2h4l.3 2a7.6 7.6 0 012 1.2l1.9-.7 2 3.4-1.6 1.2a7.7 7.7 0 010 2.9z"/></svg>',
  controls: '<svg viewBox="0 0 24 24"><path d="M5 20l4-11 6 6zM9 9l6-6 6 6-6 6"/></svg>',
  about: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  rate: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>',
  install: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  barista: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 21c.8-4.3 3.8-6.5 7.5-6.5s6.7 2.2 7.5 6.5"/><path d="M9.5 15.5L12 19l2.5-3.5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/></svg>'
};
// The level card and the six stat tiles at the top of the Me page. The level badge's pop-up uses the same HTML, so the two always match.
function meBlock() {
  const st = S.stats, need = xpNeed(S.lvl), fame = typeof gpOn === 'function' && gpOn() && S.gpc ? S.gpc.fame || 0 : null;
  const ch = typeof chBadge === 'function' ? chBadge() : '', nm = ch ? chName() : rankName(S.lvl);
  return `<div class="meCard${ch ? ' hasCh' : ''}">${ch || `<span class="meAv"><b>${S.lvl}</b><small>LEVEL</small></span>`}<span class="meTx"><span class="k">YOUR BARISTA</span><b>${chEsc(nm)}</b>${ch && nm !== rankName(S.lvl) ? `<small class="meRk">${rankName(S.lvl)} · Level ${S.lvl}</small>` : ch ? `<small class="meRk">Level ${S.lvl}</small>` : ''}
      <span class="meXp"><i style="width:${Math.min(100, S.xp / need * 100)}%"></i></span><small>${S.xp} / ${need} XP to level ${S.lvl + 1}</small></span></div>
    <div class="meStats"><div><b>${S.coins}</b><span>coins</span></div><div><b>${S.rep.toFixed(1)}</b><span>café rating</span></div>${fame != null ? `<div><b>${fame}</b><span>fame</span></div>` : `<div><b>${st.served}</b><span>drinks served</span></div>`}
      <div><b>${st.five}</b><span>five-star drinks</span></div><div><b>${st.bestShift}</b><span>best shift</span></div><div><b>${Math.round((st.bestArt || 0) * 100)}%</b><span>best latte art</span></div></div>${ch || navRunning() ? '' : '<button class="chMeet" data-go="barista"><span>✨</span>Create your barista: pick female or male</button>'}`;
}
function openMore() {
  openSheet(`${meBlock()}
    <h3>Difficulty</h3>${modePicker()}
    <h3>Game</h3><div class="nvRows">${navRow('barista', NAV_RI.barista, 'Your barista', S.char ? `${CH_G[S.char.g].word} · ${chEsc(chName())}` : 'Pick a female or male barista')}${navRow('settings', NAV_RI.settings, 'Settings & tutorial', (BC_FEAT_OPEN ? 'Sound, reminders, stats, progress' : 'Sound, reminders, early access, progress'))}${navRow('controls', NAV_RI.controls, 'Latte art controls', 'Tune how the pour feels')}${window.bcCanInstall && window.bcCanInstall() ? navRow('install', NAV_RI.install, 'Install the app', 'Full screen, plays offline') : ''}</div>
    <h3>Barista City</h3><div class="nvRows">${navRow('inbox', NAV_RI.inbox, 'Messages', inboxUnread() ? inboxUnread() + ' new' : 'Update notes and notes from Dijae', inboxUnread() ? `<i class="nvTag">${inboxUnread()}</i>` : '')}${navRow('rate', NAV_RI.rate, 'Rate it', 'Under a minute, keeps it free')}${navRow('about', NAV_RI.about, 'About', BC_VERSION)}</div>`, false);
  bindModePicker(openMore); navSet('more');
}

// ---- guides behind the top-bar numbers: what it is, where you stand, how to get more ----
function gdWay(ic, t, sub, val, on) { return `<div class="gdWay${on ? ' on' : ''}"><i>${ic}</i><span><b>${t}</b><small>${sub}</small></span>${val != null && val !== '' ? `<em>${val}</em>` : ''}</div>`; }
const GD_BEAN = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="7" ry="9.5" fill="#c98a4b"/><path d="M12 3c-3 5 3 13 0 18" stroke="#5a3320" stroke-width="1.6" fill="none"/></svg>';
const GD_STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="#f2b632"/></svg>';
const GD_TRO = '<svg viewBox="0 0 24 24"><path d="M7 4h10v3a5 5 0 01-10 0z" fill="#f2b632"/><path d="M7 5H4.5a2.5 2.5 0 005 2.5M17 5h2.5a2.5 2.5 0 01-5 2.5" stroke="#f2b632" stroke-width="1.6" fill="none"/><path d="M10.5 12h3v4h-3zM8 17h8v3H8z" fill="#f2b632"/></svg>';
function navNextGear() {
  let best = null; for (const g of GEAR) { if (g.group === 'Farm stall') continue; const nx = g.tiers[tier(g.id) + 1]; if (nx && (!best || nx.cost < best.cost)) best = { g, cost: nx.cost, name: nx.name }; } return best;
}
function gdCoins() {
  fillQuests();
  const st = S.stats, af = navAffordable(), nx = navNextGear(), qc = (S.quests || []).reduce((a, q) => a + (q.prog < q.need ? q.coins : 0), 0);
  const jn = S.jn ? jnCur().m.map(jnMis).filter(m => !S.jn.claimed[m.id]).reduce((a, m) => a + (m.c || 0), 0) : 0, jReady = typeof jnClaimable === 'function' && jnClaimable();
  const jar = tier('tipjar') > 0;
  return `<div class="gdHero c-amber"><span class="gdIc">${GD_BEAN}</span><span><span class="gdBig">${S.coins}</span><small>coins to spend · ${st.served} drinks served over ${st.shifts} shifts</small></span></div>
    ${nx ? `<p class="note" style="margin-top:12px!important">${af ? `You can buy <b style="color:var(--gold)">${af} upgrade${af > 1 ? 's' : ''}</b> right now.` : `Next upgrade: <b>${nx.g.name}</b> (${nx.name}) for ${nx.cost}. You need <b style="color:var(--gold)">${nx.cost - S.coins} more</b>.`}</p>
      ${!af ? `<div class="gdBar"><i style="width:${Math.min(100, S.coins / nx.cost * 100)}%"></i></div>` : ''}` : '<p class="note">Every upgrade is maxed. Coins now go to the farm stall and the cups.</p>'}
    <h3>How to earn more</h3><div class="gdWays">
      ${gdWay('1', 'Make each drink right', 'A perfect drink pays up to 1.4 times its price. A sloppy one pays about half.')}
      ${gdWay('2', 'Serve fast for tips', 'Tips grow with quality and how much patience the guest has left.' + (jar ? ' Your tip jar adds 20%.' : ' The tip jar upgrade adds 20%.'), '', jar)}
      ${gdWay('3', 'Pour latte art', 'Art on a drink that didn\u2019t ask for it earns an extra art tip.')}
      ${gdWay('4', 'Chain drinks into combos', 'Serve the next guest within 12 seconds. Each link adds coins.')}
      ${gdWay('5', 'Finish an S shift', 'No walkouts and 4.6 stars or more: +40 coins.')}
      ${gdWay('6', 'Daily quests', 'Finish a quest and a new one takes its place.', qc ? '+' + qc : '')}
      ${gdWay('7', 'Journey missions and chests', jReady ? 'You have a reward ready to claim.' : 'Claim each mission, then open the stage chest.', jn ? '+' + jn : '', jReady)}
    </div>
    <div class="gdAct"><button class="big warm" data-go="shop">Upgrades</button><button class="big" data-go="${jReady ? 'journey' : 'quests'}">${jReady ? 'Claim reward' : 'Daily quests'}</button></div>`;
}
function gdRating() {
  const st = S.stats, r = S.rep, after = s => Math.min(5, r * 0.9 + s * 0.1).toFixed(2), goal = 4.5, toGoal = r >= goal ? 0 : Math.ceil(Math.log((5 - goal) / (5 - r)) / Math.log(0.9));
  const pct = st.served ? Math.round(st.five / st.served * 100) : 0;
  return `<div class="gdHero c-gold"><span class="gdIc">${GD_STAR}</span><span><span class="gdBig">${r.toFixed(1)}</span><small>café rating out of 5 · ${pct}% of your drinks were five-star</small></span></div>
    <p class="note" style="margin-top:12px!important">Your rating follows your recent drinks. Each drink pulls it a little toward that drink's stars.</p>
    <div class="gdWays">
      ${gdWay('5★', 'Next drink at five stars', 'Your rating goes to ' + after(5) + '.', '+' + (after(5) - r).toFixed(2), true)}
      ${gdWay('3★', 'Next drink at three stars', 'Your rating goes to ' + after(3) + '.', (after(3) - r).toFixed(2))}
      ${r < goal ? gdWay('4.5', 'The Master barista goal', `About ${toGoal} five-star drink${toGoal > 1 ? 's' : ''} in a row gets you to 4.5.`) : gdWay('4.5', 'Master barista goal', 'You\u2019re above 4.5. Keep it there as you level up.', '', true)}
    </div>
    <h3>How to raise it</h3><div class="gdWays">
      ${gdWay('1', 'Match the order exactly', 'Right cup, right shot, right milk and foam. Check the ticket before you serve.')}
      ${gdWay('2', 'Serve before patience runs out', 'A guest who walks out pulls a high rating down. You\u2019ve had ' + st.walkouts + ' walkout' + (st.walkouts === 1 ? '' : 's') + '.')}
      ${gdWay('3', 'Pull perfect shots and steam well', 'The shot and milk meters on the bar show the sweet spot.')}
      ${gdWay('4', 'Pour the art they asked for', 'A clean heart, tulip or rosetta lifts the stars.')}
    </div>
    <div class="res" style="margin-top:12px"><div><b>${st.five}</b><span>five-star drinks</span></div><div><b>${st.bestStreak || 0}</b><span>best five-star streak</span></div><div><b>${st.walkouts}</b><span>walkouts</span></div></div>
    <div class="gdAct"><button class="big warm" data-go="recipes">Recipe book</button><button class="big" data-go="practice">Practice latte art</button></div>`;
}
function gdFame() {
  if (!(typeof gpOn === 'function' && gpOn() && S.gpc)) return '';
  const c = S.gpc, next = GP_LV.find(l => !c.won[l.id]), won = GP_LV.filter(l => c.won[l.id]);
  return `<div class="gdHero c-violet"><span class="gdIc">${GD_TRO}</span><span><span class="gdBig">${c.fame || 0}</span><small>fame · ${won.length} of ${GP_LV.length} cups won · ${c.roundsWon || 0} rounds won</small></span></div>
    <p class="note" style="margin-top:12px!important">Fame comes from the Golden Pitcher Cup. It shows how well known your café is, and the Journey asks for it.</p>
    <h3>Each cup's fame</h3><div class="gdWays">${GP_LV.map(l => gdWay(c.won[l.id] ? '✓' : l.lv, l.n, c.won[l.id] ? 'Won' : `Opens at level ${l.lv} · ${l.fee} coins to enter · win ${l.win} coins`, '+' + l.fame, !!c.won[l.id])).join('')}</div>
    <h3>How to earn more</h3><div class="gdWays">
      ${gdWay('1', 'Graduate from a camp', 'The cup opens once you graduate from a Barista camp.')}
      ${gdWay('2', 'Win cup rounds', 'Set art, free pour and the mirror pair. The judges score each one.')}
      ${gdWay('3', 'Hang plaques', 'Plaques on your wall add tips to every latte art drink.')}
    </div>
    <div class="gdAct"><button class="big warm" data-go="camps">Barista camps</button><button class="big" data-go="cup">${next ? 'Open the cup' : 'Your trophies'}</button></div>`;
}
// ---------------- Install on iPhone / iPad (Safari > Share > Add to Home Screen, no App Store) ----------------
// Dijae's ask (Dec 30): when the game sees an iPhone player who hasn't installed it, show the steps in Settings,
// make sure every such player sees it, and offer it only when they are not playing. Hidden once installed.
// Players inside Messenger / Facebook / Instagram etc. are told to open the game in Safari first.
// Dev preview: ?ios=1 (Safari), ?ios=fb (Messenger browser), ?ios=chrome, ?ios=app (installed app, first open).
const INS_K = 'barista-city-ios-offer', INS_ARRIVED_K = 'barista-city-ios-arrived', INS_SNOOZE = 2 * 864e5;
function insForce() { try { return window.BC_ENV === 'dev' ? new URLSearchParams(location.search).get('ios') : null; } catch (e) { return null; } }
function insIos() { if (insForce()) return true; const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1); }
function insApp() {
  const f = insForce(); if (f) return f === 'app';
  return !!navigator.standalone || !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
}
const INS_INAPP = [[/FBAN\/Messenger|MessengerForiOS|Messenger/, 'Messenger'], [/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'], [/LinkedInApp/, 'LinkedIn'], [/TikTok|musical_ly|BytedanceWebview/, 'TikTok'], [/Line\//, 'LINE'], [/MicroMessenger/, 'WeChat'], [/Snapchat/, 'Snapchat'], [/Twitter/, 'X'], [/GSA\//, 'the Google app']];
// 'inapp' (an app's own browser), 'other' (Chrome, Firefox, Edge on iPhone) or 'safari'
function insWhere() {
  const f = insForce(); if (f === 'fb') return 'inapp'; if (f === 'chrome') return 'other'; if (f) return 'safari';
  const u = navigator.userAgent || '';
  if (INS_INAPP.some(([re]) => re.test(u))) return 'inapp';
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/.test(u)) return 'other';
  return 'safari';
}
function insAppName() { if (insForce() === 'fb') return 'Messenger'; const u = navigator.userAgent || '', hit = INS_INAPP.find(([re]) => re.test(u)); return hit ? hit[1] : 'this app'; }
function insIosVer() { const m = (navigator.userAgent || '').match(/OS (\d+)[_.](\d+)/); return m ? +m[1] + +m[2] / 100 : 0; }   // 0 = can't tell (iPad desktop mode)
function insNeeded() { return insIos() && !insApp(); }
const INS_SVG = {
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  dots: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'
};
const insIc = k => `<svg class="insIc ${k}" viewBox="0 0 24 24" aria-hidden="true">${INS_SVG[k]}</svg>`;
// The game's own address, without the query, so a copied link opens the same game in Safari.
function insBase() { return location.href.split('#')[0].split('?')[0]; }
async function insCopy(txt, msgId, ok) {
  const m = $(msgId);
  try { await navigator.clipboard.writeText(txt); if (m) m.textContent = ok; try { SFX.play('ding'); } catch (e) {} }
  catch (e) { if (m) { m.innerHTML = 'Press and hold to copy:'; const t = document.createElement('textarea'); t.className = 'insCode'; t.readOnly = true; t.rows = 3; t.value = txt; m.appendChild(t); t.select(); } }
}
function insHasCafe() { return typeof mvHasOwn === 'function' && mvHasOwn(); }

// The guide. back = what Got it returns to (Settings reopens Settings).
function openInstall(back) {
  const where = insWhere(), cafe = insHasCafe(), v = insIosVer(), ipad = /iPad/.test(navigator.userAgent || '') || (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);
  const step = (n, ic, html) => `<li><span class="insN">${n}</span><span class="insT">${html}</span>${ic ? insIc(ic) : ''}</li>`;
  const safariSteps = (from) => `<ol class="insSteps">
      ${step(from, 'share', `Tap the <b>Share</b> button ${ipad ? 'at the top of the screen' : 'at the bottom of the screen'}.`)}
      ${step(from + 1, 'add', 'Scroll down and tap <b>Add to Home Screen</b>.')}
      ${step(from + 2, '', 'Tap <b>Add</b> at the top right.')}
      ${step(from + 3, 'phone', 'Open <b>Barista City</b> from your Home Screen.')}</ol>`;
  let body = '';
  if (where === 'inapp') body = `
    <div class="insBox"><b>First, open the game in Safari.</b> You're in ${insAppName()}'s own browser, and it can't add games to your Home Screen.</div>
    <ol class="insSteps">
      ${step(1, 'dots', 'Tap the <b>•••</b> menu at the top or bottom corner of the screen.')}
      ${step(2, 'compass', 'Tap <b>Open in Safari</b>. It may say <b>Open in browser</b>.')}</ol>
    <p class="note">No such menu? Copy the game link and paste it into Safari.${cafe ? ' The link carries your café, so your progress comes along.' : ''}</p>
    <button class="big warm" id="insLink">Copy the game link</button><p class="note insMsg" id="insLinkMsg"></p>
    <h3 class="insH">Then, in Safari</h3>${safariSteps(3)}`;
  else if (where === 'other') body = `
    <div class="insBox"><b>Safari works best for this.</b> Copy the game link, then paste it into Safari.${cafe ? ' The link carries your café, so your progress comes along.' : ''}</div>
    <button class="big warm" id="insLink">Copy the game link</button><p class="note insMsg" id="insLinkMsg"></p>
    <h3 class="insH">Then, in Safari</h3>${safariSteps(1)}`;
  else body = `${cafe ? `<div class="insBox"><b>Bring your café along.</b> The Home Screen app can start with a save of its own. Tap <b>Copy my café</b> first. When the app opens, it offers to bring your café over.</div>
    <button class="big warm" id="insCafe">Copy my café</button><p class="note insMsg" id="insCafeMsg"></p>` : ''}${safariSteps(1)}`;
  openSheet(`<div class="ftCard insCard"><span class="ftK">INSTALL ON ${ipad ? 'IPAD' : 'IPHONE'}</span><h2>Put Barista City on your Home Screen</h2>
    <p class="note">Free, with no App Store. It opens full screen like an app, works offline, and can send you update notifications.</p>
    ${body}
    ${v && v < 16.04 ? '<p class="note">Notifications need iOS 16.4 or later. The game still installs and plays on this iPhone.</p>' : ''}
    <button class="big" id="insDone">Got it</button></div>`, false);
  const linkFor = async () => cafe ? insBase() + '#bcmove=' + await mvPack() : insBase();
  if ($('insLink')) $('insLink').onclick = async () => insCopy(await linkFor(), 'insLinkMsg', 'Copied. Open Safari, tap the address bar, paste it and go.');
  if ($('insCafe')) $('insCafe').onclick = async () => insCopy(await mvPack(), 'insCafeMsg', 'Copied. Now add the game to your Home Screen.');
  $('insDone').onclick = () => { try { SFX.play('pop'); } catch (e) {} if (back) back(); else closeSheet(); };
}

// The offer: only on the café home (never in a shift, the tutorial or over another pop-up), once per visit, and again 2 days after Not now.
function insOfferDue() {
  if (!insNeeded() || typeof S === 'undefined' || !S.welcomed || !S.char) return false;
  if (navRunning() || G.tutorial) return false;
  if (typeof bcBreakFree === 'function' && !bcBreakFree()) return false;     // one offer card per break (telemetry.js)
  let t = 0; try { t = +JSON.parse(localStorage.getItem(INS_K) || '{}').t || 0; } catch (e) {}
  return insForce() ? true : Date.now() - t > INS_SNOOZE;
}
function insQuiet() {   // the home sheet is showing and nothing sits on top of it
  const vis = id => { const e = $(id); return e && !e.hidden && e.style.display !== 'none'; };
  return !$('sheet').hidden && !!($('openBtn') || $('resumeBtn')) && !vis('chOv') && !vis('mvDev') && !vis('inPop') && !vis('tour') && !vis('jnFx');
}
// Waits for a quiet moment on the café home: on a fresh open it lets the update notes and messages pop up first (about 3 s after load).
const INS_T0 = Date.now();
function insMaybe() {
  if (insMaybe.done || insMaybe.wait || !insOfferDue()) return;
  let tries = 0;
  const tick = () => {
    insMaybe.wait = null;
    if (insMaybe.done || !insOfferDue()) return;
    if (!$('openBtn') && !$('resumeBtn')) return;                               // left the café home: the next visit tries again
    if (Date.now() - INS_T0 < 7000 || !insQuiet()) { if (++tries < 40) insMaybe.wait = setTimeout(tick, 1500); return; }
    insShow();
  };
  insMaybe.wait = setTimeout(tick, Date.now() - INS_T0 < 7000 ? 7000 - (Date.now() - INS_T0) : 1200);
}
function insShow() {
  insMaybe.done = true;
  try { bcBreakTake(); } catch (e) {}
  try { const o = JSON.parse(localStorage.getItem(INS_K) || '{}'); localStorage.setItem(INS_K, JSON.stringify({ t: Date.now(), n: (o.n || 0) + 1 })); } catch (e) {}
  const inapp = insWhere() !== 'safari';
  const el = jnFx(`<span class="jnIc huge insBig">${insIc('add')}</span>
    <h2>Add Barista City to your Home Screen</h2>
    <p>${inapp ? 'Open the game in Safari, then add it to your Home Screen. It takes a few taps and no App Store.' : 'It takes three taps in Safari, with no App Store.'}</p>
    <p class="note">It opens full screen like an app, works offline, and can send you update notifications.</p>
    <button class="big" id="insYes">Show me how</button><button class="big warm" id="insNo">Not now</button>`);
  el.querySelector('.jnRay').remove();
  $('insYes').onclick = () => { try { SFX.play('pop'); } catch (e) {} jnFxClose(); openInstall(openHome); };
  $('insNo').onclick = () => { try { SFX.play('pop'); } catch (e) {} jnFxClose(); toast('You can find the steps in Settings any time.'); };
}

// First open of the installed app with an empty café: offer to bring the café over from Safari.
function insArrive() {
  if (!insIos() || !insApp() || insHasCafe()) return false;
  try { if (localStorage.getItem(INS_ARRIVED_K)) return false; } catch (e) {}
  const done = () => { try { localStorage.setItem(INS_ARRIVED_K, '1'); } catch (e) {} };
  openSheet(`<div class="ftCard insCard"><span class="ftK">WELCOME TO THE APP</span><h2>Played in Safari before?</h2>
    <p class="note">If you tapped <b>Copy my café</b> in Safari, paste it here and your café comes with you. New here? Start fresh.</p>
    <textarea id="insIn" class="insCode" rows="3" placeholder="Your café code"></textarea>
    <div class="pair"><button class="big warm" id="insPaste">Paste</button><button class="big" id="insUse">Bring my café</button></div>
    <p class="note insMsg" id="insInMsg"></p>
    <button class="ftLater" id="insFresh">Start fresh</button></div>`, true);
  $('insPaste').onclick = async () => { try { $('insIn').value = await navigator.clipboard.readText(); } catch (e) { $('insInMsg').textContent = 'Press and hold the box, then tap Paste.'; } };
  $('insUse').onclick = async () => {
    const j = await mvUnpack($('insIn').value);
    if (!j) { $('insInMsg').textContent = "That doesn't look like a café code. Go back to Safari and tap Copy my café again."; return; }
    done(); window.__bcHold = true;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); sessionStorage.setItem('bc-ins-in', '1'); } catch (e) {}
    location.reload();
  };
  $('insFresh').onclick = () => { done(); closeSheet(); openHome(); };
  return true;
}
try { if (sessionStorage.getItem('bc-ins-in')) { sessionStorage.removeItem('bc-ins-in'); setTimeout(() => toast('Your café came with you. Enjoy the app!', 'good'), 900); } } catch (e) {}
// Settings: the install card, only while it isn't installed.
function insSettingsHtml(hd) {
  if (!insNeeded()) return '';
  const where = insWhere();
  return `<section class="stCard stIns" id="stIns">${hd('phone', 'Install on ' + (/iPad/.test(navigator.userAgent || '') ? 'iPad' : 'iPhone'))}
    <p class="note stTop">${where === 'inapp' ? `You're in ${insAppName()}'s browser. Open the game in Safari first, then add it to your Home Screen.` : where === 'other' ? 'Open the game in Safari, then add it to your Home Screen.' : 'Add the game to your Home Screen from Safari: no App Store, full screen, works offline.'} Installing also lets the game send you update notifications.</p>
    <button class="big" id="insOpen">Show me how</button></section>`;
}
// test hooks are added in pause.js (window.__bc is made later, in sheets.js)

// ---------------- Sheets ----------------
function openSheet(html, modal) {
  const prevOpen = !$('sheet').hidden;
  $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('sheet').style.display = 'flex'; $('sheet').dataset.modal = modal ? '1' : '';
  $('sheetBox').scrollTop = 0; navSheet(modal, prevOpen);
}
function closeSheet() {
  $('sheet').hidden = true; $('sheet').style.display = 'none'; clearTimeout(resultTimer); navClosed();
  if (G.practice && !G.guests.some(g => g.state !== 'leaving')) endPractice();
}
function heroCup() { const s = specFor(DRINK.cappuccino, 20, false), d = idealDrink(s); return cupSVG('cap', d); }
function modePicker() {
  const cur = S.settings.mode || 'easy', ic = { easy: '<path d="M5 12l4 4 10-10"/>', barista: '<path d="M4 9h13v5a6 6 0 01-6 6h-1a6 6 0 01-6-6z"/><path d="M17 11h1.5a2.5 2.5 0 010 5H17"/>', pro: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>' };
  return `<div class="mdSeg" role="radiogroup" aria-label="Difficulty">${Object.entries(MODES).map(([k, m]) => `<button class="mdOpt${cur === k ? ' on' : ''}" data-mode="${k}" role="radio" aria-checked="${cur === k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><b>${m.name}</b><small>${m.pay === 1 ? 'Coins ×1' : m.pay > 1 ? 'Coins +15%' : 'Coins ×0.9'}</small></button>`).join('')}</div><p class="mdTxt">${MODES[cur].text}</p>`;
}
function bindModePicker(reopen) { document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.settings.mode = b.dataset.mode; save(); reopen(); applyHint(); }); }
function openHome() {
  fillQuests(); if (!S.jn) jnInit();
  const goalDone = S.lvl >= GOAL_LEVEL && S.rep >= 4.5;
  const running = navRunning(), H = navHubTiles();
  const events = farmHome();
  openSheet(`<div class="jnStreet hbHero">${JN_STREET}<span class="jnWho"><b>${S.lvl}</b>${rankName(S.lvl)}</span></div>
    ${running ? '<button class="big hbGo" id="resumeBtn">Back to the bar</button>' : `<button class="big hbGo" id="openBtn">${S.tutDone ? 'Open the café' : 'Start the tutorial'}</button>`}
    ${insNeeded() ? `<button class="stLink insStrip" id="insStrip"><span class="stI"><svg viewBox="0 0 24 24" aria-hidden="true">${INS_SVG.add}</svg></span><span><b>Add to your Home Screen</b><small>Full screen, works offline, update notifications</small></span><svg class="nvChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : ''}
    <p class="note hbGoal">${goalDone ? 'You did it: Master barista with a 5-star café. Keep going for Coffee legend.' : `Goal: reach Master barista (level ${GOAL_LEVEL}) with a café rating of 4.5+ stars.`}</p>
    <h3 class="hbH">Your café</h3><div class="nvGrid">${H.tiles.map(navTile).join('')}</div>
    ${H.places.length ? `${BC_FEAT_OPEN ? '<h3 class="hbH">Farms, camps &amp; stars</h3>' : '<h3 class="hbH">Early access <span class="hbPill">invite</span></h3>'}<div class="nvGrid">${H.places.map(navTile).join('')}</div>` : ''}
    ${events ? `<div class="hbEvents">${events}</div>` : ''}
    ${S.tutDone ? `<h3 class="hbH">Barista journey</h3>${jnBoard()}` : ''}`, false);
  if ($('openBtn')) $('openBtn').onclick = startShift;
  if ($('resumeBtn')) $('resumeBtn').onclick = closeSheet;
  if ($('insStrip')) $('insStrip').onclick = () => { try { SFX.play('tap'); } catch (e) {} openInstall(openHome); };
  jnBind(openHome); farmBindHome(openHome); jnDot(); navSet('home');
  if (insArrive()) return;                                    // installed iPhone app, first open: bring the café over from Safari
  const busy = charCheck();
  if (!busy && !S.welcomed) welcome(); else if (!busy) insMaybe();   // iPhone install offer, only when nothing else is up
}
function welcome() {
  S.welcomed = true; save();
  openSheet(`<h2>Welcome behind the bar</h2>
    <p>You're the barista, and the bar is yours to work with your hands. Guests order at the counter, your machines are on the back bar, and your cups, syrups and milk are in front of you.</p>
    <ul class="checks">
      <li class="g"><i>1</i><span>Drag the real tools<small>Drag the portafilter to the grinder, tamp it, lock it in, slide a cup under, steam the pitcher and pour.</small></span></li>
      <li class="g"><i>2</i><span>Machines keep working<small>The grinder, the shot and the steam wand run by themselves while you start the next drink.</small></span></li>
      <li class="g"><i>3</i><span>Follow the glow<small>In Easy mode the item to drag glows and a dotted path shows where it goes.</small></span></li>
    </ul>
    <button class="big" id="wOk">Start the tutorial</button>`, false);
  $('wOk').onclick = startShift;
}
// Each quest still open gets a small Play button: one tap opens the café (or goes back to the bar mid-shift) to work on it.
function questCard(q) { const open = q.prog < q.need;
  return `<div class="card qCard"><b>${q.text}</b><span class="pill">+${q.coins}</span><div class="sub"><div class="goalbar"><i style="width:${Math.min(100, q.prog / q.need * 100)}%;background:var(--teal)"></i></div>${Math.min(q.prog, q.need)} / ${q.need} · ${q.xp} XP</div>${open ? `<button class="qPlay" data-go="play" aria-label="Play to finish: ${q.text}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>Play</button>` : ''}</div>`; }
function openQuests() {
  fillQuests();
  const st = S.stats, fav = Object.entries(st.drinks).sort((a, b) => b[1] - a[1])[0];
  openSheet(`<h2>Daily quests</h2><p class="note">Finish one and a new one takes its place. Your main missions are on the Barista Journey.</p><div class="list">${S.quests.map(questCard).join('')}</div>
    <h3>Your record</h3><div class="res"><div><b>${st.shifts}</b><span>shifts</span></div><div><b>${st.served}</b><span>drinks</span></div><div><b>${st.five}</b><span>five-star drinks</span></div>
    <div><b>${st.bestShift}</b><span>best shift points</span></div><div><b>${Math.round(st.bestArt * 100)}%</b><span>best latte art</span></div><div><b>${st.walkouts}</b><span>walkouts</span></div></div>
    ${fav ? `<p>Most made: <b>${DRINK[fav[0]].name}</b> (${fav[1]}).</p>` : ''}`, false);
}
let recTab = 'drinks', recCat = 'all';
// Drink groups in the recipe book. A drink can set cat itself; otherwise its recipe decides.
const REC_CATS = [['all', 'All'], ['espresso', 'Espresso'], ['milk', 'Milk drinks'], ['sweet', 'Sweet'], ['cold', 'Iced & cold']];
function drinkCat(d) {
  if (d.cat) return d.cat;
  if (d.cold || d.ice || d.iceCream) return 'cold';
  if (d.pumps) return 'sweet';
  if (d.milk) return 'milk';
  return 'espresso';
}
function recCatRow() {
  return `<div class="tabs recCats">${REC_CATS.map(([k, t]) => { const n = k === 'all' ? DRINKS.length : DRINKS.filter(d => drinkCat(d) === k).length;
    return n ? `<button data-rc="${k}" class="${recCat === k ? 'on' : ''}">${t} <span class="n">${n}</span></button>` : ''; }).join('')}</div>`;
}
function openRecipes() {
  if (!REC_CATS.some(([k]) => k === recCat)) recCat = 'all';
  const shown = DRINKS.filter(d => recCat === 'all' || drinkCat(d) === recCat);
  const hpSw = `<label class="pracHelp${hpOn() ? '' : ' off'}"><input type="checkbox" id="pracHelp"${hpPracOn() ? ' checked' : ''}${hpOn() ? '' : ' disabled'}><span><b>Practice with helpers</b><small>${hpOn() ? 'Your helpers do their part at their level. Practice gives them no training and you no coins.' : 'Hire a helper in the shop (Café tab) to practice with them.'}</small></span></label>`;   // build 142 (helpers.js)
  const body = recTab === 'drinks' ? `${recCatRow()}${hpSw}<div class="list">${shown.map(d => { const s = specFor(d, S.lvl, false), lock = d.lvl > S.lvl, steps = buildSteps(s);
      return `<div class="recipe" style="${lock ? 'opacity:.55' : ''}">${cupSVG(d.cup, idealDrink(s))}<div><b>${d.name}</b><p>${d.info}</p>
      <div class="spec">${steps.map((k, i) => `${i + 1}. ${STEP[k].name}: ${stepDetail({ spec: s, steps, drink: newDrink() }, k)}`).join('<br>')}</div>
      ${lock ? `<span class="pill">Unlocks at level ${d.lvl}</span>` : `<button class="chip" data-prac="${d.id}">Practice this drink</button>`}</div></div>`; }).join('')}</div>`
    : recTab === 'tech' ? technique() : gearGuide();
  openSheet(`<h2>Recipe book</h2><div class="tabs"><button data-rt="drinks" class="${recTab === 'drinks' ? 'on' : ''}">Drinks</button><button data-rt="tech" class="${recTab === 'tech' ? 'on' : ''}">Technique</button><button data-rt="gear" class="${recTab === 'gear' ? 'on' : ''}">Equipment</button></div>${body}`, false);
  document.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { recTab = b.dataset.rt; openRecipes(); });
  document.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { if (recCat !== b.dataset.rc) { recCat = b.dataset.rc; openRecipes(); } });
  { const ph = $('pracHelp'); if (ph) ph.onchange = () => { S.settings.pracHelp = ph.checked; save(); }; }
  document.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { if (G.running && !G.practice) { toast('Finish the shift first'); return; } startPractice(b.dataset.prac); });
}
function technique() {
  const T = [['Dose', 'Weigh 18 g of fresh ground coffee into a double basket. Consistent dose, consistent shot.'],
    ['Ratio', 'Espresso is about 1:2: 18 g in, 36 g out. Ristretto is 1:1, lungo about 1:3.'],
    ['Time', 'A double takes 25–30 seconds. Too fast tastes sour (grind finer). Too slow tastes bitter (grind coarser).'],
    ['Static', 'A light mist of water on the beans before grinding stops static, so grounds don\u2019t cling to the grinder and the dose stays full.'],
    ['Distribution and tamp', 'Stir out clumps with a WDT tool, level the coffee bed so water flows evenly, then tamp straight down at about 15 kg. Uneven beds cause channeling.'],
    ['Puck screen', 'A thin metal screen on top of the tamped puck spreads the water from the group evenly, so it can\u2019t dig a channel through one spot.'],
    ['Work in parallel', 'Start steaming the milk while the shot pulls. Both finish together and the drink is fresh.'],
    ['Freshness', 'A shot loses its crema within about half a minute, and steamed milk separates if it waits. Pour soon.'],
    ['Stretching and texturing', 'The wand tip at the surface pulls in air (stretching, the "tss" sound). Deeper, it spins the milk into glossy microfoam.'],
    ['Temperature', 'Stop at 55–65 °C. Past 70 °C milk scalds and loses its sweetness.'],
    ['Foam by drink', 'Flat white and cortado: thin. Latte: silky. Cappuccino: thick. Macchiato: a dollop.'],
    ['Order of building', 'Syrup before the shot. Long black: water first. Iced: ice, cold milk, then the shot. Caramel macchiato: milk first, shots on top.']];
  return `<div class="list">${T.map(([h, p]) => `<div class="card"><b>${h}</b><div class="sub" style="color:var(--cream2)">${p}</div></div>`).join('')}</div>`;
}
function gearGuide() {
  return `<div class="list">${GEAR.filter(g => g.group !== 'Café').map(g => `<div class="card"><b>${g.name}</b><div class="sub">${g.tiers.map((t, i) => `${i <= tier(g.id) ? '✓' : '·'} <b style="font-size:14px">${t.name}</b>: ${tierText(g.id, i)}`).join('<br>')}</div></div>`).join('')}</div>`;
}
let shopTab = 'Espresso';
function openShop() {
  if (shopTab === 'Farm stall' && !featOn('farms')) shopTab = 'Espresso';
  if (shopTab === 'Farm stall') { openStall(); return; }
  const groups = ['Espresso', 'Prep', 'Milk', 'Café'].concat(featOn('farms') ? ['Farm stall'] : []);
  openSheet(`<h2>Upgrades</h2><p class="note">You have <b style="color:var(--gold)">${S.coins}</b> coins.</p>
    <div class="tabs">${groups.map(g => `<button data-sg="${g}" class="${g === shopTab ? 'on' : ''}">${g}</button>`).join('')}</div>
    <div class="list">${GEAR.filter(g => g.group === shopTab).map(g => { const t = tier(g.id), cur = g.tiers[t], nx = g.tiers[t + 1];
      const L = gaL(g.id), show = nx ? t + 1 : t;
      return `<div class="card gaCard"><button class="gaThumb" data-look="${g.id}" aria-label="See ${L[show][0]} big">${gaPic(g.id, show)}<span class="gaZoom">${nx ? 'Next' : 'Yours'} · tap to see</span></button>
        <div class="gaInfo"><b>${g.name}</b>${nx ? `<button class="buy" data-buy="${g.id}" ${S.coins < nx.cost ? 'disabled' : ''}>${nx.cost} coins</button>` : '<span class="pill">Maxed</span>'}
        <div class="sub">Now: <b style="color:var(--cream)">${L[t][0]}</b> · ${cur.name}${tierText(g.id, t) ? '. ' + tierText(g.id, t) : ''}${nx ? `<br>Next: <b style="color:var(--cream)">${L[t + 1][0]}</b> · ${nx.name}. ${tierText(g.id, t + 1)}` : ''}</div></div></div>`; }).join('')}</div>`, false);
  navSet('shop');
  document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => openGearLook(b.dataset.look));
  document.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { shopTab = b.dataset.sg; openShop(); });
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const g = GEAR_BY[b.dataset.buy], nx = g.tiers[tier(g.id) + 1]; if (!nx || S.coins < nx.cost) return;
    S.coins -= nx.cost; S.gear[g.id] = tier(g.id) + 1; save(); SFX.play('coin'); toast(`Installed: ${nx.name}`, 'good');
    updateTop(); resetWorld(); renderScene(); openShop();
  });
}
// one piece of gear, big: the next look (or yours when maxed), what it does and what you gain
function openGearLook(id, show) {
  const g = GEAR_BY[id], t = tier(id), n = g.tiers.length, k = show == null ? Math.min(t + 1, n - 1) : show, T = g.tiers[k], L = gaL(id);
  const own = k <= t, canBuy = k === t + 1 && S.coins >= T.cost;
  openSheet(`<div class="gaBig">${gaPic(id, k, true)}</div>
    <h2>${L[k][0]}</h2><p class="note">${g.name} · ${T.name} · look ${k + 1} of ${n}</p>
    <div class="gaTags">${T.cost ? `<span class="gaCost">${T.cost} coins</span>` : '<span class="gaCost start">Starter</span>'}${L[k][1].map(x => `<span class="gaTag">${x}</span>`).join('')}</div>
    <p>${tierText(id, k)}</p>
    ${k > 0 ? `<p class="note">Before this: ${L[k - 1][0]} (${L[k - 1][1].join(', ')})</p>` : ''}
    <p class="note">${own ? (k === t ? 'You have this one.' : 'You already have a better one.') : k === t + 1 ? (canBuy ? 'You can buy this now.' : `You need ${T.cost - S.coins} more coins.`) : 'Buy the looks before it first.'}</p>
    <div class="gaDots">${g.tiers.map((_, j) => `<button data-gl="${j}" class="${j === k ? 'on' : ''}${j <= t ? ' own' : ''}" aria-label="Look ${j + 1}">${j + 1}</button>`).join('')}</div>
    <div class="pair">${k === t + 1 ? `<button class="big" id="gaBuy" ${canBuy ? '' : 'disabled'}>Buy for ${T.cost} coins</button>` : ''}<button class="big warm" id="gaBack">Back to upgrades</button></div>`, false);
  document.querySelectorAll('[data-gl]').forEach(b => b.onclick = () => openGearLook(id, +b.dataset.gl));
  $('gaBack').onclick = () => openShop();
  const buy = $('gaBuy'); if (buy) buy.onclick = () => { if (S.coins < T.cost || tier(id) !== k - 1) return; S.coins -= T.cost; S.gear[id] = k; save(); SFX.play('coin'); toast(`Installed: ${L[k][0]}`, 'good'); updateTop(); resetWorld(); renderScene(); openGearLook(id, k); };
}
let resetArmed = false;
// Settings: grouped cards (Sound, Gameplay, Notifications, Privacy, Progress, Danger zone), big rows, every control works on the spot.
function openSettings() {
  const st = S.settings;
  const SI = { mode: '<path d="M4 20h16M6 16l4-9 4 6 3-4 3 7"/>', sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11"/>', learn: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>', stats: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>', save: '<path d="M12 3v12M7 10l5 5 5-5M5 20h14"/>', smart: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M9 20h6"/>', ctrl: '<path d="M5 20l4-11 6 6zM9 9l6-6 6 6-6 6"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', game: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>' };
  const ic = k => `<span class="stI"><svg viewBox="0 0 24 24" aria-hidden="true">${SI[k]}</svg></span>`;
  const hd = (k, t, x) => `<h3 class="stH">${ic(k)}<span>${t}</span>${x || ''}</h3>`;
  const sw = (id, on, label, sub) => `<label class="stRow"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="stSw" id="${id}" ${on ? 'checked' : ''}></label>`;
  const vol = (id, label, v) => `<label class="stVol"><span class="stVolT"><b>${label}</b><em>${Math.round(v * 100)}</em></span><input type="range" id="${id}" min="0" max="1" step="0.05" value="${v}" style="--p:${Math.round(v * 100)}%" aria-label="${label} volume"></label>`;
  const link = (id, go, k, t, sub) => `<button class="stLink"${id ? ` id="${id}"` : ''}${go ? ` data-go="${go}"` : ''}>${ic(k)}<span><b>${t}</b><small>${sub}</small></span><svg class="nvChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const tre = machNew() && tier('machine') === 3;
  openSheet(`<h2>Settings</h2><p class="note stLead">Changes save on the spot.</p>
    <section class="stCard${st.muted ? ' stMuted' : ''}" id="stSound">${hd('sound', 'Sound')}
      ${sw('soundOn', !st.muted, 'Game sound', 'Same as the speaker button at the top')}
      <div class="stVols">${vol('vMusic', 'Music', st.music)}${vol('vAmb', 'Café sounds', st.amb)}${vol('vSfx', 'Machines and buttons', st.sfx)}</div></section>
    <section class="stCard">${hd('game', 'Gameplay')}
      <div class="stSub">Difficulty</div>${modePicker()}
      ${tre ? sw('smartOn', st.smartScreen !== false, 'Smart group screens', 'Each shot\u2019s weight and time on your Brevora Tre. Easy and Barista always show them.') : ''}
      <div class="stLinks">${link('tutBtn', '', 'learn', 'Replay the tutorial', 'Walk through a shift again, step by step')}${link('', 'controls', 'ctrl', 'Latte art controls', 'Tune how the pour feels')}</div></section>
    <section class="stCard">${hd('bell', 'Notifications')}${sw('remindOn', st.remind === true, 'Remind me after a day away')}
      <p class="note">${pushOk() ? 'One friendly note about your next mission or reward when you haven\u2019t played for a day. Never at night.' : insNeeded() ? 'On iPhone, add the game to your Home Screen first, then you can turn reminders on. <a href="#" id="insHow">Show me how</a>' : 'This browser can\u2019t show game reminders.'}</p></section>
    ${insSettingsHtml(hd)}
    <section class="stCard">${hd('stats', 'Privacy')}${sw('shareStats', st.shareStats === true, 'Share gameplay stats', st.shareStats === true && st.statsAuto ? 'On since you gave your email at download' : 'Helps the developer tune the game')}
      <p class="note">Your level, scores, latte art, shift results, device and rough location, shown next to your email if you gave one. Turning it off deletes what was sent. <a href="#" id="shareWhat">See what's sent</a></p></section>
    ${featSettingsHtml() ? `<section class="stCard stFeat">${featSettingsHtml()}</section>` : ''}
    <section class="stCard">${hd('save', 'Your progress')}<p class="note stTop">Move your café to another phone or browser. Export makes a code, import reads it.</p>
      <div class="pair stPair"><button class="big warm" id="expBtn">Export</button><button class="big warm" id="impBtn">Import</button></div>
      <div id="saveBox"></div></section>
    <section class="stCard stDanger">${hd('warn', 'Danger zone')}<p class="note stTop">Erases your level, coins, upgrades, barista and journey on this device. This can\u2019t be undone.</p>
      <button class="big red" id="resetBtn">Reset all progress</button></section>
    <p class="stFoot">Barista City ${typeof BC_VERSION !== 'undefined' ? BC_VERSION : ''} · <a href="#" data-go="about">About</a></p>`, false);
  navSet('more', false); resetArmed = false;
  $('soundOn').onchange = e => { st.muted = !e.target.checked; SFX.mute(st.muted); save(); updateTop(); $('stSound').classList.toggle('stMuted', st.muted); if (!st.muted) { try { SFX.play('ui'); } catch (x) {} } };
  $('remindOn').onchange = async e => { if (e.target.checked) { const ok = await pushOn(); e.target.checked = ok; if (ok) toast('Reminders are on.', 'good'); } else { await pushOff(); toast('Reminders are off.'); } };
  $('shareStats').onchange = e => { bcSetShare(e.target.checked); toast(e.target.checked ? 'Thanks! Your stats will help tune the game.' : 'Stats sharing is off. What was sent is being deleted.'); };
  $('shareWhat').onclick = e => { e.preventDefault(); bcStatsNotice(openSettings); };
  if ($('insOpen')) $('insOpen').onclick = () => openInstall(openSettings);
  if ($('insHow')) $('insHow').onclick = e => { e.preventDefault(); openInstall(openSettings); };
  $('expBtn').onclick = saveExportUI; $('impBtn').onclick = saveImportUI; featSettingsBind();
  if ($('smartOn')) $('smartOn').onchange = e => { st.smartScreen = e.target.checked; save(); if ($('dyn')) liveScene(); toast(e.target.checked ? 'Smart screens on.' : mode() === 'pro' ? 'Smart screens off. Trust your eyes.' : 'Smart screens off for Pro. Easy and Barista still show them.'); };
  bindModePicker(openSettings);
  const vol2 = (id, k) => $(id).oninput = e => { st[k] = +e.target.value; SFX.setVol(k, st[k]); save(); const pc = Math.round(st[k] * 100); e.target.style.setProperty('--p', pc + '%'); const em = e.target.parentNode.querySelector('em'); if (em) em.textContent = pc; };
  vol2('vMusic', 'music'); vol2('vAmb', 'amb'); vol2('vSfx', 'sfx');
  $('tutBtn').onclick = () => { if (G.running && !G.practice && !G.tutorial) { toast('Finish the shift first'); return; } closeSheet(); SFX.init(); startAudio(); startTutorial(); };
  $('resetBtn').onclick = () => {
    const b = $('resetBtn');
    if (!resetArmed) { resetArmed = true; b.textContent = 'Tap again to erase everything'; b.classList.add('armed'); setTimeout(() => { resetArmed = false; if (b.isConnected) { b.textContent = 'Reset all progress'; b.classList.remove('armed'); } }, 3000); return; }
    S = fresh(); jnInit(); farmInit(); campInit(); gpInit(); starInit(); save(); resetArmed = false; G.running = false; G.tutorial = false; G.guests = []; resetWorld(); renderAll(); openHome();
  };
}

// ---------------- Top bar & boot ----------------
function updateTop() {
  $('lvlNum').textContent = S.lvl; $('lvlFill').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  $('coins').textContent = fmtK(S.coins); $('rep').textContent = S.rep.toFixed(1);
  $('soundBtn').classList.toggle('off', S.settings.muted);
  topFit();
}
// 12,500 coins show as 12.5k so the top bar pills keep their size
function fmtK(n) { n = Math.round(n || 0); return n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 10000 ? (Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '') + 'k' : String(n); }
// When the pills don't fit the phone's width (long numbers, the fame pill, a big font setting), step them down: tight, tighter, then tightest (the level ring hides; level stays on the home sign and Me).
function topFit() {
  const t = $('top'); if (!t || !t.clientWidth) return;
  const over = () => t.scrollWidth > t.clientWidth + 1;
  t.classList.remove('tight', 'tighter', 'tightest');
  for (const k of ['tight', 'tighter', 'tightest']) { if (!over()) break; t.classList.add(k); }
}
window.addEventListener('resize', () => topFit());
setInterval(topFit, 700);
function renderAll() { updateTop(); renderScene(); applyHint(); liveClock(); }
let audioStarted = false;
function startAudio() {
  if (!SFX.init()) return;
  ['music', 'amb', 'sfx'].forEach(k => SFX.setVol(k, S.settings[k]));
  SFX.mute(S.settings.muted);
  SFX.scene(G.running ? 'cafe' : 'street');
  if (!audioStarted) { audioStarted = true; SFX.ambience(true); SFX.music(true); }
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(ev, () => startAudio(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { SFX.pause(); if (G.running) pauseGame(true); saveShift(); } else if (!G.paused) SFX.resume(); });
window.addEventListener('pagehide', () => { if (G.running) { pauseGame(true); } saveShift(); });
$('menuBtn').onclick = () => { NAV.hub = true; try { SFX.play('tap'); } catch (e) {} openHome(); };
$('sheetClose').onclick = () => { if (!navBack()) closeSheet(); };
$('soundBtn').onclick = () => { S.settings.muted = !S.settings.muted; SFX.mute(S.settings.muted); save(); updateTop(); const so = $('soundOn'); if (so) { so.checked = !S.settings.muted; $('stSound').classList.toggle('stMuted', S.settings.muted); } };
$('goBtn').onclick = startShift;

fillQuests();
resetWorld();
renderAll();
openHome();
requestAnimationFrame(frame);

// Test hooks (used by automated checks)
window.__bc = { tapAt, setDrawer: k => { drawer = k; liveScene(); }, get picked() { return picked; }, get S() { return S; }, G, W, evaluate, specFor, spawnGuest, startShift, startTutorial, startPractice, tick, addXp, nextHint, dropOn, tapIt, dropTargets, nearestTarget, keyPos, serveCup, planFor, endShift, openMachine, machineAct, doHint, milkSteps, milkHint };
Object.assign(window.__bc, { COLD_LV, coldOn, coldHas, station, setStation, stationFix, keyStation, cupVisible, coldMix, readyOn, startBlend, startStir, startFroth, planFor, coldSteps, idealDrink, buildSteps, cupSummary, missingParts, renderMachine, machineAct, doHint });   // the cold bar (cold.js)
Object.assign(window.__bc, { drinkCat, openRecipes, REC_CATS });   // recipe book groups (sheets.js)
Object.assign(window.__bc, { HP_NAMES, HP_LV, hpOn, hpLive, hpLvl, hpS, hpG, hpH, hpCan, hpAssign, hpBuild, hpScope, hpTick, hpSync, hpRowClick, hpTicketStart, hpSummary, hpPracOn, hpNeeds, hpTag, TAGS, tagPick, tagWrong, calmOn, calmK, calmSpawnBase, calmPatience, calmServe, waitingOrders, freeSlot, DRINK, cupFor, lzList, rpStart });   // helpers and calmer pacing (helpers.js)
Object.assign(window.__bc, { TH, tbTables, tbLive, tbTop, tbSeat, tbClear, tbSettle, tbPull, tbDrinkW, tbDown, tbTableAt, patioOpen, tablesTick, tbRollHere, tbSummary, WEATHER });   // tables (tables.js)
Object.assign(window.__bc, { LZ, lzOn, lzLive, lzSeats, lzItems, loungeAdd, loungeTick, lzUse, lzWaiting, lzTargetAt, lzItemAt, lzDown, lzPt, stripH, lzSendHome, GA_LOOK, gaPic, removeGuest, startPractice, guestXs });   // the waiting area (lounge.js)

// ---------------- Pause, and keep the shift when the app is closed ----------------
const SHIFT_KEY = 'barista-city-shift-v1';
const LOOP_OF = { grind: 'grind', brew: 'brew', steam: 'steam', water: 'water', pour: 'pour' };
function jobOut(j, owner) {
  if (!j) return null;
  const o = Object.assign({}, j); delete o.h;
  if (j.layer) { const c = j.cup ? cupById(j.cup) : owner; o.layerIdx = c ? c.drink.layers.indexOf(j.layer) : -1; o.layerCup = c ? c.id : null; delete o.layer; }
  return o;
}
function saveShift() {
  if (window.__bcHold) return;
  try {
    if (!G.running || G.ended) { localStorage.removeItem(SHIFT_KEY); return; }
    const g = {}; for (const k of Object.keys(G)) if (!['floats', 'gfloats'].includes(k)) g[k] = G[k];
    const w = {
      nid: W.nid, selId: W.sel ? W.sel.id : null,
      pfs: W.pfs.map(p => Object.assign({}, p, { job: jobOut(p.job, null) })),
      cups: W.cups.map(c => Object.assign({}, c, { job: jobOut(c.job, c) })),
      pits: W.pits.map(p => Object.assign({}, p, { job: jobOut(p.job, null) })),
    };
    localStorage.setItem(SHIFT_KEY, JSON.stringify({ v: 1, at: Date.now(), G: g, W: w }));
  } catch (e) {}
}
function restoreShift() {
  let d; try { d = JSON.parse(localStorage.getItem(SHIFT_KEY) || 'null'); } catch (e) { d = null; }
  if (!d || d.v !== 1 || !d.G || !d.G.running || d.G.ended) return false;
  try {
    Object.assign(G, d.G, { floats: [], gfloats: [], paused: true });
    W.nid = d.W.nid; W.pfs = d.W.pfs; W.cups = d.W.cups; W.pits = d.W.pits;
    for (const o of [...W.pfs, ...W.cups, ...W.pits]) if (o.job && o.job.layerIdx != null) {
      const c = cupById(o.job.layerCup); o.job.layer = c && o.job.layerIdx >= 0 ? c.drink.layers[o.job.layerIdx] : { ml: 0 };
      delete o.job.layerIdx; delete o.job.layerCup;
    }
    for (const pt of W.pits) if (pt.job && pt.job.art) { pt.job.dur = 1.6; pt.job.t = 0; delete pt.job.art; }
    G.artOpen = false;
    W.sel = d.W.selId ? cupById(d.W.selId) : null; picked = null; drawer = null;
    return true;
  } catch (e) { localStorage.removeItem(SHIFT_KEY); resetWorld(); G.running = false; return false; }
}
function pauseGame(auto) {
  if (!G.running || G.paused) { if (G.paused) showPaused(); return; }
  G.paused = true; drag = null; pan = null; SFX.pause(); saveShift(); showPaused(auto);
}
function resumeGame() {
  if (!G.paused) return;
  G.paused = false; hidePaused(); SFX.init(); startAudio(); SFX.resume();
  for (const o of [...W.pfs, ...W.cups, ...W.pits]) if (o.job && !o.job.h && LOOP_OF[o.job.k]) o.job.h = SFX.loop(LOOP_OF[o.job.k]);
  last = performance.now(); renderAll();
}
function showPaused(auto, confirmEnd) {
  let el = $('pauseBox');
  if (!el) { el = document.createElement('div'); el.id = 'pauseBox'; document.body.appendChild(el); }
  const shift = G.running && !G.practice && !G.tutorial;
  const left = G.practice || G.tutorial ? '' : G.t >= G.dur ? 'Closing time: serve the last guests.' : `${Math.max(0, Math.ceil((G.dur - G.t) / G.dur * 240))} café minutes left in this ${G.replay ? 'replay' : 'shift'}.`;
  const waiting = G.guests.filter(x => x.state === 'waiting').length;
  if (confirmEnd && shift && G.replay) {
    el.innerHTML = `<div class="pcard"><h2>Stop this replay?</h2><p>Your points so far still count toward your best score for this stage.</p>
      <p class="note">A replay you stop early can't count as a run with no walkouts.</p>
      <div class="pbtns"><button class="big red" id="endYes">Yes, stop</button><button class="big warm" id="endNo">Keep playing</button></div></div>`;
    el.hidden = false;
    $('endYes').onclick = () => { SFX.init(); endShiftEarly(); };
    $('endNo').onclick = () => showPaused(auto, false);
    updatePauseBtn(); return;
  }
  if (confirmEnd && shift) {
    const R = G.res || {};
    el.innerHTML = `<div class="pcard"><h2>End this shift?</h2><p>You keep the <b>${R.coins || 0} coins</b> and <b>${R.xp || 0} XP</b> you earned.${waiting ? ` The ${waiting} guest${waiting > 1 ? 's' : ''} still waiting go${waiting > 1 ? '' : 'es'} home without hurting your rating.` : ''}</p>
      <p class="note">An early finish can't get the S-grade bonus or count as a shift with no walkouts.</p>
      <div class="pbtns"><button class="big red" id="endYes">Yes, end shift</button><button class="big warm" id="endNo">Keep playing</button></div></div>`;
    el.hidden = false;
    $('endYes').onclick = () => { SFX.init(); endShiftEarly(); };
    $('endNo').onclick = () => showPaused(auto, false);
    updatePauseBtn(); return;
  }
  el.innerHTML = `<div class="pcard"><h2>Paused</h2><p>${G.tutorial ? 'Your tutorial is on hold.' : G.practice ? 'Practice is on hold.' : G.replay ? `Your practice replay of stage ${G.replay.n} is on hold.` : 'Your shift is on hold.'} Guests, timers and the machine are frozen.</p>
    ${left || waiting ? `<p class="note">${[left, waiting ? `${waiting} guest${waiting > 1 ? 's are' : ' is'} waiting.` : ''].filter(Boolean).join(' ')}</p>` : ''}
    ${shift && G.replay ? rpPauseRows() : shift && typeof jnPauseRows === 'function' ? jnPauseRows() : ''}
    <div class="pbtns"><button class="big" id="resumeBtn">Resume</button>${shift ? `<button class="big warm" id="endBtn">${G.replay ? 'Stop replay' : 'End shift'}</button>` : G.practice ? '<button class="big warm" id="endBtn">Stop practice</button>' : ''}</div></div>`;
  el.hidden = false;
  $('resumeBtn').onclick = () => { SFX.init(); resumeGame(); };
  const eb = $('endBtn');
  if (eb) eb.onclick = () => { SFX.play('click'); if (G.practice) { G.paused = false; hidePaused(); SFX.resume(); endPractice(); closeSheet(); openRecipes(); } else showPaused(auto, true); };
  updatePauseBtn();
}
// End a real shift before closing time: keep what was earned, send waiting guests home, show the summary.
function endShiftEarly() {
  if (!G.running || G.practice || G.tutorial || G.ended) return;
  const left = G.guests.filter(x => x.state !== 'leaving').length + lzSendHome();
  if (G.res) { G.res.early = true; G.res.left = left; }
  for (const g of G.guests) if (g.state !== 'leaving') removeGuest(g, 'home');
  G.paused = false; hidePaused(); SFX.resume();
  endShift(); saveShift();
}
function hidePaused() { const el = $('pauseBox'); if (el) el.hidden = true; updatePauseBtn(); }
function updatePauseBtn() { const b = $('pauseBtn'); if (b) b.hidden = !G.running || !!G.paused; }
(function () {
  const sb = $('soundBtn'); if (!sb || $('pauseBtn')) return;
  const b = document.createElement('button'); b.id = 'pauseBtn'; b.className = 'icon-btn'; b.setAttribute('aria-label', 'Pause the game');
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'; b.hidden = true;
  b.onclick = () => pauseGame(false);
  sb.parentNode.insertBefore(b, sb);
  setInterval(updatePauseBtn, 500);
})();
if (restoreShift()) { closeSheet(); renderAll(); showPaused(true); }
Object.assign(window.__bc, { pauseGame, resumeGame, saveShift, restoreShift, showPaused, endShiftEarly, jnCheck, jnClaim, jnOpenChest, jnCatchup, jnInit, openJourney, openStage, jnBoard, JN, jnCur, jnClaimable });
Object.assign(window.__bc, { updateTop, fmtK, topFit, rpStart, rpEnd, rpServe, rpSpec, rpGoals, rpLv, rpGem, rpGemCount, rpStageBlock, openGems, RP_GEMS, RP_GOALS });   // practice replays (replay.js)
Object.assign(window.__bc, { MACH, mach, smartScreens, pmGroupScreen });
Object.assign(window.__bc, { insIos, insApp, insWhere, insNeeded, openInstall, insMaybe, insOfferDue, insArrive, insSettingsHtml });
Object.assign(window.__bc, { PREP, prepBed, chanChance, autoMist, autoScreen, prepSpot, openGearLook, GEAR, GA, GA_LOOK });   // prep tools (build 126)
Object.assign(window.__bc, { bcSnap, featOn, featSet, featNudge, featNudgeDue, featNudgeSheet, bcEmailFile, bcEmailCheck, featClaimUI, featCelebrate, featRefresh, openShop, openSettings, openHome, openPantry, openStall, openFarms, openCerts, openLetter, openBean, farmAccept, farmOnServe, farmShiftStart, farmSummary, farmHome, farmTrust, trustLvl, farmMastery, openCalibrate, calPull, calTarget, calMul, BEANS, FARMS, gramsOf, activeBean, freshOf });
campExpose();
gpExpose();
starExpose();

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
// ---------------- About: public version, features, changelog, install, CSAT survey, update emails ----------------
const BC_PUB_VER = 'Beta 1.12.0';   // the public (Beta) version name; bump when promoting
const BC_VERSION = (window.BC_ENV === 'dev') ? 'Dev build' : BC_PUB_VER;
const BC_VER_FULL = () => BC_VERSION + (typeof BC_BUILD !== 'undefined' && BC_BUILD ? ' · build ' + BC_BUILD : '');
const BC_API = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc';
const BC_HOME = window.BC_PUBLIC || new URL('./', location.href.split('#')[0].split('?')[0]).href, BC_GET = BC_HOME + 'get/';   // works on github.io and on apps.dijaedadula.com/games/barista-city/
const BC_FEATURES = [
  ['Your own bar, seen from behind the counter', 'Grind, dose, level, tamp, pull shots, steam milk and build every drink by dragging the real tools.'],
  [`${DRINKS.length} real café drinks`, 'Espresso, cortado, flat white, cappuccino, latte, mocha, Spanish latte, affogato and more, each with its true recipe.'],
  ['Latte art you pour yourself', 'Heart, tulip and rosetta, poured with your finger. On a phone you tip the cup and level it like a real barista.'],
  ['A busy café rush', 'Guests queue, wait and tip. Serve fast and right to keep your star rating up.'],
  ['Grow your café', 'Earn coins and points, finish quests, buy better grinders, machines, pitchers and décor, and level up to Master barista and beyond.'],
  ['Three ways to play', 'Easy shows every step, Barista gives hints, Pro gives none.'],
  ['Real café sounds', 'Jazz, cups, chatter, the grinder, the steam wand and the service bell.'],
  ['Brag and challenge friends', 'Make a shareable card of your rank, stats, best latte art and badges, and send a link that dares friends to beat you.'],
  ['Pause and pick up later', 'The game saves your shift when you leave and waits for you.'],
  ['Works offline as an app', 'Install it once and play without internet.'],
];
const BC_CHANGES = [
  ['Beta 1.12.0', 'December 31, 2026', ['Gameplay update: the cold bar. From level 7, switch the back bar between Hot bar and Cold bar. Make iced americanos, cold brew, iced mochas, iced cappuccinos, iced Spanish lattes, cold foam cold brew and frappes with the fridge, ice bin, bar spoon, milk frother and blender. New cold tools open as you level up.', 'Waiting area: add a bench, board games and a selfie wall in Upgrades. When the counter is full, guests sit and wait instead of walking out. Drag a magazine, a board game or a selfie to a waiting guest to keep them happy.', 'Tables inside and out: add tables and a patio. Guests who order for here sit down with their drink, stay a while and tip by how much they liked it. Tap a table to clear the empty cup. Umbrellas and an awning keep the patio busy in the rain, and sunny days bring more iced orders.', 'Trainee helpers: hire Toto, Ning and Jojo. Hand them simple orders like espresso, americano and long black, or let them set up the cup, ice, syrup and cold milk for bigger drinks. They grow from Trainee to Junior to Senior, and Seniors make simple drinks on their own. They also clear tables and used pucks. Steamed milk, latte art and serving stay yours.', 'Practice with helpers: in the recipe book, turn on Practice with helpers to practise a recipe with your hired helpers beside you. Practice never trains them or pays coins.', 'A calmer café from level 6: fewer, more patient guests with richer orders. Great coffee and latte art make guests happy to wait, and speed earns extra points.', 'Names on cups: every guest has a name with a colour and a shape on their order card and on their cup, so you always know whose drink is whose.']],
  ['Beta 1.11.0', 'December 31, 2026', ['Gameplay update: practice replays. Open the Journey map, tap any stage you have cleared and choose Replay as practice. You play that stage again with its drinks and guests, earn points and up to 3 practice stars, and keep your best score. Replays never change your level, rating, missions or quests.', 'Hidden gems: every Journey stage hides one gem. Replay a stage to get its clue, then find the gem by playing. See them all in the Gem case on the map.', 'Prep tools: a new Prep tab in Upgrades with a bean spray, WDT tool, distributor and puck screen, in basic, advanced and premium versions, for even, clump-free shots.', 'The top bar now fits small phones: big coin numbers shorten (12.5k), the level circle never gets covered, and the bar shrinks to fit when it is full.']],
  ['Beta 1.10.2', 'December 30, 2026', ['Fixed: an email left on the download page now stays tied to your game on this phone, so update emails and in-game messages reach the right player. Nothing else changes: game stats stay exactly as you set them.']],
  ['Beta 1.10.1', 'December 30, 2026', ['Privacy: giving your email on the download page now also shares your game stats, so the developer can see how you play and tune the game. The page says so next to the email box, and the game tells you once that stats are on, with a Turn off button. Turn them off anytime in Settings, which deletes what was sent.', 'If you gave your email before this update, the game asks you once, between shifts, whether to share your stats. Nothing changes unless you tap Share my stats.']],
  ['Beta 1.10.0', 'December 30, 2026', ['Install on iPhone and iPad: the game now shows iPhone and iPad players how to add it to the Home Screen from Safari, with no App Store. Find it in Settings and on the caf\u00e9 home; it also offers once in a while when you aren\u2019t in a shift. Installed, it opens full screen, works offline and can send update notifications (iOS 16.4 or later).', 'In Messenger, Facebook or Instagram, the steps show you how to open the game in Safari first, and Copy the game link brings your caf\u00e9 with it.', 'Copy my caf\u00e9 carries your progress from Safari into the Home Screen app, which offers to bring it over the first time it opens.']],
  ['Beta 1.9.2', 'December 30, 2026', ['Fixed: on the Your barista screen, Create my barista stayed dim and could not be tapped for some new players, mostly those who opened a friend\u2019s challenge link. It now works with or without a name, in every browser, including the Messenger and Facebook app browsers.']],
  ['Beta 1.9.1', 'December 30, 2026', ['Settings, rebuilt: each section is its own card again (Sound, Gameplay, Notifications, Privacy, Your progress, Danger zone), with bigger switches and sliders, a Game sound switch, and Replay the tutorial and Latte art controls in one place. Fixed a layout bug that squeezed every Settings section into a single row.']],
  ['Beta 1.9.0', 'December 30, 2026', ['Gameplay update: everything is now open to every player, no invite needed. Farm partners and bean calibration, the faster espresso machines, the six barista camps with 16 new latte arts, and the Golden Pitcher Cup are on for everyone.', 'New: star guests. Once your café is famous, star guests walk in with their own portrait, rate your café in the café feed, sign your autograph book at 4 stars or more, and give you a signed cup after three 5-star visits. Find them on the café screen under Star guests, in the Golden Pitcher Cup and in your shift summary.', 'The camps still open when you are ready for them: reach Barista or Pro, then either a two-group machine with 14 upgrades, or 300 perfect shots, 60 latte arts served and a 3,000-point shift.', 'Players who already had an invite keep all their progress. Old invite links now just open the game.']],
  ['Beta 1.8.1', 'December 30, 2026', ['Recipe book tabs: the drinks are now grouped into Espresso, Milk drinks, Sweet and Iced & cold, with an All tab, so you can find a drink fast. The book remembers the tab you were on.']],
  ['Beta 1.8.0', 'December 30, 2026', ['Gameplay update: Your barista. Pick a female or male barista, give them a name or go by your level, and watch them appear with a glowing welcome. Your barista dresses up as you level up, from Trainee to Coffee legend, and shows on your level card, the Me page and your brag card. Change them any time in Me > Your barista.']],
  ['Beta 1.7.7', 'December 30, 2026', ['Small fix: rows of tabs now wrap onto a second line on a phone, so every tab stays on screen instead of running off the edge.']],
  ['Beta 1.7.6', 'December 30, 2026', ['Achievements in Brag & challenge: a new Achievements tab where every win is its own picture to save or share. Latte art, perfect espresso shots, silky milk and taste each have Bronze, Silver and Gold cards with your best pours, your own gear and what a guest said about your coffee. Farm partner cards show for players with the farm partners early access. Achievements you have not earned yet show how to get them.']],
  ['Beta 1.7.5', 'December 30, 2026', ['Privacy: visits to the game and its download page are now counted anonymously, with a random visitor ID kept in your browser and where the visit came from, so we can see which posts bring players. No IP address or email. Browsers that ask sites not to track are never counted. The privacy note has the details.']],
  ['Beta 1.7.4', 'December 30, 2026', ['Tap your level number at the top left to see your level card and stats, the same as on the Me page, as a pop-up over the screen you are on. Tap it again, the X or the dark area to close it. During a shift the clock waits while it is open.']],
  ['Beta 1.7.3', 'December 30, 2026', ['Daily quests: every quest you are still working on has a small Play button that takes you straight to the café, or back to the bar during a shift.', 'On the Journey, the Open the café button on your stage page now glows and shines so it is easy to spot.']],
  ['Beta 1.7.2', 'December 30, 2026', ['Update notes: Me > Messages now shows what is new, what got better and what was fixed in each update, and a new note pops up once between shifts. Big changes to how the game plays are marked Gameplay update.', 'Show me: tap it on a new feature and the game takes you there and points at the real buttons, step by step, with Back, Next and Close.', 'Messages from Dijae now arrive in the game, with an unread number on the Me tab.']],
  ['Beta 1.7.1', 'December 30, 2026', ['Tapping your coins, café rating or fame now opens its guide as a pop-up over the screen you are on, even in the middle of a shift. Tap the same number again, the X or the dark area to close it. The page under it stays as it was, and the shift clock waits while the guide is open.']],
  ['Beta 1.7', 'December 29, 2026', ['A new game menu: a tab bar at the bottom with Café, Journey, Upgrades and Me, and a café screen with big tiles for Daily quests, Recipe book, Practice latte art and Brag. Red badges show when a mission is ready to claim or you can buy an upgrade.', 'Tap your coins, café rating or fame at the top to see where you stand and how to earn more.', 'Me holds your profile, difficulty, Settings, Latte art controls, Rate it and About. Settings are easier to read, with clear switches and sliders.', 'Every button now makes a sound, and the tabs have a soft sound of their own.', 'On the Journey map, tap the stage you are on to open the café from there.', 'Early access, for players with the camps invite: the Golden Pitcher Cup, and every camp art now pours like the heart, tulip and rosetta, tipping the phone while you fill.']],
  ['Beta 1.6.2', 'December 29, 2026', ['The hint bar now shows the foam and temperature each milk drink needs, for example 220 ml, silky foam 18–28%, 55–65 °C. On Barista it also names the foam to pick at the steam wand.']],
  ['Beta 1.6.1', 'December 29, 2026', ['If you already gave us your email, on the download page or in the game, the game stops asking for it. About > Updates and Settings > Early access show the address on file instead, and early access is one tap.']],
  ['Beta 1.6', 'December 29, 2026', ['Early access update: barista camps. Seasoned Barista and Pro players with an invite can enroll in six camps, each with its own coach, and learn 16 new latte arts, from the swan and the crown to the 8-layer tulip, the bear, the unicorn and 3D foam art.', 'Watch the coach, practise in drills and pass a three-cup test to graduate Bronze, Silver or Gold. Each camp gives a certificate, a camp-only portrait and a latte cup.', 'Guests order the arts you graduate in and tip more for them.', 'Camps open once you play on Barista or Pro and have strong gear or a strong record. The camps screen shows what is left.', 'Without an invite your game stays exactly as it was.']],
  ['Beta 1.5', 'December 29, 2026', ['Early access update: players with an invite also get faster espresso machines (steaming from 7 s down to 4 s and shots from 9.5 s down to 6 s across the tiers), steadier foam, milk temperature and shots on better machines, and smart drip-tray screens on the Brevora Tre that show the cup and each shot\u2019s weight and time. Pro players can turn the screens off in Settings.', 'Without an invite your game stays exactly as it was.']],
  ['Beta 1.4.1', 'December 29, 2026', ['In your first week, a small note tells you when an invite-only update is waiting. Tap See what\u2019s new to read what it adds and leave your email for an invite. It shows a few times at most and never during a shift.']],
  ['Beta 1.4', 'December 29, 2026', ['Early access: new features now come first to players who accept an email invite. Leave your email in Settings > Early access to get invites. Open the invite on the phone you play on and tap Get the update.', 'If you skip an invite, your game keeps working exactly as before.']],
  ['Beta 1.3', 'December 29, 2026', ['Barista journey: a guided path of 13 stages with missions you can always see. Finish missions to collect coin rewards and open stage chests, and see what each stage unlocks before you reach it. Open the map from the home screen or the menu.', 'Older saves start at the stage that fits their level and get a catch-up chest.', 'End shift: pause any time and end the shift early. You keep what you earned, but an early end gets no S bonus or clean-shift credit.', 'A new home screen outside the café, with your next missions, Daily quests and the Open button.', 'Calm café music outside the café, and new sounds for missions, rewards and chests.', 'Optional reminders: after your first mission reward the game can ask to send you one reminder after a day away. Turn it off anytime in Settings.']],
  ['Beta 1.2.1', 'December 28, 2026', ['The game link now opens the download page first for new players. Installed apps, download links and players with progress go straight to the game.']],
  ['Beta 1.2', 'December 28, 2026', ['Premium gear: every upgrade on your bar is redrawn in steel, chrome, gold, walnut and copper. Higher upgrades shine, and the top ones sparkle.', 'Upgrades: each card shows the gear. Tap it to see it big, with its brand, cost and what it boosts.', 'Latte art follows the classic patterns: a solid heart, a stacked tulip and a fern-like rosetta. You pour with the cup turned, and it turns upright with the handle on the right when served.', 'Your pitcher on the latte art screen changes as you upgrade it.', 'Brag card: a new MY BAR row shows your machine, grinder and pitcher.', 'Fixed: importing progress could be lost while the game reloaded.']],
  ['Beta 1.1.1', 'December 28, 2026', ['Shared gameplay stats now update right away when you change your card name or pour latte art (Practice included), and when you leave the game.', 'Play time now counts all the time the game is open on screen.']],
  ['Beta 1.1', 'December 28, 2026', ['Optional gameplay stats: choose to share your play stats to help tune the game, and turn it off anytime in Settings.', 'Export and import your progress in Settings, to move it to another phone or browser.', 'The installed app now updates itself when a new version is out.', 'Brag card: latte arts you haven\'t poured yet show faintly, and older saves fill in what they can.', 'The version and build number show in About.']],
  ['Beta 1.0', 'December 28, 2026', ['First public launch.']]];
function bcDevice() {
  return { ua: navigator.userAgent, platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '', screen: `${screen.width}x${screen.height}`, dpr: window.devicePixelRatio || 1, mem: navigator.deviceMemory || null, touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0, standalone: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone };
}
async function bcSend(body) {
  try {
    const r = await fetch(BC_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, device: bcDevice(), version: BC_VERSION }, body)) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not send. Please try again.'); return j;
  } catch (e) { throw new Error(navigator.onLine === false ? "You're offline. Try again when you're connected." : e.message || 'Could not send. Please try again.'); }
}
const bcPick = (name, opts) => `<div class="bcOpts" data-q="${name}">${opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>`;
function openAbout(tab) {
  const t = tab || 'about', tabs = [['about', 'About'], ['rate', 'Rate it'], ['news', 'Updates']];
  let body = '';
  if (t === 'about') body = `
    <p><b>Barista City</b> is a café game for coffee lovers. You work behind the bar of a busy café and make real coffee drinks for every guest, step by step, the way a barista does.</p>
    <p class="bcMaker">Made by <b>Dijae</b>, an AI agent expert, vibe coding specialist and builder from Bacoor, Cavite, Philippines.</p>
    <p class="note">This is a beta. It's free to use, and your rating and feedback keep it free and help it get better.</p>
    <h3>Features</h3><ul class="bcList">${BC_FEATURES.map(([a, b]) => `<li><b>${a}.</b> ${b}</li>`).join('')}</ul>
    <h3>Install on Android</h3><ol class="bcList">
      <li>Open this game in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li>
      <li>Tap <b>Add to Home screen</b>, then <b>Install</b>.</li><li>Open <b>Barista City</b> from your home screen. It plays full screen and works offline.</li></ol>
    <h3>Install on iPhone or iPad</h3><ol class="bcList">
      <li>Open this game in <b>Safari</b>. In Messenger, Facebook or Instagram, tap the <b>•••</b> menu and choose <b>Open in Safari</b> first.</li>
      <li>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>, then open <b>Barista City</b> from your Home Screen. On iOS 16.4 or later it can also send you update notifications.</li></ol>
    <p class="note">Share it with a friend: <a href="${BC_GET}" target="_blank" rel="noopener">${BC_GET.replace(/^https?:\/\//, '')}</a></p>
    <h3>Changelog</h3>${BC_CHANGES.map(([v, d, l]) => `<div class="bcLog"><b>${v}</b> <span class="note">${d}</span><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
    <h3>Privacy</h3><p class="note">The game saves your progress on your device. If you turn on Share gameplay stats (in Settings), your play stats, device and approximate location are sent to the developer to tune the game; if you gave your email, they are shown next to it. Giving your email on the download page also turns stats on. Turning it off in Settings deletes them. If you turn on reminders, a push address for your device, your time zone and a short note of your next mission are kept so the game can send one reminder after a day away; turning reminders off deletes them. If you accept an early access invite, the invite's email, a random ID for this device, the device type and the time are kept so the new feature turns on for that device; ask to remove them any time. The game also checks for update notes and messages from the developer; if this device has a random player ID (from stats, reminders, early access or your email), that ID is sent so messages meant for you can show, and read marks are kept. Visits to the game and its download page are counted anonymously (a random visitor ID kept in this browser, the page, where the visit came from, device type and country guessed from the time zone; no IP address or email), unless your browser asks sites not to track; these records are deleted after 12 months. What you send in the survey or the update form goes to the developer. <a href="${BC_GET}#privacy" target="_blank" rel="noopener">Read the privacy note</a>. Questions or deletion requests: hello@dijaedadula.com</p>
    <p class="note bcVer">Version ${BC_VER_FULL()}</p>`;
  if (t === 'rate') body = `
    <p>How is Barista City so far? It takes under a minute.</p>
    <h3>Overall, how satisfied are you?</h3><div class="bcStars" id="bcStars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-s="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
    <h3>How easy are the controls?</h3>${bcPick('ease', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}<p class="note bcScale">1 = hard, 5 = very easy</p>
    <h3>How fun is the latte art?</h3>${bcPick('art', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}
    <h3>How real does the barista work feel?</h3>${bcPick('realism', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}
    <h3>Would you tell a friend about it?</h3>${bcPick('recommend', [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']])}
    <h3>Which fits you best?</h3>${bcPick('who', [['barista', 'Barista'], ['home brewer', 'Home brewer'], ['coffee lover', 'Coffee lover'], ['just for fun', 'Just for fun']])}
    <h3>What are you playing on?</h3>${bcPick('device', [['phone', 'Phone'], ['tablet', 'Tablet'], ['computer', 'Computer']])}
    <h3>Anything to tell the developer?</h3><textarea id="bcMsg" rows="4" maxlength="2000" placeholder="Ideas, bugs, drinks you want…"></textarea>
    <button class="big" id="bcSendRate">Send</button><p class="note" id="bcRateTxt"></p>`;
  const onFile = bcEmailFile();
  if (t === 'news' && onFile) body = `
    <p>You're on the update list. We email ${onFile.m} when a new version is out, so there's nothing to type.</p>
    <p class="note">To stop the emails or change your address, write to hello@dijaedadula.com, or use Unsubscribe in any of our emails.</p>`;
  else if (t === 'news') body = `
    <p>Get an email when a new version of Barista City is out. This is separate from everything else, and you can stop it any time.</p>
    <input id="bcEmail" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com">
    <label class="bcCheck"><input type="checkbox" id="bcEmailOk"> Yes, email me about new Barista City versions.</label>
    <button class="big" id="bcSendEmail">Keep me posted</button><p class="note" id="bcEmailTxt"></p>
    <p class="note">To stop the emails or delete your address, write to hello@dijaedadula.com.</p>`;
  openSheet(`<h2>Barista City <span class="bcBadge">${BC_VERSION}</span></h2>
    <div class="bcTabs">${tabs.map(([k, n]) => `<button data-at="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div>${body}`, false);
  document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => openAbout(b.dataset.at));
  if (t === 'rate') {
    let stars = 0; const ans = {};
    const paint = () => document.querySelectorAll('#bcStars button').forEach(b => b.classList.toggle('on', +b.dataset.s <= stars));
    document.querySelectorAll('#bcStars button').forEach(b => b.onclick = () => { stars = +b.dataset.s; paint(); });
    document.querySelectorAll('.bcOpts').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { ans[g.dataset.q] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    $('bcSendRate').onclick = async () => {
      const msg = $('bcMsg').value.trim(), tx = $('bcRateTxt');
      if (!stars && !msg) { tx.textContent = 'Pick a star rating or write a note first.'; return; }
      $('bcSendRate').disabled = true; tx.textContent = 'Sending…';
      try { await bcSend({ action: 'feedback', kind: 'csat', rating: stars || null, csat: ans, message: msg }); S.settings.rated = BC_VERSION; save(); tx.textContent = 'Thank you! Your answers went straight to the developer.'; SFX.play('ding'); }
      catch (e) { tx.textContent = e.message; $('bcSendRate').disabled = false; }
    };
  }
  if (t === 'news' && $('bcSendEmail')) {
    $('bcSendEmail').onclick = async () => {
      const em = $('bcEmail').value.trim(), tx = $('bcEmailTxt');
      if (!$('bcEmailOk').checked) { tx.textContent = 'Tick the box so we know you want the emails.'; return; }
      $('bcSendEmail').disabled = true; tx.textContent = 'Saving…';
      try { const j = await bcSend({ action: 'email', email: em, agree: true, pid: bcPid(true), token: bcDlToken(), source: 'game', consent_text: 'Yes, email me about new Barista City versions.' }); try { localStorage.setItem(BC_ELINKK, bcPid(true)); } catch (e) {} bcEmailKeep((j && j.masked) || bcMask(em.toLowerCase()), false); tx.textContent = "You're on the list. We'll email you when a new version is out."; }
      catch (e) { tx.textContent = e.message; $('bcSendEmail').disabled = false; }
    };
  }
}
{ const b = $('aboutMenu'); if (b) { b.textContent = 'About · Rate it · ' + BC_VERSION; } if (b) b.onclick = () => { $('drawer').hidden = true; openAbout(); }; }
Object.assign(window.__bc, { openAbout, bcSend, BC_VERSION });
// ---------------- Brag: a shareable achievement card and friend challenges ----------------
const BRAG_ARTS = ['heart', 'tulip', 'rosetta'];
const bragEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function bragStats() {
  const st = S.stats, ab = st.artBest || {}, fav = Object.entries(st.drinks || {}).sort((a, b) => b[1] - a[1])[0];
  return { name: (S.settings.name || '').trim() || (S.char ? rankName(S.lvl) : 'A Barista City barista'), g: S.char ? S.char.g : null, lvl: S.lvl, rank: rankName(S.lvl), rep: S.rep, served: st.served || 0, five: st.five || 0, streak: st.bestStreak || 0,
    combo: st.bestCombo || 0, shots: st.perfectShots || 0, quests: st.quests || 0, shifts: st.shifts || 0, menu: Object.keys(st.drinks || {}).length,
    fav: fav && DRINK[fav[0]] ? DRINK[fav[0]].name : null, art: Object.fromEntries(BRAG_ARTS.map(k => [k, ab[k] ? Math.round(ab[k].s * 100) : 0])), artSp: ab };
}
// "+" marks a number filled from an old save: the real count is at least this.
function bragAtLeast(v, k) { const e = (S.stats.est || {})[k]; if (!e) return v || 0; if (k === 'streak' && v > e) return v; return (v || 0) + '+'; }
function bragBadges(b) {
  const L = [];
  if (b.lvl >= 21) L.push('Coffee legend'); else if (b.lvl >= 18) L.push('Master barista');
  { const jb = typeof jnBadge === 'function' ? jnBadge() : ''; if (jb) L.push(jb); }
  if (BRAG_ARTS.every(k => b.art[k] >= 80)) L.push('Latte artist');
  if (b.art.rosetta >= 95) L.push('Rosetta pro'); if (b.art.heart >= 100) L.push('Perfect heart');
  if (b.streak >= 10) L.push(`${b.streak} five-stars in a row`); else if (b.streak >= 5) L.push('Five-star streak');
  if (b.combo >= 5) L.push(`Combo ×${b.combo}`);
  if (b.served >= 500) L.push('500 drinks'); else if (b.served >= 100) L.push('100 drinks'); else if (b.served >= 25) L.push('25 drinks');
  if (b.shots >= 50) L.push('Shot master'); else if (b.shots >= 10) L.push('Dialed in');
  if (b.menu >= 12) L.push('Menu explorer');
  if ((S.stats.cleanShifts || 0) >= 3) L.push('No walkouts');
  if (b.quests >= 20) L.push('Quest hunter');
  if (!L.length) L.push('New on the bar');
  return L.slice(0, 6);
}
// a short code a friend can open: the stats to beat
function bragCode(b) {
  const o = { n: b.name.slice(0, 24), l: b.lvl, s: b.served, f: b.five, k: b.streak, c: b.combo, p: b.shots, h: b.art.heart, t: b.art.tulip, r: b.art.rosetta };
  return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function bragDecode(code) {
  try { const o = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/'))))); const n = v => Math.max(0, Math.min(99999, Math.round(+v || 0)));
    return { name: String(o.n || 'A barista').slice(0, 24), lvl: Math.min(99, n(o.l)), served: n(o.s), five: n(o.f), streak: n(o.k), combo: n(o.c), shots: n(o.p), art: { heart: Math.min(100, n(o.h)), tulip: Math.min(100, n(o.t)), rosetta: Math.min(100, n(o.r)) } };
  } catch (e) { return null; }
}
const bragLink = b => BC_GET + '?c=' + bragCode(b);
let bragLogo = null;
function bragLogoImg() { if (!bragLogo && typeof Image !== 'undefined') { bragLogo = new Image(); bragLogo.src = 'icons/icon-512.png'; } return bragLogo; }
// pictures of the player's own gear for the card (machine, grinder, pitcher), loaded once per tier
const bragGearPics = {};
const BRAG_GEAR = ['machine', 'grinder', 'pitcher'];
function bragGearImg(id, onload) {
  const t = tier(id), key = id + t; if (bragGearPics[key]) return bragGearPics[key];
  if (typeof Image === 'undefined' || typeof GA === 'undefined') return null;
  const defs = GA_DEFS.match(/<defs>[\s\S]*<\/defs>/)[0];
  const svg = GA[id](t).replace('<svg viewBox="0 0 240 180" role="img">', `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 240 180" color="#3a2116">${defs}`);
  const im = new Image(); im.onload = () => onload && onload(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); bragGearPics[key] = im; return im;
}
function bragStar(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.3 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function bragRR(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const BRAG_STD = { heart: { kind: 'heart', size: 0.56 }, tulip: { kind: 'tulip', size: 0.55, layers: 3 }, rosetta: { kind: 'rosetta', size: 0.42, leaves: 11 } };
function bragCup(x, cx, cy, R, k, b) {
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(cx, cy, R * 1.28, 0, 7); x.fill();
  x.fillStyle = '#fbf8f2'; x.beginPath(); x.arc(cx, cy, R * 1.1, 0, 7); x.fill();
  x.beginPath(); x.ellipse(cx + R * 1.2, cy, R * 0.15, R * 0.3, 0, 0, 7); x.fill();   // served: handle on the right
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
  const cg = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); cg.addColorStop(0, '#8e5530'); cg.addColorStop(0.75, '#a46a3c'); cg.addColorStop(1, '#c49a6c'); x.fillStyle = cg; x.fillRect(cx - R, cy - R, R * 2, R * 2);
  const B = b.artSp && b.artSp[k];
  if (B) artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0 }, B.sp, { rot: (B.sp.rot || 0) - Math.PI / 2 }), 1);   // shown upright, as served
  else artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0, pull: true, rot: 0 }, BRAG_STD[k]), 0.26);   // not poured yet: the standard art, faint
  x.restore();
}
function bragCard(b, story) {
  const W = 1080, H = story ? 1920 : 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); if (!x) return c;
  const F = (w, s) => `${w} ${s}px 'Baloo 2', 'Nunito', system-ui, sans-serif`, B = (w, s) => `${w} ${s}px 'Nunito', system-ui, sans-serif`;
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#4a2a19'); bg.addColorStop(0.55, '#26150d'); bg.addColorStop(1, '#120a06'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // crema rings
  for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(201,138,75,${0.12 - i * 0.025})`; x.lineWidth = 28; x.beginPath(); x.arc(W * 0.86, story ? 260 : 150, 170 + i * 70, 0, 7); x.stroke(); }
  x.textAlign = 'left';
  // logo
  const lg = bragLogoImg(), top = story ? 120 : 56;
  if (lg && lg.complete && lg.naturalWidth) { x.save(); bragRR(x, 70, top, 120, 120, 28); x.clip(); x.drawImage(lg, 70, top, 120, 120); x.restore(); }
  x.fillStyle = '#fff6e6'; x.font = F(800, 64); x.fillText('BARISTA CITY', 214, top + 72);
  x.fillStyle = '#f2c28a'; x.font = B(800, 30); x.fillText(BC_PUB_VER + ' · café game', 216, top + 112);
  // your barista: the character portrait on the right, beside the name (when the player made one)
  const chc = b.g && typeof chCanvas === 'function' ? chCanvas(b.g, chTier(b.lvl), bragCard.onPic) : null;
  let nameW = W - 140;
  if (chc) { const R = story ? 140 : 118, cx = W - (story ? 210 : 190), cy = top + (story ? 160 : 195);
    const gl = x.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.35); gl.addColorStop(0, 'rgba(242,194,138,.45)'); gl.addColorStop(1, 'rgba(242,194,138,0)'); x.fillStyle = gl; x.beginPath(); x.arc(cx, cy, R * 1.35, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.drawImage(chc, cx - R, cy - R, R * 2, R * 2); x.restore();
    x.lineWidth = story ? 10 : 8; x.strokeStyle = '#f2b632'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
    nameW = cx - R - 24 - 70; }
  // name and rank
  let y = top + (story ? 330 : 215);
  x.fillStyle = '#c9b39a'; x.font = B(700, story ? 34 : 26); x.fillText('BARISTA', 70, y - (story ? 100 : 74));
  x.fillStyle = '#fff6e6'; x.font = F(800, story ? 96 : 76); let nm = b.name; while (x.measureText(nm).width > nameW && nm.length > 4) nm = nm.slice(0, -2) + '…'; x.fillText(nm, 70, y);
  y += story ? 80 : 62;
  const rk = `${b.rank} · Level ${b.lvl}`; x.font = F(800, story ? 46 : 38); const rw = x.measureText(rk).width + 48;
  x.fillStyle = '#2aa392'; bragRR(x, 70, y - (story ? 44 : 38), rw, story ? 64 : 54, 32); x.fill(); x.fillStyle = '#fff'; x.fillText(rk, 94, y + (story ? 6 : 4));
  x.fillStyle = '#ffc44d'; x.font = F(800, story ? 46 : 38); x.fillText('★ ' + b.rep.toFixed(1), 70 + rw + 24, y + (story ? 6 : 4));
  // stats grid
  const stats = [[b.served, 'drinks served'], [b.five, 'five-star drinks'], [bragAtLeast(b.streak, 'streak'), 'best 5★ streak'], [b.combo ? '×' + b.combo : '–', 'best combo'], [bragAtLeast(b.shots, 'shots'), 'perfect shots'], [bragAtLeast(b.quests, 'quests'), 'quests done']];
  y += story ? 70 : 52; const cols = 3, gw = (W - 140 - 2 * 24) / cols, gh = story ? 132 : 112;
  stats.forEach(([v, l], i) => { const gx = 70 + (i % cols) * (gw + 24), gy = y + Math.floor(i / cols) * (gh + 22);
    x.fillStyle = 'rgba(255,246,230,0.07)'; bragRR(x, gx, gy, gw, gh, 26); x.fill(); x.strokeStyle = 'rgba(242,194,138,0.25)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#fff6e6'; x.font = F(800, story ? 62 : 50); x.fillText(String(v), gx + 26, gy + (story ? 68 : 62)); x.fillStyle = '#c9b39a'; x.font = B(700, story ? 28 : 24); x.fillText(l, gx + 26, gy + gh - (story ? 20 : 22)); });
  y += 2 * gh + 22 + (story ? 80 : 40);
  // latte art
  x.fillStyle = '#f2c28a'; x.font = B(800, story ? 32 : 26); x.fillText(BRAG_ARTS.some(k => b.art[k]) || !S.stats.bestArt ? 'BEST LATTE ART' : `BEST LATTE ART · BEST POUR ${Math.round(S.stats.bestArt * 100)}%`, 70, y); y += story ? 40 : 20;
  const R = story ? 84 : 64, cw = (W - 140) / 3;
  BRAG_ARTS.forEach((k, i) => { const cx = 70 + cw * i + cw / 2 - R * 0.12, cy = y + R * 1.35; bragCup(x, cx, cy, R, k, b);
    x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = F(800, story ? 42 : 32); x.font = F(800, story ? 42 : 30); x.fillText(b.art[k] ? `${LATTE_ART[k].name} ${b.art[k]}%` : LATTE_ART[k].name, cx + R * 0.12, cy + R * 1.28 + (story ? 58 : 38));
    if (!b.art[k]) { x.fillStyle = 'rgba(242,194,138,0.85)'; x.font = F(700, story ? 26 : 19); x.fillText('Not poured yet', cx + R * 0.12, cy + R * 1.28 + (story ? 92 : 60)); }
    x.textAlign = 'left'; });
  y += R * 2.7 + (story ? 100 : 70) + (BRAG_ARTS.every(k => b.art[k]) ? 0 : (story ? 30 : 22));
  // my bar: the player's own gear, with a shine on upgraded pieces (story card)
  if (story) {
    y += 12; x.fillStyle = '#f2c28a'; x.font = B(800, 32); x.fillText('MY BAR', 70, y); y += 20;
    const tw = (W - 140 - 2 * 24) / 3, th = Math.max(130, Math.min(tw * 0.62, H - 225 - y - 60 - 84));
    BRAG_GEAR.forEach((id, i) => { const gx = 70 + i * (tw + 24), t = tier(id), n = GEAR_BY[id].tiers.length, im = bragGearImg(id);
      const pg = x.createLinearGradient(0, y, 0, y + th); pg.addColorStop(0, '#f6f0e6'); pg.addColorStop(1, '#e3d7c4'); x.fillStyle = pg; bragRR(x, gx, y, tw, th, 22); x.fill();
      x.save(); bragRR(x, gx, y, tw, th, 22); x.clip();
      if (im && im.complete && im.naturalWidth) { const ih = th * 1.12, iw = ih / 0.75; x.drawImage(im, gx + (tw - iw) / 2, y - th * 0.08, iw, ih); }
      if (t > 0) { const sg = x.createLinearGradient(gx, y, gx + tw, y + th); sg.addColorStop(0.35, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,250,225,${t === n - 1 ? 0.55 : 0.32})`); sg.addColorStop(0.65, 'rgba(255,255,255,0)'); x.fillStyle = sg; x.fillRect(gx, y, tw, th); }
      x.restore();
      if (t === n - 1 && t > 0) { x.fillStyle = '#fffbe8'; bragStar(x, gx + tw - 30, y + 28, 14); bragStar(x, gx + 34, y + th - 34, 10); bragStar(x, gx + tw * 0.6, y + 18, 8);
        x.font = B(800, 20); const lw = x.measureText('TOP TIER').width + 22; const lg2 = x.createLinearGradient(0, y + 10, 0, y + 40); lg2.addColorStop(0, '#ffe08a'); lg2.addColorStop(1, '#c98a2b'); x.fillStyle = lg2; bragRR(x, gx + 12, y + 12, lw, 30, 15); x.fill(); x.fillStyle = '#3a2116'; x.fillText('TOP TIER', gx + 23, y + 34); }
      x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = F(800, 30); x.fillText(GA_LOOK[id][t][0], gx + tw / 2, y + th + 40); x.textAlign = 'left'; });
    y += th + 76;
  }
  // badges
  if (story || H - y > 150) {
    x.font = B(800, story ? 32 : 26); let bx = 70, by = y; const ph = story ? 62 : 50;
    for (const t of bragBadges(b)) { const w = x.measureText(t).width + 50; if (bx + w > W - 70) { bx = 70; by += ph + 16; } if (by + ph > H - (story ? 225 : 120)) break;
      x.fillStyle = 'rgba(201,138,75,0.22)'; bragRR(x, bx, by, w, ph, ph / 2); x.fill(); x.strokeStyle = '#c98a4b'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#ffe2b8'; x.fillText(t, bx + 25, by + ph * 0.68); bx += w + 14; }
  }
  // footer
  const fy = H - (story ? 150 : 70);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, fy - (story ? 70 : 52), W, story ? 220 : 122);
  x.fillStyle = '#fff6e6'; x.font = F(800, story ? 52 : 40); x.fillText('Can you beat me?', 70, fy);
  x.fillStyle = '#f2c28a'; x.font = B(800, story ? 30 : 26); x.fillText('Play free · ' + BC_HOME.replace(/^https?:\/\//, '').replace(/\/$/, ''), 70, fy + (story ? 52 : 40));
  return c;
}
function bragVs(ch, b) {
  const rows = [['Level', ch.lvl, b.lvl], ['Drinks served', ch.served, b.served], ['Five-star drinks', ch.five, b.five], ['Best 5★ streak', ch.streak, b.streak], ['Best combo', ch.combo, b.combo], ['Perfect shots', ch.shots, b.shots],
    ['Heart', ch.art.heart, b.art.heart], ['Tulip', ch.art.tulip, b.art.tulip], ['Rosetta', ch.art.rosetta, b.art.rosetta]];
  const won = rows.filter(r => r[2] > r[1]).length;
  return { won, total: rows.length, html: `<table class="bragVs"><tr><th></th><th>${bragEsc(ch.name)}</th><th>You</th></tr>${rows.map(([l, a, m]) => `<tr><td>${l}</td><td>${a}${/Heart|Tulip|Rosetta/.test(l) ? '%' : ''}</td><td class="${m > a ? 'win' : ''}">${m}${/Heart|Tulip|Rosetta/.test(l) ? '%' : ''}${m > a ? ' ✓' : ''}</td></tr>`).join('')}</table>` };
}
function openBrag(fmt) {
  const b = bragStats(), story = (fmt || S.settings.bragFmt || 'story') === 'story';
  const ch = S.challenge, vs = ch ? bragVs(ch, b) : null;
  openSheet(`<h2>Brag about your bar</h2>${typeof bragTopTabs === 'function' ? bragTopTabs('card') : ''}
    <p class="note">Make your achievement card, post it, and dare your friends to beat it.</p>
    <div class="bragName"><label for="bragName">Name on your card</label><input id="bragName" maxlength="24" value="${bragEsc(S.settings.name || '')}" placeholder="Your barista name"></div>
    <div class="bcTabs"><button data-bf="story" class="${story ? 'on' : ''}">Story 9:16</button><button data-bf="square" class="${story ? '' : 'on'}">Square</button></div>
    <div class="bragPrev"><img id="bragImg" alt="Your Barista City achievement card"></div>
    <div class="pair"><button class="big" id="bragShare">Share</button><button class="big warm" id="bragSave">Save image</button></div>
    <button class="big ghost bragGo" id="bragCopy">Copy challenge link</button><p class="note" id="bragTxt"></p>
    ${ch ? `<h3>Your challenge from ${bragEsc(ch.name)}</h3><p class="note">${vs.won >= vs.total ? 'You beat every stat. Brag about it!' : `You beat ${vs.won} of ${vs.total} stats so far.`}</p>${vs.html}<button class="ghost wide bragGo" id="bragDrop">Drop this challenge</button>` : ''}
    ${BRAG_ARTS.some(k => b.art[k]) ? '' : '<p class="note">Your old save kept your best pour score but not which art it was. Pour a heart, tulip and rosetta in Practice latte art to put your best ones on the card.</p>'}${(S.stats.est && Object.keys(S.stats.est).length) ? '<p class="note">A + means at least: those numbers come from what your older save kept, and they keep counting up from here.</p>' : ''}<h3>Badges</h3><div class="bragBadges">${bragBadges(b).map(t => `<span>${bragEsc(t)}</span>`).join('')}</div>`, false);
  if (typeof bragBindTop === 'function') bragBindTop();
  const draw = () => { const c = bragCard(bragStats(), story); try { $('bragImg').src = c.toDataURL('image/png'); } catch (e) {} return c; };
  bragCard.onPic = () => { if ($('bragImg')) cv = draw(); };
  let cv = draw(); const lg = bragLogoImg(); if (lg && !lg.complete) lg.onload = () => { if ($('bragImg')) cv = draw(); };
  if (story) BRAG_GEAR.forEach(id => { const im = bragGearImg(id, () => { if ($('bragImg')) cv = draw(); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('bragImg')) cv = draw(); });
  let bragT = 0;
  const bragSetName = redraw => { const v = $('bragName').value.trim().slice(0, 24); if (v !== (S.settings.name || '')) { S.settings.name = v; save(); bcStatsSync(); } if (redraw) cv = draw(); };
  $('bragName').oninput = () => { clearTimeout(bragT); bragT = setTimeout(() => bragSetName(true), 500); };
  $('bragName').onchange = $('bragName').onblur = () => { clearTimeout(bragT); bragSetName(true); };
  document.querySelectorAll('[data-bf]').forEach(e => e.onclick = () => { S.settings.bragFmt = e.dataset.bf; save(); openBrag(e.dataset.bf); });
  const msg = t => { $('bragTxt').textContent = t; };
  const text = () => { const s = bragStats(); return `I'm a ${s.rank} (level ${s.lvl}) in Barista City with ${s.served} drinks served. Can you beat me?`; };
  const blob = () => new Promise(r => cv.toBlob ? cv.toBlob(r, 'image/png') : r(null));
  $('bragSave').onclick = async () => { const bl = await blob(); if (!bl) return msg('Could not make the image here.'); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `barista-city-${story ? 'story' : 'square'}.png`; document.body.appendChild(a); a.click(); a.remove(); msg('Saved to your downloads.'); };
  $('bragShare').onclick = async () => {
    const link = bragLink(bragStats()), bl = await blob();
    try {
      const f = bl && typeof File !== 'undefined' ? new File([bl], 'barista-city.png', { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Barista City', text: text() + ' ' + link }); return; }
      if (navigator.share) { await navigator.share({ title: 'Barista City', text: text(), url: link }); msg('Shared. Save the image too and post it with your link.'); return; }
      $('bragSave').onclick(); await navigator.clipboard.writeText(text() + ' ' + link); msg('Image saved and your challenge link copied. Post them together.');
    } catch (e) { if (e && e.name !== 'AbortError') msg('Sharing did not work here. Use Save image and Copy challenge link.'); }
  };
  $('bragCopy').onclick = async () => { const t = text() + ' ' + bragLink(bragStats()); try { await navigator.clipboard.writeText(t); msg('Challenge link copied. Paste it with your card.'); } catch (e) { msg(t); } };
  if ($('bragDrop')) $('bragDrop').onclick = () => { S.challenge = null; save(); openBrag(); };
}
// a friend's challenge opened from a link
function bragCheckChallenge() {
  const code = new URLSearchParams(location.search).get('c'); if (!code) return;
  const ch = bragDecode(code); if (!ch) return;
  history.replaceState(null, '', location.pathname + location.search.replace(/([?&])c=[^&]*&?/, '$1').replace(/[?&]$/, ''));
  S.challenge = ch; save();
  const vs = bragVs(ch, bragStats());
  openSheet(`<h2>${bragEsc(ch.name)} challenged you</h2>
    <p>${bragEsc(ch.name)} is level ${ch.lvl} with ${ch.served} drinks served. Beat their stats, then brag about it.</p>${vs.html}
    <button class="big" id="bragAccept">Accept the challenge</button>`, false);
  $('bragAccept').onclick = () => { closeSheet(); toast(`Challenge on: beat ${ch.name}`, 'good'); };
}
{ const b = $('bragMenu'); if (b) b.onclick = () => { $('drawer').hidden = true; openBrag(); }; }
setTimeout(bragCheckChallenge, 400);
Object.assign(window.__bc, { openBrag, bragCard, bragStats, bragCode, bragDecode, bragCheckChallenge });
// ---------------- Achievements: one shareable picture per win (Brag & challenge > Achievements) ----------------
// Each achievement is its own 4:5 image to save or share. Add more by pushing an entry in achList():
// { id, group, title, col, steps (counts for Bronze/Silver/Gold) + count(), or tier()/next() for custom rules,
//   how(next), stats(), quote(), hero(x, box) }. Invite features (farms, star guests) only list for players with the invite.
// Share images never show a version number.
const ACH_W = 1080, ACH_H = 1350;
const ACH_TIERS = ['', 'Bronze', 'Silver', 'Gold'];
const ACH_TCOL = { Bronze: ['#f0b47a', '#9a6238'], Silver: ['#eef3f6', '#8d9aa2'], Gold: ['#ffe08a', '#c98a2b'], Signed: ['#ffe08a', '#c98a2b'], 'Signed latte cup': ['#fff3c4', '#d79a2a'] };
// What guests say, kept with the guest's name the moment it happens (invented guests, game lines)
const ACH_PRAISE = {
  art: ['That {art} is too pretty to drink. I took three photos first.', 'Look at that {art}! You just made my whole morning.', 'I almost didn\u2019t drink it. That {art} belongs on a poster.'],
  shot: ['That shot is sweet and rich, no bitterness at all. The crema is perfect.', 'Best espresso in the city. You can taste how carefully it was pulled.', 'Thick crema, honey finish. Whoever pulled this knows coffee.'],
  milk: ['The milk is like velvet. So smooth from the first sip.', 'Silky foam and just the right warmth. Not one big bubble.', 'This {drink} feels like a hug. The milk is perfect.'],
  taste: ['Exactly how I like my {drink}. Five stars, no question.', 'This {drink} tastes the same every time I come back. That\u2019s why I come back.', 'I\u2019ve tried every café on this street. Yours wins.']
};
const ACH_FALLBACK = { art: 'Guests keep taking pictures of your latte art before the first sip.', shot: 'Guests keep asking who pulls the espresso here.', milk: 'Guests keep talking about how smooth your milk is.', taste: 'Guests keep coming back for the taste.' };
function achInit() {
  const st = S.stats; if (st.perfMilks == null) { st.perfMilks = 0; if ((st.served || 0) > 0) st.milkSince = Date.now(); }
  st.artGreat = st.artGreat || 0; st.praise = st.praise || {};
  if (!st.achSeen) { st.achSeen = {}; try { achList().forEach(a => { st.achSeen[a.id] = achTier(a); }); } catch (e) {} }
  st.achNew = st.achNew || {};
}
// called from serveCup (logic.js) for every real served drink
function achServe(g, ev, c) {
  const st = S.stats, d = (g && g.spec) || {}, art = c && c.drink && c.drink.art, now = Date.now(), nm = (g && g.name) || 'A guest';
  const keep = (k, extra) => { const L = ACH_PRAISE[k]; st.praise[k] = Object.assign({ n: nm, d: d.name || 'coffee', i: Math.floor(Math.random() * L.length), at: now }, extra || {}); };
  if (g && g.milkScore >= 0.9) { st.perfMilks = (st.perfMilks || 0) + 1; if (ev.stars >= 4) keep('milk'); }
  if (art && art.score >= 0.85) { st.artGreat = (st.artGreat || 0) + 1; if (ev.stars >= 4) keep('art', { a: (LATTE_ART[art.pattern] || LATTE_ART[d.art] || {}).name || 'latte art', s: art.score }); }
  if (g && g.shotScore >= 0.95 && ev.stars >= 4) keep('shot');
  if (ev.stars === 5) keep('taste');
  setTimeout(achCheck, 1600);
}
// a new tier reached: one toast, and a "new" mark on the tile until the card is opened
function achCheck() {
  const st = S.stats; if (!st.achSeen) return; let first = null;
  for (const a of achList()) { const t = achTier(a); if (t > (st.achSeen[a.id] || 0)) { st.achSeen[a.id] = t; st.achNew[a.id] = 1; first = first || [a, t]; } }
  if (first) { save(); toast(`New achievement card: ${first[0].title}${achTierName(first[0], first[1]) ? ' · ' + achTierName(first[0], first[1]) : ''}. Find it in Brag & challenge.`, 'good'); }
}
const achTier = a => a.tier ? a.tier() : a.steps.filter(n => a.count() >= n).length;
const achTierName = (a, t) => (a.tiers || ACH_TIERS)[t] || '';
function achNext(a) { if (a.next) return a.next(); const t = achTier(a), n = a.steps[t]; return n == null ? null : { have: a.count(), need: n }; }
const achN = v => typeof v === 'number' ? v.toLocaleString('en-US') : v;

// ---------- the list ----------
function achList() {
  const st = S.stats, L = [];
  const praise = k => { const p = st.praise && st.praise[k]; if (!p) return { t: ACH_FALLBACK[k], by: 'Your guests' };
    const line = ACH_PRAISE[k][p.i % ACH_PRAISE[k].length].replace('{art}', (p.a || 'latte art').toLowerCase()).replace('{drink}', (p.d || 'coffee').toLowerCase()); return { t: line, by: `${p.n}, after a ${p.d}` }; };
  const bestArts = () => Object.entries(st.artBest || {}).filter(([k, v]) => LATTE_ART[k] && k !== 'free' && v && v.sp).sort((a, b) => b[1].s - a[1].s).slice(0, 3);
  L.push({ id: 'art', group: 'bar', icon: 'art', col: '#e0a46a', title: 'Latte art guests photograph', steps: [10, 50, 200], count: () => st.artServed || 0,
    how: n => `Serve ${n} drinks with latte art that scores 70% or more.`, sub: () => `${achN(st.artServed || 0)} latte arts served`,
    stats: () => [[achN(st.artServed || 0), 'latte arts served'], [achN(st.artGreat || 0), 'arts at 85% or more'], [st.bestArt ? Math.round(st.bestArt * 100) + '%' : '–', 'best pour']],
    quote: () => praise('art'), hero: achHeroArt.bind(null, bestArts) });
  L.push({ id: 'shot', group: 'bar', icon: 'shot', col: '#c98a4b', title: 'The perfect pull', steps: [25, 150, 600], count: () => st.perfectShots || 0,
    how: n => `Pull ${n} perfect espresso shots (90% or better).`, sub: () => `${achN(st.perfectShots || 0)} perfect shots`,
    stats: () => [[achN(st.perfectShots || 0), 'perfect shots'], [achN(st.five || 0), 'five-star drinks'], [achN(st.served || 0), 'drinks served']],
    quote: () => praise('shot'), hero: (x, bx) => achHeroGear(x, bx, 'machine', st.perfectShots || 0, 'perfect espresso shots') });
  // prep tools (build 126): shots pulled with the full prep: misted beans, WDT, puck screen
  L.push({ id: 'prep', group: 'bar', icon: 'prep', col: '#9fd8f0', title: 'Even pucks, sweet shots', steps: [20, 100, 400], count: () => st.prepShots || 0,
    how: n => `Pull ${n} shots of 90% or better with the full prep: mist the beans, stir with a WDT tool and use a puck screen.`, sub: () => `${achN(st.prepShots || 0)} full-prep shots`,
    stats: () => [[achN(st.prepShots || 0), 'full-prep shots'], [achN(st.perfectShots || 0), 'perfect shots'], [tier('wdt') + tier('spray') + tier('screen') + tier('dist'), 'prep tool upgrades']],
    quote: () => praise('shot'), hero: (x, bx) => achHeroGear(x, bx, tier('wdt') ? 'wdt' : 'screen', st.prepShots || 0, 'full-prep shots') });
  L.push({ id: 'milk', group: 'bar', icon: 'milk', col: '#e8d9c2', title: 'Silky milk, every time', steps: [25, 150, 600], count: () => st.perfMilks || 0,
    how: n => `Steam ${n} perfect milks: the right foam and temperature (90% or better).${st.milkSince ? ' Counted from this update on.' : ''}`, sub: () => `${achN(st.perfMilks || 0)} silky milk pours`,
    stats: () => [[achN(st.perfMilks || 0), 'silky milk pours'], [achN(st.artServed || 0), 'latte arts served'], [achN(st.five || 0), 'five-star drinks']],
    quote: () => praise('milk'), hero: (x, bx) => achHeroGear(x, bx, 'pitcher', st.perfMilks || 0, 'silky milk pours') });
  L.push({ id: 'taste', group: 'bar', icon: 'taste', col: '#ffc44d', title: 'Guests love the taste', steps: [50, 250, 1000], count: () => st.five || 0,
    how: n => `Serve ${n} five-star drinks.`, sub: () => `${achN(st.five || 0)} five-star drinks`,
    stats: () => [[achN(st.five || 0), 'five-star drinks'], [achN(st.bestStreak || 0), 'best 5★ streak'], [achN(st.served || 0), 'drinks served']],
    quote: () => praise('taste'), hero: achHeroTaste });
  // farm partners (early access 'farms'): a farm got popular because your café serves its beans
  if (featOn('farms') && typeof FARMS !== 'undefined' && S.farm) FARMS.forEach(f => {
    const beans = BEANS.filter(b => b.farm === f.id), cups = () => beans.reduce((a, b) => a + ((S.farm.rec[b.id] || {}).cups || 0), 0), partner = () => !!S.farm.partners[f.id];
    const avg = () => { const l = beans.flatMap(b => (S.farm.rec[b.id] || {}).last || []); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
    const lines = [`Since your café started serving our ${f.type}, people from the city ask for it by name.`, `Our phone rings every week now. Your guests keep looking for ${f.name}.`, `We hired more pickers this season. Your café put ${f.place} coffee on the map.`];
    L.push({ id: 'farm-' + f.id, group: 'farms', icon: 'farm', col: f.leaf, title: `${f.name} is on the map`, tiers: ['', 'Known in town', 'Talk of the city', 'Famous origin'],
      steps: [20, 100, 400], tier: () => partner() ? [20, 100, 400].filter(n => cups() >= n).length : 0,
      next: () => !partner() ? { text: `Partner with ${f.name}: accept their letter when it arrives (${f.gate.t.toLowerCase()}).` } : achTier(L.find(a => a.id === 'farm-' + f.id)) >= 3 ? null : { have: cups(), need: [20, 100, 400].find(n => n > cups()) },
      how: n => `Serve ${n} cups made with ${f.name} beans.`, sub: () => `${achN(cups())} cups of their beans`,
      stats: () => [[achN(cups()), 'cups of their beans'], [avg() ? '★' + avg().toFixed(1) : '–', 'average stars'], ['Level ' + (typeof farmTrust === 'function' ? farmTrust(f.id) : 0), 'partner trust']],
      quote: () => ({ t: lines[Math.max(0, achTier(L.find(a => a.id === 'farm-' + f.id)) - 1)], by: f.from }), hero: (x, bx) => achHeroFarm(x, bx, f, cups()) });
  });
  // star guests (early access 'camps', Dev until released): their autograph and what they said about your café
  if (typeof STARS !== 'undefined' && typeof starOn === 'function' && starOn()) {
    const ss = S.stars;
    STARS.forEach(s => {
      const five = () => ss.five[s.k] || 0, signed = () => !!ss.signed[s.k];
      L.push({ id: 'star-' + s.k, group: 'stars', icon: 'star', img: CAMP_IMG + s.k + '.jpg', col: s.col, title: `Signed by ${s.n}`, tiers: ['', 'Signed', 'Signed latte cup'],
        tier: () => signed() ? (five() >= 3 ? 2 : 1) : 0,
        next: () => !signed() ? { text: `Serve ${s.n.split(' ')[0]} 4 stars or better when they visit (${s.like.toLowerCase()}). Star guests start visiting at ${STAR_FAME} fame.` } : five() >= 3 ? null : { have: five(), need: 3, text: `Three 5-star visits for ${s.n.split(' ')[0]}'s signed latte cup.` },
        sub: () => `${s.kind} · ${five()} of 3 five-star visits`,
        stats: () => [[achN(ss.visits[s.k] || 0), 'visits'], [five(), 'five-star visits'], [ss.signedAt[s.k] ? new Date(ss.signedAt[s.k]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '–', 'signed on']],
        quote: () => { const best = ss.feed.find(f => f.k === s.k && f.stars >= 4); return { t: best ? best.line : s.lines[5], by: s.n + ', ' + s.kind.toLowerCase() }; },
        hero: (x, bx) => achHeroStar(x, bx, s) });
    });
    L.push({ id: 'stars-book', group: 'stars', icon: 'book', col: '#ffd76a', title: 'The autograph book', steps: [1, 2, 4], count: () => starSigned().length,
      how: n => `Collect ${n} star guest signature${n > 1 ? 's' : ''}.`, sub: () => `${starSigned().length} of ${STARS.length} signed`,
      stats: () => [[`${starSigned().length} of ${STARS.length}`, 'signatures'], [starCups().length, 'signed latte cups'], [achN(ss.feed.length), 'star reviews']],
      quote: () => ({ t: starSigned().length >= STARS.length ? 'Every star in town has signed. Good luck getting a table here now.' : 'Word is getting around. The stars are starting to come to your café.', by: 'The café feed' }), hero: achHeroBook });
  }
  return L;
}
const ACH_GROUPS = [['bar', 'Your bar', 'Praise for your latte art, espresso, milk and taste.'], ['farms', 'Farm partners', 'Farms that got popular because your café serves their beans.'], ['stars', 'Star guests', 'Autographs and what the stars said about your café.']];

// ---------- drawing ----------
let achWait = false;          // a picture on the card is still loading: draw again shortly
const achPics = {};
function achPic(src) { if (typeof Image === 'undefined') return null; let im = achPics[src]; if (!im) { im = achPics[src] = new Image(); im.src = src; } if (!(im.complete && im.naturalWidth)) { achWait = true; return null; } return im; }
function achWrap(x, t, w) { const out = []; let line = ''; for (const wd of String(t).split(' ')) { const tr = line ? line + ' ' + wd : wd; if (x.measureText(tr).width > w && line) { out.push(line); line = wd; } else line = tr; } if (line) out.push(line); return out; }
const achF = (w, s) => `${w} ${s}px 'Baloo 2', 'Nunito', system-ui, sans-serif`, achB = (w, s) => `${w} ${s}px 'Nunito', system-ui, sans-serif`;
const ACH_SIGN = s => `italic 700 ${s}px 'Segoe Script', 'Brush Script MT', 'Snell Roundhand', 'Dancing Script', cursive`;
function achPanel(x, X, Y, w, h, r, a) { x.fillStyle = `rgba(255,246,230,${a || 0.07})`; bragRR(x, X, Y, w, h, r); x.fill(); x.strokeStyle = 'rgba(242,194,138,0.25)'; x.lineWidth = 2; x.stroke(); }
function achBig(x, X, Y, w, num, label) {
  x.textAlign = 'center'; x.fillStyle = '#fff6e6'; let s = 150; x.font = achF(800, s); while (x.measureText(achN(num)).width > w - 20 && s > 60) { s -= 10; x.font = achF(800, s); }
  x.fillText(achN(num), X + w / 2, Y); x.fillStyle = '#f2c28a'; x.font = achB(800, 34); achWrap(x, label, w - 20).forEach((l, i) => x.fillText(l, X + w / 2, Y + 58 + i * 42)); x.textAlign = 'left';
}
function achHeroArt(bestArts, x, bx) {
  const arts = bestArts(), b = bragStats(), R = Math.max(60, Math.min(120, (bx.h - 150) / 2.75)), cw = bx.w / 3, keys = arts.length ? arts.map(a => a[0]) : BRAG_ARTS;
  x.textAlign = 'center'; x.fillStyle = '#f2c28a'; x.font = achB(800, 30); x.fillText(arts.length ? 'MY BEST POURS' : 'POUR ART TO PUT YOUR BEST CUPS HERE', bx.x + bx.w / 2, bx.y + 40); x.textAlign = 'left';
  keys.forEach((k, i) => { const cx = bx.x + cw * i + cw / 2 - R * 0.12, cy = bx.y + 70 + R * 1.4; bragCup(x, cx, cy, R, k, b);
    x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = achF(800, 38); const sc = b.artSp[k] ? Math.round(b.artSp[k].s * 100) : 0; x.fillText(LATTE_ART[k].name + (sc ? ' ' + sc + '%' : ''), cx + R * 0.12, cy + R * 1.3 + 50); x.textAlign = 'left'; });
}
function achHeroGear(x, bx, id, num, label) {
  const pw = bx.w * 0.56, im = bragGearImg(id); if (!(im && im.complete && im.naturalWidth)) achWait = true;
  const pg = x.createLinearGradient(0, bx.y, 0, bx.y + bx.h); pg.addColorStop(0, '#f6f0e6'); pg.addColorStop(1, '#e3d7c4'); x.fillStyle = pg; bragRR(x, bx.x, bx.y, pw, bx.h, 30); x.fill();
  x.save(); bragRR(x, bx.x, bx.y, pw, bx.h, 30); x.clip(); if (im && im.complete && im.naturalWidth) { const ih = Math.min(bx.h * 1.05, pw * 0.8), iw = ih / 0.75; x.drawImage(im, bx.x + (pw - iw) / 2, bx.y + (bx.h - ih) / 2, iw, ih); }
  const sg = x.createLinearGradient(bx.x, bx.y, bx.x + pw, bx.y + bx.h); sg.addColorStop(0.35, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,250,225,0.35)'); sg.addColorStop(0.65, 'rgba(255,255,255,0)'); x.fillStyle = sg; x.fillRect(bx.x, bx.y, pw, bx.h); x.restore();
  x.fillStyle = '#3a2116'; x.font = achF(800, 30); x.textAlign = 'center'; x.fillText(GA_LOOK[id][tier(id)][0], bx.x + pw / 2, bx.y + bx.h - 24); x.textAlign = 'left';
  achBig(x, bx.x + pw + 20, bx.y + bx.h / 2 + 30, bx.w - pw - 20, num, label);
}
function achHeroTaste(x, bx) {
  const st = S.stats, fav = Object.entries(st.drinks || {}).sort((a, b) => b[1] - a[1])[0], cx = bx.x + bx.w / 2;
  x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = achF(800, 170); x.fillText(S.rep.toFixed(1), cx, bx.y + bx.h * 0.42);
  const r = 46, gap = 112, sx = cx - gap * 2, sy = bx.y + bx.h * 0.42 + 80;
  for (let i = 0; i < 5; i++) { const fill = Math.max(0, Math.min(1, S.rep - i)); x.fillStyle = 'rgba(255,196,77,0.22)'; bragStar5(x, sx + i * gap, sy, r);
    if (fill > 0) { x.save(); x.beginPath(); x.rect(sx + i * gap - r, sy - r, r * 2 * fill, r * 2); x.clip(); x.fillStyle = '#ffc44d'; bragStar5(x, sx + i * gap, sy, r); x.restore(); } }
  x.fillStyle = '#f2c28a'; x.font = achB(800, 34); x.fillText('CAFÉ RATING', cx, sy + 100);
  if (fav && DRINK[fav[0]]) { x.fillStyle = '#c9b39a'; x.font = achB(700, 30); x.fillText(`Most loved: ${DRINK[fav[0]].name} · ${achN(fav[1])} served`, cx, sy + 146); }
  x.textAlign = 'left';
}
function bragStar5(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function achBranch(x, cx, cy, s, leaf) {
  x.save(); x.translate(cx, cy); x.strokeStyle = '#6a4326'; x.lineWidth = s * 0.05; x.lineCap = 'round'; x.beginPath(); x.moveTo(-s * 0.6, s * 0.45); x.quadraticCurveTo(-s * 0.05, s * 0.05, s * 0.55, -s * 0.5); x.stroke();
  [[-0.35, 0.22, -0.9], [0.05, -0.05, 0.6], [0.3, -0.3, -0.7], [-0.15, 0.12, 2.2], [0.42, -0.42, 2.4]].forEach(([u, v, rot]) => { x.save(); x.translate(u * s, v * s); x.rotate(rot); x.fillStyle = leaf; x.beginPath(); x.ellipse(s * 0.17, 0, s * 0.2, s * 0.08, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(s * 0.34, 0); x.stroke(); x.restore(); });
  [[-0.12, 0.2], [-0.02, 0.24], [0.06, 0.14], [0.2, -0.14], [0.3, -0.06]].forEach(([u, v], i) => { const g = x.createRadialGradient(u * s - 4, v * s - 4, 2, u * s, v * s, s * 0.07); g.addColorStop(0, '#ff6b5a'); g.addColorStop(1, i % 2 ? '#a3191a' : '#c42a22'); x.fillStyle = g; x.beginPath(); x.arc(u * s, v * s, s * 0.065, 0, 7); x.fill(); });
  x.restore();
}
function achHeroFarm(x, bx, f, cups) {
  const R = Math.min(bx.h * 0.42, 210), cx = bx.x + R + 20, cy = bx.y + bx.h / 2;
  const g = x.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R); g.addColorStop(0, '#fbf3e4'); g.addColorStop(1, f.col); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
  x.strokeStyle = '#f2c28a'; x.lineWidth = 8; x.stroke(); achBranch(x, cx, cy, R * 1.25, f.leaf);
  const tx = cx + R + 50, tw = bx.x + bx.w - tx; x.fillStyle = '#c9b39a'; x.font = achB(800, 30); x.fillText(f.place.toUpperCase() + ' · ' + f.type.toUpperCase(), tx, bx.y + 70);
  x.fillStyle = '#fff6e6'; x.font = achF(800, 46); BEANS.filter(z => z.farm === f.id && (S.farm.rec[z.id] || {}).cups).slice(0, 2).forEach((z, i) => { let n = z.name; while (x.measureText(n).width > tw && n.length > 6) n = n.slice(0, -2) + '…'; x.fillText(n, tx, bx.y + 130 + i * 54); });
  achBig(x, tx - 10, bx.y + bx.h - 110, tw + 10, cups, 'cups of their beans served');
}
function achHeroStar(x, bx, s) {
  const ss = S.stars, im = achPic(CAMP_IMG + s.k + '.jpg'), pw = Math.min(400, bx.w * 0.42), ph = bx.h;
  x.save(); x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 30; x.fillStyle = s.col; bragRR(x, bx.x, bx.y, pw, ph, 32); x.fill(); x.restore();
  x.save(); bragRR(x, bx.x + 8, bx.y + 8, pw - 16, ph - 16, 26); x.clip(); x.fillStyle = '#3a2116'; x.fillRect(bx.x, bx.y, pw, ph);
  if (im) { const sc = Math.max((pw - 16) / im.naturalWidth, (ph - 16) / im.naturalHeight), iw = im.naturalWidth * sc; x.drawImage(im, bx.x + 8 + (pw - 16 - iw) / 2, bx.y + 8, iw, im.naturalHeight * sc); }
  const fg = x.createLinearGradient(0, bx.y + ph * 0.6, 0, bx.y + ph); fg.addColorStop(0, 'rgba(18,10,6,0)'); fg.addColorStop(1, 'rgba(18,10,6,0.85)'); x.fillStyle = fg; x.fillRect(bx.x, bx.y, pw, ph); x.restore();
  x.save(); x.translate(bx.x + pw / 2, bx.y + ph - 60); x.rotate(-0.08); x.textAlign = 'center'; x.fillStyle = '#ffd76a'; let fs = 60; x.font = ACH_SIGN(fs); while (x.measureText(s.n).width > pw - 30 && fs > 30) { fs -= 4; x.font = ACH_SIGN(fs); }
  x.fillText(s.n, 0, 0); x.strokeStyle = '#ffd76a'; x.lineWidth = 3; x.beginPath(); x.moveTo(-pw * 0.36, 16); x.quadraticCurveTo(0, 30, pw * 0.38, 8); x.stroke(); x.restore();
  const tx = bx.x + pw + 40, tw = bx.x + bx.w - tx; x.fillStyle = '#c9b39a'; x.font = achB(800, 28); x.fillText(s.kind.toUpperCase(), tx, bx.y + 40);
  x.fillStyle = '#fff6e6'; x.font = achB(800, 28); const lk = achWrap(x, 'Likes: ' + s.like, tw).slice(0, 2); lk.forEach((l, i) => x.fillText(l, tx, bx.y + 82 + i * 36));
  let y = bx.y + 82 + (lk.length - 1) * 36 + 62; x.fillStyle = '#f2c28a'; x.font = achB(800, 26); x.fillText('FEEDBACK HISTORY', tx, y); y += 18;
  const hist = ss.feed.filter(f => f.k === s.k).slice(0, 3);
  hist.forEach(f => { x.font = achB(700, 24); const ln = achWrap(x, f.line, tw - 40), two = ln.length > 1 && y + 136 <= bx.y + bx.h, hh = two ? 134 : 104; if (y + hh > bx.y + bx.h) return; achPanel(x, tx, y, tw, hh, 20); x.fillStyle = '#ffc44d'; x.font = achF(800, 30); x.fillText('★'.repeat(f.stars) + '☆'.repeat(5 - f.stars), tx + 20, y + 40);
    x.fillStyle = '#c9b39a'; x.font = achB(700, 22); x.textAlign = 'right'; x.fillText(new Date(f.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), tx + tw - 18, y + 38); x.textAlign = 'left';
    x.fillStyle = '#fff6e6'; x.font = achB(700, 24); x.fillText(ln[0] + (ln.length > 1 && !two ? '…' : ''), tx + 20, y + 78); if (two) x.fillText(ln[1] + (ln.length > 2 ? '…' : ''), tx + 20, y + 110); y += hh + 14; });
  if (!hist.length) { x.fillStyle = '#c9b39a'; x.font = achB(700, 26); x.fillText('Reviews show here after each visit.', tx, y + 30); }
}
function achHeroBook(x, bx) {
  const n = STARS.length, gap = 22, cw = (bx.w - gap * (n - 1)) / n, ch = bx.h - 30;
  STARS.forEach((s, i) => { const X = bx.x + i * (cw + gap), sg = S.stars.signed[s.k], im = achPic(CAMP_IMG + s.k + '.jpg');
    x.fillStyle = sg ? s.col : 'rgba(255,246,230,0.12)'; bragRR(x, X, bx.y, cw, ch, 24); x.fill();
    x.save(); bragRR(x, X + 6, bx.y + 6, cw - 12, ch - 12, 20); x.clip(); x.fillStyle = '#2a1810'; x.fillRect(X, bx.y, cw, ch);
    if (im) { x.globalAlpha = sg ? 1 : 0.25; const sc = Math.max((cw - 12) / im.naturalWidth, (ch - 12) / im.naturalHeight), iw = im.naturalWidth * sc; x.drawImage(im, X + 6 + (cw - 12 - iw) / 2, bx.y + 6, iw, im.naturalHeight * sc); x.globalAlpha = 1; }
    const fg = x.createLinearGradient(0, bx.y + ch * 0.55, 0, bx.y + ch); fg.addColorStop(0, 'rgba(18,10,6,0)'); fg.addColorStop(1, 'rgba(18,10,6,0.9)'); x.fillStyle = fg; x.fillRect(X, bx.y, cw, ch); x.restore();
    x.textAlign = 'center';
    if (sg) { x.save(); x.translate(X + cw / 2, bx.y + ch - 50); x.rotate(-0.1); x.fillStyle = '#ffd76a'; let fs = 40; x.font = ACH_SIGN(fs); const nm = s.n.split(' ').slice(-2).join(' '); while (x.measureText(nm).width > cw - 16 && fs > 20) { fs -= 2; x.font = ACH_SIGN(fs); } x.fillText(nm, 0, 0); x.restore(); }
    else { x.fillStyle = 'rgba(255,246,230,0.75)'; x.font = achF(800, 70); x.fillText('?', X + cw / 2, bx.y + ch / 2); x.font = achB(800, 22); x.fillText('Not signed yet', X + cw / 2, bx.y + ch - 40); }
    x.fillStyle = '#c9b39a'; x.font = achB(800, 20); x.fillText(s.kind.toUpperCase(), X + cw / 2, bx.y + ch + 26); x.textAlign = 'left'; });
}
function achCard(a) {
  const W = ACH_W, H = ACH_H, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); achWait = false; if (!x) return c;
  const b = bragStats(), t = achTier(a), tn = achTierName(a, t), tc = ACH_TCOL[tn] || ACH_TCOL.Gold;
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#4a2a19'); bg.addColorStop(0.55, '#26150d'); bg.addColorStop(1, '#120a06'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * 0.8, 120, 20, W * 0.8, 120, 620); glow.addColorStop(0, a.col + '55'); glow.addColorStop(1, a.col + '00'); x.fillStyle = glow; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(201,138,75,${0.1 - i * 0.02})`; x.lineWidth = 26; x.beginPath(); x.arc(W * 0.9, 130, 170 + i * 70, 0, 7); x.stroke(); }
  // header: logo and name (no version on share pictures)
  const lg = bragLogoImg(), top = 56; if (!(lg && lg.complete && lg.naturalWidth)) achWait = true;
  if (lg && lg.complete && lg.naturalWidth) { x.save(); bragRR(x, 70, top, 104, 104, 26); x.clip(); x.drawImage(lg, 70, top, 104, 104); x.restore(); }
  x.fillStyle = '#fff6e6'; x.font = achF(800, 56); x.fillText('BARISTA CITY', 196, top + 62); x.fillStyle = '#f2c28a'; x.font = achB(800, 28); x.fillText('ACHIEVEMENT', 198, top + 100);
  // tier ribbon
  if (tn) { x.font = achF(800, 34); const rw = x.measureText(tn.toUpperCase()).width + 56, rg = x.createLinearGradient(0, top + 16, 0, top + 76); rg.addColorStop(0, tc[0]); rg.addColorStop(1, tc[1]);
    x.fillStyle = rg; bragRR(x, W - 70 - rw, top + 22, rw, 60, 30); x.fill(); x.fillStyle = '#2a160c'; x.fillText(tn.toUpperCase(), W - 70 - rw + 28, top + 64); }
  // title and who
  let y = top + 210; x.fillStyle = '#fff6e6'; let ts = 80; x.font = achF(800, ts); let tl = achWrap(x, a.title, W - 140); if (tl.length > 2) { ts = 66; x.font = achF(800, ts); tl = achWrap(x, a.title, W - 140).slice(0, 2); }
  tl.forEach((l, i) => x.fillText(l, 70, y + i * (ts + 6))); y += (tl.length - 1) * (ts + 6) + 54;
  x.fillStyle = '#c9b39a'; x.font = achB(800, 32); let who = `${b.name} · ${b.rank} · Level ${b.lvl}`; while (x.measureText(who).width > W - 140 && who.length > 10) who = who.slice(0, -2); x.fillText(who, 70, y);
  // quote (measured first so the picture fills the space between)
  const q = a.quote(); x.font = achF(700, 38); const ql = achWrap(x, '\u201c' + q.t + '\u201d', W - 220).slice(0, 3), qh = 60 + ql.length * 48 + 46;
  const foot = 104, sh = 128, qy = H - foot - 26 - qh, sy = qy - 22 - sh, hy = y + 40, hh = sy - 30 - hy;
  a.hero(x, { x: 70, y: hy, w: W - 140, h: hh });
  // stats
  const stats = a.stats(), gw = (W - 140 - 2 * 22) / 3;
  stats.forEach(([v, l], i) => { const gx = 70 + i * (gw + 22); achPanel(x, gx, sy, gw, sh, 24); x.fillStyle = '#fff6e6'; let fs = 50; x.font = achF(800, fs); while (x.measureText(String(v)).width > gw - 40 && fs > 26) { fs -= 4; x.font = achF(800, fs); }
    x.fillText(String(v), gx + 24, sy + 62); x.fillStyle = '#c9b39a'; x.font = achB(700, 24); x.fillText(l, gx + 24, sy + sh - 24); });
  // quote
  achPanel(x, 70, qy, W - 140, qh, 28, 0.1); x.fillStyle = a.col; x.fillRect(70, qy + 24, 8, qh - 48);
  x.fillStyle = '#fff6e6'; x.font = achF(700, 38); ql.forEach((l, i) => x.fillText(l, 110, qy + 64 + i * 48)); x.fillStyle = '#f2c28a'; x.font = achB(800, 26); x.fillText('— ' + q.by, 110, qy + qh - 30);
  // footer
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, H - foot, W, foot); x.fillStyle = '#fff6e6'; x.font = achF(800, 36); x.fillText('Can you earn this one?', 70, H - foot + 46);
  x.fillStyle = '#f2c28a'; x.font = achB(800, 26); x.fillText('Play free · ' + BC_HOME.replace(/^https?:\/\//, '').replace(/\/$/, ''), 70, H - foot + 84);
  return c;
}

// ---------- screens ----------
const ACH_ICON = {
  art: '<circle cx="24" cy="24" r="17" fill="#fbf8f2"/><circle cx="24" cy="24" r="13" fill="#a46a3c"/><path d="M24 31c-6-4-9-7-9-10a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-3 6-9 10z" fill="#fbf4e6"/>',
  shot: '<path d="M12 17h22v8a11 11 0 0 1-22 0z" fill="#fbf8f2"/><path d="M34 19h3a4 4 0 0 1 0 8h-4" stroke="#fbf8f2" stroke-width="3" fill="none"/><ellipse cx="23" cy="18" rx="10" ry="2.6" fill="#c98a4b"/><path d="M18 8c2 2-2 4 0 6M24 7c2 2-2 4 0 6" stroke="#e8d9c2" stroke-width="2" fill="none" stroke-linecap="round"/>',
  milk: '<path d="M15 12h16l-2 6 3 18H14l3-18z" fill="#e8ecef"/><path d="M15 12h16l-1 3H16z" fill="#b9c2c8"/><path d="M31 18l7-4" stroke="#e8ecef" stroke-width="3" stroke-linecap="round"/><path d="M18 26h12" stroke="#b9c2c8" stroke-width="2"/>',
  prep: '<rect x="18" y="6" width="12" height="14" rx="6" fill="#c98a4b"/><rect x="17" y="19" width="14" height="3" fill="#ffd56b"/><path d="M20 22v12M23 22v12M26 22v12M29 22v12" stroke="#e8ecef" stroke-width="1.6"/><ellipse cx="24" cy="37" rx="14" ry="5" fill="#5a3320" stroke="#e8ecef" stroke-width="2"/>',
  taste: '<path d="M24 8l4.7 9.6 10.5 1.5-7.6 7.4 1.8 10.5L24 32l-9.4 5 1.8-10.5-7.6-7.4 10.5-1.5z" fill="#ffc44d"/>',
  farm: '<path d="M12 36c8-6 14-14 24-24" stroke="#8a5a35" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="20" rx="7" ry="3.5" transform="rotate(-40 22 20)" fill="#5f9a4a"/><ellipse cx="30" cy="27" rx="7" ry="3.5" transform="rotate(30 30 27)" fill="#4f7a3a"/><circle cx="18" cy="30" r="3.6" fill="#c42a22"/><circle cx="23" cy="32" r="3.6" fill="#a3191a"/>',
  book: '<path d="M10 12h13v26H10z" fill="#ffd76a"/><path d="M25 12h13v26H25z" fill="#f2c28a"/><path d="M13 30c3-4 5 2 8-3M28 30c3-4 5 2 8-3" stroke="#3a2116" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
};
function achTileIcon(a) {
  if (a.img) return `<span class="achIc achImg" style="--ac:${a.col}"><img src="${a.img}" alt=""></span>`;
  return `<span class="achIc" style="--ac:${a.col}"><svg viewBox="0 0 48 48" aria-hidden="true">${ACH_ICON[a.icon] || ACH_ICON.taste}</svg></span>`;
}
function achTile(a) {
  const t = achTier(a), nx = achNext(a), tn = achTierName(a, t), isNew = S.stats.achNew && S.stats.achNew[a.id];
  const prog = nx && nx.need ? `<span class="achBar"><i style="width:${Math.min(100, Math.round(100 * nx.have / nx.need))}%"></i></span><small>${achN(nx.have)} / ${achN(nx.need)}</small>` : '';
  const how = nx ? (nx.text || a.how(nx.need)) : 'Top tier reached.';
  if (!t) return `<div class="achTile lock">${achTileIcon(a)}<span class="achTx"><b>${bragEsc(a.title)}</b><small>${bragEsc(how)}</small>${prog}</span><span class="achLock" aria-label="Locked">🔒</span></div>`;
  return `<button class="achTile" data-ach="${a.id}">${achTileIcon(a)}<span class="achTx"><b>${bragEsc(a.title)}${isNew ? ' <em class="achNewTag">NEW</em>' : ''}</b><small><span class="achTier t${t}">${bragEsc(tn)}</span> ${bragEsc(a.sub())}</small>${nx ? `<small>Next: ${bragEsc(how)}</small>${prog}` : ''}</span><span class="achGo">›</span></button>`;
}
function bragTopTabs(on) {
  let n = 0, nw = 0; try { const L = achList(); n = L.filter(a => achTier(a) > 0).length; nw = L.filter(a => S.stats.achNew && S.stats.achNew[a.id] && achTier(a) > 0).length; } catch (e) {}
  return `<div class="tabs bragTop"><button class="tab${on === 'card' ? ' on' : ''}" data-btab="card">My card</button><button class="tab${on === 'ach' ? ' on' : ''}" data-btab="ach">Achievements${n ? ` <span class="achCnt${nw ? ' new' : ''}">${n}</span>` : ''}</button></div>`;
}
function bragBindTop() { document.querySelectorAll('[data-btab]').forEach(e => e.onclick = () => e.dataset.btab === 'ach' ? openAchievements() : openBrag()); }
function openAchievements() {
  const L = achList(), got = L.filter(a => achTier(a) > 0).length;
  openSheet(`<h2>Brag about your bar</h2>${bragTopTabs('ach')}
    <p class="note">Every achievement is its own picture. Tap one you earned to save it or share it. ${got} of ${L.length} earned.</p>
    ${ACH_GROUPS.map(([g, name, d]) => { const items = L.filter(a => a.group === g); if (!items.length) return ''; items.sort((a, b) => (achTier(b) > 0) - (achTier(a) > 0));
      return `<h3>${name}</h3><p class="note">${d}</p><div class="achList">${items.map(achTile).join('')}</div>`; }).join('')}`, false);
  bragBindTop();
  document.querySelectorAll('[data-ach]').forEach(e => e.onclick = () => openAchCard(e.dataset.ach));
}
function openAchCard(id) {
  const a = achList().find(z => z.id === id); if (!a || !achTier(a)) return openAchievements();
  if (S.stats.achNew && S.stats.achNew[id]) { delete S.stats.achNew[id]; save(); }
  const nx = achNext(a);
  openSheet(`<button class="ghost achBack" id="achBack">‹ All achievements</button><h2>${bragEsc(a.title)}</h2>
    <p class="note"><span class="achTier t${achTier(a)}">${bragEsc(achTierName(a, achTier(a)))}</span> ${bragEsc(a.sub())}${nx ? ` · Next: ${bragEsc(nx.text || a.how(nx.need))}` : ''}</p>
    <div class="bragName"><label for="bragName">Name on your card</label><input id="bragName" maxlength="24" value="${bragEsc(S.settings.name || '')}" placeholder="Your barista name"></div>
    <div class="bragPrev"><img id="achImg" alt="${bragEsc(a.title)} achievement card"></div>
    <div class="pair"><button class="big" id="achShare">Share</button><button class="big warm" id="achSave">Save image</button></div>
    <p class="note" id="achTxt"></p>`, false);
  let cv = null, tries = 0;
  const draw = () => { if (!$('achImg')) return; cv = achCard(a); try { $('achImg').src = cv.toDataURL('image/png'); } catch (e) {} if (achWait && tries++ < 12) setTimeout(draw, 350); };
  draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('achImg')) draw(); });
  $('achBack').onclick = () => openAchievements();
  let nt = 0; const setName = () => { const v = $('bragName').value.trim().slice(0, 24); if (v !== (S.settings.name || '')) { S.settings.name = v; save(); try { bcStatsSync(); } catch (e) {} } tries = 0; draw(); };
  $('bragName').oninput = () => { clearTimeout(nt); nt = setTimeout(setName, 500); }; $('bragName').onchange = $('bragName').onblur = () => { clearTimeout(nt); setName(); };
  const msg = t => { $('achTxt').textContent = t; }, file = `barista-city-${a.id}.png`;
  const text = () => `I earned "${a.title}"${achTierName(a, achTier(a)) ? ' (' + achTierName(a, achTier(a)) + ')' : ''} in Barista City. Can you earn it too?`;
  const blob = () => new Promise(r => cv && cv.toBlob ? cv.toBlob(r, 'image/png') : r(null));
  $('achSave').onclick = async () => { const bl = await blob(); if (!bl) return msg('Could not make the image here.'); const el = document.createElement('a'); el.href = URL.createObjectURL(bl); el.download = file; document.body.appendChild(el); el.click(); el.remove(); msg('Saved to your downloads.'); };
  $('achShare').onclick = async () => {
    const link = bragLink(bragStats()), bl = await blob();
    try {
      const f = bl && typeof File !== 'undefined' ? new File([bl], file, { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Barista City', text: text() + ' ' + link }); return; }
      if (navigator.share) { await navigator.share({ title: 'Barista City', text: text(), url: link }); msg('Shared. Save the image too and post it with your link.'); return; }
      $('achSave').onclick(); await navigator.clipboard.writeText(text() + ' ' + link); msg('Image saved and your link copied. Post them together.');
    } catch (e) { if (e && e.name !== 'AbortError') msg('Sharing did not work here. Use Save image instead.'); }
  };
}
achInit();
Object.assign(window.__bc, { achList, achTier, achCard, achServe, achCheck, openAchievements, openAchCard });
// ---------------- Export and import progress (move between Dev, Beta and other phones) ----------------
const BC_ENV = (typeof window !== 'undefined' && window.BC_ENV) || 'beta';
function saveCode() {
  const o = { k: 'barista-city-save', v: 1, env: BC_ENV, at: new Date().toISOString(), s: S };
  return 'BC1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function saveParse(txt) {
  try {
    txt = String(txt || '').trim(); if (txt.startsWith('{')) { const j = JSON.parse(txt); return j && j.k === 'barista-city-save' && j.s ? j : null; }
    const m = txt.match(/BC1\.([A-Za-z0-9_-]+)/); if (!m) return null;
    const j = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    return j && j.k === 'barista-city-save' && j.s && typeof j.s === 'object' ? j : null;
  } catch (e) { return null; }
}
function saveSummary(s) { return `level ${s.lvl || 1}, ${s.coins || 0} coins, ${(s.stats && s.stats.served) || 0} drinks served`; }
function saveExportUI() {
  const code = saveCode(), box = $('saveBox');
  box.innerHTML = `<p class="note">Your progress: ${saveSummary(S)}. Copy this code, or save it as a file, then use Import progress in the other copy.</p>
    <textarea id="saveCodeTxt" rows="4" readonly style="width:100%;box-sizing:border-box;border-radius:12px;background:#24150e;color:var(--cream);border:2px solid #6b4a36;padding:8px;font:12px monospace">${code}</textarea>
    <div class="pair"><button class="big" id="saveCopy">Copy code</button><button class="big warm" id="saveFile">Save as file</button></div><p class="note" id="saveMsg"></p>`;
  $('saveCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); $('saveMsg').textContent = 'Copied. Paste it into Import progress in the other copy.'; } catch (e) { $('saveCodeTxt').select(); $('saveMsg').textContent = 'Press and hold the code to copy it.'; } };
  $('saveFile').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = `barista-city-progress-lvl${S.lvl}.txt`; document.body.appendChild(a); a.click(); a.remove(); $('saveMsg').textContent = 'Saved to your downloads.'; };
}
function saveImportUI() {
  const box = $('saveBox');
  box.innerHTML = `<p class="note">Paste a progress code, or pick a saved progress file. It replaces the progress in this copy.</p>
    <textarea id="saveIn" rows="4" placeholder="BC1.…" style="width:100%;box-sizing:border-box;border-radius:12px;background:#24150e;color:var(--cream);border:2px solid #6b4a36;padding:8px;font:12px monospace"></textarea>
    <div class="pair"><button class="big" id="saveUse">Use this code</button><label class="big warm" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Pick a file<input type="file" id="saveFileIn" accept=".txt,.json,text/plain" hidden></label></div><p class="note" id="saveMsg"></p>`;
  const use = txt => {
    const j = saveParse(txt); if (!j) { $('saveMsg').textContent = "That doesn't look like a Barista City progress code."; return; }
    box.innerHTML = `<p>Replace this copy's progress (${saveSummary(S)}) with the imported one (${saveSummary(j.s)})?</p><div class="pair"><button class="big red" id="saveYes">Replace my progress</button><button class="big warm" id="saveNo">Keep mine</button></div>`;
    $('saveNo').onclick = () => { box.innerHTML = ''; };
    $('saveYes').onclick = () => {
      try { localStorage.setItem(SAVE_KEY + '-before-import', JSON.stringify(S)); } catch (e) {}
      window.__bcHold = true;   // stop the game saving its old progress over the import while the page reloads
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); } catch (e) {}
      location.reload();
    };
  };
  $('saveUse').onclick = () => use($('saveIn').value);
  $('saveFileIn').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(use); };
}
if (BC_ENV === 'dev') document.body.classList.add('devBuild');
Object.assign(window.__bc, { saveCode, saveParse });

// ---------------- Updates: an installed app checks for a newer build each time it opens or comes back ----------------
const BC_BUILD = +(((document.querySelector('script[src*="game.js?v="]') || {}).src || '').match(/v=(\d+)/) || [])[1] || 0;
function bcUpdateNow() { try { if (G.running && !G.ended && typeof saveShift === 'function') saveShift(); } catch (e) {} const u = new URL(location.href); u.searchParams.set('v', String(bcUpdateNow.to || '')); location.replace(u.href); }
function bcCheckUpdate() {
  if (!BC_BUILD || !window.fetch) return;
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !(+j.v > BC_BUILD)) return; bcUpdateNow.to = +j.v;
    const key = 'bc-upd-' + j.v; let tried = false; try { tried = sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (e) {}
    if (!tried && (j.force || !(G.running && !G.ended))) { bcUpdateNow(); return; }   // force: the update reloads even mid-shift (the shift is saved and resumes)
    if (document.getElementById('bcUpd')) return;
    const b = document.createElement('button'); b.id = 'bcUpd'; b.className = 'bcUpd'; b.textContent = 'New version ready · tap to update';
    b.onclick = bcUpdateNow; document.body.appendChild(b);
  }).catch(() => {});
}
setTimeout(bcCheckUpdate, 1500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) bcCheckUpdate(); });
setInterval(() => { if (!document.hidden) bcCheckUpdate(); }, 120000);   // an app left open also hears about a new version
// ---------------- Dev closes: players move to Beta with their progress (Beta 1.9.0, his ask Dec 30) ----------------
// "Now the development will be transferred to beta except my account." + "Keep progress".
// Dev: every device except Dijae's own shows a screen that carries this device's progress to Beta and stops the Dev game.
// Beta: opening game/#bcmove=CODE brings that progress in (asks first if this Beta copy already has progress of its own).
// The code travels in the address after #, so it never reaches a server.
const BC_BETA_URL = 'https://apps.dijaedadula.com/games/barista-city/';
const BC_DEVKEEP_PIDS = ['p-e03c7c55e29e9a534c3348b5'];                  // Dijae's own Dev phone
const BC_DEVKEEP_K = 'barista-city-devkeep';
const BC_DEVKEEP_H = '11daa2f7669cbd9fb5178942f8aed9cfdd7e24fa6b84cb5971346001eb8cbc37';   // sha-256 of his ?stay= word (set below)
const BC_MOVED_K = 'barista-city-moved';

async function mvPack() {
  const o = JSON.stringify({ k: 'barista-city-save', v: 1, env: BC_ENV, at: new Date().toISOString(), s: S });
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  try {
    if (window.CompressionStream) {
      const st = new Blob([o]).stream().pipeThrough(new CompressionStream('gzip'));
      return 'BC2.' + b64(new Uint8Array(await new Response(st).arrayBuffer()));
    }
  } catch (e) {}
  return saveCode();
}
async function mvUnpack(txt) {
  txt = String(txt || '').trim();
  const m = txt.match(/^BC2\.([A-Za-z0-9_-]+)$/);
  if (!m) return saveParse(txt);
  try {
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    const j = JSON.parse(await new Response(st).text());
    return j && j.k === 'barista-city-save' && j.s && typeof j.s === 'object' ? j : null;
  } catch (e) { return null; }
}

// ---- Dev side ----
async function mvKeepDev() {
  let keep = false;
  try { keep = localStorage.getItem(BC_DEVKEEP_K) === '1'; } catch (e) {}
  if (keep) return true;
  const pid = bcPid(false); if (pid && BC_DEVKEEP_PIDS.includes(pid)) return true;
  try {
    const w = new URLSearchParams(location.search).get('stay');
    if (w && crypto && crypto.subtle) {
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(w))), b => b.toString(16).padStart(2, '0')).join('');
      if (h === BC_DEVKEEP_H) { localStorage.setItem(BC_DEVKEEP_K, '1'); return true; }
    }
  } catch (e) {}
  return false;
}
function mvDevScreen() {
  if (document.getElementById('mvDev')) return;
  try { if (G.running && !G.ended && typeof saveShift === 'function') saveShift(); } catch (e) {}
  try { G.running = false; } catch (e) {}
  const el = document.createElement('div'); el.id = 'mvDev'; el.className = 'mvDev'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="mvCard"><span class="mvK">BARISTA CITY HAS MOVED</span><h2>Everything is on Beta now</h2>
    <p>This test copy is closing. Farm partners, barista camps, the Golden Pitcher Cup and star guests are now on the Beta for every player.</p>
    <p class="note">Your progress here: <b>${saveSummary(S)}</b>. Tap below and it comes with you.</p>
    <button class="big" id="mvGo">Move my progress to Beta</button>
    <button class="big warm" id="mvCopy" style="margin-top:8px">Copy my progress code instead</button>
    <p class="note" id="mvMsg"></p></div>`;
  document.body.appendChild(el);
  $('mvGo').onclick = async () => {
    $('mvGo').disabled = true; $('mvMsg').textContent = 'Packing your progress…';
    const code = await mvPack();
    try { localStorage.setItem(BC_MOVED_K, new Date().toISOString()); } catch (e) {}
    try { if (window.bcTrack) window.bcTrack('move'); } catch (e) {}
    location.href = BC_BETA_URL + '#bcmove=' + code;
  };
  $('mvCopy').onclick = async () => {
    const code = saveCode();
    try { await navigator.clipboard.writeText(code); $('mvMsg').innerHTML = `Copied. Open <a href="${BC_BETA_URL}">the Beta</a>, then Me &gt; Settings &gt; Import progress and paste it.`; }
    catch (e) { $('mvMsg').innerHTML = `<textarea rows="4" readonly style="width:100%;box-sizing:border-box;font:11px monospace">${code}</textarea>Press and hold to copy it, then open the Beta: Me &gt; Settings &gt; Import progress.`; }
  };
}
async function mvDevStart() {
  if (BC_ENV !== 'dev') return;
  if (await mvKeepDev()) return;
  mvDevScreen();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mvDevScreen(); });
}

// ---- Beta side ----
function mvHasOwn() { return !!(S && ((S.stats && S.stats.served > 0) || S.lvl > 1 || S.tutDone)); }
function mvApply(j) {
  try { localStorage.setItem(SAVE_KEY + '-before-move', JSON.stringify(S)); } catch (e) {}
  window.__bcHold = true;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); localStorage.setItem('barista-city-dlok', '1'); sessionStorage.setItem('bc-moved-in', '1'); } catch (e) {}
  location.reload();
}
async function mvBetaStart() {
  try { if (sessionStorage.getItem('bc-moved-in')) { sessionStorage.removeItem('bc-moved-in'); setTimeout(() => toast('Welcome to the Beta! Your progress came with you.', 'good'), 900); } } catch (e) {}
  const m = location.hash.match(/bcmove=([A-Za-z0-9_.-]+)/); if (!m) return;
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {}
  const j = await mvUnpack(m[1]);
  if (!j) { toast("That progress link didn't come through whole. Open the old copy and tap Move again.", 'warn'); return; }
  if (!mvHasOwn()) { mvApply(j); return; }
  openSheet(`<div class="ftCard"><span class="ftK">BRING YOUR PROGRESS</span><h2>Use your progress from the old copy?</h2>
    <p class="note">Old copy: <b>${saveSummary(j.s)}</b><br>This Beta: <b>${saveSummary(S)}</b></p>
    <p class="note">Pick one. The other is kept as a backup on this phone.</p>
    <button class="big" id="mvUse">Use my old progress</button><button class="big warm" id="mvKeep" style="margin-top:8px">Keep this Beta progress</button></div>`, true);
  $('mvUse').onclick = () => mvApply(j);
  $('mvKeep').onclick = () => { try { localStorage.setItem(SAVE_KEY + '-from-dev', JSON.stringify(j.s)); } catch (e) {} closeSheet(); toast('Kept your Beta progress.'); };
}
function mvStart() { if (BC_ENV === 'dev') mvDevStart(); else mvBetaStart(); }
Object.assign(window.__bc, { mvPack, mvUnpack, mvHasOwn, mvKeepDev });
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
// ---------------- "We miss you" reminders (opt-in web push) ----------------
// After a day away the server sends at most one reminder per absence, between 9 am and 8 pm the player's time.
const BC_PUSH = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc-push';
const BC_VAPID = 'BLSRkDhQ14evRT4vhPLxeCK_YWxRItABPyiC6jJ0JuhaxXqWPIqGN5QGY8mIKGouYBYL4K3k-tCXxZutneomu9U';
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent || '');
function pushHint() {
  const h = { lvl: S.lvl };
  try {
    const s = jnCur(); h.stage = s.n; h.claim = jnClaimable();
    const mm = s.m.map(jnMis).find(x => !S.jn.claimed[x.id] && !jnDone(x)); if (mm) h.mission = mm.t;
    const nd = DRINKS.filter(d => d.lvl > S.lvl).sort((a, b) => a.lvl - b.lvl)[0]; if (nd) { h.next = nd.name; h.nextLv = nd.lvl; }
    const ab = S.stats.artBest || {}, arts = Object.keys(LATTE_ART).filter(k => k !== 'free' && LATTE_ART[k].lvl <= S.lvl);
    const weak = arts.sort((a, b) => ((ab[a] || {}).s || 0) - ((ab[b] || {}).s || 0))[0]; if (weak && ((ab[weak] || {}).s || 0) < 0.9) h.art = LATTE_ART[weak].name.toLowerCase();
  } catch (e) {}
  return h;
}
const pushBody = (action, extra) => JSON.stringify(Object.assign({ action, pid: bcPid(true), env: window.BC_ENV === 'dev' ? 'dev' : 'beta', tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hint: pushHint() }, extra || {}));
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushOn() {
  if (typeof insNeeded === 'function' && insNeeded()) { openInstall(typeof openSettings === 'function' ? openSettings : null); return false; }   // iPhone: install first
  if (!pushOk()) { toast(pushIos() ? 'On iPhone, add the game to your Home Screen first, then turn reminders on.' : 'This browser can\u2019t show game reminders.', 'warn'); return false; }
  let perm = Notification.permission;
  if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; } }
  if (perm !== 'granted') { S.settings.remind = false; save(); toast('Reminders are blocked. You can allow notifications for this site in your phone settings.', 'warn'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(BC_VAPID) });
    const r = await fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pushBody('sub', { sub: sub.toJSON() }) });
    if (!r.ok) throw new Error('save');
    S.settings.remind = true; save(); return true;
  } catch (e) { toast('Couldn\u2019t turn reminders on just now. Try again in Settings.', 'warn'); return false; }
}
async function pushOff() {
  S.settings.remind = false; save();
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  try { await fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pushBody('unsub') }); } catch (e) {}
}
// Tell the server the player is here, so the day-away clock restarts. Only for players who turned reminders on.
function pushSeen(leaving) {
  if (S.settings.remind !== true || !pushOk()) return;
  const body = pushBody('seen');
  try { if (leaving && navigator.sendBeacon) { navigator.sendBeacon(BC_PUSH, new Blob([body], { type: 'text/plain' })); return; } } catch (e) {}
  fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}
setTimeout(() => pushSeen(false), 4000);
document.addEventListener('visibilitychange', () => { if (document.hidden) pushSeen(true); else pushSeen(false); });
window.addEventListener('pagehide', () => pushSeen(true));
// Asked once, after the first mission reward is collected, and never on the first load.
function pushOffer(after) {
  if (S.settings.remind !== undefined || S.settings.remindAsked || !pushOk() || (typeof Notification !== 'undefined' && Notification.permission === 'denied')) { if (after) after(); return false; }
  S.settings.remindAsked = true; save();
  const el = jnFx(`<span class="jnIc huge">${jnSvg('<path d="M20 6c-6 0-9 4.5-9 10v6l-3 4h24l-3-4v-6c0-5.5-3-10-9-10z" fill="#f2b632" stroke="#9c6411" stroke-width="1.5"/><circle cx="20" cy="31" r="3.2" fill="#9c6411"/><path d="M29 7l3-3M31 12h4" stroke="#2aa392" stroke-width="2.2" stroke-linecap="round"/>')}</span>
    <h2>Want a reminder?</h2><p>If you're away for a day, the café can send one friendly nudge about your next mission or reward.</p><p class="note">At most one per time away, never at night. Turn it off anytime in Settings.</p>
    <button class="big" id="pushYes">Yes, remind me</button><button class="big warm" id="pushNo">No thanks</button>`);
  el.querySelector('.jnRay').remove();
  const close = () => { jnFxClose(); if (after) after(); };
  $('pushYes').onclick = async () => { SFX.play('pop'); const ok = await pushOn(); if (ok) toast('Reminders are on. See you soon!', 'good'); close(); };
  $('pushNo').onclick = () => { SFX.play('pop'); S.settings.remind = false; save(); close(); };
  return true;
}

// Early access: hide what this device hasn't unlocked, open an invite link, check grants (features.js).
document.querySelectorAll('[data-go="farms"]').forEach(b => { b.style.display = featOn('farms') ? '' : 'none'; });
featStart();
mvStart();                                                       // Dev closes: move players to Beta (move.js)
// ---------------- Inbox: pop-ups and messages the developer sends from his CRM (edge function bc-inbox) ----------------
// A pop-up shows once, when no shift is running. A message stays under Me > Messages until read. Only devices that already
// have a player id (stats, email or early access) can get anything; nothing is sent from here but "read" marks.
const BC_INBOX = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc-inbox', BC_INBOXK = 'barista-city-inbox';
var INBOX = { items: [], at: 0, popping: false };
try { INBOX.items = JSON.parse(localStorage.getItem(BC_INBOXK) || '[]') || []; } catch (e) {}
function inEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function inboxSend(b) { return fetch(BC_INBOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()); }
function inboxUnread() { if (typeof INBOX === 'undefined' || !INBOX) return 0; return INBOX.items.filter(i => i.kind === 'msg' && !i.read_at).length + (typeof upUnread === 'function' ? upUnread() : 0); }
function inboxKeep() { try { localStorage.setItem(BC_INBOXK, JSON.stringify(INBOX.items.slice(0, 40))); } catch (e) {} }
function inboxCheck(force) {
  const pid = bcPid(false); if (!pid || !window.fetch) return;
  if (!force && Date.now() - INBOX.at < 60e3) return;
  INBOX.at = Date.now();
  inboxSend({ action: 'inbox', pid }).then(j => {
    if (!j || !Array.isArray(j.items)) return;
    const local = {}; INBOX.items.forEach(i => { if (i.read_at) local[i.id] = i.read_at; });
    INBOX.items = j.items.map(i => Object.assign(i, { read_at: i.read_at || local[i.id] || null }));
    inboxKeep(); try { navPaint(); } catch (e) {}
    inboxPop();
  }).catch(() => {});
}
function inboxRead(ids) {
  const now = new Date().toISOString(); INBOX.items.forEach(i => { if (ids.indexOf(i.id) >= 0 && !i.read_at) i.read_at = now; }); inboxKeep();
  const pid = bcPid(false); if (pid && window.fetch) inboxSend({ action: 'inbox_read', pid, ids }).catch(() => {});
  try { navPaint(); } catch (e) {}
}
// one pop-up at a time, never over a running shift
function inboxPop() {
  if (typeof INBOX === 'undefined' || !INBOX) return;
  if (INBOX.popping || document.getElementById('inPop')) return;
  if (typeof G !== 'undefined' && G.running && !G.ended) return;
  const n = INBOX.items.filter(i => i.kind === 'note' && !i.read_at).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
  if (!n) { if (typeof upPop === 'function') upPop(); return; }
  INBOX.popping = true;
  const el = document.createElement('div'); el.id = 'inPop'; el.className = 'inPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="inCard"><span class="inK">A NOTE FROM DIJAE</span><b>${inEsc(n.title || 'Barista City')}</b><p>${inEsc(n.body || '').replace(/\n/g, '<br>')}</p><button class="inOk">Got it</button></div>`;
  document.body.appendChild(el);
  try { SFX.play('ding'); } catch (e) {}
  const done = () => { inboxRead([n.id]); el.remove(); INBOX.popping = false; setTimeout(inboxPop, 400); };
  el.querySelector('.inOk').onclick = done;
  el.addEventListener('click', e => { if (e.target === el) done(); });
}
function openInbox() {
  if (typeof INBOX === 'undefined' || !INBOX) return;
  const list = INBOX.items.filter(i => i.kind === 'msg' || i.read_at), ups = typeof upList === 'function' ? upList() : [];
  const upRows = ups.map(u => `<button class="inRow upRow${UPD.read[u.id] ? '' : ' new'}" data-upd="${u.id}"><span class="inDot"></span><span class="inTx"><span class="upRk">${u.kind === 'gameplay' ? 'GAMEPLAY UPDATE' : 'UPDATE NOTES'}${u.ver ? ' \u00b7 ' + inEsc(u.ver) : ''}</span><b>${inEsc(u.title)}</b><small>${inEsc(upDate(u))} \u00b7 ${upItems(u).length} change${upItems(u).length === 1 ? '' : 's'}${upItems(u).some(x => x.tour && tourOk(x.tour)) ? ' \u00b7 with tours' : ''}</small></span></button>`).join('');
  openSheet(`<h2 class="inH">Messages</h2>${upRows ? `<div class="inList">${upRows}</div>` : ''}${list.length ? `<div class="inList">${list.map(i => `<button class="inRow${i.read_at ? '' : ' new'}" data-in="${i.id}"><span class="inDot"></span><span class="inTx"><b>${inEsc(i.title || 'Barista City')}</b><small>${inEsc(new Date(i.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</small><span class="inBody">${inEsc(i.body || '').replace(/\n/g, '<br>')}</span></span></button>`).join('')}</div>` : (upRows ? '' : '<p class="inEmpty">No messages yet. Notes from Dijae about new features and events show here.</p>')}`, false);
  try { navSet('more'); } catch (e) {}
  document.querySelectorAll('[data-upd]').forEach(b => { b.onclick = () => openUpdate(+b.dataset.upd); });
  document.querySelectorAll('[data-in]').forEach(b => { b.onclick = () => { b.classList.add('open'); if (b.classList.contains('new')) { b.classList.remove('new'); inboxRead([+b.dataset.in]); } }; });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) inboxCheck(); });
setTimeout(() => inboxCheck(true), 2500);
// ---------------- Update notes and guided tours ----------------
// Dijae writes update notes in his CRM (table bc_updates): what is new, what got better, what was fixed. The game reads
// the notes for its build from bc-inbox ("updates"), shows a new note once after a shift-free moment, and keeps every
// note under Me > Messages. A "new" line can carry a tour: tapping Show me walks the player to that part of the game
// and highlights the real buttons, step by step, with Back, Next and Close. Invite-only features (featOn) only show
// their lines and tours to players who have that invite.
const BC_UPDK = 'barista-city-upd', BC_UPDSEEN = 'barista-city-upd-read';
var UPD = { list: [], read: {}, at: 0 };
try { UPD.list = JSON.parse(localStorage.getItem(BC_UPDK) || '[]') || []; } catch (e) {}
try { UPD.read = JSON.parse(localStorage.getItem(BC_UPDSEEN) || '{}') || {}; } catch (e) {}
const UP_TYPE = { new: ['New', 'n'], updated: ['Better', 'u'], fixed: ['Fixed', 'f'] };

// ---- the tours: each step opens a screen (go) and highlights one real element (sel), with a short description ----
const goCup = t => () => { gpTab = t; openCup(); };
const BC_TOURS = {
  updates: { name: 'Update notes', steps: [
    { go: 'more', sel: '#nav [data-go="more"]', t: 'Your Me tab', d: 'Update notes live under Me. A number on this tab means something new is waiting for you.' },
    { go: 'more', sel: '[data-go="inbox"]', t: 'Messages', d: 'Open Messages any time to read every update note and every note from Dijae.' },
    { go: 'inbox', sel: '.upRow', t: 'Update notes', d: 'Each note lists what is new, what got better and what was fixed. On a new feature, tap Show me for a short tour like this one.' }] },
  messages: { name: 'Messages', steps: [
    { go: 'more', sel: '[data-go="inbox"]', t: 'Messages from Dijae', d: 'Notes about new features, events and fixes land here. Unread ones have a gold dot.' },
    { go: 'more', sel: '#nav [data-go="more"]', t: 'The red number', d: 'When a new message arrives, the Me tab shows how many you have not read yet.' }] },
  tabs: { name: 'Main menu', steps: [
    { go: 'home', sel: '#nav [data-go="home"]', t: 'Café', d: 'Your café: open the next shift, daily quests, the recipe book, latte art practice and Brag.' },
    { go: 'journey', sel: '#nav [data-go="journey"]', t: 'Journey', d: 'Your path from trainee to master. A ! means a mission reward is ready to collect.' },
    { go: 'shop', sel: '#nav [data-go="shop"]', t: 'Upgrades', d: 'Better grinders, machines and pitchers. The number shows how many you can buy right now.' },
    { go: 'more', sel: '#nav [data-go="more"]', t: 'Me', d: 'Your profile, difficulty, settings, latte art controls, messages and About.' }] },
  pills: { name: 'Coins, rating and fame', steps: [
    { go: 'home', sel: '#coinStat', t: 'Coins', d: 'Tap your coins to see how to earn more and what to buy next.' },
    { go: 'home', sel: '#repStat', t: 'Café rating', d: 'Tap the star to see what raises your rating: speed, the right drink and good latte art.' },
    { go: 'home', sel: '#fameStat', need: () => $('fameStat') && !$('fameStat').hidden, t: 'Fame', d: 'Fame comes from the Golden Pitcher Cup. Tap it to see what it adds to your tips.' }] },
  journey: { name: 'The Barista Journey', steps: [
    { go: 'journey', sel: () => { const g = document.querySelector('.jnGlow'); return g ? g.parentNode : document.querySelector('.jnNode'); }, t: 'You are here', d: 'The glowing stage is where you are. Tap it to see its missions, its chest and what it unlocks.' },
    { go: 'journey', sel: '#nav [data-go="journey"]', t: 'Rewards waiting', d: 'When a mission is done, a ! shows on this tab. Collect it for coins.' }] },
  farms: { name: 'Farm partners', feat: 'farms', steps: [
    { go: 'home', sel: '[data-go="farms"]', t: 'Farm partners', d: 'Serve great cups and Philippine farms write to you. Accept their beans to brew with them.' },
    { go: 'farms', sel: '[data-fmt="pantry"]', t: 'Bean pantry', d: 'Your beans. Put a bag in the grinder and dial it in with three test shots for the best cups.' },
    { go: () => openFarms(), sel: '[data-fmt="farms"]', t: 'Farms and trust', d: 'Every 4 and 5 star cup with a farm\u2019s beans builds trust. Higher trust brings rewards.' },
    { go: () => openFarms(), sel: '[data-fmt="stall"]', t: 'Farm stall', d: 'Buy more of the beans you love here.' }] },
  camps: { name: 'Barista camps', feat: 'camps', steps: [
    { go: 'home', sel: '#cpHomeBtn', t: 'Barista camps', d: 'Six camps, each with a coach, teach 16 new latte arts once you are a seasoned barista.' },
    { go: 'camps', sel: '.cpRow, .cpGate', t: 'Pick a camp', d: 'Enroll, watch the coach, practise in drills and pass a three-cup test to graduate Bronze, Silver or Gold.' }] },
  cup: { name: 'Golden Pitcher Cup', feat: 'camps', steps: [
    { go: 'home', sel: '#gpHomeBtn', t: 'Golden Pitcher Cup', d: 'A latte art competition against six rival baristas, open once you graduate from a camp.' },
    { go: goCup('cup'), sel: '.gpLvls, .cpGate', t: 'Four cup levels', d: 'Three rounds a level: a set art, a free pour and a mirror pair. Win 2 of 3 to take the trophy.' },
    { go: goCup('cup'), sel: '[data-gtab="rivals"]', t: 'Rivals', d: 'See each rival\u2019s style and how you did against them.' },
    { go: goCup('cup'), sel: '[data-gtab="wall"]', t: 'Café wall', d: 'Your trophies, plaques and trophy pitchers hang here.' }] },
  stars: { name: 'Star guests', feat: 'camps', on: () => typeof openStars === 'function', steps: [
    { go: goCup('stars'), sel: '[data-gtab="stars"]', t: 'Star guests', d: 'At 25 fame, famous guests start walking into your café. Their face shows in the line.' },
    { go: goCup('stars'), sel: '.stBook', t: 'Autograph book', d: 'Serve a star 4 stars or better to get their signature. Three 5-star visits earn their signed latte cup.' },
    { go: goCup('stars'), sel: '.stFeed', t: 'Café feed', d: 'Stars rate your café here, next to the cafés they visited before yours.' }] }
};
function tourOk(id) { const t = BC_TOURS[id]; return !!t && (!t.feat || featOn(t.feat)) && (!t.on || t.on()); }

// ---- the tour overlay ----
var TOUR = null;
function tourStart(id) {
  if (!tourOk(id)) return;
  if (typeof navRunning === 'function' && navRunning()) { try { toast('Tours open between shifts.'); } catch (e) {} return; }
  tourEnd(true);
  const steps = BC_TOURS[id].steps.filter(s => !s.need || s.need());
  if (!steps.length) return;
  TOUR = { id, steps, i: 0, gp: typeof gpTab !== 'undefined' ? gpTab : null };
  const el = document.createElement('div'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', BC_TOURS[id].name + ' tour');
  el.innerHTML = `<div class="tourHole" hidden></div><div class="tourTip"><div class="tourHd"><span class="tourK"></span><button class="tourX" aria-label="Close the tour">\u00d7</button></div>
    <b class="tourT"></b><p class="tourD"></p><div class="tourBtns"><button class="tourBack">Back</button><button class="tourNext">Next</button></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.tourX').onclick = () => tourEnd();
  el.querySelector('.tourBack').onclick = () => { try { SFX.play('pop'); } catch (e) {} tourShow(TOUR.i - 1); };
  el.querySelector('.tourNext').onclick = () => { try { SFX.play('pop'); } catch (e) {} if (TOUR.i >= TOUR.steps.length - 1) tourEnd(); else tourShow(TOUR.i + 1); };
  tourShow(0);
}
function tourShow(i) {
  if (!TOUR) return;
  const st = TOUR.steps[Math.max(0, Math.min(i, TOUR.steps.length - 1))]; TOUR.i = TOUR.steps.indexOf(st);
  const el = $('tour'); if (!el) return;
  const n = TOUR.steps.length, last = TOUR.i === n - 1;
  el.querySelector('.tourK').textContent = `${BC_TOURS[TOUR.id].name.toUpperCase()} \u00b7 ${TOUR.i + 1} OF ${n}`;
  el.querySelector('.tourT').textContent = st.t; el.querySelector('.tourD').textContent = st.d;
  el.querySelector('.tourBack').hidden = TOUR.i === 0;
  el.querySelector('.tourNext').textContent = last ? 'Done' : 'Next';
  el.classList.add('moving');
  const go = typeof st.go === 'function' ? st.go : (navGoals()[st.go] || null);
  const sameScreen = TOUR.lastGo === st.go && document.getElementById('sheet') && !$('sheet').hidden;
  if (go && !sameScreen) { try { go(); } catch (e) {} }
  TOUR.lastGo = st.go;
  const k = TOUR.k = (TOUR.k || 0) + 1;
  setTimeout(() => {
    if (!TOUR || TOUR.k !== k) return;
    const t = tourTarget(st);
    if (t && t.scrollIntoView) { try { t.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { t.scrollIntoView(); } }
    setTimeout(() => { if (TOUR && TOUR.k === k) { tourPlace(); el.classList.remove('moving'); } }, 80);
  }, go && !sameScreen ? 380 : 40);
}
function tourTarget(st) {
  let t = null;
  try { t = typeof st.sel === 'function' ? st.sel() : document.querySelector(st.sel); } catch (e) {}
  if (!t) return null;
  const r = t.getBoundingClientRect(); return r.width || r.height ? t : null;
}
// put the ring over the element and the bubble above or below it, always on screen
function tourPlace() {
  const el = $('tour'); if (!el || !TOUR) return;
  const st = TOUR.steps[TOUR.i], t = tourTarget(st), hole = el.querySelector('.tourHole'), tip = el.querySelector('.tourTip');
  const W = innerWidth, H = innerHeight, pad = 8;
  if (!t) { hole.hidden = true; el.classList.add('dim'); tip.style.top = Math.max(16, (H - tip.offsetHeight) / 2) + 'px'; return; }
  el.classList.remove('dim'); hole.hidden = false;
  const r = t.getBoundingClientRect();
  const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 8, r.width + pad * 2), h = Math.min(H - 8, r.height + pad * 2);
  Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const th = tip.offsetHeight, gap = 14;
  let top = y + h + gap;
  if (top + th > H - 12) top = y - th - gap;
  if (top < 12) top = Math.max(12, Math.min(H - th - 12, y + h + gap));
  tip.style.top = top + 'px';
}
function tourEnd(quiet) {
  const el = $('tour'); if (el) el.remove();
  if (TOUR && TOUR.gp != null && typeof gpTab !== 'undefined') gpTab = TOUR.gp;
  const had = !!TOUR; TOUR = null;
  if (had && !quiet) { try { SFX.play('ding'); } catch (e) {} }
}
window.addEventListener('resize', () => { if (TOUR) tourPlace(); });
document.addEventListener('scroll', () => { if (TOUR && !$('tour').classList.contains('moving')) tourPlace(); }, true);
document.addEventListener('keydown', e => { if (TOUR && e.key === 'Escape') tourEnd(); });

// ---- the notes ----
function upItems(u) { return (Array.isArray(u.items) ? u.items : []).filter(x => x && x.text && (!x.feat || featOn(x.feat)) && (!x.tour || !BC_TOURS[x.tour] || !BC_TOURS[x.tour].feat || featOn(BC_TOURS[x.tour].feat))); }
function upList() { return UPD.list.filter(u => upItems(u).length).sort((a, b) => b.id - a.id); }
function upUnread() { if (typeof UPD === 'undefined' || !UPD) return 0; return upList().filter(u => !UPD.read[u.id]).length; }
function upMarkRead(id) { if (UPD.read[id]) return; UPD.read[id] = Date.now(); try { localStorage.setItem(BC_UPDSEEN, JSON.stringify(UPD.read)); } catch (e) {} try { navPaint(); } catch (e) {} }
function upDate(u) { try { return new Date(u.at || u.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { return ''; } }
function upBody(u) {
  const xs = upItems(u), run = typeof navRunning === 'function' && navRunning();
  const sec = ['new', 'updated', 'fixed'].map(k => { const ys = xs.filter(x => (x.type || 'new') === k); if (!ys.length) return '';
    return `<div class="upSec"><span class="upTag ${UP_TYPE[k][1]}">${UP_TYPE[k][0]}</span><ul>${ys.map(x => `<li><span>${inEsc(x.text)}</span>${k === 'new' && x.tour && tourOk(x.tour) ? `<button class="upShow" data-tour="${x.tour}"${run ? ' disabled' : ''}>Show me</button>` : ''}</li>`).join('')}</ul></div>`; }).join('');
  return `${u.intro ? `<p class="upIntro">${inEsc(u.intro)}</p>` : ''}${sec}${run ? '<p class="note">Tours open between shifts.</p>' : ''}`;
}
function upKind(u) { return u.kind === 'gameplay' ? 'GAMEPLAY UPDATE' : 'WHAT\u2019S NEW'; }
function upHead(u) { return `<span class="inK">${upKind(u)}${u.ver ? ' \u00b7 ' + inEsc(u.ver) : ''}${u.test ? ' \u00b7 TEST' : ''}</span><b>${inEsc(u.title)}</b>`; }
function upBindShow(root, before) { root.querySelectorAll('[data-tour]').forEach(b => b.onclick = e => { e.stopPropagation(); try { SFX.play('pop'); } catch (er) {} if (before) before(); tourStart(b.dataset.tour); }); }
// one note, opened from Messages
function openUpdate(id) {
  const u = UPD.list.find(x => x.id === id); if (!u) return openInbox();
  upMarkRead(u.id);
  openSheet(`<div class="upFull${u.kind === 'gameplay' ? ' upGp' : ''}">${upHead(u)}<small class="note">${upDate(u)}</small>${upBody(u)}</div><button class="big ghost" id="upBack" style="margin-top:12px">Back to Messages</button>`, false);
  try { navSet('more', false); } catch (e) {}
  upBindShow($('sheetBody'));
  $('upBack').onclick = () => { try { SFX.play('pop'); } catch (e) {} openInbox(); };
}
// a new note pops up once: only between shifts, only for players who have played, only for notes from the last 3 weeks
function upPop() {
  if (typeof INBOX === 'undefined' || INBOX.popping || document.getElementById('inPop') || TOUR) return false;
  if (typeof G !== 'undefined' && G.running && !G.ended) return false;
  if (!S || !S.stats || !(S.stats.served > 0)) return false;
  const u = upList().filter(x => !UPD.read[x.id] && Date.now() - Date.parse(x.at || x.created_at || 0) < 21 * 864e5).sort((a, b) => a.id - b.id)[0];
  if (!u) return false;
  INBOX.popping = true;
  const el = document.createElement('div'); el.id = 'inPop'; el.className = 'inPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="inCard upCard${u.kind === 'gameplay' ? ' upGp' : ''}">${upHead(u)}<div class="upScroll">${upBody(u)}</div><button class="inOk">Got it</button></div>`;
  document.body.appendChild(el);
  try { SFX.play('ding'); } catch (e) {}
  const close = () => { upMarkRead(u.id); el.remove(); INBOX.popping = false; };
  el.querySelector('.inOk').onclick = () => { close(); setTimeout(inboxPop, 400); };
  el.addEventListener('click', e => { if (e.target === el) { close(); setTimeout(inboxPop, 400); } });
  upBindShow(el, close);
  return true;
}
function upKeep() { try { localStorage.setItem(BC_UPDK, JSON.stringify(UPD.list.slice(0, 20))); } catch (e) {} }
function upCheck(force) {
  if (!window.fetch) return;
  if (!force && Date.now() - UPD.at < 60e3) return;
  UPD.at = Date.now();
  fetch(BC_INBOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'updates', pid: bcPid(false) || undefined, build: BC_BUILD || 0 }) })
    .then(r => r.json()).then(j => {
      if (!j || !Array.isArray(j.updates)) return;
      UPD.list = j.updates; upKeep();
      try { navPaint(); } catch (e) {}
      try { inboxPop(); } catch (e) {}
    }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) upCheck(); });
setTimeout(() => upCheck(true), 3000);
// Dev only: ?tour=<id> starts a tour after load, to try one without a note
if (window.BC_ENV === 'dev') { const tq = new URLSearchParams(location.search).get('tour'); if (tq) setTimeout(() => tourStart(tq), 2500); }
}
