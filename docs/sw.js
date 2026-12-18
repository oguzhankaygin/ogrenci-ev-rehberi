const UYGULAMA = 'ogrenci-ev-rehberi-';
const ONBELLEK = 'ogrenci-ev-rehberi-v4';
const DOSYALAR = [
  './index.html', './stil.css', './app.js', './manifest.webmanifest', './sw.js',
  './ikon.svg', './ikon-192.png', './ikon-512.png',
  './lib/ilan.js', './lib/uyum.js', './lib/gider.js', './lib/claude.js', './lib/maliyet.js', './lib/butce-aktar.js',
];
const kapsam = self.registration.scope;
const giris = new URL('./index.html', kapsam).href;
const varliklar = new Set(DOSYALAR.map(dosya => new URL(dosya, kapsam).href));

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(ONBELLEK).then(onbellek => onbellek.addAll(DOSYALAR)));
});
self.addEventListener('activate', olay => {
  olay.waitUntil(caches.keys().then(adlar => Promise.all(adlar
    .filter(ad => ad.startsWith(UYGULAMA) && ad !== ONBELLEK)
    .map(ad => caches.delete(ad)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', olay => {
  const { request } = olay;
  if (request.method !== 'GET') return;
  const adres = new URL(request.url);
  const sayfa = request.mode === 'navigate' && [kapsam, giris].includes(adres.origin + adres.pathname);
  const hedef = sayfa ? giris : adres.href;
  if (!varliklar.has(hedef)) return;
  olay.respondWith(caches.open(ONBELLEK).then(onbellek => onbellek.match(hedef)).then(yanit => yanit ?? fetch(hedef)));
});
