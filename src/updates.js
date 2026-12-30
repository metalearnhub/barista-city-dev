// ---------------- Update notes and guided tours ----------------
// Dijae writes update notes in his CRM (table bc_updates): what is new, what got better, what was fixed. The game reads
// the notes for its build from bc-inbox ("updates"), shows a new note once after a shift-free moment, and keeps every
// note under Me > Messages. A "new" line can carry a tour: tapping Show me walks the player to that part of the game
// and highlights the real buttons, step by step, with Back, Next and Close. Invite-only features (featOn) only show
// their lines and tours to players who have that invite.
const BC_UPDK = 'barista-city-upd', BC_UPDSEEN = 'barista-city-upd-read';
var UPD = { list: [], read: {}, at: 0 };
try { UPD.list = JSON.parse(localStorage.getItem(BC_UPDK) || '[]') || []; } catch (e) {}
try { UPD.read = JSON.parse(localStorage.getItem(BC_UPDSEEN) || '{}') || {}; } catch (e) {}
const UP_TYPE = { new: ['New', 'n'], updated: ['Better', 'u'], fixed: ['Fixed', 'f'] };

// ---- the tours: each step opens a screen (go) and highlights one real element (sel), with a short description ----
const goCup = t => () => { gpTab = t; openCup(); };
const BC_TOURS = {
  updates: { name: 'Update notes', steps: [
    { go: 'more', sel: '#nav [data-go="more"]', t: 'Your Me tab', d: 'Update notes live under Me. A number on this tab means something new is waiting for you.' },
    { go: 'more', sel: '[data-go="inbox"]', t: 'Messages', d: 'Open Messages any time to read every update note and every note from Dijae.' },
    { go: 'inbox', sel: '.upRow', t: 'Update notes', d: 'Each note lists what is new, what got better and what was fixed. On a new feature, tap Show me for a short tour like this one.' }] },
  messages: { name: 'Messages', steps: [
    { go: 'more', sel: '[data-go="inbox"]', t: 'Messages from Dijae', d: 'Notes about new features, events and fixes land here. Unread ones have a gold dot.' },
    { go: 'more', sel: '#nav [data-go="more"]', t: 'The red number', d: 'When a new message arrives, the Me tab shows how many you have not read yet.' }] },
  tabs: { name: 'Main menu', steps: [
    { go: 'home', sel: '#nav [data-go="home"]', t: 'Café', d: 'Your café: open the next shift, daily quests, the recipe book, latte art practice and Brag.' },
    { go: 'journey', sel: '#nav [data-go="journey"]', t: 'Journey', d: 'Your path from trainee to master. A ! means a mission reward is ready to collect.' },
    { go: 'shop', sel: '#nav [data-go="shop"]', t: 'Upgrades', d: 'Better grinders, machines and pitchers. The number shows how many you can buy right now.' },
    { go: 'more', sel: '#nav [data-go="more"]', t: 'Me', d: 'Your profile, difficulty, settings, latte art controls, messages and About.' }] },
  pills: { name: 'Coins, rating and fame', steps: [
    { go: 'home', sel: '#coinStat', t: 'Coins', d: 'Tap your coins to see how to earn more and what to buy next.' },
    { go: 'home', sel: '#repStat', t: 'Café rating', d: 'Tap the star to see what raises your rating: speed, the right drink and good latte art.' },
    { go: 'home', sel: '#fameStat', need: () => $('fameStat') && !$('fameStat').hidden, t: 'Fame', d: 'Fame comes from the Golden Pitcher Cup. Tap it to see what it adds to your tips.' }] },
  journey: { name: 'The Barista Journey', steps: [
    { go: 'journey', sel: () => { const g = document.querySelector('.jnGlow'); return g ? g.parentNode : document.querySelector('.jnNode'); }, t: 'You are here', d: 'The glowing stage is where you are. Tap it to see its missions, its chest and what it unlocks.' },
    { go: 'journey', sel: '#nav [data-go="journey"]', t: 'Rewards waiting', d: 'When a mission is done, a ! shows on this tab. Collect it for coins.' }] },
  farms: { name: 'Farm partners', feat: 'farms', steps: [
    { go: 'home', sel: '[data-go="farms"]', t: 'Farm partners', d: 'Serve great cups and Philippine farms write to you. Accept their beans to brew with them.' },
    { go: 'farms', sel: '[data-fmt="pantry"]', t: 'Bean pantry', d: 'Your beans. Put a bag in the grinder and dial it in with three test shots for the best cups.' },
    { go: () => openFarms(), sel: '[data-fmt="farms"]', t: 'Farms and trust', d: 'Every 4 and 5 star cup with a farm\u2019s beans builds trust. Higher trust brings rewards.' },
    { go: () => openFarms(), sel: '[data-fmt="stall"]', t: 'Farm stall', d: 'Buy more of the beans you love here.' }] },
  camps: { name: 'Barista camps', feat: 'camps', steps: [
    { go: 'home', sel: '#cpHomeBtn', t: 'Barista camps', d: 'Six camps, each with a coach, teach 16 new latte arts once you are a seasoned barista.' },
    { go: 'camps', sel: '.cpRow, .cpGate', t: 'Pick a camp', d: 'Enroll, watch the coach, practise in drills and pass a three-cup test to graduate Bronze, Silver or Gold.' }] },
  cup: { name: 'Golden Pitcher Cup', feat: 'camps', steps: [
    { go: 'home', sel: '#gpHomeBtn', t: 'Golden Pitcher Cup', d: 'A latte art competition against six rival baristas, open once you graduate from a camp.' },
    { go: goCup('cup'), sel: '.gpLvls, .cpGate', t: 'Four cup levels', d: 'Three rounds a level: a set art, a free pour and a mirror pair. Win 2 of 3 to take the trophy.' },
    { go: goCup('cup'), sel: '[data-gtab="rivals"]', t: 'Rivals', d: 'See each rival\u2019s style and how you did against them.' },
    { go: goCup('cup'), sel: '[data-gtab="wall"]', t: 'Café wall', d: 'Your trophies, plaques and trophy pitchers hang here.' }] },
  stars: { name: 'Star guests', feat: 'camps', on: () => typeof openStars === 'function', steps: [
    { go: goCup('stars'), sel: '[data-gtab="stars"]', t: 'Star guests', d: 'At 25 fame, famous guests start walking into your café. Their face shows in the line.' },
    { go: goCup('stars'), sel: '.stBook', t: 'Autograph book', d: 'Serve a star 4 stars or better to get their signature. Three 5-star visits earn their signed latte cup.' },
    { go: goCup('stars'), sel: '.stFeed', t: 'Café feed', d: 'Stars rate your café here, next to the cafés they visited before yours.' }] }
};
function tourOk(id) { const t = BC_TOURS[id]; return !!t && (!t.feat || featOn(t.feat)) && (!t.on || t.on()); }

// ---- the tour overlay ----
var TOUR = null;
function tourStart(id) {
  if (!tourOk(id)) return;
  if (typeof navRunning === 'function' && navRunning()) { try { toast('Tours open between shifts.'); } catch (e) {} return; }
  tourEnd(true);
  const steps = BC_TOURS[id].steps.filter(s => !s.need || s.need());
  if (!steps.length) return;
  TOUR = { id, steps, i: 0, gp: typeof gpTab !== 'undefined' ? gpTab : null };
  const el = document.createElement('div'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', BC_TOURS[id].name + ' tour');
  el.innerHTML = `<div class="tourHole" hidden></div><div class="tourTip"><div class="tourHd"><span class="tourK"></span><button class="tourX" aria-label="Close the tour">\u00d7</button></div>
    <b class="tourT"></b><p class="tourD"></p><div class="tourBtns"><button class="tourBack">Back</button><button class="tourNext">Next</button></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.tourX').onclick = () => tourEnd();
  el.querySelector('.tourBack').onclick = () => { try { SFX.play('pop'); } catch (e) {} tourShow(TOUR.i - 1); };
  el.querySelector('.tourNext').onclick = () => { try { SFX.play('pop'); } catch (e) {} if (TOUR.i >= TOUR.steps.length - 1) tourEnd(); else tourShow(TOUR.i + 1); };
  tourShow(0);
}
function tourShow(i) {
  if (!TOUR) return;
  const st = TOUR.steps[Math.max(0, Math.min(i, TOUR.steps.length - 1))]; TOUR.i = TOUR.steps.indexOf(st);
  const el = $('tour'); if (!el) return;
  const n = TOUR.steps.length, last = TOUR.i === n - 1;
  el.querySelector('.tourK').textContent = `${BC_TOURS[TOUR.id].name.toUpperCase()} \u00b7 ${TOUR.i + 1} OF ${n}`;
  el.querySelector('.tourT').textContent = st.t; el.querySelector('.tourD').textContent = st.d;
  el.querySelector('.tourBack').hidden = TOUR.i === 0;
  el.querySelector('.tourNext').textContent = last ? 'Done' : 'Next';
  el.classList.add('moving');
  const go = typeof st.go === 'function' ? st.go : (navGoals()[st.go] || null);
  const sameScreen = TOUR.lastGo === st.go && document.getElementById('sheet') && !$('sheet').hidden;
  if (go && !sameScreen) { try { go(); } catch (e) {} }
  TOUR.lastGo = st.go;
  const k = TOUR.k = (TOUR.k || 0) + 1;
  setTimeout(() => {
    if (!TOUR || TOUR.k !== k) return;
    const t = tourTarget(st);
    if (t && t.scrollIntoView) { try { t.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { t.scrollIntoView(); } }
    setTimeout(() => { if (TOUR && TOUR.k === k) { tourPlace(); el.classList.remove('moving'); } }, 80);
  }, go && !sameScreen ? 380 : 40);
}
function tourTarget(st) {
  let t = null;
  try { t = typeof st.sel === 'function' ? st.sel() : document.querySelector(st.sel); } catch (e) {}
  if (!t) return null;
  const r = t.getBoundingClientRect(); return r.width || r.height ? t : null;
}
// put the ring over the element and the bubble above or below it, always on screen
function tourPlace() {
  const el = $('tour'); if (!el || !TOUR) return;
  const st = TOUR.steps[TOUR.i], t = tourTarget(st), hole = el.querySelector('.tourHole'), tip = el.querySelector('.tourTip');
  const W = innerWidth, H = innerHeight, pad = 8;
  if (!t) { hole.hidden = true; el.classList.add('dim'); tip.style.top = Math.max(16, (H - tip.offsetHeight) / 2) + 'px'; return; }
  el.classList.remove('dim'); hole.hidden = false;
  const r = t.getBoundingClientRect();
  const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 8, r.width + pad * 2), h = Math.min(H - 8, r.height + pad * 2);
  Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const th = tip.offsetHeight, gap = 14;
  let top = y + h + gap;
  if (top + th > H - 12) top = y - th - gap;
  if (top < 12) top = Math.max(12, Math.min(H - th - 12, y + h + gap));
  tip.style.top = top + 'px';
}
function tourEnd(quiet) {
  const el = $('tour'); if (el) el.remove();
  if (TOUR && TOUR.gp != null && typeof gpTab !== 'undefined') gpTab = TOUR.gp;
  const had = !!TOUR; TOUR = null;
  if (had && !quiet) { try { SFX.play('ding'); } catch (e) {} }
}
window.addEventListener('resize', () => { if (TOUR) tourPlace(); });
document.addEventListener('scroll', () => { if (TOUR && !$('tour').classList.contains('moving')) tourPlace(); }, true);
document.addEventListener('keydown', e => { if (TOUR && e.key === 'Escape') tourEnd(); });

// ---- the notes ----
function upItems(u) { return (Array.isArray(u.items) ? u.items : []).filter(x => x && x.text && (!x.feat || featOn(x.feat)) && (!x.tour || !BC_TOURS[x.tour] || !BC_TOURS[x.tour].feat || featOn(BC_TOURS[x.tour].feat))); }
function upList() { return UPD.list.filter(u => upItems(u).length).sort((a, b) => b.id - a.id); }
function upUnread() { if (typeof UPD === 'undefined' || !UPD) return 0; return upList().filter(u => !UPD.read[u.id]).length; }
function upMarkRead(id) { if (UPD.read[id]) return; UPD.read[id] = Date.now(); try { localStorage.setItem(BC_UPDSEEN, JSON.stringify(UPD.read)); } catch (e) {} try { navPaint(); } catch (e) {} }
function upDate(u) { try { return new Date(u.at || u.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { return ''; } }
function upBody(u) {
  const xs = upItems(u), run = typeof navRunning === 'function' && navRunning();
  const sec = ['new', 'updated', 'fixed'].map(k => { const ys = xs.filter(x => (x.type || 'new') === k); if (!ys.length) return '';
    return `<div class="upSec"><span class="upTag ${UP_TYPE[k][1]}">${UP_TYPE[k][0]}</span><ul>${ys.map(x => `<li><span>${inEsc(x.text)}</span>${k === 'new' && x.tour && tourOk(x.tour) ? `<button class="upShow" data-tour="${x.tour}"${run ? ' disabled' : ''}>Show me</button>` : ''}</li>`).join('')}</ul></div>`; }).join('');
  return `${u.intro ? `<p class="upIntro">${inEsc(u.intro)}</p>` : ''}${sec}${run ? '<p class="note">Tours open between shifts.</p>' : ''}`;
}
function upKind(u) { return u.kind === 'gameplay' ? 'GAMEPLAY UPDATE' : 'WHAT\u2019S NEW'; }
function upHead(u) { return `<span class="inK">${upKind(u)}${u.ver ? ' \u00b7 ' + inEsc(u.ver) : ''}${u.test ? ' \u00b7 TEST' : ''}</span><b>${inEsc(u.title)}</b>`; }
function upBindShow(root, before) { root.querySelectorAll('[data-tour]').forEach(b => b.onclick = e => { e.stopPropagation(); try { SFX.play('pop'); } catch (er) {} if (before) before(); tourStart(b.dataset.tour); }); }
// one note, opened from Messages
function openUpdate(id) {
  const u = UPD.list.find(x => x.id === id); if (!u) return openInbox();
  upMarkRead(u.id);
  openSheet(`<div class="upFull${u.kind === 'gameplay' ? ' upGp' : ''}">${upHead(u)}<small class="note">${upDate(u)}</small>${upBody(u)}</div><button class="big ghost" id="upBack" style="margin-top:12px">Back to Messages</button>`, false);
  try { navSet('more', false); } catch (e) {}
  upBindShow($('sheetBody'));
  $('upBack').onclick = () => { try { SFX.play('pop'); } catch (e) {} openInbox(); };
}
// a new note pops up once: only between shifts, only for players who have played, only for notes from the last 3 weeks
function upPop() {
  if (typeof INBOX === 'undefined' || INBOX.popping || document.getElementById('inPop') || TOUR) return false;
  if (typeof G !== 'undefined' && G.running && !G.ended) return false;
  if (!S || !S.stats || !(S.stats.served > 0)) return false;
  const u = upList().filter(x => !UPD.read[x.id] && Date.now() - Date.parse(x.at || x.created_at || 0) < 21 * 864e5).sort((a, b) => a.id - b.id)[0];
  if (!u) return false;
  INBOX.popping = true;
  const el = document.createElement('div'); el.id = 'inPop'; el.className = 'inPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="inCard upCard${u.kind === 'gameplay' ? ' upGp' : ''}">${upHead(u)}<div class="upScroll">${upBody(u)}</div><button class="inOk">Got it</button></div>`;
  document.body.appendChild(el);
  try { SFX.play('ding'); } catch (e) {}
  const close = () => { upMarkRead(u.id); el.remove(); INBOX.popping = false; };
  el.querySelector('.inOk').onclick = () => { close(); setTimeout(inboxPop, 400); };
  el.addEventListener('click', e => { if (e.target === el) { close(); setTimeout(inboxPop, 400); } });
  upBindShow(el, close);
  return true;
}
function upKeep() { try { localStorage.setItem(BC_UPDK, JSON.stringify(UPD.list.slice(0, 20))); } catch (e) {} }
function upCheck(force) {
  if (!window.fetch) return;
  if (!force && Date.now() - UPD.at < 60e3) return;
  UPD.at = Date.now();
  fetch(BC_INBOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'updates', pid: bcPid(false) || undefined, build: BC_BUILD || 0 }) })
    .then(r => r.json()).then(j => {
      if (!j || !Array.isArray(j.updates)) return;
      UPD.list = j.updates; upKeep();
      try { navPaint(); } catch (e) {}
      try { inboxPop(); } catch (e) {}
    }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) upCheck(); });
setTimeout(() => upCheck(true), 3000);
// Dev only: ?tour=<id> starts a tour after load, to try one without a note
if (window.BC_ENV === 'dev') { const tq = new URLSearchParams(location.search).get('tour'); if (tq) setTimeout(() => tourStart(tq), 2500); }
