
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
