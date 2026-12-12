const CACHE_NAME = "etukas-partner-pwa-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Etukas Partner — Offline</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; text-align: center; }
      .card { max-width: 380px; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 24px; }
      h1 { font-size: 18px; margin: 0 0 8px; color: #fb923c; }
      p { font-size: 13px; color: #cbd5e1; margin: 0 0 16px; line-height: 1.5; }
      button { background: #f97316; color: #fff; border: 0; border-radius: 10px; padding: 10px 18px; font-weight: 700; cursor: pointer; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Etukas Partner Dashboard</h1>
      <p>You appear to be offline. Reconnect to the internet to load live orders, inventory, and notifications.</p>
      <button type="button" onclick="window.location.reload()">Retry Connection</button>
    </div>
  </body>
</html>`,
            {
              status: 200,
              headers: { "Content-Type": "text/html; charset=utf-8" }
            }
          )
      )
    );
  }
});
