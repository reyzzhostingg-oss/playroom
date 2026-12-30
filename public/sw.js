const CACHE_NAME = "nexus-chat-shell-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.add(OFFLINE_URL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(OFFLINE_URL);
      return cached || Response.error();
    })
  );
});

/* NEXUS CHAT Web Push notifications. */
self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "NEXUS CHAT", body: event.data?.text?.() || "Kamu mendapat notifikasi baru." };
  }
  const title = typeof payload.title === "string" ? payload.title : "NEXUS CHAT";
  const body = typeof payload.body === "string" ? payload.body : "Kamu mendapat notifikasi baru.";
  const url = typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/notifications";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/nexus-chat-icon.svg",
    badge: "/nexus-chat-icon.svg",
    tag: typeof payload.tag === "string" ? payload.tag : "nexus-chat",
    renotify: false,
    data: { url }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = event.notification?.data?.url;
  const target = typeof url === "string" && url.startsWith("/") ? url : "/notifications";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
