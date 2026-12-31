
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
