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
