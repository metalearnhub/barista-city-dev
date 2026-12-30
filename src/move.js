// ---------------- Dev closes: players move to Beta with their progress (Beta 1.9.0, his ask Dec 30) ----------------
// "Now the development will be transferred to beta except my account." + "Keep progress".
// Dev: every device except Dijae's own shows a screen that carries this device's progress to Beta and stops the Dev game.
// Beta: opening game/#bcmove=CODE brings that progress in (asks first if this Beta copy already has progress of its own).
// The code travels in the address after #, so it never reaches a server.
const BC_BETA_URL = 'https://apps.dijaedadula.com/games/barista-city/';
const BC_DEVKEEP_PIDS = ['p-e03c7c55e29e9a534c3348b5'];                  // Dijae's own Dev phone
const BC_DEVKEEP_K = 'barista-city-devkeep';
const BC_DEVKEEP_H = '11daa2f7669cbd9fb5178942f8aed9cfdd7e24fa6b84cb5971346001eb8cbc37';   // sha-256 of his ?stay= word (set below)
const BC_MOVED_K = 'barista-city-moved';

async function mvPack() {
  const o = JSON.stringify({ k: 'barista-city-save', v: 1, env: BC_ENV, at: new Date().toISOString(), s: S });
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  try {
    if (window.CompressionStream) {
      const st = new Blob([o]).stream().pipeThrough(new CompressionStream('gzip'));
      return 'BC2.' + b64(new Uint8Array(await new Response(st).arrayBuffer()));
    }
  } catch (e) {}
  return saveCode();
}
async function mvUnpack(txt) {
  txt = String(txt || '').trim();
  const m = txt.match(/^BC2\.([A-Za-z0-9_-]+)$/);
  if (!m) return saveParse(txt);
  try {
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    const j = JSON.parse(await new Response(st).text());
    return j && j.k === 'barista-city-save' && j.s && typeof j.s === 'object' ? j : null;
  } catch (e) { return null; }
}

// ---- Dev side ----
async function mvKeepDev() {
  let keep = false;
  try { keep = localStorage.getItem(BC_DEVKEEP_K) === '1'; } catch (e) {}
  if (keep) return true;
  const pid = bcPid(false); if (pid && BC_DEVKEEP_PIDS.includes(pid)) return true;
  try {
    const w = new URLSearchParams(location.search).get('stay');
    if (w && crypto && crypto.subtle) {
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(w))), b => b.toString(16).padStart(2, '0')).join('');
      if (h === BC_DEVKEEP_H) { localStorage.setItem(BC_DEVKEEP_K, '1'); return true; }
    }
  } catch (e) {}
  return false;
}
function mvDevScreen() {
  if (document.getElementById('mvDev')) return;
  try { if (G.running && !G.ended && typeof saveShift === 'function') saveShift(); } catch (e) {}
  try { G.running = false; } catch (e) {}
  const el = document.createElement('div'); el.id = 'mvDev'; el.className = 'mvDev'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="mvCard"><span class="mvK">BARISTA CITY HAS MOVED</span><h2>Everything is on Beta now</h2>
    <p>This test copy is closing. Farm partners, barista camps, the Golden Pitcher Cup and star guests are now on the Beta for every player.</p>
    <p class="note">Your progress here: <b>${saveSummary(S)}</b>. Tap below and it comes with you.</p>
    <button class="big" id="mvGo">Move my progress to Beta</button>
    <button class="big warm" id="mvCopy" style="margin-top:8px">Copy my progress code instead</button>
    <p class="note" id="mvMsg"></p></div>`;
  document.body.appendChild(el);
  $('mvGo').onclick = async () => {
    $('mvGo').disabled = true; $('mvMsg').textContent = 'Packing your progress…';
    const code = await mvPack();
    try { localStorage.setItem(BC_MOVED_K, new Date().toISOString()); } catch (e) {}
    try { if (window.bcTrack) window.bcTrack('move'); } catch (e) {}
    location.href = BC_BETA_URL + '#bcmove=' + code;
  };
  $('mvCopy').onclick = async () => {
    const code = saveCode();
    try { await navigator.clipboard.writeText(code); $('mvMsg').innerHTML = `Copied. Open <a href="${BC_BETA_URL}">the Beta</a>, then Me &gt; Settings &gt; Import progress and paste it.`; }
    catch (e) { $('mvMsg').innerHTML = `<textarea rows="4" readonly style="width:100%;box-sizing:border-box;font:11px monospace">${code}</textarea>Press and hold to copy it, then open the Beta: Me &gt; Settings &gt; Import progress.`; }
  };
}
async function mvDevStart() {
  if (BC_ENV !== 'dev') return;
  if (await mvKeepDev()) return;
  mvDevScreen();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mvDevScreen(); });
}

// ---- Beta side ----
function mvHasOwn() { return !!(S && ((S.stats && S.stats.served > 0) || S.lvl > 1 || S.tutDone)); }
function mvApply(j) {
  try { localStorage.setItem(SAVE_KEY + '-before-move', JSON.stringify(S)); } catch (e) {}
  window.__bcHold = true;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); localStorage.setItem('barista-city-dlok', '1'); sessionStorage.setItem('bc-moved-in', '1'); } catch (e) {}
  location.reload();
}
async function mvBetaStart() {
  try { if (sessionStorage.getItem('bc-moved-in')) { sessionStorage.removeItem('bc-moved-in'); setTimeout(() => toast('Welcome to the Beta! Your progress came with you.', 'good'), 900); } } catch (e) {}
  const m = location.hash.match(/bcmove=([A-Za-z0-9_.-]+)/); if (!m) return;
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) {}
  const j = await mvUnpack(m[1]);
  if (!j) { toast("That progress link didn't come through whole. Open the old copy and tap Move again.", 'warn'); return; }
  if (!mvHasOwn()) { mvApply(j); return; }
  openSheet(`<div class="ftCard"><span class="ftK">BRING YOUR PROGRESS</span><h2>Use your progress from the old copy?</h2>
    <p class="note">Old copy: <b>${saveSummary(j.s)}</b><br>This Beta: <b>${saveSummary(S)}</b></p>
    <p class="note">Pick one. The other is kept as a backup on this phone.</p>
    <button class="big" id="mvUse">Use my old progress</button><button class="big warm" id="mvKeep" style="margin-top:8px">Keep this Beta progress</button></div>`, true);
  $('mvUse').onclick = () => mvApply(j);
  $('mvKeep').onclick = () => { try { localStorage.setItem(SAVE_KEY + '-from-dev', JSON.stringify(j.s)); } catch (e) {} closeSheet(); toast('Kept your Beta progress.'); };
}
function mvStart() { if (BC_ENV === 'dev') mvDevStart(); else mvBetaStart(); }
Object.assign(window.__bc, { mvPack, mvUnpack, mvHasOwn, mvKeepDev });
