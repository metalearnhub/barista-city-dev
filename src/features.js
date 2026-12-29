// ---------------- Early access: new features unlock per device after the player accepts an emailed invite ----------------
// The code ships to everyone; a feature only shows when this device holds a grant from the server (bc edge function:
// features / invite / claim). The grant list is cached in localStorage so the game starts offline with the right features.
// Not a hard lock: the code is in the page. It decides what the game shows, not who can read the code.
const BC_FEATK = 'barista-city-feat-v1', BC_UNLOCKK = 'barista-city-unlock', BC_FEATDEV = 'barista-city-feat-dev';
const BC_FEATS = {
  farms: { name: 'Farm partners & bean calibration', short: 'Farm partners',
    pts: ['Partner with three Philippine coffee farms and read their letters', 'Keep a bean pantry, buy bags at your Farm stall and earn origin tips', 'Dial in each new bag in 3 test shots: grind, dose, yield and taste', 'Earn bean certificates and two new Journey stages'] } };
let BC_FEAT = {};
try { BC_FEAT = JSON.parse(localStorage.getItem(BC_FEATK) || '{}') || {}; } catch (e) { BC_FEAT = {}; }
// Dev only: ?feat=all turns every feature on for testing on this device, ?feat=off turns that back off.
let BC_FEAT_ALL = false;
try {
  if (window.BC_ENV === 'dev') {
    const f = new URLSearchParams(location.search).get('feat');
    if (f === 'all') localStorage.setItem(BC_FEATDEV, 'all'); else if (f === 'off') localStorage.removeItem(BC_FEATDEV);
    BC_FEAT_ALL = localStorage.getItem(BC_FEATDEV) === 'all';
  }
} catch (e) {}
function featOn(id) { return BC_FEAT_ALL || !!BC_FEAT[id]; }
function featSet(list) {
  const nx = {}; (list || []).forEach(id => { if (BC_FEATS[id]) nx[id] = 1; });
  const gained = Object.keys(nx).filter(id => !BC_FEAT[id]), lost = Object.keys(BC_FEAT).filter(id => !nx[id]);
  BC_FEAT = nx; try { localStorage.setItem(BC_FEATK, JSON.stringify(nx)); } catch (e) {}
  return { gained, lost };
}
const featInShift = () => typeof G !== 'undefined' && G.running && !G.ended && !G.practice;
// A change of hash alone doesn't reload the page, so set the address first, then reload for real.
function featReload(hash) {
  const u = new URL(location.href); u.searchParams.delete('unlock'); u.hash = hash || '';
  try { history.replaceState(null, '', u.href); } catch (e) {}
  location.reload();
}
// bcSend with a time limit, so a slow network shows a message instead of waiting forever.
function featSend(body, ms) {
  return Promise.race([bcSend(body), new Promise((_, no) => setTimeout(() => no(new Error('This is taking too long. Check your connection and tap Get the update again.')), ms || 15000))]);
}

// The invite link opens the game with ?unlock=TOKEN (the download gate keeps it for a first visit).
function featPendingToken() {
  let t = null;
  try { t = new URLSearchParams(location.search).get('unlock'); } catch (e) {}
  if (t && /^[A-Za-z0-9_-]{16,64}$/.test(t)) { try { localStorage.setItem(BC_UNLOCKK, t); } catch (e) {} }
  else { try { t = localStorage.getItem(BC_UNLOCKK); } catch (e) {} }
  if (location.search.includes('unlock=')) { try { const u = new URL(location.href); u.searchParams.delete('unlock'); history.replaceState(null, '', u.href); } catch (e) {} }
  return t && /^[A-Za-z0-9_-]{16,64}$/.test(t) ? t : null;
}
const featDrop = () => { try { localStorage.removeItem(BC_UNLOCKK); } catch (e) {} };
const featPts = id => `<ul class="ftPts">${(BC_FEATS[id] ? BC_FEATS[id].pts : []).map(p => `<li>${p}</li>`).join('')}</ul>`;
function featClaimUI(token) {
  if (featInShift()) { toast('Your update invite is waiting. Finish the shift to open it.', 'good'); return; }
  openSheet(`<div class="ftCard"><span class="ftK">EARLY ACCESS INVITE</span><h2>Get the update</h2><p class="note" id="ftInfo">Checking your invite…</p><div id="ftAct"></div></div>`, true);
  const pid = bcPid(true), act = h => { const a = $('ftAct'); if (a) a.innerHTML = h; }, info = h => { const a = $('ftInfo'); if (a) a.innerHTML = h; };
  const bad = msg => { featDrop(); info(msg); act(`<button class="big" id="ftOk">Back to the café</button>`); $('ftOk').onclick = () => { closeSheet(); openHome(); }; };
  featSend({ action: 'invite', pid, token }).then(j => {
    const f = BC_FEATS[j.feature] || { name: j.name || 'New feature', pts: [] };
    if (j.status === 'already') { featDrop(); featSet(Object.keys(BC_FEAT).concat(j.feature)); featReload('unlocked=' + j.feature); return; }
    if (j.status === 'invalid') return bad('This invite link isn\u2019t valid. Check that the whole link from the email was opened.');
    if (j.status === 'expired') return bad(`This invite for ${f.name} has expired. Reply to the email and ask for a new one.`);
    if (j.status === 'revoked') return bad('This invite was turned off by the developer.');
    if (j.status === 'full') return bad('This invite has already been used on its 3 devices. Reply to the email if you need it on another phone.');
    info(`<b>${f.name}</b> is ready for you.`);
    act(`${featPts(j.feature)}<p class="note">Tap below on the phone you play on. It unlocks on this device only${j.devices_left > 1 ? `, and the same email link works on ${j.devices_left - 1} more of your devices` : ''}. Your progress stays as it is.</p>
      <button class="big" id="ftGet">Get the update</button><button class="big warm" id="ftLater" style="margin-top:8px">Not now</button><p class="note" id="ftMsg"></p>`);
    $('ftLater').onclick = () => { closeSheet(); openHome(); };
    $('ftGet').onclick = async () => {
      $('ftGet').disabled = true; $('ftMsg').textContent = 'Unlocking…';
      try {
        const r = await featSend({ action: 'claim', pid, token });
        if (r.status === 'ok' || r.status === 'already') { featDrop(); featSet(Object.keys(BC_FEAT).concat(r.feature)); try { SFX.play('ding'); } catch (e) {} $('ftMsg').textContent = 'Unlocked! Opening it now…'; featReload('unlocked=' + r.feature); }
        else { $('ftMsg').textContent = r.status === 'full' ? 'This invite has already been used on its 3 devices.' : 'That didn\u2019t work. Please open the email link again.'; $('ftGet').disabled = false; }
      } catch (e) { $('ftMsg').textContent = e.message; $('ftGet').disabled = false; $('ftGet').textContent = 'Try again'; }
    };
  }).catch(e => { info(e.message + ' Your invite is kept, so it opens again next time.'); act(`<button class="big" id="ftOk">Back to the café</button>`); $('ftOk').onclick = () => { closeSheet(); openHome(); }; });
}
// The "unlocked" moment after the page comes back with the feature on.
function featCelebrate(id) {
  const f = BC_FEATS[id]; if (!f || !featOn(id)) return;
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {}
  openSheet(`<div class="ftCard ftWin"><div class="ftBurst" aria-hidden="true">${'<i></i>'.repeat(14)}</div><span class="ftK">UNLOCKED ON THIS DEVICE</span><h2>${f.name}</h2>${featPts(id)}
    <p class="note">You're one of the first players to get it. Tell the developer what you think in About &gt; Rate it.</p>
    <button class="big" id="ftGo">Meet the farms</button><button class="big warm" id="ftHome" style="margin-top:8px">Back to the café</button></div>`, true);
  try { SFX.play('ding'); } catch (e) {}
  $('ftGo').onclick = () => { closeSheet(); if (id === 'farms' && typeof openFarms === 'function') openFarms(); else openHome(); };
  $('ftHome').onclick = () => { closeSheet(); openHome(); };
}
// On open and when coming back: ask the server which features this device holds.
function featRefresh() {
  const pid = bcPid(false); if (!pid || !window.fetch) return;
  bcSend({ action: 'features', pid }).then(j => {
    if (!j || !Array.isArray(j.features)) return;
    const ch = featSet(j.features); if (!ch.gained.length && !ch.lost.length) return;
    if (featInShift()) return;                                   // takes effect on the next open
    const key = 'bc-feat-' + JSON.stringify(BC_FEAT); let tried = false; try { tried = sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (e) {}
    if (!tried) featReload(ch.gained.length ? 'unlocked=' + ch.gained[0] : '');
  }).catch(() => {});
}
function featStart() {
  const m = location.hash.match(/unlocked=([a-z0-9-]+)/);
  const t = featPendingToken();
  if (m && featOn(m[1])) setTimeout(() => featCelebrate(m[1]), 700);
  else if (t) setTimeout(() => featClaimUI(t), 900);
  if (BC_FEAT_ALL) setTimeout(() => toast('Dev: every early-access feature is on (?feat=off to stop)'), 1200);
  setTimeout(featRefresh, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) featRefresh(); });
}
// Settings: what this device has unlocked, and the opt-in for invite emails.
function featSettingsHtml() {
  const on = Object.keys(BC_FEATS).filter(featOn);
  return `<h3>Early access</h3><p class="note">${on.length ? 'Unlocked on this device: ' + on.map(id => BC_FEATS[id].name).join(', ') + '.' : 'New features come to players who accept an email invite first. Leave your email to get invites.'}</p>
    <input id="ftEmail" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" style="width:100%;box-sizing:border-box">
    <label class="bcCheck"><input type="checkbox" id="ftEmailOk"> Yes, email me invites to try new Barista City features before everyone else.</label>
    <button class="big warm" id="ftJoin">Get early access invites</button><p class="note" id="ftJoinMsg"></p>`;
}
function featSettingsBind() {
  const b = $('ftJoin'); if (!b) return;
  b.onclick = async () => {
    const em = $('ftEmail').value.trim(), tx = $('ftJoinMsg');
    if (!$('ftEmailOk').checked) { tx.textContent = 'Tick the box so we know you want the invites.'; return; }
    tx.textContent = 'Sending…';
    try { await bcSend({ action: 'email', email: em, agree: true, early: true, pid: bcPid(true), source: 'early-access', consent_text: 'Yes, email me invites to try new Barista City features before everyone else.' }); tx.textContent = "You're on the early access list. The invite comes by email; open its link on this phone."; }
    catch (e) { tx.textContent = e.message; }
  };
}
