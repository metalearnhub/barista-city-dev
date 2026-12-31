// =====================================================================
// The waiting area (Dev build 136, Gameplay update; his list item "waiting area (board games, selfie wall, magazines)").
// A Café upgrade in the shop. When every counter spot is taken, new guests sit in the waiting area (a row on top of the
// guest strip) instead of walking past, and the first one moves up when a counter spot opens. Drag a magazine, the
// board game or the selfie wall onto any waiting guest (at the counter or in the waiting area), or tap it and then tap
// the guest, to keep them from walking out. The bar itself does not change.
// =====================================================================
const LH = 46;                                                    // height of the waiting-area row
const LZ = {
  mag:    { lv: 1, name: 'Magazines',   cd: 15, busy: 6,  word: 'magazine' },
  game:   { lv: 2, name: 'Board game',  cd: 25, busy: 20, word: 'board game' },
  selfie: { lv: 3, name: 'Selfie wall', cd: 30, busy: 5,  word: 'selfie wall' }
};
const LZ_W = 62;                                                  // width of one item tile
const lzOn = () => tier('lounge') > 0;
const lzLive = () => lzOn() && !G.tutorial && !G.practice && !G.replay;   // practice, tutorial and replays keep the plain strip
const lzTop = () => lzLive() ? LH : 0;
const stripH = () => GH + lzTop();
const lzSeats = () => [0, 2, 3, 4][tier('lounge')];
const lzItems = () => Object.keys(LZ).filter(k => LZ[k].lv <= tier('lounge'));
const lzItemX = i => 400 - (lzItems().length - i) * LZ_W;        // left edge of item tile i
const lzSeatW = () => (400 - lzItems().length * LZ_W) / Math.max(1, lzSeats());
const lzSeatX = i => lzSeatW() * i + lzSeatW() / 2;
const lzList = () => (G.lounge = G.lounge || []);
const lzWaiting = () => lzList().some(l => l.state !== 'leaving');
const lzCd = k => ((G.lz = G.lz || {})[k] || 0);
let lzDrag = null, lzPick = null;

// a guest arrives and every counter spot is taken: take a seat if one is free
function loungeAdd() {
  if (!lzLive()) return null;
  const used = lzList().filter(l => l.state !== 'leaving').map(l => l.seat); let seat = 0; while (used.includes(seat)) seat++;
  if (seat >= lzSeats()) return null;
  const types = Object.entries(GUEST_TYPES).filter(([k, t]) => !t.lvl || t.lvl <= S.lvl);
  let r = Math.random() * types.reduce((a, [, t]) => a + t.w, 0), type = 'regular';
  for (const [k, t] of types) { r -= t.w; if (r <= 0) { type = k; break; } }
  const maxP = 60 * GUEST_TYPES[type].patience * (1 + 0.1 * tier('decor')) * (mode() === 'easy' ? 1.5 : 1);
  const l = { id: G.nextId++, name: pick(NAMES), type, seat, patience: maxP, maxP, state: 'walking', bornAt: G.t,
    look: { skin: pick(SKINS), hair: pick(HAIRS), style: Math.floor(Math.random() * 6), shirt: pick(SHIRTS), acc: Math.floor(Math.random() * 6), hat: pick(SHIRTS) } };
  lzList().push(l); SFX.play('door');
  if (!S.lzTip) { S.lzTip = 1; toast(`${l.name} is waiting for a spot. Drag a ${LZ.mag.word} onto anyone waiting so they stay longer.`); }
  return l;
}
// every frame of a real shift: patience, moving up to the counter, cooldowns
function loungeTick(dt) {
  const L = lzList(), lz = G.lz = G.lz || {};
  for (const k of Object.keys(lz)) lz[k] = Math.max(0, lz[k] - dt);
  for (const l of L) {
    if (l.state === 'walking' && G.t - l.bornAt >= 0.9) l.state = 'sitting';
    if (l.state !== 'sitting') continue;
    if (!(l.frozenUntil > G.t)) l.patience -= dt;
    if (l.patience <= 0) { l.state = 'leaving'; l.leftAt = G.t; G.res && (G.res.loungeLeft = (G.res.loungeLeft || 0) + 1); SFX.play('walkout'); toast(`${l.name} got tired of waiting for a spot and left`); }
  }
  const here = G.guests.filter(g => g.state !== 'leaving').length;
  if (here < capacity()) {
    const next = L.filter(l => l.state === 'sitting').sort((a, b) => a.bornAt - b.bornAt)[0];
    if (next) {
      next.state = 'gone';
      const g = spawnGuest(null, { name: next.name, type: next.type, look: next.look, pf: 0.6 + 0.4 * clamp(next.patience / next.maxP, 0, 1), quiet: true });
      if (g && next.selfie) g.selfie = true;
    }
  }
  G.lounge = L.filter(l => l.state !== 'gone' && !(l.state === 'leaving' && G.t - l.leftAt > 1));
  // the first time a guest runs low, show what the waiting area is for
  if (!S.lzTip2 && lzItems().some(k => !lzCd(k)) && G.guests.some(g => g.state === 'waiting' && g.patience / g.maxP < 0.35)) {
    S.lzTip2 = 1; const g = G.guests.find(g => g.state === 'waiting' && g.patience / g.maxP < 0.35);
    toast(`${g.name} is running out of patience. Drag a ${LZ.mag.word} from the waiting area onto them.`, 'warn');
  }
}
function lzSendHome() { let n = 0; for (const l of lzList()) if (l.state !== 'leaving') { n++; l.state = 'leaving'; l.leftAt = G.t; } return n; }

// hand an item to a waiting guest (who = counter guest, or a waiting-area guest when lounge is true)
function lzUse(k, who, lounge) {
  if (!G.running || !lzLive() || !LZ[k] || !lzItems().includes(k) || !who) return false;
  if (lounge ? who.state !== 'sitting' : who.state !== 'waiting') return false;
  if (lzCd(k) > 0) { toast(`The ${LZ[k].word} is in use. It's free again in ${Math.ceil(lzCd(k))} s.`); return false; }
  if (who.lzBusy && who.lzBusy.until > G.t) { toast(`${who.name} is still busy with the ${LZ[who.lzBusy.k].word}.`); return false; }
  const add = f => { who.patience = Math.min(who.maxP, who.patience + who.maxP * f); };
  let txt;
  if (k === 'mag') { add(0.3); txt = '+30% patience'; SFX.play('swoosh'); }
  else if (k === 'game') { who.frozenUntil = G.t + 20; txt = 'Playing: no waiting for 20 s'; SFX.play('knock'); setTimeout(() => SFX.play('knock'), 180); }
  else { add(0.15); who.selfie = true; if (S.gpc) S.gpc.fame = (S.gpc.fame || 0) + 1; txt = '+15% patience · +1 fame'; SFX.play('click'); setTimeout(() => SFX.play('sparkle'), 200); }
  who.lzBusy = { k, until: G.t + LZ[k].busy };
  G.lz[k] = LZ[k].cd; lzPick = null;
  S.stats.lounge = (S.stats.lounge || 0) + 1;
  if (lounge) (G.lfloats = G.lfloats || []).push({ x: lzSeatX(who.seat), text: txt, t0: G.t });
  else addGFloat(who.slot, 58, txt, '#7fe0cf', 12);
  liveGuests();
  return true;
}

// ---------------- Drawing ----------------
function lzIcon(k, s = 1) {
  if (k === 'mag') return `<g transform="scale(${s})"><rect x="-17" y="4" width="34" height="5" rx="1.5" fill="#8a5a36"/><path d="M-15 4l3-16h24l3 16" fill="none" stroke="#8a5a36" stroke-width="2"/>
    <g transform="rotate(-14 -6 4)"><rect x="-14" y="-14" width="14" height="18" rx="1.5" fill="#e2564a"/><rect x="-12" y="-12" width="10" height="3" fill="#fff"/><circle cx="-7" cy="-3" r="3" fill="#ffd76a"/></g>
    <g transform="rotate(10 6 4)"><rect x="0" y="-15" width="14" height="19" rx="1.5" fill="#2aa392"/><rect x="2" y="-13" width="10" height="3" fill="#fff"/><path d="M2 0q5-7 10 0" fill="#f6dcb4"/></g>
    <rect x="-6" y="-16" width="13" height="19" rx="1.5" fill="#5b6fd6"/><rect x="-4" y="-14" width="9" height="3" fill="#fff"/><rect x="-4" y="-8" width="9" height="1.6" fill="#cfd6ff"/><rect x="-4" y="-5" width="6" height="1.6" fill="#cfd6ff"/></g>`;
  if (k === 'game') return `<g transform="scale(${s})"><rect x="-18" y="-10" width="24" height="20" rx="2" fill="#f6dcb4" stroke="#8a5a36" stroke-width="1.5"/>
    ${[0, 1, 2, 3].map(i => [0, 1, 2].map(j => (i + j) % 2 ? `<rect x="${-16 + i * 5}" y="${-8 + j * 5.4}" width="5" height="5.4" fill="#c9653f"/>` : '').join('')).join('')}
    <circle cx="-11" cy="-3" r="2" fill="#2aa392"/><circle cx="1" cy="3" r="2" fill="#f2b632"/>
    <g transform="rotate(-12 12 -2)"><rect x="7" y="-8" width="11" height="11" rx="2.5" fill="#fff" stroke="#3a2116" stroke-width="1.2"/><circle cx="10" cy="-5" r="1.1" fill="#3a2116"/><circle cx="15" cy="0" r="1.1" fill="#3a2116"/><circle cx="12.5" cy="-2.5" r="1.1" fill="#3a2116"/></g>
    <g transform="rotate(16 14 8)"><rect x="9" y="3" width="9" height="9" rx="2" fill="#e2564a"/><circle cx="11.5" cy="5.5" r="1" fill="#fff"/><circle cx="15.5" cy="9.5" r="1" fill="#fff"/></g></g>`;
  return `<g transform="scale(${s})"><rect x="-18" y="-15" width="26" height="27" rx="2" fill="#2b2140"/><rect x="-16" y="-13" width="22" height="23" rx="1.5" fill="none" stroke="#ff6fb5" stroke-width="1.2" stroke-dasharray="2 1.5"/>
    <path d="M-5 -1.5 C-10 -6 -7.5 -10 -5 -7.4 C-2.5 -10 0 -6 -5 -1.5z" fill="#ff6fb5"/><text x="-5" y="8" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="5" fill="#ffd76a">#BaristaCity</text>
    <line x1="14" y1="12" x2="14" y2="-1" stroke="#555" stroke-width="1.4"/><circle cx="14" cy="-7" r="6" fill="none" stroke="#fff6d8" stroke-width="2.6"/><circle cx="14" cy="-7" r="2.2" fill="#3a3a44"/></g>`;
}
function lzSVG() {
  const t = G.t, items = lzItems(), seats = lzSeats(), sw = lzSeatW(), L = lzList();
  const low = G.running && (G.guests.some(g => g.state === 'waiting' && g.patience / g.maxP < 0.35) || L.some(l => l.state === 'sitting' && l.patience / l.maxP < 0.35));
  let s = `<rect width="400" height="${LH}" fill="#d8bb92"/><rect y="${LH - 12}" width="400" height="12" fill="#b9895e"/><path d="M0 ${LH - 12}h400" stroke="#9a6a44" stroke-width="1.2"/>`;
  s += ``;
  // bench, one cushion per seat
  const bx = 4, bw = sw * seats - 8;
  s += `<rect x="${bx}" y="${LH - 21}" width="${bw}" height="10" rx="4" fill="#a8543a"/><rect x="${bx}" y="${LH - 11}" width="${bw}" height="4" fill="#6e3c26"/>`;
  for (let i = 0; i < seats; i++) s += `<rect x="${lzSeatX(i) - sw / 2 + 7}" y="${LH - 24}" width="${sw - 14}" height="7" rx="3.5" fill="#c96a4a"/>`;
  for (const l of L) {
    const x0 = lzSeatX(l.seat), x = l.state === 'walking' ? -30 + Math.min(1, (t - l.bornAt) / 0.9) * (x0 + 30) : l.state === 'leaving' ? x0 - Math.min(1, (t - l.leftAt) / 0.9) * (x0 + 40) : x0;
    const f = clamp(l.patience / l.maxP, 0, 1), mood = l.state === 'leaving' ? 0 : f > 0.5 ? 2 : f > 0.25 ? 1 : 0, col = f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a';
    const hi = l.state === 'sitting' && ((lzDrag && lzDrag.moved && lzDrag.over && lzDrag.over.l === l) || lzPick);
    s += `<g data-lg="${l.id}" transform="translate(${x.toFixed(1)},0)">${hi ? `<rect class="${lzDrag && lzDrag.over && lzDrag.over.l === l ? 'gover' : 'gtarget'}" x="${-sw / 2 + 3}" y="1" width="${sw - 6}" height="${LH - 3}" rx="8"/>` : ''}
      <g transform="translate(0,${LH - 9}) scale(0.5)">${person(l.look, { sit: true, mood })}</g>`;
    if (l.state === 'sitting') {
      const bwid = Math.min(40, sw - 14);
      s += `<rect x="${-bwid / 2}" y="${LH - 6}" width="${bwid}" height="3" rx="1.5" fill="#e6dccb"/><rect x="${-bwid / 2}" y="${LH - 6}" width="${(bwid * f).toFixed(1)}" height="3" rx="1.5" fill="${l.frozenUntil > t ? '#7fa8ff' : col}"/>`;
      if (l.lzBusy && l.lzBusy.until > t) s += `<g transform="translate(${sw / 2 - 12},12)"><circle r="9" fill="#fff" stroke="#3a2116" stroke-width="1"/>${lzIcon(l.lzBusy.k, 0.42)}</g>`;
    }
    s += '</g>';
  }
  // item tiles
  items.forEach((k, i) => {
    const x = lzItemX(i), cd = lzCd(k), held = lzPick === k || (lzDrag && lzDrag.k === k), glow = !cd && low && !held;
    s += `<g data-lz="${k}"><rect x="${x + 2}" y="3" width="${LZ_W - 4}" height="${LH - 6}" rx="8" fill="#fff8ec" stroke="${held ? '#2aa392' : glow ? '#f2b632' : '#8a6a4a'}" stroke-width="${held ? 3 : glow ? 2.6 : 1.2}"${glow ? ` stroke-opacity="${(0.55 + 0.45 * Math.sin(t * 6)).toFixed(2)}"` : ''}/>
      <g transform="translate(${x + LZ_W / 2},${LH / 2 - 5})">${lzIcon(k, 0.82)}</g>
      <text x="${x + LZ_W / 2}" y="${LH - 7}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#3a2116">${LZ[k].name}</text>`;
    if (cd > 0) { const h = (LH - 6) * cd / LZ[k].cd; s += `<rect x="${x + 2}" y="${(3 + LH - 6 - h).toFixed(1)}" width="${LZ_W - 4}" height="${h.toFixed(1)}" rx="8" fill="rgba(58,33,22,.55)"/><text x="${x + LZ_W / 2}" y="${LH / 2 + 4}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" stroke="#3a2116" stroke-width="2.5" paint-order="stroke">${Math.ceil(cd)}s</text>`; }
    s += '</g>';
  });
  G.lfloats = (G.lfloats || []).filter(o => t - o.t0 < 1.4);
  for (const o of G.lfloats) { const a = t - o.t0; s += `<text x="${o.x}" y="${(22 - a * 12).toFixed(1)}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="11" fill="#7fe0cf" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - a, 0, 1)}">${o.text}</text>`; }
  return s;
}
// a counter guest's little badge while they read, play or pose
function lzBadge(g, bw) {
  let s = '';
  if (g.lzBusy && g.lzBusy.until > G.t) s += `<g transform="translate(${-bw / 2 + 8},${GH - 22})"><circle r="9" fill="#fff" stroke="#3a2116" stroke-width="1"/>${lzIcon(g.lzBusy.k, 0.42)}</g>`;
  return s;
}

// ---------------- Touch: drag an item onto a guest, or tap it and then tap the guest ----------------
// the point under the finger in strip units (handles the letterbox when the strip is height-limited)
function lzPt(cx, cy) {
  const el = $('gstrip'); if (!el) return null;
  const r = el.getBoundingClientRect(); if (cy < r.top || cy > r.bottom + 6 || cx < r.left || cx > r.right) return null;
  const H = stripH(), sx = r.width / 400, sy = r.height ? r.height / H : sx, sc = Math.min(sx, sy) || 1;
  return { x: (cx - r.left - (r.width - 400 * sc) / 2) / sc, y: (cy - r.top - (r.height - H * sc) / 2) / sc };
}
// who an item would go to at this point: { g } at the counter or { l } in the waiting area
function lzTargetAt(cx, cy) {
  const p = lzPt(cx, cy); if (!p) return null;
  if (p.y < lzTop()) {
    let best = null, bd = lzSeatW() / 2 + 8;
    for (const l of lzList()) if (l.state === 'sitting') { const d = Math.abs(lzSeatX(l.seat) - p.x); if (d < bd) { bd = d; best = l; } }
    return best ? { l: best } : null;
  }
  const g = guestAtClient(cx, cy); return g ? { g } : null;
}
function lzItemAt(cx, cy) {
  if (!lzLive()) return null;
  const p = lzPt(cx, cy); if (!p || p.y >= LH) return null;
  const its = lzItems(); for (let i = 0; i < its.length; i++) if (p.x >= lzItemX(i) && p.x < lzItemX(i) + LZ_W) return its[i];
  return null;
}
function lzGhost(k, cx, cy) {
  let el = $('lzGhost');
  if (!k) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'lzGhost'; el.innerHTML = `<svg viewBox="-24 -20 48 40" width="64" height="54">${lzIcon(k)}</svg>`; document.body.appendChild(el); }
  el.style.transform = `translate(${cx - 32}px,${cy - 46}px)`;
}
// pointerdown on the strip, before the counter-guest tap: true when the waiting area took it
function lzDown(e) {
  if (!G.running || !lzLive()) return false;
  const k = lzItemAt(e.clientX, e.clientY);
  if (k) {
    picked = null;
    lzDrag = { k, x0: e.clientX, y0: e.clientY, moved: false, over: null, id: e.pointerId };
    window.addEventListener('pointermove', lzMove); window.addEventListener('pointerup', lzUp); window.addEventListener('pointercancel', lzCancel);
    return true;
  }
  const t = lzTargetAt(e.clientX, e.clientY);
  if (lzPick && t) { lzUse(lzPick, t.l || t.g, !!t.l); return true; }
  if (lzPick) { lzPick = null; liveGuests(); return !t; }
  if (t && t.l) { SFX.play('tap'); toast(`${t.l.name} is waiting for a spot at the counter.`); return true; }
  return false;
}
function lzMove(e) {
  if (!lzDrag || e.pointerId !== lzDrag.id) return;
  if (!lzDrag.moved && Math.hypot(e.clientX - lzDrag.x0, e.clientY - lzDrag.y0) > 8) lzDrag.moved = true;
  if (!lzDrag.moved) return;
  lzDrag.over = lzTargetAt(e.clientX, e.clientY);
  lzGhost(lzDrag.k, e.clientX, e.clientY);
}
function lzUp(e) {
  if (!lzDrag || e.pointerId !== lzDrag.id) return;
  const d = lzDrag; lzEnd();
  if (d.moved) { const t = lzTargetAt(e.clientX, e.clientY); if (t) lzUse(d.k, t.l || t.g, !!t.l); }
  else if (lzCd(d.k) > 0) toast(`The ${LZ[d.k].word} is in use. It's free again in ${Math.ceil(lzCd(d.k))} s.`);
  else { lzPick = lzPick === d.k ? null : d.k; SFX.play('tap'); if (lzPick) toast(`Holding the ${LZ[d.k].word}. Tap a waiting guest to give it to them.`); }
  liveGuests();
}
function lzCancel() { lzEnd(); liveGuests(); }
function lzEnd() { lzDrag = null; lzGhost(null); window.removeEventListener('pointermove', lzMove); window.removeEventListener('pointerup', lzUp); window.removeEventListener('pointercancel', lzCancel); }
