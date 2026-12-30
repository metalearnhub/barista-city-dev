// ---------------- Inbox: pop-ups and messages the developer sends from his CRM (edge function bc-inbox) ----------------
// A pop-up shows once, when no shift is running. A message stays under Me > Messages until read. Only devices that already
// have a player id (stats, email or early access) can get anything; nothing is sent from here but "read" marks.
const BC_INBOX = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc-inbox', BC_INBOXK = 'barista-city-inbox';
var INBOX = { items: [], at: 0, popping: false };
try { INBOX.items = JSON.parse(localStorage.getItem(BC_INBOXK) || '[]') || []; } catch (e) {}
function inEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function inboxSend(b) { return fetch(BC_INBOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()); }
function inboxUnread() { if (typeof INBOX === 'undefined' || !INBOX) return 0; return INBOX.items.filter(i => i.kind === 'msg' && !i.read_at).length + (typeof upUnread === 'function' ? upUnread() : 0); }
function inboxKeep() { try { localStorage.setItem(BC_INBOXK, JSON.stringify(INBOX.items.slice(0, 40))); } catch (e) {} }
function inboxCheck(force) {
  const pid = bcPid(false); if (!pid || !window.fetch) return;
  if (!force && Date.now() - INBOX.at < 60e3) return;
  INBOX.at = Date.now();
  inboxSend({ action: 'inbox', pid }).then(j => {
    if (!j || !Array.isArray(j.items)) return;
    const local = {}; INBOX.items.forEach(i => { if (i.read_at) local[i.id] = i.read_at; });
    INBOX.items = j.items.map(i => Object.assign(i, { read_at: i.read_at || local[i.id] || null }));
    inboxKeep(); try { navPaint(); } catch (e) {}
    inboxPop();
  }).catch(() => {});
}
function inboxRead(ids) {
  const now = new Date().toISOString(); INBOX.items.forEach(i => { if (ids.indexOf(i.id) >= 0 && !i.read_at) i.read_at = now; }); inboxKeep();
  const pid = bcPid(false); if (pid && window.fetch) inboxSend({ action: 'inbox_read', pid, ids }).catch(() => {});
  try { navPaint(); } catch (e) {}
}
// one pop-up at a time, never over a running shift
function inboxPop() {
  if (typeof INBOX === 'undefined' || !INBOX) return;
  if (INBOX.popping || document.getElementById('inPop')) return;
  if (typeof G !== 'undefined' && G.running && !G.ended) return;
  const n = INBOX.items.filter(i => i.kind === 'note' && !i.read_at).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
  if (!n) { if (typeof upPop === 'function') upPop(); return; }
  INBOX.popping = true;
  const el = document.createElement('div'); el.id = 'inPop'; el.className = 'inPop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="inCard"><span class="inK">A NOTE FROM DIJAE</span><b>${inEsc(n.title || 'Barista City')}</b><p>${inEsc(n.body || '').replace(/\n/g, '<br>')}</p><button class="inOk">Got it</button></div>`;
  document.body.appendChild(el);
  try { SFX.play('ding'); } catch (e) {}
  const done = () => { inboxRead([n.id]); el.remove(); INBOX.popping = false; setTimeout(inboxPop, 400); };
  el.querySelector('.inOk').onclick = done;
  el.addEventListener('click', e => { if (e.target === el) done(); });
}
function openInbox() {
  if (typeof INBOX === 'undefined' || !INBOX) return;
  const list = INBOX.items.filter(i => i.kind === 'msg' || i.read_at), ups = typeof upList === 'function' ? upList() : [];
  const upRows = ups.map(u => `<button class="inRow upRow${UPD.read[u.id] ? '' : ' new'}" data-upd="${u.id}"><span class="inDot"></span><span class="inTx"><span class="upRk">${u.kind === 'gameplay' ? 'GAMEPLAY UPDATE' : 'UPDATE NOTES'}${u.ver ? ' \u00b7 ' + inEsc(u.ver) : ''}</span><b>${inEsc(u.title)}</b><small>${inEsc(upDate(u))} \u00b7 ${upItems(u).length} change${upItems(u).length === 1 ? '' : 's'}${upItems(u).some(x => x.tour && tourOk(x.tour)) ? ' \u00b7 with tours' : ''}</small></span></button>`).join('');
  openSheet(`<h2 class="inH">Messages</h2>${upRows ? `<div class="inList">${upRows}</div>` : ''}${list.length ? `<div class="inList">${list.map(i => `<button class="inRow${i.read_at ? '' : ' new'}" data-in="${i.id}"><span class="inDot"></span><span class="inTx"><b>${inEsc(i.title || 'Barista City')}</b><small>${inEsc(new Date(i.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</small><span class="inBody">${inEsc(i.body || '').replace(/\n/g, '<br>')}</span></span></button>`).join('')}</div>` : (upRows ? '' : '<p class="inEmpty">No messages yet. Notes from Dijae about new features and events show here.</p>')}`, false);
  try { navSet('more'); } catch (e) {}
  document.querySelectorAll('[data-upd]').forEach(b => { b.onclick = () => openUpdate(+b.dataset.upd); });
  document.querySelectorAll('[data-in]').forEach(b => { b.onclick = () => { b.classList.add('open'); if (b.classList.contains('new')) { b.classList.remove('new'); inboxRead([+b.dataset.in]); } }; });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) inboxCheck(); });
setTimeout(() => inboxCheck(true), 2500);
