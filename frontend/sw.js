// ============================================================
// DREKS AI - Service Worker "transparent"
// ============================================================
// Stratégie : network-first pour tout, sauf offline (fallback cache).
// Comme ça, un simple swipe-to-refresh recharge la nouvelle version.

const CACHE = "dreks-v11";

const ASSETS = [
  "/",
  "/style.css",
  "/app.js",
  "/manifest.json",
  "/assets/logo.jpg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png"
];

// INSTALL : pré-cache une seule fois pour être utilisable hors-ligne.
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {})
  );
});

// ACTIVATE : nettoie les anciens caches.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// FETCH : network-first pour tout, sauf API.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Ne jamais mettre en cache les appels API.
  if (url.pathname.startsWith("/api/")) return;

  // On ne gère que les GET.
  if (e.request.method !== "GET") return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Met à jour le cache silencieusement pour le prochain offline.
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => {
        // Offline : on sort ce qu'on a.
        return caches.match(e.request).then((cached) => {
          if (cached) return cached;
          // Fallback pour les navigations.
          if (e.request.mode === "navigate") return caches.match("/");
          return new Response("", { status: 404 });
        });
      })
  );
});
