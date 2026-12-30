// ---------------- "We miss you" reminders (opt-in web push) ----------------
// After a day away the server sends at most one reminder per absence, between 9 am and 8 pm the player's time.
const BC_PUSH = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc-push';
const BC_VAPID = 'BLSRkDhQ14evRT4vhPLxeCK_YWxRItABPyiC6jJ0JuhaxXqWPIqGN5QGY8mIKGouYBYL4K3k-tCXxZutneomu9U';
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent || '');
function pushHint() {
  const h = { lvl: S.lvl };
  try {
    const s = jnCur(); h.stage = s.n; h.claim = jnClaimable();
    const mm = s.m.map(jnMis).find(x => !S.jn.claimed[x.id] && !jnDone(x)); if (mm) h.mission = mm.t;
    const nd = DRINKS.filter(d => d.lvl > S.lvl).sort((a, b) => a.lvl - b.lvl)[0]; if (nd) { h.next = nd.name; h.nextLv = nd.lvl; }
    const ab = S.stats.artBest || {}, arts = Object.keys(LATTE_ART).filter(k => k !== 'free' && LATTE_ART[k].lvl <= S.lvl);
    const weak = arts.sort((a, b) => ((ab[a] || {}).s || 0) - ((ab[b] || {}).s || 0))[0]; if (weak && ((ab[weak] || {}).s || 0) < 0.9) h.art = LATTE_ART[weak].name.toLowerCase();
  } catch (e) {}
  return h;
}
const pushBody = (action, extra) => JSON.stringify(Object.assign({ action, pid: bcPid(true), env: window.BC_ENV === 'dev' ? 'dev' : 'beta', tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hint: pushHint() }, extra || {}));
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushOn() {
  if (typeof insNeeded === 'function' && insNeeded()) { openInstall(typeof openSettings === 'function' ? openSettings : null); return false; }   // iPhone: install first
  if (!pushOk()) { toast(pushIos() ? 'On iPhone, add the game to your Home Screen first, then turn reminders on.' : 'This browser can\u2019t show game reminders.', 'warn'); return false; }
  let perm = Notification.permission;
  if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; } }
  if (perm !== 'granted') { S.settings.remind = false; save(); toast('Reminders are blocked. You can allow notifications for this site in your phone settings.', 'warn'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(BC_VAPID) });
    const r = await fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pushBody('sub', { sub: sub.toJSON() }) });
    if (!r.ok) throw new Error('save');
    S.settings.remind = true; save(); return true;
  } catch (e) { toast('Couldn\u2019t turn reminders on just now. Try again in Settings.', 'warn'); return false; }
}
async function pushOff() {
  S.settings.remind = false; save();
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  try { await fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: pushBody('unsub') }); } catch (e) {}
}
// Tell the server the player is here, so the day-away clock restarts. Only for players who turned reminders on.
function pushSeen(leaving) {
  if (S.settings.remind !== true || !pushOk()) return;
  const body = pushBody('seen');
  try { if (leaving && navigator.sendBeacon) { navigator.sendBeacon(BC_PUSH, new Blob([body], { type: 'text/plain' })); return; } } catch (e) {}
  fetch(BC_PUSH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}
setTimeout(() => pushSeen(false), 4000);
document.addEventListener('visibilitychange', () => { if (document.hidden) pushSeen(true); else pushSeen(false); });
window.addEventListener('pagehide', () => pushSeen(true));
// Asked once, after the first mission reward is collected, and never on the first load.
function pushOffer(after) {
  if (S.settings.remind !== undefined || S.settings.remindAsked || !pushOk() || (typeof Notification !== 'undefined' && Notification.permission === 'denied')) { if (after) after(); return false; }
  S.settings.remindAsked = true; save();
  const el = jnFx(`<span class="jnIc huge">${jnSvg('<path d="M20 6c-6 0-9 4.5-9 10v6l-3 4h24l-3-4v-6c0-5.5-3-10-9-10z" fill="#f2b632" stroke="#9c6411" stroke-width="1.5"/><circle cx="20" cy="31" r="3.2" fill="#9c6411"/><path d="M29 7l3-3M31 12h4" stroke="#2aa392" stroke-width="2.2" stroke-linecap="round"/>')}</span>
    <h2>Want a reminder?</h2><p>If you're away for a day, the café can send one friendly nudge about your next mission or reward.</p><p class="note">At most one per time away, never at night. Turn it off anytime in Settings.</p>
    <button class="big" id="pushYes">Yes, remind me</button><button class="big warm" id="pushNo">No thanks</button>`);
  el.querySelector('.jnRay').remove();
  const close = () => { jnFxClose(); if (after) after(); };
  $('pushYes').onclick = async () => { SFX.play('pop'); const ok = await pushOn(); if (ok) toast('Reminders are on. See you soon!', 'good'); close(); };
  $('pushNo').onclick = () => { SFX.play('pop'); S.settings.remind = false; save(); close(); };
  return true;
}

// Early access: hide what this device hasn't unlocked, open an invite link, check grants (features.js).
document.querySelectorAll('[data-go="farms"]').forEach(b => { b.style.display = featOn('farms') ? '' : 'none'; });
featStart();
mvStart();                                                       // Dev closes: move players to Beta (move.js)
