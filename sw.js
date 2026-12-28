// Barista City offline support. Bump VERSION on every release.
const PREFIX = 'bc-dev-';
const VERSION = PREFIX + 'v66';
const FILES = [
  './', 'index.html', 'style.css', 'data.js', 'audio.js', 'game.js', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png',
  "audio/cafe.mp3",  "audio/chime.mp3",  "audio/clank.mp3",  "audio/clap.mp3",  "audio/click.mp3",  "audio/coin.mp3",  "audio/coins.mp3",  "audio/cup1.mp3",  "audio/cup2.mp3",  "audio/cup3.mp3",  "audio/cup4.mp3",  "audio/ding.mp3",  "audio/door.mp3",  "audio/doorclose.mp3",  "audio/glass1.mp3",  "audio/glass2.mp3",  "audio/grind.mp3",  "audio/jazz.mp3",  "audio/knock.mp3",  "audio/pour.mp3",  "audio/pump.mp3",  "audio/register.mp3",  "audio/steam.mp3",  "audio/tap.mp3",  "audio/water.mp3",  "audio/street.mp3",  "audio/citymusic.mp3",  "audio/mission.mp3",  "audio/jingle.mp3",  "audio/coinpour.mp3",  "audio/fanfare.mp3",  "audio/popper.mp3",  "audio/unlock.mp3",  "audio/pop.mp3",  "audio/swoosh.mp3",
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Online: fetch fresh and keep a copy. Offline: serve the saved copy.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  e.respondWith(
    (same ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res && res.status === 200 && (same || /(gstatic|googleapis)\.com$/.test(url.hostname))) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
// "We miss you" reminders: show the notification, and open (or focus) the game when it's tapped.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Barista City', url = d.url || self.registration.scope;
  e.waitUntil(self.registration.showNotification(title, { body: d.body || 'Your café is waiting for you.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'bc-miss', renotify: false, data: { url } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
  }));
});
