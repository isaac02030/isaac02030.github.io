/* Confirmar e-mail (PR 95 do servidor; spec da Clara, seção 2).
   - O token já saiu da barra (script no começo do <head>) e está só nesta aba.
   - Confirmar exige a sessão da própria pessoa e um toque: nada é enviado sozinho.
   - Sem sessão, a página pede para entrar; o token atravessa o login e o 401.
   - O token sai desta aba no 200 ou no 400. Nunca vai para log, erro ou URL. */
(function () {
  var SE = window.NexusSenhaEmail;
  var T = SE.TEXTOS;
  var enviando = false;

  function hostDeDesenvolvimento() {
    var host = location.hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  }

  function busca() {
    /* Só o tema atravessa; ?cenario= e ?rede= valem só em localhost. */
    try {
      var p = new URLSearchParams(location.search);
      var saida = new URLSearchParams();
      var tema = p.get("tema");
      if (tema === "claro" || tema === "escuro" || tema === "sistema") saida.set("tema", tema);
      if (hostDeDesenvolvimento()) {
        ["cenario", "rede"].forEach(function (nome) { if (p.get(nome)) saida.set(nome, p.get(nome)); });
      }
      var texto = saida.toString();
      return texto ? "?" + texto : "";
    } catch (erro) {
      return "";
    }
  }

  function cenarioDaPagina() {
    if (!hostDeDesenvolvimento()) return "";
    try {
      var nome = new URLSearchParams(location.search).get("cenario") || "";
      return /^[a-z0-9-]{1,40}$/.test(nome) ? nome : "";
    } catch (erro) {
      return "";
    }
  }

  function semRedeAgora() {
    var rede = "";
    if (hostDeDesenvolvimento()) {
      try { rede = new URLSearchParams(location.search).get("rede") || ""; } catch (erro) { rede = ""; }
    }
    return rede === "off" || navigator.onLine === false;
  }

  function lerToken() {
    try {
      var t = sessionStorage.getItem(SE.CHAVE_CONFIRMAR) || "";
      return SE.tokenValido(t) ? t : "";
    } catch (erro) {
      return "";
    }
  }

  function apagarToken() {
    try {
      sessionStorage.removeItem(SE.CHAVE_CONFIRMAR);
      sessionStorage.removeItem(SE.CHAVE_VOLTOU);
    } catch (erro) {}
  }

  function logado() {
    try {
      return !!localStorage.getItem("nexus_v2_token");
    } catch (erro) {
      return false;
    }
  }

  function mostrarVista(qual) {
    ["entrar", "pronto", "feito", "vencido", "sem-token"].forEach(function (nome) {
      document.getElementById("vista-" + nome).hidden = nome !== qual;
    });
    var titulo = document.getElementById("titulo");
    titulo.focus();
  }

  function aviso(tipo, texto) {
    var el = document.getElementById("alerta-confirmar");
    if (!texto) {
      el.hidden = true;
      el.replaceChildren();
      return;
    }
    var p = document.createElement("p");
    p.textContent = texto;
    el.className = "alerta alerta-" + tipo;
    el.replaceChildren(p);
    el.hidden = false;
  }

  function definirEnviando(ligado, rotuloDepois) {
    var botao = document.getElementById("btn-confirmar");
    enviando = ligado;
    botao.disabled = ligado;
    botao.setAttribute("aria-busy", ligado ? "true" : "false");
    if (!ligado && rotuloDepois) botao.setAttribute("data-texto", rotuloDepois);
    botao.querySelector(".btn-rotulo").textContent = ligado ? T.confirmando : botao.getAttribute("data-texto");
    botao.querySelector(".spinner").hidden = !ligado;
  }

  async function confirmar() {
    if (enviando) return;
    var token = lerToken();
    if (!token) {
      mostrarVista("sem-token");
      return;
    }
    aviso("", "");
    if (semRedeAgora()) {
      aviso("rede", T.semRedeConfirmar);
      return;
    }
    definirEnviando(true);
    var r;
    try {
      r = await NexusApi.confirmarEmail(token);
    } catch (erro) {
      r = { ok: false, semRede: false, status: 0 };
    }
    token = "";
    /* 401 com a sessão vencida: api.js leva à entrada e guarda o token nesta aba. */
    if (r.sessaoEncerrada) return;
    var codigo = SE.codigo(r);
    if (r.ok) {
      apagarToken();
      definirEnviando(false);
      mostrarVista("feito");
      return;
    }
    if (r.status === 400) {
      apagarToken();
      definirEnviando(false);
      mostrarVista("vencido");
      return;
    }
    if (r.status === 401 && codigo === "login_to_verify") {
      definirEnviando(false);
      mostrarVista("entrar");
      return;
    }
    if (r.semRede) {
      definirEnviando(false);
      aviso("rede", T.semRedeConfirmar);
      return;
    }
    if (r.status === 429) {
      definirEnviando(false);
      aviso("neutro", T.muitasTentativas);
      return;
    }
    /* 503, 404 (servidor antigo, sem a rota) ou outro erro: diz a verdade. */
    definirEnviando(false, T.tentarDeNovo);
    aviso("neutro", T.confirmar503);
  }

  function iniciar() {
    window.NEXUS_CENARIO = cenarioDaPagina();
    SE.aplicar(document);
    var b = busca();
    document.getElementById("link-ajuda").href = "crise.html" + b;
    document.getElementById("link-entrar").href = "index.html" + b + "#entrar";
    document.getElementById("link-hoje").href = "hoje.html" + b;
    document.getElementById("link-ajustes").href = "ajustes.html" + b;
    document.getElementById("btn-confirmar").addEventListener("click", confirmar);
    /* Saída: «Ir para Hoje» apaga o link pendente, para o app não voltar aqui. */
    document.getElementById("link-sair-hoje").href = "hoje.html" + b;
    document.getElementById("link-sair-hoje").addEventListener("click", apagarToken);
    var semToken = document.getElementById("link-sem-token");
    semToken.textContent = logado() ? T.irParaHoje : T.entrar;
    semToken.href = logado() ? "hoje.html" + b : "index.html" + b + "#entrar";
    /* Link novo na mesma aba: o script do <head> já guardou e tirou da barra. */
    window.addEventListener("nexus-link-novo", function () {
      if (enviando) return;
      aviso("", "");
      decidir();
    });
    decidir();
  }

  function decidir() {
    if (!lerToken()) {
      apagarToken();
      mostrarVista("sem-token");
    } else if (!logado()) {
      mostrarVista("entrar");
    } else {
      mostrarVista("pronto");
    }
  }

  iniciar();
})();
