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
