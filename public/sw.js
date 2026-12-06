// Minimal offline-friendly service worker: cache-first for static assets,
// network-first with cache fallback for pages, so the app shell still opens
// when the network is flaky. No analytics, no tracking.
const CACHE = "nigazhvu-v1";
const SHELL_ASSETS = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never cache feeds, the API, or admin pages — those must always be fresh.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/feeds/") || url.pathname.startsWith("/admin")) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached ?? caches.match("/")))
  );
});

// "Remind me" prefers adding to a calendar over a stored reminder — this is
// only for opt-in event-update pushes (new matching event, reminder,
// cancellation), never marketing, and carries no tracking payload.
self.addEventListener("push", (event) => {
  let data = { title: "Nigazhvu", body: "", url: "/" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    data.body = event.data ? event.data.text() : "";
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(self.clients.openWindow(url));
});
