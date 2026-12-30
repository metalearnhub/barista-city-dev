// ---------------- Export and import progress (move between Dev, Beta and other phones) ----------------
const BC_ENV = (typeof window !== 'undefined' && window.BC_ENV) || 'beta';
function saveCode() {
  const o = { k: 'barista-city-save', v: 1, env: BC_ENV, at: new Date().toISOString(), s: S };
  return 'BC1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function saveParse(txt) {
  try {
    txt = String(txt || '').trim(); if (txt.startsWith('{')) { const j = JSON.parse(txt); return j && j.k === 'barista-city-save' && j.s ? j : null; }
    const m = txt.match(/BC1\.([A-Za-z0-9_-]+)/); if (!m) return null;
    const j = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    return j && j.k === 'barista-city-save' && j.s && typeof j.s === 'object' ? j : null;
  } catch (e) { return null; }
}
function saveSummary(s) { return `level ${s.lvl || 1}, ${s.coins || 0} coins, ${(s.stats && s.stats.served) || 0} drinks served`; }
function saveExportUI() {
  const code = saveCode(), box = $('saveBox');
  box.innerHTML = `<p class="note">Your progress: ${saveSummary(S)}. Copy this code, or save it as a file, then use Import progress in the other copy.</p>
    <textarea id="saveCodeTxt" rows="4" readonly style="width:100%;box-sizing:border-box;border-radius:12px;background:#24150e;color:var(--cream);border:2px solid #6b4a36;padding:8px;font:12px monospace">${code}</textarea>
    <div class="pair"><button class="big" id="saveCopy">Copy code</button><button class="big warm" id="saveFile">Save as file</button></div><p class="note" id="saveMsg"></p>`;
  $('saveCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); $('saveMsg').textContent = 'Copied. Paste it into Import progress in the other copy.'; } catch (e) { $('saveCodeTxt').select(); $('saveMsg').textContent = 'Press and hold the code to copy it.'; } };
  $('saveFile').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = `barista-city-progress-lvl${S.lvl}.txt`; document.body.appendChild(a); a.click(); a.remove(); $('saveMsg').textContent = 'Saved to your downloads.'; };
}
function saveImportUI() {
  const box = $('saveBox');
  box.innerHTML = `<p class="note">Paste a progress code, or pick a saved progress file. It replaces the progress in this copy.</p>
    <textarea id="saveIn" rows="4" placeholder="BC1.…" style="width:100%;box-sizing:border-box;border-radius:12px;background:#24150e;color:var(--cream);border:2px solid #6b4a36;padding:8px;font:12px monospace"></textarea>
    <div class="pair"><button class="big" id="saveUse">Use this code</button><label class="big warm" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Pick a file<input type="file" id="saveFileIn" accept=".txt,.json,text/plain" hidden></label></div><p class="note" id="saveMsg"></p>`;
  const use = txt => {
    const j = saveParse(txt); if (!j) { $('saveMsg').textContent = "That doesn't look like a Barista City progress code."; return; }
    box.innerHTML = `<p>Replace this copy's progress (${saveSummary(S)}) with the imported one (${saveSummary(j.s)})?</p><div class="pair"><button class="big red" id="saveYes">Replace my progress</button><button class="big warm" id="saveNo">Keep mine</button></div>`;
    $('saveNo').onclick = () => { box.innerHTML = ''; };
    $('saveYes').onclick = () => {
      try { localStorage.setItem(SAVE_KEY + '-before-import', JSON.stringify(S)); } catch (e) {}
      window.__bcHold = true;   // stop the game saving its old progress over the import while the page reloads
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); } catch (e) {}
      location.reload();
    };
  };
  $('saveUse').onclick = () => use($('saveIn').value);
  $('saveFileIn').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(use); };
}
if (BC_ENV === 'dev') document.body.classList.add('devBuild');
Object.assign(window.__bc, { saveCode, saveParse });

// ---------------- Updates: an installed app checks for a newer build each time it opens or comes back ----------------
const BC_BUILD = +(((document.querySelector('script[src*="game.js?v="]') || {}).src || '').match(/v=(\d+)/) || [])[1] || 0;
function bcUpdateNow() { try { if (G.running && !G.ended && typeof saveShift === 'function') saveShift(); } catch (e) {} const u = new URL(location.href); u.searchParams.set('v', String(bcUpdateNow.to || '')); location.replace(u.href); }
function bcCheckUpdate() {
  if (!BC_BUILD || !window.fetch) return;
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !(+j.v > BC_BUILD)) return; bcUpdateNow.to = +j.v;
    const key = 'bc-upd-' + j.v; let tried = false; try { tried = sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (e) {}
    if (!tried && (j.force || !(G.running && !G.ended))) { bcUpdateNow(); return; }   // force: the update reloads even mid-shift (the shift is saved and resumes)
    if (document.getElementById('bcUpd')) return;
    const b = document.createElement('button'); b.id = 'bcUpd'; b.className = 'bcUpd'; b.textContent = 'New version ready · tap to update';
    b.onclick = bcUpdateNow; document.body.appendChild(b);
  }).catch(() => {});
}
setTimeout(bcCheckUpdate, 1500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) bcCheckUpdate(); });
setInterval(() => { if (!document.hidden) bcCheckUpdate(); }, 120000);   // an app left open also hears about a new version
