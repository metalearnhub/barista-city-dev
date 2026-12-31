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
