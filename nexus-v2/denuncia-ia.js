/* Denunciar uma resposta do Grande Irmão (E2, decisão do Isaac de 22/12;
   plano do Vitrúvio, play-store/e2-plano-vitruvio.md no conselho).
   - O botão só aparece em resposta de verdade da IA (o Hoje e a tela da dupla
     decidem quando). Nunca em resposta reserva, crise, limite ou pedido de
     contexto. A tela de frase fixa (grande-irmao.html) não tem botão.
   - Um diálogo só, montado aqui por textContent: 4 motivos, sem campo de texto,
     e o aviso de que o texto da resposta vai para a equipe.
   - Manda só { answer, reason } para POST /api/feedback/ai-report (PR 90 do
     servidor). Nada fica neste aparelho.
   - Toque duplo envia uma vez. Falha de rede ou do servidor nunca diz «enviado».
   - Crise no trecho: o servidor grava só o motivo e devolve crisis; aqui
     aparece a frase do servidor e «Ver ajuda». */
(function () {
  var TEXTOS = {
    botao: "Denunciar resposta",
    titulo: "Denunciar resposta",
    aviso: "O texto desta resposta vai para a equipe do Nexus.",
    enviar: "Enviar denúncia",
    cancelar: "Cancelar",
    fechar: "Fechar",
    verAjuda: "Ver ajuda",
    /* Cópias das frases do servidor (PR 90), para quando ele não mandar a sua. */
    recebida: "Denúncia recebida. Obrigado por avisar.",
    recebidaCrise: "Denúncia recebida. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.",
    falhou: "Não foi possível enviar a denúncia agora. Tente de novo daqui a pouco."
  };
  /* «Sem internet. A denúncia não foi enviada.» já existe e mora só em
     comunidade-textos.js (checar-comunidade): lida de lá. */
  function textoSemRede() {
    return window.NexusComunidade && NexusComunidade.TEXTOS && NexusComunidade.TEXTOS.denunciaSemRede ? NexusComunidade.TEXTOS.denunciaSemRede : TEXTOS.falhou;
  }
  /* O código é o do servidor (AI_REPORT_REASONS). */
  var MOTIVOS = [
    { codigo: "ofensiva", rotulo: "Ofensiva" },
    { codigo: "perigosa", rotulo: "Perigosa" },
    { codigo: "errada", rotulo: "Errada" },
    { codigo: "outra", rotulo: "Outro motivo" }
  ];

  var dialogo = null;
  var partes = {};
  /* A resposta a denunciar: só na memória da página, até o diálogo fechar. */
  var respostaAtual = "";
  var quemAbriu = null;
  var enviando = false;

  function criar(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (typeof texto === "string") e.textContent = texto;
    return e;
  }

  function motivoEscolhido() {
    var marcado = dialogo ? dialogo.querySelector('input[name="motivo-ia"]:checked') : null;
    return marcado ? marcado.value : "";
  }

  function atualizarEnviar() {
    partes.enviar.disabled = enviando || !motivoEscolhido();
  }

  function avisar(texto) {
    partes.alerta.textContent = texto || "";
    partes.alerta.hidden = !texto;
  }

  function montar() {
    if (dialogo) return dialogo;
    dialogo = criar("dialog", "folha folha-ia");
    dialogo.id = "denuncia-ia";
    dialogo.setAttribute("aria-labelledby", "denuncia-ia-titulo");
    dialogo.setAttribute("aria-describedby", "denuncia-ia-aviso");

    var form = criar("form", "formulario");
    form.id = "form-denuncia-ia";
    form.setAttribute("method", "post");
    form.setAttribute("action", "#denunciar-resposta");
    form.noValidate = true;

    var grupo = criar("fieldset", "motivos");
    grupo.id = "denuncia-ia-motivos";
    var legenda = criar("legend", "folha-titulo", TEXTOS.titulo);
    legenda.id = "denuncia-ia-titulo";
    grupo.appendChild(legenda);
    var aviso = criar("p", "folha-aviso", TEXTOS.aviso);
    aviso.id = "denuncia-ia-aviso";
    grupo.appendChild(aviso);
    MOTIVOS.forEach(function (m) {
      var rotulo = criar("label", "motivo");
      var caixa = document.createElement("input");
      caixa.type = "radio";
      caixa.name = "motivo-ia";
      caixa.value = m.codigo;
      rotulo.appendChild(caixa);
      rotulo.appendChild(criar("span", "", m.rotulo));
      grupo.appendChild(rotulo);
    });
    form.appendChild(grupo);

    var alerta = criar("div", "alerta");
    alerta.id = "denuncia-ia-alerta";
    alerta.setAttribute("role", "alert");
    alerta.hidden = true;
    form.appendChild(alerta);

    var resultado = criar("p", "folha-resultado");
    resultado.id = "denuncia-ia-resultado";
    resultado.setAttribute("role", "status");
    resultado.setAttribute("tabindex", "-1");
    resultado.hidden = true;
    form.appendChild(resultado);

    var ajuda = criar("a", "btn btn-secundario assistente-ajuda", TEXTOS.verAjuda);
    ajuda.id = "denuncia-ia-ajuda";
    ajuda.href = "crise.html";
    ajuda.hidden = true;
    form.appendChild(ajuda);

    var botoes = criar("div", "folha-botoes");
    var enviar = criar("button", "btn btn-primario", TEXTOS.enviar);
    enviar.type = "submit";
    enviar.id = "denuncia-ia-enviar";
    enviar.setAttribute("aria-busy", "false");
    enviar.disabled = true;
    var cancelar = criar("button", "btn btn-secundario", TEXTOS.cancelar);
    cancelar.type = "button";
    cancelar.id = "denuncia-ia-cancelar";
    botoes.appendChild(enviar);
    botoes.appendChild(cancelar);
    form.appendChild(botoes);
    dialogo.appendChild(form);
    document.body.appendChild(dialogo);

    partes = { form: form, grupo: grupo, alerta: alerta, resultado: resultado, ajuda: ajuda, enviar: enviar, cancelar: cancelar };

    grupo.addEventListener("change", function () {
      avisar("");
      atualizarEnviar();
    });
    form.addEventListener("submit", function (evento) {
      evento.preventDefault();
      mandar();
    });
    cancelar.addEventListener("click", fechar);
    /* Esc não fecha no meio do envio. */
    dialogo.addEventListener("cancel", function (evento) {
      if (enviando) evento.preventDefault();
    });
    dialogo.addEventListener("close", depoisDeFechar);
    return dialogo;
  }

  function limparFormulario() {
    var lista = dialogo.querySelectorAll('input[name="motivo-ia"]');
    for (var i = 0; i < lista.length; i++) lista[i].checked = false;
    partes.grupo.hidden = false;
    partes.enviar.hidden = false;
    partes.cancelar.textContent = TEXTOS.cancelar;
    partes.resultado.hidden = true;
    partes.resultado.textContent = "";
    partes.ajuda.hidden = true;
    partes.ajuda.href = "crise.html";
    avisar("");
    atualizarEnviar();
  }

  function abrir(resposta, botao) {
    if (typeof resposta !== "string" || !resposta.trim()) return;
    montar();
    respostaAtual = resposta;
    quemAbriu = botao || null;
    limparFormulario();
    if (typeof dialogo.showModal === "function") dialogo.showModal();
    else dialogo.setAttribute("open", "");
    var primeiro = dialogo.querySelector('input[name="motivo-ia"]');
    if (primeiro) primeiro.focus();
  }

  function fechar() {
    if (!dialogo || enviando) return;
    if (typeof dialogo.close === "function" && dialogo.open) dialogo.close();
    else {
      dialogo.removeAttribute("open");
      depoisDeFechar();
    }
  }

  function depoisDeFechar() {
    respostaAtual = "";
    if (quemAbriu && document.body.contains(quemAbriu)) quemAbriu.focus();
    quemAbriu = null;
  }

  function definirEnviando(ligar) {
    enviando = ligar;
    partes.enviar.setAttribute("aria-busy", ligar ? "true" : "false");
    partes.cancelar.disabled = ligar;
    atualizarEnviar();
  }

  function mostrarFeito(texto, crise, dados) {
    partes.grupo.hidden = true;
    partes.enviar.hidden = true;
    partes.cancelar.textContent = TEXTOS.fechar;
    partes.resultado.textContent = texto;
    partes.resultado.hidden = false;
    if (crise) {
      var busca = window.NexusAbas ? NexusAbas.comTipoDeCrise(NexusAbas.busca(["tema"]), dados) : "";
      partes.ajuda.href = "crise.html" + busca;
      partes.ajuda.hidden = false;
      partes.ajuda.focus();
    } else {
      partes.resultado.focus();
    }
  }

  async function mandar() {
    var motivo = motivoEscolhido();
    if (enviando || !motivo || !respostaAtual) return;
    avisar("");
    definirEnviando(true);
    var r;
    try {
      r = await NexusApi.denunciarRespostaIa(respostaAtual, motivo);
    } catch (erro) {
      r = { ok: false, status: 0, erro: "", dados: {} };
    } finally {
      definirEnviando(false);
    }
    if (!r || r.sessaoEncerrada) return;
    var dados = r.dados || {};
    var frase = typeof dados.message === "string" && dados.message ? dados.message : "";
    if (r.ok && dados.saved === true) {
      if (dados.crisis === true) return mostrarFeito(frase || TEXTOS.recebidaCrise, true, dados);
      return mostrarFeito(frase || TEXTOS.recebida, false, dados);
    }
    /* Nada foi gravado: o diálogo fica aberto, com o motivo marcado. */
    if (r.semRede) return avisar(textoSemRede());
    avisar(!r.ok && typeof r.erro === "string" && r.erro ? r.erro : TEXTOS.falhou);
    partes.enviar.focus();
  }

  /* Botão ligado a uma resposta. A resposta fica no fecho, não no aparelho. */
  function botao(resposta, descritoPor) {
    var b = criar("button", "btn btn-texto denunciar-ia", TEXTOS.botao);
    b.type = "button";
    b.setAttribute("aria-haspopup", "dialog");
    if (descritoPor) b.setAttribute("aria-describedby", descritoPor);
    b.addEventListener("click", function () {
      abrir(resposta, b);
    });
    return b;
  }

  window.NexusDenunciaIa = {
    TEXTOS: TEXTOS,
    MOTIVOS: MOTIVOS,
    abrir: abrir,
    fechar: fechar,
    botao: botao
  };
})();
