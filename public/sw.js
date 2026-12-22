// Keeps a copy of the game on the device, for quick loads and for playing offline.
const CACHE = "shotcaller-v1";
const PAGES = ["./index.html", "./board.html"];

/** Saves a page together with the hashed scripts it points to. */
async function savePage(cache, page) {
  const response = await fetch(page, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${page}: ${response.status}`);
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((match) => match[1]);
  await cache.addAll(files);
  await cache.put(page, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(PAGES.map((page) => savePage(cache, page)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const PATIENCE = 1500; // milliseconds to wait for a slow network

async function newest(request, page) {
  const saved = await caches.match(page, { ignoreVary: true });
  if (!saved) return fetch(request);
  const fresh = fetch(request).then((response) => (response.ok ? response : saved), () => saved);
  return Promise.race([fresh, new Promise((resolve) => { setTimeout(resolve, PATIENCE, saved); })]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // Use the newest version, but fall back to the saved copy if the network is off or slow.
    const page = url.pathname.endsWith("/board.html") ? "./board.html" : "./index.html";
    event.respondWith(newest(request, page));
    event.waitUntil(caches.open(CACHE).then((cache) => savePage(cache, page)).catch(() => { /* offline */ }));
  } else if (url.pathname.includes("/assets/")) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((saved) => saved ?? fetch(request)));
  }
});
