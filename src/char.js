// ---------------- Your barista: a female or male character whose look grows with the barista level (Dev build 112-113, Dijae's ask) ----------------
// First run: pick female or male, name (optional, empty = the level title), a glowing reveal with a welcome voice, then the tutorial or the recipes.
// Players who already play get the same setup once (Not now keeps it away; Me > Your barista opens it any time).
// Save: S.char = { g: 'f'|'m', at: 'YYYY-MM-DD', seen: look index last shown, items: {} }   (items: room for the marketplace later)
//       S.charAsk = 1 once an existing player said Not now.  The name stays in S.settings.name (brag card, camps, cup already read it).
// Same face and age at every level (his ask Dec 30: "not the age looks"): only outfit, gear, glow and sparkles grow.
// One look per barista level (RANKS in data.js): 0 Trainee, 1 Junior, 2 Barista, 3 Senior, 4 Head, 5 Master, 6 Coffee legend.
// Real art: Dijae's Gemini pictures go in img/char/f1.jpg ... f7.jpg and m1.jpg ... m7.jpg (number = look index + 1).
// List each file in CH_PICS when it is added; until then the game draws its own stand-in with the same colors and gear.
const CH_PICS = { f: [1, 2, 3, 4, 5, 6, 7], m: [1, 2, 3, 4, 5, 6, 7] };              // e.g. f: [1, 2, 3] once f1.jpg, f2.jpg, f3.jpg are in img/char/
const CH_VOICE_FILE = '';                         // e.g. 'audio/welcome.mp3' if a recorded welcome line is added; empty = the device's own voice
const CH_LOOKS = [
  { bg: ['#f8eddb', '#dcc09a'], shirt: '#f7f3ec', apron: '#c9a77c', strap: '#8a6a48', acc: '#c98a4b', hold: 'paper', note: 'White tee, canvas apron and a paper name tag' },
  { bg: ['#e2f5ea', '#9fd4b9'], shirt: '#f7f3ec', apron: '#2f6b4a', strap: '#22503a', acc: '#2aa392', hold: 'pitcher', note: 'Green apron with a pocket, a pen and a bean pin' },
  { bg: ['#ffe4c8', '#ee9f5c'], shirt: '#2b2522', apron: '#7a4a2a', strap: '#4a2a16', acc: '#e0753a', hold: 'heart', towel: 1, glow: 0.18, note: 'Leather apron, bar towel and a heart pour' },
  { bg: ['#d3f0eb', '#56b2a5'], shirt: '#a9c1d8', apron: '#2d4868', strap: '#1f3550', acc: '#c87a3c', hold: 'porta', rivets: 1, glow: 0.28, sparks: 2, note: 'Chambray shirt, denim apron with copper rivets' },
  { bg: ['#d2ddf4', '#3e5fa8'], shirt: '#fbfbfb', vest: '#5a3a26', acc: '#d9a21b', hold: 'tulip', badge: 1, glow: 0.38, sparks: 3, note: 'White shirt, brown vest and a gold name badge' },
  { bg: ['#ecd6ef', '#7a4a8a'], jacket: '#34303a', trim: '#e8b84a', acc: '#e8b84a', hold: 'rosetta', glow: 0.6, sparks: 4, note: 'Charcoal chef jacket with gold trim' },
  { bg: ['#fff3c8', '#e0a52a'], jacket: '#f3e6cc', trim: '#d39a22', acc: '#f2b632', hold: 'gold', glow: 0.9, medal: 1, sparks: 6, note: 'Cream and gold coat, a medal and a golden pitcher' }
];
const CH_G = { f: { word: 'Female', skin: '#f3cba5', skin2: '#e0a983', hair: '#3a2218', hair2: '#6e4632' }, m: { word: 'Male', skin: '#d69b70', skin2: '#ba7d55', hair: '#1c1310', hair2: '#43312a' } };
const chTier = lv => { let t = 0; RANKS.forEach(([l], i) => { if (lv >= l) t = i; }); return Math.min(t, CH_LOOKS.length - 1); };
const chName = () => ((S.settings && S.settings.name) || '').trim() || rankName(S.lvl);
const chPicUrl = (g, t) => (CH_PICS[g] || []).indexOf(t + 1) >= 0 ? `img/char/${g}${t + 1}.jpg` : '';
const chRM = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
let chN = 0;
const chEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// The drawn stand-in: a half-body anime-style barista. o.bg = round backdrop, o.std = standalone file (xmlns + size, for the brag card canvas).
function chSVG(g, t, o) {
  o = o || {}; const G2 = CH_G[g] || CH_G.f, L = CH_LOOKS[t] || CH_LOOKS[0], id = 'ch' + (++chN), sk = G2.skin, sk2 = G2.skin2, hr = G2.hair, hr2 = G2.hair2;
  const p = [];
  p.push(`<defs><radialGradient id="${id}b" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="${L.bg[0]}"/><stop offset="1" stop-color="${L.bg[1]}"/></radialGradient>
    <radialGradient id="${id}w" cx="50%" cy="48%" r="50%"><stop offset="0" stop-color="#fff6c8" stop-opacity="${L.glow || 0}"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a160c"/><stop offset="1" stop-color="${g === 'f' ? '#8a5a34' : '#6a4228'}"/></linearGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hr2}"/><stop offset=".55" stop-color="${hr}"/></linearGradient>
    <clipPath id="${id}c"><circle cx="100" cy="100" r="100"/></clipPath></defs>`);
  p.push(`<g clip-path="url(#${id}c)">`);
  if (o.bg !== false) p.push(`<circle cx="100" cy="100" r="100" fill="url(#${id}b)"/>`);
  if (L.glow) p.push(`<circle cx="100" cy="100" r="96" fill="url(#${id}w)"/>`);
  // ponytail behind the head
  if (g === 'f') p.push(`<path d="M116 44c34-8 52 22 44 58-5 24 4 38-8 50-11-22-14-50-24-78z" fill="url(#${id}h)"/>`);
  // neck and body
  p.push(`<path d="M88 112h24v36H88z" fill="${sk2}"/>`);
  const body = L.jacket || L.shirt;
  p.push(`<path d="M16 200c2-38 34-54 84-56 50 2 82 18 84 56z" fill="${body}"/>`);
  p.push(`<path d="M16 200c2-38 34-54 84-56" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`);
  if (!L.jacket) p.push(`<path d="M84 145q16 16 32 0" fill="${sk2}" stroke="rgba(0,0,0,.15)" stroke-width="1.5"/>`);
  if (L.towel) p.push(`<path d="M34 162c10-10 24-13 32-9l-5 26c-8-5-18-4-27 1z" fill="#f2ede3"/><path d="M38 166l25-6M36 172l25-6" stroke="#5a86b8" stroke-width="2.4"/>`);
  if (L.apron) {
    p.push(`<path d="M72 156L88 140M128 156L112 140" stroke="${L.strap}" stroke-width="5" stroke-linecap="round"/>`);
    p.push(`<path d="M70 155h60l7 45H63z" fill="${L.apron}"/><path d="M70 155h60" stroke="rgba(0,0,0,.2)" stroke-width="2"/>`);
    if (t === 2) p.push(`<path d="M70 158l60 40M130 158l-60 40" stroke="${L.strap}" stroke-width="4" opacity=".7"/>`);
    if (L.rivets) p.push(`<circle cx="74" cy="160" r="2.6" fill="${L.acc}"/><circle cx="126" cy="160" r="2.6" fill="${L.acc}"/><path d="M70 182h62" stroke="#d6a35c" stroke-width="1.4" stroke-dasharray="3 3"/>`);
    if (t === 0) p.push(`<rect x="110" y="164" width="16" height="10" rx="1.5" fill="#fffdf6" transform="rotate(-6 118 169)"/><path d="M113 168h10M113 171h7" stroke="#c9b39a" stroke-width="1"/>`);
    if (t === 1) p.push(`<rect x="86" y="174" width="26" height="16" rx="2" fill="rgba(0,0,0,.18)"/><path d="M106 166v12" stroke="#f7efe2" stroke-width="2.4" stroke-linecap="round"/>`);
    if (t >= 1) p.push(`<ellipse cx="80" cy="166" rx="4" ry="5.2" fill="#8a5232" transform="rotate(-20 80 166)"/><path d="M78 162c2 3 2 6 4 8" stroke="#3a2116" stroke-width="1" fill="none"/>`);
    if (t === 3) p.push(`<circle cx="120" cy="168" r="4.6" fill="#e8eef2" stroke="#2aa392" stroke-width="1.6"/>`);
  }
  if (L.vest) {
    p.push(`<path d="M28 200c2-30 24-46 58-52l10 52zM172 200c-2-30-24-46-58-52l-10 52z" fill="${L.vest}"/>`);
    p.push(g === 'm' ? `<path d="M96 146h8l3 6-4 36-3 4-3-4-4-36z" fill="${L.acc}"/>` : `<path d="M88 148q12 10 24 0l-4 10q-8 5-16 0z" fill="${L.acc}"/><circle cx="100" cy="158" r="4" fill="${L.acc}"/>`);
    if (L.badge) p.push(`<rect x="120" y="166" width="22" height="9" rx="3" fill="#f2c95a" stroke="#a8781e" stroke-width="1"/>`);
    p.push(`<circle cx="98" cy="178" r="1.8" fill="#e9dcc8"/><circle cx="98" cy="190" r="1.8" fill="#e9dcc8"/>`);
  }
  if (L.jacket) {
    p.push(`<path d="M84 146l16 18 16-18" fill="none" stroke="${L.trim}" stroke-width="2.6"/><path d="M112 162v38" stroke="${L.trim}" stroke-width="2.4"/>`);
    p.push(`<circle cx="120" cy="172" r="2.4" fill="${L.trim}"/><circle cx="120" cy="186" r="2.4" fill="${L.trim}"/><circle cx="130" cy="172" r="2.4" fill="${L.trim}"/><circle cx="130" cy="186" r="2.4" fill="${L.trim}"/>`);
    p.push(`<path d="M26 196c6-14 16-26 30-30M174 196c-6-14-16-26-30-30" fill="none" stroke="${L.trim}" stroke-width="2" opacity=".8"/>`);
    p.push(`<ellipse cx="74" cy="166" rx="4" ry="5.2" fill="${L.trim}" transform="rotate(-20 74 166)"/>`);
    if (t === 6) p.push(`<path d="M44 186c8-6 10-14 6-20M156 186c-8-6-10-14-6-20" fill="none" stroke="${L.trim}" stroke-width="1.6"/>`);
  }
  if (L.medal) p.push(`<path d="M88 146l12 26 12-26" fill="none" stroke="#c0392b" stroke-width="5"/><circle cx="100" cy="178" r="8" fill="#f2c95a" stroke="#b07d1e" stroke-width="2"/><path d="M100 173l1.6 3.4 3.7.5-2.7 2.5.7 3.6-3.3-1.8-3.3 1.8.7-3.6-2.7-2.5 3.7-.5z" fill="#fff3c8"/>`);
  // held item, low on the right, with a hand under it
  const hx = 148, hy = 182;
  p.push(`<ellipse cx="${hx - 2}" cy="${hy + 12}" rx="12" ry="8" fill="${sk}"/>`);
  if (L.hold === 'paper') p.push(`<path d="M${hx - 9} ${hy - 14}h18l-3 26h-12z" fill="#fffdf6" stroke="#d8ccb8" stroke-width="1"/><path d="M${hx - 8} ${hy - 6}h16l-1 8h-14z" fill="#b07a4c"/><rect x="${hx - 10}" y="${hy - 17}" width="20" height="4" rx="2" fill="#e9e1d2"/>`);
  else if (L.hold === 'pitcher' || L.hold === 'gold') { const m = L.hold === 'gold' ? ['#f6d26a', '#c9921e'] : ['#e4e9ec', '#9aa6ad'];
    p.push(`<path d="M${hx - 10} ${hy - 12}h16l3 24h-22z" fill="${m[0]}" stroke="${m[1]}" stroke-width="1.4"/><path d="M${hx + 6} ${hy - 12}l6-4" stroke="${m[1]}" stroke-width="2.4" stroke-linecap="round"/><path d="M${hx + 8} ${hy - 4}q8 4 2 12" fill="none" stroke="${m[1]}" stroke-width="2.4"/>`); }
  else if (L.hold === 'porta') p.push(`<circle cx="${hx}" cy="${hy - 2}" r="10" fill="#c3ccd2" stroke="#78848b" stroke-width="1.6"/><circle cx="${hx}" cy="${hy - 2}" r="6" fill="#3a2116"/><path d="M${hx - 10} ${hy + 2}l-22 10" stroke="#2b2522" stroke-width="6" stroke-linecap="round"/>`);
  else { // a cup of latte art: heart, tulip or rosetta (gold rim on the master's cup)
    const rim = L.hold === 'rosetta' ? '#e8b84a' : '#e9e1d2';
    p.push(`<path d="M${hx - 13} ${hy - 8}h26c0 12-6 18-13 18s-13-6-13-18z" fill="#fffdf6" stroke="#d8ccb8" stroke-width="1"/><ellipse cx="${hx}" cy="${hy - 8}" rx="13" ry="5" fill="${rim}"/><ellipse cx="${hx}" cy="${hy - 8}" rx="11" ry="3.8" fill="#9a5f36"/>`);
    if (L.hold === 'heart') p.push(`<path d="M${hx} ${hy - 5.5}c-5-2.6-5-6 -2.3-6.2c1.2 0 2 .7 2.3 1.6c.3-.9 1.1-1.6 2.3-1.6c2.7.2 2.7 3.6-2.3 6.2z" fill="#f7ecdc"/>`);
    else if (L.hold === 'tulip') p.push(`<ellipse cx="${hx}" cy="${hy - 10}" rx="3.4" ry="1.4" fill="#f7ecdc"/><ellipse cx="${hx}" cy="${hy - 7.6}" rx="4.6" ry="1.5" fill="#f7ecdc"/><path d="M${hx} ${hy - 11}v6" stroke="#f7ecdc" stroke-width=".8"/>`);
    else p.push(`<path d="M${hx - 7} ${hy - 8}h14" stroke="#f7ecdc" stroke-width="2.6" stroke-dasharray="1.6 1"/><path d="M${hx - 8} ${hy - 8}h17" stroke="#f7ecdc" stroke-width=".7"/>`);
  }
  // head
  p.push(`<ellipse cx="66" cy="90" rx="5" ry="8" fill="${sk2}"/><ellipse cx="134" cy="90" rx="5" ry="8" fill="${sk2}"/>`);
  p.push(`<path d="M66 80c0-28 16-36 34-36s34 8 34 36c0 24-14 44-34 46-20-2-34-22-34-46z" fill="${sk}"/>`);
  p.push(`<path d="M72 112c8 10 18 14 28 14" fill="none" stroke="${sk2}" stroke-width="2" opacity=".6"/>`);
  // eyes: big anime eyes, both open
  for (const ex of [86, 114]) {
    p.push(`<ellipse cx="${ex}" cy="93" rx="8.2" ry="9.4" fill="#fff"/><ellipse cx="${ex}" cy="94" rx="6.4" ry="7.8" fill="url(#${id}i)"/><ellipse cx="${ex}" cy="95" rx="3.2" ry="4.2" fill="#1a0c06"/>`);
    p.push(`<circle cx="${ex + 2.4}" cy="90.4" r="2.4" fill="#fff"/><circle cx="${ex - 2.4}" cy="98" r="1.2" fill="#fff" opacity=".85"/>`);
    p.push(`<path d="M${ex - 9.5} ${g === 'f' ? 87 : 88}q9.5-8 19 0" fill="none" stroke="#1a0c06" stroke-width="${g === 'f' ? 3 : 2.6}" stroke-linecap="round"/>`);
    if (g === 'f') p.push(`<path d="M${ex + (ex < 100 ? -9 : 9)} 87l${ex < 100 ? -3.5 : 3.5} -3" stroke="#1a0c06" stroke-width="2" stroke-linecap="round"/>`);
    p.push(`<path d="M${ex - 7} ${g === 'f' ? 77 : 76}q7 ${g === 'f' ? -4 : -3} 14 0" fill="none" stroke="${hr}" stroke-width="${g === 'f' ? 2 : 3}" stroke-linecap="round"/>`);
  }
  p.push(`<path d="M100 101l-1.6 4.4h2.4" fill="none" stroke="${sk2}" stroke-width="1.6" stroke-linecap="round"/>`);
  p.push(g === 'f' ? `<path d="M92 111q8 7 16 0q-8 3-16 0z" fill="#c24a4a" stroke="#7a2a22" stroke-width="1.2" stroke-linejoin="round"/>` : `<path d="M91 111q9 7 18 0" fill="none" stroke="#5a2a1a" stroke-width="2.2" stroke-linecap="round"/>`);
  p.push(`<ellipse cx="78" cy="105" rx="6" ry="3.2" fill="#ff8a8a" opacity="${g === 'f' ? 0.35 : 0.18}"/><ellipse cx="122" cy="105" rx="6" ry="3.2" fill="#ff8a8a" opacity="${g === 'f' ? 0.35 : 0.18}"/>`);
  // hair on top
  if (g === 'f') {
    p.push(`<path d="M64 86c-4-38 18-52 38-52 24 0 42 16 36 52-6-18-18-28-38-28-16 0-28 8-36 28z" fill="url(#${id}h)"/>`);
    p.push(`<path d="M66 80c6-26 32-36 60-26-16 2-28 14-34 32-6-12-16-12-26-6z" fill="${hr}"/>`);
    p.push(`<path d="M66 82c-4 18-2 30 2 38 2-16 2-26 4-36zM134 82c4 18 2 30-2 38-2-16-2-26-4-36z" fill="${hr}"/>`);
    p.push(`<path d="M80 50c10-8 26-10 40-4" fill="none" stroke="${hr2}" stroke-width="3" stroke-linecap="round" opacity=".9"/>`);
    p.push(`<circle cx="124" cy="46" r="5" fill="${t >= 4 ? '#f2c95a' : L.acc}" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`);
    if (t >= 1) p.push(`<rect x="74" y="64" width="12" height="4" rx="2" fill="${t >= 4 ? '#f2c95a' : '#f7efe2'}" transform="rotate(-28 80 66)"/>`);
  } else {
    p.push(`<path d="M64 88c-6-38 16-56 38-56 26 0 44 18 34 56-2-12-6-20-12-26l-6 9-8-11-10 11-8-11-8 11-8-7c-6 6-10 14-12 24z" fill="url(#${id}h)"/>`);
    p.push(`<path d="M78 46c12-8 30-8 42 0" fill="none" stroke="${hr2}" stroke-width="3" stroke-linecap="round" opacity=".9"/>`);
    p.push(`<path d="M64 84v12M136 84v12" stroke="${hr}" stroke-width="4" stroke-linecap="round"/>`);
  }
  if (L.sparks) for (const [sx, sy, r] of [[168, 40, 9], [28, 48, 7], [176, 120, 6], [22, 128, 5], [150, 18, 4], [44, 22, 5]].slice(0, L.sparks)) p.push(`<path d="M${sx} ${sy - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z" fill="#fffbe0"/>`);
  p.push('</g>');
  const head = o.std ? `<svg xmlns="http://www.w3.org/2000/svg" width="${o.std}" height="${o.std}" viewBox="0 0 200 200">` : `<svg class="chSvg" viewBox="0 0 200 200" aria-hidden="true">`;
  return head + p.join('') + '</svg>';
}
// The picture for a look: Dijae's art when it is in CH_PICS, the drawn stand-in otherwise (and if the file fails to load).
function chPic(g, t, alt) {
  const u = chPicUrl(g, t), a = chEsc(alt || `${CH_G[g] ? CH_G[g].word : ''} barista, ${rankName(RANKS[t] ? RANKS[t][0] : 1)}`);
  if (!u) return `<span class="chPic" role="img" aria-label="${a}">${chSVG(g, t)}</span>`;
  return `<span class="chPic" role="img" aria-label="${a}"><img src="${u}" alt="" onerror="this.parentNode.innerHTML=this.parentNode.dataset.svg||''" decoding="async"></span>`.replace('class="chPic"', `class="chPic" data-svg="${chEsc(chSVG(g, t))}"`);
}
// A canvas copy for the brag card. Calls back when ready; returns the cached canvas (or null while loading / if the browser blocks it).
const CH_CV = {};
function chCanvas(g, t, cb) {
  const k = g + t; if (CH_CV[k] !== undefined) return CH_CV[k] || null;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  CH_CV[k] = null; const im = new Image(), u = chPicUrl(g, t);
  const fin = ok => { let c = null; if (ok) { try { c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); if (!x) c = null; else { x.drawImage(im, 0, 0, 512, 512); x.getImageData(0, 0, 1, 1); } } catch (e) { c = null; } }
    CH_CV[k] = c || false; if (c && cb) cb(); };
  im.onload = () => fin(true); im.onerror = () => { if (u && im.src.indexOf('data:') !== 0) { im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chSVG(g, t, { std: 512 })); } else fin(false); };
  im.src = u || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chSVG(g, t, { std: 512 }));
  return null;
}
// The welcome line: a recorded file if one is set, else the phone's own speech voice. Quiet when the game is muted.
function chSay(text) {
  if (S.settings.muted) return;
  try {
    if (CH_VOICE_FILE) { const a = new Audio(CH_VOICE_FILE); a.volume = Math.min(1, (S.settings.sfx == null ? 0.85 : S.settings.sfx) + 0.15); const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); return; }
    const ss = window.speechSynthesis; if (!ss || typeof SpeechSynthesisUtterance === 'undefined') return;
    ss.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.98; u.pitch = 1.05; u.volume = Math.min(1, (S.settings.sfx == null ? 0.85 : S.settings.sfx) + 0.15);
    const vs = (ss.getVoices && ss.getVoices()) || [], pref = ['Samantha', 'Google US English', 'Karen', 'Moira', 'Microsoft Aria', 'Microsoft Jenny', 'Tessa'];
    const v = pref.map(n => vs.find(x => x.name && x.name.indexOf(n) >= 0)).find(Boolean) || vs.find(x => /^en(-|_)/i.test(x.lang || ''));
    if (v) u.voice = v; ss.speak(u);
  } catch (e) {}
}
const CHR = { g: null };
function chClose() { const o = $('chOv'); if (o) o.remove(); document.body.classList.remove('chOn'); try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
function chOverlay(html) {
  let o = $('chOv'); if (!o) { o = document.createElement('div'); o.id = 'chOv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'chTitle'); document.body.appendChild(o); }
  o.className = 'chOv' + (chRM() ? ' rm' : ''); o.innerHTML = `<div class="chBox">${html}</div>`; document.body.classList.add('chOn'); o.scrollTop = 0; return o;
}
// mode: 'new' (first run, no skip), 'ask' (existing player, once, with Not now), 'edit' (from Me > Your barista)
function charSetup(mode) {
  mode = mode || 'edit'; CHR.mode = mode; CHR.g = S.char ? S.char.g : null;
  const t = chTier(S.lvl), rk = rankName(S.lvl), nm = (S.settings.name || '').trim();
  const head = mode === 'new' ? '<p class="chK">WELCOME TO BARISTA CITY</p><h2 id="chTitle">Who\u2019s behind the bar?</h2><p class="chSub">Pick your barista. Your look gets better every time you reach a new barista level.</p>'
    : mode === 'ask' ? '<p class="chK">NEW IN BARISTA CITY</p><h2 id="chTitle">Meet your barista</h2><p class="chSub">Pick a female or male barista. You\u2019ll see them on your level card and your brag card, dressed for your level.</p>'
    : '<p class="chK">YOUR BARISTA</p><h2 id="chTitle">Change your barista</h2><p class="chSub">Switch between female and male, or change the name. Your level and progress stay the same.</p>';
  const o = chOverlay(`${head}
    <div class="chCards" role="radiogroup" aria-label="Your barista">${['f', 'm'].map(g => `<button class="chCard${CHR.g === g ? ' on' : ''}" data-chg="${g}" role="radio" aria-checked="${CHR.g === g}">${chPic(g, t)}<b>${CH_G[g].word}</b><small>${rk}</small></button>`).join('')}</div>
    <label class="chLbl" for="chName">Barista name <small>optional</small></label>
    <input id="chName" class="chIn" maxlength="24" autocomplete="off" value="${chEsc(nm)}" placeholder="${chEsc(rk)}">
    <p class="chHelp">Leave it empty and you go by your level: <b>${rk}</b>.</p>
    <button type="button" class="big chGo${CHR.g ? '' : ' off'}" id="chGo" aria-disabled="${CHR.g ? 'false' : 'true'}">${mode === 'edit' ? 'Save my barista' : 'Create my barista'}</button>
    ${mode === 'ask' ? '<button class="ghost wide chLater" id="chLater">Not now</button>' : mode === 'edit' ? '<button class="ghost wide chLater" id="chLater">Cancel</button>' : ''}
    <p class="chFine" id="chPickTip">${CHR.g ? '' : 'Tap female or male to choose.'}</p>`);
  // Look everything up inside this overlay: another screen (a friend's challenge sheet) can hold an element with the same id,
  // and $() would then find that one. The button is never truly disabled, so a tap always lands, also in in-app browsers.
  const q = sel => o.querySelector(sel), go = q('#chGo'), tip = q('#chPickTip'), cards = o.querySelectorAll('[data-chg]');
  const pick = b => {
    CHR.g = b.dataset.chg; cards.forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    go.classList.remove('off'); go.setAttribute('aria-disabled', 'false'); tip.textContent = ''; try { SFX.play('pop'); } catch (e) {}
  };
  cards.forEach(b => b.onclick = () => pick(b));
  go.onclick = () => {
    if (!CHR.g) { tip.textContent = 'Tap female or male first, then Create.'; const c = q('.chCards'); if (c) { c.classList.remove('chNudge'); void c.offsetWidth; c.classList.add('chNudge'); } return; }
    const nameIn = q('#chName'), v = ((nameIn && nameIn.value) || '').trim().slice(0, 24), had = !!S.char;
    if (v !== (S.settings.name || '')) { S.settings.name = v; try { bcStatsSync(); } catch (e) {} }
    S.char = Object.assign({ items: {} }, S.char || {}, { g: CHR.g, at: S.char && S.char.at || new Date().toISOString().slice(0, 10), seen: t });
    save();
    charReveal(mode === 'edit' && had ? 'edit' : mode);
  };
  if (q('#chLater')) q('#chLater').onclick = () => { if (mode === 'ask') { S.charAsk = 1; save(); } chClose(); };
}
// The glowing reveal: a silhouette in a spotlight, a ring of light, a flash, then the barista in full color with glitter.
// kind: 'new' | 'ask' | 'edit' | 'up' (a new look after reaching a new barista level)
function charReveal(kind) {
  if (!S.char) return;
  const t = chTier(S.lvl), g = S.char.g, nm = chName(), rk = rankName(S.lvl), L = CH_LOOKS[t], tut = !S.tutDone;
  S.char.seen = t; save();
  const sp = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, r = 0.38 + (i % 3) * 0.08;
    return `<i class="chSp" style="left:${(50 + Math.cos(a) * r * 100).toFixed(1)}%;top:${(50 + Math.sin(a) * r * 100).toFixed(1)}%;animation-delay:${(1.5 + (i % 6) * 0.22).toFixed(2)}s;--s:${(0.6 + (i % 4) * 0.25).toFixed(2)}"></i>`; }).join('');
  const msg = kind === 'up' ? `New look unlocked! You\u2019re now a ${rk}. ${L.note}.`
    : kind === 'edit' ? `Looking sharp, ${chEsc(nm)}. Your barista is saved.`
    : tut ? `Welcome to Barista City, ${chEsc(nm)}! Start your journey with the tutorial, or try our recipes to learn.`
    : `Welcome to Barista City, ${chEsc(nm)}! Your café is waiting. Open it, or try our recipes to learn something new.`;
  const say = kind === 'up' ? `Congratulations, ${nm}! You're now a ${rk}.` : kind === 'edit' ? `Looking sharp, ${nm}!`
    : tut ? `Welcome to Barista City, ${nm}! Start your journey with the tutorial, or try our recipes to learn.` : `Welcome to Barista City, ${nm}! Your café is waiting.`;
  const btns = kind === 'up' || kind === 'edit' ? '<button class="big" id="chDone">Nice!</button>'
    : tut ? '<button class="big" id="chTut">Start the tutorial</button><button class="big warm" id="chRec">Try the recipes</button><button class="ghost wide chLater" id="chLook">Look around first</button>'
    : '<button class="big" id="chOpen">Open the café</button><button class="big warm" id="chRec">Try the recipes</button><button class="ghost wide chLater" id="chDone">Back to the menu</button>';
  chOverlay(`<div class="chReveal${kind === 'up' ? ' up' : ''}">
      <div class="chStage"><i class="chRays"></i><i class="chRing"></i><i class="chFlash"></i><span class="chFig">${chPic(g, t, `Your barista: ${nm}, ${rk}`)}</span>${sp}</div>
      <div class="chTxt"><p class="chK">${kind === 'up' ? 'NEW LOOK' : 'YOUR BARISTA'}</p><h2 id="chTitle">${chEsc(nm)}</h2><span class="chRank">${rk} · Level ${S.lvl}</span>
      <p class="chWel">${msg}</p></div>
      <div class="chBtns">${btns}</div></div>`);
  try { SFX.play('sparkle'); setTimeout(() => { try { SFX.play(kind === 'up' ? 'unlock' : 'chest'); } catch (e) {} }, chRM() ? 0 : 1350); } catch (e) {}
  chSay(say);
  const go = f => () => { S.welcomed = true; save(); chClose(); f(); };
  if ($('chTut')) $('chTut').onclick = go(() => startShift());
  if ($('chOpen')) $('chOpen').onclick = go(() => startShift());
  if ($('chRec')) $('chRec').onclick = go(() => openRecipes());
  if ($('chLook')) $('chLook').onclick = go(() => {});
  if ($('chDone')) $('chDone').onclick = go(() => {});
}
// Called from openHome: first run, the one-time ask for existing players, or a new look after a level-up. Returns true if it opened.
function charCheck() {
  if ((G.running && !G.ended) || G.tutorial || $('chOv')) return !!$('chOv');
  if (!S.char) { if (!S.welcomed) { charSetup('new'); return true; } if (!S.charAsk) { charSetup('ask'); return true; } return false; }
  if (chTier(S.lvl) > (S.char.seen == null ? chTier(S.lvl) : S.char.seen)) { charReveal('up'); return true; }
  return false;
}
// The round portrait used on the level card (meBlock), with the level number on a chip.
function chBadge() {
  if (!S.char) return '';
  return `<span class="meAv chAv">${chPic(S.char.g, chTier(S.lvl), `Your barista: ${chName()}`)}<b class="chLv">${S.lvl}</b></span>`;
}
