/* Contexto da missão (decisão de 01/12, «O papel do Grande Irmão»).
   Duas linhas, até 280 caracteres, opcional e editável. O Grande Irmão usa
   para não chutar; guardar não gasta as 4 respostas do dia.
   Rota: PATCH /api/missions/:id/context (PR 63 do servidor). Servidor antigo
   (404) ou sem a migração 021 (503): aviso calmo, nada quebra.
   Crise: nada é gravado; quem chama limpa o campo e abre a ajuda.
   Os textos destas telas ficam aqui, num lugar só. Texto de terceiros e da
   pessoa entra só por textContent. Nada do contexto é guardado no aparelho. */

(function () {
  var LIMITE = 280;

  var TEXTOS = {
    /* Pergunta decidida pelo Isaac em 01/12 (rótulo do campo). */
    rotulo: "Conte em duas linhas o que é e onde você está",
    /* NOVOS: esperam o sim do dono do projeto. */
    titulo: "Contexto da missão",
    vazio: "Sem contexto ainda. O Grande Irmão responde melhor com ele.",
    /* Aviso do campo (proposta aprovada, beta-3 de 01/12): */
    avisoSaude: "Não escreva nada sobre sua saúde aqui. Isto é enviado à Anthropic para o assistente te ajudar.",
    editar: "Editar contexto",
    escrever: "Escrever o contexto",
    guardar: "Guardar contexto",
    guardando: "Guardando…",
    cancelar: "Cancelar",
    perguntarDeNovo: "Perguntar de novo",
    erro: "Não foi possível guardar agora. Tente de novo.",
    semRede: "Sem internet. O contexto não foi guardado.",
    /* Do servidor (PR 63): */
    guardado: "Contexto guardado.",
    indisponivel: "Ainda não dá para guardar o contexto. Tente de novo mais tarde."
  };

  function texto(valor) {
    return typeof valor === "string" ? valor.replace(/\s+/g, " ").trim() : "";
  }

  /* Resultado do PATCH em uma decisão só, para as telas não divergirem.
     tipo: "ok" | "crise" | "indisponivel" | "erro" | "semRede" | "sessao". */
  function interpretar(resultado) {
    var dados = resultado && resultado.dados ? resultado.dados : {};
    if (resultado && resultado.ok && dados.crisis === true) return { tipo: "crise" };
    if (resultado && resultado.ok && dados.saved === true) {
      return { tipo: "ok", contexto: typeof dados.context === "string" ? dados.context : "", texto: TEXTOS.guardado };
    }
    if (!resultado || resultado.semRede) return { tipo: "semRede", texto: TEXTOS.semRede };
    if (resultado.sessaoEncerrada) return { tipo: "sessao" };
    /* 404 (rota que ainda não subiu) e 405/503: o mesmo aviso calmo. */
    if (resultado.status === 404 || resultado.status === 405 || resultado.status === 503) return { tipo: "indisponivel", texto: TEXTOS.indisponivel };
    /* 400: a frase do servidor já diz o que fazer (longo demais, não texto). */
    if (resultado.status === 400 && resultado.erro) return { tipo: "erro", texto: resultado.erro };
    return { tipo: "erro", texto: TEXTOS.erro };
  }

  async function guardar(missaoId, valor) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { tipo: "semRede", texto: TEXTOS.semRede };
    var resultado;
    try {
      resultado = await NexusApi.guardarContexto(missaoId, texto(valor));
    } catch (erro) {
      return { tipo: "erro", texto: TEXTOS.erro };
    }
    return interpretar(resultado);
  }

  /* A ajuda abre no lugar da tela (como no contrato), só com o tema. */
  function abrirAjuda() {
    var busca = "";
    try {
      var tema = new URLSearchParams(location.search).get("tema");
      if (tema === "claro" || tema === "escuro" || tema === "sistema") busca = "?tema=" + tema;
    } catch (erro) {}
    location.assign("crise.html" + busca);
  }

  /* Preenche [data-texto-contexto="chave"] com o texto (num lugar só). */
  function aplicar(raiz) {
    var lista = (raiz || document).querySelectorAll("[data-texto-contexto]");
    for (var i = 0; i < lista.length; i++) {
      var chave = lista[i].getAttribute("data-texto-contexto");
      if (Object.prototype.hasOwnProperty.call(TEXTOS, chave)) lista[i].textContent = TEXTOS[chave];
    }
  }

  /* ---------- Na Missão: ver e editar ---------- */
  var missaoDaTela = null;
  var ligadaNaMissao = false;
  var contadorNaMissao = function () {};

  function el(id) {
    return document.getElementById(id);
  }

  function mostrarTexto(valor) {
    var p = el("contexto-texto");
    var botao = el("btn-editar-contexto");
    var limpo = texto(valor);
    if (p) {
      p.textContent = limpo || TEXTOS.vazio;
      p.classList.toggle("vazio", !limpo);
    }
    if (botao) botao.textContent = limpo ? TEXTOS.editar : TEXTOS.escrever;
  }

  function abrirForm(abrir) {
    var form = el("form-contexto");
    var botao = el("btn-editar-contexto");
    var campo = el("campo-contexto");
    var alerta = el("contexto-alerta");
    if (form) form.hidden = !abrir;
    if (botao) {
      botao.hidden = abrir;
      botao.setAttribute("aria-expanded", abrir ? "true" : "false");
    }
    if (alerta) {
      alerta.hidden = true;
      alerta.textContent = "";
    }
    if (abrir && campo) {
      campo.value = missaoDaTela && typeof missaoDaTela.context === "string" ? missaoDaTela.context : "";
      contadorNaMissao();
      campo.focus();
    } else if (botao) {
      botao.focus();
    }
  }

  function definirGuardando(ligar) {
    var botao = el("btn-guardar-contexto");
    var campo = el("campo-contexto");
    var cancelar = el("btn-cancelar-contexto");
    if (botao) {
      botao.disabled = ligar;
      botao.setAttribute("aria-busy", ligar ? "true" : "false");
      botao.textContent = ligar ? TEXTOS.guardando : TEXTOS.guardar;
    }
    if (cancelar) cancelar.disabled = ligar;
    if (campo) campo.readOnly = ligar;
  }

  async function guardarNaMissao(evento) {
    evento.preventDefault();
    var botao = el("btn-guardar-contexto");
    if (!missaoDaTela || (botao && botao.getAttribute("aria-busy") === "true")) return;
    var campo = el("campo-contexto");
    var alerta = el("contexto-alerta");
    var ok = el("contexto-ok");
    if (ok) ok.hidden = true;
    definirGuardando(true);
    var r;
    try {
      /* Vazio também vai: apaga o contexto. */
      r = await guardar(missaoDaTela.id, campo ? campo.value : "");
    } finally {
      definirGuardando(false);
    }
    if (r.tipo === "crise") {
      if (campo) campo.value = "";
      contadorNaMissao();
      abrirAjuda();
      return;
    }
    if (r.tipo === "sessao") return;
    if (r.tipo !== "ok") {
      if (alerta) {
        alerta.textContent = r.texto;
        alerta.hidden = false;
      }
      return;
    }
    missaoDaTela.context = r.contexto;
    mostrarTexto(r.contexto);
    var form = el("form-contexto");
    if (form) form.hidden = true;
    var editar = el("btn-editar-contexto");
    if (editar) {
      editar.hidden = false;
      editar.setAttribute("aria-expanded", "false");
    }
    if (ok) {
      ok.textContent = r.texto;
      ok.hidden = false;
      if (ok.focus) ok.focus();
    }
  }

  function pintarNaMissao(missao) {
    var secao = el("contexto-missao");
    if (!secao || !missao || missao.id == null) return;
    missaoDaTela = { id: missao.id, context: typeof missao.context === "string" ? missao.context : "" };
    if (!ligadaNaMissao) {
      aplicar(secao);
      if (window.NexusNota) contadorNaMissao = window.NexusNota.ligar("campo-contexto", "contexto-contador", "contexto-limite");
      el("btn-editar-contexto").addEventListener("click", function () { abrirForm(true); });
      el("btn-cancelar-contexto").addEventListener("click", function () { abrirForm(false); });
      el("form-contexto").addEventListener("submit", guardarNaMissao);
      ligadaNaMissao = true;
    }
    mostrarTexto(missaoDaTela.context);
    el("form-contexto").hidden = true;
    el("btn-editar-contexto").hidden = false;
    el("contexto-ok").hidden = true;
    secao.hidden = false;
  }

  window.NexusContexto = {
    pintarNaMissao: pintarNaMissao,
    aplicar: aplicar,
    LIMITE: LIMITE,
    TEXTOS: TEXTOS,
    texto: texto,
    interpretar: interpretar,
    guardar: guardar,
    abrirAjuda: abrirAjuda
  };
})();
