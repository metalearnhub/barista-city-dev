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
