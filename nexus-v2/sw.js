/* Service worker simples do v2.
   Só guarda os arquivos desta pasta. Não mexe no cache do app antigo
   e não guarda pedidos da API (login, cadastro e missão precisam da rede). */
var CACHE = "nexus-v2-v62";
var ARQUIVOS = [
  "./",
  "./index.html",
  "./offline.html",
  "./onboarding.html",
  "./onboarding.css",
  "./onboarding.js",
  "./hoje.html",
  "./hoje.css",
  "./hoje.js",
  "./abas.css",
  "./abas.js",
  "./missao.html",
  "./missao.css",
  "./missao.js",
  "./ajustes.html",
  "./ajustes.css",
  "./ajustes.js",
  "./checkin.html",
  "./checkin.css",
  "./checkin.js",
  "./dia-dificil.html",
  "./dia-dificil.css",
  "./dia-dificil.js",
  "./grande-irmao.html",
  "./grande-irmao.css",
  "./grande-irmao.js",
  "./assistente.css",
  "./assistente.js",
  "./minhas-missoes.html",
  "./minhas-missoes.css",
  "./minhas-missoes.js",
  "./dia-30.html",
  "./dia-30.css",
  "./dia-30.js",
  "./crise.html",
  "./crise.css",
  "./recuperacao.html",
  "./tokens.css",
  "./base.css",
  "./login.css",
  "./api.js",
  "./nota-limite.js",
  "./dias-da-missao.js",
  "./registro-dias.js",
  "./trilha.js",
  "./trilha.css",
  "./conversa.html",
  "./conversa.css",
  "./conversa.js",
  "./chat-textos.js",
  "./convite.js",
  "./aceitar-convite.html",
  "./aceitar-convite.css",
  "./aceitar-convite.js",
  "./comunidade-textos.js",
  "./comunidade.html",
  "./comunidade.css",
  "./comunidade.js",
  "./comunidade-base.js",
  "./maratona.html",
  "./maratona.css",
  "./maratona.js",
  "./maratona-textos.js",
  "./maratona-comunidade.js",
  "./comunidades.html",
  "./comunidades.js",
  "./criar-comunidade.html",
  "./criar-comunidade.js",
  "./merito.html",
  "./merito.js",
  "./novo-titulo.html",
  "./novo-titulo.css",
  "./novo-titulo.js",
  "./titulo-novo.js",
  "./equipe.html",
  "./equipe.js",
  "./login.js",
  "./legal-textos.js",
  "./termos.html",
  "./privacidade.html",
  "./legal.css",
  "./legal-pagina.js",
  "./dados-textos.js",
  "./meus-dados.html",
  "./meus-dados.css",
  "./meus-dados.js",
  "./bloqueados-textos.js",
  "./pessoas-bloqueadas.html",
  "./pessoas-bloqueadas.css",
  "./pessoas-bloqueadas.js",
  "./conta-excluida.html",
  "./manifest.webmanifest",
  "./icons/favicon-16.png",
  "./icons/favicon-32.png",
  "./icons/logo-16.svg",
  "./icons/logo-32.svg",
  "./icons/urso-firme-16.svg",
  "./icons/urso-firme-32.svg",
  "./icons/urso-contente-16.svg",
  "./icons/urso-contente-32.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/urso-firme.svg",
  "./icons/urso-contente.svg",
  "./icons/urso-contente-claro.svg",
  "./fonts/Figtree-Variable.woff2",
  "./fonts/Figtree-Variable-Italic.woff2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(ARQUIVOS);
  }));
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (chaves) {
    return Promise.all(chaves.map(function (chave) {
      if (chave.indexOf("nexus-v2-") === 0 && chave !== CACHE) {
        return caches.delete(chave);
      }
      return Promise.resolve();
    }));
  }));
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var pedido = event.request;
  if (pedido.method !== "GET") return;

  var url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") !== -1) return;

  event.respondWith(fetch(pedido).then(function (resposta) {
    if (resposta.ok) {
      var copia = resposta.clone();
      caches.open(CACHE).then(function (cache) {
        cache.put(pedido, copia);
      });
    }
    return resposta;
  }).catch(function () {
    return caches.match(pedido).then(function (guardado) {
      if (guardado) return guardado;
      /* A tela de crise abre sem internet mesmo com ?tema= ou ?cenario= na URL. */
      if (pedido.mode === "navigate" && /\/crise\.html$/.test(url.pathname)) {
        return caches.match("./crise.html").then(function (crise) {
          return crise || caches.match("./offline.html");
        });
      }
      /* Termos e Privacidade também abrem sem internet e sem login, com ?tema=. */
      var legal = pedido.mode === "navigate" ? url.pathname.match(/\/(termos|privacidade)\.html$/) : null;
      if (legal) {
        return caches.match("./" + legal[1] + ".html").then(function (pagina) {
          return pagina || caches.match("./offline.html");
        });
      }
      if (pedido.mode === "navigate") return caches.match("./offline.html");
      return new Response("", { status: 503, statusText: "Sem internet" });
    });
  }));
});
