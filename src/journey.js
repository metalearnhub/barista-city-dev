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
