Object.assign(window.__bc, { COLD_LV, coldOn, coldHas, station, setStation, stationFix, keyStation, cupVisible, coldMix, readyOn, startBlend, startStir, startFroth, planFor, coldSteps, idealDrink, buildSteps, cupSummary, missingParts, renderMachine, machineAct, doHint });   // the cold bar (cold.js)
Object.assign(window.__bc, { drinkCat, openRecipes, REC_CATS });   // recipe book groups (sheets.js)
Object.assign(window.__bc, { HP_NAMES, HP_LV, hpOn, hpLive, hpLvl, hpS, hpG, hpH, hpCan, hpAssign, hpBuild, hpScope, hpTick, hpSync, hpRowClick, hpTicketStart, hpSummary, hpPracOn, hpNeeds, hpTag, TAGS, tagPick, tagWrong, calmOn, calmK, calmSpawnBase, calmPatience, calmServe, waitingOrders, freeSlot, DRINK, cupFor, lzList, rpStart });   // helpers and calmer pacing (helpers.js)
Object.assign(window.__bc, { TH, tbTables, tbLive, tbTop, tbSeat, tbClear, tbSettle, tbPull, tbDrinkW, tbDown, tbTableAt, patioOpen, tablesTick, tbRollHere, tbSummary, WEATHER });   // tables (tables.js)
Object.assign(window.__bc, { LZ, lzOn, lzLive, lzSeats, lzItems, loungeAdd, loungeTick, lzUse, lzWaiting, lzTargetAt, lzItemAt, lzDown, lzPt, stripH, lzSendHome, GA_LOOK, gaPic, removeGuest, startPractice, guestXs });   // the waiting area (lounge.js)

// ---------------- Pause, and keep the shift when the app is closed ----------------
const SHIFT_KEY = 'barista-city-shift-v1';
const LOOP_OF = { grind: 'grind', brew: 'brew', steam: 'steam', water: 'water', pour: 'pour' };
function jobOut(j, owner) {
  if (!j) return null;
  const o = Object.assign({}, j); delete o.h;
  if (j.layer) { const c = j.cup ? cupById(j.cup) : owner; o.layerIdx = c ? c.drink.layers.indexOf(j.layer) : -1; o.layerCup = c ? c.id : null; delete o.layer; }
  return o;
}
function saveShift() {
  if (window.__bcHold) return;
  try {
    if (!G.running || G.ended) { localStorage.removeItem(SHIFT_KEY); return; }
    const g = {}; for (const k of Object.keys(G)) if (!['floats', 'gfloats'].includes(k)) g[k] = G[k];
    const w = {
      nid: W.nid, selId: W.sel ? W.sel.id : null,
      pfs: W.pfs.map(p => Object.assign({}, p, { job: jobOut(p.job, null) })),
      cups: W.cups.map(c => Object.assign({}, c, { job: jobOut(c.job, c) })),
      pits: W.pits.map(p => Object.assign({}, p, { job: jobOut(p.job, null) })),
    };
    localStorage.setItem(SHIFT_KEY, JSON.stringify({ v: 1, at: Date.now(), G: g, W: w }));
  } catch (e) {}
}
function restoreShift() {
  let d; try { d = JSON.parse(localStorage.getItem(SHIFT_KEY) || 'null'); } catch (e) { d = null; }
  if (!d || d.v !== 1 || !d.G || !d.G.running || d.G.ended) return false;
  try {
    Object.assign(G, d.G, { floats: [], gfloats: [], paused: true });
    W.nid = d.W.nid; W.pfs = d.W.pfs; W.cups = d.W.cups; W.pits = d.W.pits;
    for (const o of [...W.pfs, ...W.cups, ...W.pits]) if (o.job && o.job.layerIdx != null) {
      const c = cupById(o.job.layerCup); o.job.layer = c && o.job.layerIdx >= 0 ? c.drink.layers[o.job.layerIdx] : { ml: 0 };
      delete o.job.layerIdx; delete o.job.layerCup;
    }
    for (const pt of W.pits) if (pt.job && pt.job.art) { pt.job.dur = 1.6; pt.job.t = 0; delete pt.job.art; }
    G.artOpen = false;
    W.sel = d.W.selId ? cupById(d.W.selId) : null; picked = null; drawer = null;
    return true;
  } catch (e) { localStorage.removeItem(SHIFT_KEY); resetWorld(); G.running = false; return false; }
}
function pauseGame(auto) {
  if (!G.running || G.paused) { if (G.paused) showPaused(); return; }
  G.paused = true; drag = null; pan = null; SFX.pause(); saveShift(); showPaused(auto);
}
function resumeGame() {
  if (!G.paused) return;
  G.paused = false; hidePaused(); SFX.init(); startAudio(); SFX.resume();
  for (const o of [...W.pfs, ...W.cups, ...W.pits]) if (o.job && !o.job.h && LOOP_OF[o.job.k]) o.job.h = SFX.loop(LOOP_OF[o.job.k]);
  last = performance.now(); renderAll();
}
function showPaused(auto, confirmEnd) {
  let el = $('pauseBox');
  if (!el) { el = document.createElement('div'); el.id = 'pauseBox'; document.body.appendChild(el); }
  const shift = G.running && !G.practice && !G.tutorial;
  const left = G.practice || G.tutorial ? '' : G.t >= G.dur ? 'Closing time: serve the last guests.' : `${Math.max(0, Math.ceil((G.dur - G.t) / G.dur * 240))} café minutes left in this ${G.replay ? 'replay' : 'shift'}.`;
  const waiting = G.guests.filter(x => x.state === 'waiting').length;
  if (confirmEnd && shift && G.replay) {
    el.innerHTML = `<div class="pcard"><h2>Stop this replay?</h2><p>Your points so far still count toward your best score for this stage.</p>
      <p class="note">A replay you stop early can't count as a run with no walkouts.</p>
      <div class="pbtns"><button class="big red" id="endYes">Yes, stop</button><button class="big warm" id="endNo">Keep playing</button></div></div>`;
    el.hidden = false;
    $('endYes').onclick = () => { SFX.init(); endShiftEarly(); };
    $('endNo').onclick = () => showPaused(auto, false);
    updatePauseBtn(); return;
  }
  if (confirmEnd && shift) {
    const R = G.res || {};
    el.innerHTML = `<div class="pcard"><h2>End this shift?</h2><p>You keep the <b>${R.coins || 0} coins</b> and <b>${R.xp || 0} XP</b> you earned.${waiting ? ` The ${waiting} guest${waiting > 1 ? 's' : ''} still waiting go${waiting > 1 ? '' : 'es'} home without hurting your rating.` : ''}</p>
      <p class="note">An early finish can't get the S-grade bonus or count as a shift with no walkouts.</p>
      <div class="pbtns"><button class="big red" id="endYes">Yes, end shift</button><button class="big warm" id="endNo">Keep playing</button></div></div>`;
    el.hidden = false;
    $('endYes').onclick = () => { SFX.init(); endShiftEarly(); };
    $('endNo').onclick = () => showPaused(auto, false);
    updatePauseBtn(); return;
  }
  el.innerHTML = `<div class="pcard"><h2>Paused</h2><p>${G.tutorial ? 'Your tutorial is on hold.' : G.practice ? 'Practice is on hold.' : G.replay ? `Your practice replay of stage ${G.replay.n} is on hold.` : 'Your shift is on hold.'} Guests, timers and the machine are frozen.</p>
    ${left || waiting ? `<p class="note">${[left, waiting ? `${waiting} guest${waiting > 1 ? 's are' : ' is'} waiting.` : ''].filter(Boolean).join(' ')}</p>` : ''}
    ${shift && G.replay ? rpPauseRows() : shift && typeof jnPauseRows === 'function' ? jnPauseRows() : ''}
    <div class="pbtns"><button class="big" id="resumeBtn">Resume</button>${shift ? `<button class="big warm" id="endBtn">${G.replay ? 'Stop replay' : 'End shift'}</button>` : G.practice ? '<button class="big warm" id="endBtn">Stop practice</button>' : ''}</div></div>`;
  el.hidden = false;
  $('resumeBtn').onclick = () => { SFX.init(); resumeGame(); };
  const eb = $('endBtn');
  if (eb) eb.onclick = () => { SFX.play('click'); if (G.practice) { G.paused = false; hidePaused(); SFX.resume(); endPractice(); closeSheet(); openRecipes(); } else showPaused(auto, true); };
  updatePauseBtn();
}
// End a real shift before closing time: keep what was earned, send waiting guests home, show the summary.
function endShiftEarly() {
  if (!G.running || G.practice || G.tutorial || G.ended) return;
  const left = G.guests.filter(x => x.state !== 'leaving').length + lzSendHome();
  if (G.res) { G.res.early = true; G.res.left = left; }
  for (const g of G.guests) if (g.state !== 'leaving') removeGuest(g, 'home');
  G.paused = false; hidePaused(); SFX.resume();
  endShift(); saveShift();
}
function hidePaused() { const el = $('pauseBox'); if (el) el.hidden = true; updatePauseBtn(); }
function updatePauseBtn() { const b = $('pauseBtn'); if (b) b.hidden = !G.running || !!G.paused; }
(function () {
  const sb = $('soundBtn'); if (!sb || $('pauseBtn')) return;
  const b = document.createElement('button'); b.id = 'pauseBtn'; b.className = 'icon-btn'; b.setAttribute('aria-label', 'Pause the game');
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'; b.hidden = true;
  b.onclick = () => pauseGame(false);
  sb.parentNode.insertBefore(b, sb);
  setInterval(updatePauseBtn, 500);
})();
if (restoreShift()) { closeSheet(); renderAll(); showPaused(true); }
Object.assign(window.__bc, { pauseGame, resumeGame, saveShift, restoreShift, showPaused, endShiftEarly, jnCheck, jnClaim, jnOpenChest, jnCatchup, jnInit, openJourney, openStage, jnBoard, JN, jnCur, jnClaimable });
Object.assign(window.__bc, { updateTop, fmtK, topFit, rpStart, rpEnd, rpServe, rpSpec, rpGoals, rpLv, rpGem, rpGemCount, rpStageBlock, openGems, RP_GEMS, RP_GOALS });   // practice replays (replay.js)
Object.assign(window.__bc, { MACH, mach, smartScreens, pmGroupScreen });
Object.assign(window.__bc, { insIos, insApp, insWhere, insNeeded, openInstall, insMaybe, insOfferDue, insArrive, insSettingsHtml });
Object.assign(window.__bc, { PREP, prepBed, chanChance, autoMist, autoScreen, prepSpot, openGearLook, GEAR, GA, GA_LOOK });   // prep tools (build 126)
Object.assign(window.__bc, { bcSnap, featOn, featSet, featNudge, featNudgeDue, featNudgeSheet, bcEmailFile, bcEmailCheck, featClaimUI, featCelebrate, featRefresh, openShop, openSettings, openHome, openPantry, openStall, openFarms, openCerts, openLetter, openBean, farmAccept, farmOnServe, farmShiftStart, farmSummary, farmHome, farmTrust, trustLvl, farmMastery, openCalibrate, calPull, calTarget, calMul, BEANS, FARMS, gramsOf, activeBean, freshOf });
campExpose();
gpExpose();
starExpose();
