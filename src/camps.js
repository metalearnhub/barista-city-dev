// ---------------- Barista camps (early access 'camps'): enroll, learn 16 new latte arts, graduate ----------------
// Each camp has a coach (an invented rival barista), 2 to 4 arts, a certificate (Bronze 70 / Silver 85 / Gold 95),
// a portrait only that camp gives, and a latte cup. Graduated arts join guest orders with bigger art tips.
// The new arts are poured on their own screen (campPour*) inside the latte art box: a base, then the art's moves
// (hold, dots, wiggle, trace, taps, drags, spoon), then a pull-through. Moves are set in the art's upright frame;
// while pouring the cup is turned right 90° (top of the art to the right), and it turns upright when served.
var CAMP_READY = false;                                          // set at the end of this file; guards calls made while the game is still loading
const CAMP_IMG = 'img/people/';
const CAMP_TIERS = ['', 'Bronze', 'Silver', 'Gold'];
const campTierOf = p => p >= 95 ? 3 : p >= 85 ? 2 : p >= 70 ? 1 : 0;
const CAMPS = [
  { id: 'heart', n: 'Heart House', col: '#e0607a', coach: 'Nena Basa', face: 'nena', city: 'Baguio', pic: 'camp-heart', lv: 6, fee: 250, arts: ['heartin', 'layheart'],
    hi: 'A good heart is quiet. Pour slower, anak.' },
  { id: 'petal', n: 'Petal School', col: '#d9822b', coach: 'Mika Lualhati', face: 'mika', city: 'Lipa, Batangas', pic: 'camp-petal', lv: 9, fee: 450, arts: ['tulip8', 'winged'],
    hi: 'Seven layers or it didn\'t happen. Today we do eight.' },
  { id: 'fern', n: 'Fern Camp', col: '#3f8f4e', coach: 'Jun Salcedo', face: 'jun', city: 'Davao', pic: 'camp-fern', lv: 12, fee: 700, arts: ['leaf', 'feather', 'rose', 'tree'],
    hi: 'Speed is part of the art. The guest is waiting.' },
  { id: 'wing', n: 'Wing Camp', col: '#2f6fb5', coach: 'Paolo Dagohoy', face: 'paolo', city: 'Cebu', pic: 'camp-wing', lv: 15, fee: 1000, arts: ['swan', 'crown'],
    hi: 'Let the wing breathe before the neck.' },
  { id: 'etch', n: 'Etch Studio', col: '#7a5ab8', coach: 'Karla Mendiola', face: 'karla', city: 'Quezon City', pic: 'camp-etch', lv: 17, fee: 1400, arts: ['ripple', 'bear', 'elephant'],
    hi: 'Milk is the canvas. The pick is the brush.' },
  { id: 'champ', n: 'Champions\' Camp', col: '#b8860b', coach: 'Teo Banaag', face: 'teo', city: 'Iloilo', pic: 'camp-champ', lv: 20, fee: 2000, arts: ['unicorn', 'seahorse', 'foam3d'], needCup: 'city',
    hi: 'Every champion was once a nervous beginner.' }
];
const CAMP = Object.fromEntries(CAMPS.map(c => [c.id, c]));

// ---------- the arts: drawn as SVG in an 84 box (cup centre 42,42, drink surface radius 33) ----------
const CW = '#fdf8ee', CC = '#94603a';
const cu = (x, y) => [(x - 42) / 33, (y - 42) / 33];                 // svg point -> upright cup units
const CH = 'M42 64 C18 48 18 28 31 26 C37 25 41 29 42 33 C43 29 47 25 53 26 C66 28 66 48 42 64z';
const chs = (s, f, dy) => `<path d="${CH}" fill="${f}" transform="translate(${(42 - 42 * s).toFixed(2)} ${(44 - 44 * s + (dy || 0)).toFixed(2)}) scale(${s.toFixed(3)})"/>`;
const cLayers = (n, top, bot, w0) => { let o = ''; w0 = w0 || 17; for (let i = 0; i < n; i++) { const y = bot - i * (bot - top) / Math.max(1, n), w = w0 - i * (9 / Math.max(1, n)); o += `<path d="M${(42 - w).toFixed(1)} ${(y - 6).toFixed(1)} q${w.toFixed(1)} 17 ${(2 * w).toFixed(1)} 0 q-${w.toFixed(1)} 3 -${(2 * w).toFixed(1)} 0z"/>`; } return o; };
const cFern = (n, y0, y1, w0, w1, cx, stem) => { cx = cx || 42; let o = stem === false ? '' : `<path d="M${cx} ${y0 + 4} L${cx} ${y1}" stroke="${CW}" stroke-width="1.6"/>`;
  for (let i = 0; i < n; i++) { const y = y0 - i * (y0 - y1) / n, w = w0 - (w0 - w1) * i / n; o += `<path d="M${(cx - w).toFixed(1)} ${(y - 3).toFixed(1)} q${w.toFixed(1)} 9 ${(2 * w).toFixed(1)} 0 q-${w.toFixed(1)} 2 -${(2 * w).toFixed(1)} 0z"/>`; } return o; };
const cPoly = (pts, w, col) => `<path d="M${pts.map(p => p.join(' ')).join(' L')}" stroke="${col || CW}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const r0 = m => m || { c: 0, s: 0 };
// each painter gets the move results (m[i].c = count / seconds, m[i].s = 0..1) and draws only what was poured
const CART = {
  heartin: { n: 'Heart in heart', camp: 'heart', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle until the ring turns green: the first heart.', 'Lift, then hold again in the middle: the second heart pushes the first into a ring.', 'Drag from right to left to pull it through.'],
    moves: [{ k: 'hold', at: [0, 0], win: [1, 2.6], miss: 'The first heart was too small: hold until the ring turns green.' },
      { k: 'hold', at: [0, 0.05], win: [0.6, 1.8], miss: 'No second heart: lift, then hold in the middle again.' }, { k: 'pull' }],
    paint: m => { const a = r0(m[0]), b = r0(m[1]); if (!a.c) return ''; const s = clamp(0.55 + Math.min(a.c, 2.6) * 0.2, 0.6, 1.08);
      return chs(s, CW, -1) + (b.c ? chs(s * clamp(0.4 + b.c * 0.18, 0.45, 0.68), CC, 1) + chs(s * clamp(0.28 + b.c * 0.14, 0.3, 0.5), CW, 2) : ''); } },
  layheart: { n: 'Layered heart', camp: 'heart', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle and rock gently up and down: each rock adds a ring.', 'Drag from right to left to pull it through.'],
    moves: [{ k: 'wiggle', n: 5, a: [0, 0.15], b: [0, -0.05], amp: 0.05, T: 4.5, miss: 'Few rings: rock in small, steady moves while you hold.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(6, r0(m[0]).c); if (!n) return ''; let o = ''; for (let i = 0; i < n; i++) o += chs(1.08 - i * (0.72 / 6), i % 2 ? CC : CW, i * 1.2); return o; } },
  tulip8: { n: '8-layer tulip', camp: 'petal', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Press each glowing dot as it lights up: 8 short pushes.', 'Drag from right to left through the stack.'],
    moves: [{ k: 'dots', pts: [0.7, 0.52, 0.34, 0.16, -0.02, -0.2, -0.38, -0.56].map(v => [0, v]), beat: 0.8, miss: 'Layers missing: press every dot as it glows.' }, { k: 'pull' }],
    paint: m => { const n = r0(m[0]).c; return n ? cLayers(Math.min(8, n), 30, 66) + (n >= 8 ? '<circle cx="42" cy="23" r="4.5"/>' : '') : ''; } },
  winged: { n: 'Wing tulip', camp: 'petal', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe wide side to side at the back: the wings.', 'Press the three glowing dots: the tulip inside the wings.', 'Drag from right to left to finish.'],
    moves: [{ k: 'wiggle', n: 4, a: [0, 0.55], b: [0, 0.3], amp: 0.25, T: 3.5, horiz: true, miss: 'Thin wings: swipe wide, the same distance both ways.' },
      { k: 'dots', pts: [[0, 0.2], [0, -0.05], [0, -0.3]], beat: 1.1, miss: 'The tulip inside was short: press all three dots.' }, { k: 'pull' }],
    paint: m => { const w = Math.min(3, Math.round(r0(m[0]).c * 0.75)), d = r0(m[1]).c;
      return [['M12 46 q30 20 60 0 q-30 9 -60 0z'], ['M16 53 q26 16 52 0 q-26 7 -52 0z'], ['M20 59 q22 12 44 0 q-22 5 -44 0z']].slice(0, w).map(p => `<path d="${p[0]}"/>`).join('') + (d ? cLayers(Math.min(3, d), 30, 48) + (d >= 3 ? '<circle cx="42" cy="24" r="5"/>' : '') : ''); } },
  leaf: { n: 'Leaf', camp: 'fern', diff: 'Easy',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down in one flowing move while the guide moves.', 'Drag from right to left to pull the leaf through.'],
    moves: [{ k: 'wiggle', n: 8, a: [0, 0.6], b: [0, -0.4], amp: 0.08, T: 4, miss: 'Gaps in the leaf: keep swiping without stopping.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(9, r0(m[0]).c); return n ? cFern(n, 66, 24, 17, 6) + (n >= 7 ? '<path d="M38 22 q4 -6 8 0 q-4 4 -8 0z"/>' : '') : ''; } },
  feather: { n: 'Feather', camp: 'fern', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe fast and small, up and down: fine lines close together.', 'Drag from right to left on the same curve.'],
    moves: [{ k: 'wiggle', n: 12, a: [-0.1, 0.65], b: [0.15, -0.6], amp: 0.045, T: 4, miss: 'Thick lines: smaller, faster swipes.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(14, r0(m[0]).c); return n ? `<g transform="rotate(-24 42 44)">${cFern(n, 70, 18, 10, 3)}</g>` : ''; } },
  rose: { n: 'Rose', camp: 'fern', diff: 'Medium',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down for a short rosetta at the back.', 'Press the two glowing dots: tulip layers above it.', 'Drag from right to left through everything.'],
    moves: [{ k: 'wiggle', n: 6, a: [0, 0.65], b: [0, 0.15], amp: 0.07, T: 3.2, miss: 'Short rosetta: more swipes before the tulip.' },
      { k: 'dots', pts: [[0, 0.05], [0, -0.25]], beat: 1.1, miss: 'No tulip on top: press both dots.' }, { k: 'pull' }],
    paint: m => { const n = Math.min(6, r0(m[0]).c), d = r0(m[1]).c; return (n ? cFern(n, 68, 44, 15, 9) : '') + (d ? cLayers(Math.min(2, d), 30, 44) + (d >= 2 ? '<circle cx="42" cy="24" r="5"/>' : '') : ''); } },
  tree: { n: 'Tree', camp: 'fern', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down from the top down: the leaves widen at the bottom.', 'Trace the trunk from the bottom up.', 'Tap the star at the top with the pick.'],
    moves: [{ k: 'wiggle', n: 7, a: [0, -0.45], b: [0, 0.6], amp: 0.08, T: 3.8, miss: 'Thin branches: keep swiping as the guide moves down.' },
      { k: 'trace', path: [[0, 0.7], [0, -0.55]], tol: 0.14, miss: 'No trunk: trace the line from the bottom up.' },
      { k: 'taps', pts: [[0, -0.85]], tool: 'pick', miss: 'No star: tap the top with the pick.' }],
    paint: m => { const n = Math.min(7, r0(m[0]).c); return (n ? cFern(n, 26, 62, 5, 17, 42, false).replace(/q([\d.]+) 9 /g, 'q$1 -9 ') : '') + (r0(m[1]).s >= 0.5 ? '<path d="M42 66 L42 20" stroke="' + CW + '" stroke-width="1.8"/><rect x="40" y="62" width="4" height="7" rx="1"/>' : '') + (r0(m[2]).s >= 0.5 ? '<path d="M42 12 l2.5 5 5.5 .8 -4 3.8 1 5.4 -5 -2.6 -5 2.6 1 -5.4 -4 -3.8 5.5 -.8z"/>' : ''); } },
  swan: { n: 'Swan', camp: 'wing', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe up and down along the curve for the wing.', 'Trace the neck: a thin line curling up.', 'Tap the top of the neck for the head.'],
    moves: [{ k: 'wiggle', n: 4, a: [-0.45, 0.4], b: [-0.2, -0.2], amp: 0.1, T: 3.5, miss: 'A small wing: more swipes along the curve.' },
      { k: 'trace', path: [[56, 54], [66, 48], [68, 36], [66, 28], [60, 26]].map(p => cu(...p)), tol: 0.14, miss: 'No neck: trace the curl up from the wing.' },
      { k: 'taps', pts: [cu(58, 24)], miss: 'No head: tap the top of the neck.' }],
    paint: m => { const n = Math.min(4, r0(m[0]).c); return ['M22 56 q16 -8 34 -2 q-18 -2 -30 6z', 'M20 50 q18 -12 38 -4 q-20 -4 -34 8z', 'M22 44 q16 -12 34 -6 q-18 -2 -30 8z', 'M26 38 q14 -10 28 -6 q-14 0 -24 8z'].slice(0, n).map(d => `<path d="${d}"/>`).join('')
      + (r0(m[1]).s >= 0.5 ? `<path d="M56 54 q14 -4 12 -22 q-2 -8 -8 -6" stroke="${CW}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` : '') + (r0(m[2]).s >= 0.5 ? '<ellipse cx="58" cy="24" rx="5" ry="4"/>' : ''); } },
  crown: { n: 'Crown', camp: 'wing', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Swipe wide side to side at the base: two arcs.', 'Swipe up and down up the middle: a slim rosetta.', 'Drag from right to left to finish.'],
    moves: [{ k: 'wiggle', n: 3, a: [0, 0.6], b: [0, 0.45], amp: 0.25, T: 2.8, horiz: true, miss: 'No arcs at the base: swipe wide side to side.' },
      { k: 'wiggle', n: 6, a: [0, 0.3], b: [0, -0.5], amp: 0.06, T: 3.2, miss: 'Short rosetta: keep swiping up the middle.' }, { k: 'pull' }],
    paint: m => { const a = Math.min(2, Math.round(r0(m[0]).c * 0.7)), n = Math.min(6, r0(m[1]).c);
      return ['M14 58 q28 16 56 0 q-28 7 -56 0z', 'M17 50 q25 14 50 0 q-25 6 -50 0z'].slice(0, a).map(d => `<path d="${d}"/>`).join('') + (n ? cFern(n, 48, 22, 10, 4) + (n >= 5 ? '<circle cx="42" cy="19" r="4"/>' : '') : ''); } },
  ripple: { n: 'Ripple', camp: 'etch', diff: 'Hard', full: true,
    how: ['Pour to the rim with a flat white top: let go late, in the green zone.', 'Trace the three chocolate rings with the sauce bottle.', 'Drag from the middle out, eight times, like a web.'],
    moves: [{ k: 'trace', path: campCircle(25 / 33), tol: 0.12, tool: 'sauce', miss: 'The outer ring broke: trace all the way round.' },
      { k: 'trace', path: campCircle(17 / 33), tol: 0.11, tool: 'sauce', miss: 'The middle ring broke: trace all the way round.' },
      { k: 'trace', path: campCircle(9 / 33), tol: 0.1, tool: 'sauce', miss: 'The inner ring broke: trace all the way round.' },
      { k: 'drags', n: 8, tool: 'pick', miss: 'Few web lines: drag from the middle out in eight directions.' }],
    paint: m => { let o = '<circle cx="42" cy="42" r="31"/>'; [25, 17, 9].forEach((r, i) => { const s = r0(m[i]).s; if (s > 0.1) o += `<circle cx="42" cy="42" r="${r}" fill="none" stroke="#5a3218" stroke-width="2.6" stroke-dasharray="${(2 * Math.PI * r * s).toFixed(1)} 999"/>`; });
      const d = r0(m[3]).c; for (let i = 0; i < Math.min(8, d); i++) { const a = i * Math.PI / 4; o += `<path d="M42 42 L${(42 + 31 * Math.cos(a)).toFixed(1)} ${(42 + 31 * Math.sin(a)).toFixed(1)}" stroke="#d8b48e" stroke-width="2"/>`; } return o; } },
  bear: { n: 'Bear', camp: 'etch', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold in the middle for a big round head. No cut.', 'Press the two glowing dots on top: the ears.', 'Tap the eyes and nose with the pick.'],
    moves: [{ k: 'hold', at: cu(42, 46), win: [1.2, 2.8], miss: 'A small head: hold until the ring turns green.' },
      { k: 'dots', pts: [cu(26, 28), cu(58, 28)], beat: 1.1, miss: 'An ear is missing: press both dots.' },
      { k: 'taps', pts: [cu(35, 42), cu(49, 42), cu(42, 51)], tool: 'pick', miss: 'Face missing: tap both eyes and the nose.' }],
    paint: m => { const h = r0(m[0]).c; if (!h) return ''; const r = clamp(10 + h * 4, 12, 20); let o = `<circle cx="42" cy="46" r="${r.toFixed(1)}"/>`; const e = r0(m[1]).c;
      if (e >= 1) o += '<circle cx="26" cy="28" r="7"/>'; if (e >= 2) o += '<circle cx="58" cy="28" r="7"/>'; const t = r0(m[2]).hit || [];
      if (e) o += `<g fill="${CC}">${e >= 1 ? '<circle cx="26" cy="28" r="3"/>' : ''}${e >= 2 ? '<circle cx="58" cy="28" r="3"/>' : ''}</g>`;
      o += `<g fill="${CC}">${t[0] ? '<circle cx="35" cy="42" r="2.5"/>' : ''}${t[1] ? '<circle cx="49" cy="42" r="2.5"/>' : ''}${t[2] ? '<ellipse cx="42" cy="51" rx="4" ry="3"/><path d="M38 56 q4 3 8 0" stroke="' + CC + '" stroke-width="1.8" fill="none"/>' : ''}</g>`; return o; } },
  elephant: { n: 'Elephant', camp: 'etch', diff: 'Hard',
    how: ['Hold to pour the base. Let go in the green zone.', 'Press the two dots at the sides: big ears.', 'Hold between them for the head.', 'Trace the trunk down and curl it.', 'Tap the eyes with the pick.'],
    moves: [{ k: 'dots', pts: [cu(20, 40), cu(64, 40)], beat: 1.1, miss: 'An ear is missing: press both dots.' },
      { k: 'hold', at: cu(42, 38), win: [0.8, 2.2], miss: 'The ears swallowed the head: hold a little longer in the middle.' },
      { k: 'trace', path: [[42, 46], [41, 54], [43, 62], [46, 66], [51, 65]].map(p => cu(...p)), tol: 0.13, miss: 'No trunk: trace down from the head and curl it.' },
      { k: 'taps', pts: [cu(36, 36), cu(48, 36)], tool: 'pick', miss: 'No eyes: tap both with the pick.' }],
    paint: m => { const e = r0(m[0]).c, h = r0(m[1]).c, t = r0(m[3]).hit || []; let o = '';
      if (e >= 1) o += '<ellipse cx="20" cy="40" rx="11" ry="15"/>'; if (e >= 2) o += '<ellipse cx="64" cy="40" rx="11" ry="15"/>';
      if (h) o += `<circle cx="42" cy="38" r="${clamp(9 + h * 4, 10, 15).toFixed(1)}"/>`;
      if (r0(m[2]).s >= 0.5) o += `<path d="M42 46 q-2 14 4 20 q4 3 6 -1" stroke="${CW}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      o += `<g fill="${CC}">${t[0] ? '<circle cx="36" cy="36" r="2.2"/>' : ''}${t[1] ? '<circle cx="48" cy="36" r="2.2"/>' : ''}</g>`; return o; } },
  unicorn: { n: 'Unicorn', camp: 'champ', diff: 'Master',
    how: ['Hold to pour the base. Let go in the green zone.', 'Hold low in the cup for the body.', 'Swipe up and down above it: a small rosetta wing.', 'Trace the neck and head with the pick.', 'Trace the horn.'],
    moves: [{ k: 'hold', at: cu(38, 52), win: [0.9, 2.2], miss: 'The body blob ran small: hold until the ring turns green.' },
      { k: 'wiggle', n: 4, a: cu(36, 46), b: cu(24, 26), amp: 0.08, T: 3, miss: 'No wing: swipe up and down above the body.' },
      { k: 'trace', path: [[48, 50], [52, 40], [52, 28], [60, 28], [62, 34]].map(p => cu(...p)), tol: 0.13, tool: 'pick', miss: 'No neck or head: trace them with the pick.' },
      { k: 'trace', path: [cu(58, 24), cu(64, 14)], tol: 0.12, tool: 'pick', miss: 'No horn: trace the short line up.' }],
    paint: m => { const h = r0(m[0]).c; let o = h ? `<ellipse cx="38" cy="52" rx="${clamp(9 + h * 4, 10, 15).toFixed(1)}" ry="8"/><path d="M26 56 l-3 10 M32 58 l-1 10 M44 58 l1 10 M50 55 l3 9" stroke="${CW}" stroke-width="2.6" stroke-linecap="round"/><path d="M24 52 q-8 0 -10 6" stroke="${CW}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : '';
      const w = Math.min(4, r0(m[1]).c); if (w) o += cFern(w + 1, 44, 24, 9, 4, 30, false);
      if (r0(m[2]).s >= 0.5) o += '<path d="M48 48 q6 -10 4 -22 q8 2 10 8 l-6 2 q-1 8 -4 14z"/>';
      if (r0(m[3]).s >= 0.5) o += `<path d="M58 24 l6 -10" stroke="${CW}" stroke-width="2" stroke-linecap="round"/>`; return o; } },
  seahorse: { n: 'Sea horse', camp: 'champ', diff: 'Master',
    how: ['Hold to pour the base. Let go in the green zone.', 'Trace a thin S for the body and curl the tail.', 'Hold at the top for the head.', 'Drag the snout out with the pick.', 'Tap three bubbles beside it.'],
    moves: [{ k: 'trace', path: [[46, 20], [54, 23], [56, 30], [50, 38], [56, 46], [54, 58], [44, 66], [36, 62], [38, 57], [42, 57]].map(p => cu(...p)), tol: 0.13, miss: 'The tail didn\'t curl: slow down at the bottom of the S.' },
      { k: 'hold', at: cu(48, 24), win: [0.5, 1.6], miss: 'No head: hold a moment at the top.' },
      { k: 'trace', path: [cu(52, 25), cu(61, 23)], tol: 0.11, tool: 'pick', miss: 'No snout: drag it out with the pick.' },
      { k: 'taps', pts: [cu(26, 30), cu(22, 40), cu(25, 48)], tool: 'pick', miss: 'Missing bubbles: tap all three.' }],
    paint: m => { let o = ''; const b = r0(m[0]).s; if (b > 0.1) o += `<path d="M46 20 q10 2 10 10 q0 6 -6 8 q8 6 6 16 q-2 10 -12 12 q-8 1 -8 -6 q0 -5 5 -5 q4 0 4 3" stroke="${CW}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${(140 * b).toFixed(0)} 999"/><path d="M42 38 q-8 4 -6 12 q4 -2 6 -6z"/>`;
      if (r0(m[1]).c) o += '<circle cx="48" cy="24" r="5"/>'; if (r0(m[2]).s >= 0.5) o += `<path d="M50 26 l10 -3" stroke="${CW}" stroke-width="4" stroke-linecap="round"/><circle cx="49" cy="25" r="1.6" fill="${CC}"/>`;
      const t = r0(m[3]).hit || []; [[26, 30, 2.5], [22, 40, 2], [25, 48, 1.5]].forEach((p, i) => { if (t[i]) o += `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}"/>`; }); return o; } },
  foam3d: { n: '3D foam art', camp: 'champ', diff: 'Master', full: true,
    how: ['Pour the drink nearly to the rim: let go late, in the green zone.', 'Tap to spoon thick foam on top, five times, to build a head above the rim.', 'Tap the two ear spots to shape the ears.', 'Tap the eyes with the chocolate pick.'],
    moves: [{ k: 'spoon', n: 5, miss: 'The head slumped: build it with all five spoonfuls.' },
      { k: 'taps', pts: [cu(24, 18), cu(60, 18)], tool: 'spoon', miss: 'No ears: tap both ear spots.' },
      { k: 'taps', pts: [cu(34, 38), cu(50, 38)], tool: 'pick', miss: 'No face: tap both eyes.' }],
    paint: m => { const s = Math.min(5, r0(m[0]).c); if (!s) return ''; const k = 0.55 + s * 0.09; let o = `<g transform="translate(42 44) scale(${k.toFixed(2)}) translate(-42 -44)"><path d="M18 46 q0 -26 24 -26 q24 0 24 26 q0 8 -24 8 q-24 0 -24 -8z"/>`;
      const e = r0(m[1]).hit || []; if (e[0]) o += '<path d="M22 28 l2 -16 10 10z"/><path d="M25 24 l1 -7 4 4z" fill="#e8b4a6"/>'; if (e[1]) o += '<path d="M62 28 l-2 -16 -10 10z"/><path d="M59 24 l-1 -7 -4 4z" fill="#e8b4a6"/>';
      const f = r0(m[2]).hit || []; o += `<g fill="#5a3218">${f[0] ? '<circle cx="34" cy="38" r="2.6"/>' : ''}${f[1] ? '<circle cx="50" cy="38" r="2.6"/>' : ''}${f[0] && f[1] ? '<path d="M40 43 h4 l-2 3z"/>' : ''}</g>`;
      if (f[0] && f[1]) o += '<path d="M42 46 q-3 3 -6 1 M42 46 q3 3 6 1 M24 44 h-8 M24 47 l-7 2 M60 44 h8 M60 47 l7 2" stroke="#5a3218" stroke-width="1.4" fill="none"/>';
      return o + '</g>'; } }
};
function campCircle(r) { const p = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI * 2; p.push([r * Math.cos(a), r * Math.sin(a)]); } return p; }
const CART_IDS = Object.keys(CART);
// the art names join LATTE_ART so orders, results and the recipe book can name them; lvl 99 keeps them out of the
// level-based lists, and campCanPour decides who may pour them.
CART_IDS.forEach(k => { if (!LATTE_ART[k]) LATTE_ART[k] = { name: CART[k].n, lvl: 99, camp: true }; });
const CART_TIP = { Easy: 1.2, Medium: 1.5, Hard: 2, Master: 2.6 };

// a perfect run of every move, for icons, demos and the ghost guide
function campPerfect(k) { return CART[k].moves.map(mv => mv.k === 'hold' ? { c: (mv.win[0] + mv.win[1]) / 2, s: 1 } : mv.k === 'dots' ? { c: mv.pts.length, s: 1 } : mv.k === 'wiggle' ? { c: mv.n + 2, s: 1 }
  : mv.k === 'taps' ? { c: mv.pts.length, s: 1, hit: mv.pts.map(() => 1) } : mv.k === 'drags' ? { c: mv.n, s: 1 } : mv.k === 'spoon' ? { c: mv.n, s: 1 } : { c: 1, s: 1 }); }
const campSvg = (inner, crema) => `<svg viewBox="0 0 84 84" xmlns="http://www.w3.org/2000/svg">${crema ? '<circle cx="42" cy="42" r="40" fill="#efe7dd"/><circle cx="42" cy="42" r="33" fill="#8a5530"/>' : ''}<g fill="${CW}">${inner}</g></svg>`;
function campIcon(k, cls) { return `<span class="${cls || 'artIco'} cIco">${campSvg(CART[k].paint(campPerfect(k)), true)}</span>`; }

// ---------- save ----------
function campInit() {
  const c = S.camps = Object.assign({ v: 1, enr: {}, best: {}, grad: {}, gradAt: {}, drills: 0, served: 0, seen: {} }, S.camps || {});
  return c;
}
campInit();
const campGradCount = t => Object.values(S.camps.grad).filter(v => v >= (t || 1)).length;
const campArtCamp = k => CAMP[CART[k].camp];
function campCanPour(k) { return CAMP_READY && !!CART[k] && featOn('camps') && (!!S.camps.enr[CART[k].camp] || !!S.camps.grad[CART[k].camp]); }
function campOrderArts() { return CAMP_READY && featOn('camps') ? CART_IDS.filter(k => S.camps.grad[CART[k].camp]) : []; }
const campPassed = k => (S.camps.best[k] || 0) >= 70;
// Camps are for the long game (his ask): they unlock once, for a player on Barista or Pro who has high gear,
// or a strong record (perfect shots, latte arts served and a big shift). Once unlocked they stay open.
const CAMP_GATE = { gear: 14, mach: 2, shots: 300, arts: 60, pts: 3000 };
let CAMP_GATE_OFF = false;
try { if (window.BC_ENV === 'dev') { const q = new URLSearchParams(location.search).get('gate'); if (q === 'off') localStorage.setItem('barista-city-campgate', 'off'); else if (q === 'on') localStorage.removeItem('barista-city-campgate'); CAMP_GATE_OFF = localStorage.getItem('barista-city-campgate') === 'off'; } } catch (e) {}
function campGate() {
  const st = S.stats || {}, m = mode(), gear = Object.values(S.gear || {}).reduce((a, t) => a + (t || 0), 0), mach = tier('machine');
  const r = { modeOk: m === 'barista' || m === 'pro', gear, mach, shots: st.perfectShots || 0, arts: st.artServed || 0, pts: st.bestShift || 0 };
  r.gearOk = gear >= CAMP_GATE.gear && mach >= CAMP_GATE.mach; r.skillOk = r.shots >= CAMP_GATE.shots && r.arts >= CAMP_GATE.arts && r.pts >= CAMP_GATE.pts;
  r.ok = r.modeOk && (r.gearOk || r.skillOk); return r;
}
function campsUnlocked() {
  if (S.camps.unlocked || CAMP_GATE_OFF) return true;
  if (campGate().ok) { S.camps.unlocked = Date.now(); save(); return true; }
  return false;
}
function openCampsLocked() {
  const g = campGate(), bar = (v, n) => `<span class="cpBar"><i style="width:${Math.min(100, v / n * 100).toFixed(0)}%"></i></span>`;
  const li = (okk, t, v, n) => `<li class="${okk ? 'on' : ''}"><b>${okk ? '✓' : '○'}</b><span>${t}${n ? `<small>${Math.min(v, n).toLocaleString()} of ${n.toLocaleString()}</small>${bar(v, n)}` : ''}</span></li>`;
  openSheet(`<h2>Barista camps</h2><div class="cpGate"><span class="k">FOR SEASONED BARISTAS</span><p>Six coaches teach 16 new latte arts. Camps open once, for players who have proven themselves behind the bar.</p>
    <h3>1. Play on Barista or Pro</h3><ul class="cpReq">${li(g.modeOk, `Difficulty: ${MODES[mode()].name} now`)}</ul>
    <h3>2. Then one of these</h3><p class="note">High gear</p><ul class="cpReq">${li(g.mach >= CAMP_GATE.mach, 'Two-group espresso machine or better', g.mach, CAMP_GATE.mach)}${li(g.gear >= CAMP_GATE.gear, 'Upgrades owned', g.gear, CAMP_GATE.gear)}</ul>
    <p class="note">Or a strong record</p><ul class="cpReq">${li(g.shots >= CAMP_GATE.shots, 'Perfect shots pulled', g.shots, CAMP_GATE.shots)}${li(g.arts >= CAMP_GATE.arts, 'Latte arts served (70%+ scored)', g.arts, CAMP_GATE.arts)}${li(g.pts >= CAMP_GATE.pts, 'Best shift points', g.pts, CAMP_GATE.pts)}</ul>
    ${g.modeOk ? '' : '<button class="big warm" id="cpMode">Change difficulty</button>'}</div>`, false);
  if ($('cpMode')) $('cpMode').onclick = () => openSettings();
}
function campLv(c) { return c.id === 'petal' && S.gpc && S.gpc.beat && S.gpc.beat.nena ? 6 : c.lv; }          // Nena's recommendation (cup.js)
function campFee(c) { return c.id === 'etch' && S.gpc && S.gpc.beat && S.gpc.beat.karla ? Math.round(c.fee * 0.9) : c.fee; }   // Karla's letter
function campOpen(c) { return S.lvl >= campLv(c) && (!c.needGrad || campGradCount() >= c.needGrad) && (!c.needCup || !!(S.gpc && S.gpc.won && S.gpc.won[c.needCup])); }
function campWhy(c) { return S.lvl < campLv(c) ? `Opens at level ${campLv(c)}` : c.needCup ? 'Opens after you win the City Cup' : `Opens after ${c.needGrad} camp certificates`; }

// ---------- the pour ----------
// Every camp art pours like the heart, tulip and rosetta (his ask): same cup, fill the base in the centre, tip the phone
// toward the pitcher while you pour and bring it back to level on the finishing move. Only the pattern and the moment you
// level change. The face arts (bear, elephant) and the full-cup arts (ripple web, 3D foam art) pour into a level cup.
const CAMP_FLAT = ['bear', 'elephant'];
function campNoTilt(k) { const d = CART[k]; return !d || !!d.full || CAMP_FLAT.includes(k); }
function campLevelAt(d) { const pi = d.moves.findIndex(m => m.k === 'pull'); if (pi >= 0) return pi; const p = d.moves.map((m, i) => !m.tool ? i : -1).filter(i => i >= 0);
  const tr = p.find(i => d.moves[i].k === 'trace' && i > 0); return tr != null ? tr : p[p.length - 1]; }
function campLastPour(d) { let L = -1; d.moves.forEach((m, i) => { if (!m.tool) L = i; }); return L; }
function campTiltNow() { return artSensor.rg; }                   // phone upright, right side down = tipped toward the pitcher
// called by artStart (art.js) when the chosen art is a camp art
function campPourStart() {
  const a = art, el = $('artBox'), d = CART[a.target];
  a.camp = { k: a.target, def: d, ph: 'base', mi: 0, res: d.moves.map(() => ({ c: 0, s: 0 })), fill: 0, baseRel: null, t: 0, mt: 0, idle: 0, inp: { down: false, u: 0, v: 0 }, prev: false,
    pullOk: false, ghost: mode() === 'easy', pro: mode() === 'pro', msg: '', trail: [], img: {}, lastImg: null, wasDown: false,
    tilt: !campNoTilt(a.target), sensor: artSensor.has, tiltT: 0, tiltGood: 0, tiltPeak: 0, tiltNow: null, t0: null, t1: null, lvAt: campLevelAt(d), lastPour: campLastPour(d) };
  a.knocks = 0; a.settle = 0; a.slosh = [0, 0];
  a.stage = 'pour'; a.final = null; a.reveal = null;
  el.innerHTML = `<div class="artHud"><div><b>${d.n}</b> <span id="artStep"></span></div><div class="artFill"><i id="artFillBar"></i></div></div>
    <canvas id="artCv2"></canvas><div class="artBtns"><button id="artTap" class="ghost">Tap the cup</button><span class="note" id="cpTool"></span></div>`;
  $('artTap').onclick = () => artKnock();
  const cv = $('artCv2'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = cv.getBoundingClientRect(); cv.width = Math.max(200, r.width * dpr); cv.height = Math.max(200, r.height * dpr);
  a.cv = cv; a.dpr = dpr;
  const pt = e => { const rr = a.cv.getBoundingClientRect(), g = campGeo(), off = artSet().offset * a.dpr; const px = (e.clientX - rr.left) * a.dpr, py = (e.clientY - rr.top) * a.dpr - (campTool(a) === 'pitcher' ? off : off * 0.4);
    const sx = (px - g.cx) / g.R, sy = (py - g.cy) / g.R; return [sy, -sx, px, py]; };                    // screen -> upright (top of the art is to the right)
  cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} const [u, v, px, py] = pt(e); campInput(true, u, v); a.px = px; a.py = py; if (!a.h && SFX.loop) a.h = SFX.loop('pour'); if (a.h) a.h.set(campTool(a) === 'pitcher' ? 1 : 0); });
  cv.addEventListener('pointermove', e => { if (!a.camp.inp.down) return; e.preventDefault(); const [u, v, px, py] = pt(e); campInput(true, u, v); a.px = px; a.py = py; });
  const up = () => { campInput(false); if (a.h) a.h.set(0.05); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  a.last = performance.now(); if (!window.__bcNoRaf) a.raf = requestAnimationFrame(campFrame);
}
function campInput(down, u, v) { const C = art && art.camp; if (!C) return; C.inp.down = down; if (u != null) { C.inp.u = u; C.inp.v = v; } }
function campFrame(now) { const a = art; if (!a || !a.camp || a.stage !== 'pour') return; const dt = Math.min(0.05, (now - a.last) / 1000); a.last = now; campStep(dt); campDraw(); a.raf = requestAnimationFrame(campFrame); }
const campTool = a => { const C = a.camp; if (!C || C.ph !== 'move') return 'pitcher'; const mv = C.def.moves[C.mi]; return mv.tool || 'pitcher'; };
const cDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function campBaseZone(d) { return d.full ? [0.6, 0.78] : ART_BASE; }
function campStep(dt) {
  const a = art, C = a.camp, d = C.def, I = C.inp, went = I.down && !C.prev, left = !I.down && C.prev; C.prev = I.down; C.t += dt; C.mt += dt;
  a.slosh[0] += (artSensor.tx - a.slosh[0]) * Math.min(1, dt * 5); a.slosh[1] += (artSensor.ty - a.slosh[1]) * Math.min(1, dt * 5); if (a.settle > 0) a.settle = Math.max(0, a.settle - dt * 1.5);
  if (!C.sensor && artSensor.has) C.sensor = true;
  if (C.tilt && C.sensor && artSensor.has) { const tl = campTiltNow(); C.tiltNow = tl; C.tiltPeak = Math.max(tl, (C.tiltPeak || 0) - dt * 20);   // short grace, like the classic arts
    const pouring = I.down && (C.ph === 'base' || (C.ph === 'move' && !d.moves[C.mi].tool && C.mi < C.lvAt));
    if (pouring) { C.tiltT += dt; if (tl >= ART_TIP[0] && tl <= ART_TIP[1]) C.tiltGood += dt; } }
  let msg = '';
  if (C.ph === 'base') {
    const Z = campBaseZone(d);
    if (I.down) { C.fill = Math.min(0.85, C.fill + dt * 0.17); msg = C.fill < Z[0] ? 'Keep holding: the base is filling…' : C.fill <= Z[1] ? 'Let go now!' : 'Let go!'; } else msg = d.how[0];
    if ((left && C.fill >= 0.12) || C.fill >= 0.85) { C.baseRel = C.fill; campNext(); }
  } else if (C.ph === 'move') {
    const mv = d.moves[C.mi], r = C.res[C.mi], P = [I.u, I.v];
    if (I.down) { C.idle = 0; if (mv.tool !== 'pick' && mv.tool !== 'sauce') C.fill = Math.min(0.97, C.fill + dt * 0.04); } else C.idle += dt;
    if (mv.k === 'hold') {
      if (I.down) { r.c += dt; msg = r.c < mv.win[0] ? 'Keep holding…' : r.c <= mv.win[1] ? 'Ring is green: lift now!' : 'Lift now!'; } else msg = 'Press and hold in the middle.';
      if ((left && r.c > 0.2) || r.c > mv.win[1] + 1.6 || (C.idle > 6 && !r.c)) { r.s = r.c >= mv.win[0] && r.c <= mv.win[1] ? 1 : r.c < mv.win[0] ? clamp(r.c / mv.win[0], 0, 0.75) : 0.7; campNext(); }
    } else if (mv.k === 'dots') {
      C.beatT = (C.beatT == null ? -0.6 : C.beatT + dt); const i = C.beat || 0, on = C.beatT >= 0;
      if (on && I.down && !C.beatHit && cDist(P, mv.pts[i]) < 0.42) { C.beatHit = true; r.c++; if (SFX.play) SFX.play('tap'); }
      msg = !on ? 'Get ready: press each dot when it glows' : C.beatHit ? 'Nice. Lift and wait for the next dot.' : `Press dot ${i + 1} of ${mv.pts.length} now`;
      if (C.beatT >= mv.beat) { C.beat = i + 1; C.beatT = 0; C.beatHit = false; if (C.beat >= mv.pts.length) { r.s = r.c / mv.pts.length; campNext(); } }
    } else if (mv.k === 'wiggle') {
      const A = mv.a, B = mv.b, L = cDist(A, B) || 1, dir = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], pp = mv.horiz ? [1, 0] : [-dir[1], dir[0]];
      if (I.down) { C.lane = (C.lane || 0) + dt; const w = (P[0] - A[0]) * pp[0] + (P[1] - A[1]) * pp[1];
        if (C.flip == null) C.flip = w; const s = Math.sign(w - C.flip);
        if (s && s !== C.wdir && Math.abs(w - C.flip) >= mv.amp) { if (C.wdir) { r.c++; if (SFX.play) SFX.play('tap'); } C.wdir = s; C.flip = w; }
        else if (s === C.wdir) C.flip = s > 0 ? Math.max(C.flip, w) : Math.min(C.flip, w);
        msg = r.c < 2 ? (mv.horiz ? 'Swipe side to side…' : 'Swipe up and down…') : `${r.c} of ${mv.n}. Keep going…`; } else msg = mv.horiz ? 'Hold and swipe side to side across the guide.' : 'Hold and swipe up and down across the guide.';
      if ((C.lane || 0) >= mv.T || r.c >= mv.n + 2 || C.idle > 6) { r.s = clamp(r.c / mv.n, 0, 1); campNext(); }
    } else if (mv.k === 'trace') {
      if (!C.tr) C.tr = campDense(mv.path); if (!C.trHit) C.trHit = C.tr.map(() => 0);
      if (I.down) { C.tr.forEach((q, j) => { if (!C.trHit[j] && cDist(q, P) < mv.tol) C.trHit[j] = 1; }); C.trail.push([P[0], P[1]]); if (C.trail.length > 80) C.trail.shift(); }
      const cov = C.trHit.reduce((x, y) => x + y, 0) / C.tr.length; r.s = cov; r.c = cov;
      msg = cov < 0.05 ? (mv.tool === 'sauce' ? 'Trace the ring with the sauce.' : 'Trace the dotted line from the start.') : `${Math.round(cov * 100)}% traced…`;
      if (cov >= 0.98 || (left && cov > 0.25) || C.mt > 9 || C.idle > 5) { campNext(); }
    } else if (mv.k === 'taps') {
      r.hit = r.hit || mv.pts.map(() => 0); if (went) { const j = mv.pts.findIndex((q, j2) => !r.hit[j2] && cDist(q, P) < 0.2); if (j >= 0) { r.hit[j] = 1; r.c++; if (SFX.play) SFX.play('tap'); } else C.miss = (C.miss || 0) + 1; }
      r.s = r.c / mv.pts.length; msg = `Tap the glowing spot${mv.pts.length > 1 ? 's' : ''} (${r.c} of ${mv.pts.length})`;
      if (r.c >= mv.pts.length || C.mt > 8 || (C.miss || 0) > mv.pts.length + 4) { C.miss = 0; campNext(); }
    } else if (mv.k === 'spoon') {
      if (went && C.t - (C.lastSp || -9) > 0.2) { C.lastSp = C.t; r.c++; if (SFX.play) SFX.play('pop'); }
      r.s = Math.min(1, r.c / mv.n); msg = `Tap to add a spoonful (${r.c} of ${mv.n})`;
      if (r.c >= mv.n || C.mt > 8) campNext();
    } else if (mv.k === 'drags') {
      r.sec = r.sec || {}; if (went) C.dStart = P.slice();
      if (I.down && C.dStart && cDist(C.dStart, [0, 0]) < 0.3 && cDist(P, [0, 0]) > 0.55) { const sct = ((Math.round(Math.atan2(P[1], P[0]) / (Math.PI / 4)) % 8) + 8) % 8; if (!r.sec[sct]) { r.sec[sct] = 1; r.c++; if (SFX.play) SFX.play('tap'); } C.dStart = null; }
      r.s = r.c / mv.n; msg = `Drag from the middle out (${r.c} of ${mv.n})`;
      if (r.c >= mv.n || C.mt > 12 || C.idle > 5) campNext();
    } else if (mv.k === 'pull') {
      if (went) C.pStart = P.slice();
      if (I.down && C.pStart && P[1] - C.pStart[1] > 0.55) { r.s = 1; r.c = 1; C.pullOk = true; campNext(); return; }
      msg = I.down ? 'Keep dragging to the left…' : 'Drag from right to left along the arrow.';
      if (C.mt > 7 || (left && C.pStart && P[1] - C.pStart[1] < 0.55 && (C.pullTries = (C.pullTries || 0) + 1) >= 3)) campNext();
    }
  }
  if (msg && msg !== C.msg) { C.msg = msg; const t = $('artStep'); if (t) t.textContent = msg; }
  const fb = $('artFillBar'); if (fb) fb.style.width = (C.fill * 100).toFixed(0) + '%';
  const tl = $('cpTool'); if (tl) { const k = campTool(a), tx = k === 'pick' ? 'Etching pick' : k === 'sauce' ? 'Chocolate sauce' : k === 'spoon' ? 'Foam spoon' : ''; if (tl.textContent !== tx) tl.textContent = tx; }
}
function campDense(path) { const o = []; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], n = Math.max(2, Math.ceil(cDist(a, b) / 0.05)); for (let j = 0; j < n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } o.push(path[path.length - 1]); return o; }
function campNext() {
  const a = art, C = a.camp;
  if (C.tilt && C.sensor && C.ph === 'move' && C.mi === C.lastPour) C.t1 = artSensor.has ? campTiltNow() : null;   // level by the end of the last pour
  if (C.ph === 'base') { C.ph = 'move'; C.mi = 0; } else C.mi++;
  if (C.tilt && C.sensor && C.mi === C.lvAt && C.t0 == null) C.t0 = C.tiltPeak;                                      // still tipped as the finishing move starts
  C.mt = 0; C.idle = 0; C.beat = 0; C.beatT = null; C.beatHit = false; C.flip = null; C.wdir = 0; C.lane = 0; C.tr = null; C.trHit = null; C.trail = []; C.pStart = null; C.dStart = null; C.prev = false;
  C.inp.down = false;                                       // every move starts with a fresh press
  if (C.mi >= C.def.moves.length) campFinish();
}
function campScore(a) {
  const C = a.camp, d = C.def, Z = campBaseZone(d), br = C.baseRel == null ? 0.5 : C.baseRel, flaws = [];
  const baseOk = br >= Z[0] - 0.06 && br <= Z[1] + 0.06;
  if (!baseOk) flaws.push([0.85, br < Z[0] ? 'The base was thin, so the art came out small. Let go in the green zone.' : 'The base was too full, so the art had little room. Let go a bit sooner.']);
  const scores = []; d.moves.forEach((mv, i) => { if (mv.k === 'pull') return; const s = C.res[i].s || 0; scores.push(s); if (s < 0.8) flaws.push([0.4 + s * 0.6, mv.miss]); });
  const hasPull = d.moves.some(m => m.k === 'pull'); if (hasPull && !C.pullOk) flaws.push([0.55, 'No pull-through, so it stayed blurry and round. Drag from right to left at the end.']);
  const avg = scores.length ? scores.reduce((x, y) => x + y, 0) / scores.length : 1;
  let score = avg * (baseOk ? 1 : 0.85) * (hasPull && !C.pullOk ? 0.6 : 1);
  if (C.tilt && C.sensor && C.tiltT > 0.8) {                // the tilt, scored like the heart, tulip and rosetta
    const fr = C.tiltGood / C.tiltT, fin = hasPull ? 'pull-through' : 'last pour';
    if (fr < 0.35) { score *= 0.8; flaws.push([0.78, 'The cup stayed level while you poured, so the milk never pooled and the art came out thin. Tip the phone toward the pitcher (right side down) as you pour.']); }
    else if (C.t0 != null && C.t0 < ART_LEVEL) { score *= 0.92; flaws.push([0.85, `You levelled the cup too early, so the art spread flat. Keep it tipped until the ${fin}, then level it.`]); }
    else if (C.t1 != null && C.t1 > Math.max(ART_LEVEL, (C.t0 || 0) * 0.5)) { score *= 0.9; flaws.push([0.8, `The cup was still tipped at the end of the ${fin}, so the art slid to one side. Bring the phone back to level as you finish.`]); }
  }
  score += (a.knocks > 0 ? 0.02 : 0) + (gpPitcher() ? 2 : tier('pitcher')) * 0.02;   // tapping the cup and a better pitcher help, like the classic arts
  if (mode() === 'easy') score = Math.min(1, score * 1.06 + 0.03);
  score = clamp(score, 0.05, 1);
  const worst = flaws.sort((x, y) => x[0] - y[0])[0], ok = score >= 0.35 && scores.every(s => s > 0);
  const why = worst ? worst[1] : score >= 0.95 ? 'A clean pour. Your coach would frame this one.' : 'A good pour. Tighten each move for a higher score.';
  return { pattern: C.k, score: Math.round(score * 100) / 100, art: ok, spec: { kind: 'camp', k: C.k, pull: C.pullOk, cx: 0, cy: 0, size: 0.5 }, why, res: C.res.map(r => ({ c: r.c, s: r.s, hit: r.hit })) };
}
function campFinish() {
  const a = art; if (!a || a.stage !== 'pour') return; a.stage = 'reveal'; cancelAnimationFrame(a.raf); if (a.h) { a.h.stop(); a.h = null; }
  const res = campScore(a); a.res = res; a.final = true; a.reveal = 0; if (SFX.play) SFX.play(res.score >= 0.7 ? 'sparkle' : 'glass');
  const t0 = performance.now(), anim = now => { if (!art || art !== a) return; a.reveal = Math.min(1, (now - t0) / 800); campDraw(); if (a.reveal < 1) a.raf = requestAnimationFrame(anim); else campResult(); };
  if (window.__bcNoRaf || !a.cv.getContext || !a.cv.getContext('2d')) { a.reveal = 1; campResult(); } else a.raf = requestAnimationFrame(anim);
}
function campResult() {
  const a = art; if (!a) return; a.stage = 'done'; const res = a.res, el = $('artBox'), d = CART[res.pattern];
  const pic = `<div class="cpPic">${campSvg(d.paint(res.res), true)}</div>`;
  const ctx = a.campCtx;                                    // a camp drill or test (set by campDrill / campTest)
  if (ctx && ctx.cup) { gpPoured(ctx.cup, res, el); return; }   // a Golden Pitcher Cup round (cup.js)
  const head = res.art ? `${d.n} ${Math.round(res.score * 100)}%` : `${d.n} that didn't form`;
  if (ctx && ctx.test) {
    ctx.scores.push(res.art ? res.score : 0.1);
    const n = ctx.scores.length, last = n >= 3;
    el.innerHTML = `<div class="artCard">${pic}<h2>${head}</h2><p>${res.why}</p><p class="note">Test cup ${n} of 3</p>
      <button class="big" id="cpNext">${last ? 'See your result' : 'Next test cup'}</button></div>`;
    $('cpNext').onclick = () => { if (last) { campCloseBox(); campTestDone(ctx); } else campPour(ctx.k, ctx); };
    return;
  }
  el.innerHTML = `<div class="artCard">${pic}<h2>${head}</h2><p>${res.why}${res.art && !a.need && !a.practice ? ' Extra tip when you serve it.' : ''}</p>
    <button class="big" id="artOk">${ctx ? 'Back to camp' : 'Done'}</button><button class="ghost" id="artAgain">Pour again</button></div>`;
  $('artOk').onclick = () => { if (ctx) { S.camps.drills++; save(); campCloseBox(); openCampPage(ctx.camp); } else artClose(res.art ? res : null, false); };
  $('artAgain').onclick = () => { if (ctx) S.camps.drills++; campPourStart(); };
}
function campCloseBox() { const a = art; if (a && a.raf) cancelAnimationFrame(a.raf); if (a && a.h) a.h.stop(); $('artBox').hidden = true; G.artOpen = false; art = null; }

// ---------- drawing ----------
function campGeo() { const a = art, w = a.cv.width, h = a.cv.height, R = Math.min(w * 0.34, h * 0.32); return { w, h, R, cx: w / 2, cy: h * 0.5 }; }
function campImgFor(svg) {
  const a = art, C = a.camp; if (C.img[svg]) return C.img[svg];
  if (typeof Image === 'undefined') return null; const im = new Image();
  im.onload = () => { im.ok = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); C.img[svg] = im;
  const keys = Object.keys(C.img); if (keys.length > 40) delete C.img[keys[0]];
  return im;
}
function campDraw() {
  const a = art, C = a.camp, cv = a.cv, x = cv.getContext && cv.getContext('2d'); if (!x) return;
  const g = campGeo(), R = g.R; x.clearRect(0, 0, g.w, g.h);
  x.fillStyle = '#efe6d6'; x.beginPath(); x.arc(g.cx, g.cy, R * 1.32, 0, 7); x.fill();
  const CL = gpCupLook();                                 // the latte cup you serve in (cup.js)
  x.fillStyle = CL.body; x.beginPath(); x.arc(g.cx, g.cy, R * 1.1, 0, 7); x.fill(); x.strokeStyle = CL.rim; x.lineWidth = R * (CL.gold ? 0.05 : 0.03); x.stroke();
  const turnE = a.final ? (a.reveal == null ? 1 : a.reveal) : 0, phi = Math.PI * (1 - turnE);   // handle left while pouring, right when served
  x.fillStyle = CL.body; x.beginPath(); x.ellipse(g.cx + Math.cos(phi) * R * 1.22, g.cy + Math.sin(phi) * R * 1.22, R * 0.16, R * 0.3, phi, 0, 7); x.fill(); x.stroke();
  const lvl = 0.55 + C.fill * 0.45, sr = R * (0.78 + lvl * 0.22), b0 = clamp(C.fill / 0.5, 0, 1);
  x.save(); x.beginPath(); x.arc(g.cx, g.cy, sr, 0, 7); x.clip();
  const cg = x.createRadialGradient(g.cx, g.cy, sr * 0.2, g.cx, g.cy, sr);
  cg.addColorStop(0, `rgb(${110 + b0 * 40},${62 + b0 * 30},${34 + b0 * 22})`); cg.addColorStop(0.75, `rgb(${128 + b0 * 30},${76 + b0 * 24},${40 + b0 * 18})`); cg.addColorStop(1, '#c49a6c');
  x.fillStyle = cg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  const sl = a.slosh || [0, 0], sg2 = x.createLinearGradient(g.cx - sl[0] * sr, g.cy - sl[1] * sr, g.cx + sl[0] * sr, g.cy + sl[1] * sr);
  sg2.addColorStop(0, 'rgba(0,0,0,0.22)'); sg2.addColorStop(1, 'rgba(255,255,255,0.1)'); x.fillStyle = sg2; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2);
  if (C.sensor && C.tilt && !a.final && b0 > 0.05) { const m = Math.hypot(sl[0], sl[1]); if (m > 0.05) { const px = g.cx + sl[0] / m * sr * 0.55, py = g.cy + sl[1] / m * sr * 0.55;   // milk pooling on the low side
    const pg = x.createRadialGradient(px, py, 0, px, py, sr * 0.7); pg.addColorStop(0, `rgba(235,210,175,${Math.min(0.35, m * 0.5) * b0})`); pg.addColorStop(1, 'rgba(235,210,175,0)'); x.fillStyle = pg; x.fillRect(g.cx - sr, g.cy - sr, sr * 2, sr * 2); } }
  // the art: upright frame, turned so its top points right while pouring
  const rot = Math.PI / 2 * (1 - turnE), res = a.final ? a.res.res : C.res, svg = campSvg(C.def.paint(res)), im = campImgFor(svg);
  if (im && im.ok) C.lastImg = im; const use = C.lastImg;
  x.save(); x.translate(g.cx + (a.final ? 0 : sl[0] * R * 0.13), g.cy + (a.final ? 0 : sl[1] * R * 0.13)); x.rotate(rot);
  const S2 = sr * 84 / 33 * 0.98;
  if (a.final && a.res && !a.res.spec.pull && C.def.moves.some(m => m.k === 'pull') && 'filter' in x) x.filter = 'blur(2px)';
  if (use) x.drawImage(use, -S2 / 2, -S2 / 2, S2, S2);
  x.filter = 'none';
  if (C.ghost && !a.final) { const gi = campImgFor(campSvg(C.def.paint(campPerfect(C.k)))); if (gi && gi.ok) { x.globalAlpha = 0.18; x.drawImage(gi, -S2 / 2, -S2 / 2, S2, S2); x.globalAlpha = 1; } }
  x.restore();
  if (!a.final) campGuides(x, g, sr);
  if (a.settle > 0) { x.strokeStyle = `rgba(255,255,255,${a.settle * 0.5})`; x.lineWidth = 3; x.beginPath(); x.arc(g.cx, g.cy, sr * (1 - a.settle * 0.3), 0, 7); x.stroke(); }
  x.restore();
  if (C.sensor && !a.final && (C.tilt ? C.tiltNow != null : artSensor.has)) {   // the level gauge, as on the classic arts
    const tn = C.tilt ? C.tiltNow : campTiltNow(), yb = g.cy - R * 1.5, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.07, lo = -10, hi = 45, X = dd => bx + bw * clamp((dd - lo) / (hi - lo), 0, 1);
    const lev = !C.tilt || (C.ph === 'move' && C.mi >= C.lvAt), z = lev ? [-ART_LEVEL, ART_LEVEL] : ART_TIP, okk = tn >= z[0] && tn <= z[1];
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh); x.fillStyle = '#3fd0a0'; x.fillRect(X(z[0]), yb, X(z[1]) - X(z[0]), bh);
    x.fillStyle = okk ? '#3fd0a0' : '#ffd27a'; x.beginPath(); x.arc(X(tn), yb + bh / 2, bh * 1.1, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
    x.font = `${Math.round(R * 0.1)}px sans-serif`; x.textAlign = 'center'; x.fillStyle = okk ? '#a8f0d4' : '#fff6e6';
    x.fillText(!C.tilt ? (okk ? 'Cup level ✓' : 'Keep the cup level for this one') : lev ? (okk ? 'Level ✓' : 'Level the phone as you finish') : okk ? 'Cup tipped ✓' : 'Tip the phone: right side down', g.cx, yb - bh * 0.9); x.textAlign = 'start';
  }
  if (C.ph === 'base' && !a.final) {                         // where to let go of the base
    const Z = campBaseZone(C.def), yb = g.cy + R * 1.45, bw = R * 1.6, bx = g.cx - bw / 2, bh = R * 0.09;
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(bx, yb, bw, bh); x.fillStyle = '#3fd0a0'; x.fillRect(bx + bw * Z[0] / 0.85, yb, bw * (Z[1] - Z[0]) / 0.85, bh);
    x.fillStyle = '#fff'; x.fillRect(bx + bw * C.fill / 0.85 - 3, yb - bh * 0.5, 6, bh * 2);
  }
  if (a.px != null && !a.final && C.inp.down) campToolDraw(x, g, a.px, a.py, campTool(a));
}
// upright cup units -> screen (top of the art to the right while pouring)
const campScr = (g, sr, p) => [g.cx - p[1] * sr, g.cy + p[0] * sr];
function campGuides(x, g, sr) {
  const a = art, C = a.camp, t = C.t, pro = C.pro; if (C.ph !== 'move') return;
  const mv = C.def.moves[C.mi], r = C.res[C.mi], glow = 0.55 + 0.4 * Math.sin(t * 6);
  x.save(); x.lineCap = 'round';
  const dot = (p, on, done, rad) => { const [X, Y] = campScr(g, sr, p); x.strokeStyle = done ? '#3fd0a0' : on ? '#fff' : 'rgba(255,255,255,0.35)'; x.lineWidth = sr * 0.03; x.beginPath(); x.arc(X, Y, sr * (rad || 0.12) * (on ? 1 + 0.15 * Math.sin(t * 10) : 1), 0, 7); x.stroke(); if (on) { x.fillStyle = 'rgba(255,255,255,0.25)'; x.fill(); } };
  if (mv.k === 'hold') { const f = clamp(r.c / mv.win[0], 0, 1), ok = r.c >= mv.win[0] && r.c <= mv.win[1], [X, Y] = campScr(g, sr, mv.at);
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = sr * 0.04; x.beginPath(); x.arc(X, Y, sr * 0.5, 0, 7); x.stroke();
    x.strokeStyle = ok ? '#3fd0a0' : r.c > mv.win[1] ? '#f0a040' : '#fff'; x.beginPath(); x.arc(X, Y, sr * 0.5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); x.stroke(); }
  if (mv.k === 'dots') mv.pts.forEach((p, i) => dot(p, i === (C.beat || 0) && C.beatT >= 0, i < (C.beat || 0)));
  if (mv.k === 'taps') mv.pts.forEach((p, i) => dot(p, !(r.hit || [])[i], (r.hit || [])[i], 0.1));
  if (mv.k === 'wiggle' && !pro) { const A = campScr(g, sr, mv.a), B = campScr(g, sr, mv.b), k = clamp((C.lane || 0) / mv.T, 0, 1), P = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, w = sr * (mv.horiz ? 0.6 : 0.28);
    const px = mv.horiz ? 0 : -uy, py = mv.horiz ? 1 : ux;                        // horizontal in the art = up/down on screen while turned
    x.setLineDash([sr * 0.04, sr * 0.04]); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = sr * 0.015; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke(); x.setLineDash([]);
    x.strokeStyle = '#fff'; x.lineWidth = sr * 0.03; x.beginPath(); x.moveTo(P[0] - px * w, P[1] - py * w); x.lineTo(P[0] + px * w, P[1] + py * w); x.stroke(); }
  if (mv.k === 'trace') { const pts = C.tr || campDense(mv.path), hit = C.trHit || [];
    pts.forEach((p, j) => { if (pro && j > 0 && j < pts.length - 1) return; const [X, Y] = campScr(g, sr, p); x.fillStyle = hit[j] ? '#3fd0a0' : `rgba(255,255,255,${j === 0 ? glow : 0.55})`; x.beginPath(); x.arc(X, Y, sr * (j === 0 ? 0.045 : 0.022), 0, 7); x.fill(); }); }
  if (mv.k === 'drags') { const sec = r.sec || {}; for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, p = [Math.cos(an) * 0.75, Math.sin(an) * 0.75], [X, Y] = campScr(g, sr, p), [cx, cy] = campScr(g, sr, [0, 0]);
    x.strokeStyle = sec[i] ? '#3fd0a0' : 'rgba(255,255,255,0.3)'; x.lineWidth = sr * 0.02; x.beginPath(); x.moveTo(cx, cy); x.lineTo(X, Y); x.stroke(); } }
  if (mv.k === 'spoon') { const [X, Y] = campScr(g, sr, [0, 0]); x.fillStyle = `rgba(255,255,255,${0.15 + 0.1 * Math.sin(t * 5)})`; x.beginPath(); x.arc(X, Y, sr * 0.55, 0, 7); x.fill(); }
  if (mv.k === 'pull') { const c = `rgba(120,240,200,${glow})`; x.strokeStyle = c; x.fillStyle = c; x.lineWidth = sr * 0.05;
    x.beginPath(); x.moveTo(g.cx + sr * 0.62, g.cy); x.lineTo(g.cx - sr * 0.62, g.cy); x.stroke(); x.beginPath(); x.moveTo(g.cx - sr * 0.78, g.cy); x.lineTo(g.cx - sr * 0.6, g.cy - sr * 0.1); x.lineTo(g.cx - sr * 0.6, g.cy + sr * 0.1); x.fill(); }
  x.restore();
}
function campToolDraw(x, g, sx, sy, k) {
  const s = g.R / 150; x.save();
  if (k === 'pitcher') { const tx = sx + 34 * s, ty = sy - 78 * s; x.strokeStyle = 'rgba(255,252,245,0.95)'; x.lineWidth = 9 * s; x.lineCap = 'round'; x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(sx + 4 * s, ty + 20 * s, sx, sy); x.stroke();
    gpSparks(x, sx, sy, s, performance.now() / 1000); const TP = gpPitcher(), PCc = TP ? TP.pc : ['#f4f7f9', '#c9d1d6', '#9aa4ab'];
    x.translate(tx, ty); x.rotate(0.15); x.scale(1.25, 1.25); x.globalAlpha = 0.85; const gr = x.createLinearGradient(8 * s, 0, 52 * s, 0); gr.addColorStop(0, PCc[0]); gr.addColorStop(0.5, PCc[1]); gr.addColorStop(1, PCc[2]); x.fillStyle = gr;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10 * s, 2 * s, 14 * s, 10 * s); x.lineTo(46 * s, 10 * s); x.lineTo(50 * s, 62 * s); x.quadraticCurveTo(32 * s, 68 * s, 12 * s, 62 * s); x.lineTo(14 * s, 18 * s); x.quadraticCurveTo(6 * s, 8 * s, 0, 0); x.fill(); }
  else if (k === 'pick') { x.strokeStyle = '#d9dee3'; x.lineWidth = 4 * s; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 50 * s, sy - 70 * s); x.stroke(); x.fillStyle = '#7a4a2a'; x.fillRect(sx + 40 * s, sy - 100 * s, 12 * s, 34 * s); }
  else if (k === 'sauce') { x.fillStyle = '#4a2412'; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 14 * s, sy - 26 * s); x.lineTo(sx + 40 * s, sy - 90 * s); x.lineTo(sx + 70 * s, sy - 78 * s); x.lineTo(sx + 26 * s, sy - 20 * s); x.fill(); }
  else if (k === 'spoon') { x.fillStyle = '#d9dee3'; x.beginPath(); x.ellipse(sx, sy - 8 * s, 18 * s, 12 * s, 0, 0, 7); x.fill(); x.fillRect(sx + 10 * s, sy - 80 * s, 6 * s, 70 * s); }
  x.fillStyle = 'rgba(42,163,146,0.9)'; x.beginPath(); x.arc(sx, sy, 4 * s + 2, 0, 7); x.fill(); x.restore();
}
// a stepped demo of an art: each move appears in turn (Watch, and the art intro)
function campDemo(host, k, loop) {
  if (!host) return; const d = CART[k], P = campPerfect(k), steps = d.moves.length + 1; let i = 0;
  const show = () => { if (!host.isConnected) return clearInterval(iv); const m = d.moves.map((mv, j) => j < i ? P[j] : { c: 0, s: 0 });
    host.innerHTML = `${campSvg(d.paint(m), true)}<span class="cpDemoT">${i === 0 ? '1. ' + d.how[0] : (i + 1) + '. ' + d.how[Math.min(i, d.how.length - 1)]}</span>`;
    i++; if (i > steps) { i = 0; if (!loop) clearInterval(iv); } };
  show(); const iv = window.__bcNoRaf ? null : setInterval(show, 1400);
}

// ---------- camp screens ----------
const campFace = (f, cls) => `<img class="${cls || 'cpFace'}" src="${CAMP_IMG}${f}.jpg" alt="" loading="lazy">`;
let campTab = 'camps';
function campTabs(on) { return `<div class="tabs">${[['camps', 'Camps'], ['certs', 'Certificates'], ['photos', 'Camp photos'], ['cups', 'Latte cups']].map(([k, n]) => `<button class="tab${on === k ? ' on' : ''}" data-ctab="${k}">${n}</button>`).join('')}</div>`; }
function campBindTabs() { document.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => { campTab = b.dataset.ctab; openCamps(); }); }
function campStatus(c) {
  const g = S.camps.grad[c.id], en = S.camps.enr[c.id];
  if (g) return `<span class="cpBadge t${g}">${CAMP_TIERS[g]} graduate</span>`;
  if (en) return `<span class="cpBadge">Enrolled · ${c.arts.filter(campPassed).length} of ${c.arts.length} arts passed</span>`;
  if (!campOpen(c)) return `<span class="cpBadge off">${campWhy(c)}</span>`;
  return `<span class="cpBadge buy">${campFee(c).toLocaleString()} coins to enroll</span>`;
}
function openCamps() {
  if (!featOn('camps')) { openHome(); return; }
  if (!campsUnlocked()) return openCampsLocked();
  if (campTab === 'certs') return openCampCerts();
  if (campTab === 'photos') return openCampPhotos();
  if (campTab === 'cups') return openCampCups();
  openSheet(`<h2>Barista camps</h2>${campTabs('camps')}
    <p class="note">Enroll to learn new latte arts from a coach. Pass each art's test (3 cups, 70% average) to graduate: Bronze 70%, Silver 85%, Gold 95%. Graduated arts join guest orders with bigger art tips.</p>
    <div class="cpList">${CAMPS.map(c => `<button class="cpRow" data-camp="${c.id}" style="--cc:${c.col}">${campFace(c.face)}<span class="cpRowT"><b>${c.n}</b><small>Coach ${c.coach} · ${c.city}</small>
      <span class="cpArts">${c.arts.map(k => campIcon(k, 'cpMini')).join('')}</span>${campStatus(c)}</span></button>`).join('')}</div>`, false);
  campBindTabs();
  document.querySelectorAll('[data-camp]').forEach(b => b.onclick = () => openCampPage(b.dataset.camp));
}
function openCampPage(id) {
  const c = CAMP[id], en = S.camps.enr[id] || S.camps.grad[id], g = S.camps.grad[id], run = featInShift();
  const rows = c.arts.map(k => { const d = CART[k], best = S.camps.best[k] || 0;
    return `<div class="cpArt">${campIcon(k, 'cpIco')}<div class="cpArtT"><b>${d.n}</b><small>${d.diff} · ${best ? `best test ${best}%` : 'not tested yet'}${best >= 70 ? ' · passed' : ''}</small>
      ${en ? `<div class="cpBtns"><button class="ghost" data-cw="${k}">Watch</button><button class="ghost" data-cd="${k}" ${run ? 'disabled' : ''}>Drill</button><button class="warm" data-ct="${k}" ${run ? 'disabled' : ''}>Test</button></div>` : ''}</div></div>`; }).join('');
  openSheet(`<button class="ghost" id="cpBack">‹ All camps</button>
    <div class="cpHero" style="--cc:${c.col}"><img src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait" class="${g ? '' : 'cpLocked'}"><div><span class="k">BARISTA CAMP</span><h2>${c.n}</h2><p>Coach ${c.coach}, ${c.city}</p></div></div>
    <div class="cpCoach">${campFace(c.face)}<p>“${c.hi}”</p></div>
    ${en ? '' : campOpen(c) ? `<button class="big" id="cpEnroll" ${S.coins < campFee(c) || run ? 'disabled' : ''}>Enroll for ${campFee(c).toLocaleString()} coins</button><p class="note">${run ? 'Enroll between shifts.' : S.coins < campFee(c) ? `You need ${(campFee(c) - S.coins).toLocaleString()} more coins.` : 'You can drill as often as you like. Tests are free.'}</p>` : `<p class="note">${campWhy(c)}.</p>`}
    ${run && en ? '<p class="note">Drills and tests open between shifts.</p>' : ''}
    <h3>${c.arts.length} arts to learn</h3><div class="cpArts2">${rows}</div>
    <p class="note">${g ? `You graduated with ${CAMP_TIERS[g]}. Retake any test to raise it.` : `Graduate with Gold to get the gold-rim ${c.n} latte cup. Every graduate gets the camp portrait.`}</p>`, false);
  $('cpBack').onclick = openCamps;
  if ($('cpEnroll')) $('cpEnroll').onclick = () => campEnroll(id);
  document.querySelectorAll('[data-cw]').forEach(b => b.onclick = () => openCampWatch(b.dataset.cw));
  document.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => campPour(b.dataset.cd, { camp: id, k: b.dataset.cd }));
  document.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => campPour(b.dataset.ct, { camp: id, k: b.dataset.ct, test: true, scores: [] }));
}
function campEnroll(id) {
  const c = CAMP[id]; if (!campsUnlocked() || S.camps.enr[id] || !campOpen(c) || S.coins < campFee(c) || featInShift()) return;
  S.coins -= campFee(c); S.camps.enr[id] = Date.now(); save(); if (SFX.play) SFX.play('register'); updateTop(); toast(`Enrolled in ${c.n}`, 'good'); if (typeof bcStatsSync === 'function') bcStatsSync();
  openCampPage(id);
}
function openCampWatch(k) {
  const d = CART[k], c = campArtCamp(k);
  openSheet(`<button class="ghost" id="cpBack">‹ ${c.n}</button><div class="cpCoach">${campFace(c.face)}<p>Coach ${c.coach} pours the ${d.n.toLowerCase()} for you, one move at a time.</p></div>
    <div class="cpDemo" id="cpDemo"></div><ol class="cpHow">${d.how.map(s => `<li>${s}</li>`).join('')}</ol>
    <p class="note">While you pour, the cup is turned with its top to the right, like the classic arts. It turns upright when served.</p>
    <p class="note">${campNoTilt(k) ? 'This one pours into a level cup: keep the phone flat the whole time.' : `On a phone, tip it toward the pitcher (right side down) while you fill the centre and pour, then bring it back to level on the ${d.moves.some(m => m.k === 'pull') ? 'pull-through' : 'last pour'}.`}</p>
    <button class="big" id="cpDrill">Drill it now</button>`, false);
  campDemo($('cpDemo'), k, true);
  $('cpBack').onclick = () => openCampPage(c.id); $('cpDrill').onclick = () => campPour(k, { camp: c.id, k });
}
// a drill or a test cup: the latte art box with no guest
function campPour(k, ctx) {
  if (featInShift()) { toast('Drills and tests open between shifts.'); return; }
  if (!campsUnlocked()) { openCamps(); return; }
  try { artAskMotion(); } catch (e) {}                    // tilt sensors on, as the art intro does (asks on iPhone)
  closeSheet(); openArt(null, null, k, true); art.campCtx = ctx; art.target = k; artStart();
}
function campTestDone(ctx) {
  const k = ctx.k, avg = Math.round(ctx.scores.reduce((x, y) => x + y, 0) / ctx.scores.length * 100), prev = S.camps.best[k] || 0, c = CAMP[ctx.camp];
  if (avg > prev) S.camps.best[k] = avg;
  const passed = avg >= 70, allPassed = c.arts.every(campPassed), tier = allPassed ? campTierOf(Math.min(...c.arts.map(a => S.camps.best[a] || 0))) : 0;
  const was = S.camps.grad[c.id] || 0, up = tier > was;
  if (up) { S.camps.grad[c.id] = tier; S.camps.gradAt[c.id] = Date.now(); }
  save(); if (typeof bcStatsSync === 'function') bcStatsSync();
  if (up) { campGraduated(c, tier, was); return; }
  openSheet(`<div class="cpRes"><span class="k">${CART[k].n.toUpperCase()} TEST</span><h2>${avg}% average</h2>
    <p>${ctx.scores.map((s, i) => `Cup ${i + 1}: ${Math.round(s * 100)}%`).join(' · ')}</p>
    <p class="note">${passed ? (avg > prev ? `Passed. ${prev ? `Your best was ${prev}%.` : ''}` : `Passed. Your best is still ${prev}%.`) : 'You need a 70% average to pass. Drill it and try again.'}${passed && !allPassed ? ` ${c.arts.filter(a => !campPassed(a)).map(a => CART[a].n).join(' and ')} still to pass.` : ''}</p>
    <button class="big" id="cpBackCamp">Back to ${c.n}</button></div>`, true);
  $('cpBackCamp').onclick = () => openCampPage(c.id);
}
function campGraduated(c, tier, was) {
  if (SFX.play) SFX.play('fanfare');
  openSheet(`<div class="cpGrad"><span class="k">${was ? 'CERTIFICATE UPGRADED' : 'GRADUATED'}</span>${campCert(c, tier)}
    ${was ? '' : `<img class="cpGradPic" src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait"><p><b>New camp photo</b> for your café.</p>`}
    <div class="cpCupRow">${campCup(c, tier >= 3)}<p><b>${tier >= 3 ? `Gold-rim ${c.n} latte cup` : `${c.n} latte cup`}</b>${tier >= 3 ? '' : '<br><small>Graduate with Gold for the gold rim.</small>'}</p></div>
    <p class="note">Guests can now order ${c.arts.map(a => CART[a].n.toLowerCase()).join(', ')}.</p>
    <button class="big" id="cpGradOk">Back to camps</button></div>`, true);
  $('cpGradOk').onclick = () => { campTab = 'camps'; openCamps(); };
}
function campCert(c, tier) {
  const dt = new Date(S.camps.gradAt[c.id] || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  return `<div class="cpCert t${tier}" style="--cc:${c.col}"><div class="cpSeal">${CAMP_TIERS[tier][0]}</div><span class="k">BARISTA CITY · ${c.n.toUpperCase()}</span>
    <h3>Certificate of ${CAMP_TIERS[tier]}</h3><p>This certifies that <b>${(S.settings && S.settings.name) || 'our barista'}</b> has completed ${c.n} and can pour ${c.arts.map(a => CART[a].n.toLowerCase()).join(', ')}.</p>
    <div class="cpSign"><span>Coach ${c.coach}</span><small>${dt}</small></div></div>`;
}
function openCampCerts() {
  const got = CAMPS.filter(c => S.camps.grad[c.id]);
  openSheet(`<h2>Barista camps</h2>${campTabs('certs')}${got.length ? got.map(c => campCert(c, S.camps.grad[c.id])).join('') : '<p class="note">No camp certificates yet. Graduate from a camp to earn one.</p>'}`, false);
  campBindTabs();
}
function openCampPhotos() {
  openSheet(`<h2>Barista camps</h2>${campTabs('photos')}<p class="note">Each camp gives one portrait that no other camp gives.</p>
    <div class="cpPhotos">${CAMPS.map(c => S.camps.grad[c.id] ? `<figure><img src="${CAMP_IMG}${c.pic}.jpg" alt="${c.n} camp portrait"><figcaption>${c.n}</figcaption></figure>` : `<figure class="cpLock"><span>?</span><figcaption>${c.n}</figcaption></figure>`).join('')}</div>`, false);
  campBindTabs();
}
function campCup(c, gold) {
  const id = 'cpg' + c.id;
  return `<svg class="cpCup" viewBox="0 0 140 110" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".3" stop-color="#ffe9a3"/><stop offset=".6" stop-color="#d49b22"/><stop offset="1" stop-color="#9a6612"/></linearGradient></defs>
    <ellipse cx="70" cy="96" rx="62" ry="11" fill="#000" opacity=".3"/><ellipse cx="70" cy="90" rx="60" ry="12" fill="${c.col}"/><ellipse cx="70" cy="90" rx="60" ry="12" fill="url(#${id})"/>
    <path d="M114 42 q22 -2 20 16 q-2 16 -26 14" stroke="${c.col}" stroke-width="7" fill="none"/><path d="M22 34 q4 52 48 54 q44 -2 48 -54z" fill="${c.col}"/><path d="M22 34 q4 52 48 54 q44 -2 48 -54z" fill="url(#${id})"/>
    <ellipse cx="70" cy="34" rx="48" ry="12" fill="${gold ? `url(#${id}g)` : '#f4efe8'}"/><ellipse cx="70" cy="35" rx="43" ry="9.5" fill="#8a5530"/>
    <g transform="translate(70 35) scale(.62 .2) translate(-42 -42)" fill="${CW}">${CART[c.arts[0]].paint(campPerfect(c.arts[0]))}</g>${gold ? `<path d="M30 60 q40 20 80 0" stroke="url(#${id}g)" stroke-width="2.5" fill="none"/>` : ''}</svg>`;
}
function openCampCups() {
  openSheet(`<h2>Barista camps</h2>${campTabs('cups')}<p class="note">Each camp gives its own porcelain latte cup. Graduate with Gold for the gold rim. Pick the cup you serve in on the café wall of the Golden Pitcher Cup.</p>
    <div class="cpCups">${CAMPS.map(c => { const t = S.camps.grad[c.id]; return `<figure class="${t ? '' : 'cpLock'}">${t ? campCup(c, t >= 3) : '<span>?</span>'}<figcaption>${c.n}${t >= 3 ? ' · gold rim' : ''}</figcaption></figure>`; }).join('')}</div>`, false);
  campBindTabs();
}
// a small card on the café home
function campHome() {
  if (!featOn('camps') || !S.tutDone) return '';
  const n = campGradCount(), enr = CAMPS.find(c => S.camps.enr[c.id] && !S.camps.grad[c.id]);
  return `<button class="cpHome" id="cpHomeBtn">${campFace(enr ? enr.face : 'nena')}<span><b>Barista camps</b><small>${!campsUnlocked() ? 'For seasoned baristas: see what opens them' : enr ? `Studying at ${enr.n}: ${enr.arts.filter(campPassed).length} of ${enr.arts.length} arts passed` : n ? `${n} of ${CAMPS.length} camps graduated` : 'Learn 16 new latte arts from six coaches'}</small></span></button>`;
}
function campBindHome() { const b = $('cpHomeBtn'); if (b) b.onclick = () => { campTab = 'camps'; openCamps(); }; }
// tips: graduated arts pay more when a guest ordered them
function campTip(g, c, mul) {
  if (!CAMP_READY) return 0; const d = c.drink, a = d && d.art; if (!a || !CART[a.pattern] || !featOn('camps')) return 0;
  const ordered = g.spec.art === a.pattern, k = CART_TIP[CART[a.pattern].diff] || 1;
  if (ordered) S.camps.served = (S.camps.served || 0) + 1;
  if (a.score < 0.5) return 0;
  const t = Math.round((ordered ? 3 : 1) * k * (1 + 3 * a.score) * mul); addGFloat(g.slot, 50, `+${t} ${CART[a.pattern].n.toLowerCase()} tip`, '#fbf4e6', 13); return t;
}
// what the CRM sees (only with Share gameplay stats on)
function campSnap() { const c = S.camps; return c ? { unlocked: !!c.unlocked, enr: Object.keys(c.enr), grad: Object.assign({}, c.grad), best: Object.assign({}, c.best), served: c.served || 0, drills: c.drills || 0 } : null; }

// ---------- Barista Journey: the Camps chapter (two stages, only with the early access) ----------
Object.assign(JM, {
  campEnr: n => [Object.keys(S.camps.enr).length, n], campUnl: () => [campsUnlocked() ? 1 : 0, 1],
  campPass: n => [CART_IDS.filter(campPassed).length, n],
  campGrad: (t, n) => [campGradCount(t), n],
  campServed: n => [S.camps.served || 0, n]
});
if (featOn('camps')) {
  const n0 = JN.length, lv0 = JN[n0 - 1].lv;
  JN.push(
    { n: n0 + 1, name: 'Camp student', lv: lv0 + 1, chest: 420, m: [[`c1u`, 'Unlock the barista camps', 80, 40, 'camps', 'campUnl'], [`c1a`, 'Enroll in a barista camp', 60, 40, 'camps', 'campEnr', 1], [`c1b`, 'Pass a camp art test', 90, 50, 'camps', 'campPass', 1], [`c1c`, 'Graduate from a camp', 110, 60, 'camps', 'campGrad', 1, 1]],
      u: [{ k: 'rank', t: 'Camp graduate' }] },
    { n: n0 + 2, name: 'Pour school', lv: lv0 + 3, chest: 500, m: [[`c2a`, 'Earn 3 camp certificates', 120, 60, 'camps', 'campGrad', 1, 3], [`c2b`, 'Earn a Gold camp certificate', 140, 70, 'camps', 'campGrad', 3, 1], [`c2c`, 'Serve 20 ordered camp arts', 120, 60, 'play', 'campServed', 20]],
      u: [{ k: 'rank', t: 'Golden Pitcher Cup next' }] }
  );
  if (S.jn && S.jn.stage === n0 && S.jn.cleared.includes(n0)) { S.jn.stage = n0 + 1; JN[n0].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
CAMP_READY = true;
document.querySelectorAll('[data-go="camps"]').forEach(b => { b.style.display = featOn('camps') ? '' : 'none'; });
function campExpose() {                                           // test hooks (pause.js calls this after window.__bc exists)
  try { Object.defineProperty(window.__bc || (window.__bc = {}), 'art', { get: () => art, configurable: true }); } catch (e) {}
  Object.assign(window.__bc || (window.__bc = {}), { CAMPS, CART, campPourStart, campStep, campInput, campNext, campScore, campNoTilt, campLevelAt, campFinish, openCamps, openCampPage, campEnroll, campPour, campTestDone, campTip, campOrderArts, campCanPour, campPerfect, campSnap, campInit, campGate, campsUnlocked });
}
