/* global self, clients */
const OFFLINE_PAGE = `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<title>Sin conexión · Punto Sencillo</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f6f8fc;color:#162138;font:16px system-ui,sans-serif}main{max-width:360px;text-align:center}h1{font-size:24px}p{color:#677388;line-height:1.5}a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;margin-top:12px;border-radius:12px;background:#3059ed;color:white;font-weight:600;text-decoration:none}
</style></head><body><main><h1>Sin conexión</h1><p>Conéctate a internet para acceder a Punto Sencillo. No se pueden registrar ventas sin conexión.</p><a href="/history">Volver a intentar</a></main></body></html>`;

// Never cache or replay POS data, writes, or Next.js client navigation payloads.
// Only document navigations have an offline error page; live data remains network-only.
self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil(clients.claim());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" ||
      url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(fetch(request).catch(() => new Response(OFFLINE_PAGE, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
