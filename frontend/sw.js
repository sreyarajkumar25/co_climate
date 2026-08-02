// Co-Climate PWA service worker
// Handles installability, offline app-shell loading, and network-first updates.

const CACHE_NAME = "co-climate-shell-v2";
const APP_SHELL = [
  "/",
  "/index.html",
  "/login.html",
  "/css/style.css",
  "/js/app.js",
  "/js/auth.js",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") {
    return;
  }

  const isExternal = url.origin !== self.location.origin;
  const isApi =
    url.pathname.startsWith("/api/") ||
    url.hostname.includes("nominatim.openstreetmap.org") ||
    url.hostname.includes("api.open-meteo.com");

  if (isExternal || isApi) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match("/index.html");
          return cached || caches.match("/login.html");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      return (
        cached ||
        fetch(request)
          .then((response) => {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            return response;
          })
          .catch(() => cached)
      );
    })
  );
});
