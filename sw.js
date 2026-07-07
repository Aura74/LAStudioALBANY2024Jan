/* ============================================================
   LA-STUDIO – SERVICE WORKER
   Strikt versionerad och medvetet "fail-safe" (samma mönster
   som SpacePlanets/sw.js):

   1. NETWORK-FIRST för allt på samma origin → sidan kan ALDRIG
      fastna i en gammal cache (jfr Live Server-fällan på
      127.0.0.1:5500). Cachen används bara offline.
   2. Versionsstämplat cachenamn – bumpa VERSION vid större
      ändringar så gammalt städas bort på activate.
   3. Rensar ENDAST cachar med eget prefix – rör aldrig andra
      projekts cachar på samma origin.
   4. GET-only – rör aldrig POST (t.ex. Gemini-API:t).
   ============================================================ */

const VERSION = "lastudio-v1";

const CORE = [
  "./",
  "./index.html",
  "./style.css",
  "./main.js",
  "./chat.js",
  "./gradient.js",
  "./manifest.json",
  "./assets/icons/pwa-192.png",
  "./assets/icons/pwa-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("lastudio-") && k !== VERSION)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // rör aldrig POST (t.ex. Gemini-API)

  const url = new URL(req.url);
  if (!url.protocol.startsWith("http")) return;

  if (url.origin === location.origin) {
    // Samma origin: NETWORK-FIRST. Färskt innehåll alltid; cache = offline-reserv.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(req)
            .then(
              (m) =>
                m ||
                (req.mode === "navigate"
                  ? caches.match("./index.html")
                  : Response.error())
            )
        )
    );
  } else {
    // Extern CDN/typsnitt: stale-while-revalidate (offline visas senast sedda version).
    e.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
