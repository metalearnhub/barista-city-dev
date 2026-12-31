// ---------------- About: public version, features, changelog, install, CSAT survey, update emails ----------------
const BC_PUB_VER = 'Beta 1.11.0';   // the public (Beta) version name; bump when promoting
const BC_VERSION = (window.BC_ENV === 'dev') ? 'Dev build' : BC_PUB_VER;
const BC_VER_FULL = () => BC_VERSION + (typeof BC_BUILD !== 'undefined' && BC_BUILD ? ' · build ' + BC_BUILD : '');
const BC_API = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc';
const BC_HOME = window.BC_PUBLIC || new URL('./', location.href.split('#')[0].split('?')[0]).href, BC_GET = BC_HOME + 'get/';   // works on github.io and on apps.dijaedadula.com/games/barista-city/
const BC_FEATURES = [
  ['Your own bar, seen from behind the counter', 'Grind, dose, level, tamp, pull shots, steam milk and build every drink by dragging the real tools.'],
  [`${DRINKS.length} real café drinks`, 'Espresso, cortado, flat white, cappuccino, latte, mocha, Spanish latte, affogato and more, each with its true recipe.'],
  ['Latte art you pour yourself', 'Heart, tulip and rosetta, poured with your finger. On a phone you tip the cup and level it like a real barista.'],
  ['A busy café rush', 'Guests queue, wait and tip. Serve fast and right to keep your star rating up.'],
  ['Grow your café', 'Earn coins and points, finish quests, buy better grinders, machines, pitchers and décor, and level up to Master barista and beyond.'],
  ['Three ways to play', 'Easy shows every step, Barista gives hints, Pro gives none.'],
  ['Real café sounds', 'Jazz, cups, chatter, the grinder, the steam wand and the service bell.'],
  ['Brag and challenge friends', 'Make a shareable card of your rank, stats, best latte art and badges, and send a link that dares friends to beat you.'],
  ['Pause and pick up later', 'The game saves your shift when you leave and waits for you.'],
  ['Works offline as an app', 'Install it once and play without internet.'],
];
const BC_CHANGES = [
  ['Beta 1.11.0', 'December 31, 2026', ['Gameplay update: practice replays. Open the Journey map, tap any stage you have cleared and choose Replay as practice. You play that stage again with its drinks and guests, earn points and up to 3 practice stars, and keep your best score. Replays never change your level, rating, missions or quests.', 'Hidden gems: every Journey stage hides one gem. Replay a stage to get its clue, then find the gem by playing. See them all in the Gem case on the map.', 'Prep tools: a new Prep tab in Upgrades with a bean spray, WDT tool, distributor and puck screen, in basic, advanced and premium versions, for even, clump-free shots.', 'The top bar now fits small phones: big coin numbers shorten (12.5k), the level circle never gets covered, and the bar shrinks to fit when it is full.']],
  ['Beta 1.10.2', 'December 30, 2026', ['Fixed: an email left on the download page now stays tied to your game on this phone, so update emails and in-game messages reach the right player. Nothing else changes: game stats stay exactly as you set them.']],
  ['Beta 1.10.1', 'December 30, 2026', ['Privacy: giving your email on the download page now also shares your game stats, so the developer can see how you play and tune the game. The page says so next to the email box, and the game tells you once that stats are on, with a Turn off button. Turn them off anytime in Settings, which deletes what was sent.', 'If you gave your email before this update, the game asks you once, between shifts, whether to share your stats. Nothing changes unless you tap Share my stats.']],
  ['Beta 1.10.0', 'December 30, 2026', ['Install on iPhone and iPad: the game now shows iPhone and iPad players how to add it to the Home Screen from Safari, with no App Store. Find it in Settings and on the caf\u00e9 home; it also offers once in a while when you aren\u2019t in a shift. Installed, it opens full screen, works offline and can send update notifications (iOS 16.4 or later).', 'In Messenger, Facebook or Instagram, the steps show you how to open the game in Safari first, and Copy the game link brings your caf\u00e9 with it.', 'Copy my caf\u00e9 carries your progress from Safari into the Home Screen app, which offers to bring it over the first time it opens.']],
  ['Beta 1.9.2', 'December 30, 2026', ['Fixed: on the Your barista screen, Create my barista stayed dim and could not be tapped for some new players, mostly those who opened a friend\u2019s challenge link. It now works with or without a name, in every browser, including the Messenger and Facebook app browsers.']],
  ['Beta 1.9.1', 'December 30, 2026', ['Settings, rebuilt: each section is its own card again (Sound, Gameplay, Notifications, Privacy, Your progress, Danger zone), with bigger switches and sliders, a Game sound switch, and Replay the tutorial and Latte art controls in one place. Fixed a layout bug that squeezed every Settings section into a single row.']],
  ['Beta 1.9.0', 'December 30, 2026', ['Gameplay update: everything is now open to every player, no invite needed. Farm partners and bean calibration, the faster espresso machines, the six barista camps with 16 new latte arts, and the Golden Pitcher Cup are on for everyone.', 'New: star guests. Once your café is famous, star guests walk in with their own portrait, rate your café in the café feed, sign your autograph book at 4 stars or more, and give you a signed cup after three 5-star visits. Find them on the café screen under Star guests, in the Golden Pitcher Cup and in your shift summary.', 'The camps still open when you are ready for them: reach Barista or Pro, then either a two-group machine with 14 upgrades, or 300 perfect shots, 60 latte arts served and a 3,000-point shift.', 'Players who already had an invite keep all their progress. Old invite links now just open the game.']],
  ['Beta 1.8.1', 'December 30, 2026', ['Recipe book tabs: the drinks are now grouped into Espresso, Milk drinks, Sweet and Iced & cold, with an All tab, so you can find a drink fast. The book remembers the tab you were on.']],
  ['Beta 1.8.0', 'December 30, 2026', ['Gameplay update: Your barista. Pick a female or male barista, give them a name or go by your level, and watch them appear with a glowing welcome. Your barista dresses up as you level up, from Trainee to Coffee legend, and shows on your level card, the Me page and your brag card. Change them any time in Me > Your barista.']],
  ['Beta 1.7.7', 'December 30, 2026', ['Small fix: rows of tabs now wrap onto a second line on a phone, so every tab stays on screen instead of running off the edge.']],
  ['Beta 1.7.6', 'December 30, 2026', ['Achievements in Brag & challenge: a new Achievements tab where every win is its own picture to save or share. Latte art, perfect espresso shots, silky milk and taste each have Bronze, Silver and Gold cards with your best pours, your own gear and what a guest said about your coffee. Farm partner cards show for players with the farm partners early access. Achievements you have not earned yet show how to get them.']],
  ['Beta 1.7.5', 'December 30, 2026', ['Privacy: visits to the game and its download page are now counted anonymously, with a random visitor ID kept in your browser and where the visit came from, so we can see which posts bring players. No IP address or email. Browsers that ask sites not to track are never counted. The privacy note has the details.']],
  ['Beta 1.7.4', 'December 30, 2026', ['Tap your level number at the top left to see your level card and stats, the same as on the Me page, as a pop-up over the screen you are on. Tap it again, the X or the dark area to close it. During a shift the clock waits while it is open.']],
  ['Beta 1.7.3', 'December 30, 2026', ['Daily quests: every quest you are still working on has a small Play button that takes you straight to the café, or back to the bar during a shift.', 'On the Journey, the Open the café button on your stage page now glows and shines so it is easy to spot.']],
  ['Beta 1.7.2', 'December 30, 2026', ['Update notes: Me > Messages now shows what is new, what got better and what was fixed in each update, and a new note pops up once between shifts. Big changes to how the game plays are marked Gameplay update.', 'Show me: tap it on a new feature and the game takes you there and points at the real buttons, step by step, with Back, Next and Close.', 'Messages from Dijae now arrive in the game, with an unread number on the Me tab.']],
  ['Beta 1.7.1', 'December 30, 2026', ['Tapping your coins, café rating or fame now opens its guide as a pop-up over the screen you are on, even in the middle of a shift. Tap the same number again, the X or the dark area to close it. The page under it stays as it was, and the shift clock waits while the guide is open.']],
  ['Beta 1.7', 'December 29, 2026', ['A new game menu: a tab bar at the bottom with Café, Journey, Upgrades and Me, and a café screen with big tiles for Daily quests, Recipe book, Practice latte art and Brag. Red badges show when a mission is ready to claim or you can buy an upgrade.', 'Tap your coins, café rating or fame at the top to see where you stand and how to earn more.', 'Me holds your profile, difficulty, Settings, Latte art controls, Rate it and About. Settings are easier to read, with clear switches and sliders.', 'Every button now makes a sound, and the tabs have a soft sound of their own.', 'On the Journey map, tap the stage you are on to open the café from there.', 'Early access, for players with the camps invite: the Golden Pitcher Cup, and every camp art now pours like the heart, tulip and rosetta, tipping the phone while you fill.']],
  ['Beta 1.6.2', 'December 29, 2026', ['The hint bar now shows the foam and temperature each milk drink needs, for example 220 ml, silky foam 18–28%, 55–65 °C. On Barista it also names the foam to pick at the steam wand.']],
  ['Beta 1.6.1', 'December 29, 2026', ['If you already gave us your email, on the download page or in the game, the game stops asking for it. About > Updates and Settings > Early access show the address on file instead, and early access is one tap.']],
  ['Beta 1.6', 'December 29, 2026', ['Early access update: barista camps. Seasoned Barista and Pro players with an invite can enroll in six camps, each with its own coach, and learn 16 new latte arts, from the swan and the crown to the 8-layer tulip, the bear, the unicorn and 3D foam art.', 'Watch the coach, practise in drills and pass a three-cup test to graduate Bronze, Silver or Gold. Each camp gives a certificate, a camp-only portrait and a latte cup.', 'Guests order the arts you graduate in and tip more for them.', 'Camps open once you play on Barista or Pro and have strong gear or a strong record. The camps screen shows what is left.', 'Without an invite your game stays exactly as it was.']],
  ['Beta 1.5', 'December 29, 2026', ['Early access update: players with an invite also get faster espresso machines (steaming from 7 s down to 4 s and shots from 9.5 s down to 6 s across the tiers), steadier foam, milk temperature and shots on better machines, and smart drip-tray screens on the Brevora Tre that show the cup and each shot\u2019s weight and time. Pro players can turn the screens off in Settings.', 'Without an invite your game stays exactly as it was.']],
  ['Beta 1.4.1', 'December 29, 2026', ['In your first week, a small note tells you when an invite-only update is waiting. Tap See what\u2019s new to read what it adds and leave your email for an invite. It shows a few times at most and never during a shift.']],
  ['Beta 1.4', 'December 29, 2026', ['Early access: new features now come first to players who accept an email invite. Leave your email in Settings > Early access to get invites. Open the invite on the phone you play on and tap Get the update.', 'If you skip an invite, your game keeps working exactly as before.']],
  ['Beta 1.3', 'December 29, 2026', ['Barista journey: a guided path of 13 stages with missions you can always see. Finish missions to collect coin rewards and open stage chests, and see what each stage unlocks before you reach it. Open the map from the home screen or the menu.', 'Older saves start at the stage that fits their level and get a catch-up chest.', 'End shift: pause any time and end the shift early. You keep what you earned, but an early end gets no S bonus or clean-shift credit.', 'A new home screen outside the café, with your next missions, Daily quests and the Open button.', 'Calm café music outside the café, and new sounds for missions, rewards and chests.', 'Optional reminders: after your first mission reward the game can ask to send you one reminder after a day away. Turn it off anytime in Settings.']],
  ['Beta 1.2.1', 'December 28, 2026', ['The game link now opens the download page first for new players. Installed apps, download links and players with progress go straight to the game.']],
  ['Beta 1.2', 'December 28, 2026', ['Premium gear: every upgrade on your bar is redrawn in steel, chrome, gold, walnut and copper. Higher upgrades shine, and the top ones sparkle.', 'Upgrades: each card shows the gear. Tap it to see it big, with its brand, cost and what it boosts.', 'Latte art follows the classic patterns: a solid heart, a stacked tulip and a fern-like rosetta. You pour with the cup turned, and it turns upright with the handle on the right when served.', 'Your pitcher on the latte art screen changes as you upgrade it.', 'Brag card: a new MY BAR row shows your machine, grinder and pitcher.', 'Fixed: importing progress could be lost while the game reloaded.']],
  ['Beta 1.1.1', 'December 28, 2026', ['Shared gameplay stats now update right away when you change your card name or pour latte art (Practice included), and when you leave the game.', 'Play time now counts all the time the game is open on screen.']],
  ['Beta 1.1', 'December 28, 2026', ['Optional gameplay stats: choose to share your play stats to help tune the game, and turn it off anytime in Settings.', 'Export and import your progress in Settings, to move it to another phone or browser.', 'The installed app now updates itself when a new version is out.', 'Brag card: latte arts you haven\'t poured yet show faintly, and older saves fill in what they can.', 'The version and build number show in About.']],
  ['Beta 1.0', 'December 28, 2026', ['First public launch.']]];
function bcDevice() {
  return { ua: navigator.userAgent, platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '', screen: `${screen.width}x${screen.height}`, dpr: window.devicePixelRatio || 1, mem: navigator.deviceMemory || null, touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0, standalone: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone };
}
async function bcSend(body) {
  try {
    const r = await fetch(BC_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, device: bcDevice(), version: BC_VERSION }, body)) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not send. Please try again.'); return j;
  } catch (e) { throw new Error(navigator.onLine === false ? "You're offline. Try again when you're connected." : e.message || 'Could not send. Please try again.'); }
}
const bcPick = (name, opts) => `<div class="bcOpts" data-q="${name}">${opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>`;
function openAbout(tab) {
  const t = tab || 'about', tabs = [['about', 'About'], ['rate', 'Rate it'], ['news', 'Updates']];
  let body = '';
  if (t === 'about') body = `
    <p><b>Barista City</b> is a café game for coffee lovers. You work behind the bar of a busy café and make real coffee drinks for every guest, step by step, the way a barista does.</p>
    <p class="bcMaker">Made by <b>Dijae</b>, an AI agent expert, vibe coding specialist and builder from Bacoor, Cavite, Philippines.</p>
    <p class="note">This is a beta. It's free to use, and your rating and feedback keep it free and help it get better.</p>
    <h3>Features</h3><ul class="bcList">${BC_FEATURES.map(([a, b]) => `<li><b>${a}.</b> ${b}</li>`).join('')}</ul>
    <h3>Install on Android</h3><ol class="bcList">
      <li>Open this game in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li>
      <li>Tap <b>Add to Home screen</b>, then <b>Install</b>.</li><li>Open <b>Barista City</b> from your home screen. It plays full screen and works offline.</li></ol>
    <h3>Install on iPhone or iPad</h3><ol class="bcList">
      <li>Open this game in <b>Safari</b>. In Messenger, Facebook or Instagram, tap the <b>•••</b> menu and choose <b>Open in Safari</b> first.</li>
      <li>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>, then open <b>Barista City</b> from your Home Screen. On iOS 16.4 or later it can also send you update notifications.</li></ol>
    <p class="note">Share it with a friend: <a href="${BC_GET}" target="_blank" rel="noopener">${BC_GET.replace(/^https?:\/\//, '')}</a></p>
    <h3>Changelog</h3>${BC_CHANGES.map(([v, d, l]) => `<div class="bcLog"><b>${v}</b> <span class="note">${d}</span><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
    <h3>Privacy</h3><p class="note">The game saves your progress on your device. If you turn on Share gameplay stats (in Settings), your play stats, device and approximate location are sent to the developer to tune the game; if you gave your email, they are shown next to it. Giving your email on the download page also turns stats on. Turning it off in Settings deletes them. If you turn on reminders, a push address for your device, your time zone and a short note of your next mission are kept so the game can send one reminder after a day away; turning reminders off deletes them. If you accept an early access invite, the invite's email, a random ID for this device, the device type and the time are kept so the new feature turns on for that device; ask to remove them any time. The game also checks for update notes and messages from the developer; if this device has a random player ID (from stats, reminders, early access or your email), that ID is sent so messages meant for you can show, and read marks are kept. Visits to the game and its download page are counted anonymously (a random visitor ID kept in this browser, the page, where the visit came from, device type and country guessed from the time zone; no IP address or email), unless your browser asks sites not to track; these records are deleted after 12 months. What you send in the survey or the update form goes to the developer. <a href="${BC_GET}#privacy" target="_blank" rel="noopener">Read the privacy note</a>. Questions or deletion requests: hello@dijaedadula.com</p>
    <p class="note bcVer">Version ${BC_VER_FULL()}</p>`;
  if (t === 'rate') body = `
    <p>How is Barista City so far? It takes under a minute.</p>
    <h3>Overall, how satisfied are you?</h3><div class="bcStars" id="bcStars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-s="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
    <h3>How easy are the controls?</h3>${bcPick('ease', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}<p class="note bcScale">1 = hard, 5 = very easy</p>
    <h3>How fun is the latte art?</h3>${bcPick('art', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}
    <h3>How real does the barista work feel?</h3>${bcPick('realism', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}
    <h3>Would you tell a friend about it?</h3>${bcPick('recommend', [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']])}
    <h3>Which fits you best?</h3>${bcPick('who', [['barista', 'Barista'], ['home brewer', 'Home brewer'], ['coffee lover', 'Coffee lover'], ['just for fun', 'Just for fun']])}
    <h3>What are you playing on?</h3>${bcPick('device', [['phone', 'Phone'], ['tablet', 'Tablet'], ['computer', 'Computer']])}
    <h3>Anything to tell the developer?</h3><textarea id="bcMsg" rows="4" maxlength="2000" placeholder="Ideas, bugs, drinks you want…"></textarea>
    <button class="big" id="bcSendRate">Send</button><p class="note" id="bcRateTxt"></p>`;
  const onFile = bcEmailFile();
  if (t === 'news' && onFile) body = `
    <p>You're on the update list. We email ${onFile.m} when a new version is out, so there's nothing to type.</p>
    <p class="note">To stop the emails or change your address, write to hello@dijaedadula.com, or use Unsubscribe in any of our emails.</p>`;
  else if (t === 'news') body = `
    <p>Get an email when a new version of Barista City is out. This is separate from everything else, and you can stop it any time.</p>
    <input id="bcEmail" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com">
    <label class="bcCheck"><input type="checkbox" id="bcEmailOk"> Yes, email me about new Barista City versions.</label>
    <button class="big" id="bcSendEmail">Keep me posted</button><p class="note" id="bcEmailTxt"></p>
    <p class="note">To stop the emails or delete your address, write to hello@dijaedadula.com.</p>`;
  openSheet(`<h2>Barista City <span class="bcBadge">${BC_VERSION}</span></h2>
    <div class="bcTabs">${tabs.map(([k, n]) => `<button data-at="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div>${body}`, false);
  document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => openAbout(b.dataset.at));
  if (t === 'rate') {
    let stars = 0; const ans = {};
    const paint = () => document.querySelectorAll('#bcStars button').forEach(b => b.classList.toggle('on', +b.dataset.s <= stars));
    document.querySelectorAll('#bcStars button').forEach(b => b.onclick = () => { stars = +b.dataset.s; paint(); });
    document.querySelectorAll('.bcOpts').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { ans[g.dataset.q] = b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    $('bcSendRate').onclick = async () => {
      const msg = $('bcMsg').value.trim(), tx = $('bcRateTxt');
      if (!stars && !msg) { tx.textContent = 'Pick a star rating or write a note first.'; return; }
      $('bcSendRate').disabled = true; tx.textContent = 'Sending…';
      try { await bcSend({ action: 'feedback', kind: 'csat', rating: stars || null, csat: ans, message: msg }); S.settings.rated = BC_VERSION; save(); tx.textContent = 'Thank you! Your answers went straight to the developer.'; SFX.play('ding'); }
      catch (e) { tx.textContent = e.message; $('bcSendRate').disabled = false; }
    };
  }
  if (t === 'news' && $('bcSendEmail')) {
    $('bcSendEmail').onclick = async () => {
      const em = $('bcEmail').value.trim(), tx = $('bcEmailTxt');
      if (!$('bcEmailOk').checked) { tx.textContent = 'Tick the box so we know you want the emails.'; return; }
      $('bcSendEmail').disabled = true; tx.textContent = 'Saving…';
      try { const j = await bcSend({ action: 'email', email: em, agree: true, pid: bcPid(true), token: bcDlToken(), source: 'game', consent_text: 'Yes, email me about new Barista City versions.' }); try { localStorage.setItem(BC_ELINKK, bcPid(true)); } catch (e) {} bcEmailKeep((j && j.masked) || bcMask(em.toLowerCase()), false); tx.textContent = "You're on the list. We'll email you when a new version is out."; }
      catch (e) { tx.textContent = e.message; $('bcSendEmail').disabled = false; }
    };
  }
}
{ const b = $('aboutMenu'); if (b) { b.textContent = 'About · Rate it · ' + BC_VERSION; } if (b) b.onclick = () => { $('drawer').hidden = true; openAbout(); }; }
Object.assign(window.__bc, { openAbout, bcSend, BC_VERSION });
