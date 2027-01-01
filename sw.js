// 班表速查 offline cache: keeps the page, icons, fonts and map/weather-icon libraries on the device,
// so the page still opens on roaming or without signal. Roster data stays in the page's own storage;
// roster, flight status and weather requests always go to the network and are never cached here.
const CACHE = 'roster-v21';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const keep = (req, res) => caches.open(CACHE).then(c => c.put(req, res));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // the page and its icons: try the network first so updates show up, fall back to the copy on the device
    e.respondWith(fetch(req)
      .then(res => { if (res.ok) keep(req, res.clone()); return res; })
      .catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  if (/^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) {
    // versioned libraries, fonts and weather icons: use the stored copy first
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') keep(req, res.clone());
      return res;
    })));
  }
});
