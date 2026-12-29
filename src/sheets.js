
// ---------------- Sheets ----------------
function openSheet(html, modal) {
  $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('sheet').style.display = 'flex'; $('sheet').dataset.modal = modal ? '1' : '';
  $('sheetBox').scrollTop = 0;
}
function closeSheet() {
  $('sheet').hidden = true; $('sheet').style.display = 'none'; clearTimeout(resultTimer);
  if (G.practice && !G.guests.some(g => g.state !== 'leaving')) endPractice();
}
function heroCup() { const s = specFor(DRINK.cappuccino, 20, false), d = idealDrink(s); return cupSVG('cap', d); }
function modePicker() {
  return `<div class="list">${Object.entries(MODES).map(([k, m]) => `<button class="toggle${(S.settings.mode || 'easy') === k ? ' on' : ''}" data-mode="${k}"><span><b>${m.name}</b><br><small class="note">${m.text}</small></span><span class="sw"></span></button>`).join('')}</div>`;
}
function bindModePicker(reopen) { document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.settings.mode = b.dataset.mode; save(); reopen(); applyHint(); }); }
function openHome() {
  fillQuests(); if (!S.jn) jnInit();
  const goalDone = S.lvl >= GOAL_LEVEL && S.rep >= 4.5;
  const running = G.running && !G.practice && !G.tutorial;
  openSheet(`<div class="jnStreet">${JN_STREET}<span class="jnWho"><b>${S.lvl}</b>${rankName(S.lvl)}</span></div>
    ${S.tutDone ? jnBoard() : ''}
    ${farmHome()}
    ${campHome()}
    ${gpHome()}
    ${running ? '<button class="big" id="resumeBtn">Back to the bar</button>' : `<button class="big" id="openBtn">${S.tutDone ? 'Open the café' : 'Start the tutorial'}</button>`}
    <div class="res"><div><b>${S.coins}</b><span>coins</span></div><div><b>${S.rep.toFixed(1)}</b><span>café rating</span></div><div><b>${S.stats.served}</b><span>drinks served</span></div></div>
    <p class="note">${goalDone ? 'You did it: Master barista with a 5-star café. Keep going for Coffee legend.' : `Goal: reach Master barista (level ${GOAL_LEVEL}) with a café rating of 4.5+ stars.`}</p>
    <h3>Daily quests</h3><div class="list">${S.quests.map(questCard).join('')}</div>
    <h3>Difficulty</h3>${modePicker()}
    <div class="pair" style="margin-top:14px"><button class="big warm" id="recBtn">Recipe book</button><button class="big warm" id="shopBtn">Upgrades</button></div>`, false);
  if ($('openBtn')) $('openBtn').onclick = startShift;
  if ($('resumeBtn')) $('resumeBtn').onclick = closeSheet;
  $('recBtn').onclick = openRecipes; $('shopBtn').onclick = openShop; bindModePicker(openHome); jnBind(openHome); farmBindHome(openHome); campBindHome(); gpBindHome(); jnDot();
  if (!S.welcomed) welcome();
}
function welcome() {
  S.welcomed = true; save();
  openSheet(`<h2>Welcome behind the bar</h2>
    <p>You're the barista, and the bar is yours to work with your hands. Guests order at the counter, your machines are on the back bar, and your cups, syrups and milk are in front of you.</p>
    <ul class="checks">
      <li class="g"><i>1</i><span>Drag the real tools<small>Drag the portafilter to the grinder, tamp it, lock it in, slide a cup under, steam the pitcher and pour.</small></span></li>
      <li class="g"><i>2</i><span>Machines keep working<small>The grinder, the shot and the steam wand run by themselves while you start the next drink.</small></span></li>
      <li class="g"><i>3</i><span>Follow the glow<small>In Easy mode the item to drag glows and a dotted path shows where it goes.</small></span></li>
    </ul>
    <button class="big" id="wOk">Start the tutorial</button>`, false);
  $('wOk').onclick = startShift;
}
function questCard(q) { return `<div class="card"><b>${q.text}</b><span class="pill">+${q.coins}</span><div class="sub"><div class="goalbar"><i style="width:${Math.min(100, q.prog / q.need * 100)}%;background:var(--teal)"></i></div>${Math.min(q.prog, q.need)} / ${q.need} · ${q.xp} XP</div></div>`; }
function openQuests() {
  fillQuests();
  const st = S.stats, fav = Object.entries(st.drinks).sort((a, b) => b[1] - a[1])[0];
  openSheet(`<h2>Daily quests</h2><p class="note">Finish one and a new one takes its place. Your main missions are on the Barista Journey.</p><div class="list">${S.quests.map(questCard).join('')}</div>
    <h3>Your record</h3><div class="res"><div><b>${st.shifts}</b><span>shifts</span></div><div><b>${st.served}</b><span>drinks</span></div><div><b>${st.five}</b><span>five-star drinks</span></div>
    <div><b>${st.bestShift}</b><span>best shift points</span></div><div><b>${Math.round(st.bestArt * 100)}%</b><span>best latte art</span></div><div><b>${st.walkouts}</b><span>walkouts</span></div></div>
    ${fav ? `<p>Most made: <b>${DRINK[fav[0]].name}</b> (${fav[1]}).</p>` : ''}`, false);
}
let recTab = 'drinks';
function openRecipes() {
  const body = recTab === 'drinks' ? `<div class="list">${DRINKS.map(d => { const s = specFor(d, S.lvl, false), lock = d.lvl > S.lvl, steps = buildSteps(s);
      return `<div class="recipe" style="${lock ? 'opacity:.55' : ''}">${cupSVG(d.cup, idealDrink(s))}<div><b>${d.name}</b><p>${d.info}</p>
      <div class="spec">${steps.map((k, i) => `${i + 1}. ${STEP[k].name}: ${stepDetail({ spec: s, steps, drink: newDrink() }, k)}`).join('<br>')}</div>
      ${lock ? `<span class="pill">Unlocks at level ${d.lvl}</span>` : `<button class="chip" data-prac="${d.id}">Practice this drink</button>`}</div></div>`; }).join('')}</div>`
    : recTab === 'tech' ? technique() : gearGuide();
  openSheet(`<h2>Recipe book</h2><div class="tabs"><button data-rt="drinks" class="${recTab === 'drinks' ? 'on' : ''}">Drinks</button><button data-rt="tech" class="${recTab === 'tech' ? 'on' : ''}">Technique</button><button data-rt="gear" class="${recTab === 'gear' ? 'on' : ''}">Equipment</button></div>${body}`, false);
  document.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { recTab = b.dataset.rt; openRecipes(); });
  document.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { if (G.running && !G.practice) { toast('Finish the shift first'); return; } startPractice(b.dataset.prac); });
}
function technique() {
  const T = [['Dose', 'Weigh 18 g of fresh ground coffee into a double basket. Consistent dose, consistent shot.'],
    ['Ratio', 'Espresso is about 1:2: 18 g in, 36 g out. Ristretto is 1:1, lungo about 1:3.'],
    ['Time', 'A double takes 25–30 seconds. Too fast tastes sour (grind finer). Too slow tastes bitter (grind coarser).'],
    ['Distribution and tamp', 'Level the coffee bed so water flows evenly, then tamp straight down at about 15 kg. Uneven beds cause channeling.'],
    ['Work in parallel', 'Start steaming the milk while the shot pulls. Both finish together and the drink is fresh.'],
    ['Freshness', 'A shot loses its crema within about half a minute, and steamed milk separates if it waits. Pour soon.'],
    ['Stretching and texturing', 'The wand tip at the surface pulls in air (stretching, the "tss" sound). Deeper, it spins the milk into glossy microfoam.'],
    ['Temperature', 'Stop at 55–65 °C. Past 70 °C milk scalds and loses its sweetness.'],
    ['Foam by drink', 'Flat white and cortado: thin. Latte: silky. Cappuccino: thick. Macchiato: a dollop.'],
    ['Order of building', 'Syrup before the shot. Long black: water first. Iced: ice, cold milk, then the shot. Caramel macchiato: milk first, shots on top.']];
  return `<div class="list">${T.map(([h, p]) => `<div class="card"><b>${h}</b><div class="sub" style="color:var(--cream2)">${p}</div></div>`).join('')}</div>`;
}
function gearGuide() {
  return `<div class="list">${GEAR.filter(g => g.group !== 'Café').map(g => `<div class="card"><b>${g.name}</b><div class="sub">${g.tiers.map((t, i) => `${i <= tier(g.id) ? '✓' : '·'} <b style="font-size:14px">${t.name}</b>: ${tierText(g.id, i)}`).join('<br>')}</div></div>`).join('')}</div>`;
}
let shopTab = 'Espresso';
function openShop() {
  if (shopTab === 'Farm stall' && !featOn('farms')) shopTab = 'Espresso';
  if (shopTab === 'Farm stall') { openStall(); return; }
  const groups = ['Espresso', 'Milk', 'Café'].concat(featOn('farms') ? ['Farm stall'] : []);
  openSheet(`<h2>Upgrades</h2><p class="note">You have <b style="color:var(--gold)">${S.coins}</b> coins.</p>
    <div class="tabs">${groups.map(g => `<button data-sg="${g}" class="${g === shopTab ? 'on' : ''}">${g}</button>`).join('')}</div>
    <div class="list">${GEAR.filter(g => g.group === shopTab).map(g => { const t = tier(g.id), cur = g.tiers[t], nx = g.tiers[t + 1];
      const L = gaL(g.id), show = nx ? t + 1 : t;
      return `<div class="card gaCard"><button class="gaThumb" data-look="${g.id}" aria-label="See ${L[show][0]} big">${gaPic(g.id, show)}<span class="gaZoom">${nx ? 'Next' : 'Yours'} · tap to see</span></button>
        <div class="gaInfo"><b>${g.name}</b>${nx ? `<button class="buy" data-buy="${g.id}" ${S.coins < nx.cost ? 'disabled' : ''}>${nx.cost} coins</button>` : '<span class="pill">Maxed</span>'}
        <div class="sub">Now: <b style="color:var(--cream)">${L[t][0]}</b> · ${cur.name}${tierText(g.id, t) ? '. ' + tierText(g.id, t) : ''}${nx ? `<br>Next: <b style="color:var(--cream)">${L[t + 1][0]}</b> · ${nx.name}. ${tierText(g.id, t + 1)}` : ''}</div></div></div>`; }).join('')}</div>`, false);
  document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => openGearLook(b.dataset.look));
  document.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { shopTab = b.dataset.sg; openShop(); });
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const g = GEAR_BY[b.dataset.buy], nx = g.tiers[tier(g.id) + 1]; if (!nx || S.coins < nx.cost) return;
    S.coins -= nx.cost; S.gear[g.id] = tier(g.id) + 1; save(); SFX.play('coin'); toast(`Installed: ${nx.name}`, 'good');
    updateTop(); resetWorld(); renderScene(); openShop();
  });
}
// one piece of gear, big: the next look (or yours when maxed), what it does and what you gain
function openGearLook(id, show) {
  const g = GEAR_BY[id], t = tier(id), n = g.tiers.length, k = show == null ? Math.min(t + 1, n - 1) : show, T = g.tiers[k], L = gaL(id);
  const own = k <= t, canBuy = k === t + 1 && S.coins >= T.cost;
  openSheet(`<div class="gaBig">${gaPic(id, k, true)}</div>
    <h2>${L[k][0]}</h2><p class="note">${g.name} · ${T.name} · look ${k + 1} of ${n}</p>
    <div class="gaTags">${T.cost ? `<span class="gaCost">${T.cost} coins</span>` : '<span class="gaCost start">Starter</span>'}${L[k][1].map(x => `<span class="gaTag">${x}</span>`).join('')}</div>
    <p>${tierText(id, k)}</p>
    ${k > 0 ? `<p class="note">Before this: ${L[k - 1][0]} (${L[k - 1][1].join(', ')})</p>` : ''}
    <p class="note">${own ? (k === t ? 'You have this one.' : 'You already have a better one.') : k === t + 1 ? (canBuy ? 'You can buy this now.' : `You need ${T.cost - S.coins} more coins.`) : 'Buy the looks before it first.'}</p>
    <div class="gaDots">${g.tiers.map((_, j) => `<button data-gl="${j}" class="${j === k ? 'on' : ''}${j <= t ? ' own' : ''}" aria-label="Look ${j + 1}">${j + 1}</button>`).join('')}</div>
    <div class="pair">${k === t + 1 ? `<button class="big" id="gaBuy" ${canBuy ? '' : 'disabled'}>Buy for ${T.cost} coins</button>` : ''}<button class="big warm" id="gaBack">Back to upgrades</button></div>`, false);
  document.querySelectorAll('[data-gl]').forEach(b => b.onclick = () => openGearLook(id, +b.dataset.gl));
  $('gaBack').onclick = () => openShop();
  const buy = $('gaBuy'); if (buy) buy.onclick = () => { if (S.coins < T.cost || tier(id) !== k - 1) return; S.coins -= T.cost; S.gear[id] = k; save(); SFX.play('coin'); toast(`Installed: ${L[k][0]}`, 'good'); updateTop(); resetWorld(); renderScene(); openGearLook(id, k); };
}
let resetArmed = false;
function openSettings() {
  const st = S.settings;
  openSheet(`<h2>Settings</h2><h3>Difficulty</h3>${modePicker()}
    ${machNew() && tier('machine') === 3 ? `<h3>Smart group screens</h3><div class="setrow wide"><span>Show each shot's weight and time, and the cup on the tray</span><input type="checkbox" id="smartOn" ${S.settings.smartScreen !== false ? 'checked' : ''} style="width:26px;height:26px"></div><p class="note">On your Brevora Tre. Easy and Barista always show them. On Pro you can turn them off to keep it a pure skill test.</p>` : ''}
    <h3>Sound</h3>
    <div class="setrow"><span>Music</span><input type="range" id="vMusic" min="0" max="1" step="0.05" value="${st.music}"></div>
    <div class="setrow"><span>Café sounds</span><input type="range" id="vAmb" min="0" max="1" step="0.05" value="${st.amb}"></div>
    <div class="setrow"><span>Machines</span><input type="range" id="vSfx" min="0" max="1" step="0.05" value="${st.sfx}"></div>
    <h3>Learn</h3><button class="big warm" id="tutBtn">Replay the tutorial</button>
    <h3>Game stats</h3><div class="setrow wide"><span>Share gameplay stats with the developer</span><input type="checkbox" id="shareStats" ${S.settings.shareStats === true ? 'checked' : ''} style="width:26px;height:26px"></div>
    <p class="note">Sends your level, coins, drinks, scores, latte art, shift results, farm partners, beans, calibration and certificates, device and approximate location so the game can be tuned. Turning it off also deletes what was sent. <a href="#" id="shareWhat">What's sent</a></p>
    <h3>Reminders</h3><div class="setrow wide"><span>Remind me after a day away</span><input type="checkbox" id="remindOn" ${S.settings.remind === true ? 'checked' : ''} style="width:26px;height:26px"></div>
    <p class="note">${pushOk() ? 'One friendly notification about your next mission or reward when you haven\u2019t played for a day. Never at night, at most one per time away.' : pushIos() ? 'On iPhone, add the game to your Home Screen first, then you can turn reminders on.' : 'This browser can\u2019t show game reminders.'}</p>
    ${featSettingsHtml()}
    <h3>Progress</h3><p class="note">Move your progress to another copy of Barista City, like Dev and Beta, or another phone.</p>
    <div class="pair"><button class="big warm" id="expBtn">Export progress</button><button class="big warm" id="impBtn">Import progress</button></div>
    <div id="saveBox"></div>
    <button class="big red" id="resetBtn" style="margin-top:12px">Reset all progress</button>`, false);
  $('remindOn').onchange = async e => { if (e.target.checked) { const ok = await pushOn(); e.target.checked = ok; if (ok) toast('Reminders are on.', 'good'); } else { await pushOff(); toast('Reminders are off.'); } };
  $('shareStats').onchange = e => { bcSetShare(e.target.checked); toast(e.target.checked ? 'Thanks! Your stats will help tune the game.' : 'Stats sharing is off. What was sent is being deleted.'); };
  $('shareWhat').onclick = e => { e.preventDefault(); bcStatsNotice(openSettings); };
  $('expBtn').onclick = saveExportUI; $('impBtn').onclick = saveImportUI; featSettingsBind();
  if ($('smartOn')) $('smartOn').onchange = e => { S.settings.smartScreen = e.target.checked; save(); if ($('dyn')) liveScene(); toast(e.target.checked ? 'Smart screens on.' : mode() === 'pro' ? 'Smart screens off. Trust your eyes.' : 'Smart screens off for Pro. Easy and Barista still show them.'); };
  bindModePicker(openSettings);
  const vol = (id, k) => $(id).oninput = e => { st[k] = +e.target.value; SFX.setVol(k, st[k]); save(); };
  vol('vMusic', 'music'); vol('vAmb', 'amb'); vol('vSfx', 'sfx');
  $('tutBtn').onclick = () => { if (G.running && !G.practice && !G.tutorial) { toast('Finish the shift first'); return; } closeSheet(); SFX.init(); startAudio(); startTutorial(); };
  $('resetBtn').onclick = () => {
    if (!resetArmed) { resetArmed = true; $('resetBtn').textContent = 'Tap again to erase everything'; setTimeout(() => resetArmed = false, 3000); return; }
    S = fresh(); jnInit(); farmInit(); campInit(); gpInit(); save(); resetArmed = false; G.running = false; G.tutorial = false; G.guests = []; resetWorld(); renderAll(); openHome();
  };
}

// ---------------- Top bar & boot ----------------
function updateTop() {
  $('lvlNum').textContent = S.lvl; $('lvlFill').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  $('coins').textContent = S.coins; $('rep').textContent = S.rep.toFixed(1);
  $('soundBtn').classList.toggle('off', S.settings.muted);
}
function renderAll() { updateTop(); renderScene(); applyHint(); liveClock(); }
let audioStarted = false;
function startAudio() {
  if (!SFX.init()) return;
  ['music', 'amb', 'sfx'].forEach(k => SFX.setVol(k, S.settings[k]));
  SFX.mute(S.settings.muted);
  SFX.scene(G.running ? 'cafe' : 'street');
  if (!audioStarted) { audioStarted = true; SFX.ambience(true); SFX.music(true); }
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(ev, () => startAudio(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { SFX.pause(); if (G.running) pauseGame(true); saveShift(); } else if (!G.paused) SFX.resume(); });
window.addEventListener('pagehide', () => { if (G.running) { pauseGame(true); } saveShift(); });
$('menuBtn').onclick = () => { $('drawer').hidden = false; };
$('drawerBg').onclick = () => { $('drawer').hidden = true; };
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
  $('drawer').hidden = true;
  ({ home: openHome, journey: () => openJourney(), farms: () => openPantry(), camps: () => { campTab = 'camps'; openCamps(); }, cup: () => { gpTab = 'cup'; openCup(); }, recipes: openRecipes, shop: openShop, quests: openQuests, settings: openSettings })[b.dataset.go]();
});
$('sheetClose').onclick = () => closeSheet();
$('soundBtn').onclick = () => { S.settings.muted = !S.settings.muted; SFX.mute(S.settings.muted); save(); updateTop(); };
$('goBtn').onclick = startShift;

fillQuests();
resetWorld();
renderAll();
openHome();
requestAnimationFrame(frame);

// Test hooks (used by automated checks)
window.__bc = { tapAt, setDrawer: k => { drawer = k; liveScene(); }, get picked() { return picked; }, get S() { return S; }, G, W, evaluate, specFor, spawnGuest, startShift, startTutorial, startPractice, tick, addXp, nextHint, dropOn, tapIt, dropTargets, nearestTarget, keyPos, serveCup, planFor, endShift, openMachine, machineAct, doHint, milkSteps, milkHint };
}
