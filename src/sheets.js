
// ---------------- Sheets ----------------
function openSheet(html, modal) {
  const prevOpen = !$('sheet').hidden;
  $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('sheet').style.display = 'flex'; $('sheet').dataset.modal = modal ? '1' : '';
  $('sheetBox').scrollTop = 0; navSheet(modal, prevOpen);
}
function closeSheet() {
  $('sheet').hidden = true; $('sheet').style.display = 'none'; clearTimeout(resultTimer); navClosed();
  if (G.practice && !G.guests.some(g => g.state !== 'leaving')) endPractice();
}
function heroCup() { const s = specFor(DRINK.cappuccino, 20, false), d = idealDrink(s); return cupSVG('cap', d); }
function modePicker() {
  const cur = S.settings.mode || 'easy', ic = { easy: '<path d="M5 12l4 4 10-10"/>', barista: '<path d="M4 9h13v5a6 6 0 01-6 6h-1a6 6 0 01-6-6z"/><path d="M17 11h1.5a2.5 2.5 0 010 5H17"/>', pro: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>' };
  return `<div class="mdSeg" role="radiogroup" aria-label="Difficulty">${Object.entries(MODES).map(([k, m]) => `<button class="mdOpt${cur === k ? ' on' : ''}" data-mode="${k}" role="radio" aria-checked="${cur === k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><b>${m.name}</b><small>${m.pay === 1 ? 'Coins ×1' : m.pay > 1 ? 'Coins +15%' : 'Coins ×0.9'}</small></button>`).join('')}</div><p class="mdTxt">${MODES[cur].text}</p>`;
}
function bindModePicker(reopen) { document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.settings.mode = b.dataset.mode; save(); reopen(); applyHint(); }); }
function openHome() {
  fillQuests(); if (!S.jn) jnInit();
  const goalDone = S.lvl >= GOAL_LEVEL && S.rep >= 4.5;
  const running = navRunning(), H = navHubTiles();
  const events = farmHome();
  openSheet(`<div class="jnStreet hbHero">${JN_STREET}<span class="jnWho"><b>${S.lvl}</b>${rankName(S.lvl)}</span></div>
    ${running ? '<button class="big hbGo" id="resumeBtn">Back to the bar</button>' : `<button class="big hbGo" id="openBtn">${S.tutDone ? 'Open the café' : 'Start the tutorial'}</button>`}
    ${insNeeded() ? `<button class="stLink insStrip" id="insStrip"><span class="stI"><svg viewBox="0 0 24 24" aria-hidden="true">${INS_SVG.add}</svg></span><span><b>Add to your Home Screen</b><small>Full screen, works offline, update notifications</small></span><svg class="nvChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : ''}
    <p class="note hbGoal">${goalDone ? 'You did it: Master barista with a 5-star café. Keep going for Coffee legend.' : `Goal: reach Master barista (level ${GOAL_LEVEL}) with a café rating of 4.5+ stars.`}</p>
    <h3 class="hbH">Your café</h3><div class="nvGrid">${H.tiles.map(navTile).join('')}</div>
    ${H.places.length ? `${BC_FEAT_OPEN ? '<h3 class="hbH">Farms, camps &amp; stars</h3>' : '<h3 class="hbH">Early access <span class="hbPill">invite</span></h3>'}<div class="nvGrid">${H.places.map(navTile).join('')}</div>` : ''}
    ${events ? `<div class="hbEvents">${events}</div>` : ''}
    ${S.tutDone ? `<h3 class="hbH">Barista journey</h3>${jnBoard()}` : ''}`, false);
  if ($('openBtn')) $('openBtn').onclick = startShift;
  if ($('resumeBtn')) $('resumeBtn').onclick = closeSheet;
  if ($('insStrip')) $('insStrip').onclick = () => { try { SFX.play('tap'); } catch (e) {} openInstall(openHome); };
  jnBind(openHome); farmBindHome(openHome); jnDot(); navSet('home');
  if (insArrive()) return;                                    // installed iPhone app, first open: bring the café over from Safari
  const busy = charCheck();
  if (!busy && !S.welcomed) welcome(); else if (!busy) insMaybe();   // iPhone install offer, only when nothing else is up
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
// Each quest still open gets a small Play button: one tap opens the café (or goes back to the bar mid-shift) to work on it.
function questCard(q) { const open = q.prog < q.need;
  return `<div class="card qCard"><b>${q.text}</b><span class="pill">+${q.coins}</span><div class="sub"><div class="goalbar"><i style="width:${Math.min(100, q.prog / q.need * 100)}%;background:var(--teal)"></i></div>${Math.min(q.prog, q.need)} / ${q.need} · ${q.xp} XP</div>${open ? `<button class="qPlay" data-go="play" aria-label="Play to finish: ${q.text}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>Play</button>` : ''}</div>`; }
function openQuests() {
  fillQuests();
  const st = S.stats, fav = Object.entries(st.drinks).sort((a, b) => b[1] - a[1])[0];
  openSheet(`<h2>Daily quests</h2><p class="note">Finish one and a new one takes its place. Your main missions are on the Barista Journey.</p><div class="list">${S.quests.map(questCard).join('')}</div>
    <h3>Your record</h3><div class="res"><div><b>${st.shifts}</b><span>shifts</span></div><div><b>${st.served}</b><span>drinks</span></div><div><b>${st.five}</b><span>five-star drinks</span></div>
    <div><b>${st.bestShift}</b><span>best shift points</span></div><div><b>${Math.round(st.bestArt * 100)}%</b><span>best latte art</span></div><div><b>${st.walkouts}</b><span>walkouts</span></div></div>
    ${fav ? `<p>Most made: <b>${DRINK[fav[0]].name}</b> (${fav[1]}).</p>` : ''}`, false);
}
let recTab = 'drinks', recCat = 'all';
// Drink groups in the recipe book. A drink can set cat itself; otherwise its recipe decides.
const REC_CATS = [['all', 'All'], ['espresso', 'Espresso'], ['milk', 'Milk drinks'], ['sweet', 'Sweet'], ['cold', 'Iced & cold']];
function drinkCat(d) {
  if (d.cat) return d.cat;
  if (d.cold || d.ice || d.iceCream) return 'cold';
  if (d.pumps) return 'sweet';
  if (d.milk) return 'milk';
  return 'espresso';
}
function recCatRow() {
  return `<div class="tabs recCats">${REC_CATS.map(([k, t]) => { const n = k === 'all' ? DRINKS.length : DRINKS.filter(d => drinkCat(d) === k).length;
    return n ? `<button data-rc="${k}" class="${recCat === k ? 'on' : ''}">${t} <span class="n">${n}</span></button>` : ''; }).join('')}</div>`;
}
function openRecipes() {
  if (!REC_CATS.some(([k]) => k === recCat)) recCat = 'all';
  const shown = DRINKS.filter(d => recCat === 'all' || drinkCat(d) === recCat);
  const hpSw = `<label class="pracHelp${hpOn() ? '' : ' off'}"><input type="checkbox" id="pracHelp"${hpPracOn() ? ' checked' : ''}${hpOn() ? '' : ' disabled'}><span><b>Practice with helpers</b><small>${hpOn() ? 'Your helpers do their part at their level. Practice gives them no training and you no coins.' : 'Hire a helper in the shop (Café tab) to practice with them.'}</small></span></label>`;   // build 142 (helpers.js)
  const body = recTab === 'drinks' ? `${recCatRow()}${hpSw}<div class="list">${shown.map(d => { const s = specFor(d, S.lvl, false), lock = d.lvl > S.lvl, steps = buildSteps(s);
      return `<div class="recipe" style="${lock ? 'opacity:.55' : ''}">${cupSVG(d.cup, idealDrink(s))}<div><b>${d.name}</b><p>${d.info}</p>
      <div class="spec">${steps.map((k, i) => `${i + 1}. ${STEP[k].name}: ${stepDetail({ spec: s, steps, drink: newDrink() }, k)}`).join('<br>')}</div>
      ${lock ? `<span class="pill">Unlocks at level ${d.lvl}</span>` : `<button class="chip" data-prac="${d.id}">Practice this drink</button>`}</div></div>`; }).join('')}</div>`
    : recTab === 'tech' ? technique() : gearGuide();
  openSheet(`<h2>Recipe book</h2><div class="tabs"><button data-rt="drinks" class="${recTab === 'drinks' ? 'on' : ''}">Drinks</button><button data-rt="tech" class="${recTab === 'tech' ? 'on' : ''}">Technique</button><button data-rt="gear" class="${recTab === 'gear' ? 'on' : ''}">Equipment</button></div>${body}`, false);
  document.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { recTab = b.dataset.rt; openRecipes(); });
  document.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { if (recCat !== b.dataset.rc) { recCat = b.dataset.rc; openRecipes(); } });
  { const ph = $('pracHelp'); if (ph) ph.onchange = () => { S.settings.pracHelp = ph.checked; save(); }; }
  document.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { if (G.running && !G.practice) { toast('Finish the shift first'); return; } startPractice(b.dataset.prac); });
}
function technique() {
  const T = [['Dose', 'Weigh 18 g of fresh ground coffee into a double basket. Consistent dose, consistent shot.'],
    ['Ratio', 'Espresso is about 1:2: 18 g in, 36 g out. Ristretto is 1:1, lungo about 1:3.'],
    ['Time', 'A double takes 25–30 seconds. Too fast tastes sour (grind finer). Too slow tastes bitter (grind coarser).'],
    ['Static', 'A light mist of water on the beans before grinding stops static, so grounds don\u2019t cling to the grinder and the dose stays full.'],
    ['Distribution and tamp', 'Stir out clumps with a WDT tool, level the coffee bed so water flows evenly, then tamp straight down at about 15 kg. Uneven beds cause channeling.'],
    ['Puck screen', 'A thin metal screen on top of the tamped puck spreads the water from the group evenly, so it can\u2019t dig a channel through one spot.'],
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
  const groups = ['Espresso', 'Prep', 'Milk', 'Café'].concat(featOn('farms') ? ['Farm stall'] : []);
  openSheet(`<h2>Upgrades</h2><p class="note">You have <b style="color:var(--gold)">${S.coins}</b> coins.</p>
    <div class="tabs">${groups.map(g => `<button data-sg="${g}" class="${g === shopTab ? 'on' : ''}">${g}</button>`).join('')}</div>
    <div class="list">${GEAR.filter(g => g.group === shopTab).map(g => { const t = tier(g.id), cur = g.tiers[t], nx = g.tiers[t + 1];
      const L = gaL(g.id), show = nx ? t + 1 : t;
      return `<div class="card gaCard"><button class="gaThumb" data-look="${g.id}" aria-label="See ${L[show][0]} big">${gaPic(g.id, show)}<span class="gaZoom">${nx ? 'Next' : 'Yours'} · tap to see</span></button>
        <div class="gaInfo"><b>${g.name}</b>${nx ? `<button class="buy" data-buy="${g.id}" ${S.coins < nx.cost ? 'disabled' : ''}>${nx.cost} coins</button>` : '<span class="pill">Maxed</span>'}
        <div class="sub">Now: <b style="color:var(--cream)">${L[t][0]}</b> · ${cur.name}${tierText(g.id, t) ? '. ' + tierText(g.id, t) : ''}${nx ? `<br>Next: <b style="color:var(--cream)">${L[t + 1][0]}</b> · ${nx.name}. ${tierText(g.id, t + 1)}` : ''}</div></div></div>`; }).join('')}</div>`, false);
  navSet('shop');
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
// Settings: grouped cards (Sound, Gameplay, Notifications, Privacy, Progress, Danger zone), big rows, every control works on the spot.
function openSettings() {
  const st = S.settings;
  const SI = { mode: '<path d="M4 20h16M6 16l4-9 4 6 3-4 3 7"/>', sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11"/>', learn: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>', stats: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>', save: '<path d="M12 3v12M7 10l5 5 5-5M5 20h14"/>', smart: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M9 20h6"/>', ctrl: '<path d="M5 20l4-11 6 6zM9 9l6-6 6 6-6 6"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', game: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>' };
  const ic = k => `<span class="stI"><svg viewBox="0 0 24 24" aria-hidden="true">${SI[k]}</svg></span>`;
  const hd = (k, t, x) => `<h3 class="stH">${ic(k)}<span>${t}</span>${x || ''}</h3>`;
  const sw = (id, on, label, sub) => `<label class="stRow"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="stSw" id="${id}" ${on ? 'checked' : ''}></label>`;
  const vol = (id, label, v) => `<label class="stVol"><span class="stVolT"><b>${label}</b><em>${Math.round(v * 100)}</em></span><input type="range" id="${id}" min="0" max="1" step="0.05" value="${v}" style="--p:${Math.round(v * 100)}%" aria-label="${label} volume"></label>`;
  const link = (id, go, k, t, sub) => `<button class="stLink"${id ? ` id="${id}"` : ''}${go ? ` data-go="${go}"` : ''}>${ic(k)}<span><b>${t}</b><small>${sub}</small></span><svg class="nvChev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const tre = machNew() && tier('machine') === 3;
  openSheet(`<h2>Settings</h2><p class="note stLead">Changes save on the spot.</p>
    <section class="stCard${st.muted ? ' stMuted' : ''}" id="stSound">${hd('sound', 'Sound')}
      ${sw('soundOn', !st.muted, 'Game sound', 'Same as the speaker button at the top')}
      <div class="stVols">${vol('vMusic', 'Music', st.music)}${vol('vAmb', 'Café sounds', st.amb)}${vol('vSfx', 'Machines and buttons', st.sfx)}</div></section>
    <section class="stCard">${hd('game', 'Gameplay')}
      <div class="stSub">Difficulty</div>${modePicker()}
      ${tre ? sw('smartOn', st.smartScreen !== false, 'Smart group screens', 'Each shot\u2019s weight and time on your Brevora Tre. Easy and Barista always show them.') : ''}
      <div class="stLinks">${link('tutBtn', '', 'learn', 'Replay the tutorial', 'Walk through a shift again, step by step')}${link('', 'controls', 'ctrl', 'Latte art controls', 'Tune how the pour feels')}</div></section>
    <section class="stCard">${hd('bell', 'Notifications')}${sw('remindOn', st.remind === true, 'Remind me after a day away')}
      <p class="note">${pushOk() ? 'One friendly note about your next mission or reward when you haven\u2019t played for a day. Never at night.' : insNeeded() ? 'On iPhone, add the game to your Home Screen first, then you can turn reminders on. <a href="#" id="insHow">Show me how</a>' : 'This browser can\u2019t show game reminders.'}</p></section>
    ${insSettingsHtml(hd)}
    <section class="stCard">${hd('stats', 'Privacy')}${sw('shareStats', st.shareStats === true, 'Share gameplay stats', st.shareStats === true && st.statsAuto ? 'On since you gave your email at download' : 'Helps the developer tune the game')}
      <p class="note">Your level, scores, latte art, shift results, device and rough location, shown next to your email if you gave one. Turning it off deletes what was sent. <a href="#" id="shareWhat">See what's sent</a></p></section>
    ${featSettingsHtml() ? `<section class="stCard stFeat">${featSettingsHtml()}</section>` : ''}
    <section class="stCard">${hd('save', 'Your progress')}<p class="note stTop">Move your café to another phone or browser. Export makes a code, import reads it.</p>
      <div class="pair stPair"><button class="big warm" id="expBtn">Export</button><button class="big warm" id="impBtn">Import</button></div>
      <div id="saveBox"></div></section>
    <section class="stCard stDanger">${hd('warn', 'Danger zone')}<p class="note stTop">Erases your level, coins, upgrades, barista and journey on this device. This can\u2019t be undone.</p>
      <button class="big red" id="resetBtn">Reset all progress</button></section>
    <p class="stFoot">Barista City ${typeof BC_VERSION !== 'undefined' ? BC_VERSION : ''} · <a href="#" data-go="about">About</a></p>`, false);
  navSet('more', false); resetArmed = false;
  $('soundOn').onchange = e => { st.muted = !e.target.checked; SFX.mute(st.muted); save(); updateTop(); $('stSound').classList.toggle('stMuted', st.muted); if (!st.muted) { try { SFX.play('ui'); } catch (x) {} } };
  $('remindOn').onchange = async e => { if (e.target.checked) { const ok = await pushOn(); e.target.checked = ok; if (ok) toast('Reminders are on.', 'good'); } else { await pushOff(); toast('Reminders are off.'); } };
  $('shareStats').onchange = e => { bcSetShare(e.target.checked); toast(e.target.checked ? 'Thanks! Your stats will help tune the game.' : 'Stats sharing is off. What was sent is being deleted.'); };
  $('shareWhat').onclick = e => { e.preventDefault(); bcStatsNotice(openSettings); };
  if ($('insOpen')) $('insOpen').onclick = () => openInstall(openSettings);
  if ($('insHow')) $('insHow').onclick = e => { e.preventDefault(); openInstall(openSettings); };
  $('expBtn').onclick = saveExportUI; $('impBtn').onclick = saveImportUI; featSettingsBind();
  if ($('smartOn')) $('smartOn').onchange = e => { st.smartScreen = e.target.checked; save(); if ($('dyn')) liveScene(); toast(e.target.checked ? 'Smart screens on.' : mode() === 'pro' ? 'Smart screens off. Trust your eyes.' : 'Smart screens off for Pro. Easy and Barista still show them.'); };
  bindModePicker(openSettings);
  const vol2 = (id, k) => $(id).oninput = e => { st[k] = +e.target.value; SFX.setVol(k, st[k]); save(); const pc = Math.round(st[k] * 100); e.target.style.setProperty('--p', pc + '%'); const em = e.target.parentNode.querySelector('em'); if (em) em.textContent = pc; };
  vol2('vMusic', 'music'); vol2('vAmb', 'amb'); vol2('vSfx', 'sfx');
  $('tutBtn').onclick = () => { if (G.running && !G.practice && !G.tutorial) { toast('Finish the shift first'); return; } closeSheet(); SFX.init(); startAudio(); startTutorial(); };
  $('resetBtn').onclick = () => {
    const b = $('resetBtn');
    if (!resetArmed) { resetArmed = true; b.textContent = 'Tap again to erase everything'; b.classList.add('armed'); setTimeout(() => { resetArmed = false; if (b.isConnected) { b.textContent = 'Reset all progress'; b.classList.remove('armed'); } }, 3000); return; }
    S = fresh(); jnInit(); farmInit(); campInit(); gpInit(); starInit(); save(); resetArmed = false; G.running = false; G.tutorial = false; G.guests = []; resetWorld(); renderAll(); openHome();
  };
}

// ---------------- Top bar & boot ----------------
function updateTop() {
  $('lvlNum').textContent = S.lvl; $('lvlFill').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  $('coins').textContent = fmtK(S.coins); $('rep').textContent = S.rep.toFixed(1);
  $('soundBtn').classList.toggle('off', S.settings.muted);
  topFit();
}
// 12,500 coins show as 12.5k so the top bar pills keep their size
function fmtK(n) { n = Math.round(n || 0); return n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 10000 ? (Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, '') + 'k' : String(n); }
// When the pills don't fit the phone's width (long numbers, the fame pill, a big font setting), step them down: tight, tighter, then tightest (the level ring hides; level stays on the home sign and Me).
function topFit() {
  const t = $('top'); if (!t || !t.clientWidth) return;
  const over = () => t.scrollWidth > t.clientWidth + 1;
  t.classList.remove('tight', 'tighter', 'tightest');
  for (const k of ['tight', 'tighter', 'tightest']) { if (!over()) break; t.classList.add(k); }
}
window.addEventListener('resize', () => topFit());
setInterval(topFit, 700);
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
$('menuBtn').onclick = () => { NAV.hub = true; try { SFX.play('tap'); } catch (e) {} openHome(); };
$('sheetClose').onclick = () => { if (!navBack()) closeSheet(); };
$('soundBtn').onclick = () => { S.settings.muted = !S.settings.muted; SFX.mute(S.settings.muted); save(); updateTop(); const so = $('soundOn'); if (so) { so.checked = !S.settings.muted; $('stSound').classList.toggle('stMuted', S.settings.muted); } };
$('goBtn').onclick = startShift;

fillQuests();
resetWorld();
renderAll();
openHome();
requestAnimationFrame(frame);

// Test hooks (used by automated checks)
window.__bc = { tapAt, setDrawer: k => { drawer = k; liveScene(); }, get picked() { return picked; }, get S() { return S; }, G, W, evaluate, specFor, spawnGuest, startShift, startTutorial, startPractice, tick, addXp, nextHint, dropOn, tapIt, dropTargets, nearestTarget, keyPos, serveCup, planFor, endShift, openMachine, machineAct, doHint, milkSteps, milkHint };
}
