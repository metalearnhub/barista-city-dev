// ---------------- Premium gear look (Dev build 54, his ask): chrome, brushed steel, brass, walnut ----------------
// Same layout and touch areas as before; only the drawings change. Brands are invented for the game
// (Brevora machines, Molvane grinders, Livello, Pressa, Grammo, Cignetta). Higher tiers get a light sweep,
// top tiers add sparkles, so a screenshot shows a high-level bar.
const PM_DEFS = `<linearGradient id="pmChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".55" stop-color="#9aa4ad"/><stop offset="1" stop-color="#e4e8eb"/></linearGradient>
<linearGradient id="pmChromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e979f"/><stop offset=".35" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#bfc6cc"/><stop offset="1" stop-color="#7f8891"/></linearGradient>
<linearGradient id="pmSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3ab"/><stop offset=".3" stop-color="#eef1f3"/><stop offset=".65" stop-color="#c2c9cf"/><stop offset="1" stop-color="#8a939b"/></linearGradient>
<linearGradient id="pmRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0705f"/><stop offset="1" stop-color="#b83a2f"/></linearGradient>
<linearGradient id="pmIvory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#d9c9ac"/></linearGradient>
<linearGradient id="pmOnyx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3a40"/><stop offset="1" stop-color="#141317"/></linearGradient>
<linearGradient id="pmOnyxS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1a1f"/><stop offset=".3" stop-color="#4a4952"/><stop offset="1" stop-color="#121115"/></linearGradient>
<linearGradient id="pmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#e0a93c"/><stop offset="1" stop-color="#9c6a1c"/></linearGradient>
<linearGradient id="pmCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a95d3a"/><stop offset=".35" stop-color="#f2b493"/><stop offset=".7" stop-color="#c97a53"/><stop offset="1" stop-color="#8a4529"/></linearGradient>
<linearGradient id="pmWalnut" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3420"/><stop offset=".4" stop-color="#9a6440"/><stop offset="1" stop-color="#4a2a18"/></linearGradient>
<linearGradient id="pmGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,.6)"/><stop offset=".3" stop-color="rgba(255,255,255,.14)"/><stop offset="1" stop-color="rgba(255,255,255,.38)"/></linearGradient>
<linearGradient id="pmMarble" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f3"/><stop offset="1" stop-color="#d8cfc2"/></linearGradient>
<linearGradient id="pmVelvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa491"/><stop offset="1" stop-color="#14594f"/></linearGradient>
<linearGradient id="pmSweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,255,255,0)"/><stop offset=".5" stop-color="rgba(255,255,255,.55)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>
<linearGradient id="pmSweep2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(255,250,225,0)"/><stop offset=".5" stop-color="rgba(255,250,225,.85)"/><stop offset="1" stop-color="rgba(255,250,225,0)"/></linearGradient>
<radialGradient id="pmGlowT" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(80,230,205,.6)"/><stop offset="1" stop-color="rgba(80,230,205,0)"/></radialGradient>
<radialGradient id="pmGlowP" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,92,170,.5)"/><stop offset="1" stop-color="rgba(255,92,170,0)"/></radialGradient>
<pattern id="pmBrushed" width="6" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5h6M0 2h4" stroke="#fff" stroke-opacity=".22" stroke-width=".5"/><path d="M2 1.3h4" stroke="#000" stroke-opacity=".08" stroke-width=".5"/></pattern>`;
// how premium a tier is: 0 plain, 1 shine, 2 shine + sparkles (top tier)
const pmRank = id => { const g = GEAR_BY[id], t = tier(id), p = t / (g.tiers.length - 1); return t === 0 ? 0 : p >= 1 ? 2 : p >= 0.5 ? 1 : 0; };
// a light sweep over a shape (CSS-animated transform, for the static scene); clip = an SVG path for the shape
let pmClipN = 0;
function pmSweep(clip, x, y, w, h, rank) {
  if (!rank) return '';
  const id = 'pmC' + (++pmClipN);
  return `<clipPath id="${id}"><path d="${clip}"/></clipPath><g clip-path="url(#${id})" pointer-events="none"><rect class="pmSweep${rank === 2 ? ' pmSweep2' : ''}" x="${x - w * 0.4}" y="${y - 10}" width="${w * 0.35}" height="${h + 20}" fill="url(#${rank === 2 ? 'pmSweep2' : 'pmSweep'})" transform="skewX(-18)" style="--w:${(w * 1.5).toFixed(0)}px"/></g>`;
}
// sparkles (CSS-animated, static scene)
function pmSparks(pts) { return pts.map(([x, y, d], i) => `<path class="pmTw" style="animation-delay:${(d ?? i * 0.7).toFixed(2)}s;transform-origin:${x}px ${y}px" d="M${x} ${y - 6}l1.4 4.6 4.6 1.4-4.6 1.4-1.4 4.6-1.4-4.6-4.6-1.4 4.6-1.4z" fill="#fff" pointer-events="none"/>`).join(''); }
// a sparkle for the live scene, which is redrawn every frame: its size follows the clock instead of CSS
function pmGlint(x, y, phase = 0, size = 1) {
  if (window.matchMedia && pmGlint.rm == null) pmGlint.rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = (performance.now() / 1000 + phase) % 2.6, k = pmGlint.rm ? 0.7 : Math.max(0, Math.sin(t / 2.6 * Math.PI * 2)) * size;
  if (k < 0.05) return '';
  return `<path pointer-events="none" d="M${x} ${y - 6 * k}l${1.4 * k} ${4.6 * k} ${4.6 * k} ${1.4 * k}-${4.6 * k} ${1.4 * k}-${1.4 * k} ${4.6 * k}-${1.4 * k}-${4.6 * k}-${4.6 * k}-${1.4 * k} ${4.6 * k}-${1.4 * k}z" fill="#fff" opacity="${Math.min(1, k + 0.2).toFixed(2)}"/>`;
}
const pmPlate = (x, y, w, txt, bg, ink, fs = 8) => `<rect x="${x - w / 2}" y="${y - 7}" width="${w}" height="14" rx="3" fill="${bg}"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="${fs}" letter-spacing=".6" fill="${ink}">${txt}</text>`;
function pmGauge(x, y, r, rim = 'url(#pmChrome)', needle = -0.7) {
  return `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="${rim}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fbf6ec"/>` +
    [-2.2, -1.6, -1, -0.4, 0.2].map(a => `<line x1="${(x + Math.cos(a) * r * .72).toFixed(1)}" y1="${(y + Math.sin(a) * r * .72).toFixed(1)}" x2="${(x + Math.cos(a) * r * .9).toFixed(1)}" y2="${(y + Math.sin(a) * r * .9).toFixed(1)}" stroke="#3a2116" stroke-width="1"/>`).join('') +
    `<path d="M${x} ${y}L${(x + Math.cos(needle) * r * .8).toFixed(1)} ${(y + Math.sin(needle) * r * .8).toFixed(1)}" stroke="#e2564a" stroke-width="1.8" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2" fill="#3a2116"/>`;
}

// ---------- grinder (box 4..100 x 4..210, spout at x 52 down to the fork at y 182) ----------
function pmGrinder() {
  const t = tier('grinder'), rank = pmRank('grinder');
  const beans = n => Array.from({ length: n }, (_, i) => `<ellipse cx="${36 + (i % 4) * 10 + (Math.floor(i / 4) % 2) * 4}" cy="${33 - Math.floor(i / 4) * 8}" rx="4.6" ry="3.4" fill="#6b3a22" transform="rotate(${(i * 37) % 60 - 30} ${36 + (i % 4) * 10} ${33 - Math.floor(i / 4) * 8})"/>`).join('');
  let s = '';
  const hopper = t === 1 ? 'M20 4h64l-10 38h-44z' : 'M26 6h52l-9 34h-34z';
  s += `<path d="${hopper}" fill="url(#pmGlass)" stroke="#c9d3da" stroke-width="2.5"/>${beans(t === 1 ? 12 : 8)}`;
  const body = t === 2 ? 'url(#pmChromeV)' : 'url(#pmOnyx)';
  s += `<rect x="28" y="38" width="48" height="6" rx="2" fill="url(#pmChrome)"/>`;
  s += `<rect x="12" y="42" width="80" height="94" rx="11" fill="${body}"/>`;
  if (t === 2) s += `<rect x="12" y="42" width="80" height="94" rx="11" fill="url(#pmBrushed)"/>`;
  else s += `<path d="M12 53a11 11 0 0 1 11-11h6v94h-6a11 11 0 0 1-11-11z" fill="#fff" opacity=".12"/>`;
  if (t === 1) s += `<rect x="12" y="42" width="80" height="14" rx="6" fill="url(#pmChrome)"/><text x="52" y="53" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="9" fill="#3a2116">MOLVANE 83</text>`;
  // dose screen and ready light (same place as before)
  s += `<rect x="22" y="${t === 1 ? 60 : 52}" width="60" height="22" rx="4" fill="#0d1f1c" stroke="${t === 2 ? '#5be3c7' : '#2b2b2e'}" stroke-width="1"/><text x="52" y="${t === 1 ? 76 : 68}" text-anchor="middle" font-size="13" font-weight="800" fill="#5be3c7">18.0g</text>`;
  if (t === 0) s += `<circle cx="52" cy="104" r="15" fill="url(#pmChrome)"/><circle cx="52" cy="104" r="9" fill="#26262a"/><path d="M52 104l6-5" stroke="#e2564a" stroke-width="2.4" stroke-linecap="round"/>`;
  else s += `<circle cx="52" cy="104" r="15" fill="url(#pmChrome)"/><circle cx="52" cy="104" r="11" fill="#2aa392"/><path d="M46 104l4 4 8-9" stroke="#fff" stroke-width="3" fill="none"/>`;
  s += pmPlate(52, 126, t === 2 ? 64 : 48, t === 2 ? 'MOLVANE ESATTO' : 'MOLVANE', t === 2 ? '#141317' : 'rgba(0,0,0,0)', t === 2 ? '#ffd56b' : '#e8d8c0', t === 2 ? 7 : 8);
  s += `<path d="M44 136h16l-2 20h-12z" fill="url(#pmSteel)"/><path d="M28 180h48" stroke="url(#pmChrome)" stroke-width="5" stroke-linecap="round"/><rect x="24" y="184" width="56" height="6" rx="3" fill="${t === 2 ? 'url(#pmOnyx)' : '#3a3a3e'}"/>`;
  if (rank) s += pmSweep('M12 53a11 11 0 0 1 11-11h58a11 11 0 0 1 11 11v72a11 11 0 0 1-11 11h-58a11 11 0 0 1-11-11z', 12, 42, 80, 94, rank);
  if (rank === 2) s += pmSparks([[86, 46, 0], [18, 98, 1.1], [80, 132, 1.9]]);
  return s;
}

// ---------- espresso machine (body 156..340 x 22..130, groups at groupXs(), wands at wandXs()) ----------
function pmMachine(gx) {
  const t = tier('machine'), rank = pmRank('machine'), mx0 = 156, mx1 = 340, W = mx1 - mx0;
  const body = ['url(#pmRed)', 'url(#pmRed)', 'url(#pmIvory)', 'url(#pmOnyx)'][t], trim = ['url(#pmChrome)', 'url(#pmChrome)', 'url(#pmGold)', 'url(#pmGold)'][t];
  let s = '';
  // cup rail with warming cups on top (two-group and up)
  if (t >= 1) {
    s += `<rect x="${mx0 + 10}" y="14" width="${W - 20}" height="4" rx="2" fill="${trim}"/>`;
    const n = t === 3 ? 6 : 4; for (let i = 0; i < n; i++) { const x = mx0 + 26 + i * (W - 52) / (n - 1), c = t === 3 ? '#2b2a30' : '#fbf8f2'; s += `<path d="M${x - 6} 6h12l-1.5 8h-9z" fill="${c}"/><ellipse cx="${x}" cy="6" rx="6" ry="1.6" fill="${t === 3 ? '#4a4952' : '#e8dcc8'}"/>`; }
  }
  // spring levers rise from the top of the body
  if (t === 2) gx.forEach(x => { s += `<path d="M${x} 24L${x + 16} 2" stroke="url(#pmChromeV)" stroke-width="5" stroke-linecap="round"/><ellipse cx="${x + 17}" cy="2" rx="6" ry="8" fill="url(#pmWalnut)" transform="rotate(35 ${x + 17} 2)"/>`; });
  const bodyPath = `M${mx0} 130V36a14 14 0 0 1 14-14h${W - 28}a14 14 0 0 1 14 14V130z`;
  s += `<path d="${bodyPath}" fill="${body}"/><path d="M${mx0} 130V36a14 14 0 0 1 14-14h6V130z" fill="#fff" opacity=".16"/>`;
  if (t === 3) s += `<rect x="${mx0 + 8}" y="30" width="${W - 16}" height="28" rx="6" fill="url(#pmChrome)"/><rect x="${mx0 + 8}" y="30" width="${W - 16}" height="28" rx="6" fill="url(#pmBrushed)"/>`;
  if (t === 1) s += `<rect x="${mx0 + 8}" y="32" width="${W - 16}" height="24" rx="6" fill="url(#pmChrome)" opacity=".9"/>`;
  s += `<rect x="${mx0}" y="114" width="${W}" height="16" fill="${trim}"/><rect x="${mx0}" y="114" width="${W}" height="16" fill="url(#pmBrushed)"/>`;
  // gauge (left) and brand plate (where "BARISTA CITY" used to be)
  s += pmGauge(178, 44, 11, t >= 2 ? 'url(#pmGold)' : 'url(#pmChrome)');
  const brand = ['BREVORA', 'BREVORA DUETTO', 'BREVORA LEVA', 'BREVORA TRE'][t];
  s += pmPlate(262, 44, [56, 84, 76, 74][t], brand, ['url(#pmChrome)', '#8f2f26', 'url(#pmGold)', '#141317'][t], ['#8f2f26', '#fbe7e2', '#3a2116', '#ffd56b'][t], 8.5);
  if (t === 3) gx.forEach(x => { s += `<rect x="${x - 13}" y="82" width="26" height="9" rx="2" fill="#0d1f1c"/><text x="${x}" y="89" text-anchor="middle" font-size="7" font-weight="800" fill="#5be3c7">93.5°</text>`; });
  // group heads
  gx.forEach(x => { s += `<rect x="${x - 17}" y="130" width="34" height="13" rx="5" fill="url(#pmChrome)"/><rect x="${x - 13}" y="141" width="26" height="5" rx="2" fill="url(#pmSteel)"/>`; });
  // hot water tap
  s += `<rect x="${waterX() - 8}" y="130" width="16" height="10" rx="2" fill="url(#pmChrome)"/><rect x="${waterX() - 3}" y="140" width="6" height="12" fill="url(#pmSteel)"/>`;
  // drip tray with grate
  s += `<rect x="${mx0 - 2}" y="${TRAY_Y + 2}" width="${W + 4}" height="8" rx="3" fill="url(#pmChrome)"/>` + Array.from({ length: Math.floor(W / 8) }, (_, i) => `<rect x="${mx0 + 4 + i * 8}" y="${TRAY_Y + 4}" width="4" height="4" rx="1" fill="#7d868e" opacity=".55"/>`).join('');
  // steam wands
  const tip = t >= 2 ? 'url(#pmWalnut)' : '#2b2b2e', th = tier('thermo');
  wandXs().forEach(x => { const y0 = x > 376 ? 52 : 70;
    s += `<rect x="${mx1 - 4}" y="${y0 - 7}" width="9" height="11" rx="2" fill="${tip}"/><path d="M${mx1} ${y0} q${x - mx1} 0 ${x - mx1} 26 v76" stroke="url(#pmChromeV)" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
    s += th === 2 ? `<circle cx="${x}" cy="172" r="12" fill="url(#pmGlowT)"/><circle cx="${x}" cy="172" r="7" fill="#0d1f1c" stroke="#5be3c7" stroke-width="2"/><text x="${x}" y="174.5" text-anchor="middle" font-size="6" font-weight="800" fill="#5be3c7">60</text>` : `<circle cx="${x}" cy="172" r="7" fill="${tip}"/>`; });
  if (rank) s += pmSweep(bodyPath, mx0, 22, W, 108, rank);
  if (rank === 2) s += pmSparks([[mx0 + 14, 30, 0], [mx1 - 12, 112, 0.9], [262, 30, 1.6], [mx0 + 40, 120, 2.2]]);
  return s;
}

// ---------- prep tools at the bar (Dev build 126, his ask: WDT, spray and puck screen in basic, advanced and premium) ----------
// WDT (Livello): Ago = walnut knob and 4 needles, Ago Fino = onyx handle and 10 fine needles in a steel stand,
// Orbita = spinning needles in an onyx body. Distributor (Livello Palmo): brushed steel puck. Spray (Rugiada): plastic
// mist bottle, amber glass atomizer, auto-mist nozzle on the grinder. Puck screen (Rete): steel mesh, sintered, magnetic.
function pmWdt(x, y, spin = 0, sc = 1, shelf = false) {
  const t = tier('wdt') || 1;
  if (t === 3) {
    const nd = Array.from({ length: 6 }, (_, k) => { const a = spin * Math.PI / 180 + k * Math.PI / 3, ox = Math.cos(a) * 4.5; return `<path d="M${ox.toFixed(1)} -16 v15" stroke="#e8edf1" stroke-width="${(1 + Math.sin(a) * 0.35).toFixed(2)}" opacity="${(0.65 + Math.sin(a) * 0.35).toFixed(2)}"/>`; }).join('');
    return `<g transform="translate(${x},${y}) scale(${sc})">${nd}<rect x="-8" y="-40" width="16" height="22" rx="5" fill="url(#pmOnyx)"/><rect x="-8.5" y="-21" width="17" height="5" rx="2" fill="url(#pmChromeV)"/><rect x="-8" y="-34" width="16" height="3" fill="url(#pmGold)"/><circle cy="-42" r="3.4" fill="url(#pmGold)"/><text y="-24.5" text-anchor="middle" font-size="3.4" font-weight="800" fill="#ffd56b">ORBITA</text>${pmGlint(8, -40, 0.7, .8)}</g>`;
  }
  if (t === 2) {
    const nd = Array.from({ length: 10 }, (_, k) => `<path d="M${(-4.5 + k).toFixed(1)} -21 v20" stroke="#e6ebef" stroke-width=".55"/>`).join('');
    const stand = shelf ? `<path d="M-10 -11 h20 l-1.5 11 h-17z" fill="url(#pmChromeV)"/><path d="M-10 -11 h20" stroke="#fff" stroke-width=".8" opacity=".7"/>` : '';
    return `<g transform="translate(${x},${y}) scale(${sc})">${nd}<rect x="-5" y="-44" width="10" height="20" rx="5" fill="url(#pmOnyx)"/><rect x="-6.5" y="-25" width="13" height="4" rx="1" fill="url(#pmGold)"/><circle cy="-44" r="2.2" fill="url(#pmGold)"/>${stand}</g>`;
  }
  return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-7.5" y="-42" width="15" height="18" rx="7" fill="url(#pmWalnut)"/><rect x="-8" y="-25" width="16" height="4" rx="1" fill="url(#pmGold)"/>${[-4.5, -1.5, 1.5, 4.5].map(o => `<path d="M${o} -21 v20" stroke="#dfe4e8" stroke-width="1.2"/>`).join('')}</g>`;
}
function pmPalm(x, y, spin = 0, sc = 1) {
  return `<g transform="translate(${x},${y}) scale(${sc})"><rect x="-15" y="-16" width="30" height="16" rx="5" fill="url(#pmChromeV)"/><rect x="-15" y="-16" width="30" height="16" rx="5" fill="url(#pmBrushed)"/><ellipse cy="-16" rx="15" ry="4.5" fill="url(#pmOnyx)"/><path d="M${(-9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16 L${(9 * Math.cos(spin * Math.PI / 180)).toFixed(1)} -16" stroke="#8a9096" stroke-width="2"/><rect x="-11" y="-9" width="22" height="5" rx="1" fill="#141317"/><text y="-5.3" text-anchor="middle" font-size="3.6" font-weight="800" fill="#ffd56b">LIVELLO</text>${pmGlint(11, -18, 0.4, .8)}</g>`;
}
function pmDist(x, y, spin = 0, sc = 1) { return pmPalm(x, y, spin, sc); }
// spray bottle standing with its base at x, y (about 18 wide, 50 tall)
function pmSpray(x, y, sc = 1, tilt = 0) {
  const t = tier('spray') || 1;
  const body = t === 2 ? `<path d="M-8 -30 q0 -4 4 -5 h8 q4 1 4 5 v27 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="#b9772f"/><path d="M-8 -30 q0 -4 4 -5 h8 q4 1 4 5 v27 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="url(#pmGlass)"/><rect x="-5.5" y="-22" width="11" height="9" rx="1.5" fill="#fbf4e6"/><text y="-16" text-anchor="middle" font-size="3" font-weight="800" fill="#7a4a1a">RUGIADA</text><rect x="-3" y="-39" width="6" height="5" fill="url(#pmChromeV)"/><rect x="-4" y="-46" width="8" height="7" rx="2" fill="url(#pmChrome)"/><path d="M4 -43 h3" stroke="#8a939b" stroke-width="1.6"/>${pmGlint(6, -30, 1.1, .6)}`
    : `<path d="M-8 -28 q0 -4 4 -5 h8 q4 1 4 5 v25 q0 3 -3 3 h-10 q-3 0 -3 -3z" fill="#eaf5f8" stroke="#a9c3cc" stroke-width=".8"/><rect x="-8" y="-20" width="16" height="9" fill="#2aa392"/><text y="-14" text-anchor="middle" font-size="3.2" font-weight="800" fill="#fff">RUGIADA</text><rect x="-3" y="-37" width="6" height="5" fill="#d6e4e8"/><path d="M-5 -37 v-6 h9 l4 3 v2 h-6 v1z" fill="#fff" stroke="#a9c3cc" stroke-width=".8"/><path d="M-1 -37 q-1 5 -4 6" stroke="#2aa392" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  return `<g transform="translate(${x},${y}) scale(${sc}) rotate(${tilt})">${body}</g>`;
}
// auto-mist canister on the grinder (top tier): a small steel tank with a line to the hopper
function pmAutoMist() {
  return `<path d="M12 20 q2 -14 12 -12" stroke="url(#pmChromeV)" stroke-width="2" fill="none"/><rect x="5" y="18" width="13" height="22" rx="4" fill="url(#pmChromeV)"/><rect x="5" y="18" width="13" height="22" rx="4" fill="url(#pmBrushed)"/><path d="M11.5 24 q-3 5 0 7 q3 -2 0 -7z" fill="#5fb8e0"/><circle cx="11.5" cy="36" r="1.4" fill="#5be3c7"/>`;
}
function pmMistCloud(t) {   // t: 0..1 after a mist
  const o = Math.max(0, 1 - t);
  return `<g pointer-events="none" opacity="${o.toFixed(2)}">${[[40, 20], [52, 14], [64, 22], [48, 28], [60, 30]].map(([cx, cy], i) => `<circle cx="${cx + Math.sin(i * 2 + t * 6) * 3}" cy="${cy - t * 10}" r="${5 + t * 6}" fill="rgba(190,230,248,.55)"/>`).join('')}</g>`;
}
// puck screen seen from the front, hanging on its wall hook (r = radius)
function pmScreenFace(x, y, r = 12, t = tier('screen') || 1) {
  const mesh = t === 2 ? `<circle cx="${x}" cy="${y}" r="${r - 2}" fill="#9aa1a8"/>` + Array.from({ length: 12 }, (_, k) => `<circle cx="${(x + Math.cos(k * 2.4) * (k % 3 + 1) * r * 0.22).toFixed(1)}" cy="${(y + Math.sin(k * 2.4) * (k % 3 + 1) * r * 0.22).toFixed(1)}" r=".7" fill="#c9d0d6"/>`).join('')
    : `<circle cx="${x}" cy="${y}" r="${r - 2}" fill="#d9dee2"/>` + [-0.6, -0.3, 0, 0.3, 0.6].map(o => `<path d="M${x - r * 0.75} ${(y + o * r).toFixed(1)}h${r * 1.5}M${(x + o * r).toFixed(1)} ${y - r * 0.75}v${r * 1.5}" stroke="#9aa3ab" stroke-width=".5"/>`).join('');
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pmChrome)"/>${mesh}<circle cx="${x}" cy="${y}" r="${r - 2}" fill="none" stroke="#7d868e" stroke-width=".8"/>${t === 2 ? pmGlint(x + r * 0.6, y - r * 0.6, 2.1, .6) : ''}`;
}
// the screen lying flat on a puck (relative to the portafilter's centre, inside its scale)
const pmScreenFlat = (used, t) => `<ellipse cx="0" cy="-.3" rx="10.6" ry="2.4" fill="${used ? '#a7a097' : t >= 3 ? 'url(#pmGold)' : 'url(#pmChrome)'}"/><path d="M-8 -.3h16M-6 -1.4h12M-6 .8h12" stroke="${used ? '#6d655c' : '#8a939b'}" stroke-width=".4"/>`;
// magnetic screens in every group head (top tier)
function pmGroupScreens(gx) { return gx.map(x => `<ellipse cx="${x}" cy="${GROUP_Y - 3}" rx="12" ry="2.4" fill="url(#pmGold)"/><path d="M${x - 8} ${GROUP_Y - 3}h16" stroke="#9c6a1c" stroke-width=".5"/>`).join(''); }

// ---------- tamper (at TAMP, drawn every frame) ----------
function pmTamper(x, ty) {
  const t = tier('tamper');
  if (t) return `<path d="M${x - 8} ${ty - 6}V${ty - 22}a8 8 0 0 1 16 0V${ty - 6}z" fill="url(#pmOnyx)"/><text x="${x}" y="${ty - 13}" text-anchor="middle" font-size="7" font-weight="800" fill="#ffd56b">P</text><rect x="${x - 10}" y="${ty - 7}" width="20" height="4" rx="1.5" fill="url(#pmGold)"/><rect x="${x - 12}" y="${ty - 3}" width="24" height="4" fill="url(#pmChromeV)"/>` +
    `<rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmChromeV)"/><rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmBrushed)"/>${pmGlint(x + 13, ty - 2, 1.2, .9)}`;
  return `<path d="M${x - 8} ${ty - 1}V${ty - 20}a8 8 0 0 1 16 0V${ty - 1}z" fill="url(#pmWalnut)"/><rect x="${x - 3}" y="${ty - 2}" width="6" height="3" fill="url(#pmSteel)"/><rect x="${x - 16}" y="${ty}" width="32" height="9" rx="3" fill="url(#pmChromeV)"/>`;
}

// ---------- scale on the drip tray ----------
function pmScale(x, g) {
  const t = tier('scale');
  return `<rect x="${x - 20}" y="${TRAY_Y - 3}" width="40" height="7" rx="2" fill="${t === 2 ? 'url(#pmChromeV)' : 'url(#pmOnyxS)'}"/>${t === 2 ? `<ellipse cx="${x}" cy="${TRAY_Y + 10}" rx="22" ry="8" fill="url(#pmGlowT)"/>` : ''}<rect x="${x - 16}" y="${TRAY_Y + 4}" width="32" height="11" rx="2" fill="#0d1f1c" stroke="${t === 2 ? '#5be3c7' : '#2b2b2e'}" stroke-width=".8"/><text x="${x}" y="${TRAY_Y + 12.5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${t === 2 ? '#5be3c7' : '#fbf6ec'}">${g.toFixed(1)}g</text>${t === 2 ? pmGlint(x + 18, TRAY_Y - 4, x / 50, .8) : ''}`;
}

// ---------- Brevora Tre smart group screen (Dev build 82, his ask) ----------
// The drip tray under each group weighs what sits on it, like real high-end machines and bar scales:
// top line = the cup on the tray (none, empty or full), big line = the shot pulling now or the last shot from this group
// (weight and time, teal when it landed in the target, amber when it missed).
function pmGroupScreen(x, i) {
  const p = pfAt({ k: 'group', i }), c = cupAt('tray', i), j = p && p.job && p.job.k === 'brew' ? p.job : null, last = (W.grpShot || [])[i];
  const ready = p && p.st === 'tamped' && !p.job;
  let top, tc = '#9fb3ae', big, bc = '#5be3c7';
  if (!c) { top = 'NO CUP'; tc = ready ? '#ffb547' : '#9fb3ae'; }
  else if (volume(c.drink) < 1) top = 'CUP EMPTY';
  else top = `CUP ${Math.round(volume(c.drink))}ml`;
  if (j) { big = `${j.layer.ml.toFixed(1)}g ${Math.floor(j.t * (SHOTS[j.shot].time[0] + SHOTS[j.shot].time[1]) / 2 / j.dur)}s`; bc = '#fbf6ec'; }
  else if (last) { big = `${Math.round(last.y)}g ${Math.round(last.tm)}s`; bc = last.ok ? '#5be3c7' : '#ffb547'; }
  else { big = ready ? 'READY' : '--'; bc = ready ? '#5be3c7' : '#6f827d'; }
  const w = groupCount() === 3 ? 42 : 50, y = TRAY_Y + 3;
  return `<g pointer-events="none"><rect x="${x - w / 2 - 1.5}" y="${y - 1.5}" width="${w + 3}" height="25" rx="4" fill="url(#pmChromeV)"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="22" rx="3" fill="#0b1a18"/>` +
    `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing=".3" fill="${tc}">${top}</text>` +
    `<text x="${x}" y="${y + 18.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${bc}">${big}</text>${last && last.ok && !j ? pmGlint(x + w / 2 - 2, y + 1, i * 0.7, .7) : ''}</g>`;
}

// ---------- the counter's premium edge (tiers 1+) and the wall pieces ----------
function pmCounterBand() {
  const t = tier('counter'); if (!t) return '';
  if (t === 1) return `<rect y="338" width="${VW}" height="128" fill="rgba(0,0,0,.10)"/><rect y="338" width="${VW}" height="3" fill="url(#pmGold)" opacity=".8"/>`;
  return `<rect y="340" width="${VW}" height="124" fill="url(#pmMarble)" opacity="${t === 3 ? 1 : .92}"/><path d="M0 372q60 8 120 0t140 6 140-4M0 420q80-6 170 2t230-6" stroke="#cfc4b6" stroke-width="1.6" fill="none"/><rect y="336" width="${VW}" height="5" fill="url(#pmGold)"/><rect y="464" width="${VW}" height="4" fill="url(#pmGold)"/>` +
    (t === 3 ? pmSweep(`M0 340H${VW}V464H0z`, 0, 340, VW, 124, 2) : '');
}
const pmSlotStroke = () => tier('counter') >= 2 ? 'rgba(90,51,32,.45)' : 'rgba(255,255,255,.22)';
const pmSlotFill = () => tier('counter') >= 2 ? 'rgba(90,51,32,.12)' : 'rgba(0,0,0,.25)';
function pmWallArt() {
  return `<rect x="106" y="32" width="48" height="56" rx="3" fill="url(#pmGold)"/><rect x="111" y="37" width="38" height="46" fill="#f6dcb4"/><circle cx="124" cy="54" r="8" fill="#e8885a"/><path d="M111 83q10-16 18-6t20-12v18z" fill="#2aa392"/><circle cx="140" cy="47" r="4" fill="#f2b632"/>`;
}
function pmNeon() {
  return `<rect x="104" y="3" width="50" height="26" rx="6" fill="#1b1220"/><ellipse cx="129" cy="16" rx="26" ry="12" fill="url(#pmGlowP)"/>` +
    `<path d="M109 12q-2 0-2 2v4q0 3 3 3h4q3 0 3-3v-4q0-2-2-2z" fill="none" stroke="#7af0db" stroke-width="1.5"/><path d="M117 14q3.5 0 3.5 3t-3.5 3" fill="none" stroke="#7af0db" stroke-width="1.5"/>` +
    `<text x="137" y="21" text-anchor="middle" font-size="10.5" font-weight="800" fill="none" stroke="#ff6fb5" stroke-width="1.2" font-family="'Baloo 2',sans-serif">OPEN</text>` + pmSparks([[150, 7, 0.3]]);
}

// ---------- pitcher colours (steel, onyx, copper) ----------
const pmPitcherFill = () => ['url(#pmSteel)', 'url(#pmOnyxS)', 'url(#pmCopper)'][tier('pitcher')];
const pmPitcherEdge = () => ['#8a949c', '#1f2124', '#8a4529'][tier('pitcher')];
