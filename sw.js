/* Nalox Motion PWA service worker (v9.7).
   config.json / presets.json: network-first no-store (online updates land
   immediately, never stale pack); cache only as offline fallback.
   They are NOT precached, so an old pack can never be served as current. */
const CACHE = "nalox-motion-v63";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-512.png", "./logo.png", "./icon-192.png",
  "./offline-assets.json", "./fonts/Archivo-Variable.ttf",
  "./fonts/NotoSansBengali-Bold.ttf", "./fonts/NotoSansDevanagari-Bold.ttf"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {}))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  /* v36: never intercept media range requests — Chrome video
     fails with "Unable to play media" when a SW answers ranges */
  if (req.headers.get("range") || /\.mp4($|\?)/i.test(req.url)) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const freshFirst = /\/(config|presets)\.json$/.test(url.pathname) || req.mode === "navigate" || /\/(index\.html)?$/.test(url.pathname);
  if (freshFirst) {
    e.respondWith(
      fetch(url.href, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) { const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy)).catch(() => {}); }
          return res;
        })
        .catch(() => caches.match(url.pathname, { ignoreSearch: true }))
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
