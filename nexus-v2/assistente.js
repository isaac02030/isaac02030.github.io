/* Conversa do Grande Irmão no Hoje (reunião de 28/11).
   Só no Solo, atrás de interruptor, no máximo 4 trocas por dia.
   Nada do que é escrito fica neste aparelho: só um contador com o dia, sem
   pergunta, sem resposta e sem nome. A rede continua fechada até a revisão. */

(function () {
  var LIMITE = 4;
  var CHAVE_USO = "nexus_v2_assistente_uso";
  var TEXTO_LIMITE = "Você tem 4 respostas hoje.";
  /* Texto que já existe no servidor (decisão de 22/11), não frase nova. */
  var TEXTO_CRISE = "Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";
  var missaoId = null;
  var ocupado = false;
  var ligado = false;

  function diaDeHoje() {
    return new Date().toISOString().slice(0, 10);
  }

  function usoDeHoje() {
    try {
      var bruto = localStorage.getItem(CHAVE_USO);
      if (!bruto) return 0;
      var dados = JSON.parse(bruto);
      if (!dados || dados.dia !== diaDeHoje() || typeof dados.n !== "number") return 0;
      return dados.n;
    } catch (erro) {
      return 0;
    }
  }

  function guardarUso(n) {
    try {
      localStorage.setItem(CHAVE_USO, JSON.stringify({ dia: diaDeHoje(), n: n }));
    } catch (erro) {}
  }

  function elemento(id) {
    return document.getElementById(id);
  }

  function cenario() {
    try {
      return new URLSearchParams(location.search).get("cenario") || "";
    } catch (erro) {
      return "";
    }
  }

  function mostrarCrise(resposta, ajuda, aviso) {
    resposta.textContent = TEXTO_CRISE;
    aviso.hidden = true;
    aviso.textContent = "";
    ajuda.hidden = false;
    var secao = elemento("assistente");
    if (secao) secao.classList.add("crise");
    /* Crise nunca mostra urso, nem no escuro. */
    var urso = elemento("urso-hoje");
    if (urso) urso.hidden = true;
    var form = elemento("assistente-form");
    if (form) form.hidden = true;
  }

  function respostaDeExemplo(texto) {
    var nome = cenario();
    if (nome === "assistente-crise") return { crisis: true, answer: "" };
    if (nome === "assistente-limite") return { answer: "", fallback_reason: "daily_limit" };
    return {
      answer: window.NexusDevIa && typeof NexusDevIa.exemplo === "function"
        ? NexusDevIa.exemplo().text
        : ""
    };
  }

  function permitirEnvio(alcancado) {
    var form = elemento("assistente-form");
    var fixo = elemento("assistente-limite");
    var limite = alcancado === true || usoDeHoje() >= LIMITE;
    if (form) form.hidden = limite;
    /* A frase aprovada aparece uma vez: no alto antes, no aviso depois. */
    var aviso = elemento("assistente-aviso");
    if (aviso) {
      aviso.hidden = !limite;
      aviso.textContent = limite ? TEXTO_LIMITE : "";
    }
    if (fixo) fixo.hidden = limite;
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (ocupado || !missaoId) return;
    var campo = elemento("assistente-pergunta");
    var texto = campo && campo.value ? campo.value.trim() : "";
    if (!texto) return;
    var resposta = elemento("assistente-resposta");
    var ajuda = elemento("assistente-ajuda");
    var aviso = elemento("assistente-aviso");
    ocupado = true;
    if (campo) campo.value = "";
    if (ajuda) ajuda.hidden = true;
    var secao = elemento("assistente");
    if (secao) secao.classList.remove("crise");

    try {
      var dados;
      if (NexusAbas.emDev() && /^assistente/.test(cenario())) {
        dados = respostaDeExemplo(texto);
      } else {
        var pedido = await NexusApi.perguntarAssistente(missaoId, texto);
        if (!pedido || !pedido.ok || !pedido.dados) return;
        dados = pedido.dados;
      }
      if (dados.crisis === true) {
        mostrarCrise(resposta, ajuda, aviso);
        return;
      }
      /* Sem chave, o texto fixo do servidor não é resposta da IA e não conta. */
      if (dados.fallback_reason === "missing_api_key") {
        if (resposta) resposta.textContent = "";
        return;
      }
      if (dados.fallback_reason === "daily_limit") {
        guardarUso(LIMITE);
        permitirEnvio(true);
        return;
      }
      guardarUso(usoDeHoje() + 1);
      if (resposta) resposta.textContent = typeof dados.answer === "string" ? dados.answer : "";
    } catch (erro) {
      /* Erro técnico não aparece: a última frase continua na tela. */
    } finally {
      ocupado = false;
    }
  }

  function preparar(modelo, semRede) {
    var secao = elemento("assistente");
    if (!secao) return;
    var aberto = !semRede && modelo && modelo.modo === "solo" && typeof modelo.id === "number" && NexusAbas.assistenteAtivo();
    secao.hidden = !aberto;
    if (!aberto) {
      missaoId = null;
      return;
    }
    missaoId = modelo.id;
    var resposta = elemento("assistente-resposta");
    var limite = elemento("assistente-limite");
    var ajuda = elemento("assistente-ajuda");
    var aviso = elemento("assistente-aviso");
    if (resposta) resposta.textContent = "";
    if (limite) {
      limite.hidden = false;
      limite.textContent = TEXTO_LIMITE;
    }
    if (ajuda) ajuda.hidden = true;
    if (aviso) {
      aviso.hidden = true;
      aviso.textContent = "";
    }
    var campo = elemento("assistente-pergunta");
    if (campo) campo.value = "";
    if (secao) secao.classList.remove("crise");
    var urso = elemento("urso-hoje");
    if (urso) urso.hidden = false;
    permitirEnvio();
    if (!ligado) {
      var form = elemento("assistente-form");
      if (form) form.addEventListener("submit", enviar);
      ligado = true;
    }
  }

  window.NexusAssistente = {
    preparar: preparar,
    LIMITE: LIMITE
  };
})();
