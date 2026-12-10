// Web Push and installability. No cache: only page navigations pass through, with a short offline page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response("<meta charset=utf-8><p style='font-family:sans-serif;padding:24px'>Sem conexão. Tente de novo.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});

function target(data) {
  if (data.dispatchId) return "/despacho/" + data.dispatchId;
  if (data.alertId) return "/aviso/" + data.alertId;
  if (data.teamId) return "/equipes/" + data.teamId + "/equipe";
  return "/";
}

self.addEventListener("push", (event) => {
  let n = {};
  try {
    n = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(n.title || "Fogo à Vista", {
      body: n.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: n.id,
      data: { url: target(n.data || {}) },
      vibrate: [200, 100, 200],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) if ("focus" in client) return client.navigate(url).then((c) => (c || client).focus());
      return self.clients.openWindow(url);
    }),
  );
});
