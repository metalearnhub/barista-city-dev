// ---------------- Install on iPhone / iPad (Safari > Share > Add to Home Screen, no App Store) ----------------
// Dijae's ask (Dec 30): when the game sees an iPhone player who hasn't installed it, show the steps in Settings,
// make sure every such player sees it, and offer it only when they are not playing. Hidden once installed.
// Players inside Messenger / Facebook / Instagram etc. are told to open the game in Safari first.
// Dev preview: ?ios=1 (Safari), ?ios=fb (Messenger browser), ?ios=chrome, ?ios=app (installed app, first open).
const INS_K = 'barista-city-ios-offer', INS_ARRIVED_K = 'barista-city-ios-arrived', INS_SNOOZE = 2 * 864e5;
function insForce() { try { return window.BC_ENV === 'dev' ? new URLSearchParams(location.search).get('ios') : null; } catch (e) { return null; } }
function insIos() { if (insForce()) return true; const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1); }
function insApp() {
  const f = insForce(); if (f) return f === 'app';
  return !!navigator.standalone || !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
}
const INS_INAPP = [[/FBAN\/Messenger|MessengerForiOS|Messenger/, 'Messenger'], [/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'], [/LinkedInApp/, 'LinkedIn'], [/TikTok|musical_ly|BytedanceWebview/, 'TikTok'], [/Line\//, 'LINE'], [/MicroMessenger/, 'WeChat'], [/Snapchat/, 'Snapchat'], [/Twitter/, 'X'], [/GSA\//, 'the Google app']];
// 'inapp' (an app's own browser), 'other' (Chrome, Firefox, Edge on iPhone) or 'safari'
function insWhere() {
  const f = insForce(); if (f === 'fb') return 'inapp'; if (f === 'chrome') return 'other'; if (f) return 'safari';
  const u = navigator.userAgent || '';
  if (INS_INAPP.some(([re]) => re.test(u))) return 'inapp';
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/.test(u)) return 'other';
  return 'safari';
}
function insAppName() { if (insForce() === 'fb') return 'Messenger'; const u = navigator.userAgent || '', hit = INS_INAPP.find(([re]) => re.test(u)); return hit ? hit[1] : 'this app'; }
function insIosVer() { const m = (navigator.userAgent || '').match(/OS (\d+)[_.](\d+)/); return m ? +m[1] + +m[2] / 100 : 0; }   // 0 = can't tell (iPad desktop mode)
function insNeeded() { return insIos() && !insApp(); }
const INS_SVG = {
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  dots: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'
};
const insIc = k => `<svg class="insIc ${k}" viewBox="0 0 24 24" aria-hidden="true">${INS_SVG[k]}</svg>`;
// The game's own address, without the query, so a copied link opens the same game in Safari.
function insBase() { return location.href.split('#')[0].split('?')[0]; }
async function insCopy(txt, msgId, ok) {
  const m = $(msgId);
  try { await navigator.clipboard.writeText(txt); if (m) m.textContent = ok; try { SFX.play('ding'); } catch (e) {} }
  catch (e) { if (m) { m.innerHTML = 'Press and hold to copy:'; const t = document.createElement('textarea'); t.className = 'insCode'; t.readOnly = true; t.rows = 3; t.value = txt; m.appendChild(t); t.select(); } }
}
function insHasCafe() { return typeof mvHasOwn === 'function' && mvHasOwn(); }

// The guide. back = what Got it returns to (Settings reopens Settings).
function openInstall(back) {
  const where = insWhere(), cafe = insHasCafe(), v = insIosVer(), ipad = /iPad/.test(navigator.userAgent || '') || (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);
  const step = (n, ic, html) => `<li><span class="insN">${n}</span><span class="insT">${html}</span>${ic ? insIc(ic) : ''}</li>`;
  const safariSteps = (from) => `<ol class="insSteps">
      ${step(from, 'share', `Tap the <b>Share</b> button ${ipad ? 'at the top of the screen' : 'at the bottom of the screen'}.`)}
      ${step(from + 1, 'add', 'Scroll down and tap <b>Add to Home Screen</b>.')}
      ${step(from + 2, '', 'Tap <b>Add</b> at the top right.')}
      ${step(from + 3, 'phone', 'Open <b>Barista City</b> from your Home Screen.')}</ol>`;
  let body = '';
  if (where === 'inapp') body = `
    <div class="insBox"><b>First, open the game in Safari.</b> You're in ${insAppName()}'s own browser, and it can't add games to your Home Screen.</div>
    <ol class="insSteps">
      ${step(1, 'dots', 'Tap the <b>•••</b> menu at the top or bottom corner of the screen.')}
      ${step(2, 'compass', 'Tap <b>Open in Safari</b>. It may say <b>Open in browser</b>.')}</ol>
    <p class="note">No such menu? Copy the game link and paste it into Safari.${cafe ? ' The link carries your café, so your progress comes along.' : ''}</p>
    <button class="big warm" id="insLink">Copy the game link</button><p class="note insMsg" id="insLinkMsg"></p>
    <h3 class="insH">Then, in Safari</h3>${safariSteps(3)}`;
  else if (where === 'other') body = `
    <div class="insBox"><b>Safari works best for this.</b> Copy the game link, then paste it into Safari.${cafe ? ' The link carries your café, so your progress comes along.' : ''}</div>
    <button class="big warm" id="insLink">Copy the game link</button><p class="note insMsg" id="insLinkMsg"></p>
    <h3 class="insH">Then, in Safari</h3>${safariSteps(1)}`;
  else body = `${cafe ? `<div class="insBox"><b>Bring your café along.</b> The Home Screen app can start with a save of its own. Tap <b>Copy my café</b> first. When the app opens, it offers to bring your café over.</div>
    <button class="big warm" id="insCafe">Copy my café</button><p class="note insMsg" id="insCafeMsg"></p>` : ''}${safariSteps(1)}`;
  openSheet(`<div class="ftCard insCard"><span class="ftK">INSTALL ON ${ipad ? 'IPAD' : 'IPHONE'}</span><h2>Put Barista City on your Home Screen</h2>
    <p class="note">Free, with no App Store. It opens full screen like an app, works offline, and can send you update notifications.</p>
    ${body}
    ${v && v < 16.04 ? '<p class="note">Notifications need iOS 16.4 or later. The game still installs and plays on this iPhone.</p>' : ''}
    <button class="big" id="insDone">Got it</button></div>`, false);
  const linkFor = async () => cafe ? insBase() + '#bcmove=' + await mvPack() : insBase();
  if ($('insLink')) $('insLink').onclick = async () => insCopy(await linkFor(), 'insLinkMsg', 'Copied. Open Safari, tap the address bar, paste it and go.');
  if ($('insCafe')) $('insCafe').onclick = async () => insCopy(await mvPack(), 'insCafeMsg', 'Copied. Now add the game to your Home Screen.');
  $('insDone').onclick = () => { try { SFX.play('pop'); } catch (e) {} if (back) back(); else closeSheet(); };
}

// The offer: only on the café home (never in a shift, the tutorial or over another pop-up), once per visit, and again 2 days after Not now.
function insOfferDue() {
  if (!insNeeded() || typeof S === 'undefined' || !S.welcomed || !S.char) return false;
  if (navRunning() || G.tutorial) return false;
  if (typeof bcBreakFree === 'function' && !bcBreakFree()) return false;     // one offer card per break (telemetry.js)
  let t = 0; try { t = +JSON.parse(localStorage.getItem(INS_K) || '{}').t || 0; } catch (e) {}
  return insForce() ? true : Date.now() - t > INS_SNOOZE;
}
function insQuiet() {   // the home sheet is showing and nothing sits on top of it
  const vis = id => { const e = $(id); return e && !e.hidden && e.style.display !== 'none'; };
  return !$('sheet').hidden && !!($('openBtn') || $('resumeBtn')) && !vis('chOv') && !vis('mvDev') && !vis('inPop') && !vis('tour') && !vis('jnFx');
}
// Waits for a quiet moment on the café home: on a fresh open it lets the update notes and messages pop up first (about 3 s after load).
const INS_T0 = Date.now();
function insMaybe() {
  if (insMaybe.done || insMaybe.wait || !insOfferDue()) return;
  let tries = 0;
  const tick = () => {
    insMaybe.wait = null;
    if (insMaybe.done || !insOfferDue()) return;
    if (!$('openBtn') && !$('resumeBtn')) return;                               // left the café home: the next visit tries again
    if (Date.now() - INS_T0 < 7000 || !insQuiet()) { if (++tries < 40) insMaybe.wait = setTimeout(tick, 1500); return; }
    insShow();
  };
  insMaybe.wait = setTimeout(tick, Date.now() - INS_T0 < 7000 ? 7000 - (Date.now() - INS_T0) : 1200);
}
function insShow() {
  insMaybe.done = true;
  try { bcBreakTake(); } catch (e) {}
  try { const o = JSON.parse(localStorage.getItem(INS_K) || '{}'); localStorage.setItem(INS_K, JSON.stringify({ t: Date.now(), n: (o.n || 0) + 1 })); } catch (e) {}
  const inapp = insWhere() !== 'safari';
  const el = jnFx(`<span class="jnIc huge insBig">${insIc('add')}</span>
    <h2>Add Barista City to your Home Screen</h2>
    <p>${inapp ? 'Open the game in Safari, then add it to your Home Screen. It takes a few taps and no App Store.' : 'It takes three taps in Safari, with no App Store.'}</p>
    <p class="note">It opens full screen like an app, works offline, and can send you update notifications.</p>
    <button class="big" id="insYes">Show me how</button><button class="big warm" id="insNo">Not now</button>`);
  el.querySelector('.jnRay').remove();
  $('insYes').onclick = () => { try { SFX.play('pop'); } catch (e) {} jnFxClose(); openInstall(openHome); };
  $('insNo').onclick = () => { try { SFX.play('pop'); } catch (e) {} jnFxClose(); toast('You can find the steps in Settings any time.'); };
}

// First open of the installed app with an empty café: offer to bring the café over from Safari.
function insArrive() {
  if (!insIos() || !insApp() || insHasCafe()) return false;
  try { if (localStorage.getItem(INS_ARRIVED_K)) return false; } catch (e) {}
  const done = () => { try { localStorage.setItem(INS_ARRIVED_K, '1'); } catch (e) {} };
  openSheet(`<div class="ftCard insCard"><span class="ftK">WELCOME TO THE APP</span><h2>Played in Safari before?</h2>
    <p class="note">If you tapped <b>Copy my café</b> in Safari, paste it here and your café comes with you. New here? Start fresh.</p>
    <textarea id="insIn" class="insCode" rows="3" placeholder="Your café code"></textarea>
    <div class="pair"><button class="big warm" id="insPaste">Paste</button><button class="big" id="insUse">Bring my café</button></div>
    <p class="note insMsg" id="insInMsg"></p>
    <button class="ftLater" id="insFresh">Start fresh</button></div>`, true);
  $('insPaste').onclick = async () => { try { $('insIn').value = await navigator.clipboard.readText(); } catch (e) { $('insInMsg').textContent = 'Press and hold the box, then tap Paste.'; } };
  $('insUse').onclick = async () => {
    const j = await mvUnpack($('insIn').value);
    if (!j) { $('insInMsg').textContent = "That doesn't look like a café code. Go back to Safari and tap Copy my café again."; return; }
    done(); window.__bcHold = true;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(j.s)); localStorage.removeItem(SHIFT_KEY); sessionStorage.setItem('bc-ins-in', '1'); } catch (e) {}
    location.reload();
  };
  $('insFresh').onclick = () => { done(); closeSheet(); openHome(); };
  return true;
}
try { if (sessionStorage.getItem('bc-ins-in')) { sessionStorage.removeItem('bc-ins-in'); setTimeout(() => toast('Your café came with you. Enjoy the app!', 'good'), 900); } } catch (e) {}
// Settings: the install card, only while it isn't installed.
function insSettingsHtml(hd) {
  if (!insNeeded()) return '';
  const where = insWhere();
  return `<section class="stCard stIns" id="stIns">${hd('phone', 'Install on ' + (/iPad/.test(navigator.userAgent || '') ? 'iPad' : 'iPhone'))}
    <p class="note stTop">${where === 'inapp' ? `You're in ${insAppName()}'s browser. Open the game in Safari first, then add it to your Home Screen.` : where === 'other' ? 'Open the game in Safari, then add it to your Home Screen.' : 'Add the game to your Home Screen from Safari: no App Store, full screen, works offline.'} Installing also lets the game send you update notifications.</p>
    <button class="big" id="insOpen">Show me how</button></section>`;
}
// test hooks are added in pause.js (window.__bc is made later, in sheets.js)
