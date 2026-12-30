/* NEXUS CHAT service worker: display Web Push notifications and open the linked chat. */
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
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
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
