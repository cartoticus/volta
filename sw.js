/* VOLTA service worker.
   Everything the app needs is cached together under one versioned name, so the page, its
   scripts and its modules always come from the same release.

   cartoticus.github.io is shared with AEGIS, and browsers share cache storage across it:
     - this worker only ever deletes caches whose name starts with "volta-";
     - AEGIS deletes every cache but its own when it updates, so the page asks this worker
       to refill the cache on each online visit ("ensure" below). */
const CACHE = 'volta-v0.20.0';
const SHELL = ['./', './css/app.css', './js/app.mjs', './js/arc.mjs', './js/tools.mjs', './js/bench.mjs', './js/ui.mjs',
  './js/numeric.mjs', './js/circuit.mjs', './js/car-circuits.mjs', './js/board.mjs', './js/labs.mjs', './js/lab-view.mjs', './js/meter-view.mjs', './js/figures.mjs', './js/theory-figures.mjs', './js/build-figures.mjs', './js/solder.mjs', './js/solder-art.mjs', './js/solder-view.mjs', './js/repair-board.mjs', './js/repair-figures.mjs', './js/scope.mjs', './js/house.mjs', './js/supply.mjs', './js/ac-view.mjs', './js/ac-figures.mjs', './js/master.mjs', './js/master-view.mjs', './js/master-figures.mjs', './js/equipment.mjs', './js/equipment-view.mjs', './js/equipment-figures.mjs', './js/cctv.mjs', './js/cctv-art.mjs', './js/cctv-view.mjs', './js/mech.mjs', './js/mech-art.mjs', './js/mech-view.mjs', './js/service.mjs', './js/service-art.mjs', './js/engine-art.mjs', './js/chassis-art.mjs', './js/power-art.mjs', './js/power-jobs.mjs', './js/chassis-jobs.mjs', './js/engine-jobs.mjs', './js/service-view.mjs', './js/service-figures.mjs', './js/breadboard.mjs', './js/bread-art.mjs', './js/bread-view.mjs', './js/version.mjs', './js/editions.mjs', './js/focus.mjs', './js/tracks.mjs', './js/kit-view.mjs', './arc/engine/arc-core.mjs', './arc/engine/arc-fsrs6.mjs',
  './modules/index.json', './data/glossary.json', './data/governance.json', './data/meter.json', './data/kit.json', './data/editions.json', './docs/sources-registry.json', './manifest.webmanifest', './icons/icon.svg'];

async function fill() {
  const cache = await caches.open(CACHE);
  const need = async url => { if (!await cache.match(url)) await cache.add(new Request(url, { cache: 'reload' })); };
  await Promise.all(SHELL.map(need));
  const { modules } = await (await cache.match('./modules/index.json')).json();
  await Promise.all(modules.map(m => need('./modules/' + m.file)));
}

self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('volta-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'ensure') e.waitUntil(fill().catch(() => {})); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = e.request.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
    const key = page ? './' : e.request;
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch { return new Response('Offline, and this file has not been saved yet.', { status: 503, headers: { 'Content-Type': 'text/plain' } }); }
  })());
});
