// Studi service worker.
// Caches only the app's own static files (content-hashed build output, icons) and an offline page.
// Never caches pages, RSC payloads, /api or /auth responses: those carry the signed-in user's data.

const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const STATIC_CACHE = "studi-static"; // /_next/static files are content-hashed, so safe across builds
const SHELL_CACHE = `studi-shell-${VERSION}`; // offline page, manifest and icons of this build
const OFFLINE_URL = "/offline";
const SHELL_URLS = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"];
const MAX_STATIC_ENTRIES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      // Without cookies: the offline page is public and must not hold anything user-specific.
      const response = await fetch(OFFLINE_URL, { cache: "reload", credentials: "omit" });
      if (!response.ok) throw new Error(`Offline page returned ${response.status}`);
      const html = await response.clone().text();
      await shell.put(OFFLINE_URL, response);
      await shell.addAll(SHELL_URLS.map((url) => new Request(url, { cache: "reload" })));

      // The offline page's own CSS, fonts and scripts, so it renders without a connection.
      const assets = new Set(html.match(/\/_next\/static\/[^"'\s()\\<>]+/g) ?? []);
      const staticCache = await caches.open(STATIC_CACHE);
      await Promise.all([...assets].map((url) => staticCache.add(url).catch(() => undefined)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("studi-shell-") && key !== SHELL_CACHE) await caches.delete(key);
      }
      await trim(STATIC_CACHE, MAX_STATIC_ENTRIES);
      // Lets navigations start while the worker boots, so it doesn't slow page loads.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(event));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (SHELL_URLS.includes(url.pathname)) {
    event.respondWith(networkFirst(request));
  }
  // Everything else (RSC requests, images, etc.) goes straight to the network.
});

/** Pages always come from the network; the cached offline page stands in when there is none. */
async function navigate(event) {
  try {
    const preloaded = await event.preloadResponse;
    return preloaded || (await fetch(event.request));
  } catch {
    const offline = await caches.match(OFFLINE_URL, { cacheName: SHELL_CACHE });
    return offline || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request, { cacheName: STATIC_CACHE });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const copy = response.clone();
    caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function networkFirst(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(request, { cacheName: SHELL_CACHE })) || Response.error();
  }
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  // Oldest first: Cache Storage keeps insertion order.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}
