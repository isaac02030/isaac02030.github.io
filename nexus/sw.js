/* O app antigo saiu do ar (decisão de 30/11). Este service worker só se
   desliga: apaga os caches antigos (nexus-static, nexus-pages, nexus-api; os do
   app novo, nexus-v2-*, ficam), cancela o próprio registro e leva as abas
   abertas ao Nexus novo. Não guarda nada e não responde a pedidos. */
self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    var nomes = await caches.keys();
    await Promise.all(nomes.filter(function (nome) {
      return /^nexus-(static|pages|api)-/.test(nome);
    }).map(function (nome) { return caches.delete(nome); }));
    await self.registration.unregister();
    var abas = await self.clients.matchAll({ type: "window" });
    abas.forEach(function (aba) {
      try {
        aba.navigate(new URL("../nexus-v2/", self.registration.scope).href);
      } catch (erro) {}
    });
  })());
});
