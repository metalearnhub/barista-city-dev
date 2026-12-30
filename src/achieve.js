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
