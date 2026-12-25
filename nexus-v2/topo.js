/* «Voltar» da faixa do topo (classe .topo-voltar): leva de onde a pessoa veio.
   - Veio de outra tela do app: volta no histórico, sem empilhar outra cópia.
   - Abriu por aviso, link direto ou app instalado: não há tela do Nexus atrás.
     Aí abre a tela-mãe (o href do link) no lugar desta, para nunca sair do app
     nem ficar indo e voltando entre duas telas.
   - Telas de passagem (entrar, ajuda, começo, convite, senha) são puladas.
   Nada é guardado no aparelho. Sem este arquivo, o link comum continua valendo. */
(function () {
  var PASSAGEM = ["", "index", "offline", "crise", "termos", "privacidade", "onboarding", "aceitar-convite", "novo-titulo", "confirmar-email", "nova-senha", "conta-excluida", "excluir-conta", "grande-irmao", "recuperacao"];
  /* Telas que mostram o que outra tela muda: relidas quando o navegador as
     devolve prontas da memória. */
  var RELER = ["hoje", "minhas-missoes", "missao", "comunidades", "comunidade", "ajustes", "merito", "maratona"];

  /* A tela de onde cada uma se abre. De uma tela-filha não se «volta» para a
     filha: seria ficar indo e voltando entre as duas. */
  var MAE = {
    "checkin": "hoje", "dia-dificil": "checkin", "missao": "minhas-missoes", "conversa": "missao", "grande-irmao-duo": "missao",
    "perfil": "ajustes", "moedas": "ajustes", "meus-dados": "ajustes", "pessoas-bloqueadas": "ajustes", "feedback": "ajustes",
    "comunidade": "comunidades", "criar-comunidade": "comunidades", "maratona": "comunidade"
  };

  function filhaDe(tela, desta) {
    for (var mae = MAE[tela]; mae; mae = MAE[mae]) if (mae === desta) return true;
    return false;
  }

  function pasta(caminho) {
    return caminho.slice(0, caminho.lastIndexOf("/") + 1);
  }

  /* Sem «.html»: o GitHub Pages também abre /nexus-v2/missao. */
  function nome(url) {
    return url.pathname.slice(url.pathname.lastIndexOf("/") + 1).replace(/\.html?$/, "").toLowerCase();
  }

  /* A mesma tela com outra missão, comunidade ou maratona é outro lugar; com
     outro # ou tema, não. */
  function lugar(url) {
    return [nome(url)].concat(["missao", "c", "m"].map(function (chave) {
      return url.searchParams.get(chave) || "";
    })).join("|");
  }

  /* Endereço de uma tela do app para onde faz sentido voltar. */
  function serve(texto) {
    try {
      var url = new URL(texto);
      return url.origin === location.origin && pasta(url.pathname) === pasta(location.pathname) &&
        PASSAGEM.indexOf(nome(url)) === -1 && !filhaDe(nome(url), nome(new URL(location.href))) &&
        lugar(url) !== lugar(new URL(location.href));
    } catch (erro) {
      return false;
    }
  }

  /* Quantas telas voltar (0: não há para onde). */
  function passos() {
    var nav = window.navigation;
    if (nav && typeof nav.entries === "function" && nav.currentEntry) {
      /* A lista só traz endereços do próprio site, sem buraco no meio. */
      var lista = nav.entries();
      for (var i = nav.currentEntry.index - 1; i >= 0; i -= 1) {
        if (serve(lista[i].url || "")) return nav.currentEntry.index - i;
      }
      return 0;
    }
    /* Navegador sem essa lista: só vale quem abriu esta tela, e só se não for a
       primeira página da aba. A mãe aberta no lugar da filha cai na regra acima. */
    return history.length > 1 && serve(document.referrer || "") ? 1 : 0;
  }

  Array.prototype.forEach.call(document.querySelectorAll("a.topo-voltar"), function (link) {
    link.addEventListener("click", function (evento) {
      if (evento.defaultPrevented || evento.button || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      var n = passos();
      if (n) history.go(-n);
      else location.replace(link.href);
    });
  });

  window.addEventListener("pageshow", function (evento) {
    if (!evento.persisted || RELER.indexOf(nome(new URL(location.href))) === -1) return;
    /* Com algo escrito num campo, a tela fica como está: nada se perde. */
    var escrito = Array.prototype.some.call(document.querySelectorAll("textarea, input"), function (campo) {
      return campo.type !== "radio" && campo.type !== "checkbox" && campo.value !== campo.defaultValue;
    });
    if (!escrito) location.reload();
  });
})();
