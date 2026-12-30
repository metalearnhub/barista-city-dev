/* Barista City visit counter (download page, game, Apps hub). Anonymous and first party: a random visitor id kept in this
   browser, the page, the step (view, got a link, opened, downloaded, gave email, played a shift), where the visit came from
   (utm tags or the referring site), language, time zone and a touch flag. No IP, cookies, fingerprinting or email; the server
   keeps only labels (phone, tablet or computer, system, country from the time zone). Nothing is sent when the browser asks
   sites not to track (Global Privacy Control or Do Not Track). Usage: <script src=".../track.js" data-page="get|game|hub" defer>
   and window.bcTrack('start' | 'open' | 'download' | 'email' | 'shift'). */
(function () {
  'use strict';
  var API = 'https://qbubwemdvwflxvxwesrl.supabase.co/functions/v1/bc-track';
  var me = document.currentScript, PAGE = (me && me.getAttribute('data-page')) || 'game';
  var ONCE = { start: 1, open: 1, download: 1, email: 1, shift: 1 };
  var ls = null; try { ls = window.localStorage; ls.getItem('x'); } catch (e) { ls = null; }
  var get = function (k) { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
  var set = function (k, v) { try { if (ls) { if (v == null) ls.removeItem(k); else ls.setItem(k, v); } } catch (e) {} };
  function off() { var n = navigator; return n.globalPrivacyControl === true || n.doNotTrack === '1' || n.doNotTrack === 'yes' || window.doNotTrack === '1'; }
  function env() {
    var h = location.hostname, p = location.pathname;
    if (/(^|\.)dijaedadula\.com$/.test(h)) return 'beta';
    if (h === 'metalearnhub.github.io' && /^\/barista-city-dev\//.test(p)) return 'dev';
    return 'test';
  }
  function vid() {
    var v = get('bc-vid');
    if (!v || !/^v-[a-f0-9]{16,32}$/.test(v)) {
      var r = ''; try { r = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(10)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); } catch (e) {}
      if (r.length < 20) { r = ''; for (var i = 0; i < 20; i++) r += Math.floor(Math.random() * 16).toString(16); }
      v = 'v-' + r; set('bc-vid', v);
    }
    return v;
  }
  // where this visit came from: utm tags on the address, else the site that linked here (only if it's another site)
  function source() {
    var q, o = {}; try { q = new URLSearchParams(location.search); } catch (e) { return o; }
    [['source', 'us'], ['medium', 'um'], ['campaign', 'uc']].forEach(function (k) { var v = q.get('utm_' + k[0]); if (v) o[k[1]] = v.slice(0, 60); });
    if (q.get('c')) o.ch = 1;   // a friend's challenge link
    try { if (document.referrer) { var h = new URL(document.referrer).hostname; if (h && h !== location.hostname) o.ref = h; } } catch (e) {}
    // the game sends a first visit to the download page; it keeps the original referrer here for the next page
    var kept = get('bc-src0'); if (kept) { set('bc-src0', null); if (!o.ref && !o.us) { try { var k0 = JSON.parse(kept); if (k0 && k0.ref && Date.now() - (k0.t || 0) < 6e5) o.ref = String(k0.ref).slice(0, 120); } catch (e) {} } }
    return o;
  }
  function send(ev) {
    if (off()) return;
    ev = ev || 'view';
    if (ONCE[ev]) { if (get('bc-tk-' + ev)) return; set('bc-tk-' + ev, '1'); }
    var b = { vid: vid(), env: env(), page: PAGE, ev: ev, lang: (navigator.language || '').slice(0, 12), t: (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) ? 1 : 0 };
    try { b.tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    if (ev === 'view') { var s = source(); for (var k in s) b[k] = s[k]; }
    var body = JSON.stringify(b);
    try { if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
    try { fetch(API, { method: 'POST', body: body, keepalive: true, mode: 'cors', headers: { 'Content-Type': 'text/plain' } }).catch(function () {}); } catch (e) {}
  }
  window.bcTrack = function (ev, page) { if (page) PAGE = page; send(ev); };
  if (!window.bcGate) send('view');   // skip when the download gate is sending a first visit to the download page
})();
