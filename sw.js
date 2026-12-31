/* Elmas Yurt Takip · telefon uygulaması (PWA) servis çalışanı.
   - Program dosyaları telefonda saklanır: uygulama internet yavaşken de anında açılır.
   - Ekran dosyası (index.html) "elmas-sayfa" deposundadır; program yeni sürümü sunucudan kendisi indirip buraya yazar.
   - Sunucuyla (Google) yapılan veri istekleri burada saklanmaz, hep doğrudan gider. */
const SURUM = "72-4f909af9e0";
const KABUK = "elmas-kabuk-" + SURUM, SAYFA = "elmas-sayfa", YAZI = "elmas-yazi";
const DOSYALAR = ["manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png", "icons/badge-96.png"];
const surumOku = (t) => { const m = /<meta name="elmas-surum" content="([^"]*)"/.exec(t || ""); return m ? Number(m[1]) || 0 : 0; };
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const k = await caches.open(KABUK);
    await k.addAll(DOSYALAR);
    /* ekran dosyası: telefondaki daha yeniyse (program kendini güncellediyse) üzerine yazılmaz */
    const net = await fetch("index.html", { cache: "no-store" });
    if (net.ok) {
      const metin = await net.text(), s = await caches.open(SAYFA), eski = await s.match("index.html");
      const eskiS = eski ? surumOku(await eski.clone().text()) : -1;
      if (!eski || surumOku(metin) >= eskiS) await s.put("index.html", new Response(metin, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    }
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.indexOf("elmas-kabuk-") === 0 && k !== KABUK) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => { if (e.data === "yenile") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const q = e.request;
  if (q.method !== "GET") return;
  const u = new URL(q.url);
  if (u.origin === self.location.origin) {
    const yol = u.pathname.replace(self.registration.scope.replace(self.location.origin, ""), "");
    if (q.mode === "navigate" || yol === "" || yol === "index.html") {
      e.respondWith((async () => (await (await caches.open(SAYFA)).match("index.html")) || fetch(q))());
      return;
    }
    if (yol === "config.js" || yol === "sw.js") {
      /* sistem adresi değişirse hemen geçerli olsun: önce internet, yoksa saklı */
      e.respondWith((async () => { try { const r = await fetch(q, { cache: "no-store" }); if (r.ok) (await caches.open(KABUK)).put(q, r.clone()); return r; } catch (x) { return (await caches.match(q)) || Response.error(); } })());
      return;
    }
    e.respondWith((async () => (await caches.match(q, { ignoreSearch: true })) || fetch(q))());
    return;
  }
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith((async () => {
      const c = await caches.open(YAZI), s = await c.match(q);
      const ag = fetch(q).then((r) => { if (r.ok || r.type === "opaque") c.put(q, r.clone()); return r; }).catch(() => s);
      return s || ag;
    })());
  }
  /* diğer her şey (Google sunucusu dahil) doğrudan gider */
});

/* Sürüm 72: telefona bildirim. Bildirimin içinde veri yoktur (gizlilik): kilit ekranında sadece kısa bir yazı çıkar,
   ayrıntı uygulamada görünür. Dokununca uygulama açılır; simgede okunmamış işareti (nokta / sayı) gösterilir. */
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    try { if (self.navigator && self.navigator.setAppBadge) await self.navigator.setAppBadge(); } catch (x) {}
    await self.registration.showNotification("Elmas", {
      body: "Yeni bir bildiriminiz var. Görmek için dokunun.",
      icon: "icons/icon-192.png",
      badge: "icons/badge-96.png",
      tag: "elmas-bildirim",
      renotify: true,
      lang: "tr",
      data: { url: self.registration.scope }
    });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const hedef = (e.notification.data && e.notification.data.url) || self.registration.scope;
    const pencereler = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of pencereler) if (c.url.indexOf(self.registration.scope) === 0 && "focus" in c) return c.focus();
    return self.clients.openWindow(hedef);
  })());
});
