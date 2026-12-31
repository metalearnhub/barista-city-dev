// ---------------- Premium gear drawings for the shop (same as the Upgrade collection page) ----------------
// Barista City premium gear drawings. Every drawing is an SVG string in a 240 x 180 box, floor at y 166.
// Brands are invented for the game: Brevora (machines), Molvane (grinders), Livello (WDT and distribution),
// Pressa (tampers), Grammo (scales), Cignetta (pitchers), Rugiada (bean mist), Rete (puck screens), Nudo (portafilters). No real brand marks are used.
const GA_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gaChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".55" stop-color="#9aa4ad"/><stop offset="1" stop-color="#e4e8eb"/></linearGradient>
<linearGradient id="gaChromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e979f"/><stop offset=".35" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#bfc6cc"/><stop offset="1" stop-color="#7f8891"/></linearGradient>
<linearGradient id="gaRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0705f"/><stop offset="1" stop-color="#b83a2f"/></linearGradient>
<linearGradient id="gaRedS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9503f"/><stop offset=".25" stop-color="#f47f6d"/><stop offset="1" stop-color="#a8342a"/></linearGradient>
<linearGradient id="gaIvory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#ddcfb5"/></linearGradient>
<linearGradient id="gaOnyx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a40"/><stop offset="1" stop-color="#141317"/></linearGradient>
<linearGradient id="gaOnyxS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1a1f"/><stop offset=".3" stop-color="#4a4952"/><stop offset="1" stop-color="#121115"/></linearGradient>
<linearGradient id="gaGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#e0a93c"/><stop offset="1" stop-color="#9c6a1c"/></linearGradient>
<linearGradient id="gaCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a95d3a"/><stop offset=".35" stop-color="#f2b493"/><stop offset=".7" stop-color="#c97a53"/><stop offset="1" stop-color="#8a4529"/></linearGradient>
<linearGradient id="gaWalnut" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3420"/><stop offset=".4" stop-color="#9a6440"/><stop offset="1" stop-color="#4a2a18"/></linearGradient>
<linearGradient id="gaSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3ab"/><stop offset=".3" stop-color="#eef1f3"/><stop offset=".65" stop-color="#c2c9cf"/><stop offset="1" stop-color="#8a939b"/></linearGradient>
<linearGradient id="gaGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,.55)"/><stop offset=".3" stop-color="rgba(255,255,255,.12)"/><stop offset="1" stop-color="rgba(255,255,255,.35)"/></linearGradient>
<linearGradient id="gaMarble" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f3"/><stop offset="1" stop-color="#ddd5ca"/></linearGradient>
<linearGradient id="gaTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cc0ac"/><stop offset="1" stop-color="#1d7a6d"/></linearGradient>
<linearGradient id="gaVelvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa491"/><stop offset="1" stop-color="#14594f"/></linearGradient>
<pattern id="gaBrushed" width="6" height="3" patternUnits="userSpaceOnUse"><rect width="6" height="3" fill="none"/><path d="M0 .5h6M0 2h4" stroke="#fff" stroke-opacity=".22" stroke-width=".5"/><path d="M2 1.3h4" stroke="#000" stroke-opacity=".08" stroke-width=".5"/></pattern>
<radialGradient id="gaGlowP" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,92,170,.55)"/><stop offset="1" stop-color="rgba(255,92,170,0)"/></radialGradient>
<radialGradient id="gaGlowT" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(80,230,205,.6)"/><stop offset="1" stop-color="rgba(80,230,205,0)"/></radialGradient>
</defs></svg>`;

const GA = (() => {
  const F = 166;
  const shadow = (cx, rx) => `<ellipse cx="${cx}" cy="${F + 3}" rx="${rx}" ry="6" fill="#000" opacity=".22"/>`;
  const svg = body => `<svg viewBox="0 0 240 180" role="img">${body}</svg>`;
  const ghost = label => svg(`<rect x="50" y="40" width="140" height="110" rx="16" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="3" stroke-dasharray="8 8"/><text x="120" y="102" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="15" fill="currentColor" fill-opacity=".55">${label}</text>`);
  const plate = (x, y, w, txt, bg = 'url(#gaChrome)', ink = '#3a2116', fs = 8) =>
    `<rect x="${x - w / 2}" y="${y - 7}" width="${w}" height="14" rx="3" fill="${bg}"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="${fs}" letter-spacing=".6" fill="${ink}">${txt}</text>`;
  const gauge = (x, y, r, rim = 'url(#gaChrome)', needle = -0.7) => `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="${rim}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fbf6ec"/>` +
    [-2.2, -1.6, -1, -0.4, 0.2].map(a => `<line x1="${x + Math.cos(a) * r * .72}" y1="${y + Math.sin(a) * r * .72}" x2="${x + Math.cos(a) * r * .9}" y2="${y + Math.sin(a) * r * .9}" stroke="#3a2116" stroke-width="1"/>`).join('') +
    `<path d="M${x - Math.cos(needle) * 2} ${y - Math.sin(needle) * 2}L${x + Math.cos(needle - Math.PI / 2 * 0) * r * .8} ${y + Math.sin(needle) * r * .8}" stroke="#e2564a" stroke-width="1.6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="1.8" fill="#3a2116"/><path d="M${x - r * .7} ${y + r * .2}a${r * .75} ${r * .75} 0 0 1 ${r * 1.4} 0" fill="none" stroke="#2aa392" stroke-width="1.5" opacity=".5"/>`;
  const cup = (x, y, s = 1, col = '#fbf8f2') => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-7 -9h14l-1.5 9h-11z" fill="${col}"/><path d="M7 -7a3.5 3.5 0 0 1 0 6" fill="none" stroke="${col}" stroke-width="2"/><ellipse cx="0" cy="-9" rx="7" ry="1.8" fill="#e8dcc8"/></g>`;
  const group = (x, y, handle = '#1d1816', spouts = true, bottomless = false) =>
    `<rect x="${x - 13}" y="${y}" width="26" height="7" rx="2" fill="url(#gaChrome)"/><rect x="${x - 10}" y="${y + 7}" width="20" height="5" fill="url(#gaSteel)"/>` +
    `<path d="M${x - 14} ${y + 12}h28l-3 9h-22z" fill="url(#gaSteel)"/><rect x="${x + 12}" y="${y + 13}" width="30" height="6" rx="3" fill="${handle}"/>` +
    (bottomless ? `<path d="M${x - 9} ${y + 21}q9 7 18 0" fill="#c98a4b"/>` : spouts ? `<path d="M${x - 5} ${y + 21}l-2 5M${x + 5} ${y + 21}l2 5" stroke="#8e979f" stroke-width="2.4" stroke-linecap="round"/>` : '');
  const wand = (x, y, len = 46, side = 1, tip = '#2b2b2e') => `<path d="M${x} ${y}h${6 * side}q${6 * side} 0 ${6 * side} 8v${len}" fill="none" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/><circle cx="${x + 12 * side}" cy="${y + 8 + len}" r="3" fill="${tip}"/><rect x="${x - 3}" y="${y - 6}" width="7" height="9" rx="2" fill="${tip}"/>`;
  const tray = (x, w, y) => `<rect x="${x}" y="${y}" width="${w}" height="12" rx="3" fill="url(#gaChrome)"/>` + Array.from({ length: Math.floor(w / 9) }, (_, i) => `<rect x="${x + 6 + i * 9}" y="${y + 3}" width="4" height="6" rx="1" fill="#7d868e" opacity=".55"/>`).join('');
  const beans = (cx, cy, n, sp = 9) => Array.from({ length: n }, (_, i) => { const r = Math.floor(i / 4), c = i % 4; return `<ellipse cx="${cx - 13 + c * sp + (r % 2) * 4}" cy="${cy - r * 7}" rx="4.2" ry="3" fill="#6b3a22" transform="rotate(${(i * 37) % 60 - 30} ${cx - 13 + c * sp + (r % 2) * 4} ${cy - r * 7})"/>`; }).join('');

  // ---------- espresso machines ----------
  function machine(t) {
    const n = [1, 2, 2, 3][t], W = [92, 150, 160, 196][t], x0 = 120 - W / 2, top = [70, 58, 70, 52][t], base = 136;
    const body = ['url(#gaRed)', 'url(#gaRed)', 'url(#gaIvory)', 'url(#gaOnyx)'][t], side = ['url(#gaRedS)', 'url(#gaRedS)', 'url(#gaIvory)', 'url(#gaOnyxS)'][t];
    const trim = ['url(#gaChrome)', 'url(#gaChrome)', 'url(#gaGold)', 'url(#gaGold)'][t];
    let s = shadow(120, W / 2 + 18);
    // cup rail on top
    if (t >= 1) { s += `<rect x="${x0 + 6}" y="${top - 9}" width="${W - 12}" height="4" rx="2" fill="${trim}"/>`; for (let i = 0; i < (t === 3 ? 6 : 4); i++) s += cup(x0 + 22 + i * ((W - 44) / ((t === 3 ? 6 : 4) - 1)), top - 9, .9, t === 3 ? '#26262a' : '#fbf8f2'); }
    // feet and base
    s += `<rect x="${x0 + 6}" y="${base + 20}" width="12" height="10" rx="2" fill="#26262a"/><rect x="${x0 + W - 18}" y="${base + 20}" width="12" height="10" rx="2" fill="#26262a"/>`;
    s += `<rect x="${x0 - 4}" y="${base}" width="${W + 8}" height="22" rx="5" fill="${t === 3 ? 'url(#gaOnyx)' : 'url(#gaChrome)'}"/>`;
    s += tray(x0 + 8, W - 16, base + 4);
    // body
    s += `<path d="M${x0} ${base}V${top + 10}q0-10 10-10h${W - 20}q10 0 10 10V${base}z" fill="${body}"/>`;
    s += `<path d="M${x0} ${base}V${top + 10}q0-10 10-10h8V${base}z" fill="#fff" opacity=".18"/>`;
    s += `<rect x="${x0}" y="${top + 34}" width="${W}" height="5" fill="${trim}"/>`;
    if (t === 3) { s += `<rect x="${x0 + 6}" y="${top + 6}" width="${W - 12}" height="24" rx="5" fill="url(#gaChrome)"/><rect x="${x0 + 6}" y="${top + 6}" width="${W - 12}" height="24" rx="5" fill="url(#gaBrushed)"/>`; }
    if (t >= 1) s += `<rect x="${x0 - 4}" y="${base}" width="${W + 8}" height="4" fill="url(#gaBrushed)"/>`;
    // brand plate and gauges
    const brand = ['BREVORA UNO', 'BREVORA DUETTO', 'BREVORA LEVA', 'BREVORA TRE'][t];
    if (t === 0) { s += gauge(x0 + 20, top + 17, 9); s += plate(x0 + 60, top + 17, 50, 'BREVORA', 'url(#gaChrome)', '#8f2f26', 8); }
    if (t === 1) { s += gauge(x0 + 22, top + 17, 10); s += gauge(x0 + W - 22, top + 17, 10, 'url(#gaChrome)', -1.3); s += plate(120, top + 17, 74, 'BREVORA DUETTO', 'url(#gaChrome)', '#8f2f26', 8); }
    if (t === 2) { s += gauge(x0 + 20, top + 17, 10, 'url(#gaGold)'); s += gauge(x0 + W - 20, top + 17, 10, 'url(#gaGold)', -1.2); s += plate(120, top + 17, 70, 'BREVORA LEVA', 'url(#gaGold)', '#3a2116', 8); }
    if (t === 3) { s += plate(120, top + 18, 80, 'BREVORA TRE', '#141317', '#ffd56b', 9); s += gauge(x0 + 20, top + 18, 8, 'url(#gaGold)'); s += gauge(x0 + W - 20, top + 18, 8, 'url(#gaGold)', -1.2); }
    // groups
    const gy = top + 44;
    for (let i = 0; i < n; i++) {
      const gx = x0 + (i + 0.5) * W / n;
      if (t === 3) s += `<rect x="${gx - 14}" y="${top + 47}" width="28" height="11" rx="3" fill="#0d1f1c"/><text x="${gx}" y="${top + 55.5}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="8" fill="#5be3c7">93.5°</text>`;
      if (t === 2) {   // spring lever
        s += `<rect x="${gx - 9}" y="${gy - 2}" width="18" height="16" rx="3" fill="url(#gaChrome)"/>`;
        s += `<path d="M${gx} ${gy}L${gx + 18} ${top - 48}" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/><ellipse cx="${gx + 19}" cy="${top - 52}" rx="7" ry="9" fill="url(#gaWalnut)" transform="rotate(20 ${gx + 19} ${top - 52})"/>`;
        s += group(gx, gy + 14, 'url(#gaWalnut)');
      } else s += group(gx, t === 3 ? gy + 16 : gy + 6, t === 3 ? 'url(#gaWalnut)' : '#1d1816', true, false);
      if (t >= 1) s += cup(gx, base + 2, 1.05, t === 3 ? '#26262a' : '#fbf8f2');
    }
    // wands
    s += wand(x0 + W - 4, top + 40, t === 0 ? 40 : 46, 1, t >= 2 ? 'url(#gaWalnut)' : '#2b2b2e');
    if (n >= 2 || t >= 1) s += wand(x0 + 4, top + 40, t === 0 ? 40 : 46, -1, t >= 2 ? 'url(#gaWalnut)' : '#2b2b2e');
    if (t === 3) s += `<rect x="${x0 + W / 2 - 6}" y="${top + 72}" width="12" height="10" rx="2" fill="url(#gaChrome)"/><path d="M${x0 + W / 2} ${top + 82}v6" stroke="#9aa4ad" stroke-width="3"/>`;
    return svg(s);
  }

  // ---------- grinders ----------
  function grinder(t) {
    let s = shadow(120, 46);
    if (t === 0) {
      s += `<path d="M98 22h44l-8 34h-28z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 50, 10, 8);
      s += `<rect x="104" y="54" width="32" height="8" fill="url(#gaChrome)"/><path d="M92 62h56v66q0 8-8 8h-40q-8 0-8-8z" fill="url(#gaOnyx)"/><path d="M92 62h10v74h-2q-8 0-8-8z" fill="#fff" opacity=".12"/>`;
      s += `<circle cx="120" cy="84" r="11" fill="url(#gaChrome)"/><circle cx="120" cy="84" r="6" fill="#26262a"/><line x1="120" y1="84" x2="126" y2="80" stroke="#e2564a" stroke-width="2"/>`;
      s += plate(120, 110, 50, 'MOLVANE', '#141317', '#e8d8c0', 8);
      s += `<rect x="114" y="136" width="12" height="8" fill="url(#gaSteel)"/><path d="M96 144h48v6q0 6-6 6h-36q-6 0-6-6z" fill="url(#gaChrome)"/><rect x="88" y="156" width="64" height="10" rx="3" fill="url(#gaOnyx)"/>`;
    } else if (t === 1) {
      s += `<path d="M90 6h60l-10 40h-40z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 40, 16, 9);
      s += `<rect x="96" y="44" width="48" height="10" rx="2" fill="url(#gaChrome)"/><path d="M84 54h72v82q0 10-10 10h-52q-10 0-10-10z" fill="url(#gaOnyx)"/>`;
      s += `<rect x="84" y="54" width="72" height="18" fill="url(#gaChrome)"/><text x="120" y="67" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">MOLVANE 83</text>`;
      s += `<circle cx="120" cy="98" r="15" fill="url(#gaChrome)"/><circle cx="120" cy="98" r="9" fill="#1d1816"/>` + Array.from({ length: 12 }, (_, i) => `<line x1="${120 + Math.cos(i * .52) * 12}" y1="${98 + Math.sin(i * .52) * 12}" x2="${120 + Math.cos(i * .52) * 14.5}" y2="${98 + Math.sin(i * .52) * 14.5}" stroke="#7d868e" stroke-width="1.2"/>`).join('') + `<line x1="120" y1="98" x2="127" y2="93" stroke="#e2564a" stroke-width="2"/>`;
      s += `<rect x="112" y="124" width="16" height="10" fill="url(#gaSteel)"/><path d="M100 136l-8 14h56l-8-14z" fill="url(#gaChrome)"/><rect x="80" y="154" width="80" height="12" rx="4" fill="url(#gaOnyx)"/>`;
    } else {
      s += `<path d="M98 8h44l-6 30h-32z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2"/>` + beans(118, 32, 8, 8);
      s += `<rect x="82" y="38" width="76" height="98" rx="12" fill="url(#gaChromeV)"/><rect x="82" y="38" width="76" height="98" rx="12" fill="url(#gaBrushed)"/><rect x="90" y="46" width="60" height="30" rx="6" fill="#0d1f1c"/><text x="120" y="68" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="17" fill="#5be3c7">18.0g</text>`;
      s += `<circle cx="120" cy="94" r="8" fill="#2aa392"/><path d="M116 94l3 3 5-6" stroke="#fff" stroke-width="2" fill="none"/>`;
      s += plate(120, 116, 64, 'MOLVANE ESATTO', '#141317', '#ffd56b', 7.5);
      s += `<path d="M104 136h32l-4 8h-24z" fill="url(#gaSteel)"/><rect x="88" y="150" width="64" height="5" rx="2" fill="#141317"/><rect x="84" y="155" width="72" height="11" rx="4" fill="url(#gaChrome)"/><text x="120" y="164" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="6.5" fill="#3a2116">SCALE</text>`;
    }
    return svg(s);
  }

  // ---------- distribution ----------
  function dist(t) {
    const basket = (cy, uneven) => `<ellipse cx="120" cy="${cy + 8}" rx="44" ry="13" fill="url(#gaSteel)"/><ellipse cx="120" cy="${cy}" rx="44" ry="14" fill="url(#gaChrome)"/><ellipse cx="120" cy="${cy}" rx="37" ry="11" fill="#5a3320"/>` +
      (uneven ? `<path d="M88 ${cy}q8-9 18-3t18-4 22 6" fill="none" stroke="#8a5634" stroke-width="5" stroke-linecap="round"/><circle cx="135" cy="${cy - 2}" r="3" fill="#7a4a2c"/><circle cx="104" cy="${cy + 3}" r="2.5" fill="#7a4a2c"/>` : `<ellipse cx="120" cy="${cy}" rx="34" ry="9" fill="none" stroke="#7a4a2c" stroke-width="1.5"/><ellipse cx="120" cy="${cy}" rx="22" ry="6" fill="none" stroke="#7a4a2c" stroke-width="1.2"/>`);
    let s = shadow(120, 50);
    if (t === 0) s += basket(138, true) + `<path d="M140 128c6-28 14-56 18-70 3-9 14-7 13 2l-6 40c8-2 16 2 17 10l2 18" fill="#e9b48f" stroke="#c98a6a" stroke-width="2"/><path d="M155 62q3-3 6 0" stroke="#fff" stroke-width="1.5" opacity=".6" fill="none"/>`;
    if (t === 1) s += basket(146, false) + `<ellipse cx="120" cy="116" rx="44" ry="13" fill="url(#gaSteel)"/><rect x="76" y="88" width="88" height="28" fill="url(#gaChromeV)"/><rect x="76" y="88" width="88" height="28" fill="url(#gaBrushed)"/><ellipse cx="120" cy="88" rx="44" ry="13" fill="url(#gaOnyx)"/>` +
      Array.from({ length: 4 }, (_, i) => `<path d="M${92 + i * 18} 82q6 6 12 0" fill="none" stroke="#5a5962" stroke-width="2"/>`).join('') + `<text x="120" y="107" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">LIVELLO PALMO</text>`;
    return svg(s);
  }

  // ---------- prep tools (Dev build 126): bean mist spray (Rugiada), WDT (Livello), puck screen (Rete) ----------
  const bed = (cx, cy, kind) => `<ellipse cx="${cx}" cy="${cy + 8}" rx="44" ry="13" fill="url(#gaSteel)"/><ellipse cx="${cx}" cy="${cy}" rx="44" ry="14" fill="url(#gaChrome)"/><ellipse cx="${cx}" cy="${cy}" rx="37" ry="11" fill="#5a3320"/>` +
    (kind === 'clumps' ? [[-18, -2, 5], [6, 3, 4], [20, -3, 4.5], [-4, -5, 3.5], [-24, 4, 3]].map(([dx, dy, r]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${r}" fill="#3e2214"/><circle cx="${cx + dx - r * .3}" cy="${cy + dy - r * .3}" r="${r * .35}" fill="#7a4a2c"/>`).join('')
      : kind === 'fluffy' ? Array.from({ length: 22 }, (_, i) => `<circle cx="${cx + Math.cos(i * 2.4) * (i % 5 + 1) * 6}" cy="${cy + Math.sin(i * 2.4) * (i % 5 + 1) * 1.8}" r="1.1" fill="#7a4a2c"/>`).join('')
      : `<ellipse cx="${cx}" cy="${cy}" rx="30" ry="8" fill="none" stroke="#7a4a2c" stroke-width="1.4"/><ellipse cx="${cx}" cy="${cy}" rx="18" ry="5" fill="none" stroke="#7a4a2c" stroke-width="1.1"/>`);
  function spray(t) {
    let s = shadow(120, 46);
    if (t === 0) {
      s += `<rect x="96" y="20" width="48" height="40" rx="8" fill="url(#gaOnyx)"/><path d="M112 60h16l-3 34h-10z" fill="url(#gaSteel)"/>` +
        [[106, 70], [134, 76], [109, 88], [131, 92], [104, 100], [138, 104], [120, 104]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 + (i % 3) * .5}" fill="#5a3320"/>`).join('') +
        `<path d="M86 64l8 8-6 2 8 10" stroke="#f2b632" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M156 70l-8 8 6 2-8 10" stroke="#f2b632" stroke-width="3" fill="none" stroke-linejoin="round"/>` +
        `<path d="M90 130h60l-6 34h-48z" fill="url(#gaSteel)"/><path d="M98 132q8-12 14-4t12-6 18 8" fill="#5a3320"/><circle cx="104" cy="126" r="3" fill="#3e2214"/><circle cx="134" cy="124" r="3.5" fill="#3e2214"/>`;
    } else if (t === 1) {
      s += `<path d="M98 74q0-10 10-12h24q10 2 10 12v86q0 6-6 6h-32q-6 0-6-6z" fill="#eaf5f8" stroke="#a9c3cc" stroke-width="2"/><rect x="98" y="96" width="44" height="34" fill="url(#gaTeal)"/>` +
        `<text x="120" y="111" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#fff">RUGIADA</text><text x="120" y="124" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#dff7f2">BEAN MIST</text>` +
        `<rect x="110" y="48" width="20" height="14" fill="#d6e4e8"/><path d="M104 48v-18h30l14 9v6h-18v3z" fill="#fff" stroke="#a9c3cc" stroke-width="2"/><path d="M116 48q-2 14-12 18" stroke="#2aa392" stroke-width="6" fill="none" stroke-linecap="round"/>` +
        [[160, 34, 5], [172, 28, 6], [176, 42, 5], [186, 34, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bfe8fb" opacity=".7"/>`).join('');
    } else if (t === 2) {
      s += `<path d="M100 80q0-12 12-14h16q12 2 12 14v80q0 6-6 6h-28q-6 0-6-6z" fill="#b9772f"/><path d="M100 80q0-12 12-14h16q12 2 12 14v80q0 6-6 6h-28q-6 0-6-6z" fill="url(#gaGlass)"/>` +
        `<rect x="106" y="100" width="28" height="36" rx="3" fill="#fbf4e6"/><text x="120" y="115" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="7.5" fill="#7a4a1a">RUGIADA</text><text x="120" y="127" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="7.5" fill="#b9772f">VETRO</text>` +
        `<rect x="112" y="50" width="16" height="16" fill="url(#gaChromeV)"/><rect x="108" y="34" width="24" height="18" rx="5" fill="url(#gaChrome)"/><path d="M132 42h12" stroke="#8e979f" stroke-width="4" stroke-linecap="round"/>` +
        Array.from({ length: 14 }, (_, i) => `<circle cx="${152 + (i % 5) * 9 + (i % 2) * 3}" cy="${32 + Math.floor(i / 5) * 9 + (i % 3)}" r="${2 - (i % 5) * .25}" fill="#bfe8fb" opacity=".8"/>`).join('');
    } else {
      s += `<path d="M84 14h72l-10 46h-52z" fill="url(#gaGlass)" stroke="#c9d3da" stroke-width="3"/>` + Array.from({ length: 10 }, (_, i) => `<ellipse cx="${100 + (i % 5) * 10}" cy="${48 - Math.floor(i / 5) * 9}" rx="5" ry="3.6" fill="#6b3a22"/>`).join('') +
        `<rect x="88" y="60" width="64" height="106" rx="12" fill="url(#gaChromeV)"/><rect x="88" y="60" width="64" height="106" rx="12" fill="url(#gaBrushed)"/>` +
        `<rect x="160" y="40" width="26" height="54" rx="9" fill="url(#gaChromeV)"/><path d="M173 54q-8 12 0 18q8-6 0-18z" fill="#5fb8e0"/><circle cx="173" cy="84" r="3" fill="#5be3c7"/><path d="M168 40q-4-24-24-22" stroke="url(#gaChromeV)" stroke-width="5" fill="none"/>` +
        Array.from({ length: 8 }, (_, i) => `<circle cx="${104 + (i % 4) * 10}" cy="${26 + Math.floor(i / 4) * 8}" r="1.8" fill="#bfe8fb" stroke="#5fb8e0" stroke-width=".8"/>`).join('') +
        plate(120, 120, 56, 'RUGIADA AUTO', '#141317', '#9fe3f7', 7.5);
    }
    return svg(s);
  }
  function wdt(t) {
    let s = shadow(120, 52);
    if (t === 0) s += bed(120, 140, 'clumps') + `<text x="120" y="92" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="13" fill="currentColor" fill-opacity=".6">clumps</text>`;
    if (t === 1) s += bed(120, 146, 'clumps') + `<rect x="100" y="34" width="40" height="32" rx="16" fill="url(#gaWalnut)"/><rect x="102" y="64" width="36" height="9" rx="3" fill="url(#gaGold)"/>` +
      [-12, -4, 4, 12].map(o => `<line x1="${120 + o}" y1="73" x2="${120 + o}" y2="138" stroke="#c9d0d6" stroke-width="2.2"/>`).join('') + plate(120, 50, 36, 'LIVELLO', 'rgba(0,0,0,0)', '#ffe08a', 7);
    if (t === 2) s += bed(92, 146, 'even') + `<ellipse cx="170" cy="118" rx="20" ry="5" fill="#2b2b2e"/>` +
      `<rect x="162" y="56" width="16" height="44" rx="8" fill="url(#gaOnyx)"/><circle cx="170" cy="56" r="5" fill="url(#gaGold)"/><rect x="158" y="98" width="24" height="7" rx="2" fill="url(#gaGold)"/>` +
      Array.from({ length: 10 }, (_, i) => `<line x1="${161 + i * 2}" y1="105" x2="${161 + i * 2}" y2="150" stroke="#e6ebef" stroke-width=".9"/>`).join('') +
      `<path d="M150 118h40l-4 48h-32z" fill="url(#gaChromeV)"/><path d="M150 118h40" stroke="#fff" stroke-width="1.5" opacity=".7"/>` + plate(170, 146, 34, 'FINO', 'rgba(0,0,0,0)', '#3a2116', 7);
    if (t === 3) s += bed(120, 148, 'fluffy') + `<ellipse cx="120" cy="124" rx="26" ry="5" fill="none" stroke="#c9d0d6" stroke-width="1.5" stroke-dasharray="4 4"/>` +
      Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3 + 0.4, ox = Math.cos(a) * 14; return `<line x1="${120 + ox}" y1="96" x2="${120 + ox}" y2="${136 + Math.sin(a) * 4}" stroke="#e6ebef" stroke-width="2" opacity="${0.55 + Math.sin(a) * 0.4}"/>`; }).join('') +
      `<rect x="96" y="30" width="48" height="56" rx="12" fill="url(#gaOnyx)"/><rect x="94" y="84" width="52" height="12" rx="4" fill="url(#gaChromeV)"/><rect x="96" y="44" width="48" height="6" fill="url(#gaGold)"/><circle cx="120" cy="26" r="9" fill="url(#gaGold)"/>` +
      `<text x="120" y="70" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#ffd56b">ORBITA</text><path d="M66 92a54 16 0 0 1 22-12M174 92a54 16 0 0 0-22-12" stroke="#2aa392" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    return svg(s);
  }
  function screen(t) {
    let s = shadow(120, 56);
    if (t === 0) s += bed(120, 140, 'even') + `<path d="M120 30v92" stroke="#9cc6d8" stroke-width="7" stroke-dasharray="10 5"/><circle cx="120" cy="138" r="9" fill="#2a170d"/><path d="M128 136q10 4 18 0M112 140q-8 4-16 0" stroke="#d9a36a" stroke-width="2" fill="none"/>` +
      `<text x="120" y="22" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="11" fill="currentColor" fill-opacity=".6">water hits one spot</text>`;
    const disc = (fill, holes, label, ink) => `<ellipse cx="120" cy="124" rx="70" ry="24" fill="url(#gaSteel)"/><ellipse cx="120" cy="118" rx="70" ry="24" fill="url(#gaChrome)"/><ellipse cx="120" cy="118" rx="62" ry="20" fill="${fill}"/>${holes}` +
      plate(120, 154, 64, label, 'rgba(0,0,0,0)', ink, 8);
    if (t === 1) s += disc('#d9dee2', Array.from({ length: 9 }, (_, i) => `<path d="M${68 + i * 13} ${118 - Math.sqrt(Math.max(0, 1 - ((i - 4) / 4.6) ** 2)) * 18}v${Math.sqrt(Math.max(0, 1 - ((i - 4) / 4.6) ** 2)) * 36}" stroke="#9aa3ab" stroke-width="1"/>`).join('') + [-12, -6, 0, 6, 12].map(o => `<path d="M${120 - Math.sqrt(Math.max(0, 1 - (o / 20) ** 2)) * 60} ${118 + o}h${Math.sqrt(Math.max(0, 1 - (o / 20) ** 2)) * 120}" stroke="#9aa3ab" stroke-width="1"/>`).join(''), 'RETE 1.0', '#3a2116');
    if (t === 2) s += disc('#9aa1a8', Array.from({ length: 60 }, (_, i) => `<circle cx="${120 + Math.cos(i * 2.4) * (i % 6 + 1) * 9.5}" cy="${118 + Math.sin(i * 2.4) * (i % 6 + 1) * 3}" r=".9" fill="#d5dade"/>`).join(''), 'RETE SINTER', '#3a2116');
    if (t === 3) s += `<rect x="70" y="30" width="100" height="40" rx="8" fill="url(#gaChromeV)"/><rect x="84" y="70" width="72" height="16" fill="url(#gaSteel)"/><ellipse cx="120" cy="92" rx="44" ry="10" fill="url(#gaChrome)"/><ellipse cx="120" cy="96" rx="40" ry="8" fill="url(#gaGold)"/>` +
      Array.from({ length: 7 }, (_, i) => `<path d="M${92 + i * 9.3} 92v8" stroke="#9c6a1c" stroke-width=".8"/>`).join('') +
      `<path d="M112 112v18a8 8 0 0 0 16 0v-18" stroke="#e2564a" stroke-width="8" fill="none"/><rect x="108" y="108" width="8" height="8" fill="url(#gaChrome)"/><rect x="124" y="108" width="8" height="8" fill="url(#gaChrome)"/>` +
      plate(120, 50, 70, 'RETE MAGNETE', '#141317', '#ffd56b', 7.5) + plate(120, 156, 90, 'stays in the group', 'rgba(0,0,0,0)', '#7a5a3a', 7);
    return svg(s);
  }

  // ---------- tampers ----------
  function tamper(t) {
    let s = shadow(120, 40);
    if (t === 0) s += `<path d="M106 28q14-18 28 0l6 70h-40z" fill="url(#gaWalnut)"/><path d="M110 30q5-6 10-8" stroke="#fff" opacity=".3" stroke-width="3" fill="none"/><rect x="112" y="96" width="16" height="16" fill="url(#gaSteel)"/><ellipse cx="120" cy="134" rx="38" ry="8" fill="url(#gaSteel)"/><rect x="82" y="112" width="76" height="22" fill="url(#gaChromeV)"/><ellipse cx="120" cy="112" rx="38" ry="8" fill="url(#gaChrome)"/>` + plate(120, 124, 44, 'PRESSA 58', 'rgba(0,0,0,0)', '#3a2116', 8);
    if (t === 1) s += `<path d="M104 18q16-20 32 0l6 64h-44z" fill="url(#gaOnyx)"/><rect x="98" y="80" width="44" height="10" rx="2" fill="url(#gaGold)"/><rect x="92" y="90" width="56" height="28" rx="4" fill="url(#gaChromeV)"/>` +
      Array.from({ length: 5 }, (_, i) => `<rect x="${97 + i * 10}" y="94" width="5" height="20" rx="2" fill="#8e979f" opacity=".55"/>`).join('') +
      `<ellipse cx="120" cy="140" rx="38" ry="8" fill="url(#gaSteel)"/><rect x="82" y="120" width="76" height="20" fill="url(#gaChromeV)"/><ellipse cx="120" cy="120" rx="38" ry="8" fill="url(#gaChrome)"/>` + plate(120, 131, 70, 'PRESSA CLICK 15 KG', 'rgba(0,0,0,0)', '#3a2116', 7) + `<text x="120" y="52" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd56b">P</text>`;
    return svg(s);
  }

  // ---------- portafilters ----------
  function portafilter(t) {
    let s = shadow(110, 70);
    s += `<rect x="128" y="88" width="88" height="16" rx="8" fill="${t ? 'url(#gaWalnut)' : '#1d1816'}"/><rect x="120" y="90" width="14" height="12" fill="url(#gaSteel)"/>`;
    s += `<path d="M42 78h84l-8 30q-34 14-68 0z" fill="url(#gaSteel)"/><ellipse cx="84" cy="78" rx="42" ry="10" fill="url(#gaChrome)"/><ellipse cx="84" cy="78" rx="35" ry="7" fill="#5a3320"/>`;
    if (t === 0) s += `<path d="M76 112l-6 14h-8l4-14zM92 112l6 14h8l-4-14z" fill="url(#gaSteel)"/><circle cx="66" cy="130" r="3" fill="#c98a4b"/><circle cx="102" cy="130" r="3" fill="#c98a4b"/>`;
    if (t === 1) s += `<ellipse cx="84" cy="110" rx="30" ry="5" fill="#2b2b2e"/><path d="M70 112q14 26 28 0" fill="#c98a4b"/><path d="M80 118v18M88 118v18" stroke="#b87a3d" stroke-width="3" stroke-linecap="round"/>`;
    s += plate(174, 96, 40, t ? 'NUDO' : 'BREVORA', 'rgba(0,0,0,0)', t ? '#ffd56b' : '#c9b39a', 7);
    return svg(s);
  }

  // ---------- scales ----------
  function scale(t) {
    let s = shadow(120, 60);
    if (t === 0) s += tray(60, 120, 128) + `<rect x="60" y="140" width="120" height="16" rx="4" fill="url(#gaSteel)"/><rect x="104" y="143" width="32" height="10" rx="2" fill="#0d1f1c"/><text x="120" y="151" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7.5" fill="#5be3c7">36g?</text>` + cup(120, 128, 1.6);
    if (t === 1) s += `<rect x="58" y="120" width="124" height="36" rx="8" fill="url(#gaOnyx)"/><rect x="64" y="114" width="112" height="10" rx="4" fill="url(#gaOnyxS)"/><rect x="72" y="128" width="96" height="20" rx="4" fill="#0d1f1c"/><text x="96" y="143" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#5be3c7">0:28</text><text x="146" y="143" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#fbf6ec">36.0g</text>` + plate(120, 117, 48, 'GRAMMO', 'rgba(0,0,0,0)', '#c9b39a', 6.5) + cup(120, 114, 1.6);
    if (t === 2) s += `<ellipse cx="120" cy="140" rx="70" ry="14" fill="url(#gaGlowT)"/><rect x="56" y="118" width="128" height="38" rx="10" fill="url(#gaChromeV)"/><rect x="62" y="112" width="116" height="10" rx="5" fill="url(#gaOnyx)"/><rect x="70" y="126" width="100" height="22" rx="5" fill="#0d1f1c"/><text x="120" y="142" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#5be3c7">36.0g  AUTO</text><circle cx="172" cy="137" r="3" fill="#5be3c7"/>` + plate(120, 163, 66, 'GRAMMO AUTO', 'rgba(0,0,0,0)', '#3a2116', 7) + cup(120, 112, 1.6);
    return svg(s);
  }

  // ---------- pitchers ----------
  function pitcherShape(x, y, s, fill, spout) {
    const sp = spout === 'sharp' ? `l20-14l-6 16` : `l14-10l-2 14`;
    return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30 -60h52${sp}l-6 56q-1 8-9 8h-34q-8 0-9-8z" fill="${fill}"/><path d="M-30 -60l4 64q1 6 6 6h4l-4-70z" fill="#fff" opacity=".28"/><path d="M-31 -46q-24 2-22 22t24 18" fill="none" stroke="${fill}" stroke-width="7"/><ellipse cx="-4" cy="-60" rx="26" ry="5" fill="#000" opacity=".18"/></g>`;
  }
  function pitcher(t) {
    let s = shadow(120, 50);
    if (t === 0) s += pitcherShape(124, 160, 1.15, 'url(#gaSteel)', 'wide') + plate(120, 120, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#5a5962', 7);
    if (t === 1) s += pitcherShape(124, 160, 1.15, 'url(#gaOnyxS)', 'sharp') + plate(120, 120, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#e8d8c0', 7) + `<text x="120" y="134" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#c9b39a">PUNTA</text>`;
    if (t === 2) s += shadow(70, 30) + pitcherShape(72, 162, .9, 'url(#gaSteel)', 'sharp') + pitcherShape(140, 164, 1.25, 'url(#gaCopper)', 'sharp') + plate(136, 118, 46, 'CIGNETTA', 'rgba(0,0,0,0)', '#5a2a14', 7) + `<text x="136" y="132" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="7" fill="#5a2a14">GARA 600</text>`;
    return svg(s);
  }

  // ---------- thermometers ----------
  function thermo(t) {
    let s = shadow(120, 50);
    if (t === 0) s += pitcherShape(124, 160, 1.1, 'url(#gaSteel)', 'wide') + `<path d="M64 128c4-18 16-26 30-24l20 4c6 1 6 9 0 10l-16-1 18 6c6 2 4 10-2 9l-20-3" fill="#e9b48f" stroke="#c98a6a" stroke-width="2"/><text x="64" y="58" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="18" fill="currentColor" fill-opacity=".6">~60°?</text>`;
    if (t === 1) s += pitcherShape(124, 160, 1.1, 'url(#gaSteel)', 'wide') + `<line x1="112" y1="40" x2="112" y2="130" stroke="url(#gaChromeV)" stroke-width="4"/><rect x="104" y="64" width="16" height="8" rx="2" fill="url(#gaChrome)"/>` + gauge(112, 30, 14, 'url(#gaChrome)', -1.2) + `<text x="140" y="34" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="12" fill="currentColor" fill-opacity=".7">60°C</text>`;
    if (t === 2) s += `<path d="M150 6v60q0 10-10 10h-20" fill="none" stroke="url(#gaChromeV)" stroke-width="9" stroke-linecap="round"/><rect x="138" y="2" width="24" height="14" rx="4" fill="url(#gaOnyx)"/>` +
      `<circle cx="108" cy="70" r="24" fill="url(#gaGlowT)"/><circle cx="108" cy="70" r="14" fill="#0d1f1c" stroke="url(#gaChrome)" stroke-width="3"/><text x="108" y="74" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#5be3c7">60°</text>` +
      `<path d="M120 76v28" stroke="url(#gaChromeV)" stroke-width="5" stroke-linecap="round"/>` + pitcherShape(124, 164, 1, 'url(#gaSteel)', 'sharp') + `<path d="M108 104q4 -10 10 -4q6 -8 10 2" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>` + plate(120, 26, 70, 'BREVORA AUTOSTEAM', 'rgba(0,0,0,0)', 'currentColor', 6.5);
    return svg(s);
  }

  // ---------- café ----------
  function counter(t) {
    const n = t + 3; let s = `<rect x="6" y="96" width="228" height="22" rx="4" fill="url(#gaMarble)"/><path d="M30 100q30 6 60 2t70 4 60-4" stroke="#cfc4b6" stroke-width="1.5" fill="none"/><rect x="6" y="118" width="228" height="44" fill="url(#gaWalnut)"/><rect x="6" y="118" width="228" height="5" fill="url(#gaGold)"/>`;
    for (let i = 0; i < n; i++) { const x = 20 + (i + .5) * 200 / n; s += `<ellipse cx="${x}" cy="108" rx="${Math.min(15, 90 / n)}" ry="4" fill="#000" opacity=".12"/>` + cup(x, 106, 1.3); s += `<circle cx="${x}" cy="140" r="9" fill="url(#gaGold)"/><text x="${x}" y="144" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="10" fill="#3a2116">${i + 1}</text>`; }
    return svg(s);
  }
  function plant(x, y, s = 1) { return `<g transform="translate(${x},${y}) scale(${s})"><line x1="0" y1="-40" x2="0" y2="-12" stroke="#5a3320" stroke-width="1.5"/><path d="M-12 -12h24l-4 16h-16z" fill="#c9653f"/>` + [-16, -8, 0, 8, 16].map((dx, i) => `<path d="M${dx / 3} 2q${dx} ${12 + i * 3} ${dx * 1.2} ${28 + (i % 2) * 10}" fill="none" stroke="#3f9a5a" stroke-width="3.4" stroke-linecap="round"/>`).join('') + `</g>`; }
  function art(x, y) { return `<rect x="${x}" y="${y}" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="${x + 5}" y="${y + 5}" width="46" height="34" fill="#f6dcb4"/><circle cx="${x + 18}" cy="${y + 17}" r="7" fill="#e8885a"/><path d="M${x + 5} ${y + 39}q12-16 22-8t24-10v18z" fill="#2aa392"/>`; }
  function decor(t) {
    if (t === 0) return svg(`<rect x="20" y="10" width="200" height="150" fill="#f3ede2"/><path d="M20 10h200M20 160h200" stroke="#d9cfbf"/><circle cx="120" cy="60" r="2.5" fill="#8a7a66"/><text x="120" y="110" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="14" fill="#a69580">Bare walls</text>`);
    let s = `<rect x="10" y="4" width="220" height="162" rx="6" fill="#efe3cf"/><rect x="10" y="130" width="220" height="36" fill="url(#gaWalnut)"/>`;
    s += plant(46, 48) + plant(194, 48);
    if (t >= 2) s += art(92, 26) + `<rect x="152" y="40" width="26" height="34" rx="2" fill="url(#gaGold)"/><rect x="155" y="43" width="20" height="28" fill="#2aa392"/><circle cx="165" cy="54" r="5" fill="#f2b632"/>`;
    if (t >= 3) s += `<ellipse cx="120" cy="164" rx="80" ry="5" fill="#000" opacity=".25"/><path d="M48 118q0-18 18-18h108q18 0 18 18v12H48z" fill="url(#gaVelvet)"/><rect x="40" y="112" width="20" height="42" rx="10" fill="url(#gaVelvet)"/><rect x="180" y="112" width="20" height="42" rx="10" fill="url(#gaVelvet)"/><rect x="56" y="128" width="128" height="22" rx="6" fill="#1f7a6b"/>` + [82, 120, 158].map(x => `<circle cx="${x}" cy="112" r="2" fill="#0f4a41"/>`).join('') + `<rect x="54" y="150" width="6" height="12" fill="url(#gaGold)"/><rect x="180" y="150" width="6" height="12" fill="url(#gaGold)"/><path d="M200 84v76M196 84h8" stroke="url(#gaGold)" stroke-width="3"/><path d="M188 66h24l-6 18h-12z" fill="#f2d08a"/><ellipse cx="200" cy="84" rx="22" ry="8" fill="rgba(255,214,140,.35)"/>`;
    return svg(s);
  }
  function lounge(t) {
    if (t === 0) return ghost('No waiting area yet');
    const seats = t + 1, bw = 64 + seats * 24, bx = t >= 2 ? 14 : 40;
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="6" y="138" width="228" height="28" fill="url(#gaWalnut)"/>`;
    s += `<rect x="${bx}" y="104" width="${bw}" height="22" rx="8" fill="#a8543a"/><rect x="${bx}" y="92" width="${bw}" height="16" rx="7" fill="#c96a4a"/><rect x="${bx}" y="126" width="${bw}" height="8" fill="#6e3c26"/><rect x="${bx + 4}" y="134" width="6" height="12" fill="#6e3c26"/><rect x="${bx + bw - 10}" y="134" width="6" height="12" fill="#6e3c26"/>`;
    for (let i = 0; i < seats; i++) s += `<rect x="${bx + 6 + i * (bw - 12) / seats}" y="80" width="${(bw - 12) / seats - 4}" height="16" rx="6" fill="#d98364"/>`;
    // magazine rack
    const mx = bx + bw + 8; s += `<rect x="${mx}" y="96" width="34" height="42" rx="2" fill="url(#gaWalnut)"/>` + [['#e2564a', -10], ['#2aa392', 0], ['#5b6fd6', 10]].map(([c, r], i) => `<g transform="rotate(${r} ${mx + 17} 110)"><rect x="${mx + 6 + i * 4}" y="${78 + i * 2}" width="16" height="22" rx="1.5" fill="${c}"/><rect x="${mx + 8 + i * 4}" y="${80 + i * 2}" width="12" height="3.5" fill="#fff"/></g>`).join('') + `<text x="${mx + 17}" y="126" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="8" fill="#ffe08a">CREMA</text>`;
    if (t >= 2) s += `<ellipse cx="188" cy="150" rx="30" ry="5" fill="#000" opacity=".2"/><rect x="186" y="122" width="4" height="26" fill="#6e3c26"/><ellipse cx="188" cy="120" rx="30" ry="8" fill="url(#gaWalnut)"/><g transform="translate(176,108) skewX(-20)"><rect width="26" height="12" fill="#f6dcb4" stroke="#8a5a36"/>` + [0, 1, 2, 3, 4].map(i => `<rect x="${i * 5.2}" y="${i % 2 ? 6 : 0}" width="5.2" height="6" fill="#c9653f"/>`).join('') + `</g><rect x="206" y="104" width="9" height="9" rx="2" fill="#fff" stroke="#3a2116"/><circle cx="210.5" cy="108.5" r="1.3" fill="#3a2116"/>`;
    if (t >= 3) s += `<rect x="18" y="16" width="120" height="58" rx="4" fill="#2b2140"/><rect x="23" y="21" width="110" height="48" rx="3" fill="none" stroke="#ff6fb5" stroke-width="2" stroke-dasharray="4 3"/><path d="M58 50 C44 38 52 28 58 35 C64 28 72 38 58 50z" fill="#ff6fb5"/><text x="102" y="42" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd76a">#Barista</text><text x="102" y="56" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#ffd76a">City</text><line x1="160" y1="88" x2="160" y2="40" stroke="#555" stroke-width="3"/><circle cx="160" cy="30" r="14" fill="none" stroke="#fff6d8" stroke-width="5"/><circle cx="160" cy="30" r="5" fill="#3a3a44"/><path d="M150 90h20" stroke="#555" stroke-width="3"/>`;
    else s += `<rect x="150" y="22" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="155" y="27" width="46" height="34" fill="#f6dcb4"/><circle cx="168" cy="40" r="7" fill="#e8885a"/><path d="M155 61q12-16 22-8t24-10v18z" fill="#2aa392"/>`;
    return svg(s);
  }
  function tipjar(t) {
    if (t === 0) return ghost('No tip jar yet');
    return svg(shadow(120, 34) + `<path d="M92 50h56v8q8 6 8 20v62q0 18-18 18h-36q-18 0-18-18V78q0-14 8-20z" fill="url(#gaGlass)" stroke="#b9c2c9" stroke-width="2.5"/>` +
      [[108, 150], [126, 152], [118, 140], [134, 140], [104, 138], [122, 128]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="4" fill="url(#gaGold)" stroke="#9c6a1c" stroke-width="1"/>`).join('') +
      `<path d="M112 116h20v10h-20z" fill="#7fbf7a" transform="rotate(-12 122 121)"/><rect x="90" y="44" width="60" height="8" rx="3" fill="url(#gaChrome)"/><rect x="96" y="88" width="48" height="20" rx="4" fill="#fbf6ec"/><text x="120" y="102" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#c74a3d">Grazie!</text>`);
  }
  function croissant(x, y, s = 1) { return `<g transform="translate(${x},${y}) scale(${s})"><path d="M-16 4q-6-14 6-16 10-10 20 0 12 2 6 16-16-6-32 0z" fill="#e0a14c"/><path d="M-6 -11q2 8 0 15M4 -11q-2 8 0 15" stroke="#b8752e" stroke-width="2" fill="none"/></g>`; }
  function pastry(t) {
    if (t === 0) return ghost('No pastry case yet');
    return svg(shadow(120, 76) + `<rect x="38" y="150" width="164" height="14" rx="3" fill="url(#gaWalnut)"/><path d="M40 150V74q0-26 26-26h108q26 0 26 26v76z" fill="url(#gaGlass)" stroke="#c9d0d6" stroke-width="3"/>` +
      `<rect x="44" y="108" width="152" height="4" fill="url(#gaChrome)"/>` + croissant(72, 100) + croissant(108, 100) + croissant(146, 100, .9) +
      `<circle cx="78" cy="140" r="11" fill="#7a4a2c"/><circle cx="78" cy="140" r="6" fill="#f6dcb4"/><circle cx="110" cy="140" r="11" fill="#e2564a"/><path d="M100 136q10 6 20 0" stroke="#fff" stroke-width="2" fill="none"/><rect x="132" y="130" width="34" height="18" rx="3" fill="#f2d08a"/><path d="M132 136h34" stroke="#c98a4b" stroke-width="3"/><circle cx="182" cy="140" r="9" fill="#5a3320"/>` +
      `<rect x="44" y="52" width="10" height="94" fill="#fff" opacity=".25"/>` + plate(120, 162, 56, 'FORNO', 'rgba(0,0,0,0)', '#ffe08a', 8));
  }
  function sign(t) {
    if (t === 0) return svg(shadow(120, 54) + `<path d="M76 160l26-130h36l26 130" fill="none" stroke="url(#gaWalnut)" stroke-width="8"/><rect x="82" y="34" width="76" height="104" rx="4" fill="url(#gaWalnut)"/><rect x="88" y="40" width="64" height="92" rx="2" fill="#2b2b2e"/>` +
      `<text x="120" y="64" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="13" fill="#f3ede2">Coffee</text><path d="M98 72h44" stroke="#f3ede2" stroke-width="1.5" stroke-dasharray="3 3"/><text x="120" y="90" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#f2b632">Latte</text><text x="120" y="104" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#f3ede2">Flat white</text><text x="120" y="118" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="700" font-size="9" fill="#e2564a">Mocha</text>`);
    return svg(`<rect x="10" y="10" width="220" height="150" rx="10" fill="#1b1220"/><ellipse cx="120" cy="80" rx="110" ry="60" fill="url(#gaGlowP)"/><ellipse cx="96" cy="82" rx="60" ry="40" fill="url(#gaGlowT)"/>` +
      `<path d="M58 58q-14 0-14 14v16q0 14 14 14h18q14 0 14-14V72q0-14-14-14z" fill="none" stroke="#7af0db" stroke-width="5"/><path d="M90 66q16 0 16 14t-16 14" fill="none" stroke="#7af0db" stroke-width="5"/><path d="M54 52q4-8 0-14M66 52q4-8 0-14M78 52q4-8 0-14" fill="none" stroke="#7af0db" stroke-width="3" stroke-linecap="round"/>` +
      `<text x="166" y="94" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="34" fill="none" stroke="#ff6fb5" stroke-width="2.4">OPEN</text><text x="120" y="138" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="14" fill="#ffd56b">BARISTA CITY</text>`);
  }

  // inside tables and the patio (Dev build 138)
  function chairs(cx, y, col) { return [-1, 1].map(k => `<g transform="translate(${cx + k * 26},${y})"><rect x="-8" y="-4" width="16" height="6" rx="2" fill="${col}"/><rect x="${k > 0 ? 5 : -8}" y="-30" width="3" height="28" rx="1.5" fill="${col}"/><rect x="-7" y="2" width="2.4" height="16" fill="${col}"/><rect x="4.6" y="2" width="2.4" height="16" fill="${col}"/></g>`).join(''); }
  function table(cx, y, top, leg, w = 30) { return `<rect x="${cx - 2}" y="${y}" width="4" height="${F - y}" fill="${leg}"/><ellipse cx="${cx}" cy="${F}" rx="12" ry="3" fill="${leg}"/><ellipse cx="${cx}" cy="${y}" rx="${w}" ry="7" fill="${top}"/>`; }
  function tables(t) {
    if (t === 0) return ghost('No tables yet');
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="6" y="140" width="228" height="26" fill="url(#gaWalnut)"/>`;
    if (t >= 3) s += `<rect x="20" y="18" width="200" height="60" rx="4" fill="#bfe3f2" stroke="url(#gaWalnut)" stroke-width="6"/><path d="M120 18v60M20 48h200" stroke="url(#gaWalnut)" stroke-width="3"/>`;
    else s += `<rect x="150" y="22" width="56" height="44" rx="2" fill="url(#gaGold)"/><rect x="155" y="27" width="46" height="34" fill="#f6dcb4"/><path d="M155 61q12-16 22-8t24-10v18z" fill="#c9653f"/>`;
    const xs = t === 1 ? [120] : t === 2 ? [72, 168] : [52, 120, 188];
    for (const x of xs) s += shadow(x, 34) + chairs(x, 132, '#6e3c26') + table(x, 116, 'url(#gaWalnut)', '#3a2116', t === 3 ? 22 : 30) + cup(x - 8, 114, 0.8) + cup(x + 9, 114, 0.8);
    return svg(s);
  }
  function patio(t) {
    if (t === 0) return ghost('No patio yet');
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#bfe3f2"/><circle cx="200" cy="34" r="14" fill="#ffd34d"/><rect x="6" y="132" width="228" height="34" fill="#c9c2b6"/>` + [30, 70, 110, 150, 190].map(x => `<path d="M${x} 132v34" stroke="#a69f93" stroke-width="1.5"/>`).join('');
    if (t >= 3) s += `<path d="M6 20h228v18H6z" fill="#2aa392"/>` + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${6 + i * 33} 38q16 12 33 0" fill="#1f7a6b"/>`).join('') + `<path d="M14 46q106 22 212 0" fill="none" stroke="#5a5a60" stroke-width="1"/>` + [30, 64, 98, 132, 166, 200].map((x, i) => `<circle cx="${x}" cy="${50 + Math.sin(i / 5 * Math.PI) * 9}" r="3.4" fill="#ffe08a"/>`).join('') + `<rect x="10" y="38" width="5" height="128" fill="#5a5a60"/><rect x="225" y="38" width="5" height="128" fill="#5a5a60"/>`;
    const xs = t === 1 ? [120] : t === 2 ? [72, 168] : [52, 120, 188];
    for (const x of xs) {
      if (t === 2) s += `<line x1="${x}" y1="58" x2="${x}" y2="116" stroke="#6e6e74" stroke-width="3"/><path d="M${x - 40} 64q40 -34 80 0z" fill="#e2564a"/><path d="M${x - 40} 64q10 -6 20 0q10 -6 20 0q10 -6 20 0q10 -6 20 0" fill="#fff" opacity=".4"/>`;
      s += shadow(x, 32) + chairs(x, 132, '#3f7d6e') + table(x, 116, '#e9e4da', '#5a5a60', t === 3 ? 22 : 28) + cup(x - 8, 114, 0.8) + cup(x + 9, 114, 0.8);
    }
    return svg(s);
  }

  // trainee helpers (Dev build 140): aprons with name tags on a hook rail (no characters drawn)
  function helpers(t) {
    if (t === 0) return ghost('No helpers yet');
    const cols = ['#2aa392', '#e2564a', '#f2b632'], names = ['TOTO', 'NING', 'JOJO'], xs = t === 1 ? [120] : t === 2 ? [80, 160] : [56, 120, 184];
    let s = `<rect x="6" y="6" width="228" height="160" rx="6" fill="#efe3cf"/><rect x="18" y="30" width="204" height="10" rx="4" fill="url(#gaWalnut)"/>`;
    xs.forEach((x, i) => { const c = cols[i];
      s += `<circle cx="${x}" cy="35" r="4" fill="url(#gaChrome)"/><path d="M${x - 16} 52q16 -22 32 0" fill="none" stroke="${c}" stroke-width="4"/><path d="M${x - 24} 54h48l6 84q0 8 -8 8h-44q-8 0 -8 -8z" fill="${c}"/>` +
        `<path d="M${x - 24} 62q-16 6 -20 26M${x + 24} 62q16 6 20 26" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><rect x="${x - 15}" y="104" width="30" height="20" rx="4" fill="rgba(255,255,255,.3)"/>` +
        `<rect x="${x - 21}" y="70" width="42" height="16" rx="4" fill="#fbf6ec"/><text x="${x}" y="82" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="11" fill="#3a2116">${names[i]}</text>`; });
    return svg(s);
  }

  return { machine, grinder, dist, tamper, portafilter, scale, pitcher, thermo, counter, decor, lounge, tables, patio, helpers, tipjar, pastry, sign, spray, wdt, screen };
})();

// brand model and short boost tags for each tier (also used by the Upgrade collection page)
const GA_LOOK = {
  machine: [['Brevora Uno', ['1 group', '1 wand']], ['Brevora Duetto', ['2 groups', '2 wands', '+3% shots']], ['Brevora Leva', ['Lever pulls', '+6% shots', 'Faster shots']], ['Brevora Tre', ['3 groups', '+9% shots', 'Fastest steam']]],
  grinder: [['Molvane Cono', ['About 3 s', 'Dose may drift']], ['Molvane 83', ['About 2 s', 'Closer to 18 g']], ['Molvane Esatto', ['Exactly 18.0 g', 'Under 2 s']]],
  spray: [['Static grinder', ['Static', 'Light dose']], ['Rugiada Mist', ['Less static', 'Fuller dose']], ['Rugiada Vetro', ['Almost no static', 'No clumps']], ['Rugiada Auto', ['No static', 'No step', 'Every grind']]],
  wdt: [['Clumpy bed', ['Clumps stay']], ['Livello Ago', ['4 needles', 'Fewer channeled shots']], ['Livello Ago Fino', ['10 fine needles', 'No clumps', 'Faster']], ['Livello Orbita', ['Spinning needles', '0.5 s', 'Perfect bed']]],
  dist: [['Your finger', ['Uneven top']], ['Livello Palmo', ['Flat top', 'Faster tamp']]],
  screen: [['Bare puck', ['Water hits one spot']], ['Rete 1.0', ['Less channeling', 'Steadier time', '+1% shots']], ['Rete Sinter', ['Rare channeling', 'Very steady', '+2% shots']], ['Rete Magnete', ['In the group', 'No step', '+3% shots']]],
  tamper: [['Pressa 58', ['12 to 18 kg']], ['Pressa Click', ['Always 15 kg']]],
  portafilter: [['Brevora spouted', ['Classic']], ['Nudo bottomless', ['+3% shots', 'Spots channeling']]],
  scale: [['Drip-tray scale', ['±2 g']], ['Grammo Timer', ['±1 g', 'Shot timer']], ['Grammo Auto', ['Auto-stop', 'Exact yield']]],
  pitcher: [['Cignetta 350', ['Simple art']], ['Cignetta Punta', ['Finer lines']], ['Cignetta Gara 600', ['Best art', '2 pitchers']]],
  thermo: [['Your hand', ['A few degrees off']], ['Termo Clip', ['±2 °C', 'Milk keeps longer']], ['Brevora AutoSteam', ['Perfect temp', 'Milk keeps 2×']]],
  counter: [['Marble bar · 3', ['3 guests']], ['Marble bar · 4', ['+1 guest']], ['Marble bar · 5', ['+2 guests']], ['Marble bar · 6', ['+3 guests']]],
  decor: [['Bare walls', ['No bonus']], ['Hanging plants', ['Guests wait +10%']], ['Art wall', ['Guests wait +20%']], ['Velvet lounge', ['Guests wait +30%']]],
  lounge: [['Empty corner', ['Full counter: guests walk past']], ['Reading nook', ['2 seats', 'Magazines: +30% patience']], ['Game corner', ['3 seats', 'Board game: 20 s no waiting']], ['Selfie lounge', ['4 seats', 'Selfie wall: +15%, +1 fame']]],
  tables: [['Bare floor', ['Everything to go']], ['Corner table', ['2 seats', 'Table tips']], ['Café pair', ['4 seats', 'More guests come in']], ['Window dining room', ['6 seats', 'Up to 40% more guests']]],
  patio: [['Plain sidewalk', ['No outside seats']], ['Bistro table', ['2 seats outside', 'Seen from the street', 'Closed in rain']], ['Umbrella patio', ['4 seats outside', 'Open in rain']], ['Covered terrace', ['6 seats outside', 'Any weather', 'Tips +50%']]],
  helpers: [['Just you', ['Every drink and chore']], ['Toto, trainee', ['1 helper', 'Cups, syrup, simple drinks', 'Clears tables']], ['Toto and Ning', ['2 helpers', 'Two orders at once']], ['Toto, Ning and Jojo', ['3 helpers', 'A calm bar']]],
  tipjar: [['No tip jar', ['No tips']], ['Grazie jar', ['+20% tips']]],
  pastry: [['No pastries', ['No bonus']], ['Forno case', ['+2 coins a guest']]],
  sign: [['Chalk board', ['No bonus']], ['Neon sign', ['+20% guests']]]
};
// the upgraded machines (early access, build 83): speed and quality on every card
const GA_MACH_NEW = [['Brevora Uno', ['1 group', 'Steam 7 s', 'Shot 9.5 s']], ['Brevora Duetto', ['2 groups', 'Steam 5.8 s', 'Shot 8.2 s', 'Steadier milk', '+3% shots']], ['Brevora Leva', ['Lever pulls', 'Steam 4.8 s', 'Shot 7 s', 'Steadier still', '+6% shots']], ['Brevora Tre', ['3 groups', 'Steam 4 s', 'Shot 6 s', 'Smart screens', 'Most consistent', '+9% shots']]];
const gaL = id => id === 'machine' && machNew() ? GA_MACH_NEW : GA_LOOK[id];
const tierText = (id, k) => { const t = GEAR_BY[id].tiers[k]; return id === 'machine' && machNew() && t.textNew ? t.textNew : t.text; };
// the drawing of one tier, with the shine class for upgraded and top tiers
function gaPic(id, t, big) {
  const g = GEAR_BY[id], p = t / (g.tiers.length - 1), sh = t === 0 ? 0 : p >= 1 ? 2 : p >= 0.5 ? 1 : 0;
  const sp = sh === 2 ? [0, 1, 2].map(k => `<i class="gaSp" style="left:${14 + k * 31}%;top:${14 + (k * 29) % 50}%;animation-delay:${k * 0.8}s"></i>`).join('') : '';
  return `<div class="gaPic${big ? ' big' : ''}${sh ? ' gaSh' + sh : ''}">${t > 0 && t === g.tiers.length - 1 ? '<span class="gaTop">Top tier</span>' : ''}${GA[id](t)}${sp}</div>`;
}
(function () { const d = document.createElement('div'); d.innerHTML = GA_DEFS; document.body.appendChild(d.firstChild); })();
