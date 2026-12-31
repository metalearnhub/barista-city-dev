// =====================================================================
// Inside and outside tables (Dev build 138, Gameplay update; his list item "inside/outside tables").
// Two Café upgrades in the shop: tables inside and a patio outside. Some guests order "for here": once you hand them
// the drink at the counter, they carry it to a free table themselves (you stay behind the bar, nobody walks drinks).
// They sit a while, then leave a table tip and an empty cup. Tap the table (or drag the cup to the bus tub) to clear it
// for the next guest. Guests sitting down make the café look busy, so more people come in, and the patio is seen from
// the street, so it pulls more than the tables inside. Each shift has weather once the patio is bought: sunny days fill
// the patio and bring more iced orders, rain closes a patio without umbrellas.
// The row sits on top of the guest strip: tables, then the waiting area (lounge.js), then the counter.
// =====================================================================
const TH = 40;                                                    // height of the tables row
const TUB_W = 40;                                                 // bus tub at the left end of the row
const tbIn = () => tier('tables'), tbOut = () => tier('patio');
const tbOn = () => tbIn() > 0 || tbOut() > 0;
const tbLive = () => tbOn() && !G.tutorial && !G.practice && !G.replay;   // practice, tutorial and replays keep the plain strip
const tbTop = () => tbLive() ? TH : 0;
const WEATHER = {
  sun:   { name: 'Sunny',  out: 0.7,  note: 'Sunny today: guests want the patio, and more of them order iced drinks.' },
  cloud: { name: 'Cloudy', out: 0.45, note: 'Cloudy today: a calm day out on the patio.' },
  rain:  { name: 'Rainy',  out: 0.4,  note: '' }
};
const patioOpen = () => tbOut() > 0 && (G.weather !== 'rain' || tbOut() >= 2);
function tbRollWeather() { const r = Math.random(); return r < 0.45 ? 'sun' : r < 0.8 ? 'cloud' : 'rain'; }
// the tables of this shift: 2 seats each, inside first, then outside
function tbTables() {
  const want = tbIn() + tbOut();
  if (!G.tables || G.tables.length !== want) {
    const old = G.tables || [], T = [];
    for (let i = 0; i < tbIn(); i++) T.push(old.find(t => t.area === 'in' && t.n === i) || { area: 'in', n: i, s: [{}, {}] });
    for (let i = 0; i < tbOut(); i++) T.push(old.find(t => t.area === 'out' && t.n === i) || { area: 'out', n: i, s: [{}, {}] });
    G.tables = T;
  }
  return G.tables;
}
// where things sit in the row
const tbDivW = () => tbIn() && tbOut() ? 10 : 0;
const tbTW = () => Math.min(74, (400 - TUB_W - tbDivW()) / Math.max(1, tbIn() + tbOut()));
function tbTableX(t) {                                            // centre of a table
  const w = tbTW();
  if (t.area === 'in') return TUB_W + w * t.n + w / 2;
  return 400 - w * (tbOut() - t.n) + w / 2;
}
const tbPatioX = () => tbOut() ? 400 - tbTW() * tbOut() - tbDivW() / 2 : 400;   // where the window to the patio is
const tbSeatX = (t, i) => tbTableX(t) + (i ? 1 : -1) * Math.min(17, tbTW() / 2 - 8);
const tbDiners = () => tbTables().flatMap(t => t.s.filter(s => s.d && s.d.state === 'sitting').map(s => s.d));
const tbDirty = () => tbTables().some(t => t.s.some(s => s.dirty));
let tbDrag = null;

// a new guest at the counter: for here or to go, and inside or outside
function tbRollHere(g) {
  if (!tbLive() || g.star) return;
  const want = g.type === "rush" ? 0.2 : g.type === "student" ? 0.7 : 0.5;
  if (Math.random() >= want) return;
  const canOut = patioOpen(), canIn = tbIn() > 0;
  if (!canOut && !canIn) return;
  g.here = true;
  g.pref = !canIn ? 'out' : !canOut ? 'in' : Math.random() < WEATHER[G.weather || 'cloud'].out ? 'out' : 'in';
}
// drink handed over: a "for here" guest carries it to a free table
function tbSeat(g, ev) {
  if (!tbLive() || !g.here || g.star || !G.res) return false;
  const free = area => tbTables().filter(t => t.area === area && (area === 'in' || patioOpen()))
    .flatMap(t => t.s.map((s, i) => ({ t, i, s, mate: t.s[1 - i].d }))).filter(x => !x.s.d && !x.s.dirty)
    .sort((a, b) => (a.mate ? 1 : 0) - (b.mate ? 1 : 0));        // an empty table first
  let spots = free(g.pref); if (!spots.length) spots = free(g.pref === 'out' ? 'in' : 'out');
  if (!spots.length) {
    G.res.noTable = (G.res.noTable || 0) + 1;
    toast(tbDirty() ? `${g.name} wanted to stay, but the free tables still have empty cups on them. They took it to go.` : `${g.name} wanted to stay, but every table is taken. They took it to go.`, tbDirty() ? 'warn' : '');
    return false;
  }
  const x = spots[0], area = x.t.area;
  x.s.d = { id: g.id, name: g.name, look: g.look, t0: G.t, stay: (area === 'out' ? rnd(28, 40) : rnd(36, 50)) * (calmOn() && ev.stars === 5 ? 1.25 : 1), stars: ev.stars,
    encore: calmOn() && ev.stars >= 4 && (ev.artScore || 0) >= 0.8 && Math.random() < 0.3, look2: g.look, type: g.type, price: g.spec.price,
    cold: !!g.spec.cold, area, state: 'sitting' };
  G.res.diners = (G.res.diners || 0) + 1; S.stats.diners = (S.stats.diners || 0) + 1;
  if (!S.tbTip) { S.tbTip = 1; toast(`${g.name} is staying for here and took a table ${area === 'out' ? 'outside' : 'inside'}. They leave a table tip when they go.`, 'good'); }
  return true;
}
// the tip a guest leaves on the table
function tbTipFor(d) {
  const f = [0, 0, 0, 0.15, 0.3, 0.45][d.stars] || 0;
  if (!f) return 0;
  return Math.max(1, Math.round(d.price * f * (d.area === 'out' && tbOut() >= 3 ? 1.5 : 1) * (tier('tipjar') ? 1.2 : 1) * MODES[mode()].pay));
}
function tbLeave(t, i, quiet) {
  const s = t.s[i], d = s.d; if (!d || d.state !== 'sitting') return 0;
  d.state = 'leaving'; d.leftAt = G.t; s.dirty = true;
  const tip = tbTipFor(d);
  if (tip && G.res) {
    G.res.coins += tip; G.res.tips += tip; G.res.tableTips = (G.res.tableTips || 0) + tip;
    S.coins += tip; S.stats.tableTips = (S.stats.tableTips || 0) + tip;
    if (!quiet) { (G.tbFloats = G.tbFloats || []).push({ x: tbSeatX(t, i), text: `+${tip} table tip`, t0: G.t }); SFX.play('coin'); }
  }
  if (!quiet && d.encore && G.running && G.t < G.dur - 20 && G.guests.filter(x => x.state !== 'leaving').length < capacity()) {   // loved the latte art: a second order (Dev build 140)
    const g2 = spawnGuest(null, { name: d.name, look: d.look2, type: d.type, quiet: true }); if (g2) { g2.encore = true; toast(`${d.name} loved that cup and came back for another.`, 'good'); }
  }
  if (!quiet && !S.tbTip2) { S.tbTip2 = 1; toast(`${d.name} left an empty cup. Tap the table, or drag the cup to the tub, so the next guest can sit there.`); }
  return tip;
}
// every frame of a real shift
function tablesTick() {
  if (!tbLive()) return;
  for (const t of tbTables()) t.s.forEach((s, i) => {
    if (s.d && s.d.state === 'sitting' && G.t - s.d.t0 >= s.d.stay) tbLeave(t, i);
    if (s.d && s.d.state === 'leaving' && G.t - s.d.leftAt > 0.8) s.d = null;
  });
}
// guests sitting down make the café look busy: new guests come in faster (the patio is seen from the street)
function tbPull() {
  if (!tbLive()) return 1;
  if (G.guests.filter(g => g.state !== 'leaving').length >= capacity()) return 1;   // a full counter does not pull more guests in (Dev build 140: calmer café)
  const D = tbDiners(), n = D.filter(d => d.area === 'in').length, o = D.length - n;
  return 1 + Math.min(0.4, n * 0.04 + o * 0.07);
}
// weather on the menu: sunny days bring iced orders, rainy days hot ones
function tbDrinkW(d) {
  if (!tbLive() || !G.weather || !tbOut()) return 1;
  return G.weather === 'sun' ? (d.cold ? 1.8 : 1) : G.weather === 'rain' ? (d.cold ? 0.6 : 1) : 1;
}
// clear the empty cups of one table into the tub
function tbClear(t) {
  let n = 0;
  t.s.forEach((s, i) => { if (s.dirty) { s.dirty = false; n++; (G.tbFly = G.tbFly || []).push({ x: tbSeatX(t, i), t0: G.t }); } });
  if (!n) return 0;
  G.tbTub = (G.tbTub || 0) + n; S.stats.bussed = (S.stats.bussed || 0) + n;
  SFX.play('clink');
  liveGuests();
  return n;
}
// closing time: everyone still sitting pays and goes, and the tables are cleared
function tbSettle() {
  if (!G.tables) return 0;
  let tip = 0;
  for (const t of G.tables) t.s.forEach((s, i) => { if (s.d && s.d.state === 'sitting') tip += tbLeave(t, i, true); s.d = null; s.dirty = false; });
  return tip;
}
function tbShiftStart() {
  G.tables = null; G.tbTub = 0; G.tbFly = []; G.tbFloats = [];
  G.weather = tbOut() ? tbRollWeather() : null;
  if (!tbOut()) return;
  if (G.weather === 'rain') toast(patioOpen() ? 'Rainy today: the umbrellas keep the patio open.' : 'Rainy today: the patio is closed. Umbrellas would keep it open.');
  else toast(WEATHER[G.weather].note);
}
function tbSummary() {
  const R = G.res; if (!R || !tbOn() || !(R.diners || R.noTable)) return '';
  return `<p class="note" style="text-align:center">${R.diners || 0} guest${R.diners === 1 ? '' : 's'} stayed for here and left <b>${R.tableTips || 0}</b> coins in table tips.${R.noTable ? ` ${R.noTable} wanted a table but found none free.` : ''}${G.weather ? ` Weather: ${WEATHER[G.weather].name.toLowerCase()}.` : ''}</p>`;
}

// ---------------- Drawing ----------------
function tbCup(dirty, s = 1) {
  return `<g transform="scale(${s})"><ellipse cx="0" cy="1" rx="7" ry="2" fill="${dirty ? '#d8cfc2' : '#fbf8f2'}"/><path d="M-4.5 -6h9l-1 6h-7z" fill="${dirty ? '#e9e2d6' : '#fbf8f2'}" stroke="#8a6a4a" stroke-width=".6"/>
    <path d="M4.4 -4.6a2.2 2.2 0 0 1 0 3.6" fill="none" stroke="#8a6a4a" stroke-width=".9"/><ellipse cx="0" cy="-6" rx="4.5" ry="1.2" fill="${dirty ? '#a47a54' : '#7a4a2c'}"/></g>`;
}
function tbWeatherIcon(w) {
  if (w === 'sun') return `<circle r="5.5" fill="#ffd34d"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<line x1="${(Math.cos(a) * 7.5).toFixed(1)}" y1="${(Math.sin(a) * 7.5).toFixed(1)}" x2="${(Math.cos(a) * 10).toFixed(1)}" y2="${(Math.sin(a) * 10).toFixed(1)}" stroke="#ffd34d" stroke-width="1.6" stroke-linecap="round"/>`; }).join('')}`;
  const cloud = `<path d="M-9 3a4 4 0 0 1 1-7.8a5.5 5.5 0 0 1 10.4-1.4a4 4 0 0 1 6.6 4.4a3 3 0 0 1-1 4.8z" fill="#fff"/>`;
  if (w === 'cloud') return cloud;
  return cloud + [-6, -1, 4].map((x, i) => `<line x1="${x}" y1="${5 + i % 2}" x2="${x - 1.5}" y2="${9 + i % 2}" stroke="#7fb4ff" stroke-width="1.4" stroke-linecap="round"/>`).join('');
}
function tbSVG() {
  const t = G.t, T = tbTables(), px = tbPatioX(), open = patioOpen(), w = G.weather || 'cloud';
  // floor inside, sky and paving outside
  let s = `<rect width="400" height="${TH}" fill="#caa47a"/><rect y="${TH - 9}" width="400" height="9" fill="#a8794e"/>`;
  for (let x = 6; x < px; x += 22) s += `<path d="M${x} ${TH - 9}v9" stroke="#956a42" stroke-width=".8"/>`;
  if (tbOut()) {
    const sky = w === 'sun' ? '#bfe3f2' : w === 'rain' ? '#8f9cab' : '#c9d3db';
    s += `<rect x="${px}" width="${400 - px}" height="${TH}" fill="${sky}"/><rect x="${px}" y="${TH - 9}" width="${400 - px}" height="9" fill="#b9b2a6"/>`;
    for (let x = px + 8; x < 400; x += 16) s += `<path d="M${x} ${TH - 9}v9" stroke="#9e978b" stroke-width=".8"/>`;
    if (w === 'rain') for (let i = 0; i < 14; i++) { const rx = px + ((i * 37 + t * 60) % (400 - px)), ry = ((i * 23 + t * 140) % TH); s += `<line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(rx - 2).toFixed(1)}" y2="${(ry + 5).toFixed(1)}" stroke="#dbe8ff" stroke-width="1" opacity=".8"/>`; }
    if (tbIn()) s += `<rect x="${px - tbDivW() / 2}" width="${tbDivW()}" height="${TH}" fill="#6e3c26"/><rect x="${px - 1.5}" y="2" width="3" height="${TH - 4}" fill="#9fd2e6" opacity=".7"/>`;
    s += `<g transform="translate(${400 - 10},9) scale(.8)">${tbWeatherIcon(w)}</g>`;
  }
  // bus tub
  const anyDirty = tbDirty(), held = tbDrag && tbDrag.moved;
  s += `<g data-tub="1"><rect x="3" y="4" width="${TUB_W - 6}" height="${TH - 8}" rx="7" fill="#fff8ec" stroke="${held ? '#2aa392' : anyDirty ? '#f2b632' : '#8a6a4a'}" stroke-width="${held ? 3 : anyDirty ? 2.4 : 1.2}"${anyDirty && !held ? ` stroke-opacity="${(0.55 + 0.45 * Math.sin(t * 6)).toFixed(2)}"` : ''}/>
    <path d="M8 ${TH - 22}h${TUB_W - 16}l-2.5 10h${-(TUB_W - 21)}z" fill="#5b6f7d"/><rect x="7" y="${TH - 24}" width="${TUB_W - 14}" height="3" rx="1.5" fill="#7d94a3"/>`;
  for (let i = 0; i < Math.min(3, G.tbTub || 0); i++) s += `<g transform="translate(${13 + i * 7},${TH - 23})">${tbCup(true, 0.6)}</g>`;
  s += `<text x="${TUB_W / 2}" y="${TH - 7}" text-anchor="middle" font-size="7" font-weight="800" fill="#3a2116">Tub</text></g>`;
  // tables, guests, cups
  for (const tb of T) {
    const cx = tbTableX(tb), closed = tb.area === 'out' && !open, dirty = tb.s.some(x => x.dirty);
    const over = tbDrag && tbDrag.t === tb;
    s += `<g data-tb="${tb.area}${tb.n}">`;
    if (dirty) s += `<rect class="${over ? 'gover' : 'gtarget'}" x="${cx - tbTW() / 2 + 2}" y="2" width="${tbTW() - 4}" height="${TH - 4}" rx="8"/>`;
    if (tb.area === 'out' && tbOut() >= 2) s += `<path d="M${cx - 22} 12q22 -14 44 0z" fill="${tbOut() >= 3 ? '#2aa392' : '#e2564a'}"/><path d="M${cx - 22} 12q5.5 -3 11 0q5.5 -3 11 0q5.5 -3 11 0q5.5 -3 11 0" fill="#fff" opacity=".35"/><line x1="${cx}" y1="5" x2="${cx}" y2="${TH - 14}" stroke="#6e6e74" stroke-width="1.2"/>`;
    tb.s.forEach((st, i) => {
      const sx = tbSeatX(tb, i);
      s += `<rect x="${sx - 5}" y="${TH - 16}" width="10" height="7" rx="2" fill="${tb.area === 'out' ? '#3f7d6e' : '#8a5a36'}" opacity="${closed ? 0.45 : 1}"/>`;
      const d = st.d;
      if (d) {
        const a = d.state === 'leaving' ? clamp(1 - (t - d.leftAt) / 0.8, 0, 1) : clamp((t - d.t0) / 0.6, 0, 1);
        const mood = d.stars >= 4 ? 2 : d.stars >= 3 ? 1 : 0;
        s += `<g opacity="${a.toFixed(2)}" transform="translate(${sx.toFixed(1)},${TH - 7}) scale(0.38)">${person(d.look, { sit: true, mood, flip: i === 1 })}</g>`;
      }
    });
    // table top and what is on it
    s += `<rect x="${cx - 1}" y="${TH - 16}" width="2" height="8" fill="#5a3a24"/><ellipse cx="${cx}" cy="${TH - 16}" rx="${Math.min(12, tbTW() / 2 - 14)}" ry="3.2" fill="${tb.area === 'out' ? '#e9e4da' : '#7a4a2c'}" stroke="${tb.area === 'out' ? '#9e978b' : '#5a3a24'}" stroke-width=".8" opacity="${closed ? 0.5 : 1}"/>`;
    tb.s.forEach((st, i) => {
      const cxp = cx + (i ? 4.5 : -4.5);
      if (st.dirty) s += `<g transform="translate(${cxp},${TH - 18})">${tbCup(true, 0.75)}</g>`;
      else if (st.d && st.d.state === 'sitting') s += `<g transform="translate(${cxp},${TH - 18})">${st.d.cold ? `<path d="M-3 -7h6l-.8 7h-4.4z" fill="#d9eef5" stroke="#8aa" stroke-width=".5"/><rect x="-2.6" y="-4" width="5.2" height="3.6" fill="#a2683f"/>` : tbCup(false, 0.75)}</g>`;
    });
    if (closed) s += `<text x="${cx}" y="${TH - 20}" text-anchor="middle" font-size="7" font-weight="800" fill="#fff" stroke="#3a2116" stroke-width="2" paint-order="stroke">Closed</text>`;
    s += '</g>';
  }
  // cups flying to the tub, tips floating up
  G.tbFly = (G.tbFly || []).filter(o => t - o.t0 < 0.45);
  for (const o of G.tbFly) { const k = (t - o.t0) / 0.45, x = o.x + (TUB_W / 2 - o.x) * k, y = TH - 18 - Math.sin(k * Math.PI) * 14; s += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${tbCup(true, 0.75)}</g>`; }
  G.tbFloats = (G.tbFloats || []).filter(o => t - o.t0 < 1.4);
  for (const o of G.tbFloats) { const a = t - o.t0; s += `<text x="${o.x}" y="${(20 - a * 12).toFixed(1)}" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="10" fill="#f2b632" stroke="#3a2116" stroke-width="3" paint-order="stroke" opacity="${clamp(1.4 - a, 0, 1)}">${o.text}</text>`; }
  return s;
}
// the little mark on a "for here" order card: a cup on a saucer, teal for inside, yellow for the patio
function tbMark(g, bw) {
  if (!g.here || !tbLive()) return '';
  return `<g transform="translate(${-bw / 2 + 2},5)"><circle r="6" fill="${g.pref === 'out' ? '#f2b632' : '#2aa392'}"/><path d="M-3 -2.2h5l-.6 3.4h-3.8z" fill="#fff"/><path d="M2 -1.4a1.4 1.4 0 0 1 0 2.2" fill="none" stroke="#fff" stroke-width=".9"/><path d="M-4 2.2h7" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>`;
}

// ---------------- Touch: tap a table with empty cups, or drag the cups to the tub ----------------
function stripPt(cx, cy) {                                        // the point under the finger in whole-strip units
  const el = $('gstrip'); if (!el) return null;
  const r = el.getBoundingClientRect(); if (cy < r.top || cy > r.bottom + 6 || cx < r.left || cx > r.right) return null;
  const H = stripH(), sx = r.width / 400, sy = r.height ? r.height / H : sx, sc = Math.min(sx, sy) || 1;
  return { x: (cx - r.left - (r.width - 400 * sc) / 2) / sc, y: (cy - r.top - (r.height - H * sc) / 2) / sc };
}
function tbTableAt(cx, cy) {
  const p = stripPt(cx, cy); if (!p || p.y < 0 || p.y >= TH) return null;
  if (p.x < TUB_W) return 'tub';
  let best = null, bd = tbTW() / 2 + 2;
  for (const t of tbTables()) { const d = Math.abs(tbTableX(t) - p.x); if (d < bd) { bd = d; best = t; } }
  return best;
}
function tbGhost(cx, cy) {
  let el = $('tbGhost');
  if (cx == null) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'tbGhost'; el.className = 'lzGhostLike'; el.innerHTML = `<svg viewBox="-12 -12 24 20" width="44" height="36">${tbCup(true, 1.4)}</svg>`; document.body.appendChild(el); }
  el.style.transform = `translate(${cx - 22}px,${cy - 40}px)`;
}
// pointerdown on the strip, before the waiting area and the counter: true when the tables row took it
function tbDown(e) {
  if (!G.running || !tbLive()) return false;
  const t = tbTableAt(e.clientX, e.clientY); if (!t) return false;
  if (t === 'tub') { SFX.play('tap'); toast(tbDirty() ? 'Tap a table with an empty cup, or drag the cup here.' : 'The bus tub: empty cups from the tables go here.'); return true; }
  if (t.s.some(s => s.dirty)) {
    tbDrag = { t, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
    window.addEventListener('pointermove', tbMove); window.addEventListener('pointerup', tbUp); window.addEventListener('pointercancel', tbCancel);
    return true;
  }
  const d = t.s.find(s => s.d && s.d.state === 'sitting');
  SFX.play('tap');
  if (d) toast(`${d.d.name} is enjoying their drink at this table.`);
  else if (t.area === 'out' && !patioOpen()) toast('The patio is closed in the rain. Umbrellas would keep it open.');
  else toast(`A free table ${t.area === 'out' ? 'outside' : 'inside'}. Guests who order for here sit down by themselves.`);
  return true;
}
function tbMove(e) {
  if (!tbDrag || e.pointerId !== tbDrag.id) return;
  if (!tbDrag.moved && Math.hypot(e.clientX - tbDrag.x0, e.clientY - tbDrag.y0) > 8) tbDrag.moved = true;
  if (tbDrag.moved) tbGhost(e.clientX, e.clientY);
}
function tbUp(e) {
  if (!tbDrag || e.pointerId !== tbDrag.id) return;
  const d = tbDrag; tbEnd();
  if (!d.moved || tbTableAt(e.clientX, e.clientY) === 'tub') tbClear(d.t);   // a tap clears too; a drag clears when it lands on the tub
  else toast('Drop the empty cup on the tub at the left, or just tap the table.');
  liveGuests();
}
function tbCancel() { tbEnd(); liveGuests(); }
function tbEnd() { tbDrag = null; tbGhost(null); window.removeEventListener('pointermove', tbMove); window.removeEventListener('pointerup', tbUp); window.removeEventListener('pointercancel', tbCancel); }
