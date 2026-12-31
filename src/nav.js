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
