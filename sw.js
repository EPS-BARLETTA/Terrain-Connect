'use strict';
// Hors ligne : TerrainConnect et les fiches élèves restent disponibles sans internet une fois ouverts.
// Avec internet, la version la plus récente est toujours prise (et gardée pour la prochaine fois).
const CACHE = 'terrain-connect-10';
const FILES = ['./', 'index.html', 'group.html', 'marque.html', 'observe.html', 'app.js', 'carnet-bridge.js', 'fiche.js', 'carnet-eleve.js', 'group-form.js', 'group.js',
  'obs-form.js', 'observe.js', 'marque.js', 'style.css', 'lib/qrcode.js', 'lib/jsQR.js', 'icon.svg', 'manifest.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('terrain-connect-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Réseau d'abord (4 s au plus, pour un wifi de gymnase lent), sinon la copie gardée.
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()).catch(() => {}); return res; });
    const late = new Promise(r => setTimeout(r, 4000));
    try {
      const res = await Promise.race([net, late]);
      if (res) return res;
    } catch {}
    const kept = await cache.match(req, {ignoreSearch: true}) || (req.mode === 'navigate' ? await cache.match(url.pathname.endsWith('/') ? './' : url.pathname.split('/').pop(), {ignoreSearch: true}) : null);
    return kept || net;
  })());
});
