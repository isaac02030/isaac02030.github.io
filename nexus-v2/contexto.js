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
    /* Rótulo do campo na Missão e no Grande Irmão (24/12). */
    rotulo: "Conte em duas linhas o que é e o que você já fez (opcional)",
    /* Aprovados pelo Isaac em 01/12 («sim nas 3»; tabela da Clara): na tela,
       «descrição» no lugar de «contexto» (o código continua «context»). */
    titulo: "Descrição da missão",
    vazio: "Sem descrição ainda. Com ela, o Grande Irmão responde melhor.",
    /* No Duo e no Rival a descrição não vai ao Grande Irmão: só o começo. */
    vazioSemIa: "Sem descrição ainda.",
    editar: "Editar a descrição",
    escrever: "Escrever a descrição",
    guardar: "Guardar a descrição",
    guardado: "Descrição guardada.",
    apagada: "Descrição apagada.",
    indisponivel: "Ainda não dá para guardar a descrição. Tente de novo mais tarde.",
    semRede: "Sem internet. A descrição não foi guardada.",
    perguntarDeNovo: "Perguntar de novo: “{pergunta}”",
    /* Fim de missão (409 mission_ended do servidor); cópia igual à do servidor. */
    fimDeMissao: "Esta missão já terminou, então a descrição não é guardada. Para o Grande Irmão te acompanhar, comece uma missão nova.",
    /* Esperam o sim do dono do projeto (sem a palavra «contexto»). */
    /* Aviso do campo (aprovado pelo Isaac em 01/12, «sim nas 3»). «Na missão
       Solo» entrou em 24/12 e espera o sim: no Duo a descrição não vai à IA. */
    avisoSaude: "Não escreva diagnóstico, remédio ou doença aqui. Na missão Solo, o texto vai para a Anthropic, a empresa da IA, para o Grande Irmão responder.",
    guardando: "Guardando…",
    cancelar: "Cancelar",
    erro: "Não foi possível guardar agora. Tente de novo."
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
      var guardado = typeof dados.context === "string" ? dados.context : "";
      return { tipo: "ok", contexto: guardado, texto: guardado ? TEXTOS.guardado : TEXTOS.apagada };
    }
    if (!resultado || resultado.semRede) return { tipo: "semRede", texto: TEXTOS.semRede };
    if (resultado.sessaoEncerrada) return { tipo: "sessao" };
    /* Missão encerrada (409 mission_ended): a descrição não é guardada. */
    if (resultado.status === 409 && dados.code === "mission_ended") return { tipo: "erro", texto: TEXTOS.fimDeMissao };
    /* 404 (rota que ainda não subiu) e 405/503: o mesmo aviso calmo. */
    if (resultado.status === 404 || resultado.status === 405 || resultado.status === 503) return { tipo: "indisponivel", texto: TEXTOS.indisponivel };
    /* 400: a frase do servidor já diz o que fazer (longo demais, não texto). */
    /* Na tela, «280 letras» no lugar de «280 caracteres» (auditoria de 30/11, item 11). */
    if (resultado.status === 400 && resultado.erro) return { tipo: "erro", texto: resultado.erro.replace("280 caracteres", "280 letras") };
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
      p.textContent = limpo || (missaoDaTela && missaoDaTela.solo ? TEXTOS.vazio : TEXTOS.vazioSemIa);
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
    /* Esvaziar e guardar apaga: «Descrição apagada.», nunca «guardada» em
       cima de «Sem descrição ainda» (revisão da Clara: contradição). */
    if (ok) {
      ok.textContent = r.texto;
      ok.hidden = false;
      if (ok.focus) ok.focus();
    }
  }

  /* ⚠️ Só o dono da missão vê e escreve a descrição: o par do Duo não vê nem o
     bloco, venha o texto do servidor (antigo) ou não (novo). A identidade é a do
     cartão de entrada (abas.js); sem saber quem é o dono, não mostra. */
  function souDono(missao) {
    return !!(window.NexusAbas && typeof NexusAbas.souDono === "function" && NexusAbas.souDono(missao));
  }

  function pintarNaMissao(missao) {
    var secao = el("contexto-missao");
    if (!secao) return;
    if (!missao || missao.id == null || !souDono(missao)) {
      missaoDaTela = null;
      secao.hidden = true;
      return;
    }
    missaoDaTela = { id: missao.id, solo: String(missao.mode || "solo") === "solo", context: typeof missao.context === "string" ? missao.context : "" };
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
