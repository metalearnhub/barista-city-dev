// ---------------- Brag: a shareable achievement card and friend challenges ----------------
const BRAG_ARTS = ['heart', 'tulip', 'rosetta'];
const bragEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function bragStats() {
  const st = S.stats, ab = st.artBest || {}, fav = Object.entries(st.drinks || {}).sort((a, b) => b[1] - a[1])[0];
  return { name: (S.settings.name || '').trim() || (S.char ? rankName(S.lvl) : 'A Barista City barista'), g: S.char ? S.char.g : null, lvl: S.lvl, rank: rankName(S.lvl), rep: S.rep, served: st.served || 0, five: st.five || 0, streak: st.bestStreak || 0,
    combo: st.bestCombo || 0, shots: st.perfectShots || 0, quests: st.quests || 0, shifts: st.shifts || 0, menu: Object.keys(st.drinks || {}).length,
    fav: fav && DRINK[fav[0]] ? DRINK[fav[0]].name : null, art: Object.fromEntries(BRAG_ARTS.map(k => [k, ab[k] ? Math.round(ab[k].s * 100) : 0])), artSp: ab };
}
// "+" marks a number filled from an old save: the real count is at least this.
function bragAtLeast(v, k) { const e = (S.stats.est || {})[k]; if (!e) return v || 0; if (k === 'streak' && v > e) return v; return (v || 0) + '+'; }
function bragBadges(b) {
  const L = [];
  if (b.lvl >= 21) L.push('Coffee legend'); else if (b.lvl >= 18) L.push('Master barista');
  { const jb = typeof jnBadge === 'function' ? jnBadge() : ''; if (jb) L.push(jb); }
  if (BRAG_ARTS.every(k => b.art[k] >= 80)) L.push('Latte artist');
  if (b.art.rosetta >= 95) L.push('Rosetta pro'); if (b.art.heart >= 100) L.push('Perfect heart');
  if (b.streak >= 10) L.push(`${b.streak} five-stars in a row`); else if (b.streak >= 5) L.push('Five-star streak');
  if (b.combo >= 5) L.push(`Combo ×${b.combo}`);
  if (b.served >= 500) L.push('500 drinks'); else if (b.served >= 100) L.push('100 drinks'); else if (b.served >= 25) L.push('25 drinks');
  if (b.shots >= 50) L.push('Shot master'); else if (b.shots >= 10) L.push('Dialed in');
  if (b.menu >= 12) L.push('Menu explorer');
  if ((S.stats.cleanShifts || 0) >= 3) L.push('No walkouts');
  if (b.quests >= 20) L.push('Quest hunter');
  if (!L.length) L.push('New on the bar');
  return L.slice(0, 6);
}
// a short code a friend can open: the stats to beat
function bragCode(b) {
  const o = { n: b.name.slice(0, 24), l: b.lvl, s: b.served, f: b.five, k: b.streak, c: b.combo, p: b.shots, h: b.art.heart, t: b.art.tulip, r: b.art.rosetta };
  return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function bragDecode(code) {
  try { const o = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/'))))); const n = v => Math.max(0, Math.min(99999, Math.round(+v || 0)));
    return { name: String(o.n || 'A barista').slice(0, 24), lvl: Math.min(99, n(o.l)), served: n(o.s), five: n(o.f), streak: n(o.k), combo: n(o.c), shots: n(o.p), art: { heart: Math.min(100, n(o.h)), tulip: Math.min(100, n(o.t)), rosetta: Math.min(100, n(o.r)) } };
  } catch (e) { return null; }
}
const bragLink = b => BC_GET + '?c=' + bragCode(b);
let bragLogo = null;
function bragLogoImg() { if (!bragLogo && typeof Image !== 'undefined') { bragLogo = new Image(); bragLogo.src = 'icons/icon-512.png'; } return bragLogo; }
// pictures of the player's own gear for the card (machine, grinder, pitcher), loaded once per tier
const bragGearPics = {};
const BRAG_GEAR = ['machine', 'grinder', 'pitcher'];
function bragGearImg(id, onload) {
  const t = tier(id), key = id + t; if (bragGearPics[key]) return bragGearPics[key];
  if (typeof Image === 'undefined' || typeof GA === 'undefined') return null;
  const defs = GA_DEFS.match(/<defs>[\s\S]*<\/defs>/)[0];
  const svg = GA[id](t).replace('<svg viewBox="0 0 240 180" role="img">', `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 240 180" color="#3a2116">${defs}`);
  const im = new Image(); im.onload = () => onload && onload(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); bragGearPics[key] = im; return im;
}
function bragStar(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.3 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function bragRR(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const BRAG_STD = { heart: { kind: 'heart', size: 0.56 }, tulip: { kind: 'tulip', size: 0.55, layers: 3 }, rosetta: { kind: 'rosetta', size: 0.42, leaves: 11 } };
function bragCup(x, cx, cy, R, k, b) {
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(cx, cy, R * 1.28, 0, 7); x.fill();
  x.fillStyle = '#fbf8f2'; x.beginPath(); x.arc(cx, cy, R * 1.1, 0, 7); x.fill();
  x.beginPath(); x.ellipse(cx + R * 1.2, cy, R * 0.15, R * 0.3, 0, 0, 7); x.fill();   // served: handle on the right
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
  const cg = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); cg.addColorStop(0, '#8e5530'); cg.addColorStop(0.75, '#a46a3c'); cg.addColorStop(1, '#c49a6c'); x.fillStyle = cg; x.fillRect(cx - R, cy - R, R * 2, R * 2);
  const B = b.artSp && b.artSp[k];
  if (B) artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0 }, B.sp, { rot: (B.sp.rot || 0) - Math.PI / 2 }), 1);   // shown upright, as served
  else artPaint(x, { w: 0, h: 0, R, cx, cy }, Object.assign({ cx: 0, cy: 0, pull: true, rot: 0 }, BRAG_STD[k]), 0.26);   // not poured yet: the standard art, faint
  x.restore();
}
function bragCard(b, story) {
  const W = 1080, H = story ? 1920 : 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); if (!x) return c;
  const F = (w, s) => `${w} ${s}px 'Baloo 2', 'Nunito', system-ui, sans-serif`, B = (w, s) => `${w} ${s}px 'Nunito', system-ui, sans-serif`;
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#4a2a19'); bg.addColorStop(0.55, '#26150d'); bg.addColorStop(1, '#120a06'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // crema rings
  for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(201,138,75,${0.12 - i * 0.025})`; x.lineWidth = 28; x.beginPath(); x.arc(W * 0.86, story ? 260 : 150, 170 + i * 70, 0, 7); x.stroke(); }
  x.textAlign = 'left';
  // logo
  const lg = bragLogoImg(), top = story ? 120 : 56;
  if (lg && lg.complete && lg.naturalWidth) { x.save(); bragRR(x, 70, top, 120, 120, 28); x.clip(); x.drawImage(lg, 70, top, 120, 120); x.restore(); }
  x.fillStyle = '#fff6e6'; x.font = F(800, 64); x.fillText('BARISTA CITY', 214, top + 72);
  x.fillStyle = '#f2c28a'; x.font = B(800, 30); x.fillText(BC_PUB_VER + ' · café game', 216, top + 112);
  // your barista: the character portrait on the right, beside the name (when the player made one)
  const chc = b.g && typeof chCanvas === 'function' ? chCanvas(b.g, chTier(b.lvl), bragCard.onPic) : null;
  let nameW = W - 140;
  if (chc) { const R = story ? 140 : 118, cx = W - (story ? 210 : 190), cy = top + (story ? 160 : 195);
    const gl = x.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.35); gl.addColorStop(0, 'rgba(242,194,138,.45)'); gl.addColorStop(1, 'rgba(242,194,138,0)'); x.fillStyle = gl; x.beginPath(); x.arc(cx, cy, R * 1.35, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.drawImage(chc, cx - R, cy - R, R * 2, R * 2); x.restore();
    x.lineWidth = story ? 10 : 8; x.strokeStyle = '#f2b632'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
    nameW = cx - R - 24 - 70; }
  // name and rank
  let y = top + (story ? 330 : 215);
  x.fillStyle = '#c9b39a'; x.font = B(700, story ? 34 : 26); x.fillText('BARISTA', 70, y - (story ? 100 : 74));
  x.fillStyle = '#fff6e6'; x.font = F(800, story ? 96 : 76); let nm = b.name; while (x.measureText(nm).width > nameW && nm.length > 4) nm = nm.slice(0, -2) + '…'; x.fillText(nm, 70, y);
  y += story ? 80 : 62;
  const rk = `${b.rank} · Level ${b.lvl}`; x.font = F(800, story ? 46 : 38); const rw = x.measureText(rk).width + 48;
  x.fillStyle = '#2aa392'; bragRR(x, 70, y - (story ? 44 : 38), rw, story ? 64 : 54, 32); x.fill(); x.fillStyle = '#fff'; x.fillText(rk, 94, y + (story ? 6 : 4));
  x.fillStyle = '#ffc44d'; x.font = F(800, story ? 46 : 38); x.fillText('★ ' + b.rep.toFixed(1), 70 + rw + 24, y + (story ? 6 : 4));
  // stats grid
  const stats = [[b.served, 'drinks served'], [b.five, 'five-star drinks'], [bragAtLeast(b.streak, 'streak'), 'best 5★ streak'], [b.combo ? '×' + b.combo : '–', 'best combo'], [bragAtLeast(b.shots, 'shots'), 'perfect shots'], [bragAtLeast(b.quests, 'quests'), 'quests done']];
  y += story ? 70 : 52; const cols = 3, gw = (W - 140 - 2 * 24) / cols, gh = story ? 132 : 112;
  stats.forEach(([v, l], i) => { const gx = 70 + (i % cols) * (gw + 24), gy = y + Math.floor(i / cols) * (gh + 22);
    x.fillStyle = 'rgba(255,246,230,0.07)'; bragRR(x, gx, gy, gw, gh, 26); x.fill(); x.strokeStyle = 'rgba(242,194,138,0.25)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#fff6e6'; x.font = F(800, story ? 62 : 50); x.fillText(String(v), gx + 26, gy + (story ? 68 : 62)); x.fillStyle = '#c9b39a'; x.font = B(700, story ? 28 : 24); x.fillText(l, gx + 26, gy + gh - (story ? 20 : 22)); });
  y += 2 * gh + 22 + (story ? 80 : 40);
  // latte art
  x.fillStyle = '#f2c28a'; x.font = B(800, story ? 32 : 26); x.fillText(BRAG_ARTS.some(k => b.art[k]) || !S.stats.bestArt ? 'BEST LATTE ART' : `BEST LATTE ART · BEST POUR ${Math.round(S.stats.bestArt * 100)}%`, 70, y); y += story ? 40 : 20;
  const R = story ? 84 : 64, cw = (W - 140) / 3;
  BRAG_ARTS.forEach((k, i) => { const cx = 70 + cw * i + cw / 2 - R * 0.12, cy = y + R * 1.35; bragCup(x, cx, cy, R, k, b);
    x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = F(800, story ? 42 : 32); x.font = F(800, story ? 42 : 30); x.fillText(b.art[k] ? `${LATTE_ART[k].name} ${b.art[k]}%` : LATTE_ART[k].name, cx + R * 0.12, cy + R * 1.28 + (story ? 58 : 38));
    if (!b.art[k]) { x.fillStyle = 'rgba(242,194,138,0.85)'; x.font = F(700, story ? 26 : 19); x.fillText('Not poured yet', cx + R * 0.12, cy + R * 1.28 + (story ? 92 : 60)); }
    x.textAlign = 'left'; });
  y += R * 2.7 + (story ? 100 : 70) + (BRAG_ARTS.every(k => b.art[k]) ? 0 : (story ? 30 : 22));
  // my bar: the player's own gear, with a shine on upgraded pieces (story card)
  if (story) {
    y += 12; x.fillStyle = '#f2c28a'; x.font = B(800, 32); x.fillText('MY BAR', 70, y); y += 20;
    const tw = (W - 140 - 2 * 24) / 3, th = Math.max(130, Math.min(tw * 0.62, H - 225 - y - 60 - 84));
    BRAG_GEAR.forEach((id, i) => { const gx = 70 + i * (tw + 24), t = tier(id), n = GEAR_BY[id].tiers.length, im = bragGearImg(id);
      const pg = x.createLinearGradient(0, y, 0, y + th); pg.addColorStop(0, '#f6f0e6'); pg.addColorStop(1, '#e3d7c4'); x.fillStyle = pg; bragRR(x, gx, y, tw, th, 22); x.fill();
      x.save(); bragRR(x, gx, y, tw, th, 22); x.clip();
      if (im && im.complete && im.naturalWidth) { const ih = th * 1.12, iw = ih / 0.75; x.drawImage(im, gx + (tw - iw) / 2, y - th * 0.08, iw, ih); }
      if (t > 0) { const sg = x.createLinearGradient(gx, y, gx + tw, y + th); sg.addColorStop(0.35, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,250,225,${t === n - 1 ? 0.55 : 0.32})`); sg.addColorStop(0.65, 'rgba(255,255,255,0)'); x.fillStyle = sg; x.fillRect(gx, y, tw, th); }
      x.restore();
      if (t === n - 1 && t > 0) { x.fillStyle = '#fffbe8'; bragStar(x, gx + tw - 30, y + 28, 14); bragStar(x, gx + 34, y + th - 34, 10); bragStar(x, gx + tw * 0.6, y + 18, 8);
        x.font = B(800, 20); const lw = x.measureText('TOP TIER').width + 22; const lg2 = x.createLinearGradient(0, y + 10, 0, y + 40); lg2.addColorStop(0, '#ffe08a'); lg2.addColorStop(1, '#c98a2b'); x.fillStyle = lg2; bragRR(x, gx + 12, y + 12, lw, 30, 15); x.fill(); x.fillStyle = '#3a2116'; x.fillText('TOP TIER', gx + 23, y + 34); }
      x.textAlign = 'center'; x.fillStyle = '#fff6e6'; x.font = F(800, 30); x.fillText(GA_LOOK[id][t][0], gx + tw / 2, y + th + 40); x.textAlign = 'left'; });
    y += th + 76;
  }
  // badges
  if (story || H - y > 150) {
    x.font = B(800, story ? 32 : 26); let bx = 70, by = y; const ph = story ? 62 : 50;
    for (const t of bragBadges(b)) { const w = x.measureText(t).width + 50; if (bx + w > W - 70) { bx = 70; by += ph + 16; } if (by + ph > H - (story ? 225 : 120)) break;
      x.fillStyle = 'rgba(201,138,75,0.22)'; bragRR(x, bx, by, w, ph, ph / 2); x.fill(); x.strokeStyle = '#c98a4b'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#ffe2b8'; x.fillText(t, bx + 25, by + ph * 0.68); bx += w + 14; }
  }
  // footer
  const fy = H - (story ? 150 : 70);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, fy - (story ? 70 : 52), W, story ? 220 : 122);
  x.fillStyle = '#fff6e6'; x.font = F(800, story ? 52 : 40); x.fillText('Can you beat me?', 70, fy);
  x.fillStyle = '#f2c28a'; x.font = B(800, story ? 30 : 26); x.fillText('Play free · ' + BC_HOME.replace(/^https?:\/\//, '').replace(/\/$/, ''), 70, fy + (story ? 52 : 40));
  return c;
}
function bragVs(ch, b) {
  const rows = [['Level', ch.lvl, b.lvl], ['Drinks served', ch.served, b.served], ['Five-star drinks', ch.five, b.five], ['Best 5★ streak', ch.streak, b.streak], ['Best combo', ch.combo, b.combo], ['Perfect shots', ch.shots, b.shots],
    ['Heart', ch.art.heart, b.art.heart], ['Tulip', ch.art.tulip, b.art.tulip], ['Rosetta', ch.art.rosetta, b.art.rosetta]];
  const won = rows.filter(r => r[2] > r[1]).length;
  return { won, total: rows.length, html: `<table class="bragVs"><tr><th></th><th>${bragEsc(ch.name)}</th><th>You</th></tr>${rows.map(([l, a, m]) => `<tr><td>${l}</td><td>${a}${/Heart|Tulip|Rosetta/.test(l) ? '%' : ''}</td><td class="${m > a ? 'win' : ''}">${m}${/Heart|Tulip|Rosetta/.test(l) ? '%' : ''}${m > a ? ' ✓' : ''}</td></tr>`).join('')}</table>` };
}
function openBrag(fmt) {
  const b = bragStats(), story = (fmt || S.settings.bragFmt || 'story') === 'story';
  const ch = S.challenge, vs = ch ? bragVs(ch, b) : null;
  openSheet(`<h2>Brag about your bar</h2>${typeof bragTopTabs === 'function' ? bragTopTabs('card') : ''}
    <p class="note">Make your achievement card, post it, and dare your friends to beat it.</p>
    <div class="bragName"><label for="bragName">Name on your card</label><input id="bragName" maxlength="24" value="${bragEsc(S.settings.name || '')}" placeholder="Your barista name"></div>
    <div class="bcTabs"><button data-bf="story" class="${story ? 'on' : ''}">Story 9:16</button><button data-bf="square" class="${story ? '' : 'on'}">Square</button></div>
    <div class="bragPrev"><img id="bragImg" alt="Your Barista City achievement card"></div>
    <div class="pair"><button class="big" id="bragShare">Share</button><button class="big warm" id="bragSave">Save image</button></div>
    <button class="big ghost bragGo" id="bragCopy">Copy challenge link</button><p class="note" id="bragTxt"></p>
    ${ch ? `<h3>Your challenge from ${bragEsc(ch.name)}</h3><p class="note">${vs.won >= vs.total ? 'You beat every stat. Brag about it!' : `You beat ${vs.won} of ${vs.total} stats so far.`}</p>${vs.html}<button class="ghost wide bragGo" id="bragDrop">Drop this challenge</button>` : ''}
    ${BRAG_ARTS.some(k => b.art[k]) ? '' : '<p class="note">Your old save kept your best pour score but not which art it was. Pour a heart, tulip and rosetta in Practice latte art to put your best ones on the card.</p>'}${(S.stats.est && Object.keys(S.stats.est).length) ? '<p class="note">A + means at least: those numbers come from what your older save kept, and they keep counting up from here.</p>' : ''}<h3>Badges</h3><div class="bragBadges">${bragBadges(b).map(t => `<span>${bragEsc(t)}</span>`).join('')}</div>`, false);
  if (typeof bragBindTop === 'function') bragBindTop();
  const draw = () => { const c = bragCard(bragStats(), story); try { $('bragImg').src = c.toDataURL('image/png'); } catch (e) {} return c; };
  bragCard.onPic = () => { if ($('bragImg')) cv = draw(); };
  let cv = draw(); const lg = bragLogoImg(); if (lg && !lg.complete) lg.onload = () => { if ($('bragImg')) cv = draw(); };
  if (story) BRAG_GEAR.forEach(id => { const im = bragGearImg(id, () => { if ($('bragImg')) cv = draw(); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('bragImg')) cv = draw(); });
  let bragT = 0;
  const bragSetName = redraw => { const v = $('bragName').value.trim().slice(0, 24); if (v !== (S.settings.name || '')) { S.settings.name = v; save(); bcStatsSync(); } if (redraw) cv = draw(); };
  $('bragName').oninput = () => { clearTimeout(bragT); bragT = setTimeout(() => bragSetName(true), 500); };
  $('bragName').onchange = $('bragName').onblur = () => { clearTimeout(bragT); bragSetName(true); };
  document.querySelectorAll('[data-bf]').forEach(e => e.onclick = () => { S.settings.bragFmt = e.dataset.bf; save(); openBrag(e.dataset.bf); });
  const msg = t => { $('bragTxt').textContent = t; };
  const text = () => { const s = bragStats(); return `I'm a ${s.rank} (level ${s.lvl}) in Barista City with ${s.served} drinks served. Can you beat me?`; };
  const blob = () => new Promise(r => cv.toBlob ? cv.toBlob(r, 'image/png') : r(null));
  $('bragSave').onclick = async () => { const bl = await blob(); if (!bl) return msg('Could not make the image here.'); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `barista-city-${story ? 'story' : 'square'}.png`; document.body.appendChild(a); a.click(); a.remove(); msg('Saved to your downloads.'); };
  $('bragShare').onclick = async () => {
    const link = bragLink(bragStats()), bl = await blob();
    try {
      const f = bl && typeof File !== 'undefined' ? new File([bl], 'barista-city.png', { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Barista City', text: text() + ' ' + link }); return; }
      if (navigator.share) { await navigator.share({ title: 'Barista City', text: text(), url: link }); msg('Shared. Save the image too and post it with your link.'); return; }
      $('bragSave').onclick(); await navigator.clipboard.writeText(text() + ' ' + link); msg('Image saved and your challenge link copied. Post them together.');
    } catch (e) { if (e && e.name !== 'AbortError') msg('Sharing did not work here. Use Save image and Copy challenge link.'); }
  };
  $('bragCopy').onclick = async () => { const t = text() + ' ' + bragLink(bragStats()); try { await navigator.clipboard.writeText(t); msg('Challenge link copied. Paste it with your card.'); } catch (e) { msg(t); } };
  if ($('bragDrop')) $('bragDrop').onclick = () => { S.challenge = null; save(); openBrag(); };
}
// a friend's challenge opened from a link
function bragCheckChallenge() {
  const code = new URLSearchParams(location.search).get('c'); if (!code) return;
  const ch = bragDecode(code); if (!ch) return;
  history.replaceState(null, '', location.pathname + location.search.replace(/([?&])c=[^&]*&?/, '$1').replace(/[?&]$/, ''));
  S.challenge = ch; save();
  const vs = bragVs(ch, bragStats());
  openSheet(`<h2>${bragEsc(ch.name)} challenged you</h2>
    <p>${bragEsc(ch.name)} is level ${ch.lvl} with ${ch.served} drinks served. Beat their stats, then brag about it.</p>${vs.html}
    <button class="big" id="bragAccept">Accept the challenge</button>`, false);
  $('bragAccept').onclick = () => { closeSheet(); toast(`Challenge on: beat ${ch.name}`, 'good'); };
}
{ const b = $('bragMenu'); if (b) b.onclick = () => { $('drawer').hidden = true; openBrag(); }; }
setTimeout(bragCheckChallenge, 400);
Object.assign(window.__bc, { openBrag, bragCard, bragStats, bragCode, bragDecode, bragCheckChallenge });
