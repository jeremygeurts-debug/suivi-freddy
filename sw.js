// Reçoit les notifications, même quand le site est fermé
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data.json(); } catch (e) {}
  event.waitUntil(self.registration.showNotification(data.titre || "Freddy", {
    body: data.texte || "Il y a du nouveau sur le site de Freddy !",
    icon: "/images/icone-192.png"
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window" });
    const page = pages.find((p) => new URL(p.url).pathname !== "/admin.html");
    if (page) {
      try {
        await page.navigate("/");
        return await page.focus();
      } catch (e) {}
    }
    return self.clients.openWindow("/");
  })());
});
