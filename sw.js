/* ============================================================
   Service Worker — офлайн-доступ до курсу
   • оболонка курсу кешується одразу;
   • лекції — після першого перегляду (мережа → кеш);
   • Tailwind CDN і Google Fonts — «кеш, потім оновлення».
   Змініть VERSION після оновлення файлів сайту.
   ============================================================ */
const VERSION = "tzi-202612171657";
const SHELL = VERSION + "-shell";
const RUNTIME = VERSION + "-runtime";
const SHELL_FILES = [
  "./",
  "index.html",
  "assets/css/style.min.css",
  "assets/js/data.min.js",
  "assets/js/fx.min.js",
  "assets/js/app.min.js",
  "assets/js/search.min.js",
  "assets/js/trainer.min.js",
  "assets/js/conspect.min.js",
  "assets/js/quests.min.js",
  "assets/js/map.min.js",
  "assets/js/glossary.min.js",
  "assets/js/cert.min.js",
  "assets/js/tour.min.js",
  "assets/content/outline.js",
  "assets/js/lecture-kit.min.js",
  "assets/lecture/fx.min.css",
  "assets/lecture/fx.min.js",
  "assets/lecture/scenes.min.css",
  "assets/lecture/scenes.min.js",
  "assets/lecture/reader.min.css",
  "assets/lecture/reader.min.js",
  "assets/lecture/studio.min.css",
  "assets/lecture/studio.min.js",
  "assets/lecture/crypto.min.js",
  "assets/fonts/fonts.css",
  "assets/fonts/inter-cyrillic-wght-normal.woff2",
  "assets/fonts/inter-latin-wght-normal.woff2",
  "assets/fonts/jetbrains-mono-latin-wght-normal.woff2",
  "assets/fonts/jetbrains-mono-cyrillic-wght-normal.woff2",
  "assets/img/icon.svg",
  "assets/img/icon-192.png",
  "manifest.webmanifest"
];
const CDN = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//; // зовнішніх залежностей більше немає; лишено для старих копій

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Зовнішні бібліотеки та шрифти: віддаємо з кешу, оновлюємо у фоні
  if (CDN.test(req.url)) {
    e.respondWith(
      caches.open(RUNTIME).then((cache) =>
        cache.match(req).then((hit) => {
          const net = fetch(req).then((res) => { if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || net;
        })
      )
    );
    return;
  }
  if (url.origin !== location.origin) return;

  // Сторінки та код: спочатку мережа (щоб бачити оновлення), без мережі — кеш
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(RUNTIME).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === "navigate" && req.destination === "document" ? caches.match("index.html") : Response.error())))
  );
});
