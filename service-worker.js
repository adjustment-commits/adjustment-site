const CACHE_NAME = "adjustment-main-v3";
const CACHE_PREFIX = "adjustment-main-";
const scope = new URL(self.registration.scope);
const root = scope.pathname;
const urlsToCache = [
  "./index.html",
  "./manifest.json",
  "./assets/logo-sei.png",
  "./assets/icon-sei.jpg",
  "./assets/icon-field.png",
  "./assets/icon-lab.png",
  "./assets/icon-craft.png",
  "./assets/runner-1.png",
  "./assets/runner-2.png",
  "./assets/runner-3.png",
  "./assets/runner-4.png",
  "./assets/runner-5.png",
  "./field/index.html",
  "./lab/index.html",
  "./craft/index.html"
];
const allowedPaths = new Set(urlsToCache.map(path => new URL(path, scope).pathname));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 個別取得にして、一つの画像の欠落でインストール全体を失敗させない。
    await Promise.allSettled(urlsToCache.map(path => cache.add(
      new Request(new URL(path, scope), { cache: "reload" })
    )));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || url.search) return;

  // 対象を公式サイトの明示的なファイルに限定する。
  // 個別アプリ、フォーム、Campusのデータには介入しない。
  let path = url.pathname;
  if (path === root || path === root + "field/" ||
      path === root + "lab/" || path === root + "craft/") {
    path += "index.html";
  }
  if (!allowedPaths.has(path)) return;

  event.respondWith((async () => {
    const key = new URL(path, scope.origin).href;
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok && response.type === "basic" && !response.redirected) {
        try { await cache.put(key, response.clone()); } catch (_) {}
      }
      return response;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      if (request.mode === "navigate") {
        return new Response("オフラインです。インターネットに接続して再度お試しください。", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=UTF-8" }
        });
      }
      return Response.error();
    }
  })());
});
