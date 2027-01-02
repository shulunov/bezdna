// При каждой публикации увеличивать VERSION, иначе телефоны останутся на старой версии.
const VERSION = 'bezdna-7';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  ...['main', 'bosses', 'story', 'config', 'data', 'help', 'hero', 'map', 'net', 'render', 'sim', 'sprites', 'tap', 'tree', 'ui'].map((f) => `js/${f}.js`)];
// Соединение с GitHub в некоторых сетях часто обрывается, поэтому каждый файл пробуем несколько раз.
async function save(cache, file, tries = 6) {
  try {
    const r = await fetch(new Request(file, { cache: 'reload', signal: AbortSignal.timeout(8000) }));
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    await cache.put(file, r);
  } catch (e) {
    if (tries <= 1) throw e;
    await new Promise((ok) => setTimeout(ok, 700));
    await save(cache, file, tries - 1);
  }
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FILES.map((f) => save(c, f)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Кэш общий для всех сайтов этого адреса (там же трекер тренировок), чужое не трогаем.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bezdna-') && k !== VERSION).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
