// =====================================================================
// The cold bar (Dev build 135, his ask: "cold bar (new recipes, spoon mixer, frother)").
// A second bar behind your counter. Your front counter (cup stack, slots, drawers, pitchers) stays the same;
// the back bar switches between the hot bar (grinder, machine, steam) and the cold bar (fridge with cold brew and
// cold water, ice bin, blender, bar spoon, milk frother, sink). Machines keep running on the bar you are not looking at.
// Everything is dragged by hand: bottles and the spoon onto a cup, a cup onto the blender, milk into the frothing jug,
// the frother into the jug, the jug onto a cup. Tools open by level: bar 7, spoon 8, frother 9, blender 12.
// =====================================================================
const COLD_LV = { bar: 7, spoon: 8, froth: 9, blend: 12 };
const coldOn = () => S.lvl >= COLD_LV.bar;
const coldHas = k => S.lvl >= COLD_LV[k];
function station() { return coldOn() && W.station === 'cold' ? 'cold' : 'hot'; }
const CB_X = 30, CW_X = 74, BOTTLE_Y = 150, ICEBIN = [138, 226], BLEND = [211, 226], SPOON = [267, 226], FJ = [318, 226], FROTHER = [378, 150], SINK = [377, 210];
const COLD_KEYS = ['blend', 'blender', 'spoon', 'fj', 'frother', 'cbrew', 'cwater'];
const HOT_KEYS = ['grinder', 'grind', 'tamp', 'tamper', 'group', 'brew', 'wand', 'water', 'tray', 'pf', 'spray', 'wdt', 'dist', 'screen', 'machine'];
const coldTool = it => /^(cbrew|cwater|spoon|fj|frother|blender|locked)(:|$)/.test(it);

// ---------------- Which bar ----------------
function cupVisible(c) { const k = c.loc.k; return k === 'slot' || (station() === 'hot' ? k === 'tray' || k === 'water' : k === 'blend'); }
function setStation(st) {
  if (!coldOn() || (st !== 'hot' && st !== 'cold') || st === station()) return;
  W.station = st; picked = null; drawer = null;
  if (drag) { drag = null; const l = $('dragL'); if (l) l.innerHTML = ''; }
  const bg = $('bg'); if (bg) bg.innerHTML = bgSVG();
  SFX.play('swoosh');
  if (st === 'cold' && !S.coldSeen) { S.coldSeen = 1; save(); toast('The cold bar: fridge, ice, blender, bar spoon and frother. Shots and milk keep going on the hot bar.', 'good'); }
  liveScene(); applyHint();
}
// the bar a hint key lives on (null = the front counter, seen from both)
function keyStation(key) {
  if (!key) return null;
  const [k, v] = key.split(':');
  if (HOT_KEYS.includes(k)) return 'hot';
  if (COLD_KEYS.includes(k)) return 'cold';
  if (k === 'cup') { const c = cupById(v); return !c || c.loc.k === 'slot' ? null : c.loc.k === 'blend' ? 'cold' : 'hot'; }
  if (k === 'pit') { const p = pitById(v); return p && p.loc.k === 'wand' ? 'hot' : null; }
  return null;
}
// A step on the other bar becomes "switch bars"; a cup that has to cross bars goes back to the counter first.
function stationFix(p) {
  if (!p || p.wait || !coldOn() || !p.from) return p;
  const a = keyStation(p.from), b = p.to && !p.to.startsWith('guest:') ? keyStation(p.to) : null;
  if (a && b && a !== b) {
    const i = freeSlot();
    if (i < 0) return { wait: true, text: 'Your counter is full. Serve or throw out a cup.' };
    const cupKey = /^cup:/.test(p.from) ? p.from : p.to;
    return stationFix({ text: 'Bring the glass back to your counter first', from: cupKey, to: 'slot:' + i });
  }
  const need = a || b;
  if (need && need !== station()) return { text: `Tap ${need === 'cold' ? 'Cold bar' : 'Hot bar'}, then ${p.text.charAt(0).toLowerCase() + p.text.slice(1)}`, from: 'station:' + need, sw: need };
  return p;
}
// how many things are done and waiting on a bar (the dot on the switch)
function readyOn(st) {
  if (st === 'hot') return W.cups.filter(c => (c.loc.k === 'tray' || c.loc.k === 'water') && !c.job && !W.pfs.some(p => p.job && p.job.cup === c.id) && (c.drink.shot || c.drink.water)).length
    + W.pits.filter(p => p.loc.k === 'wand' && p.milk && p.milk.steamed && !p.job).length;
  return W.cups.filter(c => c.loc.k === 'blend' && c.drink.blended && !c.job).length + (W.fj && W.fj.milk && W.fj.milk.frothed ? 1 : 0);
}
const ICO_SNOW = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3.6 10.5l3.6-.6-1.2-3.4M20.4 13.5l-3.6.6 1.2 3.4M3.6 13.5l3.6.6-1.2 3.4M20.4 10.5l-3.6-.6 1.2-3.4"/></svg>';
const ICO_HOT = '<svg viewBox="0 0 24 24"><path d="M4 10h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 010 5H17"/><path d="M8 3c-1 1.5 1 2.5 0 4M12 3c-1 1.5 1 2.5 0 4"/></svg>';
(function stationBtnMake() {
  const h = $('hint'); if (!h || $('stationBtn')) return;
  const b = document.createElement('button'); b.id = 'stationBtn'; b.type = 'button'; b.hidden = true;
  b.innerHTML = '<span class="stIco"></span><span class="stLbl"></span><i class="stDot" hidden></i>';
  h.insertBefore(b, $('goBtn'));
  b.onclick = () => { SFX.init(); setStation(station() === 'hot' ? 'cold' : 'hot'); };
})();
let stKey = '';
function stationBtn() {
  const b = $('stationBtn'); if (!b) return;
  const on = !!(G.running && coldOn()); b.hidden = !on; if (!on) { stKey = ''; return; }
  const to = station() === 'hot' ? 'cold' : 'hot', n = readyOn(to), glow = !!(curHint && curHint.sw === to && curHint.show), fresh = to === 'cold' && !S.coldSeen;
  const key = [to, n, glow, fresh].join();
  if (key === stKey) return; stKey = key;
  b.className = to + (glow || fresh ? ' glow' : '');
  b.querySelector('.stIco').innerHTML = to === 'cold' ? ICO_SNOW : ICO_HOT;
  b.querySelector('.stLbl').textContent = to === 'cold' ? 'Cold bar' : 'Hot bar';
  const dot = b.querySelector('.stDot'); dot.hidden = !n; dot.textContent = n ? String(n) : '';
  b.setAttribute('aria-label', `Switch to the ${to} bar${n ? `, ${n} ready there` : ''}`);
}

// ---------------- Actions ----------------
function pourCold(c, kind) {
  if (!c) return;
  const d = c.drink, o = orderOf(c), s = o ? o.spec : null;
  if (kind === 'cbrew') {
    if (d.coldBrew) { toast('This glass already has cold brew'); return; }
    const ml = (s && s.coldBrew) || 220; d.coldBrew = ml; d.layers.push({ k: 'cbrew', ml, color: '#3a2215' });
  } else {
    if (d.coldWater) { toast('This glass already has cold water'); return; }
    const ml = (s && s.coldWater) || 180; d.coldWater = ml; d.layers.push({ k: 'cwater', ml, color: d.shot ? '#5a3522' : '#bcd9e4' });
  }
  picked = null; W.sel = c; SFX.play('pour');
  const [x, y] = cupPos(c); addFloat(x, y - 56, kind === 'cbrew' ? 'Cold brew' : 'Cold water', '#9fd8f0', 11);
}
function startStir(c) {
  if (!c || c.job) return;
  if (!c.drink.layers.some(l => l.k !== 'ice')) { toast('Nothing to stir yet'); return; }
  c.job = { k: 'stir', t: 0, dur: 1.2 }; picked = null; W.sel = c; SFX.play('stir');
}
function startBlend(c) {
  if (!c) { toast('Drag a glass onto the blender first'); return; }
  if (c.job) return;
  if (c.drink.blended) { toast('Already blended. Drag it to your counter or up to the guest.'); return; }
  if (!c.drink.layers.length) { toast('The glass is empty. Fill it, then blend.'); return; }
  c.job = { k: 'blend', t: 0, dur: 3.2, h: SFX.loop('blend') }; W.sel = c;
}
function startFroth() {
  const f = W.fj;
  if (!coldHas('froth')) return;
  if (!f.milk) { toast('Pour cold milk into the frothing jug first'); return; }
  if (f.milk.frothed || f.job) return;
  f.job = { k: 'froth', t: 0, dur: 2.6, h: SFX.loop('froth') }; picked = null;
}
function pourFoam(c) {
  const f = W.fj; if (!c || !f.milk || !f.milk.frothed) return;
  const d = c.drink;
  if (d.coldFoam) { toast('This glass already has cold foam'); return; }
  d.coldFoam = { type: f.milk.type, ml: 50 }; d.layers.push({ k: 'cfoam', ml: 50, color: '#fdfaf3' });
  f.milk = null; W.sel = c; SFX.play('pour');
  const [x, y] = cupPos(c); addFloat(x, y - 60, 'Cold foam', '#fff', 11);
}
// mix the layers into one colour: stirring keeps the ice and the foam apart, blending spins everything (ice too) together
function rgbOf(col) {
  if (col[0] === '#') return [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16), 1];
  const m = col.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] != null ? +m[3] : 1];
}
function coldMix(d, blend) {
  const keep = l => l.k === 'cfoam' || (!blend && (l.k === 'ice' || l.k === 'icecream'));
  const mix = d.layers.filter(l => !keep(l)); if (!mix.length) return;
  let ml = 0, ws = 0, r = 0, g = 0, b = 0;
  for (const l of mix) { const c = rgbOf(l.color), w = l.ml * c[3]; ml += l.ml; ws += w; r += c[0] * w; g += c[1] * w; b += c[2] * w; }
  ws = ws || 1; r /= ws; g /= ws; b /= ws;
  if (blend) { r += (244 - r) * 0.3; g += (234 - g) * 0.3; b += (222 - b) * 0.3; }
  const hex = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  d.layers = [...d.layers.filter(l => keep(l) && l.k !== 'cfoam'), { k: blend ? 'blend' : 'mix', ml: Math.round(blend ? ml * 1.15 : ml), color: '#' + hex(r) + hex(g) + hex(b) }, ...d.layers.filter(l => l.k === 'cfoam')];
  if (blend) d.blended = true; else d.stirred = true;
}
// what was still missing when a glass was stirred or blended (it should go last)
function coldEarly(c, blend) {
  const o = orderOf(c); if (!o) return '';
  const s = o.spec, d = c.drink, m = [];
  if (blend && s.ice && !d.ice) m.push('ice');
  for (const [k, n] of Object.entries(s.pumps)) if ((d.pumps[k] || 0) < n) { m.push(SYRUPS[k].name.toLowerCase()); break; }
  if (s.shot && !d.shot) m.push('the shot');
  if (s.milk && !d.milk) m.push('the milk');
  if (s.coldBrew && !d.coldBrew) m.push('the cold brew');
  return m.join(', ');
}
function coldCupDone(c, j) {
  const d = c.drink, [x, y] = cupPos(c);
  if (j.k === 'stir') {
    d.stirEarly = coldEarly(c, false);
    if (d.coldFoam) { d.coldFoam = null; d.layers = d.layers.filter(l => l.k !== 'cfoam'); toast('The cold foam got stirred in. Stir first, then add the foam.', 'warn'); }
    coldMix(d, false); addFloat(x, y - 60, 'Stirred', '#9fd8f0', 12);
  }
  if (j.k === 'blend') { d.blendEarly = coldEarly(c, true); coldMix(d, true); SFX.play('click'); addFloat(BLEND[0], BLEND[1] - 130, 'Smooth!', '#9fd8f0', 13); }
}
function coldTick(dt) {
  const f = W.fj, j = f && f.job; if (!j) return false;
  j.t += dt; if (j.t < j.dur) return false;
  if (j.h) j.h.stop(); f.job = null;
  if (f.milk) { f.milk.frothed = true; f.milk.at = G.t; }
  SFX.play('click'); addFloat(FJ[0], FJ[1] - 70, 'Cold foam ready', '#fff', 11);
  return true;
}

// ---------------- Drops and taps (called from logic.js and geo.js) ----------------
function coldDrop(k, v, tk, tv) {
  const c = tk === 'cup' ? cupById(tv) : null;
  if (k === 'cbrew' || k === 'cwater') { if (c) pourCold(c, k); return true; }
  if (k === 'spoon') { if (c) startStir(c); return true; }
  if (k === 'frother') { if (tk === 'fj') startFroth(); return true; }
  if (k === 'fj') {
    if (tk === 'knock') { W.fj.milk = null; SFX.play('pour'); toast('Frothing jug emptied'); return true; }
    if (c) pourFoam(c); return true;
  }
  if (k === 'milk' && tk === 'fj') {
    if (W.fj.milk || W.fj.job) { toast('The frothing jug already has milk'); return true; }
    W.fj.milk = { type: v, ml: 120, frothed: false }; SFX.play('pour'); drawer = null;
    if (autoMachines()) startFroth();
    return true;
  }
  return false;
}
function coldTargets(k, add, vis) {
  if (station() !== 'cold') return;
  if (k === 'cbrew' || k === 'cwater') vis().forEach(c => add('cup:' + c.id, 54));
  if (k === 'spoon' && coldHas('spoon')) vis().filter(c => !c.job && c.drink.layers.some(l => l.k !== 'ice')).forEach(c => add('cup:' + c.id, 54));
  if (k === 'fj' && W.fj.milk && !W.fj.job) { if (W.fj.milk.frothed) vis().forEach(c => add('cup:' + c.id, 54)); add('knock', 50); }
  if (k === 'frother' && coldHas('froth') && W.fj.milk && !W.fj.milk.frothed && !W.fj.job) add('fj', 62);
}
// tapAt (geo.js): a tap on a cold bar tool, with nothing in hand that goes there
function coldTap(it) {
  if (!coldTool(it)) return false;
  const [k, v] = it.split(':');
  if (k === 'locked') { toast(`${{ spoon: 'The bar spoon', froth: 'The milk frother', blend: 'The blender' }[v]} opens at level ${COLD_LV[v]}`); return true; }
  if (k === 'blender') { picked = null; startBlend(cupAt('blend')); return true; }
  if (k === 'frother') { picked = null; startFroth(); return true; }
  if (k === 'fj') {
    const f = W.fj;
    if (f.milk && !f.milk.frothed && !f.job) { startFroth(); return true; }
    if (f.milk && f.milk.frothed) { picked = { it }; SFX.play('tap'); toast('Holding the cold foam. Tap a glass to top it.'); return true; }
    toast(f.job ? 'Frothing…' : 'Drag cold milk from the Milk drawer into the frothing jug'); return true;
  }
  picked = picked && picked.it === it ? null : { it }; SFX.play('tap');
  if (picked) toast({ cbrew: 'Holding the cold brew. Tap a glass to pour it.', cwater: 'Holding the cold water. Tap a glass to pour it.', spoon: 'Holding the bar spoon. Tap a glass to stir it.' }[k]);
  return true;
}
// tapIt (logic.js): hint steps with no drop target
function coldTapIt(k, v) {
  if (k === 'station') { setStation(v); return true; }
  if (k === 'blender') { startBlend(cupAt('blend')); return true; }
  if (k === 'frother' || k === 'fj') { startFroth(); return true; }
  if (k === 'locked') { coldTap('locked:' + v); return true; }
  return false;
}

// ---------------- Hints ----------------
function coldSteps(g, c) {
  const s = g.spec, d = c.drink;
  if (s.stir && !d.stirred) {
    if (c.job) return { wait: true, text: c.job.k === 'stir' ? 'Stirring…' : 'Waiting for the glass…' };
    return { text: 'Stir with the bar spoon so nothing sinks: drag it into the glass', from: 'spoon', to: 'cup:' + c.id };
  }
  if (s.blend && !d.blended) return blendSteps(c);
  if (s.coldFoam && !d.coldFoam) return foamSteps(g, c);
  return null;
}
function blendSteps(c) {
  if (c.job) return { wait: true, text: c.job.k === 'blend' ? 'Blending…' : 'Waiting for the glass…' };
  if (c.loc.k !== 'blend') return cupAt('blend') ? { wait: true, text: 'The blender is in use. Take the blended drink off first.' } : { text: 'Drag the glass onto the blender', from: 'cup:' + c.id, to: 'blend' };
  return { text: 'Tap the blender to blend until smooth', from: 'blender', fromR: 34 };
}
function foamSteps(g, c) {
  const s = g.spec, t = s.foamMilk || s.milkType, f = W.fj;
  if (f.job) return { wait: true, text: 'Frothing the cold foam…' };
  if (f.milk && f.milk.type !== t) return { text: 'The frothing jug has the wrong milk. Pour it out in the sink.', from: 'fj', to: 'knock' };
  if (f.milk && f.milk.frothed) return { text: 'Drag the frothing jug onto the glass to add the cold foam', from: 'fj', to: 'cup:' + c.id };
  if (f.milk) return { text: 'Froth it: drag the frother into the jug', from: 'frother', to: 'fj' };
  return { text: `Pour cold ${MILKS[t].name.toLowerCase()} into the frothing jug`, from: 'milk:' + t, to: 'fj' };
}

// ---------------- Scoring ----------------
function coldScore(s, d, add) {
  if (s.coldWater && d.coldWater) add('Cold water', 1, 1, `${d.coldWater} ml`);
  if (!s.coldWater && d.coldWater) add('Water', 0.4, 1, `${s.name} has no added water`);
  if (s.coldBrew && d.coldBrew) add('Cold brew', 1, 1.5, `${d.coldBrew} ml over ice`);
  if (!s.coldBrew && d.coldBrew) add('Cold brew', 0.4, 1, `${s.name} has no cold brew`);
  if (s.stir && d.stirred) add('Mixed', d.stirEarly ? 0.6 : 1, 1, d.stirEarly ? `Stir after everything is in (it was missing ${d.stirEarly}), so nothing sinks` : 'Stirred well, nothing sank to the bottom');
  if (s.blend && d.blended) add('Blend', d.blendEarly ? 0.5 : 1, 1.5, d.blendEarly ? `Blend last: ${d.blendEarly} went in after the blender` : 'Smooth and icy');
  if (!s.blend && d.blended) add('Blend', 0.3, 1.5, `${s.name} is not a blended drink`);
  if (s.coldFoam && d.coldFoam) { const t = s.foamMilk || s.milkType, okT = d.coldFoam.type === t;
    add('Cold foam', okT ? 1 : 0.6, 1.5, okT ? `${MILKS[t].name} cold foam` : `Cold foam is made with ${MILKS[t].name.toLowerCase()}`); }
  if (!s.coldFoam && d.coldFoam) add('Cold foam', 0.5, 1, `${s.name} has no cold foam`);
}

// ---------------- Drawing ----------------
function coldBottle(x, base, kind, sc = 1) {
  const brew = kind === 'cbrew', glass = brew ? '#4a2a17' : '#d8eef6', liq = brew ? '#2b170c' : '#a9d8ea', cap = brew ? '#1c1c1e' : '#2f7fb4';
  return `<g transform="translate(${x},${base}) scale(${sc})"><path d="M-13 0 v-46 q0 -6 6 -9 v-9 h14 v9 q6 3 6 9 v46 q0 3 -3 3 h-20 q-3 0 -3 -3z" fill="${glass}" stroke="${brew ? '#2a170c' : '#8fbcd0'}" stroke-width="1.4"/>
    <rect x="-11" y="-40" width="22" height="38" rx="2" fill="${liq}" opacity="${brew ? 1 : .7}"/><rect x="-8" y="-70" width="16" height="7" rx="2" fill="${cap}"/>
    <rect x="-12" y="-33" width="24" height="15" fill="${brew ? '#f3e2c4' : '#ffffff'}" opacity=".95"/><text y="-23" text-anchor="middle" font-size="8" font-weight="800" fill="${brew ? '#5a3320' : '#2f7fb4'}">${brew ? 'BREW' : 'H₂O'}</text>
    <path d="M-9 -44 v36" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"/></g>`;
}
function coldSpoon(x, y, sc = 1, rot = 0) {   // y = bottom of the bowl
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${sc})"><path d="M0 -4 V-100" stroke="#aeb8bf" stroke-width="3.2"/><path d="M-.8 -6 V-98" stroke="#eef2f4" stroke-width="1"/>${[-90, -78, -66, -54, -42, -30].map(t => `<path d="M-2.2 ${t} l4.4 5" stroke="#8a949c" stroke-width="1"/>`).join('')}<circle cy="-103" r="4" fill="url(#pmChrome)"/><ellipse cy="0" rx="4" ry="6.5" fill="url(#pmChrome)" stroke="#8a949c" stroke-width=".8"/></g>`;
}
function coldJug(x, base, milk, sc = 1, foaming = 0) {
  const h = milk ? (milk.frothed ? 40 : 22) : 0, col = milk ? MILKS[milk.type].color : '#fff';
  return `<g transform="translate(${x},${base}) scale(${sc})"><path d="M-17 -54 h34 l-2 50 q0 4 -4 4 h-22 q-4 0 -4 -4z" fill="rgba(220,238,245,.35)" stroke="#9cc3d1" stroke-width="1.6"/>
    <path d="M-17 -46 q-10 2 -9 13 q1 9 9 9" stroke="#9cc3d1" stroke-width="3" fill="none"/>
    ${milk ? `<path d="M${-15 + (54 - h) * 0.04} ${-2 - h} h${30 - (54 - h) * 0.08} l-1 ${h - 1} q0 2 -2 2 h-24 q-2 0 -2 -2z" fill="${col}"/>${milk.frothed || foaming ? `<path d="M-14 ${-2 - h} h28 v${milk.frothed ? 16 : 6 * foaming} h-28z" fill="#fffdf8" opacity=".95"/>` : ''}` : ''}
    <path d="M-13 -50 l2 44" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>
    ${milk ? `<text y="-8" text-anchor="middle" font-size="7.5" font-weight="800" fill="#3a2116" opacity=".75">${MILKS[milk.type].name.split(' ')[0].replace('Half', 'H&amp;H')}</text>` : ''}</g>`;
}
function coldFrother(x, y, sc = 1, rot = 0) {   // y = whisk
  return `<g transform="translate(${x},${y}) rotate(${rot}) scale(${sc})"><rect x="-6" y="-92" width="12" height="46" rx="5" fill="#2a2a2e"/><circle cy="-80" r="3" fill="#2aa392"/><path d="M0 -46 V-6" stroke="#aeb8bf" stroke-width="2.6"/><circle r="5.5" fill="none" stroke="#c9d0d5" stroke-width="1.8"/><circle r="2.5" fill="none" stroke="#c9d0d5" stroke-width="1.2"/></g>`;
}
function stirArt(x, y, w, j) {
  const a = Math.sin(j.t * 16) * 16;
  return `<g pointer-events="none">${coldSpoon(x + Math.sin(j.t * 16) * w * 0.12, y - 8, 0.7, a)}<path d="M${x - w * 0.25} ${y - w * 0.45} q${w * 0.25} 7 ${w * 0.5} 0" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none"/></g>`;
}
function coldDragArt(it) {
  const k = it.split(':')[0];
  if (k === 'cbrew' || k === 'cwater') return `<g transform="rotate(-30)">${coldBottle(0, 30, k, 1.25)}</g>`;
  if (k === 'spoon') return coldSpoon(0, 40, 0.9, -20);
  if (k === 'fj') return coldJug(0, 30, W.fj.milk, 1.25);
  if (k === 'frother') return coldFrother(0, 40, 1.1, -15);
  return '';
}
// static back of the cold bar
function coldBg() {
  let s = `<defs><pattern id="cbTiles" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#e6f1f4"/><path d="M0 9.5h20M10 0v10" stroke="#c4d9df" stroke-width=".9"/></pattern>
    <linearGradient id="cbFrost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7fb"/><stop offset="1" stop-color="#bfe0ec"/></linearGradient></defs>
    <rect width="${VW}" height="232" fill="url(#cbTiles)"/>`;
  // fridge
  s += `<rect x="4" y="8" width="96" height="218" rx="8" fill="url(#pmSteel)" stroke="#7d868e" stroke-width="1.5"/><rect x="10" y="24" width="84" height="196" rx="4" fill="url(#cbFrost)" stroke="#9cc3d1" stroke-width="1.5"/>
    <rect x="10" y="11" width="84" height="11" rx="3" fill="#1d2a30"/><text x="22" y="20" font-size="8" font-weight="800" fill="#7fe0cf">4 °C</text><text x="88" y="20" text-anchor="end" font-size="7.5" font-weight="800" fill="#cfe9f3" letter-spacing=".5">FROSTEL</text>
    <g transform="translate(52,52)" stroke="#8cc4d6" stroke-width="2" fill="none" stroke-linecap="round">${[0, 60, 120].map(r => `<path d="M0 -15 V15 M-4 -11 l4 3 4 -3 M-4 11 l4 -3 4 3" transform="rotate(${r})"/>`).join('')}</g>
    <rect x="10" y="${BOTTLE_Y}" width="84" height="5" fill="#9fb4bd"/><rect x="10" y="190" width="84" height="4" fill="#b9ccd3"/>
    <rect x="95" y="70" width="4" height="70" rx="2" fill="url(#pmChromeV)"/>`;
  // ice bin
  s += `<path d="M${ICEBIN[0] - 31} ${ICEBIN[1] - 52} h62 l-4 52 h-54z" fill="url(#pmSteel)" stroke="#7d868e" stroke-width="1.5"/>
    ${[[-22, -54], [-11, -58], [0, -55], [11, -59], [22, -54], [-16, -62], [5, -64], [16, -63]].map(([dx, dy], i) => `<rect x="${ICEBIN[0] + dx - 6}" y="${ICEBIN[1] + dy - 6}" width="12" height="11" rx="3" fill="${i % 2 ? '#ffffff' : '#e3f4fa'}" stroke="#a9d3e2" stroke-width=".8"/>`).join('')}
    <path d="M${ICEBIN[0] + 14} ${ICEBIN[1] - 66} l16 -22" stroke="#c9d0d5" stroke-width="5" stroke-linecap="round"/><path d="M${ICEBIN[0] + 4} ${ICEBIN[1] - 60} q6 -12 18 -6 l-6 10z" fill="url(#pmChrome)"/>`;
  // blender base
  s += `<path d="M${BLEND[0] - 24} ${BLEND[1]} h48 l-5 -28 h-38z" fill="#26262a"/><rect x="${BLEND[0] - 20}" y="${BLEND[1] - 31}" width="40" height="5" rx="2" fill="url(#pmChrome)"/>
    <circle cx="${BLEND[0]}" cy="${BLEND[1] - 13}" r="6" fill="url(#pmChrome)"/><circle cx="${BLEND[0]}" cy="${BLEND[1] - 13}" r="3" fill="#2aa392"/><text x="${BLEND[0]}" y="${BLEND[1] - 2}" text-anchor="middle" font-size="5.5" font-weight="800" fill="#cfd6db" letter-spacing=".6">GLACIO</text>`;
  // spoon rinse cup, frother hook, sink
  s += `<rect x="${SPOON[0] - 11}" y="${SPOON[1] - 30}" width="22" height="30" rx="4" fill="url(#pmGlass)" stroke="#9cc3d1" stroke-width="1.4"/><rect x="${SPOON[0] - 9}" y="${SPOON[1] - 16}" width="18" height="14" rx="2" fill="#bfe3f1" opacity=".7"/>
    <path d="M${FROTHER[0] - 10} 58 h20" stroke="#9aa4ab" stroke-width="4" stroke-linecap="round"/><path d="M${FROTHER[0]} 58 v6" stroke="#9aa4ab" stroke-width="3"/>
    <g data-it="knock"><rect x="${SINK[0] - 22}" y="${SINK[1] - 26}" width="44" height="46" fill="transparent"/><rect x="${SINK[0] - 18}" y="${SINK[1] - 8}" width="36" height="18" rx="5" fill="#9aa4ab" stroke="#6f7a81" stroke-width="1.2"/><rect x="${SINK[0] - 14}" y="${SINK[1] - 5}" width="28" height="10" rx="4" fill="#4f585e"/><path d="M${SINK[0] + 8} ${SINK[1] - 8} v-14 h-10 v5" stroke="url(#pmChromeV)" stroke-width="3" fill="none"/></g>`;
  // back counter with labels
  s += `<rect y="230" width="${VW}" height="24" fill="url(#wood2)"/><rect y="228" width="${VW}" height="4" fill="#c08a5c"/>`;
  s += [['Cold brew', CB_X], ['Water', CW_X], ['Ice', ICEBIN[0]], ['Blender', BLEND[0]], ['Spoon', SPOON[0]], ['Frother', FJ[0] + 6], ['Sink', SINK[0]]].map(([t, x]) => `<text class="lbl2" x="${x}" y="249" text-anchor="middle">${t}</text>`).join('');
  return s;
}
// the moving parts of the cold bar
function coldScene(holding, hide, h0) {
  let s = '';
  const pr = it => picked && picked.it === it;
  // bottles in the fridge
  for (const [it, x] of [['cbrew', CB_X], ['cwater', CW_X]]) if (!hide(it)) s += `<g data-it="${it}"><rect x="${x - 22}" y="${BOTTLE_Y - 78}" width="44" height="84" fill="transparent"/>${pr(it) ? `<ellipse class="pickring" cx="${x}" cy="${BOTTLE_Y - 32}" rx="22" ry="40"/>` : ''}${coldBottle(x, BOTTLE_Y - 3, it, 1)}</g>`;
  // ice bin: the scoop is the Extras ice
  s += `<g data-it="ice"><rect x="${ICEBIN[0] - 34}" y="${ICEBIN[1] - 92}" width="68" height="92" fill="transparent"/></g>`;
  // blender jar (with the glass's contents while a glass sits on it)
  { const c = cupAt('blend'), j = c && c.job && c.job.k === 'blend' ? c.job : null, wob = j ? Math.sin(j.t * 60) * 1.6 : 0, x = BLEND[0] + wob, top = BLEND[1] - 118, bot = BLEND[1] - 30;
    const jar = `M${x - 25} ${top} h50 l-8 ${bot - top} h-34z`;
    let fill = '';
    if (c) { let y = bot, H = bot - top - 4; for (const l of c.drink.layers) { const lh = Math.min(H, l.ml / 560 * H); y -= lh; fill += `<rect x="${x - 30}" y="${y.toFixed(1)}" width="60" height="${(lh + 0.6).toFixed(1)}" fill="${l.color}"/>`; }
      if (c.drink.ice && !c.drink.blended) for (let i = 0; i < 5; i++) fill += `<rect x="${x - 14 + (i % 3) * 10}" y="${bot - 12 - Math.floor(i / 3) * 10}" width="9" height="8" rx="2" fill="rgba(255,255,255,.55)"/>`;
      if (j) fill += [0, 1, 2, 3].map(i => `<circle cx="${x - 12 + ((j.t * 90 + i * 23) % 24)}" cy="${bot - 10 - ((j.t * 70 + i * 17) % (bot - top - 20))}" r="2.2" fill="rgba(255,255,255,.7)"/>`).join(''); }
    const inner = `<clipPath id="cbJar"><path d="${jar}"/></clipPath><g clip-path="url(#cbJar)">${fill}</g><path d="${jar}" fill="rgba(220,238,245,.28)" stroke="#9cc3d1" stroke-width="1.8"/><rect x="${x - 27}" y="${top - 9}" width="54" height="10" rx="3" fill="#26262a"/><path d="M${x + 22} ${top + 14} q16 4 12 30 q-2 14 -15 16" stroke="#9cc3d1" stroke-width="4" fill="none"/><path d="M${x - 19} ${top + 6} l6 ${bot - top - 12}" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/>`;
    if (!coldHas('blend')) s += `<g opacity=".45">${inner}</g>`;
    else if (c && !hide('cup:' + c.id)) {
      s += `<g data-it="cup:${c.id}"><rect x="${BLEND[0] - 36}" y="${top - 12}" width="72" height="${bot - top + 14}" fill="transparent"/>${c === W.sel || pr('cup:' + c.id) ? `<ellipse class="pickring" cx="${BLEND[0]}" cy="${bot}" rx="34" ry="9"/>` : ''}${inner}`;
      const o = orderOf(c); if (o) s += `<rect x="${BLEND[0] - 30}" y="${top - 30}" width="60" height="16" rx="8" fill="${o.look.shirt}"/><text x="${BLEND[0]}" y="${top - 18.5}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${o.name}</text>`;
      if (j) s += ring(BLEND[0] + 38, top + 6, clamp(j.t / j.dur, 0, 1), '#2aa392');
      if (c.drink.blended && !c.job) s += `<g class="spark"><path d="M${BLEND[0] + 30} ${top + 10} l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z" fill="#fff"/></g>`;
      s += '</g>';
    } else s += inner;
    if (coldHas('blend')) s += `<g data-it="blender"><rect x="${BLEND[0] - 28}" y="${BLEND[1] - 32}" width="56" height="34" fill="transparent"/></g>`; }
  // bar spoon in its rinse cup (it moves to a glass while stirring)
  { const busy = W.cups.some(c => c.job && c.job.k === 'stir');
    if (!coldHas('spoon')) s += `<g opacity=".45">${coldSpoon(SPOON[0], SPOON[1] - 8, 1)}</g>`;
    else if (!busy && !hide('spoon')) s += `<g data-it="spoon"><rect x="${SPOON[0] - 18}" y="${SPOON[1] - 116}" width="36" height="116" fill="transparent"/>${pr('spoon') ? `<ellipse class="pickring" cx="${SPOON[0]}" cy="${SPOON[1] - 60}" rx="17" ry="56"/>` : ''}${coldSpoon(SPOON[0], SPOON[1] - 8, 1)}</g>`; }
  // milk frother: jug + handheld frother
  { const f = W.fj, j = f.job, has = coldHas('froth');
    if (!has) s += `<g opacity=".45">${coldJug(FJ[0], FJ[1], null)}${coldFrother(FROTHER[0], FROTHER[1], 1)}</g>`;
    else {
      if (!hide('fj')) s += `<g data-it="fj"><rect x="${FJ[0] - 30}" y="${FJ[1] - 70}" width="60" height="72" fill="transparent"/>${pr('fj') ? `<ellipse class="pickring" cx="${FJ[0]}" cy="${FJ[1]}" rx="30" ry="8"/>` : ''}${coldJug(FJ[0], FJ[1], f.milk, 1, j ? clamp(j.t / j.dur, 0, 1) : 0)}</g>`;
      if (j) { s += `<g pointer-events="none">${coldFrother(FJ[0] + Math.sin(j.t * 40) * 1.5, FJ[1] - 12, 0.9, 8)}${[0, 1, 2].map(i => `<circle cx="${FJ[0] - 8 + i * 8}" cy="${FJ[1] - 40 - ((j.t * 40 + i * 7) % 14)}" r="2.4" fill="rgba(255,255,255,.85)"/>`).join('')}</g>` + ring(FJ[0] + 30, FJ[1] - 70, clamp(j.t / j.dur, 0, 1), '#2aa392'); }
      else if (!hide('frother')) s += `<g data-it="frother"><rect x="${FROTHER[0] - 18}" y="${FROTHER[1] - 92}" width="36" height="106" fill="transparent"/>${pr('frother') ? `<ellipse class="pickring" cx="${FROTHER[0]}" cy="${FROTHER[1] - 46}" rx="17" ry="50"/>` : ''}${coldFrother(FROTHER[0], FROTHER[1], 1)}</g>`;
    } }
  // locked tools: a tag and a tap that says when they open
  for (const [k, x, y, w, h] of [['spoon', SPOON[0], SPOON[1] - 58, 34, 116], ['froth', 348, FJ[1] - 80, 92, 160], ['blend', BLEND[0], BLEND[1] - 66, 64, 132]]) if (!coldHas(k))
    s += `<g data-it="locked:${k}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="transparent"/><rect x="${x - 24}" y="${y - 10}" width="48" height="20" rx="10" fill="rgba(42,23,13,.85)"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff6e6">Lv ${COLD_LV[k]}</text></g>`;
  return s;
}
