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
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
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
  toppings: [], whip: false, ice: false, iceCream: false, art: null, shotAfterMilk: false });
const active = () => G.guests.find(g => g.id === G.activeId && g.state !== 'leaving') || null;
const capacity = () => 3 + tier('counter');
const groupCount = () => [1, 2, 2, 3][tier('machine')];
const wandCount = () => tier('machine') >= 1 || tier('pitcher') >= 2 ? 2 : 1;

function toast(msg, cls = '') {
  const d = document.createElement('div'); d.textContent = msg; if (cls) d.className = cls;
  $('toast').appendChild(d); setTimeout(() => d.remove(), 2600);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
}
function volume(d) { return d.layers.reduce((a, l) => a + l.ml, 0) + (d.milk && !d.milk.cold ? d.milk.ml * d.milk.foam / 100 : 0); }
function genSpec(lv) {
  const pool = unlockedDrinks(lv);
  const weights = pool.map(d => 1 + (d.lvl >= lv - 1 ? 0.8 : 0));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0), d = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { d = pool[i]; break; } }
  return specFor(d, lv, true);
}
function specFor(d, lv, mods) {
  const s = { id: d.id, name: d.name, cup: d.cup, shot: d.shot || null, water: d.water || 0, waterFirst: !!d.waterFirst,
    milk: d.milk || 0, foam: d.foam || 'none', milkType: d.milkType || 'whole', cold: !!d.cold, temp: [55, 65],
    pumps: Object.assign({}, d.pumps || {}), toppings: [...(d.toppings || [])], whip: !!d.whip, ice: !!d.ice,
    iceCream: !!d.iceCream, shotLast: !!d.shotLast, artOk: !!d.art, art: null, mods: [], price: d.price };
  if (!mods) return s;
  if (s.milk && !d.milkType && lv >= 2 && Math.random() < 0.35) {
    s.milkType = pick(['oat', 'oat', 'almond', 'soy', 'skim']); s.mods.push(MILKS[s.milkType].name);
  }
  if (s.milk && !s.cold && lv >= 3 && Math.random() < 0.1) {
    if (Math.random() < 0.5) { s.temp = [66, 72]; s.mods.push('Extra hot'); } else { s.temp = [45, 52]; s.mods.push('Kids temp'); }
  }
  if (['latte', 'cappuccino', 'flatwhite', 'breve', 'americano', 'icedlatte'].includes(s.id) && Math.random() < 0.32) {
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
    s.art = pick(pats); s.mods.push(`${LATTE_ART[s.art].name} art please`);
  }
  return s;
}
function specLine(s) {
  const p = [CUPS[s.cup].name + ' ' + CUPS[s.cup].size];
  if (s.iceCream) p.push('1 scoop ice cream');
  if (s.ice) p.push('ice');
  for (const [k, n] of Object.entries(s.pumps)) p.push(`${SYRUPS[k].name} ×${n}`);
  if (s.water && s.waterFirst) p.push(`${s.water} ml hot water first`);
  if (s.shot && !s.shotLast) p.push(SHOTS[s.shot].name.toLowerCase() + ' ' + SHOTS[s.shot].yield.join('–') + ' g');
  if (s.water && !s.waterFirst) p.push(`${s.water} ml hot water`);
  if (s.milk) p.push(`${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}${s.cold ? ' (cold)' : ', ' + FOAMS[s.foam].name.toLowerCase() + ' ' + FOAMS[s.foam].range.join('–') + '%, ' + s.temp.join('–') + ' °C'}`);
  if (s.shot && s.shotLast) p.push('shots poured on top last');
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
  if (d && d.ice) for (let i = 0; i < 4; i++) layers += `<rect x="${24 + (i % 2) * 9}" y="${bot - 12 - i * 8}" width="8" height="7" rx="1.5" fill="rgba(255,255,255,.35)" stroke="rgba(255,255,255,.6)" stroke-width=".6"/>`;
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
  if (s.cold && s.milk) k.push('coldmilk');
  if (s.shotLast && s.milk) k.push('steam', 'pour');
  if (s.shot) k.push('grind', 'tamp', 'brew');
  if (s.water && !s.waterFirst) k.push('water');
  if (s.milk && !s.cold && !s.shotLast) k.push('steam', 'pour');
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
    case 'grind': return '18 g into the portafilter';
    case 'tamp': return tier('dist') ? 'Level the bed, press 15 kg' : 'Level by hand, press 15 kg';
    case 'brew': return `${sh.name}: ${Math.round((sh.yield[0] + sh.yield[1]) / 2)} g in ~${Math.round((sh.time[0] + sh.time[1]) / 2)} s`;
    case 'steam': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, ${FOAMS[s.foam].name.toLowerCase()}, ${Math.round((s.temp[0] + s.temp[1]) / 2)} °C`;
    case 'coldmilk': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, no steaming`;
    case 'pour': return s.artOk ? (s.art ? `${LATTE_ART[s.art].name} latte art` : 'with latte art') : s.shotLast ? 'Shots go on top after' : 'Into the cup';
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
    const ds = Math.abs(sh.dose - 18) <= 0.5 ? 1 : 0.8, dis = sh.dist >= 0.9 ? 1 : 0.6 + sh.dist * 0.4, tps = inRange(sh.tamp, [13, 17]) ? 1 : 0.8;
    let sc = ys * 0.35 + ts * 0.3 + ds * 0.15 + tps * 0.1 + dis * 0.1 - (sh.channel ? 0.12 : 0);
    sc *= 1 + [0, 0.03, 0.06, 0.09][tier('machine')] + (tier('portafilter') ? 0.03 : 0);
    const notes = [];
    if (!inRange(sh.yield, T.yield)) notes.push(`${fmt1(sh.yield)} g out, aim ${T.yield.join('–')} g (a better scale helps)`);
    if (sh.channel) notes.push('channeling: a WDT tool or distributor levels the bed');
    if (ds < 1) notes.push(`dose ${fmt1(sh.dose)} g: a better grinder doses closer to 18 g`);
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
  if (s.shotLast && d.shot && d.milk) add('Layers', d.shotAfterMilk ? 1 : 0.5, 1, d.shotAfterMilk ? 'Shots on top. Beautiful layers.' : 'Milk first, then the shots on top');
  if (s.art) { const a = d.art; add('Latte art', a ? (a.pattern === s.art ? a.score : a.score * 0.5) : 0, 2, a ? `${LATTE_ART[a.pattern].name} ${Math.round(a.score * 100)}%${a.pattern !== s.art ? `, they wanted a ${LATTE_ART[s.art].name.toLowerCase()}` : ''}` : `They wanted a ${LATTE_ART[s.art].name.toLowerCase()}`); }
  if (!s.shot && !s.milk) add('Drink', 1, 1, '');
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
  W.cups = []; W.sel = null; picked = null;
  W.pits = Array.from({ length: pitcherCount() }, (_, i) => ({ id: 'm' + i, loc: { k: 'rest', i }, milk: null, job: null }));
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
function stopAllJobs() { for (const o of [...W.pfs, ...W.cups, ...W.pits]) { if (o.job && o.job.h) o.job.h.stop(); o.job = null; } }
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
  return [0, 0];
}
const cupW = c => c.loc.k === 'slot' ? [66, 66, 66, 66, 66, 58, 52][slotN()] : groupCount() === 3 ? 36 : 42;
function pitPos(p) { return p.loc.k === 'wand' ? [wandXs()[p.loc.i], 224] : [restX(p.loc.i), REST_Y]; }
const pitScale = p => p.loc.k === 'wand' ? (wandCount() === 2 ? 0.64 : 0.92) : 1.1;
const pfScale = p => p.loc.k === 'group' && groupCount() === 3 ? 1.1 : 1.3;

// ---------------- Drawing helpers ----------------
const cupCache = new Map();
function cupStr(d) {
  const key = JSON.stringify([d.cup, d.layers.map(l => [l.color, Math.round(l.ml / 4)]), d.milk && [d.milk.foam | 0, d.milk.cold], d.toppings, d.whip, d.ice, d.art && d.art.pattern]);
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
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc})"><rect x="12" y="-2" width="30" height="7" rx="3.5" fill="#2b1810"/><rect x="38" y="-2.5" width="6" height="8" rx="3" fill="#1a1a1a"/>
    ${tier('portafilter') ? '<path d="M-14 -2 h28 v4 q0 6 -6 7 h-16 q-6 -1 -6 -7z" fill="none" stroke="#6f767c" stroke-width="2.2"/><path d="M-10 4 q10 6 20 0" fill="#c9a07a" stroke="#8a6a4a" stroke-width=".8"/>' : '<path d="M-14 -2 h28 v4 q0 6 -6 7 h-16 q-6 -1 -6 -7z" fill="#b8bec4" stroke="#6f767c" stroke-width="1.2"/><path d="M-5 9 l-1.5 5 M5 9 l1.5 5" stroke="#6f767c" stroke-width="3" stroke-linecap="round"/>'}<ellipse cx="0" cy="-2" rx="13" ry="3.4" fill="#8a9096"/>${bed}</g>`;
}
function pitcherSVG(p, x, y, sc = 1, tilt = 0) {
  const m = p.milk, h = m ? clamp(m.ml / 350, 0.2, 1) * 26 : 0, fh = m && !m.cold ? h * (m.foam || 0) / 100 : 0;
  const col = m ? MILKS[m.type].color : '#fff', id = 'pc' + p.id, pt = tier('pitcher'), body = ['#dfe4e8', '#3a3d42', '#d89a63'][pt], edge = ['#8a949c', '#1f2124', '#9a5f33'][pt], th = tier('thermo');
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc}) rotate(${tilt})"><clipPath id="${id}"><path d="M-14 -38 h28 l3 36 h-34z"/></clipPath>
    <path d="${pt ? 'M-16 -40 h32 l9 -6 l-6 10 l2 33 q0 3 -3 3 h-32 q-3 0 -3 -3z' : 'M-16 -40 h32 l5 -3 l-3 7 l3 34 q0 3 -3 3 h-32 q-3 0 -3 -3z'}" fill="${body}" stroke="${edge}" stroke-width="1.5"/>
    <path d="M-16 -32 q-11 3 -9 14 q1 8 9 9" stroke="${edge}" stroke-width="3.5" fill="none"/>
    <g clip-path="url(#${id})"><rect x="-20" y="${-2 - h}" width="40" height="${h}" fill="${col}"/><rect x="-20" y="${-2 - h - fh}" width="40" height="${fh}" fill="#fffdf8"/></g>
    ${th === 1 ? '<path d="M9 -44 v-8" stroke="#888" stroke-width="2"/><circle cx="9" cy="-55" r="5" fill="#fff" stroke="#555" stroke-width="1.2"/><path d="M9 -55 l2.5 -2.5" stroke="#e2564a" stroke-width="1.3"/>' : ''}
    ${m ? `<text y="-16" text-anchor="middle" font-size="8" font-weight="800" fill="#3a2116" opacity=".8">${MILKS[m.type].name.split(' ')[0].replace('Half', 'H&amp;H')}</text>` : ''}</g>`;
}
function ring(x, y, p, col, r = 9) { const c = 2 * Math.PI * r; return `<g transform="translate(${x},${y})"><circle r="${r + 3}" fill="#fbf4e6"/><circle r="${r}" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="3.5"/><circle r="${r}" fill="none" stroke="${col}" stroke-width="3.5" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90)"/></g>`; }
const SHORT = { latte: 'Latte', conpanna: 'Con panna', caramelmac: 'Caramel mac', piccolo: 'Piccolo', spanish: 'Spanish latte', breve: 'Breve', mocha: 'Mocha', whitemocha: 'White mocha', icedlatte: 'Iced latte', longblack: 'Long black', flatwhite: 'Flat white' };
const shortName = s => SHORT[s.id] || s.name;

// ---------------- Static scene ----------------
function bgSVG() {
  const dec = tier('decor'), t = tier('machine');
  const body = ['#c74a3d', '#d0d4d8', '#e9e2d4', '#26262a'][t], trim = ['#8f2f26', '#9aa0a6', '#b08a4a', '#c98a4b'][t];
  const gcol = ['#2b2b2e', '#c8ccd0', '#e2564a'][tier('grinder')];
  let s = `<defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5634"/><stop offset="1" stop-color="#5c3520"/></linearGradient>
    <linearGradient id="wood2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a44"/><stop offset="1" stop-color="#7a4a2c"/></linearGradient>
    <pattern id="tiles" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#f3ede2"/><path d="M0 9.5h20M10 0v10" stroke="#d9cfbf" stroke-width=".9"/></pattern></defs>
    <rect x="-400" y="-200" width="1200" height="1000" fill="#5c3520"/>
    <rect width="${VW}" height="232" fill="url(#tiles)"/>
`;
  // grinder
  s += `<g data-it="grinder"><rect x="4" y="4" width="96" height="206" fill="transparent"/>
    <path d="M26 6 h52 l-9 34 h-34z" fill="rgba(220,235,240,.35)" stroke="#e8f0f2" stroke-width="2.5"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="${41 + (i % 3) * 11}" cy="${32 - Math.floor(i / 3) * 10}" rx="4.5" ry="5.5" fill="#5a3320"/>`).join('')}
    <rect x="12" y="40" width="80" height="94" rx="11" fill="${gcol}"/><rect x="22" y="50" width="60" height="22" rx="4" fill="#0d1a14"/>
    <text x="52" y="66" text-anchor="middle" font-size="13" font-weight="800" fill="#9ff0c4">18.0g</text>
    <circle cx="52" cy="104" r="16" fill="#2aa392" stroke="#fff" stroke-width="3"/><path d="M45 104 l5 5 l9 -10" stroke="#fff" stroke-width="3" fill="none"/>
    <rect x="45" y="134" width="14" height="22" fill="#888"/><path d="M32 182 h40" stroke="#666" stroke-width="4"/></g>`;
  // wall between grinder and machine: neon sign, art (decor 2+)
  if (tier('sign')) s += `<rect x="104" y="4" width="52" height="24" rx="5" fill="#1d1420"/><text x="130" y="21" text-anchor="middle" font-size="13" font-weight="800" fill="#ff7ab0" style="filter:drop-shadow(0 0 3px #ff4f9a)">OPEN</text>`;
  if (dec >= 2) s += `<rect x="108" y="34" width="44" height="52" rx="3" fill="#7a4a24"/><rect x="112" y="38" width="36" height="44" fill="#f4e3c3"/><circle cx="124" cy="54" r="8" fill="#e98a5a"/><path d="M114 80 q10 -16 18 -6 q8 8 14 -10 v18z" fill="#4f8a8b"/><circle cx="139" cy="48" r="4" fill="#f2b632"/>`;
  // little wall shelf for the distribution tool
  if (tier('dist')) s += `<rect x="${DIST[0] - 24}" y="${DIST[1]}" width="48" height="5" rx="2" fill="#8a5a3a"/><text x="${DIST[0]}" y="${DIST[1] + 16}" text-anchor="middle" font-size="11" font-weight="800" fill="#7a5a3a">${tier('dist') === 2 ? 'Distributor' : 'WDT tool'}</text>`;
  // machine
  const gx = groupXs(), mx0 = 156, mx1 = 340;
  s += `<rect x="${mx0}" y="22" width="${mx1 - mx0}" height="108" rx="14" fill="${body}"/><rect x="${mx0}" y="116" width="${mx1 - mx0}" height="14" fill="${trim}"/>
    <circle cx="178" cy="44" r="12" fill="#f4f0e8" stroke="${trim}" stroke-width="3"/><path d="M178 44 l8 -6" stroke="#333" stroke-width="2.5"/>
    <text x="262" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="${t === 3 ? '#c98a4b' : '#fff'}" opacity=".85">BARISTA CITY</text>
    ${gx.map(x => `<rect x="${x - 17}" y="130" width="34" height="13" rx="5" fill="#8a8f96"/><rect x="${x - 13}" y="141" width="26" height="5" rx="2" fill="#6f747a"/>`).join('')}
    <rect x="${waterX() - 8}" y="130" width="16" height="10" fill="#8a8f96"/><rect x="${waterX() - 3}" y="140" width="6" height="12" fill="#6f747a"/>
    <rect x="${mx0 - 2}" y="${TRAY_Y + 2}" width="${mx1 - mx0 + 4}" height="8" rx="3" fill="#5f6166"/>
    ${wandXs().map(x => `<path d="M${mx1} ${x > 376 ? 52 : 70} q${x - mx1} 0 ${x - mx1} 26 v76" stroke="#9aa0a6" stroke-width="5" fill="none"/><circle cx="${x}" cy="172" r="7" fill="${tier('thermo') === 2 ? '#2aa392' : '#555'}"/>`).join('')}`;
  // back counter
  s += `<rect y="230" width="${VW}" height="24" fill="url(#wood2)"/><rect y="228" width="${VW}" height="4" fill="#c08a5c"/>
    <rect x="${TAMP[0] - 24}" y="${TAMP[1] + 2}" width="48" height="10" rx="4" fill="#2f2f33"/>`;
  s += `<g data-it="knock"><rect x="4" y="216" width="90" height="40" fill="transparent"/><rect x="14" y="230" width="72" height="22" rx="5" fill="#1f1f22"/><rect x="20" y="234" width="60" height="5" fill="#555"/><text class="lbl2" x="50" y="249" text-anchor="middle" fill="#ddd">Knock box</text></g>`;
  s += `<text class="lbl2" x="${TAMP[0]}" y="250" text-anchor="middle">Tamp</text><text class="lbl2" x="${waterX()}" y="250" text-anchor="middle">Water</text><text class="lbl2" x="${wandXs().length > 1 ? 374 : wandXs()[0]}" y="250" text-anchor="middle">Steam</text>`;
  // front counter
  s += `<rect y="254" width="${VW}" height="${WH - 254}" fill="url(#wood)"/><rect y="254" width="${VW}" height="2" fill="#3a2116"/>
    <rect y="338" width="${VW}" height="128" fill="rgba(0,0,0,.14)"/><rect y="470" width="${VW}" height="2" fill="rgba(255,255,255,.08)"/>`;
  CUP_ORDER.forEach((k, i) => { const x = stackX(i), d = newDrink(); d.cup = k;
    s += `<g data-it="stack:${k}"><rect x="${x - 33}" y="258" width="66" height="80" fill="transparent"/>${drawCup(d, x, STACK_Y + 6, 46)}${drawCup(d, x, STACK_Y, 46)}${drawCup(d, x, STACK_Y - 6, 46)}
      <text class="ilbl ilbls" x="${x}" y="${STACK_Y + 24}" text-anchor="middle">${CUPS[k].name.replace('Gibraltar glass', 'Gibraltar').replace('Cappuccino cup', 'Cappuccino').replace('Tulip cup', 'Tulip').replace('Latte mug', 'Latte mug').replace('Iced glass', 'Iced glass')}</text></g>`; });
  const srx = Math.min(42, 200 / slotN() - 8); slotXs().forEach(x => { s += `<ellipse cx="${x}" cy="${SLOT_Y}" rx="${srx}" ry="10" fill="rgba(0,0,0,.25)"/><ellipse cx="${x}" cy="${SLOT_Y}" rx="${srx}" ry="10" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.5" stroke-dasharray="5 4"/>`; });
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
  if (dec >= 3) s += `<rect x="40" y="30" width="320" height="30" rx="12" fill="#8a2b3a"/><rect x="40" y="26" width="320" height="10" rx="5" fill="#a33a4c"/>`;
  if (dec >= 1) s += [10, tier("tipjar") ? 356 : 390].map(x => `<path d="M${x} 0 v8" stroke="#8a6a4a" stroke-width="1.5"/><path d="M${x - 7} 8 h14 l-2 8 h-10z" fill="#c9784a"/>${[-5, -1, 3, 6].map((o, i) => `<path d="M${x + o} 15 q${i % 2 ? 4 : -4} 10 ${i % 2 ? 1 : -2} ${14 + i * 4}" stroke="#4f8a3c" stroke-width="2" fill="none"/>`).join('')}`).join('');
  s += `<rect y="${GH - 5}" width="400" height="5" fill="#b47c52"/>`;
  if (tier('pastry')) s += `<rect x="2" y="${GH - 26}" width="30" height="21" rx="3" fill="rgba(220,240,245,.6)" stroke="#8ab"/><circle cx="10" cy="${GH - 10}" r="4" fill="#d9a441"/><circle cx="20" cy="${GH - 10}" r="4" fill="#c9784a"/><path d="M6 ${GH - 19} q5 -5 10 0z" fill="#e0b060"/><path d="M18 ${GH - 19} q5 -5 10 0z" fill="#b87333"/>`;
  if (tier('tipjar')) { const n = Math.min(6, Math.floor((G.res && G.res.tips || 0) / 4)); s += `<path d="M376 ${GH - 28} h18 v20 q0 3 -3 3 h-12 q-3 0 -3 -3z" fill="rgba(220,240,245,.55)" stroke="#8ab"/>${Array.from({ length: n }, (_, i) => `<ellipse cx="${380 + (i % 3) * 5}" cy="${GH - 10 - Math.floor(i / 3) * 4}" rx="3" ry="1.6" fill="#f2b632" stroke="#b8860b" stroke-width=".5"/>`).join('')}<text x="385" y="${GH - 31}" text-anchor="middle" font-size="7" font-weight="800" fill="#8a6a4a">TIPS</text>`; }
  if (!G.guests.some(g => g.state !== 'leaving')) s += `<text x="200" y="${GH / 2 + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#8a6a4a">${G.running ? 'Guests line up here' : ''}</text>`;
  const hint = curHint && curHint.show && curHint.to && curHint.to.startsWith('guest:') ? +curHint.to.split(':')[1] : null;
  for (const g of G.guests) {
    const x = g.state === 'walking' ? -40 + Math.min(1, (G.t - g.bornAt) / 0.9) * (gx[g.slot] + 40) : g.state === 'leaving' ? gx[g.slot] + Math.min(1, (G.t - g.leftAt) / 0.9) * 460 : gx[g.slot];
    const f = clamp(g.patience / g.maxP, 0, 1), mood = g.state === 'leaving' ? g.mood : f > 0.5 ? 2 : f > 0.25 ? 1 : 0, col = f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a';
    const hi = over === g.id || hint === g.id || (picked && picked.it.startsWith('cup:') && g.state === 'waiting');
    s += `<g data-g="${g.id}" transform="translate(${x.toFixed(1)},0)">${hi ? `<rect class="${over === g.id ? 'gover' : 'gtarget'}" x="${-bw / 2 - 2}" y="1" width="${bw + 4}" height="${GH - 3}" rx="10"/>` : ''}
      <g transform="translate(0,${GH + 2}) scale(0.55)">${person(g.look, { sit: true, mood })}</g>`;
    if (g.state === 'waiting') s += `<g transform="translate(0,14)"><rect x="${-bw / 2}" y="-11" width="${bw}" height="24" rx="8" fill="#fff" stroke="${g.id === G.focusId ? '#2aa392' : '#3a2116'}" stroke-width="${g.id === G.focusId ? 2.5 : 1.3}"/>
        <text x="0" y="3" text-anchor="middle" font-size="${bw < 70 ? 10 : 11}" font-weight="800" fill="#3a2116">${shortName(g.spec)}</text>
        <rect x="${-bw / 2 + 5}" y="9" width="${bw - 10}" height="3" rx="1.5" fill="#e6dccb"/><rect x="${-bw / 2 + 5}" y="9" width="${((bw - 10) * f).toFixed(1)}" height="3" rx="1.5" fill="${col}"/>
        ${g.spec.mods.length ? `<circle cx="${bw / 2 - 2}" cy="-9" r="6" fill="#f2b632"/><text x="${bw / 2 - 2}" y="-5.5" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">+</text>` : ''}</g>`;
    s += '</g>';
  }
  G.gfloats = (G.gfloats || []).filter(o => G.t - o.t0 < 1.4);
  for (const o of G.gfloats) { const t = G.t - o.t0; s += `<text x="${guestXs()[o.slot]}" y="${Math.min(GH - 6, o.y * 0.6) - t * 14}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="${o.size}" fill="${o.color}" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - t, 0, 1)}">${o.text}</text>`; }
  el.innerHTML = s;
}
function addGFloat(slot, y, text, color = '#f2b632', size = 16) { (G.gfloats = G.gfloats || []).push({ slot, y, text, color, size, t0: G.t }); }
function guestAtClient(cx, cy) {
  const el = $('gstrip'); if (!el) return null;
  const r = el.getBoundingClientRect(); if (cy < r.top || cy > r.bottom + 6 || cx < r.left || cx > r.right) return null;
  const x = (cx - r.left) / r.width * 400, gx = guestXs();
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
  tickCam.set = false; tickCam(0);
  liveScene(); liveGuests();
}
let curHint = null;
function liveScene() {
  const dyn = $('dyn'); if (!dyn) return;
  const h0 = curHint && curHint.show ? curHint : null;
  const dragging = drag && drag.moved ? drag.it : null, holding = dragging || (picked && picked.it), hide = id => dragging === id;
  let s = '';
  // scale on the drip tray (barista scale, smart scale)
  if (tier('scale')) groupXs().forEach((x, i) => {
    const p = pfAt({ k: 'group', i }), c = cupAt('tray', i), g = p && p.job && p.job.k === 'brew' ? p.job.layer.ml : c && c.drink.shot ? c.drink.shot.yield : 0;
    s += `<rect x="${x - 19}" y="${TRAY_Y - 3}" width="38" height="7" rx="2" fill="#1f1f22"/><rect x="${x - 15}" y="${TRAY_Y + 4}" width="30" height="11" rx="2" fill="#0d1a14"/><text x="${x}" y="${TRAY_Y + 12.5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${tier('scale') === 2 ? '#7fe0cf' : '#9ff0c4'}">${g.toFixed(1)}g</text>`;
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
  if (tier('dist') && !hide('dist')) {
    const dj = tp && tp.job && tp.job.k === 'dist' ? clamp(tp.job.t / tp.job.dur, 0, 1) : null;
    if (dj != null) { const [px, py] = pfPos(tp); s += distArt(px + (tier('dist') === 1 ? Math.sin(dj * 40) * 5 : 0), py - 6, tier('dist') === 2 ? dj * 720 : 0); }
    else s += `<g data-it="dist"><rect x="${DIST[0] - 26}" y="${DIST[1] - 46}" width="52" height="64" fill="transparent"/>${picked && picked.it === 'dist' ? `<circle class="pickring" cx="${DIST[0]}" cy="${DIST[1] - 14}" r="22"/>` : ''}${distArt(DIST[0], DIST[1], 0)}</g>`;
  }
  const tlook = tier('tamper') ? ['#2b2b2e', '<rect x="' + (TAMP[0] - 10) + '" y="' + (ty - 6) + '" width="20" height="5" rx="2" fill="#c8ccd0"/>'] : ['#7a4a24', ''];
  s += `<g data-it="tamper"><rect x="${TAMP[0] - 24}" y="${ty - 36}" width="48" height="66" fill="transparent"/><rect x="${TAMP[0] - 8}" y="${ty - 28}" width="16" height="28" rx="8" fill="${tlook[0]}"/>${tlook[1]}<rect x="${TAMP[0] - 16}" y="${ty}" width="32" height="9" rx="3" fill="#b8bec4" stroke="#555"/></g>`;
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
  // cups
  for (const c of W.cups) {
    if (hide('cup:' + c.id)) continue;
    const [x, y] = cupPos(c), w = cupW(c), o = orderOf(c);
    const hw = c.loc.k === 'slot' ? Math.max(w, 46) + 8 : w + 8, ht = c.loc.k === 'slot' ? 16 : 8;
    s += `<g data-it="cup:${c.id}"><rect x="${x - hw / 2}" y="${y - w - ht}" width="${hw}" height="${w + ht + 14}" fill="transparent"/>${c === W.sel || (picked && picked.it === 'cup:' + c.id) ? `<ellipse class="pickring" cx="${x}" cy="${y}" rx="${w / 2 + 8}" ry="8"/>` : ''}${drawCup(c.drink, x, y, w)}`;
    if (o && c.loc.k === 'slot') s += `<rect x="${x - 34}" y="${y + 6}" width="68" height="17" rx="8" fill="${o.look.shirt}"/><text x="${x}" y="${y + 18.5}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">${o.name}</text>`;
    if (o && c.loc.k === 'slot' && missingParts(o.spec, c.drink).length === 0 && pumpsOk(o.spec, c.drink) && topsOk(o.spec, c.drink)) s += `<g class="spark"><path d="M${x + 26} ${y - 60} l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z" fill="#fff"/></g>`;
    if (c.job) s += ring(x + w / 2 + 6, y - w, clamp(c.job.t / c.job.dur, 0, 1), '#2aa392', 7);
    if (c.job && c.job.k === 'water') s += `<path class="stream" d="M${waterX()} 152 V${y - 26}" stroke="#9cc6d8" stroke-width="3" stroke-dasharray="6 3"/>`;
    const num = W.cups.indexOf(c) + 1;
    s += `<circle cx="${x - w / 2 - 2}" cy="${y - w - 4}" r="10" fill="#3a2116" stroke="#fff" stroke-width="2"/><text x="${x - w / 2 - 2}" y="${y - w + 0.5}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${num}</text>`;
    const cl = cremaLeft(c);
    if (cl != null) { const ry = y - w + (c.job ? 22 : 0); s += `<g class="${cl < 8 ? 'badgePulse' : ''}">${ring(x + w / 2 + 6, ry, clamp(cl / 28, 0, 1), cl < 8 ? '#e2564a' : '#c98a4b', 8)}<text x="${x + w / 2 + 6}" y="${ry + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#3a2116">${Math.ceil(cl)}</text></g>`; }
    s += '</g>';
  }
  // pitchers
  for (const p of W.pits) {
    if (hide('pit:' + p.id)) continue;
    if (p.job && p.job.k === 'pour') {
      const c = cupById(p.job.cup); if (c) { const [cx, cy] = cupPos(c), w = cupW(c); s += `${pitcherSVG(p, cx + w * 0.45, cy - w * 0.9, 1, -60)}<path class="stream" d="M${cx + 6} ${cy - w * 1.25} q-4 10 -4 ${w * 0.4}" stroke="${MILKS[p.milk.type].color}" stroke-width="5" fill="none" stroke-dasharray="6 3"/>`; continue; }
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
  if (picked && drawerOf(picked.it)) { const d = DRAWERS.find(x => x.k === drawerOf(picked.it));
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
    case 'syr': case 'top': case 'milk': case 'ice': case 'icecream': case 'whip': {
      const dk = drawerOf(key);
      if (drawer === dk) { const c = drawerCells(dk).find(c => c.it === key); if (c) return [c.x, c.y - 26]; }
      const d = DRAWERS.find(x => x.k === dk); return [d.x, 510]; }
    case 'drawer': { const d = DRAWERS.find(x => x.k === v); return d ? [d.x, 510] : null; }
    case 'knock': case 'knock2': return [KNOCK[0], KNOCK[1]];
    case 'rest': return [restX(i), REST_Y - 26];
    case 'machine': return [262, 64];
  }
  return null;
}

// ---------------- Pointer: drag, or tap to pick and tap to place ----------------
let drag = null, picked = null, pan = null;
function svgPoint(e) { const svg = $('room'), m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
const DRAGGABLE = /^(pf|cup|pit|stack|milk|syr|top|ice|icecream|whip|dist)(:|$)/;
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
  const g = guestAtClient(e.clientX, e.clientY); if (!g) return;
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
  if (it === 'dist') { const p = pfAt({ k: 'tamp' }); if (p && p.st === 'dosed' && !p.job && !(p.prep && p.prep.distDone)) { dropOn('dist', 'pf:' + p.id); return; } picked = { it }; SFX.play('tap'); toast('Put the dosed portafilter on the tamp mat, then tap it'); return; }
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
  return true;
}
function dragArt(it) {
  if (it === 'dist') return distArt(0, 20, 0, 1.4);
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
  const cupSpots = () => { slotXs().forEach((x, i) => { if (!cupAt('slot', i)) add('slot:' + i, 62); }); groupXs().forEach((x, i) => { if (!cupAt('tray', i)) add('tray:' + i, groupCount() === 3 ? 30 : 38); }); if (!cupAt('water')) add('water', 30); };
  if (k === 'stack') cupSpots();
  if (k === 'cup') { cupSpots(); add('knock', 54); }
  if (k === 'pf') { const p = pfById(v);
    if (!pfAt({ k: 'grinder' }) && p.st === 'empty') { add('grind', 70); T.push({ key: 'grind', x: 52, y: 106, r: 80 }); }
    if (!pfAt({ k: 'tamp' }) && p.st === 'dosed') add('tamp', 54);
    groupXs().forEach((x, i) => { if (!pfAt({ k: 'group', i })) add('group:' + i, groupCount() === 3 ? 32 : 44); });
    if (p.st !== 'empty') add('knock', 60); }
  if (k === 'pit') { const p = pitById(v);
    if (p.milk && !p.milk.steamed) wandXs().forEach((x, i) => { if (!pitAt('wand', i)) add('wand:' + i, 60); });
    if (p.milk) W.cups.forEach(c => add('cup:' + c.id, 50));
    for (let i = 0; i < pitcherCount(); i++) if (!pitAt('rest', i)) add('rest:' + i, 46);
    if (p.milk) add('knock', 54); }
  if (k === 'milk') { W.pits.filter(p => !p.milk && !p.job).forEach(p => add('pit:' + p.id, 52)); W.cups.forEach(c => add('cup:' + c.id, 48)); }
  if (['syr', 'top', 'ice', 'icecream', 'whip'].includes(k)) W.cups.forEach(c => add('cup:' + c.id, 54));
  if (k === 'dist') { const p = pfAt({ k: 'tamp' }); if (p && p.st === 'dosed' && !p.job && !(p.prep && p.prep.distDone)) add('pf:' + p.id, 70); }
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

function distArt(x, y, spin = 0, sc = 1) {
  if (tier('dist') === 2) return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-15" y="-16" width="30" height="16" rx="5" fill="#2b2b2e"/><ellipse cy="-16" rx="15" ry="4.5" fill="#c8ccd0"/><path d="M${(-9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16 L${(9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16" stroke="#8a9096" stroke-width="2"/></g>`;
  return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-7" y="-40" width="14" height="16" rx="4" fill="#7a4a24"/><rect x="-8" y="-25" width="16" height="4" rx="1" fill="#c8ccd0"/>${[-4, -1.3, 1.3, 4].map(o => `<path d="M${o} -21 v20" stroke="#c8ccd0" stroke-width="1.3"/>`).join('')}</g>`;
}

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
  c.loc = k === 'water' ? { k: 'water' } : { k, i: +v };
  SFX.play(CUPS[c.drink.cup].glass ? 'glass' : 'cup'); W.sel = c;
  if (k === 'water' && autoMachines()) startWater(c);
  if (k === 'tray' && autoMachines()) { const p = pfAt({ k: 'group', i: +v }); if (p && p.st === 'tamped' && !p.job) startBrew(+v); }
}
const autoMachines = () => mode() === 'easy' || G.tutorial;
function newCup(type, key) {
  const d = newDrink(); d.cup = type;
  const c = { id: 'c' + W.nid++, drink: d, loc: null, job: null, forId: null };
  const open = G.guests.filter(g => g.state === 'waiting' && !cupFor(g));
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
  if (k === 'dist') { const p = pfById(tv); if (p && p.st === 'dosed' && !p.job) { p.job = { k: 'dist', t: 0, dur: tier('dist') === 2 ? 0.7 : 1.1 }; picked = null; SFX.play('scoop'); } return; }
  if (k === 'pf') {
    const p = pfById(v);
    if (tk === 'grind') { p.loc = { k: 'grinder' }; SFX.play('click'); if (autoMachines()) startGrind(p); return; }
    if (tk === 'tamp') { p.loc = { k: 'tamp' }; SFX.play('click'); return; }
    if (tk === 'group') { p.loc = { k: 'group', i: +tv }; SFX.play('lock'); if (autoMachines() && p.st === 'tamped' && cupAt('tray', +tv)) startBrew(+tv); return; }
    if (tk === 'knock') { const back = groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); p.st = 'empty'; p.prep = null; p.loc = back >= 0 ? { k: 'group', i: back } : { k: 'grinder' }; SFX.play('knock'); return; }
  }
  if (k === 'pit') {
    const p = pitById(v);
    if (tk === 'wand') { p.loc = { k: 'wand', i: +tv }; SFX.play('click'); if (autoMachines()) startSteam(p); return; }
    if (tk === 'cup') { pourInto(p, cupById(tv)); return; }
    if (tk === 'rest') { p.loc = { k: 'rest', i: +tv }; SFX.play('click'); return; }
    if (tk === 'knock') { p.milk = null; SFX.play('pour'); toast('Milk poured out'); return; }
  }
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
  $('hintText').innerHTML = `<b>${g.name}: ${g.spec.name}</b> · ${mode() === 'pro' ? (g.spec.mods.join(' · ') || 'Classic recipe') : specLine(g.spec)}`;
  $('hint').className = 'recipe';
}

// ---------------- Machines that run by themselves ----------------
function startGrind(p) {
  p.job = { k: 'grind', t: 0, dur: [3.2, 2.3, 1.6][tier('grinder')], h: SFX.loop('grind') };
}
function startTamp(p) { p.job = { k: 'tamp', t: 0, dur: [1.2, 1, 0.8][tier('dist')] * (tier('tamper') ? 0.85 : 1) }; SFX.play('tamp'); }
function startBrew(i) {
  const p = pfAt({ k: 'group', i });
  if (!p) { toast('Lock a tamped portafilter into this group first'); return; }
  if (p.job) return;
  if (p.st === 'used') { toast('That puck is used. Knock it out and grind fresh coffee.', 'warn'); return; }
  if (p.st !== 'tamped') { toast(p.st === 'empty' ? 'The portafilter is empty. Grind and tamp first.' : 'Tamp the coffee before you brew'); return; }
  const c = cupAt('tray', i);
  if (!c) { toast('Slide a cup under the group first'); return; }
  const o = orderOf(c), sh = (o && o.spec.shot) || 'double';
  p.job = { k: 'brew', t: 0, dur: [9.5, 8.5, 8, 7.5][tier('machine')] * (sh === 'lungo' ? 1.3 : sh === 'ristretto' ? 0.7 : 1), cup: c.id, shot: sh, h: SFX.loop('brew') };
  SFX.play('lock');
  p.job.layer = { k: 'shot', ml: 0, color: c.drink.milk ? '#6b3d20' : '#3b2014' };
  c.drink.layers.push(p.job.layer);
}
function startSteam(p) {
  if (!p.milk || p.milk.steamed || p.job) return;
  const go = foam => {
    const ml = p.milk.ml;
    p.job = { k: 'steam', t: 0, dur: [7, 6, 5.5, 5][tier('machine')], foam, temp: 60, h: SFX.loop('steam') };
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
    if (j.k === 'grind') { const t = tier('grinder'); p.st = 'dosed'; p.prep = { dose: 18 + rnd(-1, 1) * [0.7, 0.35, 0.05][t] }; SFX.play('click'); if (autoMachines() && !pfAt({ k: 'tamp' }) && G.tutorial === false && false) {} }
    if (j.k === 'dist') { (p.prep = p.prep || { dose: 18 }).distDone = true; addFloat(TAMP[0], TAMP[1] - 70, tier('dist') === 2 ? 'Level bed' : 'WDT: no clumps', '#7fe0cf', 12); SFX.play('tap'); }
    if (j.k === 'tamp') { p.st = 'tamped'; Object.assign(p.prep = p.prep || { dose: 18 }, { dist: [0.86, 0.95, 1][p.prep && p.prep.distDone ? tier('dist') : 0] + rnd(-0.05, 0.04), tamp: tier('tamper') ? 15 : rnd(12.5, 17.5) }); SFX.play('knock'); const tags = [tier('tamper') ? '15 kg' : ''].filter(Boolean); if (tags.length) addFloat(TAMP[0], TAMP[1] - 70, tags.join(' · '), '#7fe0cf', 12); }
    if (j.k === 'brew') {
      const c = cupById(j.cup), T = SHOTS[j.shot], v = [2.2, 1.2, 0.5][tier('scale')], pr = p.prep || { dose: 18, dist: 0.9, tamp: 15 };
      const channel = pr.dist < 0.83 && Math.random() < 0.5;
      const y = (T.yield[0] + T.yield[1]) / 2 + rnd(-1, 1) * v, tm = (T.time[0] + T.time[1]) / 2 + rnd(-1, 1) * v * 1.5 - (channel ? 4 : 0);
      c.drink.shot = { yield: y, time: tm, dose: pr.dose, tamp: pr.tamp, dist: pr.dist, channel }; j.layer.ml = y;
      c.drink.shotAt = G.t; if (c.drink.milk) c.drink.shotAfterMilk = true;
      p.st = 'used'; SFX.play('click');
      { const [bx] = pfPos(p), tg = channel ? 'Channeled shot' : tier('scale') === 2 ? `Auto-stop ${y.toFixed(0)} g` : tier('scale') ? `${y.toFixed(0)} g in ${tm.toFixed(0)} s` : tier('portafilter') ? 'Even extraction' : ''; if (tg) addFloat(bx, TRAY_Y - 60, tg, channel ? '#e2564a' : '#7fe0cf', 11); }
    }
  }
  for (const p of W.pits) {
    const j = p.job; if (!j) continue; j.t += dt;
    if (j.k === 'steam' && j.h) j.h.set({ mode: j.t / j.dur < 0.4 ? 'stretch' : 'texture', temp: 10 + j.t / j.dur * 52 });
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); changed = true;
    if (j.k === 'steam') { const F = FOAMS[j.foam].range, tv = [4, 2, 1][tier('thermo')], m = p.milk;
      p.job = null; p.milk = { type: m.type, ml: m.ml, foam: (F[0] + F[1]) / 2 + rnd(-1, 1) * 2 * (MILKS[m.type].foamy || 1), temp: 60 + rnd(-1, 1) * tv, steamed: true, cold: false, at: G.t, foamKind: j.foam }; SFX.play('click'); if (tier('thermo')) { const [px, py] = pitPos(p); addFloat(px, py - 60, (tier('thermo') === 2 ? 'Auto-stop ' : '') + Math.round(p.milk.temp) + '°C', '#7fe0cf', 11); } }
    else if (j.k === 'pour') { finishPour(p); p.job = null; const back = [...Array(pitcherCount()).keys()].find(i => !pitAt('rest', i)); if (p.loc.k === 'wand' && back != null) p.loc = { k: 'rest', i: back }; }
  }
  for (const c of W.cups) {
    const j = c.job; if (!j) continue; j.t += dt;
    if (j.k === 'water') j.layer.ml = clamp(j.t / j.dur, 0, 1) * j.ml;
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); c.job = null; c.drink.water = j.ml; changed = true;
  }
  return changed;
}
function pumpsOk(s, d) { const ks = new Set([...Object.keys(s.pumps), ...Object.keys(d.pumps)]); for (const k of ks) if ((s.pumps[k] || 0) !== (d.pumps[k] || 0)) return false; return true; }
function topsOk(s, d) { return s.toppings.every(k => d.toppings.includes(k)); }

// ---------------- Guests ----------------
function spawnGuest(spec, opts = {}) {
  const lv = S.lvl;
  const types = Object.entries(GUEST_TYPES).filter(([k, t]) => !t.lvl || t.lvl <= lv);
  let r = Math.random() * types.reduce((a, [, t]) => a + t.w, 0), type = 'regular';
  for (const [k, t] of types) { r -= t.w; if (r <= 0) { type = k; break; } }
  spec = spec || genSpec(lv);
  const used = G.guests.filter(g => g.state !== 'leaving').map(g => g.slot); let slot = 0; while (used.includes(slot)) slot++;
  const steps = buildSteps(spec).length;
  const maxP = (70 + steps * 16 + (spec.art ? 10 : 0)) * GUEST_TYPES[type].patience * (1 + 0.1 * tier('decor')) * (mode() === 'easy' ? 1.5 : 1);
  const g = { id: G.nextId++, name: opts.name || pick(NAMES), type: opts.type || type, spec, patience: maxP, maxP, slot, state: 'walking', bornAt: G.t, rush: isRush(), drink: newDrink(),
    look: { skin: pick(SKINS), hair: pick(HAIRS), style: Math.floor(Math.random() * 6), shirt: pick(SHIRTS), acc: Math.floor(Math.random() * 6), hat: pick(SHIRTS) } };
  if (G.practice || G.tutorial) g.type = 'regular';
  G.guests.push(g); SFX.play('door');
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
  G.res.walkouts++; S.stats.walkouts++; S.rep = clamp(S.rep * 0.9 + 0.4, 0, 5);
  g.mood = 0; SFX.play('walkout'); toast(`${g.name} got tired of waiting and left`, 'warn');
  G.res.xp -= 12; addXp(-12); G.combo = 0;
  removeGuest(g, 'walkout');
}
function serveCup(c, g) {
  if (!g || g.state !== 'waiting') return;
  W.cups = W.cups.filter(x => x !== c); if (W.sel === c) W.sel = null;
  SFX.play('bell');
  const ev = evaluate(g, c.drink), sp = clamp(g.patience / g.maxP, 0, 1), T = GUEST_TYPES[g.type], mul = MODES[mode()].pay;
  const combo = !G.practice && !G.tutorial && G.t - (G.lastServe || -99) < 12 ? (G.combo || 1) + 1 : 1; G.combo = combo; G.lastServe = G.t;
  let coins = 0, tip = 0, xp = 0;
  if (!G.practice && !G.tutorial) {
    coins = Math.round(g.spec.price * (0.6 + ev.q * 0.8) * mul);
    tip = Math.round(g.spec.price * ev.q * ev.q * sp * T.tip * (tier('tipjar') ? 1.2 : 1) * mul);
    if (!g.spec.art && c.drink.art && c.drink.art.poured) { const at = Math.round((1 + 5 * c.drink.art.score) * mul); tip += at; addGFloat(g.slot, 40, `+${at} art tip`, '#fbf4e6', 13); }
    if (tier('pastry') && ev.stars >= 4) { coins += 2; addGFloat(g.slot, 30, '+2 pastry', '#e0b060', 13); }
    const points = Math.round((ev.q * 100 + sp * 40 + (c.drink.art ? c.drink.art.score * 30 : 0)) * mul);
    xp = [0, -8, 1, 6, 10, 14][ev.stars] + (c.drink.art && c.drink.art.score > 0.8 ? 3 : 0);
    if (combo >= 2) { const b = (combo - 1) * 4; coins += b; G.res.combos = Math.max(G.res.combos || 0, combo); addGFloat(g.slot, 62, `Combo ×${combo}`, '#b9a6ff', 16); SFX.play('combo'); }
    const R = G.res; R.served++; R.stars.push(ev.stars); R.coins += coins + tip; R.tips += tip; R.points += points; R.xp += xp; if (g.rush) R.rush++;
    S.coins += coins + tip; S.rep = clamp(S.rep * 0.9 + ev.stars * 0.1, 0, 5);
    S.stats.served++; if (ev.stars === 5) S.stats.five++;
    S.stats.streak5 = ev.stars === 5 ? (S.stats.streak5 || 0) + 1 : 0; S.stats.bestStreak = Math.max(S.stats.bestStreak || 0, S.stats.streak5);
    if (combo >= 2) S.stats.bestCombo = Math.max(S.stats.bestCombo || 0, combo);
    if (g.shotScore >= 0.9) S.stats.perfectShots = (S.stats.perfectShots || 0) + 1; S.stats.drinks[g.spec.id] = (S.stats.drinks[g.spec.id] || 0) + 1;
    if (g.shotScore >= 0.9) R.perfShots = (R.perfShots || 0) + 1; if (g.milkScore >= 0.9) R.perfMilks = (R.perfMilks || 0) + 1; if (R.drinks) R.drinks[g.spec.id] = (R.drinks[g.spec.id] || 0) + 1;
    if (c.drink.art) S.stats.bestArt = Math.max(S.stats.bestArt, c.drink.art.score);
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
function waitingOrders() { return G.guests.filter(g => g.state === 'waiting').sort((a, b) => (a.id === G.focusId ? -1 : 0) - (b.id === G.focusId ? -1 : 0) || a.bornAt - b.bornAt); }
function milkSteps(g, c, why = '') {
  const s = g.spec;
  const ready = W.pits.find(p => p.milk && p.milk.steamed && !p.job && G.t - p.milk.at < [20, 26, 40][tier('thermo')]);
  if (ready) return c ? { text: `Pour the steamed milk: drag the pitcher onto ${g.name}'s cup`, from: 'pit:' + ready.id, to: 'cup:' + c.id } : null;
  const steaming = W.pits.find(p => p.job && p.job.k === 'steam');
  if (steaming) return { wait: true, text: 'The milk is steaming…' };
  const stale = W.pits.find(p => p.milk && p.milk.steamed && !p.job);
  if (stale) return { text: 'That milk waited too long and separated. Pour it out in the knock box.', from: 'pit:' + stale.id, to: 'knock' };
  const onWand = W.pits.find(p => p.loc.k === 'wand' && p.milk && !p.milk.steamed);
  if (onWand) return { text: `Tap the steam wand to steam the milk to 60 °C${why}`, from: 'wand:' + onWand.loc.i };
  const wrong = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type !== s.milkType && !W.pits.some(q => q !== p && !q.milk));
  if (wrong) return { text: 'That pitcher has the wrong milk. Pour it out.', from: 'pit:' + wrong.id, to: 'knock' };
  const filled = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type === s.milkType);
  const freeWand = wandXs().findIndex((x, i) => !pitAt('wand', i));
  if (filled && freeWand >= 0) return { text: `Hang the pitcher on the steam wand${why}`, from: 'pit:' + filled.id, to: 'wand:' + freeWand };
  const empty = W.pits.find(p => !p.milk && !p.job);
  if (empty) return { text: `Fill a pitcher with ${MILKS[s.milkType].name.toLowerCase()}${why}`, from: 'milk:' + s.milkType, to: 'pit:' + empty.id };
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
  const tamped = pfs.find(p => p.st === 'tamped' && p.loc.k !== 'group');
  if (tamped) { const tg = gi >= 0 && !inG ? gi : groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); if (tg >= 0) return { text: 'Lock the portafilter into the group head', from: 'pf:' + tamped.id, to: 'group:' + tg }; }
  const onMat = pfAt({ k: 'tamp' });
  if (onMat && onMat.job) return { wait: true, text: onMat.job.k === 'dist' ? (tier('dist') === 2 ? 'Leveling the coffee…' : 'Breaking up clumps…') : 'Tamping…' };
  if (onMat && onMat.st === 'dosed' && tier('dist') && !(onMat.prep && onMat.prep.distDone)) return { text: tier('dist') === 2 ? 'Drag the distributor onto the coffee to level it' : 'Drag the WDT tool onto the coffee to break up clumps', from: 'dist', to: 'pf:' + onMat.id };
  if (onMat && onMat.st === 'dosed') return { text: 'Tap the tamper to press the coffee flat (15 kg)', from: 'tamper', fromR: 22 };
  const onG = pfAt({ k: 'grinder' });
  if (onG && onG.job) return { wait: true, text: 'The grinder is dosing 18 g…' };
  if (onG && onG.st === 'dosed' && !onMat) return { text: 'Drag the dosed portafilter to the tamping mat', from: 'pf:' + onG.id, to: 'tamp' };
  if (onG && onG.st === 'empty') return { text: 'Tap the grinder to dose 18 g of coffee', from: 'grinder', fromR: 30 };
  if (inG && inG.st === 'used') return { text: 'Knock out the used puck', from: 'pf:' + inG.id, to: 'knock' };
  if (!onG) {
    const empty = (inG && inG.st === 'empty' && !inG.job) ? inG : pfs.find(p => p.st === 'empty' && !p.job);
    if (empty) return { text: 'Drag an empty portafilter under the grinder', from: 'pf:' + empty.id, to: 'grind' };
    const used = pfs.find(p => p.st === 'used' && !p.job);
    if (used) return { text: 'Knock out the used puck so you can grind fresh coffee', from: 'pf:' + used.id, to: 'knock' };
  }
  return { wait: true, text: 'Every portafilter is busy…' };
}
function planFor(g) {
  const s = g.spec, c = cupFor(g);
  if (!c) { const i = freeSlot(); return i >= 0 ? { text: `Drag ${/^[aeiou]/i.test(CUPS[s.cup].name) ? 'an' : 'a'} ${CUPS[s.cup].name.toLowerCase()} (${CUPS[s.cup].size}) onto your counter for ${g.name}`, from: 'stack:' + s.cup, to: 'slot:' + i } : { wait: true, text: 'Your counter is full. Serve or throw out a cup.' }; }
  const d = c.drink;
  if (s.ice && !d.ice) return { text: 'Scoop ice into the glass first', from: 'ice', to: 'cup:' + c.id };
  if (s.iceCream && !d.iceCream) return { text: 'Add a scoop of gelato', from: 'icecream', to: 'cup:' + c.id };
  for (const [k, n] of Object.entries(s.pumps)) if ((d.pumps[k] || 0) < n) return { text: `Syrup goes in before the shot: ${SYRUPS[k].name.toLowerCase()} ${(d.pumps[k] || 0)} of ${n} pumps`, from: 'syr:' + k, to: 'cup:' + c.id };
  if (s.water && s.waterFirst && !d.water) return waterSteps(c, ' first, so the crema stays on top');
  if (s.cold && s.milk && !d.milk) return { text: `Pour cold ${MILKS[s.milkType].name.toLowerCase()} over the ice`, from: 'milk:' + s.milkType, to: 'cup:' + c.id };
  if (s.shotLast && s.milk && !d.milk) return milkSteps(g, c, ' (milk first for this one)');
  if (s.shot && !d.shot) {
    const sp = shotSteps(g, c);
    if (sp.wait && s.milk && !s.cold && !d.milk) { const mp = milkSteps(g, null, ' while the shot is going'); if (mp && !mp.wait) return mp; }
    return sp;
  }
  if (s.water && !s.waterFirst && !d.water) return waterSteps(c, '');
  if (s.milk && !s.cold && !d.milk) return milkSteps(g, c);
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
  if (G.t < recipeUntil && G.running) { if (h) h.show = m === 'easy' || G.tutorial; curHint = m === 'pro' && !G.tutorial ? null : h; return; }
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
  Object.assign(G, { running: true, practice: false, tutorial: true, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], focusId: null, ended: false, res: null, floats: [] });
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
  Object.assign(G, { running: true, practice: false, tutorial: false, t: 0, dur: 200 + Math.min(S.lvl, 20) * 6, spawnIn: 1, guests: [], focusId: null, ended: false, floats: [], combo: 0, lastServe: -99,
    res: { served: 0, walkouts: 0, stars: [], coins: 0, tips: 0, points: 0, xp: 0, rush: 0, quests: 0, combos: 0, lvl0: S.lvl, perfShots: 0, perfMilks: 0, drinks: {}, arts: [], t0: Date.now() } });
  renderAll(); toast('Café is open!', 'good');
}
function startPractice(id) {
  SFX.init(); startAudio(); closeSheet(); resetWorld();
  Object.assign(G, { running: true, practice: true, tutorial: false, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], focusId: null, ended: false, res: null, floats: [] });
  renderAll();
  spawnGuest(specFor(DRINK[id], S.lvl, false), { name: 'Practice' });
}
function endPractice() { G.practice = false; G.running = false; G.guests = []; resetWorld(); renderAll(); }
function endShift() {
  G.running = false; G.ended = true; resetWorld();
  const R = G.res, avg = R.stars.length ? R.stars.reduce((a, b) => a + b, 0) / R.stars.length : 0;
  if (R.walkouts === 0 && R.served > 0) questEvent('clean');
  questEvent('coins', R.coins);
  S.stats.shifts++; S.stats.bestShift = Math.max(S.stats.bestShift, R.points); if (R.walkouts === 0 && R.served > 0) S.stats.cleanShifts = (S.stats.cleanShifts || 0) + 1;
  const grade = R.served === 0 ? 'D' : avg >= 4.6 && R.walkouts === 0 ? 'S' : avg >= 4 && R.walkouts <= 1 ? 'A' : avg >= 3.2 ? 'B' : avg >= 2.4 ? 'C' : 'D';
  if (grade === 'S') S.coins += 40;
  const secs = R.t0 ? (Date.now() - R.t0) / 1000 : 0; bcPlayTick();   // play time is counted while the game is on screen
  save(); updateTop(); renderAll();
  try { bcStatsShift(R, grade, avg, secs); } catch (e) {}
  openSheet(`<h2>Shift complete</h2><div class="grade">${grade}</div>
    <p class="note" style="text-align:center">${grade === 'S' ? 'Flawless service. +40 coin bonus.' : grade === 'A' ? 'A great shift.' : grade === 'B' ? 'Solid work. Watch the details.' : 'Tough shift. Start the machines early and keep them busy.'}</p>
    <div class="res"><div><b>${R.served}</b><span>guests served</span></div><div><b>${R.walkouts}</b><span>walked out</span></div><div><b>${avg ? avg.toFixed(1) : '–'}</b><span>average stars</span></div>
    <div><b>${R.coins}</b><span>coins (${R.tips} tips)</span></div><div><b>×${R.combos || 1}</b><span>best combo</span></div><div><b>${R.xp >= 0 ? '+' : ''}${R.xp}</b><span>XP</span></div></div>
    <p>${R.lvlUp ? `You reached <b>level ${S.lvl}</b>, ${rankName(S.lvl)}.` : R.lvlDown ? `You dropped to level ${S.lvl}.` : `Level ${S.lvl}: ${S.xp} / ${xpNeed(S.lvl)} XP.`} Café rating ${S.rep.toFixed(1)} stars.</p>
    <div class="pair"><button class="big" id="againBtn">Next shift</button><button class="big warm" id="shopBtn2">Upgrades</button></div>
    <button class="big ghost bragGo" id="bragBtn2">Brag about it</button>`, true);
  $('againBtn').onclick = startShift; $('shopBtn2').onclick = openShop; $('bragBtn2').onclick = () => openBrag();
}

// ---------------- Main loop ----------------
let last = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try { tick(dt); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (G.paused || G.artOpen) { if (++frameN % 3 === 0) { liveScene(); liveGuests(); } return; }
  if (frameN % 150 === 0) saveShift();
  if (G.running) {
    G.t += dt;
    if (G.tutorial && G.tutSpec && G.t >= G.tutSpawnAt) { const g = spawnGuest(G.tutSpec, { name: 'Mia' }); G.tutSpec = null; G.focusId = g.id; }
    for (const g of G.guests) if (g.state === 'walking' && G.t - g.bornAt >= 0.9) g.state = 'waiting';
    if (!G.practice && !G.tutorial) {
      G.spawnIn -= dt;
      const here = G.guests.filter(g => g.state !== 'leaving').length;
      if (G.spawnIn <= 0 && G.t < G.dur) {
        if (here < capacity()) spawnGuest();
        const base = clamp(26 - S.lvl * 0.8 - (S.rep - 3) * 2, 10, 28);
        G.spawnIn = base * (mode() === 'easy' ? 1.25 : 1) * (isRush() ? 0.6 : 1) / (tier('sign') ? 1.2 : 1) * rnd(0.8, 1.2);
      }
      for (const g of G.guests) { if (g.state !== 'waiting') continue; g.patience -= dt; if (g.patience <= 0) walkout(g); }
      if (G.t >= G.dur && !G.guests.some(g => g.state !== 'leaving') && !G.ended) endShift();
    }
  }
  G.guests = G.guests.filter(g => !(g.state === 'leaving' && (!G.running || G.t - g.leftAt > 1)));
  if (W.tamping) {}
  tickJobs(dt); tickCam(dt);
  if (++frameN % 2 === 0) { liveScene(); liveGuests(); }
  if (frameN % 6 === 0) { applyHint(); liveClock(); if (machOpen) renderMachine(); }
}
function liveClock() {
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
  if (d.milk) p.push(`${MILKS[d.milk.type].name.toLowerCase()}${d.milk.cold ? ' (cold)' : ` ${Math.round(d.milk.temp)} °C`}`);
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

// ---------------- Sheets ----------------
function openSheet(html, modal) {
  $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('sheet').style.display = 'flex'; $('sheet').dataset.modal = modal ? '1' : '';
  $('sheetBox').scrollTop = 0;
}
function closeSheet() {
  $('sheet').hidden = true; $('sheet').style.display = 'none'; clearTimeout(resultTimer);
  if (G.practice && !G.guests.some(g => g.state !== 'leaving')) endPractice();
}
function heroCup() { const s = specFor(DRINK.cappuccino, 20, false), d = idealDrink(s); return cupSVG('cap', d); }
function modePicker() {
  return `<div class="list">${Object.entries(MODES).map(([k, m]) => `<button class="toggle${(S.settings.mode || 'easy') === k ? ' on' : ''}" data-mode="${k}"><span><b>${m.name}</b><br><small class="note">${m.text}</small></span><span class="sw"></span></button>`).join('')}</div>`;
}
function bindModePicker(reopen) { document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.settings.mode = b.dataset.mode; save(); reopen(); applyHint(); }); }
function openHome() {
  fillQuests();
  const pct = Math.min(100, ((S.lvl - 1) + S.xp / xpNeed(S.lvl)) / (GOAL_LEVEL - 1) * 100);
  const goalDone = S.lvl >= GOAL_LEVEL && S.rep >= 4.5;
  const running = G.running && !G.practice && !G.tutorial;
  openSheet(`<div class="hero"><div><h2>Barista City</h2><p>Level ${S.lvl} · <b>${rankName(S.lvl)}</b></p>
      <p class="note">${goalDone ? 'You did it: Master barista with a 5-star café. Keep going for Coffee legend.' : `Goal: reach Master barista (level ${GOAL_LEVEL}) with a café rating of 4.5+ stars.`}</p>
      <div class="goalbar"><i style="width:${pct}%"></i></div></div>${heroCup()}</div>
    <div class="res"><div><b>${S.coins}</b><span>coins</span></div><div><b>${S.rep.toFixed(1)}</b><span>café rating</span></div><div><b>${S.stats.served}</b><span>drinks served</span></div></div>
    ${running ? '<button class="big" id="resumeBtn">Back to the bar</button>' : `<button class="big" id="openBtn">${S.tutDone ? 'Open the café' : 'Start the tutorial'}</button>`}
    <h3>Difficulty</h3>${modePicker()}
    <h3>Quests</h3><div class="list">${S.quests.map(questCard).join('')}</div>
    <div class="pair" style="margin-top:14px"><button class="big warm" id="recBtn">Recipe book</button><button class="big warm" id="shopBtn">Upgrades</button></div>`, false);
  if ($('openBtn')) $('openBtn').onclick = startShift;
  if ($('resumeBtn')) $('resumeBtn').onclick = closeSheet;
  $('recBtn').onclick = openRecipes; $('shopBtn').onclick = openShop; bindModePicker(openHome);
  if (!S.welcomed) welcome();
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
function questCard(q) { return `<div class="card"><b>${q.text}</b><span class="pill">+${q.coins}</span><div class="sub"><div class="goalbar"><i style="width:${Math.min(100, q.prog / q.need * 100)}%;background:var(--teal)"></i></div>${Math.min(q.prog, q.need)} / ${q.need} · ${q.xp} XP</div></div>`; }
function openQuests() {
  fillQuests();
  const st = S.stats, fav = Object.entries(st.drinks).sort((a, b) => b[1] - a[1])[0];
  openSheet(`<h2>Quests</h2><p class="note">Finish one and a new one takes its place.</p><div class="list">${S.quests.map(questCard).join('')}</div>
    <h3>Your record</h3><div class="res"><div><b>${st.shifts}</b><span>shifts</span></div><div><b>${st.served}</b><span>drinks</span></div><div><b>${st.five}</b><span>five-star drinks</span></div>
    <div><b>${st.bestShift}</b><span>best shift points</span></div><div><b>${Math.round(st.bestArt * 100)}%</b><span>best latte art</span></div><div><b>${st.walkouts}</b><span>walkouts</span></div></div>
    ${fav ? `<p>Most made: <b>${DRINK[fav[0]].name}</b> (${fav[1]}).</p>` : ''}`, false);
}
let recTab = 'drinks';
function openRecipes() {
  const body = recTab === 'drinks' ? `<div class="list">${DRINKS.map(d => { const s = specFor(d, S.lvl, false), lock = d.lvl > S.lvl, steps = buildSteps(s);
      return `<div class="recipe" style="${lock ? 'opacity:.55' : ''}">${cupSVG(d.cup, idealDrink(s))}<div><b>${d.name}</b><p>${d.info}</p>
      <div class="spec">${steps.map((k, i) => `${i + 1}. ${STEP[k].name}: ${stepDetail({ spec: s, steps, drink: newDrink() }, k)}`).join('<br>')}</div>
      ${lock ? `<span class="pill">Unlocks at level ${d.lvl}</span>` : `<button class="chip" data-prac="${d.id}">Practice this drink</button>`}</div></div>`; }).join('')}</div>`
    : recTab === 'tech' ? technique() : gearGuide();
  openSheet(`<h2>Recipe book</h2><div class="tabs"><button data-rt="drinks" class="${recTab === 'drinks' ? 'on' : ''}">Drinks</button><button data-rt="tech" class="${recTab === 'tech' ? 'on' : ''}">Technique</button><button data-rt="gear" class="${recTab === 'gear' ? 'on' : ''}">Equipment</button></div>${body}`, false);
  document.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { recTab = b.dataset.rt; openRecipes(); });
  document.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { if (G.running && !G.practice) { toast('Finish the shift first'); return; } startPractice(b.dataset.prac); });
}
function technique() {
  const T = [['Dose', 'Weigh 18 g of fresh ground coffee into a double basket. Consistent dose, consistent shot.'],
    ['Ratio', 'Espresso is about 1:2: 18 g in, 36 g out. Ristretto is 1:1, lungo about 1:3.'],
    ['Time', 'A double takes 25–30 seconds. Too fast tastes sour (grind finer). Too slow tastes bitter (grind coarser).'],
    ['Distribution and tamp', 'Level the coffee bed so water flows evenly, then tamp straight down at about 15 kg. Uneven beds cause channeling.'],
    ['Work in parallel', 'Start steaming the milk while the shot pulls. Both finish together and the drink is fresh.'],
    ['Freshness', 'A shot loses its crema within about half a minute, and steamed milk separates if it waits. Pour soon.'],
    ['Stretching and texturing', 'The wand tip at the surface pulls in air (stretching, the "tss" sound). Deeper, it spins the milk into glossy microfoam.'],
    ['Temperature', 'Stop at 55–65 °C. Past 70 °C milk scalds and loses its sweetness.'],
    ['Foam by drink', 'Flat white and cortado: thin. Latte: silky. Cappuccino: thick. Macchiato: a dollop.'],
    ['Order of building', 'Syrup before the shot. Long black: water first. Iced: ice, cold milk, then the shot. Caramel macchiato: milk first, shots on top.']];
  return `<div class="list">${T.map(([h, p]) => `<div class="card"><b>${h}</b><div class="sub" style="color:var(--cream2)">${p}</div></div>`).join('')}</div>`;
}
function gearGuide() {
  return `<div class="list">${GEAR.filter(g => g.group !== 'Café').map(g => `<div class="card"><b>${g.name}</b><div class="sub">${g.tiers.map((t, i) => `${i <= tier(g.id) ? '✓' : '·'} <b style="font-size:14px">${t.name}</b>: ${t.text}`).join('<br>')}</div></div>`).join('')}</div>`;
}
let shopTab = 'Espresso';
function openShop() {
  const groups = ['Espresso', 'Milk', 'Café'];
  openSheet(`<h2>Upgrades</h2><p class="note">You have <b style="color:var(--gold)">${S.coins}</b> coins.</p>
    <div class="tabs">${groups.map(g => `<button data-sg="${g}" class="${g === shopTab ? 'on' : ''}">${g}</button>`).join('')}</div>
    <div class="list">${GEAR.filter(g => g.group === shopTab).map(g => { const t = tier(g.id), cur = g.tiers[t], nx = g.tiers[t + 1];
      return `<div class="card"><b>${g.name}</b>${nx ? `<button class="buy" data-buy="${g.id}" ${S.coins < nx.cost ? 'disabled' : ''}>${nx.cost} coins</button>` : '<span class="pill">Maxed</span>'}
        <div class="sub">Now: ${cur.name}${cur.text ? '. ' + cur.text : ''}${nx ? `<br>Next: <b style="color:var(--cream)">${nx.name}</b>. ${nx.text}` : ''}</div></div>`; }).join('')}</div>`, false);
  document.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { shopTab = b.dataset.sg; openShop(); });
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const g = GEAR_BY[b.dataset.buy], nx = g.tiers[tier(g.id) + 1]; if (!nx || S.coins < nx.cost) return;
    S.coins -= nx.cost; S.gear[g.id] = tier(g.id) + 1; save(); SFX.play('coin'); toast(`Installed: ${nx.name}`, 'good');
    updateTop(); resetWorld(); renderScene(); openShop();
  });
}
let resetArmed = false;
function openSettings() {
  const st = S.settings;
  openSheet(`<h2>Settings</h2><h3>Difficulty</h3>${modePicker()}
    <h3>Sound</h3>
    <div class="setrow"><span>Music</span><input type="range" id="vMusic" min="0" max="1" step="0.05" value="${st.music}"></div>
    <div class="setrow"><span>Café sounds</span><input type="range" id="vAmb" min="0" max="1" step="0.05" value="${st.amb}"></div>
    <div class="setrow"><span>Machines</span><input type="range" id="vSfx" min="0" max="1" step="0.05" value="${st.sfx}"></div>
    <h3>Learn</h3><button class="big warm" id="tutBtn">Replay the tutorial</button>
    <h3>Game stats</h3><div class="setrow wide"><span>Share gameplay stats with the developer</span><input type="checkbox" id="shareStats" ${S.settings.shareStats === true ? 'checked' : ''} style="width:26px;height:26px"></div>
    <p class="note">Sends your level, coins, drinks, scores, latte art, shift results, device and approximate location so the game can be tuned. Turning it off also deletes what was sent. <a href="#" id="shareWhat">What's sent</a></p>
    <h3>Progress</h3><p class="note">Move your progress to another copy of Barista City, like Dev and Beta, or another phone.</p>
    <div class="pair"><button class="big warm" id="expBtn">Export progress</button><button class="big warm" id="impBtn">Import progress</button></div>
    <div id="saveBox"></div>
    <button class="big red" id="resetBtn" style="margin-top:12px">Reset all progress</button>`, false);
  $('shareStats').onchange = e => { bcSetShare(e.target.checked); toast(e.target.checked ? 'Thanks! Your stats will help tune the game.' : 'Stats sharing is off. What was sent is being deleted.'); };
  $('shareWhat').onclick = e => { e.preventDefault(); bcStatsNotice(openSettings); };
  $('expBtn').onclick = saveExportUI; $('impBtn').onclick = saveImportUI;
  bindModePicker(openSettings);
  const vol = (id, k) => $(id).oninput = e => { st[k] = +e.target.value; SFX.setVol(k, st[k]); save(); };
  vol('vMusic', 'music'); vol('vAmb', 'amb'); vol('vSfx', 'sfx');
  $('tutBtn').onclick = () => { if (G.running && !G.practice && !G.tutorial) { toast('Finish the shift first'); return; } closeSheet(); SFX.init(); startAudio(); startTutorial(); };
  $('resetBtn').onclick = () => {
    if (!resetArmed) { resetArmed = true; $('resetBtn').textContent = 'Tap again to erase everything'; setTimeout(() => resetArmed = false, 3000); return; }
    S = fresh(); save(); resetArmed = false; G.running = false; G.tutorial = false; G.guests = []; resetWorld(); renderAll(); openHome();
  };
}

// ---------------- Top bar & boot ----------------
function updateTop() {
  $('lvlNum').textContent = S.lvl; $('lvlFill').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  $('coins').textContent = S.coins; $('rep').textContent = S.rep.toFixed(1);
  $('soundBtn').classList.toggle('off', S.settings.muted);
}
function renderAll() { updateTop(); renderScene(); applyHint(); liveClock(); }
let audioStarted = false;
function startAudio() {
  if (!SFX.init()) return;
  ['music', 'amb', 'sfx'].forEach(k => SFX.setVol(k, S.settings[k]));
  SFX.mute(S.settings.muted);
  if (!audioStarted) { audioStarted = true; SFX.ambience(true); SFX.music(true); }
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(ev, () => startAudio(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { SFX.pause(); if (G.running) pauseGame(true); saveShift(); } else if (!G.paused) SFX.resume(); });
window.addEventListener('pagehide', () => { if (G.running) { pauseGame(true); } saveShift(); });
$('menuBtn').onclick = () => { $('drawer').hidden = false; };
$('drawerBg').onclick = () => { $('drawer').hidden = true; };
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
  $('drawer').hidden = true;
  ({ home: openHome, recipes: openRecipes, shop: openShop, quests: openQuests, settings: openSettings })[b.dataset.go]();
});
$('sheetClose').onclick = () => closeSheet();
$('soundBtn').onclick = () => { S.settings.muted = !S.settings.muted; SFX.mute(S.settings.muted); save(); updateTop(); };
$('goBtn').onclick = startShift;

fillQuests();
resetWorld();
renderAll();
openHome();
requestAnimationFrame(frame);

// Test hooks (used by automated checks)
window.__bc = { tapAt, setDrawer: k => { drawer = k; liveScene(); }, get picked() { return picked; }, get S() { return S; }, G, W, evaluate, specFor, spawnGuest, startShift, startTutorial, startPractice, tick, addXp, nextHint, dropOn, tapIt, dropTargets, nearestTarget, keyPos, serveCup, planFor, endShift, openMachine, machineAct, doHint };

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
function showPaused(auto) {
  let el = $('pauseBox');
  if (!el) { el = document.createElement('div'); el.id = 'pauseBox'; document.body.appendChild(el); }
  const left = G.practice || G.tutorial ? '' : G.t >= G.dur ? 'Closing time: serve the last guests.' : `${Math.max(0, Math.ceil((G.dur - G.t) / G.dur * 240))} café minutes left in this shift.`;
  const waiting = G.guests.filter(x => x.state === 'waiting').length;
  el.innerHTML = `<div class="pcard"><h2>Paused</h2><p>${G.tutorial ? 'Your tutorial is on hold.' : G.practice ? 'Practice is on hold.' : 'Your shift is on hold.'} Guests, timers and the machine are frozen.</p>
    ${left || waiting ? `<p class="note">${[left, waiting ? `${waiting} guest${waiting > 1 ? 's are' : ' is'} waiting.` : ''].filter(Boolean).join(' ')}</p>` : ''}
    <button class="big" id="resumeBtn">Resume</button></div>`;
  el.hidden = false;
  $('resumeBtn').onclick = () => { SFX.init(); resumeGame(); };
  updatePauseBtn();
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
Object.assign(window.__bc, { pauseGame, resumeGame, saveShift, restoreShift });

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
function artPatOk(k) { return LATTE_ART[k] && (LATTE_ART[k].lvl <= S.lvl || (art && art.practice)); }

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
  const pats = ART_PATS.map(k => `<button class="artPat${a.target === k ? ' on' : ''}" data-pat="${k}" ${artPatOk(k) ? '' : 'disabled'}>${artIcon(k)}<span>${LATTE_ART[k].name}${artPatOk(k) ? '' : ` · lvl ${LATTE_ART[k].lvl}`}</span></button>`).join('');
  el.innerHTML = `<div class="artCard">
    <h2>${a.practice ? 'Practice latte art' : a.need ? `${who} asked for a ${LATTE_ART[a.need].name.toLowerCase()}` : 'Latte art is optional'}</h2>
    <p>${a.practice ? 'No guest is waiting. Try the controls as often as you like.' : a.need ? 'Pour it to serve this order.' : 'Pour a good one for an extra tip.'}</p>
    ${a.need ? '' : `<div class="artPats">${pats}</div>`}
    <canvas id="artDemo" width="220" height="220"></canvas>
    <ol class="artHow">${ART_STEPS[a.target].map(s => `<li>${s}</li>`).join('')}</ol>
    <p class="artTiltTip">On a phone, tilt is part of it: tip the phone toward the pitcher (right side down) while you pour, then bring it back to level as you drag left. Computers skip this.</p>
    <button class="big" id="artGo">Start pouring</button>
    <button class="ghost wide" id="artSkip">${a.practice ? 'Close' : a.need ? 'Pour without art' : 'Just pour'}</button>
    <button class="ghost wide" id="artCalBtn">Controls</button></div>`;
  artDemo($('artDemo'), a.target);
  if (!(typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function')) artSensorsOn();
  el.querySelectorAll('[data-pat]').forEach(b => b.onclick = () => { a.target = b.dataset.pat; artSet().last = a.target; save(); artIntro(); });
  $('artGo').onclick = async () => { await artAskMotion(); artStart(); };
  $('artSkip').onclick = () => artClose(null, true);
  $('artCalBtn').onclick = () => openArtCalibration(artIntro);
}
function artIcon(k) {
  const m = artTemplate(k), N = ART_N; let s = '';
  for (let y = 0; y < N; y += 4) for (let x = 0; x < N; x += 4) if (m[y * N + x]) s += `<rect x="${x}" y="${y}" width="4" height="4"/>`;
  return `<svg viewBox="0 0 ${N} ${N}" class="artIco"><circle cx="${N / 2}" cy="${N / 2}" r="${N / 2}" fill="#6b3d20"/><g fill="#fbf4e6">${s}</g></svg>`;
}
function artStart() {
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
  x.fillStyle = '#fbf8f2'; x.beginPath(); x.arc(g.cx, g.cy, g.R * 1.1, 0, 7); x.fill();
  x.strokeStyle = '#d9cfbf'; x.lineWidth = g.R * 0.03; x.stroke();
  x.fillStyle = '#fbf8f2'; x.beginPath(); x.ellipse(g.cx - g.R * 1.22, g.cy, g.R * 0.16, g.R * 0.3, 0, 0, 7); x.fill(); x.stroke();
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
      x.restore();
    }
    x.save(); x.translate(tx, ty); x.rotate(0.15); x.scale(1.25, 1.25); x.globalAlpha = a.pour ? (a.ph === 'base' ? 0.95 : 0.7) : 0.45;
    const pg = x.createLinearGradient(8 * k, 0, 52 * k, 0); pg.addColorStop(0, '#f4f7f9'); pg.addColorStop(0.5, '#c9d1d6'); pg.addColorStop(1, '#9aa4ab');
    x.fillStyle = pg; x.strokeStyle = '#7d878e'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10 * k, 2 * k, 14 * k, 10 * k); x.lineTo(46 * k, 10 * k); x.lineTo(50 * k, 62 * k); x.quadraticCurveTo(32 * k, 68 * k, 12 * k, 62 * k); x.lineTo(14 * k, 18 * k); x.quadraticCurveTo(6 * k, 8 * k, 0, 0); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(46 * k, 20 * k); x.quadraticCurveTo(64 * k, 24 * k, 60 * k, 44 * k); x.quadraticCurveTo(56 * k, 52 * k, 49 * k, 50 * k); x.lineWidth = 5 * k; x.strokeStyle = '#9aa4ab'; x.stroke();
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
  const heart = (S, oy, round) => { x.beginPath(); for (let i = 0; i <= 64; i++) { const t = i / 64 * Math.PI * 2;
      let hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const m = sp.morph == null ? (round ? 0 : 1) : sp.morph;
      hx = 15 * Math.sin(t) * (1 - m) + hx * m; hy = -15 * Math.cos(t) * (1 - m) + hy * m;
      const px = L(hx) * S / 16, py = hy * S / 16 + oy; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.fill(); };
  const crescent = (rx, ry, oy) => { x.beginPath(); x.ellipse(0, oy, rx * (1 - lop * 0.5), ry, 0, -0.2, Math.PI + 0.2); x.ellipse(0, oy - ry * 0.42, rx * 0.8, ry * 0.8, 0, Math.PI + 0.32, -0.32, true); x.closePath(); x.fill(); };
  const S = sp.size * R;
  if (sp.kind === 'sunk') {
    x.globalAlpha = p * 0.28; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(Math.sin(i * 2.3) * R * 0.35, Math.cos(i * 1.9) * R * 0.3, R * (0.07 + (i % 3) * 0.035), 0, 7); x.fill(); }
  } else if (sp.kind === 'heart') {
    heart(S, -S * 0.05, !sp.pull);
    const tr = sp.trail == null ? (sp.pull ? 1 : 0) : sp.trail;
    if (tr > 0) { x.shadowBlur = 0; x.lineWidth = R * 0.022; x.beginPath(); x.moveTo(0, -S * 0.55); x.quadraticCurveTo(L(S * 0.02), S * 0.4 * tr, 0, -S * 0.55 + S * 1.63 * tr); x.stroke(); }
  } else if (sp.kind === 'tulip') {
    const n = Math.max(1, sp.layers), step = S * 0.5, base = S * 0.25 * (n - 1);
    for (let i = 0; i < n; i++) { const k = 1 - i * 0.14, oy = base + S * 0.1 - i * step;
      if (i === n - 1) heart(S * 0.62 * k, oy - S * 0.12, !sp.pull); else crescent(S * 0.82 * k, S * 0.55 * k, oy); }
    const tr = sp.trail == null ? (sp.pull ? 1 : 0) : sp.trail, y0 = base - (n - 1) * step - S * 0.45, y1 = base + S * 0.75;
    if (tr > 0) { x.shadowBlur = 0; x.lineWidth = R * 0.02; x.beginPath(); x.moveTo(0, y0); x.lineTo(0, y0 + (y1 - y0) * tr); x.stroke(); }
  } else if (sp.kind === 'rosetta') {
    const n = Math.max(2, sp.leaves), len = S * 2.1, top = -len * 0.5;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), yy = top + t * len * 0.92, w = S * 0.75 * Math.sin(Math.PI * (0.12 + 0.8 * t)) * (0.55 + 0.45 * t);
      x.lineWidth = R * (0.045 + 0.02 * t); x.beginPath(); const tr = sp.trail == null ? (sp.pull ? 1 : 0) : sp.trail, gap = R * 0.03 * (1 - tr);
      x.moveTo(L(-w), yy - w * 0.25); x.quadraticCurveTo(-gap, yy + w * 0.35, -gap, yy + w * 0.12); x.stroke();
      x.beginPath(); x.moveTo(gap, yy + w * 0.12); x.quadraticCurveTo(gap, yy + w * 0.35, L(w), yy - w * 0.25); x.stroke(); }
    x.beginPath(); x.arc(0, top - S * 0.08, S * 0.13, 0, 7); x.fill();
    const tr = sp.trail == null ? (sp.pull ? 1 : 0) : sp.trail;
    if (tr > 0) { x.shadowBlur = 0; x.lineWidth = R * 0.02; x.beginPath(); x.moveTo(0, top - S * 0.08); x.lineTo(0, top - S * 0.08 + (len + S * 0.18) * tr); x.stroke(); }
  }
  x.restore();
}
function artTemplate(k) {
  const N = ART_N, m = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = -((x / (N - 1)) * 2 - 1), u = (y / (N - 1)) * 2 - 1; let on = false;   // all three are poured sideways, tip to the left
    if (k === 'heart') { const X = u / 0.58, Y = -(v - 0.08) / 0.58;
      on = Math.pow(X * X + Y * Y - 1, 3) - X * X * Y * Y * Y <= 0; }
    else if (k === 'tulip') {
      const e = (cy, rx, ry) => (u * u) / (rx * rx) + ((v - cy) * (v - cy)) / (ry * ry) <= 1;
      on = e(-0.38, 0.22, 0.17) || (e(-0.02, 0.4, 0.17) && !e(-0.12, 0.3, 0.12)) || (e(0.34, 0.5, 0.18) && !e(0.24, 0.38, 0.13)) || (Math.abs(u) < 0.04 && v > -0.5 && v < 0.6);
    } else if (k === 'rosetta') {
      const leaf = (u * u) / (0.36 * 0.36) + ((v - 0.02) * (v - 0.02)) / (0.66 * 0.66) <= 1, w = 0.36 * Math.sqrt(Math.max(0, 1 - ((v - 0.02) / 0.66) ** 2));
      on = leaf && (Math.sin(v * 26) > -0.35 || Math.abs(u) < 0.05) && Math.abs(u) < w * (0.65 + 0.35 * ((v + 0.64) / 1.3)) || (Math.abs(u) < 0.035 && v > -0.7 && v < 0.75);
    }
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
  let bonus = bonus0 + (a.knocks > 0 ? 0.02 : 0) + tier('pitcher') * 0.02;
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
const BC_PUB_VER = 'Beta 1.1.1';   // the public (Beta) version name; bump when promoting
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
    <p class="note">Share it with a friend: <a href="${BC_GET}" target="_blank" rel="noopener">${BC_GET.replace(/^https?:\/\//, '')}</a></p>
    <h3>Changelog</h3>${BC_CHANGES.map(([v, d, l]) => `<div class="bcLog"><b>${v}</b> <span class="note">${d}</span><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
    <h3>Privacy</h3><p class="note">The game saves your progress on your device. If you turn on Share gameplay stats (in Settings), your play stats, device and approximate location are sent to the developer to tune the game; turning it off deletes them. What you send in the survey or the update form goes to the developer. <a href="${BC_GET}#privacy" target="_blank" rel="noopener">Read the privacy note</a>. Questions or deletion requests: hello@dijaedadula.com</p>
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
  if (t === 'news') body = `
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
  if (t === 'news') {
    $('bcSendEmail').onclick = async () => {
      const em = $('bcEmail').value.trim(), tx = $('bcEmailTxt');
      if (!$('bcEmailOk').checked) { tx.textContent = 'Tick the box so we know you want the emails.'; return; }
      $('bcSendEmail').disabled = true; tx.textContent = 'Saving…';
      try { await bcSend({ action: 'email', email: em, agree: true, source: 'game', consent_text: 'Yes, email me about new Barista City versions.' }); tx.textContent = "You're on the list. We'll email you when a new version is out."; }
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
  return { name: (S.settings.name || '').trim() || 'A Barista City barista', lvl: S.lvl, rank: rankName(S.lvl), rep: S.rep, served: st.served || 0, five: st.five || 0, streak: st.bestStreak || 0,
    combo: st.bestCombo || 0, shots: st.perfectShots || 0, quests: st.quests || 0, shifts: st.shifts || 0, menu: Object.keys(st.drinks || {}).length,
    fav: fav && DRINK[fav[0]] ? DRINK[fav[0]].name : null, art: Object.fromEntries(BRAG_ARTS.map(k => [k, ab[k] ? Math.round(ab[k].s * 100) : 0])), artSp: ab };
}
// "+" marks a number filled from an old save: the real count is at least this.
function bragAtLeast(v, k) { const e = (S.stats.est || {})[k]; if (!e) return v || 0; if (k === 'streak' && v > e) return v; return (v || 0) + '+'; }
function bragBadges(b) {
  const L = [];
  if (b.lvl >= 21) L.push('Coffee legend'); else if (b.lvl >= 18) L.push('Master barista');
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
function bragRR(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const BRAG_STD = { heart: { kind: 'heart', size: 0.56 }, tulip: { kind: 'tulip', size: 0.55, layers: 3 }, rosetta: { kind: 'rosetta', size: 0.42, leaves: 11 } };
function bragCup(x, cx, cy, R, k, b) {
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(cx, cy, R * 1.28, 0, 7); x.fill();
  x.fillStyle = '#fbf8f2'; x.beginPath(); x.arc(cx, cy, R * 1.1, 0, 7); x.fill();
  x.beginPath(); x.ellipse(cx - R * 1.2, cy, R * 0.15, R * 0.3, 0, 0, 7); x.fill();
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
  const cg = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); cg.addColorStop(0, '#8e5530'); cg.addColorStop(0.75, '#a46a3c'); cg.addColorStop(1, '#c49a6c'); x.fillStyle = cg; x.fillRect(cx - R, cy - R, R * 2, R * 2);
  const B = b.artSp && b.artSp[k];
  if (B) artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0 }, B.sp), 1);
  else artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0, pull: true, rot: Math.PI / 2 }, BRAG_STD[k]), 0.26);   // not poured yet: the standard art, faint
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
  // name and rank
  let y = top + (story ? 330 : 215);
  x.fillStyle = '#c9b39a'; x.font = B(700, story ? 34 : 26); x.fillText('BARISTA', 70, y - (story ? 100 : 74));
  x.fillStyle = '#fff6e6'; x.font = F(800, story ? 96 : 76); let nm = b.name; while (x.measureText(nm).width > W - 140 && nm.length > 4) nm = nm.slice(0, -2) + '…'; x.fillText(nm, 70, y);
  y += story ? 80 : 62;
  const rk = `${b.rank} · Level ${b.lvl}`; x.font = F(800, story ? 46 : 38); const rw = x.measureText(rk).width + 48;
  x.fillStyle = '#2aa392'; bragRR(x, 70, y - (story ? 44 : 38), rw, story ? 64 : 54, 32); x.fill(); x.fillStyle = '#fff'; x.fillText(rk, 94, y + (story ? 6 : 4));
  x.fillStyle = '#ffc44d'; x.font = F(800, story ? 46 : 38); x.fillText('★ ' + b.rep.toFixed(1), 70 + rw + 24, y + (story ? 6 : 4));
  // stats grid
  const stats = [[b.served, 'drinks served'], [b.five, 'five-star drinks'], [bragAtLeast(b.streak, 'streak'), 'best 5★ streak'], [b.combo ? '×' + b.combo : '–', 'best combo'], [bragAtLeast(b.shots, 'shots'), 'perfect shots'], [bragAtLeast(b.quests, 'quests'), 'quests done']];
  y += story ? 90 : 52; const cols = 3, gw = (W - 140 - 2 * 24) / cols, gh = story ? 170 : 112;
  stats.forEach(([v, l], i) => { const gx = 70 + (i % cols) * (gw + 24), gy = y + Math.floor(i / cols) * (gh + 22);
    x.fillStyle = 'rgba(255,246,230,0.07)'; bragRR(x, gx, gy, gw, gh, 26); x.fill(); x.strokeStyle = 'rgba(242,194,138,0.25)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#fff6e6'; x.font = F(800, story ? 72 : 50); x.fillText(String(v), gx + 26, gy + (story ? 92 : 62)); x.fillStyle = '#c9b39a'; x.font = B(700, story ? 28 : 24); x.fillText(l, gx + 26, gy + gh - (story ? 30 : 22)); });
  y += 2 * gh + 22 + (story ? 80 : 40);
  // latte art
  x.fillStyle = '#f2c28a'; x.font = B(800, story ? 32 : 26); x.fillText(BRAG_ARTS.some(k => b.art[k]) || !S.stats.bestArt ? 'BEST LATTE ART' : `BEST LATTE ART · BEST POUR ${Math.round(S.stats.bestArt * 100)}%`, 70, y); y += story ? 40 : 20;
  const R = story ? 106 : 64, cw = (W - 140) / 3;
  BRAG_ARTS.forEach((k, i) => { const cx = 70 + cw * i + cw / 2 + R * 0.12, cy = y + R * 1.35; bragCup(x, cx, cy, R, k, b);
    x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = F(800, story ? 42 : 32); x.font = F(800, story ? 42 : 30); x.fillText(b.art[k] ? `${LATTE_ART[k].name} ${b.art[k]}%` : LATTE_ART[k].name, cx - R * 0.12, cy + R * 1.28 + (story ? 58 : 38));
    if (!b.art[k]) { x.fillStyle = 'rgba(242,194,138,0.85)'; x.font = F(700, story ? 26 : 19); x.fillText('Not poured yet', cx - R * 0.12, cy + R * 1.28 + (story ? 92 : 60)); }
    x.textAlign = 'left'; });
  y += R * 2.7 + (story ? 100 : 70) + (BRAG_ARTS.every(k => b.art[k]) ? 0 : (story ? 30 : 22));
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
  openSheet(`<h2>Brag about your bar</h2>
    <p class="note">Make your achievement card, post it, and dare your friends to beat it.</p>
    <div class="bragName"><label for="bragName">Name on your card</label><input id="bragName" maxlength="24" value="${bragEsc(S.settings.name || '')}" placeholder="Your barista name"></div>
    <div class="bcTabs"><button data-bf="story" class="${story ? 'on' : ''}">Story 9:16</button><button data-bf="square" class="${story ? '' : 'on'}">Square</button></div>
    <div class="bragPrev"><img id="bragImg" alt="Your Barista City achievement card"></div>
    <div class="pair"><button class="big" id="bragShare">Share</button><button class="big warm" id="bragSave">Save image</button></div>
    <button class="big ghost bragGo" id="bragCopy">Copy challenge link</button><p class="note" id="bragTxt"></p>
    ${ch ? `<h3>Your challenge from ${bragEsc(ch.name)}</h3><p class="note">${vs.won >= vs.total ? 'You beat every stat. Brag about it!' : `You beat ${vs.won} of ${vs.total} stats so far.`}</p>${vs.html}<button class="ghost wide bragGo" id="bragDrop">Drop this challenge</button>` : ''}
    ${BRAG_ARTS.some(k => b.art[k]) ? '' : '<p class="note">Your old save kept your best pour score but not which art it was. Pour a heart, tulip and rosetta in Practice latte art to put your best ones on the card.</p>'}${(S.stats.est && Object.keys(S.stats.est).length) ? '<p class="note">A + means at least: those numbers come from what your older save kept, and they keep counting up from here.</p>' : ''}<h3>Badges</h3><div class="bragBadges">${bragBadges(b).map(t => `<span>${bragEsc(t)}</span>`).join('')}</div>`, false);
  const draw = () => { const c = bragCard(bragStats(), story); try { $('bragImg').src = c.toDataURL('image/png'); } catch (e) {} return c; };
  let cv = draw(); const lg = bragLogoImg(); if (lg && !lg.complete) lg.onload = () => { if ($('bragImg')) cv = draw(); };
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
    <button class="big" id="chGo">Accept the challenge</button>`, false);
  $('chGo').onclick = () => { closeSheet(); toast(`Challenge on: beat ${ch.name}`, 'good'); };
}
{ const b = $('bragMenu'); if (b) b.onclick = () => { $('drawer').hidden = true; openBrag(); }; }
setTimeout(bragCheckChallenge, 400);
Object.assign(window.__bc, { openBrag, bragCard, bragStats, bragCode, bragDecode, bragCheckChallenge });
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
    if (!tried && !(G.running && !G.ended)) { bcUpdateNow(); return; }
    if (document.getElementById('bcUpd')) return;
    const b = document.createElement('button'); b.id = 'bcUpd'; b.className = 'bcUpd'; b.textContent = 'New version ready · tap to update';
    b.onclick = bcUpdateNow; document.body.appendChild(b);
  }).catch(() => {});
}
setTimeout(bcCheckUpdate, 1500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) bcCheckUpdate(); });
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
function bcSnap() {
  const st = S.stats, ab = st.artBest || {};
  return { lvl: S.lvl, xp: S.xp, coins: S.coins, rep: Math.round(S.rep * 100) / 100, mode: S.settings.mode, gear: S.gear, tutDone: !!S.tutDone,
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
    arts: (R.arts || []).slice(0, 30), secs: Math.round(secs), lvl0: R.lvl0, lvl: S.lvl, mode: S.settings.mode } });
}
function bcStatsNotice(after) {
  openSheet(`<h2>Help improve Barista City</h2>
    <p>Can the game send your play stats to the developer? He uses them to see how players do and to tune the game.</p>
    <p class="note">It sends your level, coins, drinks served, star ratings, shift results, latte art scores, game settings, the name on your Brag card if you set one, your device type, language, and your approximate city and country from your connection. No email, contacts or photos. You can turn this off anytime in Settings, and that also deletes what was sent.</p>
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
const bcAskTimer = setInterval(() => {
  if (S.settings.shareSeen) { clearInterval(bcAskTimer); return; }
  if (S.tutDone && !(G.running && !G.ended) && $('sheet').hidden && !G.artOpen && !document.querySelector('.pauseBox:not([hidden]), #pause:not([hidden])')) { clearInterval(bcAskTimer); bcStatsNotice(); }
}, 5000);
window.addEventListener('online', () => bcFlush());
Object.assign(window.__bc, { bcSnap, bcQueue, bcFlush, bcStatsNotice, bcSetShare, bcPid, bcStatsSync, bcLeave, bcPlayTick });
}
