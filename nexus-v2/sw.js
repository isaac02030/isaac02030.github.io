/* Service worker simples do v2.
   Só guarda os arquivos desta pasta. Não mexe no cache do app antigo
   e não guarda pedidos da API (login, cadastro e missão precisam da rede). */
var CACHE = "nexus-v2-v125";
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
  "./topo.js",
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
  "./denuncia-ia.css",
  "./denuncia-ia.js",
  "./contexto.js",
  "./minhas-missoes.html",
  "./minhas-missoes.css",
  "./minhas-missoes.js",
  "./dia-30.html",
  "./dia-30.css",
  "./dia-30.js",
  "./lembranca.js",
  "./crise.html",
  "./crise.css",
  "./recuperacao.html",
  "./tokens.css",
  "./base.css",
  "./login.css",
  "./api.js",
  "./nota-limite.js",
  "./dias-da-missao.js",
  "./direcao.js",
  "./parar.js",
  "./registro-dias.js",
  "./trilha.js",
  "./trilha.css",
  "./urso.js",
  "./urso.css",
  "./conversa.html",
  "./conversa.css",
  "./conversa.js",
  "./chat-textos.js",
  "./aviso-dupla.js",
  "./brio-hoje.js",
  "./recomeco-hoje.js",
  "./chips-nota.js",
  "./feedback.html",
  "./feedback.css",
  "./feedback.js",
  "./grande-irmao-duo.html",
  "./grande-irmao-duo.css",
  "./grande-irmao-duo.js",
  "./grande-irmao-duo-textos.js",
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
  "./excluir-conta.html",
  "./legal.css",
  "./legal-pagina.js",
  "./dados-textos.js",
  "./meus-dados.html",
  "./meus-dados.css",
  "./meus-dados.js",
  "./bloqueados-textos.js",
  "./pessoas-bloqueadas.html",
  "./perfil.html",
  "./perfil.css",
  "./perfil.js",
  "./perfil-textos.js",
  "./avatares.js",
  "./moedas.html",
  "./moedas.css",
  "./moedas.js",
  "./moedas-textos.js",
  "./forma-trilha.js",
  "./confirmar-email.html",
  "./confirmar-email.js",
  "./nova-senha.html",
  "./nova-senha.js",
  "./senha-email.css",
  "./senha-email-textos.js",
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
  "./icons/maskable-192.png",
  "./icons/maskable-512.png",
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

/* Aviso enviado pelo servidor. O payload traz título, texto e o destino;
   nada disso vem de HTML, só de texto. */
self.addEventListener("push", function (event) {
  var dados = {};
  var bruto = event.data ? event.data.text() : "";
  try {
    dados = JSON.parse(bruto);
  } catch (erro) {
    dados = { body: bruto };
  }
  var titulo = typeof dados.title === "string" && dados.title.trim() ? dados.title.trim() : "Nexus";
  var texto = typeof dados.body === "string" ? dados.body : "";
  event.waitUntil(self.registration.showNotification(titulo, {
    body: texto,
    icon: "./icons/icon-192.png",
    tag: "nexus-aviso",
    data: { url: urlDoAviso(dados.url) }
  }));
});

/* Toque na notificação: foca o app se ele já estiver aberto, senão abre. */
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var destino = event.notification.data && event.notification.data.url ? event.notification.data.url : "./hoje.html";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (janelas) {
    for (var i = 0; i < janelas.length; i += 1) {
      var janela = janelas[i];
      var urlJanela;
      try {
        urlJanela = new URL(janela.url);
      } catch (erro) {
        continue;
      }
      if (urlJanela.origin === self.location.origin &&
          urlJanela.pathname.indexOf(baseDoApp().pathname) === 0 &&
          "focus" in janela) {
        return janela.focus();
      }
    }
    return self.clients.openWindow(destino);
  }));
});

function baseDoApp() {
  return new URL("./", self.registration.scope);
}

/* Só abre endereços desta pasta. O servidor ainda pode mandar o endereço
   antigo do painel; nesse caso o toque leva ao Hoje. */
function urlDoAviso(valor) {
  var base = baseDoApp();
  if (typeof valor !== "string" || !valor.trim()) return "./hoje.html";
  try {
    var alvo = new URL(valor, base);
    if (alvo.origin !== base.origin || alvo.pathname.indexOf(base.pathname) !== 0) return "./hoje.html";
    return alvo.pathname + alvo.search + alvo.hash;
  } catch (erro) {
    return "./hoje.html";
  }
}

self.addEventListener("fetch", function (event) {
  var pedido = event.request;
  if (pedido.method !== "GET") return;

  var url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") !== -1) return;

  /* Senha por e-mail: as duas páginas do link ficam só na lista acima
     (pré-guardadas). A navegação até elas nunca é gravada no cache. */
  var paginaDoLink = /\/(confirmar-email|nova-senha)\.html$/.test(url.pathname);

  event.respondWith(fetch(pedido).then(function (resposta) {
    if (resposta.ok && !paginaDoLink) {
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
      /* Sem internet, a página do link abre a cópia pré-guardada e diz que
         falta conexão (o token continua fora da barra e do cache). */
      if (paginaDoLink) {
        return caches.match("./" + url.pathname.split("/").pop()).then(function (pagina) {
          return pagina || caches.match("./offline.html");
        });
      }
      if (pedido.mode === "navigate") return caches.match("./offline.html");
      return new Response("", { status: 503, statusText: "Sem internet" });
    });
  }));
});
