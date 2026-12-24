/* Conversa do Grande Irmão no Hoje (reunião de 28/11; bug B1 de 30/11).
   Só no Solo, atrás de interruptor, no máximo 4 trocas por dia.
   - A pergunta enviada aparece acima da resposta, só na tela (textContent).
   - Nada do que é escrito fica neste aparelho: só um contador com o dia, sem
     pergunta, sem resposta e sem nome.
   - O contador muda com o que o servidor devolve: «uses_left», se vier; senão,
     uma troca a menos só quando a resposta é da IA. Resposta reserva
     (source: "fallback") não conta. Limite do servidor (daily_limit) zera.
   - Crise: nada da pergunta fica na tela, o campo fica vazio e a ajuda abre. */

(function () {
  var LIMITE = 4;
  var CHAVE_USO = "nexus_v2_assistente_uso";
  var TEXTO_LIMITE = "Restam 4 respostas hoje.";
  /* Contador: «Restam {n}» e «Resta 1» aprovados pelo Isaac em 01/12. */
  var TEXTOS = {
    restam: "Restam {n} respostas hoje.",
    restaUma: "Resta 1 resposta hoje.",
    acabou: "As 4 respostas de hoje acabaram. Amanhã tem mais.",
    respondendo: "Respondendo…",
    semResposta: "Não foi possível responder agora. Tente de novo.",
    semRede: "Sem internet. A pergunta não foi enviada.",
    /* Missão terminada (409 mission_ended do servidor, PR 64): a frase vem do
       servidor; esta é a cópia local, igual, aprovada pelo Isaac em 01/12. */
    missaoTerminada: "Esta missão já terminou, então o Grande Irmão não responde mais sobre ela. Para ele te acompanhar, comece uma missão nova."
  };
  /* Texto que já existe no servidor (decisão de 22/11), não frase nova. */
  var TEXTO_CRISE = "Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";
  /* Cópia da frase do servidor (PR 89, Isaac em 22/12), só para o exemplo de
     localhost: na tela vale sempre a que o servidor manda. */
  var TEXTO_CRISE_RESPOSTA = "Não vou mostrar a resposta agora. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";
  var missaoId = null;
  /* Só o dono da missão pode escrever a descrição (404 para os outros). */
  var podeDescrever = false;
  var ocupado = false;
  var ligado = false;
  /* A pergunta que esperou o contexto: só na memória da página, nunca no aparelho. */
  var pendente = "";
  /* Só no exemplo de localhost: depois de guardar, o exemplo responde normal. */
  var contextoDeExemploGuardado = false;
  var atualizarContadorContexto = function () {};

  function diaDeHoje() {
    return new Date().toISOString().slice(0, 10);
  }

  function usoDeHoje() {
    try {
      var bruto = localStorage.getItem(CHAVE_USO);
      if (!bruto) return 0;
      var dados = JSON.parse(bruto);
      if (!dados || dados.dia !== diaDeHoje() || typeof dados.n !== "number") return 0;
      return Math.max(0, Math.min(LIMITE, dados.n));
    } catch (erro) {
      return 0;
    }
  }

  function guardarUso(n) {
    try {
      localStorage.setItem(CHAVE_USO, JSON.stringify({ dia: diaDeHoje(), n: n }));
    } catch (erro) {}
  }

  /* Quantas trocas restam pelo que o servidor disse: «uses_left» (PR 62 do
     servidor). Só sem o campo (servidor antigo) vale o contador local. */
  function restantesDoServidor(dados) {
    var valor = dados && dados.uses_left;
    if (typeof valor !== "number" || !isFinite(valor)) return null;
    return Math.max(0, Math.min(LIMITE, Math.floor(valor)));
  }

  /* Uso depois da resposta: o servidor manda; sem número, só a IA conta. */
  function usoDepois(dados, usoAntes) {
    var restam = restantesDoServidor(dados);
    if (restam !== null) return LIMITE - restam;
    if (dados && dados.fallback_reason === "daily_limit") return LIMITE;
    if (!dados || dados.source === "fallback" || dados.source === "crisis" || dados.crisis === true) return usoAntes;
    /* Pedido de contexto (PR 63): não é resposta e não gasta. */
    if (dados.source === "needs_context" || dados.needs_context === true) return usoAntes;
    return Math.min(LIMITE, usoAntes + 1);
  }

  function textoDoLimite(uso) {
    var restam = LIMITE - uso;
    if (restam <= 0) return TEXTOS.acabou;
    if (restam === 1) return TEXTOS.restaUma;
    if (restam === LIMITE) return TEXTO_LIMITE;
    return TEXTOS.restam.replace("{n}", String(restam));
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

  function mostrarPergunta(texto) {
    var troca = elemento("assistente-troca");
    var feita = elemento("assistente-feita");
    if (feita) feita.textContent = texto || "";
    if (troca) troca.hidden = !texto;
  }

  /* Denúncia (E2): só em resposta de verdade da IA, nunca em reserva, crise,
     limite ou pedido de contexto. O servidor manda source "ai". */
  function respostaDaIa(dados) {
    if (!dados || dados.crisis === true || dados.needs_context === true) return false;
    if (dados.source !== "ai" && dados.source !== "openai") return false;
    if (dados.fallback_reason) return false;
    return typeof dados.answer === "string" && dados.answer.trim() !== "";
  }

  function esconderDenuncia() {
    var lugar = elemento("assistente-denunciar");
    if (!lugar) return;
    lugar.replaceChildren();
    lugar.hidden = true;
  }

  function mostrarDenuncia(texto) {
    var lugar = elemento("assistente-denunciar");
    if (!lugar || !window.NexusDenunciaIa) return;
    lugar.replaceChildren(NexusDenunciaIa.botao(texto, "assistente-resposta"));
    lugar.hidden = false;
  }

  function mostrarCrise(resposta, ajuda, aviso, dados) {
    /* A pergunta que disparou a crise não fica na tela. */
    mostrarPergunta("");
    esconderDenuncia();
    /* A frase vem do servidor: a da pergunta (TEXTO_CRISE) ou, quando é a
       RESPOSTA da IA que acende o alerta (PR 89), «Não vou mostrar a resposta
       agora…». Sem frase do servidor, a cópia local da pergunta. */
    resposta.textContent = dados && typeof dados.message === "string" && dados.message ? dados.message : TEXTO_CRISE;
    aviso.hidden = true;
    aviso.textContent = "";
    ajuda.hidden = false;
    var secao = elemento("assistente");
    if (secao) secao.classList.add("crise");
    /* Crise nunca mostra urso, nem no escuro. */
    var urso = elemento("urso-hoje");
    if (urso) urso.hidden = true;
    var dorme = elemento("urso-livre");
    if (dorme) dorme.hidden = true;
    /* Se o aceno surpresa esperava a hora, desiste, e hoje não há outro. */
    try {
      nexusAjudaApareceu();
      if (window.NexusUrso) window.NexusUrso.esconder(urso);
    } catch (erro) {}
    var form = elemento("assistente-form");
    if (form) form.hidden = true;
    var limite = elemento("assistente-limite");
    if (limite) limite.hidden = true;
    ajuda.focus();
  }

  /* Só em localhost (?cenario=assistente...): respostas de exemplo, sem rede. */
  function respostaDeExemplo() {
    var nome = cenario();
    var exemplo = window.NexusDevIa && typeof NexusDevIa.exemplo === "function" ? NexusDevIa.exemplo().text : "";
    if (nome === "assistente-crise") return { crisis: true, answer: "", source: "crisis" };
    /* A resposta da IA acendeu o alerta (PR 89 do servidor): frase própria. */
    if (nome === "assistente-crise-resposta") return { crisis: true, answer: TEXTO_CRISE_RESPOSTA, message: TEXTO_CRISE_RESPOSTA, source: "crisis" };
    if (nome === "assistente-limite") return { answer: "", source: "fallback", fallback_reason: "daily_limit" };
    if (nome === "assistente-reserva") return { answer: exemplo, source: "fallback", fallback_reason: "openai_unavailable" };
    if (nome === "assistente-restam") return { answer: exemplo, source: "openai", uses_left: 1 };
    if (nome === "assistente-terminada") return { _http409: true };
    if (/^assistente-contexto/.test(nome) && !contextoDeExemploGuardado) {
      var pergunta = "Antes, me conte em duas linhas: o que é “Ler uma página por dia” e onde você está?";
      return { answer: pergunta, context_question: pergunta, source: "needs_context", needs_context: true, uses_left: LIMITE - usoDeHoje() };
    }
    return { answer: exemplo, source: "openai" };
  }

  function permitirEnvio(alcancado) {
    var form = elemento("assistente-form");
    var fixo = elemento("assistente-limite");
    var uso = alcancado === true ? LIMITE : usoDeHoje();
    var limite = uso >= LIMITE;
    if (form) form.hidden = limite;
    /* No limite, a frase vai para o aviso (role=status) e o campo some. */
    var aviso = elemento("assistente-aviso");
    if (aviso) {
      aviso.hidden = !limite;
      aviso.textContent = limite ? TEXTOS.acabou : "";
    }
    if (fixo) {
      fixo.hidden = limite;
      fixo.textContent = textoDoLimite(uso);
    }
  }

  function definirEnviando(ligar) {
    var botao = elemento("assistente-enviar");
    var campo = elemento("assistente-pergunta");
    if (botao) {
      botao.disabled = ligar;
      botao.setAttribute("aria-busy", ligar ? "true" : "false");
    }
    if (campo) campo.readOnly = ligar;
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
    var emExemplo = NexusAbas.emDev() && /^assistente/.test(cenario());
    if (!emExemplo && navigator.onLine === false) {
      aviso.hidden = false;
      aviso.textContent = TEXTOS.semRede;
      return;
    }
    ocupado = true;
    definirEnviando(true);
    if (campo) campo.value = "";
    if (ajuda) ajuda.hidden = true;
    if (aviso) {
      aviso.hidden = true;
      aviso.textContent = "";
    }
    var secao = elemento("assistente");
    if (secao) secao.classList.remove("crise");
    var usoAntes = usoDeHoje();
    esconderDenuncia();
    mostrarPergunta(texto);
    if (resposta) resposta.textContent = TEXTOS.respondendo;

    try {
      var dados;
      if (emExemplo && respostaDeExemplo()._http409 !== true) {
        dados = respostaDeExemplo();
      } else if (emExemplo) {
        /* Só em localhost: a mesma resposta 409 do servidor, para o print. */
        if (resposta) resposta.textContent = TEXTOS.missaoTerminada;
        permitirEnvio();
        return;
      } else {
        var pedido = await NexusApi.perguntarAssistente(missaoId, texto);
        /* Missão terminada: frase calma do servidor, sem gastar resposta e
           sem fechar o campo. uses_left, se vier, manda no contador. */
        if (pedido && pedido.status === 409 && pedido.dados && pedido.dados.code === "mission_ended") {
          if (resposta) resposta.textContent = pedido.erro || TEXTOS.missaoTerminada;
          var restam = restantesDoServidor(pedido.dados);
          if (restam !== null) guardarUso(LIMITE - restam);
          permitirEnvio();
          return;
        }
        if (!pedido || !pedido.ok || !pedido.dados) {
          if (resposta) resposta.textContent = pedido && pedido.semRede ? TEXTOS.semRede : TEXTOS.semResposta;
          return;
        }
        dados = pedido.dados;
      }
      if (dados.crisis === true) {
        mostrarCrise(resposta, ajuda, aviso, dados);
        return;
      }
      /* Falta contexto: o Nexus pergunta antes de chutar (não gasta). */
      if (dados.needs_context === true && !podeDescrever) {
        /* Pedido que esta pessoa não pode atender (servidor antigo): não aparece. */
        if (resposta) resposta.textContent = TEXTOS.semResposta;
        return;
      }
      if (dados.needs_context === true) {
        guardarUso(usoDepois(dados, usoAntes));
        pedirContexto(dados, texto);
        return;
      }
      /* Sem chave, o texto fixo do servidor não é resposta da IA e não conta. */
      if (dados.fallback_reason === "missing_api_key") {
        if (resposta) resposta.textContent = TEXTOS.semResposta;
        return;
      }
      if (dados.fallback_reason === "daily_limit") {
        guardarUso(LIMITE);
        mostrarPergunta("");
        if (resposta) resposta.textContent = "";
        esconderDenuncia();
    esconderDenuncia();
        permitirEnvio(true);
        return;
      }
      guardarUso(usoDepois(dados, usoAntes));
      if (resposta) resposta.textContent = typeof dados.answer === "string" && dados.answer ? dados.answer : TEXTOS.semResposta;
      if (respostaDaIa(dados)) mostrarDenuncia(dados.answer);
      permitirEnvio();
    } catch (erro) {
      /* Erro técnico não aparece: só a frase calma. */
      if (resposta) resposta.textContent = TEXTOS.semResposta;
    } finally {
      ocupado = false;
      definirEnviando(false);
    }
  }

  /* ---------- Contexto (decisão de 01/12) ---------- */

  function mostrarContexto(aberto) {
    var caixa = elemento("assistente-contexto");
    var form = elemento("assistente-form");
    if (caixa) caixa.hidden = !aberto;
    if (aberto && form) form.hidden = true;
  }

  function pedirContexto(dados, perguntaFeita) {
    pendente = perguntaFeita || "";
    var resposta = elemento("assistente-resposta");
    if (resposta) resposta.textContent = "";
    esconderDenuncia();
    var pergunta = elemento("assistente-contexto-pergunta");
    var texto = typeof dados.context_question === "string" && dados.context_question ? dados.context_question : dados.answer;
    if (pergunta) pergunta.textContent = typeof texto === "string" ? texto : "";
    var alerta = elemento("assistente-contexto-alerta");
    if (alerta) {
      alerta.hidden = true;
      alerta.textContent = "";
    }
    var campo = elemento("assistente-contexto-campo");
    if (campo) campo.value = "";
    atualizarContadorContexto();
    var deNovo = elemento("assistente-de-novo");
    if (deNovo) deNovo.hidden = true;
    mostrarContexto(true);
    permitirEnvio();
    mostrarContexto(true);
    if (campo) campo.focus();
  }

  function definirGuardando(ligar) {
    var botao = elemento("assistente-contexto-guardar");
    var campo = elemento("assistente-contexto-campo");
    if (botao) {
      botao.disabled = ligar;
      botao.setAttribute("aria-busy", ligar ? "true" : "false");
      botao.textContent = ligar ? NexusContexto.TEXTOS.guardando : NexusContexto.TEXTOS.guardar;
    }
    if (campo) campo.readOnly = ligar;
  }

  async function guardarContexto(evento) {
    evento.preventDefault();
    var botao = elemento("assistente-contexto-guardar");
    if (!missaoId || (botao && botao.getAttribute("aria-busy") === "true")) return;
    var campo = elemento("assistente-contexto-campo");
    var alerta = elemento("assistente-contexto-alerta");
    var valor = campo ? NexusContexto.texto(campo.value) : "";
    if (!valor) {
      if (campo) campo.focus();
      return;
    }
    if (alerta) {
      alerta.hidden = true;
      alerta.textContent = "";
    }
    definirGuardando(true);
    var r;
    try {
      r = await NexusContexto.guardar(missaoId, valor);
    } finally {
      definirGuardando(false);
    }
    if (r.tipo === "crise") {
      /* Nada foi gravado: o campo e a pergunta esperando saem, e a ajuda abre. */
      if (campo) campo.value = "";
      atualizarContadorContexto();
      pendente = "";
      mostrarPergunta("");
      NexusContexto.abrirAjuda();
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
    if (campo) campo.value = "";
    atualizarContadorContexto();
    contextoDeExemploGuardado = true;
    mostrarContexto(false);
    permitirEnvio();
    var ok = elemento("assistente-contexto-ok");
    if (ok) {
      ok.textContent = r.texto;
      ok.hidden = false;
    }
    var deNovo = elemento("assistente-de-novo");
    if (deNovo) {
      deNovo.hidden = !pendente;
      /* Mostra qual pergunta volta (revisão da Clara, texto aprovado em 01/12). */
      deNovo.textContent = NexusContexto.TEXTOS.perguntarDeNovo.replace("{pergunta}", pendente);
      if (pendente) deNovo.focus();
      else {
        var pergunta = elemento("assistente-pergunta");
        if (pergunta) pergunta.focus();
      }
    }
  }

  /* «Perguntar de novo»: a mesma pergunta, num toque. */
  function perguntarDeNovo() {
    var campo = elemento("assistente-pergunta");
    var deNovo = elemento("assistente-de-novo");
    if (!pendente || !campo) return;
    campo.value = pendente;
    pendente = "";
    if (deNovo) deNovo.hidden = true;
    var ok = elemento("assistente-contexto-ok");
    if (ok) {
      ok.hidden = true;
      ok.textContent = "";
    }
    return enviar({ preventDefault: function () {} });
  }

  /* ---------- Várias missões (decisão de 30/11; spec da Clara de 01/12) ----------
     A conversa fala de uma missão Solo por vez. «Trocar missão» só com 2 ou
     mais missões Solo. A escolha fica só na memória da página. O limite de 4
     respostas é da pessoa, não da missão.
     Bug B7 (decisão de 06/12): nunca escolher sozinho uma Solo em dia livre
     quando outra Solo tem dia hoje. Ordem: a escolhida na tela; a aberta no
     Hoje, se for Solo com dia hoje; a Solo com dia hoje registrada por
     último; sem nenhuma com dia hoje, a aberta (se Solo) ou a registrada por
     último. Quando a aberta é Duo/Rival ou nenhuma Solo tem dia hoje, aparece
     a frase aprovada pelo Isaac em 06/12 (no hoje.html, «assistente-so-solo»). */
  var TEXTO_SOBRE = "Falando sobre: {missao}";
  var escolhaDaTela = null;
  var solosDoDia = [];
  var trocarLigado = false;

  function ehSolo(m) {
    return !!m && m.modo === "solo" && typeof m.id === "number";
  }

  /* Dia livre já registrado conta como dia de hoje (como no Hoje). */
  function temDiaHoje(m) {
    return !!m && (m.diaLivre !== true || m.hojeFeito === true);
  }

  /* Quantos dias desde o último registro (0 = hoje); sem registro, fica por último. */
  function diasDesdeRegistro(m) {
    var feitos = Array.isArray(m.feitos) ? m.feitos.filter(function (d) { return typeof d === "number"; }) : [];
    if (m.hojeFeito === true) return 0;
    if (!feitos.length || typeof m.dia !== "number") return Infinity;
    return Math.max(0, m.dia - Math.max.apply(null, feitos));
  }

  /* A registrada por último; empate fica na ordem do Hoje. */
  function registradaPorUltimo(lista) {
    var melhor = null;
    lista.forEach(function (m) {
      if (!melhor || diasDesdeRegistro(m) < diasDesdeRegistro(melhor)) melhor = m;
    });
    return melhor;
  }

  function escolher(modelo, varias) {
    solosDoDia = Array.isArray(varias) ? varias.filter(ehSolo) : [];
    if (escolhaDaTela != null) {
      var mantida = solosDoDia.filter(function (m) { return m.id === escolhaDaTela; })[0];
      if (mantida) return mantida;
    }
    if (!solosDoDia.length) return ehSolo(modelo) ? modelo : null;
    var comDia = solosDoDia.filter(temDiaHoje);
    var grupo = comDia.length ? comDia : solosDoDia;
    if (ehSolo(modelo)) {
      var aberta = grupo.filter(function (m) { return m.id === modelo.id; })[0];
      if (aberta) return aberta;
    }
    return registradaPorUltimo(grupo);
  }

  /* A frase só com várias missões: a aberta não é Solo, ou nenhuma Solo tem dia hoje.
     Grande Irmão do Duo (bloco A, 07/12): com a aberta em Duo ou Rival com par
     ativo, a frase Solo sai e entra a linha da dupla ou a do Rival. */
  function avisarSoSolo(modelo, comVarias) {
    if (duoAberta(modelo) || rivalAberta(modelo)) return false;
    return comVarias && (!ehSolo(modelo) || !solosDoDia.some(temDiaHoje));
  }

  /* parAtivo vem do Hoje (NexusChat.temPar): Duo à espera do par não conta. */
  function duoAberta(modelo) {
    return !!modelo && modelo.parAtivo === true && (modelo.modo === "parceiro" || modelo.modo === "duo");
  }

  function rivalAberta(modelo) {
    return !!modelo && modelo.parAtivo === true && modelo.modo === "rival";
  }

  /* A linha da dupla (com o link) ou a do Rival. Texto de grande-irmao-duo-textos.js. */
  function pintarDupla(modelo, mostrar) {
    var G = window.NexusGiDuo;
    var duo = mostrar && !!G && duoAberta(modelo);
    var rival = mostrar && !!G && rivalAberta(modelo);
    var bloco = elemento("assistente-dupla");
    var missao = elemento("assistente-dupla-missao");
    var texto = elemento("assistente-dupla-texto");
    var link = elemento("assistente-dupla-link");
    var linhaRival = elemento("assistente-rival");
    if (bloco) bloco.hidden = !(duo || rival);
    /* O nome da missão aberta (dado do contrato), para «Esta missão» ter dono. */
    if (missao) missao.textContent = (duo || rival) && modelo && typeof modelo.titulo === "string" ? modelo.titulo : "";
    if (texto) {
      texto.hidden = !duo;
      texto.textContent = duo ? G.TEXTOS.hojeDuo : "";
    }
    if (link) {
      link.hidden = !duo;
      link.textContent = duo ? G.TEXTOS.abrir : "";
      if (duo) link.setAttribute("href", G.endereco(modelo.id));
    }
    if (linhaRival) {
      linhaRival.hidden = !rival;
      linhaRival.textContent = rival ? G.TEXTOS.rival : "";
    }
  }

  /* Sem missão Solo para conversar (só a dupla ou o Rival): fica só o título
     e a linha; o campo, o contador e o aviso de IA saem. */
  var PARTES_SOLO = ["assistente-sobre", "assistente-so-solo", "assistente-trocar", "assistente-escolha", "assistente-explica", "assistente-ia",
    "assistente-troca", "assistente-form", "assistente-limite", "assistente-contexto", "assistente-contexto-ok", "assistente-de-novo",
    "assistente-aviso", "assistente-ajuda"];
  function esconderPartesSolo(esconder) {
    PARTES_SOLO.forEach(function (id) {
      var el = elemento(id);
      if (!el) return;
      if (esconder) el.hidden = true;
      else if (id === "assistente-explica" || id === "assistente-ia") el.hidden = false;
    });
    var resposta = elemento("assistente-resposta");
    if (resposta && esconder) {
      resposta.textContent = "";
      esconderDenuncia();
    }
  }

  function diaDe(m) {
    var dia = typeof m.diaMostrado === "number" ? m.diaMostrado : m.dia;
    return "Dia " + dia + " de " + (m.duracao || 30);
  }

  function fecharEscolha() {
    var caixa = elemento("assistente-escolha");
    var botao = elemento("assistente-trocar");
    if (caixa) caixa.hidden = true;
    if (botao) botao.setAttribute("aria-expanded", "false");
  }

  function pintarSobre(escolhida, varias, modelo) {
    var sobre = elemento("assistente-sobre");
    var botao = elemento("assistente-trocar");
    var opcoes = elemento("assistente-opcoes");
    var comVarias = Array.isArray(varias) && varias.length >= 2;
    if (sobre) {
      sobre.hidden = !comVarias;
      sobre.textContent = comVarias ? TEXTO_SOBRE.replace("{missao}", escolhida.titulo) : "";
    }
    var soSolo = elemento("assistente-so-solo");
    var avisar = avisarSoSolo(modelo, comVarias);
    if (soSolo) soSolo.hidden = !avisar;
    var campo = elemento("assistente-pergunta");
    if (campo && campo.setAttribute) {
      campo.setAttribute("aria-describedby", avisar && soSolo ? "assistente-so-solo assistente-explica" : "assistente-explica");
    }
    var podeTrocar = comVarias && solosDoDia.length >= 2;
    if (botao) botao.hidden = !podeTrocar;
    fecharEscolha();
    if (!opcoes) return;
    opcoes.replaceChildren();
    if (!podeTrocar) return;
    solosDoDia.forEach(function (m) {
      var rotulo = document.createElement("label");
      rotulo.className = "assistente-opcao";
      var radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "assistente-missao";
      radio.value = String(m.id);
      radio.checked = m.id === escolhida.id;
      var textos = document.createElement("span");
      textos.className = "assistente-opcao-textos";
      var nome = document.createElement("span");
      nome.className = "assistente-opcao-nome";
      nome.textContent = m.titulo;
      var dia = document.createElement("span");
      dia.className = "assistente-opcao-dia";
      dia.textContent = diaDe(m);
      textos.appendChild(nome);
      textos.appendChild(dia);
      rotulo.appendChild(radio);
      rotulo.appendChild(textos);
      radio.addEventListener("change", function () {
        if (!radio.checked || ocupado) return;
        trocarPara(m);
      });
      opcoes.appendChild(rotulo);
    });
  }

  function trocarPara(m) {
    escolhaDaTela = m.id;
    missaoId = m.id;
    podeDescrever = m.souDono === true;
    var resposta = elemento("assistente-resposta");
    if (resposta) resposta.textContent = "";
    esconderDenuncia();
    mostrarPergunta("");
    var campo = elemento("assistente-pergunta");
    if (campo) campo.value = "";
    pendente = "";
    mostrarContexto(false);
    var sobre = elemento("assistente-sobre");
    if (sobre) sobre.textContent = TEXTO_SOBRE.replace("{missao}", m.titulo);
    fecharEscolha();
    var botao = elemento("assistente-trocar");
    if (botao) botao.focus();
  }

  function ligarTrocar() {
    if (trocarLigado) return;
    var botao = elemento("assistente-trocar");
    if (!botao) return;
    botao.addEventListener("click", function () {
      var caixa = elemento("assistente-escolha");
      if (!caixa) return;
      var abrir = caixa.hidden;
      caixa.hidden = !abrir;
      botao.setAttribute("aria-expanded", abrir ? "true" : "false");
      if (abrir) {
        var marcado = caixa.querySelector("input:checked") || caixa.querySelector("input");
        if (marcado) marcado.focus();
      }
    });
    trocarLigado = true;
  }

  function preparar(modelo, semRede, varias) {
    var secao = elemento("assistente");
    if (!secao) return;
    var escolhida = escolher(modelo, varias);
    var ligadoAqui = !semRede && NexusAbas.assistenteAtivo();
    var comDupla = duoAberta(modelo) || rivalAberta(modelo);
    var aberto = ligadoAqui && (!!escolhida || comDupla);
    secao.hidden = !aberto;
    pintarDupla(modelo, aberto);
    /* Com Solo embaixo, o bloco da dupla ganha um fio que separa os dois. */
    var blocoDupla = elemento("assistente-dupla");
    if (blocoDupla && blocoDupla.classList) {
      if (escolhida && comDupla) blocoDupla.classList.add("com-solo");
      else blocoDupla.classList.remove("com-solo");
    }
    if (!aberto || !escolhida) {
      missaoId = null;
      if (aberto) esconderPartesSolo(true);
      return;
    }
    esconderPartesSolo(false);
    missaoId = escolhida.id;
    podeDescrever = escolhida.souDono === true;
    ligarTrocar();
    pintarSobre(escolhida, varias, modelo);
    var resposta = elemento("assistente-resposta");
    var ajuda = elemento("assistente-ajuda");
    var aviso = elemento("assistente-aviso");
    if (resposta) resposta.textContent = "";
    esconderDenuncia();
    mostrarPergunta("");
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
    pendente = "";
    mostrarContexto(false);
    ["assistente-contexto-ok", "assistente-de-novo"].forEach(function (id) {
      var el = elemento(id);
      if (el) el.hidden = true;
    });
    permitirEnvio();
    if (!ligado) {
      var form = elemento("assistente-form");
      if (form) form.addEventListener("submit", enviar);
      var caixa = elemento("assistente-contexto");
      if (caixa) caixa.addEventListener("submit", guardarContexto);
      var deNovo = elemento("assistente-de-novo");
      if (deNovo) deNovo.addEventListener("click", perguntarDeNovo);
      if (window.NexusContexto && typeof document.querySelectorAll === "function") NexusContexto.aplicar(secao);
      if (window.NexusNota) atualizarContadorContexto = window.NexusNota.ligar("assistente-contexto-campo", "assistente-contexto-contador", "assistente-contexto-limite");
      ligado = true;
    }
  }

  /* A tela da dupla soma no mesmo limite (o servidor manda uses_left): o
     contador deste aparelho acompanha, para o Hoje não mostrar um número velho.
     Só o número e o dia; nada da pergunta. */
  function anotarRestantes(valor) {
    var restam = restantesDoServidor({ uses_left: valor });
    if (restam !== null) guardarUso(LIMITE - restam);
  }

  window.NexusAssistente = {
    preparar: preparar,
    anotarRestantes: anotarRestantes,
    TEXTO_CRISE: TEXTO_CRISE,
    LIMITE: LIMITE,
    TEXTOS: TEXTOS,
    usoDepois: usoDepois,
    perguntarDeNovo: perguntarDeNovo,
    textoDoLimite: textoDoLimite
  };
})();
