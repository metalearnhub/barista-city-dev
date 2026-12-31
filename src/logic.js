// ---------------- Actions ----------------
function placeCup(c, key) {
  const [k, v] = key.split(':');
  c.loc = k === 'water' || k === 'blend' ? { k } : { k, i: +v };
  SFX.play(CUPS[c.drink.cup].glass ? 'glass' : 'cup'); W.sel = c;
  if (k === 'water' && autoMachines()) startWater(c);
  if (k === 'blend' && autoMachines()) startBlend(c);
  if (k === 'tray' && autoMachines()) { const p = pfAt({ k: 'group', i: +v }); if (p && p.st === 'tamped' && !p.job) startBrew(+v); }
}
const autoMachines = () => mode() === 'easy' || G.tutorial;
function newCup(type, key) {
  const d = newDrink(); d.cup = type;
  const c = { id: 'c' + W.nid++, drink: d, loc: null, job: null, forId: null };
  const open = G.guests.filter(g => g.state === 'waiting' && !cupFor(g) && !g.hpJob);   // not an order a helper is making (helpers.js)
  const o = open.find(g => g.id === G.focusId && g.spec.cup === type) || open.find(g => g.spec.cup === type) || null;
  if (o) c.forId = o.id;
  W.cups.push(c); placeCup(c, key);
  if (!o && open.length) toast(`Nobody is waiting for a ${CUPS[type].name.toLowerCase()}. Check the order bubbles.`, 'warn');
  return c;
}
function dropOn(it, key) {
  if (key === 'knock2') key = 'knock';
  if (it.startsWith('milk:')) drawer = null;
  const [k, v] = it.split(':'), [tk, tv] = key.split(':');
  if (k === 'stack') { newCup(v, key); return; }
  if (k === 'cup') {
    const c = cupById(v);
    if (tk === 'guest') { serveCup(c, G.guests.find(g => g.id === +tv)); return; }
    if (tk === 'knock') { W.cups = W.cups.filter(x => x !== c); if (W.sel === c) W.sel = null; SFX.play('clank'); toast('Cup thrown out'); return; }
    placeCup(c, key); return;
  }
  if (k === 'wdt' || k === 'dist') { const p = pfById(tv); if (p && p.st === 'dosed' && !p.job) { p.job = { k, t: 0, dur: k === 'wdt' ? PREP.wdt.dur[tier('wdt')] : PREP.dist.dur[1] }; picked = null; SFX.play('scoop'); } return; }
  if (k === 'spray') { if (tk === 'grinder' && !W.mist && !W.pfs.some(p => p.job && p.job.k === 'grind')) { W.mist = true; W.mistAt = G.t; picked = null; SFX.play('pour'); addFloat(52, 30, 'Beans misted', '#9fd8f0', 12); } return; }
  if (k === 'screen') { const p = pfById(tv); if (p && p.st === 'tamped' && !p.job && p.loc.k === 'tamp' && !(p.prep && p.prep.screen)) { (p.prep = p.prep || { dose: 18, dist: 0.9, tamp: 15 }).screen = tier('screen'); picked = null; SFX.play('click'); addFloat(TAMP[0], TAMP[1] - 70, 'Puck screen on', '#7fe0cf', 12); } return; }
  if (k === 'pf') {
    const p = pfById(v);
    if (tk === 'grind') { p.loc = { k: 'grinder' }; SFX.play('click'); if (autoMachines()) startGrind(p); return; }
    if (tk === 'tamp') { p.loc = { k: 'tamp' }; SFX.play('click'); return; }
    if (tk === 'group') { p.loc = { k: 'group', i: +tv }; SFX.play('lock'); if (autoMachines() && p.st === 'tamped' && cupAt('tray', +tv)) startBrew(+tv); return; }
    if (tk === 'knock') { const back = groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); p.st = 'empty'; p.prep = null; p.chan = false; p.loc = back >= 0 ? { k: 'group', i: back } : { k: 'grinder' }; SFX.play('knock'); return; }
  }
  if (k === 'pit') {
    const p = pitById(v);
    if (tk === 'wand') { p.loc = { k: 'wand', i: +tv }; SFX.play('click'); if (autoMachines()) startSteam(p); return; }
    if (tk === 'cup') { pourInto(p, cupById(tv)); return; }
    if (tk === 'rest') { p.loc = { k: 'rest', i: +tv }; SFX.play('click'); return; }
    if (tk === 'knock') { p.milk = null; SFX.play('pour'); toast('Milk poured out'); return; }
  }
  if (coldDrop(k, v, tk, tv)) return;
  if (k === 'milk') {
    if (tk === 'pit') { const p = pitById(tv); p.milk = { type: v, ml: 300, foam: 0, temp: 5, steamed: false, cold: true }; SFX.play('pour'); return; }
    if (tk === 'cup') { coldMilk(cupById(tv), v); return; }
  }
  const c = tk === 'cup' && cupById(tv);
  if (!c) return;
  W.sel = c;
  if (k === 'syr') addPump(c, v);
  if (k === 'top') { if (!c.drink.toppings.includes(v)) c.drink.toppings.push(v); SFX.play('shake'); }
  if (k === 'whip') { c.drink.whip = true; SFX.play('whip'); }
  if (k === 'ice') { if (!c.drink.ice) { c.drink.ice = true; if (c.drink.layers.length) c.drink.iceLate = true; c.drink.layers.unshift({ k: 'ice', ml: 60, color: 'rgba(220,240,250,.55)' }); } SFX.play('ice'); }
  if (k === 'icecream') { if (!c.drink.iceCream) { c.drink.iceCream = true; c.drink.layers.unshift({ k: 'icecream', ml: 70, color: '#fbf1d6' }); } SFX.play('scoop'); }
}
function addPump(c, k) {
  const d = c.drink; d.pumps[k] = (d.pumps[k] || 0) + 1;
  if (d.shot) d.syrupAfterShot = true;
  const l = d.layers.find(l => l.k === 'syr-' + k); if (l) l.ml += PUMP_ML; else d.layers.push({ k: 'syr-' + k, ml: PUMP_ML, color: SYRUPS[k].color });
  SFX.play('pump'); const [x, y] = cupPos(c); addFloat(x, y - 50, `${SYRUPS[k].name} ×${d.pumps[k]}`, '#fff', 11);
}
function tapIt(it) {
  const [k, v] = it.split(':');
  if (coldTapIt(k, v)) return;
  if (k === 'guest') { const g = G.guests.find(g => g.id === +v); if (g && g.state === 'waiting') { G.focusId = g.id; SFX.play('tap'); showRecipe(g); } return; }
  if (k === 'grinder') { const p = pfAt({ k: 'grinder' }); if (!p) { toast('Drag an empty portafilter under the grinder first'); return; } if (p.st === 'empty' && !p.job) startGrind(p); return; }
  if (k === 'tamper' || (k === 'pf' && pfById(v) && pfById(v).loc.k === 'tamp')) { const p = pfAt({ k: 'tamp' }); if (!p) { toast('Put the dosed portafilter on the tamping mat first'); return; } if (p.st === 'dosed' && !p.job) startTamp(p); return; }
  if (k === 'brew') { startBrew(+v); return; }
  if (k === 'pf') { const p = pfById(v); if (p.loc.k === 'group') startBrew(p.loc.i); else if (p.loc.k === 'grinder') tapIt('grinder'); return; }
  if (k === 'wand') { const p = pitAt('wand', +v); if (!p) { toast('Drag a pitcher of milk to the steam wand'); return; } if (!p.milk.steamed && !p.job) startSteam(p); return; }
  if (k === 'water') { const c = cupAt('water'); if (!c) { toast('Put a cup under the hot water spout first'); return; } if (!c.job) startWater(c); return; }
  if (k === 'cup') { W.sel = cupById(v); SFX.play('tap'); const o = orderOf(W.sel); if (o) showRecipe(o); return; }
  if (k === 'stack') { const i = freeSlot(); if (i < 0) { toast('Your counter is full'); return; } if (canPick(it)) newCup(v, 'slot:' + i); return; }
  if (k === 'syr' || k === 'top' || k === 'whip' || k === 'ice' || k === 'icecream') {
    const c = W.sel && W.cups.includes(W.sel) ? W.sel : null;
    if (!c) { toast('Tap a cup first, or drag this onto a cup'); return; }
    dropOn(it, 'cup:' + c.id); return;
  }
  if (k === 'milk') { const p = W.pits.find(p => !p.milk && !p.job); if (p) dropOn(it, 'pit:' + p.id); else toast('Every pitcher has milk in it. Pour or empty one first.'); return; }
  if (k === 'knock') toast('Drag a used portafilter here to knock out the puck');
  if (k === 'machine') openMachine();
}
let recipeUntil = 0;
function showRecipe(g) {
  recipeUntil = G.t + 5;
  $('hintText').innerHTML = `<b>${g.name}: ${g.spec.name}</b>${g.here && tbLive() ? ` · for here${g.pref === 'out' ? ', outside' : ''}` : ''} · ${mode() === 'pro' ? (g.spec.mods.join(' · ') || 'Classic recipe') : specLine(g.spec)}`;
  $('hint').className = 'recipe';
}

// ---------------- Machines that run by themselves ----------------
function startGrind(p) {
  p.job = { k: 'grind', t: 0, dur: [3.2, 2.3, 1.6][tier('grinder')], h: SFX.loop('grind') };
}
function startTamp(p) { const pr = p.prep || {}; p.job = { k: 'tamp', t: 0, dur: (pr.lev ? 0.8 : pr.wdt ? 1 : 1.2) * (tier('tamper') ? 0.85 : 1) }; SFX.play('tamp'); }
function startBrew(i) {
  const p = pfAt({ k: 'group', i });
  if (!p) { toast('Lock a tamped portafilter into this group first'); return; }
  if (p.job) return;
  if (p.st === 'used') { toast('That puck is used. Knock it out and grind fresh coffee.', 'warn'); return; }
  if (p.st !== 'tamped') { toast(p.st === 'empty' ? 'The portafilter is empty. Grind and tamp first.' : 'Tamp the coffee before you brew'); return; }
  const c = cupAt('tray', i);
  if (!c) { toast('Slide a cup under the group first'); return; }
  const o = orderOf(c), sh = (o && o.spec.shot) || 'double';
  p.job = { k: 'brew', t: 0, dur: mach('brew') * (sh === 'lungo' ? 1.3 : sh === 'ristretto' ? 0.7 : 1), cup: c.id, shot: sh, h: SFX.loop('brew') };
  SFX.play('lock');
  p.job.layer = { k: 'shot', ml: 0, color: c.drink.milk ? '#6b3d20' : '#3b2014' };
  c.drink.layers.push(p.job.layer);
}
function startSteam(p) {
  if (!p.milk || p.milk.steamed || p.job) return;
  const go = foam => {
    const ml = p.milk.ml;
    p.job = { k: 'steam', t: 0, dur: mach('steam'), foam, temp: 60, h: SFX.loop('steam') };
    p.job.h.set({ mode: 'stretch', temp: 10 });
  };
  if (autoMachines() || mode() === 'barista' && false) { go(foamTarget()); return; }
  openFoamChoice(go);
}
function foamTarget() {
  for (const g of G.guests.filter(g => g.state === 'waiting').sort((a, b) => a.bornAt - b.bornAt)) { const c = cupFor(g); if (g.spec.milk && !g.spec.cold && !(c && c.drink.milk)) return g.spec.foam; }
  return 'med';
}
function startWater(c) {
  if (c.job) return;
  const o = orderOf(c), ml = (o && o.spec.water) || 120;
  c.job = { k: 'water', t: 0, dur: 2.2, ml, h: SFX.loop('water') };
  if (!c.drink.shot) c.drink.waterBeforeShot = true;
  c.job.layer = { k: 'water', ml: 0, color: c.drink.shot ? '#5a3522' : '#a8c6d0' }; c.drink.layers.push(c.job.layer);
}
function pourInto(p, c) {
  if (!p.milk || !c) return;
  if (!p.milk.steamed && !p.milk.cold) return;
  if (p.milk.cold && !p.milk.steamed) { coldMilk(c, p.milk.type, true); p.milk = null; return; }
  { const d = c.drink, o = orderOf(c), s = o ? o.spec : null, artOk = s ? s.artOk : ['cap', 'latte', 'tulip', 'glass'].includes(d.cup);
    if (artOk && d.shot && !d.milk && p.milk.foam > 8 && !window.__bcAutoArt && typeof openArt === 'function') {
      const need = s && s.art; if (need || (artSet().ask !== 'never' && !G.tutorial)) { W.sel = c; openArt(p, c, need); return; } } }
  p.job = { k: 'pour', t: 0, dur: 1.6, cup: c.id, h: SFX.loop('pour') };
  W.sel = c;
}
function coldMilk(c, type, fromPitcher) {
  if (!c || c.drink.milk) { toast('This cup already has milk'); return; }
  const o = orderOf(c), ml = o && o.spec.milk ? o.spec.milk : Math.round(CUPS[c.drink.cup].ml * 0.5);
  c.drink.milk = { type, ml, temp: 5, foam: 0, silky: 1, cold: true };
  c.drink.layers.push({ k: 'milk', ml, color: MILKS[type].color });
  if (c.drink.shot) c.drink.shotAfterMilk = false;
  SFX.play('pour'); W.sel = c;
}
function finishPour(p, artRes, cupGiven) {
  const c = cupGiven || cupById(p.job.cup); if (!c) { p.milk = null; return; }
  const d = c.drink, m = p.milk, o = orderOf(c), s = o ? o.spec : null;
  const ml = s && s.milk ? s.milk : Math.max(20, Math.round(CUPS[d.cup].ml - volume(d)) * 0.85);
  const wait = G.t - m.at, win = [20, 26, 40][tier('thermo')], stale = wait > win;
  d.milk = { type: m.type, ml, temp: m.temp - Math.max(0, wait - 8) * 0.4, foam: m.foam * (stale ? 0.6 : 1), silky: stale ? 0.3 : 1, cold: false, waited: wait };
  d.layers.push({ k: 'milk', ml, color: d.shot ? '#d7b48c' : MILKS[m.type].color });
  if (d.shotAt != null && G.t - d.shotAt > 28) d.staleShot = true;
  const artOk = s ? s.artOk : ['cap', 'latte', 'tulip', 'glass'].includes(d.cup);
  if (artRes !== undefined) { if (artRes) d.art = Object.assign({}, artRes, { score: clamp(artRes.score - (stale ? 0.2 : 0), 0.1, 1) }); }
  else if (artOk && d.shot && m.foam > 8) {
    const pat = (s && s.art) || 'heart';
    const F = s ? FOAMS[s.foam].range : [18, 28], fit = m.foam >= F[0] - 3 && m.foam <= F[1] + 3 ? 0.1 : -0.1;
    d.art = { pattern: pat, score: clamp(0.72 + [0, 0.08, 0.15][tier('pitcher')] + fit + (stale ? -0.3 : 0) + rnd(-0.06, 0.06) - (pat === 'rosetta' ? 0.04 : pat === 'tulip' ? 0.02 : 0), 0.1, 1) };
  }
  p.milk = null;
  SFX.play(d.art && d.art.score >= 0.8 ? 'sparkle' : 'glass');
  if (d.art) { const [x, y] = cupPos(c); addFloat(x, y - 56, `${LATTE_ART[d.art.pattern].name} ${Math.round(d.art.score * 100)}%`, '#fff', 12); }
}
function tickJobs(dt) {
  let changed = false;
  for (const p of W.pfs) {
    const j = p.job; if (!j) continue; j.t += dt;
    if (j.k === 'brew') { const c = cupById(j.cup), T = SHOTS[j.shot], f = clamp(j.t / j.dur, 0, 1); j.layer.ml = Math.max(0, (f - 0.2) / 0.8) * (T.yield[0] + T.yield[1]) / 2; if (j.h) j.h.set(f > 0.2 ? 0.8 : 0.1); if (!c) { if (j.h) j.h.stop(); p.job = null; p.st = 'used'; continue; } }
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); p.job = null; changed = true;
    if (j.k === 'grind') { const t = tier('grinder'), st = tier('spray'), mist = autoMist() || W.mist, loss = mist ? rnd(0, 1) * PREP.spray.loss[st] : rnd(0.05, PREP.spray.loss[0]);
      p.st = 'dosed'; p.prep = { dose: 18 + rnd(-1, 1) * [0.7, 0.35, 0.05][t] - loss, mist: mist ? st : 0 }; W.mist = false; SFX.play('click');
      if (!mist) W.mess = Math.min(9, (W.mess || 0) + 1);
      if (st) addFloat(52, 150, mist ? (autoMist() ? 'Auto-mist: no static' : 'No static') : `Static: −${loss.toFixed(1)} g`, mist ? '#9fd8f0' : '#f2b632', 11); }
    if (j.k === 'wdt') { const pr = p.prep = p.prep || { dose: 18 }; pr.wdt = tier('wdt'); addFloat(TAMP[0], TAMP[1] - 70, ['', 'WDT: most clumps gone', 'WDT: no clumps', 'Even, fluffy bed'][pr.wdt], '#7fe0cf', 12); SFX.play('tap'); }
    if (j.k === 'dist') { (p.prep = p.prep || { dose: 18 }).lev = 1; addFloat(TAMP[0], TAMP[1] - 70, 'Level bed', '#7fe0cf', 12); SFX.play('tap'); }
    if (j.k === 'tamp') { p.st = 'tamped'; const pr = p.prep = p.prep || { dose: 18 }; Object.assign(pr, { dist: prepBed(pr), tamp: tier('tamper') ? 15 : rnd(12.5, 17.5) }); SFX.play('knock'); const tags = [tier('tamper') ? '15 kg' : ''].filter(Boolean); if (tags.length) addFloat(TAMP[0], TAMP[1] - 70, tags.join(' · '), '#7fe0cf', 12); }
    if (j.k === 'brew') {
      const c = cupById(j.cup), T = SHOTS[j.shot], v = [2.2, 1.2, 0.5][tier('scale')] * mach('shot'), pr = p.prep || { dose: 18, dist: 0.9, tamp: 15 };
      const scr = autoScreen() ? 3 : (pr.screen || 0), channel = Math.random() < chanChance(pr.dist, scr);
      const y = (T.yield[0] + T.yield[1]) / 2 + rnd(-1, 1) * v, tm = (T.time[0] + T.time[1]) / 2 + rnd(-1, 1) * v * 1.5 * PREP.screen.time[scr] - (channel ? 4 : 0);
      c.drink.shot = { yield: y, time: tm, dose: pr.dose, tamp: pr.tamp, dist: pr.dist, channel, screen: scr, mist: pr.mist || 0, wdt: pr.wdt || 0 }; j.layer.ml = y; p.chan = channel;
      c.drink.shotAt = G.t; if (c.drink.milk) c.drink.shotAfterMilk = true;
      p.st = 'used'; SFX.play('click');
      (W.grpShot = W.grpShot || [])[p.loc.i] = { y, tm, ok: inRange(y, T.yield) && inRange(tm, T.time) && !channel };
      { const [bx] = pfPos(p), tg = channel ? 'Channeled shot' : tier('scale') === 2 ? `Auto-stop ${y.toFixed(0)} g` : tier('scale') ? `${y.toFixed(0)} g in ${tm.toFixed(0)} s` : (tier('portafilter') || scr) ? 'Even extraction' : ''; if (tg && !smartScreens()) addFloat(bx, TRAY_Y - 60, tg, channel ? '#e2564a' : '#7fe0cf', 11); }
    }
  }
  for (const p of W.pits) {
    const j = p.job; if (!j) continue; j.t += dt;
    if (j.k === 'steam' && j.h) j.h.set({ mode: j.t / j.dur < 0.4 ? 'stretch' : 'texture', temp: 10 + j.t / j.dur * 52 });
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); changed = true;
    if (j.k === 'steam') { const F = FOAMS[j.foam].range, tv = mach('temp') * mach('th'), m = p.milk;
      p.job = null; p.milk = { type: m.type, ml: m.ml, foam: (F[0] + F[1]) / 2 + rnd(-1, 1) * mach('foam') * (MILKS[m.type].foamy || 1), temp: 60 + rnd(-1, 1) * tv, steamed: true, cold: false, at: G.t, foamKind: j.foam }; SFX.play('click'); if (tier('thermo')) { const [px, py] = pitPos(p); addFloat(px, py - 60, (tier('thermo') === 2 ? 'Auto-stop ' : '') + Math.round(p.milk.temp) + '°C', '#7fe0cf', 11); } }
    else if (j.k === 'pour') { finishPour(p); p.job = null; const back = [...Array(pitcherCount()).keys()].find(i => !pitAt('rest', i)); if (p.loc.k === 'wand' && back != null) p.loc = { k: 'rest', i: back }; }
  }
  for (const c of W.cups) {
    const j = c.job; if (!j) continue; j.t += dt;
    if (j.k === 'water') j.layer.ml = clamp(j.t / j.dur, 0, 1) * j.ml;
    if (j.t < j.dur) continue;
    if (j.h) j.h.stop(); c.job = null; changed = true;
    if (j.k === 'water') c.drink.water = j.ml; else coldCupDone(c, j);
  }
  if (coldTick(dt)) changed = true;
  return changed;
}
function pumpsOk(s, d) { const ks = new Set([...Object.keys(s.pumps), ...Object.keys(d.pumps)]); for (const k of ks) if ((s.pumps[k] || 0) !== (d.pumps[k] || 0)) return false; return true; }
function topsOk(s, d) { return s.toppings.every(k => d.toppings.includes(k)); }

// ---------------- Guests ----------------
function spawnGuest(spec, opts = {}) {
  const lv = G.replay ? G.replay.lv : S.lvl;                     // a practice replay uses its stage's menu and guests (replay.js)
  const types = Object.entries(GUEST_TYPES).filter(([k, t]) => !t.lvl || t.lvl <= lv);
  let r = Math.random() * types.reduce((a, [, t]) => a + t.w, 0), type = 'regular';
  for (const [k, t] of types) { r -= t.w; if (r <= 0) { type = k; break; } }
  spec = spec || (G.replay ? rpSpec() : genSpec(lv));
  const used = G.guests.filter(g => g.state !== 'leaving').map(g => g.slot); let slot = 0; while (used.includes(slot)) slot++;
  if (opts.type) type = opts.type;
  const steps = buildSteps(spec).length;
  const maxP = (70 + steps * 16 + (spec.art ? 10 : 0)) * GUEST_TYPES[type].patience * (1 + 0.1 * tier('decor')) * (mode() === 'easy' ? 1.5 : 1) * calmPatience();   // calmer from level 6 (helpers.js)
  const g = { id: G.nextId++, name: opts.name || pick(NAMES), type: opts.type || type, spec, patience: maxP * (opts.pf || 1), maxP, slot, state: 'walking', bornAt: G.t, rush: isRush(), drink: newDrink(),
    look: opts.look || { skin: pick(SKINS), hair: pick(HAIRS), style: Math.floor(Math.random() * 6), shirt: pick(SHIRTS), acc: Math.floor(Math.random() * 6), hat: pick(SHIRTS) } };
  if (G.practice || G.tutorial) g.type = 'regular';
  try { tbRollHere(g); } catch (e) {}                             // for here or to go (tables.js)
  try { g.tag = tagPick(); } catch (e) {}                         // colour and shape for the name on their cup (helpers.js)
  G.guests.push(g); if (!opts.quiet) SFX.play('door');
  return g;
}
function removeGuest(g, how) {
  g.state = 'leaving'; g.left = how; g.leftAt = G.t;
  for (const c of W.cups) if (c.forId === g.id) c.forId = null;
  if (G.focusId === g.id) G.focusId = null;
}
function isRush() { const f = G.t / G.dur; return G.running && !G.practice && !G.tutorial && f > 0.35 && f < 0.65; }
function walkout(g) {
  if (G.practice || G.tutorial) return;
  if (G.replay) { rpWalkout(g); return; }
  G.res.walkouts++; S.stats.walkouts++; S.rep = clamp(S.rep * 0.9 + 0.4, 0, 5);
  g.mood = 0; SFX.play('walkout'); toast(`${g.name} got tired of waiting and left`, 'warn');
  G.res.xp -= 12; addXp(-12); G.combo = 0;
  try { starWalkout(g); } catch (e) {}
  removeGuest(g, 'walkout');
}
function serveCup(c, g) {
  if (!g || g.state !== 'waiting') return;
  if (tagWrong(c, g)) return;                                     // another guest's name is on this cup (helpers.js)
  W.cups = W.cups.filter(x => x !== c); if (W.sel === c) W.sel = null;
  SFX.play('bell');
  const ev = evaluate(g, c.drink); ev.artScore = c.drink.art ? c.drink.art.score : 0; const sp = clamp(g.patience / g.maxP, 0, 1), T = GUEST_TYPES[g.type], mul = MODES[mode()].pay;
  const combo = !G.practice && !G.tutorial && G.t - (G.lastServe || -99) < 12 ? (G.combo || 1) + 1 : 1; G.combo = combo; G.lastServe = G.t;
  let coins = 0, tip = 0, xp = 0;
  if (G.replay) rpServe(g, ev, c, sp, combo, mul);                // practice replay: points only, no progress (replay.js)
  else if (!G.practice && !G.tutorial) {
    coins = Math.round(g.spec.price * (0.6 + ev.q * 0.8) * mul);
    tip = Math.round(g.spec.price * ev.q * ev.q * (calmOn() ? 0.4 + 0.6 * sp : sp) * T.tip * (tier('tipjar') ? 1.2 : 1) * mul);
    if (!g.spec.art && c.drink.art && c.drink.art.poured) { const at = Math.round((1 + 5 * c.drink.art.score) * mul); tip += at; addGFloat(g.slot, 40, `+${at} art tip`, '#fbf4e6', 13); }
    if (tier('pastry') && ev.stars >= 4) { coins += 2; addGFloat(g.slot, 30, '+2 pastry', '#e0b060', 13); }
    if (typeof farmOnServe === 'function') { try { tip += farmOnServe(g, ev, mul); } catch (e) {} }
    try { tip += campTip(g, c, mul); } catch (e) {}
    try { tip += gpTip(g, c, tip); } catch (e) {}                   // plaques and fame (cup.js)
    try { tip += starServed(g, ev, c, tip); } catch (e) {}           // star guests rate and sign (stars.js)                 // camp arts: bigger art tips (camps.js)   // partner bean: origin tip, trust, certificates
    const points = Math.round((ev.q * 100 + sp * 40 + (c.drink.art ? c.drink.art.score * 30 : 0)) * mul);
    xp = [0, -8, 1, 6, 10, 14][ev.stars] + (c.drink.art && c.drink.art.score > 0.8 ? 3 : 0);
    if (combo >= 2) { const b = (Math.min(combo, calmOn() ? 5 : 99) - 1) * 4; coins += b; G.res.combos = Math.max(G.res.combos || 0, combo); addGFloat(g.slot, 62, `Combo ×${combo}`, '#b9a6ff', 16); SFX.play('combo'); }
    try { coins += calmServe(g, ev, c, sp, mul); } catch (e) {}   // the line, masterpiece fame, bar clear (helpers.js)
    try { hpServed(c, g, ev); } catch (e) {}
    const R = G.res; R.served++; R.stars.push(ev.stars); R.coins += coins + tip; R.tips += tip; R.points += points; R.xp += xp; if (g.rush) R.rush++;
    S.coins += coins + tip; S.rep = clamp(S.rep * 0.9 + ev.stars * 0.1, 0, 5);
    S.stats.served++; if (ev.stars === 5) S.stats.five++;
    S.stats.streak5 = ev.stars === 5 ? (S.stats.streak5 || 0) + 1 : 0; S.stats.bestStreak = Math.max(S.stats.bestStreak || 0, S.stats.streak5);
    if (combo >= 2) S.stats.bestCombo = Math.max(S.stats.bestCombo || 0, combo);
    if (g.shotScore >= 0.9) S.stats.perfectShots = (S.stats.perfectShots || 0) + 1;
    if (g.shotScore >= 0.9 && c.drink.shot && c.drink.shot.mist && c.drink.shot.wdt && c.drink.shot.screen) S.stats.prepShots = (S.stats.prepShots || 0) + 1;   // full prep (prep tools, build 122)
    S.stats.drinks[g.spec.id] = (S.stats.drinks[g.spec.id] || 0) + 1;
    if (g.shotScore >= 0.9) R.perfShots = (R.perfShots || 0) + 1; if (g.milkScore >= 0.9) R.perfMilks = (R.perfMilks || 0) + 1; if (R.drinks) R.drinks[g.spec.id] = (R.drinks[g.spec.id] || 0) + 1;
    if (c.drink.art) S.stats.bestArt = Math.max(S.stats.bestArt, c.drink.art.score);
    if (c.drink.art && c.drink.art.score >= 0.7) S.stats.artServed = (S.stats.artServed || 0) + 1;   // for the camps unlock
    try { achServe(g, ev, c); } catch (e) {}                         // achievement cards: praise and counts (achieve.js)
    questEvent('drink', g.spec.id); if (ev.stars === 5) questEvent('five');
    if (g.shotScore >= 0.9) questEvent('shot'); if (g.milkScore >= 0.9) questEvent('milk');
    if (c.drink.art && c.drink.art.score >= 0.75) questEvent('art');
    if (c.drink.milk && PLANT_MILKS.includes(c.drink.milk.type)) questEvent('plant');
    if (g.rush) questEvent('rush');
    addXp(xp); addGFloat(g.slot, 84, `+${coins + tip}`, '#f2b632', 18);
    setTimeout(() => SFX.play(ev.stars >= 3 ? 'coin' : 'fail'), 300);
  }
  addGFloat(g.slot, 46, '★'.repeat(ev.stars), '#f2b632', 18);
  g.mood = ev.stars >= 4 ? 2 : ev.stars >= 3 ? 1 : 0;
  const words = ['', 'Not quite', 'Could be better', 'Good drink', 'Great drink!', 'Perfect cup!'];
  const worst = ev.items.filter(i => i.s < 0.85).sort((a, b) => a.s - b.s)[0];
  if (!G.practice && !G.tutorial) toast(`${g.name}: ${words[ev.stars]}${worst ? ' · ' + worst.label + ': ' + worst.note : ''}`, ev.stars <= 2 ? 'warn' : ev.stars >= 4 ? 'good' : '');
  if (!G.practice && !G.tutorial && !G.replay) { try { tbSeat(g, ev); } catch (e) {} }   // a for-here guest takes the drink to a table (tables.js)
  removeGuest(g, 'served');
  if (G.tutorial) { tutorialDone(ev); return; }
  if (G.practice) { setTimeout(() => showResult(g, ev), 600); return; }
  updateTop(); save();
}
function showResult(g, ev) {
  const words = ['', 'Not quite', 'Could be better', 'Good drink', 'Great drink!', 'Perfect cup!'];
  openSheet(`<h2>${words[ev.stars]}</h2><p class="note">${g.spec.name} · quality ${Math.round(ev.q * 100)}%</p>${starRow(ev.stars)}${checkList(ev.items)}
    <button class="big" id="resOk">Back to recipes</button>`, true);
  $('resOk').onclick = () => { closeSheet(); endPractice(); openRecipes(); };
}

// ---------------- Foam choice (Barista and Pro) ----------------
function openFoamChoice(go) {
  const box = $('choiceBox');
  box.innerHTML = `<div class="choice"><b>How much foam?</b><small class="note">Thin for flat whites and cortados, silky for lattes, thick for cappuccinos, a dollop for macchiatos.</small>
    <div class="pair">${['thin', 'med', 'thick', 'dollop'].map(k => `<button class="big warm" data-f="${k}">${FOAMS[k].name}</button>`).join('')}</div><button class="big red" id="fNo">Cancel</button></div>`;
  box.hidden = false;
  box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { box.hidden = true; go(b.dataset.f); });
  $('fNo').onclick = () => { box.hidden = true; };
}

// ---------------- Hints: what to drag where ----------------
function waitingOrders() { return G.guests.filter(g => g.state === 'waiting' && !g.hpJob).sort((a, b) => (a.id === G.focusId ? -1 : 0) - (b.id === G.focusId ? -1 : 0) || a.bornAt - b.bornAt); }
// The milk spec for the hint bar: amount, foam and temperature this order needs
function milkHint(s) { const F = FOAMS[s.foam]; return `${s.milk} ml, ${F.name.toLowerCase()} ${F.range.join('–')}%, ${s.temp.join('–')} °C`; }
function milkSteps(g, c, why = '') {
  const s = g.spec, mh = milkHint(s), fn = FOAMS[s.foam].name.toLowerCase();
  const ready = W.pits.find(p => p.milk && p.milk.steamed && !p.job && G.t - p.milk.at < [20, 26, 40][tier('thermo')]);
  if (ready) return c ? { text: `Pour the steamed milk (${fn}): drag the pitcher onto ${g.name}'s cup`, from: 'pit:' + ready.id, to: 'cup:' + c.id } : null;
  const steaming = W.pits.find(p => p.job && p.job.k === 'steam');
  if (steaming) return { wait: true, text: 'The milk is steaming…' };
  const stale = W.pits.find(p => p.milk && p.milk.steamed && !p.job);
  if (stale) return { text: 'That milk waited too long and separated. Pour it out in the knock box.', from: 'pit:' + stale.id, to: 'knock' };
  const onWand = W.pits.find(p => p.loc.k === 'wand' && p.milk && !p.milk.steamed);
  if (onWand) return { text: autoMachines() ? `Tap the steam wand: ${mh}${why}` : `Tap the steam wand and pick ${fn} ${FOAMS[s.foam].range.join('–')}%: ${s.milk} ml, ${s.temp.join('–')} °C${why}`, from: 'wand:' + onWand.loc.i };
  const wrong = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type !== s.milkType && !W.pits.some(q => q !== p && !q.milk));
  if (wrong) return { text: 'That pitcher has the wrong milk. Pour it out.', from: 'pit:' + wrong.id, to: 'knock' };
  const filled = W.pits.find(p => p.milk && !p.milk.steamed && p.milk.type === s.milkType);
  const freeWand = wandXs().findIndex((x, i) => !pitAt('wand', i));
  if (filled && freeWand >= 0) return { text: `Hang the pitcher on the steam wand${why} · ${mh}`, from: 'pit:' + filled.id, to: 'wand:' + freeWand };
  const empty = W.pits.find(p => !p.milk && !p.job);
  if (empty) return { text: `Fill a pitcher with ${MILKS[s.milkType].name.toLowerCase()}${why} · ${mh}`, from: 'milk:' + s.milkType, to: 'pit:' + empty.id };
  return { wait: true, text: 'Waiting for a free pitcher…' };
}
function shotSteps(g, c) {
  const pfs = W.pfs;
  if (c.loc.k !== 'tray') {
    const ready = groupXs().findIndex((x, i) => !cupAt('tray', i) && pfAt({ k: 'group', i }) && pfAt({ k: 'group', i }).st === 'tamped');
    const free = ready >= 0 ? ready : groupXs().findIndex((x, i) => !cupAt('tray', i) && !(pfAt({ k: 'group', i }) && pfAt({ k: 'group', i }).job));
    if (free >= 0 && (ready >= 0 || pfs.some(p => p.st === 'tamped' || p.st === 'dosed' || (p.job && p.job.k !== 'brew')))) return { text: `Slide ${g.name}'s cup under the group head`, from: 'cup:' + c.id, to: 'tray:' + free };
  }
  const gi = c.loc.k === 'tray' ? c.loc.i : -1;
  const inG = gi >= 0 ? pfAt({ k: 'group', i: gi }) : null;
  if (inG && inG.job && inG.job.k === 'brew') return { wait: true, text: 'The shot is pulling…' };
  if (inG && inG.st === 'tamped') return { text: 'Tap the brew button to pull the shot', from: 'brew:' + gi, fromR: 16 };
  const onMat0 = pfAt({ k: 'tamp' });
  if (onMat0 && onMat0.st === 'tamped' && !onMat0.job && tier('screen') && !autoScreen() && !(onMat0.prep && onMat0.prep.screen)) return { text: 'Lay the puck screen on the tamped coffee', from: 'screen', to: 'pf:' + onMat0.id };
  const tamped = pfs.find(p => p.st === 'tamped' && p.loc.k !== 'group');
  if (tamped) { const tg = gi >= 0 && !inG ? gi : groupXs().findIndex((x, i) => !pfAt({ k: 'group', i })); if (tg >= 0) return { text: 'Lock the portafilter into the group head', from: 'pf:' + tamped.id, to: 'group:' + tg }; }
  const onMat = pfAt({ k: 'tamp' });
  if (onMat && onMat.job) return { wait: true, text: { wdt: 'Stirring out the clumps…', dist: 'Leveling the coffee…' }[onMat.job.k] || 'Tamping…' };
  if (onMat && onMat.st === 'dosed' && tier('wdt') && !(onMat.prep && onMat.prep.wdt)) return { text: tier('wdt') === 3 ? 'Drag the spinning WDT onto the coffee' : 'Drag the WDT tool onto the coffee to break up clumps', from: 'wdt', to: 'pf:' + onMat.id };
  if (onMat && onMat.st === 'dosed' && tier('dist') && !(onMat.prep && onMat.prep.lev)) return { text: 'Drag the distributor onto the coffee to level it', from: 'dist', to: 'pf:' + onMat.id };
  if (onMat && onMat.st === 'dosed') return { text: 'Tap the tamper to press the coffee flat (15 kg)', from: 'tamper', fromR: 22 };
  const onG = pfAt({ k: 'grinder' });
  if (onG && onG.job) return { wait: true, text: 'The grinder is dosing 18 g…' };
  if (onG && onG.st === 'dosed' && !onMat) return { text: 'Drag the dosed portafilter to the tamping mat', from: 'pf:' + onG.id, to: 'tamp' };
  const mistIt = tier('spray') && !autoMist() && !W.mist;
  if (onG && onG.st === 'empty' && mistIt) return { text: 'Mist the beans with the spray before you grind', from: 'spray', to: 'grinder' };
  if (onG && onG.st === 'empty') return { text: 'Tap the grinder to dose 18 g of coffee', from: 'grinder', fromR: 30 };
  if (inG && inG.st === 'used') return { text: 'Knock out the used puck', from: 'pf:' + inG.id, to: 'knock' };
  if (!onG) {
    const empty = (inG && inG.st === 'empty' && !inG.job) ? inG : pfs.find(p => p.st === 'empty' && !p.job);
    if (empty && mistIt) return { text: 'Mist the beans with the spray, then grind', from: 'spray', to: 'grinder' };
    if (empty) return { text: 'Drag an empty portafilter under the grinder', from: 'pf:' + empty.id, to: 'grind' };
    const used = pfs.find(p => p.st === 'used' && !p.job);
    if (used) return { text: 'Knock out the used puck so you can grind fresh coffee', from: 'pf:' + used.id, to: 'knock' };
  }
  return { wait: true, text: 'Every portafilter is busy…' };
}
const planFor = g => stationFix(planHere(g));   // a step on the other bar becomes "switch bars" (cold.js)
function planHere(g) {
  const s = g.spec, c = cupFor(g);
  if (!c) { const i = freeSlot(); return i >= 0 ? { text: `Drag ${/^[aeiou]/i.test(CUPS[s.cup].name) ? 'an' : 'a'} ${CUPS[s.cup].name.toLowerCase()} (${CUPS[s.cup].size}) onto your counter for ${g.name}`, from: 'stack:' + s.cup, to: 'slot:' + i } : { wait: true, text: 'Your counter is full. Serve or throw out a cup.' }; }
  const d = c.drink;
  if (s.ice && !d.ice) return { text: 'Scoop ice into the glass first', from: 'ice', to: 'cup:' + c.id };
  if (s.iceCream && !d.iceCream) return { text: 'Add a scoop of gelato', from: 'icecream', to: 'cup:' + c.id };
  for (const [k, n] of Object.entries(s.pumps)) if ((d.pumps[k] || 0) < n) return { text: `Syrup goes in before the shot: ${SYRUPS[k].name.toLowerCase()} ${(d.pumps[k] || 0)} of ${n} pumps`, from: 'syr:' + k, to: 'cup:' + c.id };
  if (s.water && s.waterFirst && !d.water) return waterSteps(c, ' first, so the crema stays on top');
  if (s.coldWater && !d.coldWater) return { text: `Pour ${s.coldWater} ml cold water from the fridge over the ice`, from: 'cwater', to: 'cup:' + c.id };
  if (s.coldBrew && !d.coldBrew) return { text: `Pour ${s.coldBrew} ml cold brew from the fridge over the ice`, from: 'cbrew', to: 'cup:' + c.id };
  if (s.cold && s.milk && !d.milk) return { text: `Pour cold ${MILKS[s.milkType].name.toLowerCase()} over the ice`, from: 'milk:' + s.milkType, to: 'cup:' + c.id };
  if (s.shotLast && s.milk && !d.milk) return milkSteps(g, c, ' (milk first for this one)');
  if (s.shot && !d.shot) {
    const sp = shotSteps(g, c);
    if (sp.wait && s.milk && !s.cold && !d.milk) { const mp = milkSteps(g, null, ' while the shot is going'); if (mp && !mp.wait) return mp; }
    return sp;
  }
  if (s.water && !s.waterFirst && !d.water) return waterSteps(c, '');
  if (s.milk && !s.cold && !d.milk) return milkSteps(g, c);
  { const cs = coldSteps(g, c); if (cs) return cs; }
  if (s.whip && !d.whip) return { text: 'Top it with whipped cream', from: 'whip', to: 'cup:' + c.id };
  for (const k of s.toppings) if (!d.toppings.includes(k)) return { text: `Finish with ${TOPPINGS[k].name.toLowerCase()}`, from: 'top:' + k, to: 'cup:' + c.id };
  return { text: `${g.name}'s ${s.name.toLowerCase()} is ready. Drag it up to ${g.name}!`, from: 'cup:' + c.id, to: 'guest:' + g.id, urgent: true };
}
function waterSteps(c, why) {
  if (c.job) return { wait: true, text: 'Pouring hot water…' };
  if (c.loc.k !== 'water') return cupAt('water') ? { wait: true, text: 'The water spout is busy…' } : { text: `Put the cup under the hot water spout${why}`, from: 'cup:' + c.id, to: 'water' };
  return { text: 'Tap the hot water spout', from: 'water', fromR: 20 };
}
function nextHint() {
  if (!G.running) return { text: S.tutDone ? 'The café is closed.' : 'Learn the bar in a short guided latte.' };
  const os = waitingOrders();
  if (!os.length) return { text: G.tutorial ? 'Your first guest is coming in…' : 'Waiting for the next guest…' };
  let firstWait = null;
  for (const g of os) { const p = planFor(g); if (!p.wait) return Object.assign(p, { g }); if (!firstWait) firstWait = Object.assign(p, { g }); }
  return firstWait;
}
let hintKey = '';
function applyHint() {
  const go = $('goBtn'); if (go) { go.hidden = G.running; go.textContent = S.tutDone ? 'Open the café' : 'Start the tutorial'; }
  const m = mode(), h = nextHint();
  if (G.t < recipeUntil && G.running) { if (h) h.show = m === 'easy' || G.tutorial; curHint = m === 'pro' && !G.tutorial ? null : h; stationBtn(); return; }
  if (h) h.show = m === 'easy' || G.tutorial;
  curHint = m === 'pro' && !G.tutorial && G.running ? null : h;
  const text = curHint ? (G.tutorial && curHint.from ? tutWhy(curHint) : curHint.text) : '';
  if (curHint && curHint.show && !drag && !pan) {
    const hk = curHint.text;
    if (picked && curHint.from && curHint.from === picked.it && curHint.to && !curHint.to.startsWith('guest:')) { const p = keyPos(curHint.to); if (p) camShow(p[1]); }
    else if (!picked && curHint.from && hk !== applyHint.lastCam) { applyHint.lastCam = hk; const p = keyPos(curHint.from); if (p) camShow(p[1]); }
  }
  if (text !== hintKey) { hintKey = text; $('hintText').textContent = text; }
  $('hint').className = curHint && curHint.urgent ? 'urgent' : G.tutorial ? 'tut' : '';
  stationBtn();
}
const TUT_WHY = {
  stack: 'Every drink starts with the right cup.', grind: 'Baristas grind fresh for every shot.', grinder: '18 g of coffee goes into the portafilter.',
  tamp: 'Tamping makes a flat, even bed.', tamper: 'Even pressure means water flows evenly through the coffee.', group: 'Lock it in tight.',
  brew: 'A double shot: about 36 g of espresso in 28 seconds.', tray: 'The shot pours straight into the cup.', milk: 'Steam only what you need.',
  wand: 'Real baristas steam while the shot pulls, so both finish together.', pit: '', guest: 'Serve it while it is hot!'
};
function tutWhy(h) { const base = (h.to || h.from).split(':')[0], k = h.from.split(':')[0]; const extra = TUT_WHY[base] || TUT_WHY[k] || ''; return h.text + (extra ? '. ' + extra : ''); }

// ---------------- Tutorial ----------------
function startTutorial() {
  closeSheet(); resetWorld();
  Object.assign(G, { running: true, practice: false, tutorial: true, replay: null, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], lounge: [], lz: {}, focusId: null, ended: false, res: null, floats: [] });
  renderAll();
  const s = specFor(DRINK.latte, 20, false); s.art = 'heart';
  G.tutSpec = s; G.tutSpawnAt = 0.4;
}
function tutorialDone(ev) {
  G.tutorial = false; G.running = false; S.tutDone = true; save(); renderAll();
  openSheet(`<h2>You made a latte!</h2>${starRow(ev.stars)}
    <p>That's the real workflow with your own hands: cup, grind, tamp, lock in and pull the shot, steam the milk while it pulls, pour, serve.</p>
    <ul class="checks"><li class="g"><i>1</i><span>Machines keep running<small>The grinder, the shot and the steam wand work by themselves. Start the next drink while they run.</small></span></li>
    <li class="g"><i>2</i><span>Tap shortcuts<small>Tap a cup stack to put a cup down. Tap a cup, then tap syrups or toppings to add them.</small></span></li>
    <li class="g"><i>3</i><span>Serve fresh, serve fast<small>Shots and steamed milk lose quality if they wait. Serving back to back is a combo.</small></span></li></ul>
    <button class="big" id="tutGo">Open the café</button>`, true);
  $('tutGo').onclick = startShift;
}

// ---------------- Shift flow ----------------
function startShift() {
  SFX.init(); startAudio(); closeSheet();
  if (!S.tutDone) { startTutorial(); return; }
  resetWorld();
  Object.assign(G, { running: true, practice: false, tutorial: false, replay: null, t: 0, dur: 200 + Math.min(S.lvl, 20) * 6, spawnIn: 1, guests: [], lounge: [], lz: {}, focusId: null, ended: false, floats: [], combo: 0, lastServe: -99,
    res: { served: 0, walkouts: 0, stars: [], coins: 0, tips: 0, points: 0, xp: 0, rush: 0, quests: 0, combos: 0, lvl0: S.lvl, perfShots: 0, perfMilks: 0, drinks: {}, arts: [], t0: Date.now() } });
  renderAll(); toast('Café is open!', 'good');
  try { farmShiftStart(); } catch (e) {}
  try { starShiftStart(); } catch (e) {}
  try { tbShiftStart(); } catch (e) {}
  try { hpShiftStart(); } catch (e) {}
}
function startPractice(id) {
  SFX.init(); startAudio(); closeSheet(); resetWorld();
  Object.assign(G, { running: true, practice: true, tutorial: false, replay: null, t: 0, dur: 1e9, spawnIn: 1e9, guests: [], lounge: [], lz: {}, focusId: null, ended: false, res: null, floats: [], hp: null, pracHelp: hpPracOn() });   // With helpers switch (helpers.js)
  renderAll();
  spawnGuest(specFor(DRINK[id], S.lvl, false), { name: 'Practice' });
}
function endPractice() { G.practice = false; G.running = false; G.guests = []; resetWorld(); renderAll(); }
function endShift() {
  if (G.replay) { rpEnd(); return; }
  try { tbSettle(); } catch (e) {}                                // guests still at the tables pay and go (tables.js)
  G.running = false; G.ended = true; resetWorld();
  const R = G.res, avg = R.stars.length ? R.stars.reduce((a, b) => a + b, 0) / R.stars.length : 0;
  const clean = R.walkouts === 0 && R.served > 0 && !R.early;
  if (clean) questEvent('clean');
  questEvent('coins', R.coins);
  try { if (window.bcTrack) window.bcTrack('shift'); } catch (e) {}
  S.stats.shifts++; S.stats.bestShift = Math.max(S.stats.bestShift, R.points); if (clean) S.stats.cleanShifts = (S.stats.cleanShifts || 0) + 1;
  let grade = R.served === 0 ? 'D' : avg >= 4.6 && R.walkouts === 0 ? 'S' : avg >= 4 && R.walkouts <= 1 ? 'A' : avg >= 3.2 ? 'B' : avg >= 2.4 ? 'C' : 'D';
  if (R.early && grade === 'S') grade = 'A';
  if (grade === 'S') S.coins += 40;
  const secs = R.t0 ? (Date.now() - R.t0) / 1000 : 0; bcPlayTick();   // play time is counted while the game is on screen
  save(); updateTop(); renderAll();
  try { bcStatsShift(R, grade, avg, secs); } catch (e) {}
  try { jnCheck(); } catch (e) {}
  openSheet(`<h2>${R.early ? 'Shift ended early' : 'Shift complete'}</h2><div class="grade">${grade}</div>
    <p class="note" style="text-align:center">${R.early ? `You closed up early${R.left ? ` and ${R.left} waiting guest${R.left > 1 ? 's' : ''} went home` : ''}. You kept everything you earned.` : grade === 'S' ? 'Flawless service. +40 coin bonus.' : grade === 'A' ? 'A great shift.' : grade === 'B' ? 'Solid work. Watch the details.' : 'Tough shift. Start the machines early and keep them busy.'}</p>
    <div class="res"><div><b>${R.served}</b><span>guests served</span></div><div><b>${R.walkouts}</b><span>walked out</span></div><div><b>${avg ? avg.toFixed(1) : '–'}</b><span>average stars</span></div>
    <div><b>${R.coins}</b><span>coins (${R.tips} tips)</span></div><div><b>×${R.combos || 1}</b><span>best combo</span></div><div><b>${R.xp >= 0 ? '+' : ''}${R.xp}</b><span>XP</span></div></div>
    <p>${R.lvlUp ? `You reached <b>level ${S.lvl}</b>, ${rankName(S.lvl)}.` : R.lvlDown ? `You dropped to level ${S.lvl}.` : `Level ${S.lvl}: ${S.xp} / ${xpNeed(S.lvl)} XP.`} Café rating ${S.rep.toFixed(1)} stars.</p>
    ${typeof jnSummary === 'function' ? jnSummary() : ''}
    ${typeof farmSummary === 'function' ? farmSummary() : ''}
    ${typeof starSummary === 'function' ? starSummary() : ''}
    ${typeof tbSummary === 'function' ? tbSummary() : ''}
    ${typeof hpSummary === 'function' ? hpSummary() : ''}
    <div class="pair"><button class="big" id="againBtn">Next shift</button><button class="big warm" id="shopBtn2">Upgrades</button></div>
    <button class="big ghost bragGo" id="bragBtn2">Brag about it</button>
    <button class="big ghost" id="homeBtn2" style="margin-top:8px">Go outside</button>`, true);
  $('againBtn').onclick = startShift; $('shopBtn2').onclick = openShop; $('bragBtn2').onclick = () => openBrag(); $('homeBtn2').onclick = () => openHome();
  jnBind(jnSumRefresh); try { farmBindSummary(() => openHome()); } catch (e) {}
}

// ---------------- Main loop ----------------
let last = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try { tick(dt); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (G.paused || G.artOpen || G.gdOpen) { if (++frameN % 3 === 0) { liveScene(); liveGuests(); } return; }
  if (frameN % 150 === 0) saveShift();
  if (G.running) {
    G.t += dt;
    if (G.tutorial && G.tutSpec && G.t >= G.tutSpawnAt) { const g = spawnGuest(G.tutSpec, { name: 'Mia' }); G.tutSpec = null; G.focusId = g.id; }
    for (const g of G.guests) if (g.state === 'walking' && G.t - g.bornAt >= 0.9) g.state = 'waiting';
    if (!G.practice && !G.tutorial) {
      if (!G.replay) { try { starTick(); } catch (e) {} }
      G.spawnIn -= dt;
      const here = G.guests.filter(g => g.state !== 'leaving').length;
      if (G.spawnIn <= 0 && G.t < G.dur) {
        if (here < capacity() && !lzWaiting()) spawnGuest(); else if (!G.replay) loungeAdd();   // a full counter: the waiting area (lounge.js)
        const base = G.replay ? clamp(26 - G.replay.lv * 0.8 - 2, 10, 28) : calmSpawnBase();   // calmer from level 6 (helpers.js)
        G.spawnIn = base * (mode() === 'easy' ? 1.25 : 1) * (isRush() ? 0.6 : 1) / (tier('sign') ? 1.2 : 1) / (G.replay ? 1 : tbPull()) * (G.busy ? 0.8 : 1) * rnd(0.8, 1.2);
      }
      if (!G.replay) { loungeTick(dt); tablesTick(dt); try { hpTick(); } catch (e) { console.error(e); } }
      for (const g of G.guests) { if (g.state !== 'waiting' || g.frozenUntil > G.t) continue; g.patience -= dt; if (g.patience <= 0) walkout(g); }
      if (G.t >= G.dur && !G.guests.some(g => g.state !== 'leaving') && !lzWaiting() && !G.ended) endShift();
    }
    else if (G.practice && G.pracHelp) { try { hpTick(); } catch (e) { console.error(e); } }   // recipe practice with helpers (helpers.js)
  }
  G.guests = G.guests.filter(g => !(g.state === 'leaving' && (!G.running || G.t - g.leftAt > 1)));
  if (W.tamping) {}
  tickJobs(dt); tickCam(dt);
  if (++frameN % 2 === 0) { liveScene(); liveGuests(); }
  if (frameN % 6 === 0) { applyHint(); liveClock(); try { hpSync(); } catch (e) {} if (machOpen) renderMachine(); }
  if (frameN % 30 === 0) SFX.scene(G.running ? 'cafe' : 'street');
}
function liveClock() {
  { const cs = $('clockStat'); if (cs) { cs.classList.toggle('rp', !!(G.replay && G.running)); cs.setAttribute('aria-label', G.replay && G.running ? 'Practice replay clock' : 'Café clock'); } }
  if (G.running && !G.practice && !G.tutorial) {
    const mins = Math.min(1, G.t / G.dur) * 240, h = 7 + Math.floor(mins / 60), m = Math.floor(mins % 60);
    $('clock').textContent = G.t >= G.dur ? 'Closing' : `${h}:${String(m).padStart(2, '0')}`; $('rushTag').hidden = !isRush();
  } else { $('clock').textContent = G.tutorial ? 'Tutorial' : G.practice ? 'Practice' : 'Closed'; $('rushTag').hidden = true; }
}

// ---------------- Bar view: everything in progress, with numbers and countdowns ----------------
function cremaLeft(c) {
  const d = c.drink, o = orderOf(c);
  if (!d.shot || d.shotAt == null) return null;
  const needsMore = o ? (o.spec.milk && !d.milk) || (o.spec.water && !d.water) : false;
  if (!needsMore) return null;
  return 28 - (G.t - d.shotAt);
}
let machOpen = false, machKey = '';
function openMachine() { machOpen = true; machKey = ''; SFX.play('click'); renderMachine(); $('machineBox').hidden = false; }
function closeMachine() { machOpen = false; $('machineBox').hidden = true; }
function doHint(h) {
  if (!h || h.wait || !h.from) return false;
  if (h.to && h.to.startsWith('guest:')) { const c = cupById(h.from.split(':')[1]), g = G.guests.find(x => x.id === +h.to.split(':')[1]); if (!c || !g) return false; serveCup(c, g); return true; }
  if (h.to) { if (!dropTargets(h.from).some(t => t.key === h.to)) return false; dropOn(h.from, h.to); }
  else tapIt(h.from);
  return true;
}
function cupSummary(c) {
  const d = c.drink, p = [];
  if (d.ice) p.push('ice'); if (d.iceCream) p.push('gelato');
  for (const [k, n] of Object.entries(d.pumps)) p.push(`${SYRUPS[k].name.toLowerCase()} ×${n}`);
  if (d.water && d.waterBeforeShot) p.push(`${d.water} ml water`);
  if (d.shot) p.push(`shot ${d.shot.yield.toFixed(0)} g`);
  if (d.water && !d.waterBeforeShot) p.push(`${d.water} ml water`);
  if (d.coldWater) p.push(`${d.coldWater} ml cold water`); if (d.coldBrew) p.push(`${d.coldBrew} ml cold brew`);
  if (d.milk) p.push(`${MILKS[d.milk.type].name.toLowerCase()}${d.milk.cold ? ' (cold)' : ` ${Math.round(d.milk.temp)} °C`}`);
  if (d.stirred) p.push('stirred'); if (d.blended) p.push('blended'); if (d.coldFoam) p.push('cold foam');
  if (d.art) p.push(LATTE_ART[d.art.pattern].name.toLowerCase());
  if (d.whip) p.push('whip'); for (const k of d.toppings) p.push(TOPPINGS[k].name.toLowerCase());
  return p.join(' · ') || 'empty';
}
function cd(secs) { return `<span class="cd${secs < 8 ? ' warn' : ''}" data-end="${(G.t + secs).toFixed(2)}">${Math.max(0, Math.ceil(secs))}s</span>`; }
function renderMachine() {
  const box = $('machineBox'); if (!box) return;
  const os = G.guests.filter(g => g.state === 'waiting');
  const key = JSON.stringify([os.map(g => [g.id, cupFor(g) && cupFor(g).id]), W.cups.map(c => [c.id, c.forId, cupSummary(c), !!c.job, c.loc.k]), W.pits.map(p => [p.id, p.milk && [p.milk.type, p.milk.steamed], !!p.job, p.loc.k]), W.pfs.map(p => [p.id, p.st, !!p.job, p.loc.k]), mode()]);
  if (key === machKey) { liveMachine(); return; }
  machKey = key;
  const h = nextHint();
  const steamed = W.pits.filter(p => p.milk && !p.job);
  let s = `<div class="mhead"><b>Bar view</b><span class="note">Everything in progress</span><button class="icon-btn" id="mClose" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  s += h && !h.wait && h.from ? `<button class="big" data-act="next">Do the next step: ${h.text.replace(/^Drag /, 'move ').replace(/^Tap /, 'tap ').slice(0, 70)}</button>` : `<p class="note">${h ? h.text : 'Nothing to do yet.'}</p>`;
  s += `<h4>Orders</h4>`;
  s += os.length ? os.map((g, i) => { const c = cupFor(g), miss = c ? missingParts(g.spec, c.drink) : null, f = clamp(g.patience / g.maxP, 0, 1), p = planFor(g);
    return `<div class="mrow"><span class="num" style="background:${g.look.shirt}">${g.name[0]}</span><div class="mtxt"><b>${g.name}: ${g.spec.name}</b><small>${c ? `Cup ${W.cups.indexOf(c) + 1}${miss.length ? ' · needs ' + miss.join(', ') : ' · ready to serve'}` : 'No cup yet'}</small>
      <span class="pat"><i style="width:${(f * 100).toFixed(0)}%;background:${f > 0.5 ? '#2aa392' : f > 0.25 ? '#f2b632' : '#e2564a'}" data-pat="${g.id}"></i></span></div>
      ${!p.wait && p.from ? `<button class="mbtn" data-act="nextg:${g.id}">Next step</button>` : `<span class="note sm">${p.text.replace('…', '')}</span>`}</div>`; }).join('') : '<p class="note">No guests waiting.</p>';
  s += `<h4>Cups</h4>`;
  s += W.cups.length ? W.cups.map((c, i) => { const o = orderOf(c), cl = cremaLeft(c), j = c.job, brew = W.pfs.find(p => p.job && p.job.k === 'brew' && p.job.cup === c.id);
    return `<div class="mrow"><span class="num">${i + 1}</span><div class="mtxt"><b>${CUPS[c.drink.cup].name}${o ? ' for ' + o.name : ''}</b><small>${cupSummary(c)}</small>
      ${brew ? `<small>Shot pulling ${cd(brew.job.dur - brew.job.t)}</small>` : ''}${j ? `<small>Hot water ${cd(j.dur - j.t)}</small>` : ''}${cl != null ? `<small>Crema fades in ${cd(cl, cl < 8)}</small>` : ''}
      <div class="chips">${os.map(g => `<button class="mchip${c.forId === g.id ? ' on' : ''}" data-act="assign:${c.id}:${g.id}">For ${g.name}</button>`).join('')}
      ${steamed.filter(p => !c.drink.milk).map(p => `<button class="mchip" data-act="pour:${p.id}:${c.id}">Pour pitcher ${W.pits.indexOf(p) + 1}</button>`).join('')}
      ${o && !brew && !j ? `<button class="mchip serve" data-act="serve:${c.id}:${o.id}">Serve to ${o.name}</button>` : ''}
      ${!brew && !j ? `<button class="mchip bad" data-act="dcup:${c.id}">Discard</button>` : ''}</div></div></div>`; }).join('') : '<p class="note">No cups out yet.</p>';
  s += `<h4>Milk</h4>`;
  s += W.pits.map((p, i) => { const m = p.milk, win = [20, 26, 40][tier('thermo')];
    return `<div class="mrow"><span class="num milk">${i + 1}</span><div class="mtxt"><b>Pitcher ${i + 1}${p.loc.k === 'wand' ? ' on the steam wand' : ''}</b>
      <small>${!m ? 'Empty' : p.job && p.job.k === 'steam' ? `Steaming ${MILKS[m.type].name.toLowerCase()} ${cd(p.job.dur - p.job.t)}` : p.job ? 'Pouring' : m.steamed ? `Steamed ${MILKS[m.type].name.toLowerCase()}, ${FOAMS[m.foamKind || 'med'].name.toLowerCase()} · fresh for ${cd(win - (G.t - m.at), win - (G.t - m.at) < 8)}` : `Cold ${MILKS[m.type].name.toLowerCase()}, ready to steam`}</small></div>
      ${m && !p.job ? `<button class="mchip bad" data-act="dpit:${p.id}">Discard</button>` : ''}</div>`; }).join('');
  s += `<h4>Portafilters</h4>`;
  s += W.pfs.map((p, i) => { const where = { group: `in group ${p.loc.i + 1}`, grinder: 'under the grinder', tamp: 'on the tamping mat' }[p.loc.k];
    const st = p.job ? { grind: 'grinding', tamp: 'tamping', brew: 'pulling a shot' }[p.job.k] : { empty: 'clean and empty', dosed: 'dosed, needs tamping', tamped: 'tamped, ready to brew', used: 'used puck' }[p.st];
    return `<div class="mrow"><span class="num pf">${i + 1}</span><div class="mtxt"><b>Portafilter ${i + 1} ${where}</b><small>${st}${p.job ? ' ' + cd(p.job.dur - p.job.t) : ''}</small></div>
      ${!p.job && p.st !== 'empty' ? `<button class="mchip bad" data-act="dpf:${p.id}">${p.st === 'used' ? 'Knock out' : 'Discard'}</button>` : ''}</div>`; }).join('');
  box.innerHTML = s;
  $('mClose').onclick = closeMachine;
  box.querySelectorAll('[data-act]').forEach(el => el.onclick = () => machineAct(el.dataset.act));
}
function liveMachine() {
  const box = $('machineBox');
  for (const g of G.guests) { const el = box.querySelector(`[data-pat="${g.id}"]`); if (el) el.style.width = (clamp(g.patience / g.maxP, 0, 1) * 100).toFixed(0) + '%'; }
  box.querySelectorAll('[data-end]').forEach(el => { const left = +el.dataset.end - G.t; el.textContent = Math.max(0, Math.ceil(left)) + 's'; el.classList.toggle('warn', left < 8); });
}
function machineAct(a) {
  const [k, x, y] = a.split(':');
  SFX.play('tap');
  if (k === 'next') { if (!doHint(nextHint())) toast('Nothing to do right now'); }
  if (k === 'nextg') { const g = G.guests.find(g => g.id === +x); if (g && !doHint(planFor(g))) toast('Waiting on a machine'); }
  if (k === 'assign') { const c = cupById(x), gid = +y; for (const o of W.cups) if (o !== c && o.forId === gid) o.forId = null; c.forId = c.forId === gid ? null : gid; }
  if (k === 'pour') pourInto(pitById(x), cupById(y));
  if (k === 'serve') { serveCup(cupById(x), G.guests.find(g => g.id === +y)); }
  if (k === 'dcup') { const c = cupById(x); W.cups = W.cups.filter(o => o !== c); if (W.sel === c) W.sel = null; SFX.play('clank'); }
  if (k === 'dpit') { const p = pitById(x); p.milk = null; SFX.play('pour'); }
  if (k === 'dpf') dropOn('pf:' + x, 'knock');
  machKey = ''; renderMachine(); liveScene();
}
