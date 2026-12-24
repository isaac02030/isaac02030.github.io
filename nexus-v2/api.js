/* O endereço da API depende de onde a página está aberta.
   Neste computador (localhost, 127.0.0.1 ou [::1]) fica
   http://localhost:3000. Rode: node nexus-v2/dev/mock-api.js
   Em qualquer outro host, incluindo o domínio do beta, fala com
   o servidor de produção, sem barra no fim.
   O servidor antigo está desligado. Não aponte para ele. */
function nexusPaginaLocal() {
  var host = "";
  try {
    host = String(location.hostname || "").toLowerCase();
  } catch (erroHost) {
    host = "";
  }
  if (host.charAt(0) === "[" && host.charAt(host.length - 1) === "]") {
    host = host.slice(1, -1);
  }
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

var NEXUS_API_URL = nexusPaginaLocal()
  ? "http://localhost:3000"
  : "https://nexus-backend-production-3f61.up.railway.app";

function nexusUrl(caminho) {
  var base = String(NEXUS_API_URL || "").replace(/\/+$/, "");
  return base + caminho;
}

/* A tela Hoje lê ?cenario= na própria página e grava aqui.
   O servidor de verdade ignora esse parâmetro. O mock usa para trocar o estado. */
function caminhoComCenario(caminho) {
  var nome = "";
  if (typeof window !== "undefined" && typeof window.NEXUS_CENARIO === "string") {
    nome = window.NEXUS_CENARIO;
  }
  if (!/^[a-z0-9-]{1,40}$/.test(nome)) return caminho;
  return caminho + "?cenario=" + encodeURIComponent(nome);
}

/* Sessão (PR 26 do servidor): o login é conferido a cada pedido.
   401 com code "session_ended": a conta saiu ou a sessão acabou. Limpa a
   sessão deste aparelho (token, usuário e as cópias da missão; o tema fica),
   guarda o aviso para a tela de entrar e volta ao login.
   503 com code "auth_unavailable": o servidor não conseguiu conferir agora.
   Nada é apagado; o aviso aparece no topo da tela.
   Textos aprovados (iguais aos de legal-textos.js; a checagem confere). */
var NEXUS_TEXTO_SESSAO_ENCERRADA = "Sessão encerrada. Entre de novo.";
var NEXUS_TEXTO_SESSAO_INDISPONIVEL = "Não foi possível conferir sua sessão agora. Tente de novo em instantes.";
var NEXUS_CHAVE_AVISO_LOGIN = "nexus_v2_aviso_login";
/* Senha por e-mail: o token do link de confirmar o e-mail fica só nesta aba
   (sessionStorage) e atravessa o login e o 401, para a pessoa entrar e voltar
   à confirmação. Nunca vai para localStorage, log nem endereço. «Sair da conta»
   apaga. A página de confirmar apaga no 200 ou no 400. */
var NEXUS_CHAVE_CONFIRMAR_EMAIL = "nexus_v2_confirmar_email";
var NEXUS_CHAVE_ACEITE_OK = "nexus_v2_aceite_conferido";

/* «Já entrou neste aparelho»: só um sim, sem nada da conta. Gravado quando há
   sessão; continua depois de sair, para as boas-vindas não voltarem. */
function nexusMarcarJaEntrou() {
  try {
    if (localStorage.getItem("nexus_v2_token")) localStorage.setItem("nexus_v2_ja_entrou", "sim");
  } catch (erro) {}
}
nexusMarcarJaEntrou();

/* Opcional: uma lista de chaves da aba (sessionStorage) que atravessam a
   limpeza. Só o login usa, para o convite aberto antes de entrar.
   Primeiro lista, depois apaga: o navegador muda a ordem das chaves a cada
   remoção, e apagar durante a contagem deixava alguma para trás (23/12). */
function nexusLimparSessao() {
  var manter = Array.isArray(arguments[0]) ? arguments[0] : [];
  try {
    var chaves = [];
    for (var i = 0; i < localStorage.length; i += 1) chaves.push(localStorage.key(i));
    chaves.forEach(function (chave) {
      if (chave && chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema" && chave !== "nexus_v2_animacoes" && chave !== "nexus_v2_urso_acenou" && chave !== "nexus_v2_ja_entrou") localStorage.removeItem(chave);
    });
  } catch (erroLocal) {}
  try {
    var chavesDaAba = [];
    for (var j = 0; j < sessionStorage.length; j += 1) chavesDaAba.push(sessionStorage.key(j));
    chavesDaAba.forEach(function (chaveSessao) {
      if (chaveSessao && chaveSessao.indexOf("nexus_v2_") === 0 && chaveSessao !== "nexus_v2_urso_parado" && manter.indexOf(chaveSessao) === -1) sessionStorage.removeItem(chaveSessao);
    });
  } catch (erroSessao) {}
}

/* Animações (reunião 18): escolha só deste aparelho, em Ajustes. Ligada por
   padrão; só o «nao» fica guardado. Como o tema, continua depois de sair. */
var NEXUS_CHAVE_ANIMACOES = "nexus_v2_animacoes";

function nexusAnimacoesLigadas() {
  try { return localStorage.getItem(NEXUS_CHAVE_ANIMACOES) !== "nao"; } catch (erro) { return true; }
}

function nexusGuardarAnimacoes(ligar) {
  try {
    if (ligar) localStorage.removeItem(NEXUS_CHAVE_ANIMACOES);
    else localStorage.setItem(NEXUS_CHAVE_ANIMACOES, "nao");
    return true;
  } catch (erro) {
    return false;
  }
}

/* Sinal de «o urso pode pular», do registro para o Hoje: só um 1, nesta aba,
   apagado na primeira leitura. Sem motivo, sem missão e sem data. Quando não
   pode (dia difícil, «passei do limite», volta, crise), não fica nada. */
var NEXUS_CHAVE_URSO_PULA = "nexus_v2_urso_pula";

function nexusMarcarUrso(pode) {
  try {
    if (pode === true) sessionStorage.setItem(NEXUS_CHAVE_URSO_PULA, "1");
    else sessionStorage.removeItem(NEXUS_CHAVE_URSO_PULA);
  } catch (erro) {}
}

function nexusLerUrso() {
  try {
    var pode = sessionStorage.getItem(NEXUS_CHAVE_URSO_PULA) === "1";
    sessionStorage.removeItem(NEXUS_CHAVE_URSO_PULA);
    return pode;
  } catch (erro) {
    return false;
  }
}

/* Contrato assinado (só com a confirmação do servidor): o urso do Hoje diz que
   sim uma vez. O mesmo tipo de sinal: um 1, nesta aba, apagado na leitura. */
var NEXUS_CHAVE_URSO_SIM = "nexus_v2_urso_sim";

function nexusMarcarUrsoSim() {
  try { sessionStorage.setItem(NEXUS_CHAVE_URSO_SIM, "1"); } catch (erro) {}
}

function nexusLerUrsoSim() {
  try {
    var pode = sessionStorage.getItem(NEXUS_CHAVE_URSO_SIM) === "1";
    sessionStorage.removeItem(NEXUS_CHAVE_URSO_SIM);
    return pode;
  } catch (erro) {
    return false;
  }
}

/* Aceno surpresa: uma vez por dia neste aparelho. Só a data fica guardada, e
   continua depois de sair (senão entrar de novo repetiria). Sem armazenamento
   não dá para garantir uma vez só: não acena. */
var NEXUS_CHAVE_URSO_ACENOU = "nexus_v2_urso_acenou";

function nexusDataDeHoje() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function nexusUrsoJaAcenou() {
  try { return localStorage.getItem(NEXUS_CHAVE_URSO_ACENOU) === nexusDataDeHoje(); } catch (erro) { return true; }
}

/* true só se a data ficou mesmo guardada (lida de volta). */
function nexusMarcarAceno() {
  try {
    localStorage.setItem(NEXUS_CHAVE_URSO_ACENOU, nexusDataDeHoje());
    return nexusUrsoJaAcenou();
  } catch (erro) {
    return false;
  }
}

/* Dia sem nenhum gesto do urso (nem pulo, nem o visto do registro, nem o Dia 30).
   Só a data, só nesta aba: fechar o app apaga, para nada permanente contar que a
   ajuda abriu. Sair e entrar na mesma aba não apaga. */
var NEXUS_CHAVE_URSO_PARADO = "nexus_v2_urso_parado";
var nexusUrsoParadoEm = "";

function nexusUrsoParadoHoje() {
  var hoje = nexusDataDeHoje();
  if (nexusUrsoParadoEm === hoje) return true;
  try { return sessionStorage.getItem(NEXUS_CHAVE_URSO_PARADO) === hoje; } catch (erro) { return false; }
}

/* A ajuda veio como resposta nesta abertura da tela: a frase pode estar à vista,
   e uma nova pintura não traz o urso de volta. */
function nexusAjudaNestaTela() {
  return nexusUrsoParadoEm !== "";
}

/* A ajuda de crise apareceu (qualquer resposta do servidor com o alerta): nada de
   gesto do urso hoje nesta aba, e nada de aceno neste aparelho (a data do aceno
   comum, que não diz que houve crise). O pulo e o «sim» que esperavam somem. A tela de ajuda
   (crise.html) não carrega este arquivo e faz o mesmo por conta própria. */
function nexusAjudaApareceu() {
  nexusUrsoParadoEm = nexusDataDeHoje();
  try { sessionStorage.setItem(NEXUS_CHAVE_URSO_PARADO, nexusUrsoParadoEm); } catch (erroAba) {}
  nexusMarcarAceno();
  nexusMarcarUrso(false);
  nexusLerUrsoSim();
  try { if (window.NexusUrso) window.NexusUrso.desistir(); } catch (erro) {}
  /* Com a ajuda na tela, nenhum urso (Hoje, Missão ou Comunidade). */
  try {
    Array.prototype.forEach.call(document.querySelectorAll(".urso"), function (caixa) { caixa.hidden = true; });
  } catch (erroTela) {}
}

function nexusRespostaDeAjuda(dados) {
  return !!dados && (dados.crisis === true || dados.source === "crisis" || (typeof dados.crisis_kind === "string" && dados.crisis_kind !== ""));
}

/* Mantém só o ?tema= ao trocar de tela (como a saída de Ajustes). */
function nexusBuscaTema() {
  try {
    var tema = new URLSearchParams(location.search).get("tema");
    if (tema === "claro" || tema === "escuro" || tema === "sistema") return "?tema=" + tema;
  } catch (erro) {}
  return "";
}

/* Avisos (push) ao sair da conta (auditoria de 30/11, item 2): o mesmo
   endereço de aviso do navegador servia a duas contas no mesmo aparelho.
   Ao sair: avisa o servidor (DELETE /api/notifications/subscribe com o
   endpoint; 404 ou 405 enquanto a rota não sobe não é erro) e cancela a
   inscrição neste aparelho (unsubscribe). Nunca trava a saída: tudo tem
   limite de tempo e qualquer falha segue em frente.
   comServidor false: só no aparelho (sessão vencida: o token não vale mais). */
var NEXUS_LIMITE_CANCELAR_AVISOS_MS = 3000;

async function nexusCancelarAvisos(comServidor) {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || typeof navigator.serviceWorker.getRegistration !== "function") return false;
    var registro = await nexusComLimite(navigator.serviceWorker.getRegistration(), NEXUS_LIMITE_CANCELAR_AVISOS_MS);
    if (!registro || !registro.pushManager) return false;
    var inscricao = await nexusComLimite(registro.pushManager.getSubscription(), NEXUS_LIMITE_CANCELAR_AVISOS_MS);
    if (!inscricao) return false;
    if (comServidor && typeof inscricao.endpoint === "string" && inscricao.endpoint) {
      try {
        await nexusComLimite(NexusApi.cancelarInscricao(inscricao.endpoint), NEXUS_LIMITE_CANCELAR_AVISOS_MS);
      } catch (erroServidor) {
        /* Sem resposta a tempo: o aparelho cancela do mesmo jeito. */
      }
    }
    await nexusComLimite(inscricao.unsubscribe(), NEXUS_LIMITE_CANCELAR_AVISOS_MS);
    return true;
  } catch (erro) {
    return false;
  }
}

/* Saída pedida pela pessoa (Ajustes, reaceitação): cancela os avisos com o
   servidor enquanto o token ainda vale, depois limpa a sessão do aparelho. */
async function nexusSairDaConta() {
  await nexusCancelarAvisos(true);
  nexusLimparSessao();
}

/* B4 (01/12): o token já não vale, então o servidor não pode apagar a
   inscrição desta conta. O que corta os avisos dela neste aparelho é o
   unsubscribe() local. Antes ele rodava sem esperar e a troca de página
   (location.replace) podia cortá-lo no meio: a conta que saiu continuava
   recebendo os lembretes. Agora a sessão é limpa na hora e a troca de página
   só acontece depois do cancelamento (ou do limite de tempo, para nunca
   prender a pessoa nesta tela). Várias respostas 401 juntas: uma saída só. */
var NEXUS_LIMITE_SESSAO_ENCERRADA_MS = 3000;
var nexusSaindoDaSessao = null;

function nexusSessaoEncerrada() {
  if (nexusSaindoDaSessao) return nexusSaindoDaSessao;
  nexusLimparSessao([NEXUS_CHAVE_CONFIRMAR_EMAIL]);
  try {
    sessionStorage.setItem(NEXUS_CHAVE_AVISO_LOGIN, "sessao_encerrada");
  } catch (erro) {}
  nexusSaindoDaSessao = (async function () {
    try {
      await nexusComLimite(nexusCancelarAvisos(false), NEXUS_LIMITE_SESSAO_ENCERRADA_MS);
    } catch (erroAvisos) {
      /* Passou do limite: segue para a entrada do mesmo jeito. */
    }
    location.replace("./index.html" + nexusBuscaTema());
  })();
  return nexusSaindoDaSessao;
}

/* 503 auth_unavailable (revisão da Clara): um aviso só.
   Se a própria tela mostra o erro dela (um .alerta-falha visível), esse erro
   fica, passa a neutro (não é culpa de quem usa) e o aviso do topo não
   aparece. Só quando a tela não mostra erro (o conteúdo carregou, por
   exemplo de uma cópia guardada) o aviso aparece no topo, com role="alert". */
var NEXUS_ESPERA_ERRO_DA_TELA_MS = 250;
var NEXUS_OBSERVA_ERRO_DA_TELA_MS = 3000;

function nexusVisivel(el) {
  return el.id !== "aviso-sessao" && !el.hidden && !(el.closest && el.closest("[hidden]"));
}

/* Erros visíveis da própria tela: os de falha e os que já passaram a neutro
   por este mesmo aviso (marcados com .erro-de-sessao; um segundo 503, como o
   do /me, não pode trazer o aviso do topo de volta). */
function nexusErrosDaTela() {
  var lugar = document.querySelector("main") || document.body;
  if (!lugar || !lugar.querySelectorAll) return [];
  var falhas = Array.prototype.filter.call(lugar.querySelectorAll(".alerta-falha"), nexusVisivel);
  var neutros = Array.prototype.filter.call(lugar.querySelectorAll(".erro-de-sessao"), nexusVisivel);
  return falhas.concat(neutros);
}

/* Deixa os erros da tela neutros e esconde o aviso do topo. */
function nexusAjustarErrosDaTela() {
  var erros = nexusErrosDaTela();
  if (!erros.length) return false;
  erros.forEach(function (el) {
    el.classList.remove("alerta-falha");
    el.classList.add("alerta-neutro");
    el.classList.add("erro-de-sessao");
  });
  var topo = document.getElementById("aviso-sessao");
  if (topo) topo.hidden = true;
  return true;
}

function nexusMostrarAvisoNoTopo(texto) {
  var aviso = document.getElementById("aviso-sessao");
  if (!aviso) {
    aviso = document.createElement("div");
    aviso.id = "aviso-sessao";
    aviso.className = "alerta alerta-neutro aviso-sessao";
    aviso.setAttribute("role", "alert");
    var lugar = document.querySelector("main") || document.body;
    if (!lugar) return;
    lugar.insertBefore(aviso, lugar.firstChild);
  }
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  aviso.replaceChildren(paragrafo);
  aviso.hidden = false;
}

function nexusAvisoDeSessao(texto) {
  if (typeof document === "undefined") return;
  setTimeout(function () {
    if (nexusAjustarErrosDaTela()) return;
    nexusMostrarAvisoNoTopo(texto);
    /* Se o erro da tela aparecer depois, ele fica e o do topo sai. */
    if (typeof MutationObserver === "function" && document.body) {
      var observador = new MutationObserver(function () {
        if (nexusAjustarErrosDaTela()) observador.disconnect();
      });
      observador.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
      setTimeout(function () { observador.disconnect(); }, NEXUS_OBSERVA_ERRO_DA_TELA_MS);
    }
  }, NEXUS_ESPERA_ERRO_DA_TELA_MS);
}

/* Notas neste aparelho (revisão do Argos no PR 24). Sem o «sim» confirmado
   pelo servidor, nenhuma cópia do texto da nota fica guardada: a cópia do
   dia perde a nota e o rascunho do registro (check-in e dia difícil) sai.
   NEXUS_CHAVE_ESCOLHA_NOTA guarda só a escolha («yes»), nunca texto. */
var NEXUS_CHAVE_ESCOLHA_NOTA = "nexus_v2_escolha_nota";
var NEXUS_CHAVE_RASCUNHO_NOTA = "nexus_v2_rascunho_checkin";

function nexusEsquecerNotasLocais() {
  try {
    var bruto = localStorage.getItem("nexus_v2_hoje");
    if (bruto) {
      var cache = JSON.parse(bruto);
      if (cache && typeof cache === "object" && cache.nota) {
        cache.nota = "";
        localStorage.setItem("nexus_v2_hoje", JSON.stringify(cache));
      }
    }
  } catch (erroCache) {}
  try {
    sessionStorage.removeItem(NEXUS_CHAVE_RASCUNHO_NOTA);
  } catch (erroRascunho) {}
}

/* Guarda a escolha lida do servidor. Qualquer coisa que não seja «yes»
   esquece as cópias locais da nota. */
function nexusLembrarEscolhaNota(valor) {
  try {
    if (valor === "yes") sessionStorage.setItem(NEXUS_CHAVE_ESCOLHA_NOTA, "yes");
    else sessionStorage.removeItem(NEXUS_CHAVE_ESCOLHA_NOTA);
  } catch (erro) {}
  if (valor !== "yes") nexusEsquecerNotasLocais();
}

/* O rascunho do texto da nota só pode ficar com o «sim» confirmado nesta aba. */
function nexusPodeGuardarRascunhoDaNota() {
  try {
    return sessionStorage.getItem(NEXUS_CHAVE_ESCOLHA_NOTA) === "yes";
  } catch (erro) {
    return false;
  }
}

/* Estado do aviso neste aparelho: "permitido", "pendente" (ainda não
   pedido), "bloqueado" ou "sem-suporte". */
function nexusEstadoDoAviso() {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "sem-suporte";
  if (Notification.permission === "granted") return "permitido";
  if (Notification.permission === "denied") return "bloqueado";
  return "pendente";
}

function nexusBytesDaChave(base64) {
  var limpo = String(base64 || "").trim();
  var padding = "=".repeat((4 - (limpo.length % 4)) % 4);
  var base = (limpo + padding).replace(/-/g, "+").replace(/_/g, "/");
  var cru = atob(base);
  var saida = new Uint8Array(cru.length);
  for (var i = 0; i < cru.length; i++) saida[i] = cru.charCodeAt(i);
  return saida;
}

/* Inscreve este aparelho para receber avisos (só com a permissão dada).
   Não liga os lembretes: isso é a escolha da pessoa (PUT reminders). */
async function nexusInscreverAvisos() {
  if (nexusEstadoDoAviso() !== "permitido") return false;
  var chave = await NexusApi.chaveVapid();
  var publica = chave.ok && chave.dados && typeof chave.dados.publicKey === "string" ? chave.dados.publicKey : "";
  if (!publica) return false;
  var registro = await navigator.serviceWorker.register("sw.js");
  var inscricao = await registro.pushManager.getSubscription();
  if (!inscricao) {
    inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: nexusBytesDaChave(publica) });
  }
  if (!inscricao || typeof inscricao.toJSON !== "function") return false;
  var resultado = await NexusApi.inscreverNotificacao(inscricao.toJSON());
  if (!resultado.ok) return false;
  await nexusGravarFuso();
  return true;
}

/* N1 (Argos, 22/12): sem fuso gravado na conta, o servidor cai no modo
   antigo (relógio do servidor, sem silêncio 22h–8h no fuso da pessoa e sem
   pular dia difícil). O GET /api/users/me/reminder grava o fuso do aparelho
   (X-Timezone, que vai em toda chamada) quando a conta ainda não tem nenhum;
   não grava horário. Uma vez por conta neste aparelho (a marca sai ao sair
   da conta). Falha aqui nunca trava nada: tenta de novo na próxima vez. */
var NEXUS_CHAVE_FUSO = "nexus_v2_fuso_conta";

async function nexusGravarFuso() {
  try {
    var fuso = "";
    try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (erroFuso) { fuso = ""; }
    if (!fuso) return false;
    try { if (localStorage.getItem(NEXUS_CHAVE_FUSO) === fuso) return true; } catch (erroLer) {}
    var lido = await nexusComLimite(NexusApi.lerReminderTime(), 4000);
    if (!lido || !lido.ok || !lido.dados || !lido.dados.timezone) return false;
    try { localStorage.setItem(NEXUS_CHAVE_FUSO, fuso); } catch (erroGravar) {}
    return true;
  } catch (erro) {
    return false;
  }
}

/* O aparelho pode limpar os dados do site e, com eles, a inscrição do aviso.
   Ao entrar com sessão, refaz em silêncio. Não pede permissão de novo e não
   liga lembretes: isso continua sendo escolha da pessoa. */
var nexusAvisosEmCurso = null;

function nexusComLimite(promessa, ms) {
  return Promise.race([
    promessa,
    new Promise(function (_, rejeitar) {
      setTimeout(function () { rejeitar(new Error("tempo")); }, ms);
    })
  ]);
}

async function nexusGarantirAvisos() {
  if (nexusAvisosEmCurso) return nexusAvisosEmCurso;
  var trabalho = (async function () {
    try {
      if (nexusEstadoDoAviso() !== "permitido") return false;
      var token = "";
      try {
        token = localStorage.getItem("nexus_v2_token") || "";
      } catch (erroLocal) {
        return false;
      }
      if (!token) return false;
      return await nexusComLimite(nexusInscreverAvisos(), 4000);
    } catch (erro) {
      return false;
    }
  })();
  nexusAvisosEmCurso = trabalho;
  try {
    return await trabalho;
  } finally {
    if (nexusAvisosEmCurso === trabalho) nexusAvisosEmCurso = null;
  }
}

async function nexusLerJson(resposta) {
  try {
    return await resposta.json();
  } catch (erro) {
    return {};
  }
}

/* Fuso do aparelho, só neste pedido. Não fica gravado. Se o Intl falhar,
   o cabeçalho não sai e o servidor usa o fuso que já conhece. */
function fusoDoAparelho() {
  try {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof tz === "string" && tz) return tz;
  } catch (erroFuso) {}
  return "";
}

/* Envia JSON e devolve um resultado simples.
   A senha só viaja no login e no cadastro. Este arquivo não a guarda.
   opcoes.metodo: GET, POST, PUT ou DELETE. Sem opcoes, o pedido é POST.
   opcoes.auth: manda o token da sessão, se existir neste aparelho.
   X-Timezone vai em toda chamada. Não é guardado neste aparelho. */
async function nexusPedir(caminho, corpo, opcoes) {
  var extras = opcoes || {};
  var metodo = extras.metodo || "POST";
  if (!NEXUS_API_URL || navigator.onLine === false) {
    return { ok: false, semRede: true, status: 0, erro: "" };
  }

  var cabecalhos = { "Accept": "application/json" };
  var fuso = fusoDoAparelho();
  if (fuso) cabecalhos["X-Timezone"] = fuso;
  if (corpo != null && metodo !== "GET" && metodo !== "HEAD") {
    cabecalhos["Content-Type"] = "application/json";
  }
  if (extras.auth) {
    var token = "";
    try {
      token = localStorage.getItem("nexus_v2_token") || "";
    } catch (erroToken) {
      token = "";
    }
    if (token) cabecalhos.Authorization = "Bearer " + token;
  }

  var pedido = {
    method: metodo,
    headers: cabecalhos,
    cache: "no-store"
  };
  if (corpo != null && metodo !== "GET" && metodo !== "HEAD") {
    pedido.body = JSON.stringify(corpo);
  }

  var resposta;
  try {
    resposta = await fetch(nexusUrl(caminho), pedido);
  } catch (erro) {
    return { ok: false, semRede: true, status: 0, erro: "" };
  }

  var dados = await nexusLerJson(resposta);
  if (nexusRespostaDeAjuda(dados)) nexusAjudaApareceu();
  var erro = dados && typeof dados.error === "string" ? dados.error : "";
  var codigo = dados && typeof dados.code === "string" ? dados.code : "";
  if (extras.auth && !extras.semTratarSessao && resposta.status === 401 && codigo === "session_ended") {
    nexusSessaoEncerrada();
    return { ok: false, semRede: false, status: 401, erro: NEXUS_TEXTO_SESSAO_ENCERRADA, dados: dados, sessaoEncerrada: true };
  }
  if (extras.auth && resposta.status === 503 && codigo === "auth_unavailable") {
    nexusAvisoDeSessao(NEXUS_TEXTO_SESSAO_INDISPONIVEL);
    return { ok: false, semRede: false, status: 503, erro: NEXUS_TEXTO_SESSAO_INDISPONIVEL, dados: dados, sessaoIndisponivel: true };
  }
  if (!resposta.ok) {
    return { ok: false, semRede: false, status: resposta.status, erro: erro, dados: dados };
  }
  return { ok: true, semRede: false, status: resposta.status, erro: "", dados: dados };
}

/* PUT /api/users/me/reminder já existe no servidor de verdade.
   O começo da missão e Ajustes usam a mesma chamada.
   Em desenvolvimento, o mock responde só para origens locais.
   Se der falha, quem chama mostra o aviso; nada é gravado como salvo. */
/* GET /api/users/me/reminder já existe no servidor de verdade. Ajustes lê
   daqui o horário guardado na conta, para ele voltar depois de fechar o app.
   Em desenvolvimento, o mock responde só para origens locais. */
function lerReminderTime() {
  return nexusPedir(caminhoComCenario("/api/users/me/reminder"), null, { metodo: "GET", auth: true });
}

function saveReminderTime(dados) {
  var hora = dados && typeof dados.reminder_time === "string" ? dados.reminder_time : "";
  var fuso = dados && typeof dados.timezone === "string" ? dados.timezone : "";
  if (!fuso) {
    try {
      fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (erroFuso) {
      fuso = "UTC";
    }
  }
  return nexusPedir(caminhoComCenario("/api/users/me/reminder"), {
    reminder_time: hora,
    timezone: fuso
  }, { metodo: "PUT", auth: true });
}

var NexusApi = {
  /* GET /api/users/me devolve { user: { id, username, adult_confirmed, ... } }.
     A comunidade não usa o id: o próprio servidor marca is_mine em cada post. */
  eu: function () {
    return nexusPedir("/api/users/me", null, { metodo: "GET", auth: true });
  },
  /* Moedas (PR 94): fora do portão 18+. Sem a migração 030: 503 coins_unavailable.
     GET → { balance, in_use, shapes: [{ key, price, owned, in_use, missing }], items }.
     items (PR 98): os itens do Cantinho; o servidor antigo não manda.
     Trocar e Usar são dois pedidos: trocar não muda o que está em uso. */
  moedas: function () {
    return nexusPedir(caminhoComCenario("/api/coins"), null, { metodo: "GET", auth: true });
  },
  trocarForma: function (forma) {
    return nexusPedir(caminhoComCenario("/api/coins/buy"), { shape: forma }, { metodo: "POST", auth: true });
  },
  usarForma: function (forma) {
    return nexusPedir(caminhoComCenario("/api/coins/use"), { shape: forma }, { metodo: "POST", auth: true });
  },
  trocarItem: function (item) {
    return nexusPedir(caminhoComCenario("/api/coins/buy"), { item: item }, { metodo: "POST", auth: true });
  },
  usarItem: function (item, ligar) {
    return nexusPedir(caminhoComCenario("/api/coins/use"), { item: item, on: ligar === true }, { metodo: "POST", auth: true });
  },
  /* Meus dados: { entries: [{ kind: "dia" | "forma" | "item", amount, created_at, ... }] }. */
  registroDeMoedas: function () {
    return nexusPedir(caminhoComCenario("/api/coins/ledger"), null, { metodo: "GET", auth: true });
  },
  /* Perfil (PR 93): PUT /api/users/me/avatar com uma das 8 chaves ou null.
     O id vem do token. Sem a migração 029: 503 avatar_unavailable. */
  salvarDesenho: function (chave) {
    return nexusPedir(caminhoComCenario("/api/users/me/avatar"), { avatar: chave || null }, { metodo: "PUT", auth: true });
  },
  /* Conta antiga confirma 18+ na rota de perfil que já existe. A data serve
     só para conferir a idade: não é guardada nem aparece na resposta. */
  confirmarIdade: function (nascimento) {
    var usuario = {};
    try {
      usuario = JSON.parse(localStorage.getItem("nexus_v2_user") || "{}") || {};
    } catch (erro) {
      usuario = {};
    }
    return nexusPedir("/api/users/profile", {
      username: typeof usuario.username === "string" ? usuario.username : "",
      birth_date: nascimento
    }, { metodo: "PUT", auth: true });
  },
  /* Comunidade (PR 18 do servidor). Tudo exige login e 18+ confirmado.
     Sem a confirmação: 403 com code "adult_confirmation_required". */
  listarComunidades: function () {
    return nexusPedir(caminhoComCenario("/api/communities"), null, { metodo: "GET", auth: true });
  },
  /* GET /api/communities/:slug devolve { community, ranking, posts, access }.
     Post escondido só vem para o autor, com hidden: true e hidden_reason. */
  abrirComunidade: function (slug) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug)), null, { metodo: "GET", auth: true });
  },
  /* Telas da comunidade, 1.ª parte (PRs 40 a 44 do servidor).
     GET /api/communities/recommended/:missionId → { area, subject, communities }
     (as da área da missão, as de assunto parecido primeiro; 404 se a missão
     não é da pessoa; sem área, a lista vem vazia). */
  comunidadesRecomendadas: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/communities/recommended/" + encodeURIComponent(missaoId)), null, { metodo: "GET", auth: true });
  },
  /* POST /api/communities/:slug/join: entrar (um toque; já membro também é 200). */
  entrarNaComunidade: function (slug) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/join"), null, { metodo: "POST", auth: true });
  },
  /* DELETE /api/communities/:slug/members/me: sair da comunidade. O servidor
     usa o id do token; 200 { success, left, removed }, 403 not_member,
     409 owner (quem criou ainda cuida dela). */
  sairDaComunidade: function (slug) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/members/me"), null, { metodo: "DELETE", auth: true });
  },
  /* GET /:slug/posts?cursor= → { posts, next_cursor, page_size, continuous_scroll,
     scroll_hint }. 10 por página antes do dia cumprido, 20 depois. Cada post traz
     supports (o total) e supported_by_me, nunca quem apoiou. */
  postsDaComunidade: function (slug, cursor) {
    var caminho = caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts");
    if (typeof cursor === "string" && cursor) {
      caminho += (caminho.indexOf("?") === -1 ? "?" : "&") + "cursor=" + encodeURIComponent(cursor);
    }
    return nexusPedir(caminho, null, { metodo: "GET", auth: true });
  },
  /* GET /:slug/highlights → { highlights } (até 3 da semana, sem post escondido). */
  destaquesDaComunidade: function (slug) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/highlights"), null, { metodo: "GET", auth: true });
  },
  /* POST /:slug/posts com { content }. 201 { post }; 200 com crisis: true (não
     publicado; a tela abre a ajuda); 403 com code (read_only, no_active_mission,
     other_area...); 429 limite de 3 em 24 h. */
  publicarPost: function (slug, texto) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts"), { content: texto }, { metodo: "POST", auth: true });
  },
  /* POST e DELETE /:slug/posts/:postId/support → { supported, supports }. */
  apoiarPost: function (slug, postId, ligar) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) + "/support"), null, { metodo: ligar ? "POST" : "DELETE", auth: true });
  },
  /* Comentários de posts (PR 50 do servidor; depende da migração 018).
     GET → { comments, max }, até 100, mais antigos primeiro. Nenhuma resposta
     traz user_id: o servidor marca is_mine em cada comentário. */
  comentariosDoPost: function (slug, postId) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) + "/comments"), null, { metodo: "GET", auth: true });
  },
  /* POST → 201 { comment }; 200 com crisis: true (nada gravado; a tela abre a
     ajuda); 403 (read_only, not_member, missão da área); 429 (10 em 24 h);
     503 se a migração ainda não foi aplicada. */
  escreverComentario: function (slug, postId, texto) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) + "/comments"), { content: texto }, { metodo: "POST", auth: true });
  },
  /* Denúncia de comentário: o mesmo motivo da folha de denúncia dos posts. */
  denunciarComentario: function (slug, postId, commentId, motivo, detalhes) {
    var corpo = { reason: motivo };
    if (typeof detalhes === "string" && detalhes.trim()) corpo.details = detalhes.trim();
    var caminho = "/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) +
      "/comments/" + encodeURIComponent(commentId) + "/report";
    return nexusPedir(caminhoComCenario(caminho), corpo, { metodo: "POST", auth: true });
  },
  /* Apoio a comentário: um por pessoa, só o total volta (nunca quem apoiou). */
  apoiarComentario: function (slug, postId, commentId, ligar) {
    var caminho = "/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) +
      "/comments/" + encodeURIComponent(commentId) + "/support";
    return nexusPedir(caminhoComCenario(caminho), null, { metodo: ligar ? "POST" : "DELETE", auth: true });
  },
  /* POST /api/communities com { name, area, category (assunto), description
     (regras), icon (só emoji) }. 201 { community }; 200 com crisis: true;
     403 needs_completed_mission; 409 nome repetido; 429 uma por semana. */
  criarComunidade: function (dados) {
    var corpo = { name: dados.name, area: dados.area };
    if (dados.category) corpo.category = dados.category;
    if (dados.description) corpo.description = dados.description;
    if (dados.icon) corpo.icon = dados.icon;
    return nexusPedir(caminhoComCenario("/api/communities"), corpo, { metodo: "POST", auth: true });
  },
  /* GET /api/communities/merit/me → { missions, title, next, rule }. */
  meuMerito: function () {
    return nexusPedir(caminhoComCenario("/api/communities/merit/me"), null, { metodo: "GET", auth: true });
  },
  /* GET /:slug/ranking → { top (3 primeiros), me (ou null), rule }. */
  rankingDaComunidade: function (slug) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/ranking"), null, { metodo: "GET", auth: true });
  },
  /* POST /api/communities/:slug/posts/:postId/report com { reason, details? }.
     201 { reported: true }; 201 ou 200 com crisis: true (a tela abre a ajuda);
     409 já denunciado; 503 sem a migração 005. details só vai se tiver texto. */
  denunciarPost: function (slug, postId, motivo, detalhes) {
    var corpo = { reason: motivo };
    if (typeof detalhes === "string" && detalhes.trim()) corpo.details = detalhes.trim();
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) + "/report"), corpo, { metodo: "POST", auth: true });
  },
  /* Bloquear quem escreveu (PR 91 do servidor). Sem corpo: vai só o id do
     post ou do comentário, nunca o user_id. 200 { blocked: true, message };
     400 own_content; 404 not_found; 409 active_pair; 503 unavailable. */
  bloquearPost: function (slug, postId) {
    return nexusPedir(caminhoComCenario("/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) + "/block"), null, { metodo: "POST", auth: true });
  },
  bloquearComentario: function (slug, postId, commentId) {
    var caminho = "/api/communities/" + encodeURIComponent(slug) + "/posts/" + encodeURIComponent(postId) +
      "/comments/" + encodeURIComponent(commentId) + "/block";
    return nexusPedir(caminhoComCenario(caminho), null, { metodo: "POST", auth: true });
  },
  /* Só admin (o servidor decide). Os outros recebem 403. */
  postsEscondidos: function () {
    return nexusPedir(caminhoComCenario("/api/communities/admin/hidden-posts"), null, { metodo: "GET", auth: true });
  },
  restaurarPost: function (postId) {
    return nexusPedir(caminhoComCenario("/api/communities/admin/posts/" + encodeURIComponent(postId) + "/restore"), null, { metodo: "POST", auth: true });
  },
  apagarPost: function (postId) {
    return nexusPedir(caminhoComCenario("/api/communities/admin/posts/" + encodeURIComponent(postId)), null, { metodo: "DELETE", auth: true });
  },
  /* Maratona (PR 46 do servidor, base /api/community-missions). Todas pedem
     login e 18+; sem a migração 017 respondem 503 com code "unavailable".
     Nenhuma resposta traz nomes de pessoas, só contagens do grupo. */
  listarMaratonas: function (slug) {
    return nexusPedir(caminhoComCenario("/api/community-missions/" + encodeURIComponent(slug)), null, { metodo: "GET", auth: true });
  },
  criarMaratona: function (slug, dados) {
    var corpo = {
      title: dados.title,
      description: dados.description,
      duration_days: Number(dados.duration_days),
      max_participants: Number(dados.max_participants)
    };
    if (dados.start_day) corpo.start_day = dados.start_day;
    return nexusPedir(caminhoComCenario("/api/community-missions/" + encodeURIComponent(slug)), corpo, { metodo: "POST", auth: true });
  },
  abrirMaratona: function (slug, id) {
    return nexusPedir(caminhoComCenario("/api/community-missions/" + encodeURIComponent(slug) + "/" + encodeURIComponent(id)), null, { metodo: "GET", auth: true });
  },
  entrarNaMaratona: function (slug, id) {
    return nexusPedir(caminhoComCenario("/api/community-missions/" + encodeURIComponent(slug) + "/" + encodeURIComponent(id) + "/join"), null, { metodo: "POST", auth: true });
  },
  registrarDiaMaratona: function (slug, id) {
    return nexusPedir(caminhoComCenario("/api/community-missions/" + encodeURIComponent(slug) + "/" + encodeURIComponent(id) + "/checkin"), null, { metodo: "POST", auth: true });
  },
  entrar: function (email, senha) {
    return nexusPedir("/api/users/login", {
      email: email,
      password: senha
    });
  },
  /* Recuperação por chave (preparada, sem publicar). A chave vem de Ajustes
     com a sessão; o arquivo não é guardado aqui nem vai para o servidor de
     e-mail. Depois da troca, a chave antiga deixa de servir. */
  chaveRecuperacao: function () {
    return nexusPedir("/api/users/recovery-key", null, { metodo: "POST", auth: true });
  },
  /* Senha por e-mail (PRs 95 e 96). O token vai só no CORPO, nunca na URL
     do servidor. Confirmar exige a sessão da própria pessoa (auth). */
  pedirConfirmacaoEmail: function () {
    return nexusPedir(caminhoComCenario("/api/users/email/verify-request"), {}, { metodo: "POST", auth: true });
  },
  confirmarEmail: function (token) {
    return nexusPedir(caminhoComCenario("/api/users/email/verify"), { token: token }, { metodo: "POST", auth: true });
  },
  /* Sem sessão: o «esqueci» e a troca pelo link não mandam o cartão. */
  esqueciSenha: function (email) {
    return nexusPedir(caminhoComCenario("/api/users/forgot-password"), { email: email });
  },
  novaSenhaPorEmail: function (token, senha) {
    return nexusPedir(caminhoComCenario("/api/users/reset-password"), { token: token, password: senha });
  },
  redefinirSenha: function (email, chave, senha) {
    return nexusPedir("/api/users/recover", {
      email: email,
      key: chave,
      password: senha
    });
  },
  /* Aceite obrigatório (PR 28): terms_version e privacy_version são as que a
     tela mostrou (legal-textos.js). Sem elas, ou com versão antiga, 400 com
     code legal_acceptance_required ou legal_version_outdated. */
  cadastrar: function (dados) {
    return nexusPedir("/api/users/register", {
      username: dados.username,
      email: dados.email,
      password: dados.password,
      /* AAAA-MM-DD. O servidor confere os 18 anos e não grava a data (PR 18). */
      birth_date: dados.birth_date,
      terms_version: dados.terms_version,
      privacy_version: dados.privacy_version
    });
  },
  /* Nota do check-in (PR 27 do servidor). GET devolve { note_consent:
     "yes" | "no" | null, decided_at, version }. POST com { consent: true }
     liga; DELETE grava «não» e apaga as notas já guardadas (notes_deleted).
     Sem a migração 007: GET null, POST e DELETE 503. */
  escolhaDaNota: function () {
    return nexusPedir("/api/users/me/note-consent", null, { metodo: "GET", auth: true });
  },
  guardarNotas: function () {
    return nexusPedir("/api/users/me/note-consent", { consent: true }, { metodo: "POST", auth: true });
  },
  naoGuardarNotas: function () {
    return nexusPedir("/api/users/me/note-consent", null, { metodo: "DELETE", auth: true });
  },
  /* Missão de parar (Parte 5, tela 5-C): consentimento separado para guardar
     o «quando der vontade» e a marca «passei do limite». GET devolve
     { health_consent: "yes" | null, decided_at, version, available }.
     POST só com { consent: true }; DELETE retira e apaga o plano e as marcas
     (plans_deleted, relapse_marks_deleted). Antes da migração 026: GET com
     available false; POST e DELETE 503. */
  escolhaDeSaude: function () {
    return nexusPedir("/api/users/me/health-consent", null, { metodo: "GET", auth: true });
  },
  autorizarSaude: function () {
    return nexusPedir("/api/users/me/health-consent", { consent: true }, { metodo: "POST", auth: true });
  },
  retirarSaude: function () {
    return nexusPedir("/api/users/me/health-consent", null, { metodo: "DELETE", auth: true });
  },
  /* Troca única (Parte 5): POST /api/missions/:id/direction com
     { direction: "menos", daily_minimum? }. 200 { saved, mission }; 200 com
     crisis: true (nada trocado); 409 com code already_switched, already_stop,
     rival_no_switch ou mission_not_active; 404 (não é o dono); 503 antes da 026. */
  trocarParaParar: function (missaoId, dados) {
    var corpo = { direction: "menos" };
    if (dados && typeof dados.daily_minimum === "string" && dados.daily_minimum.trim()) corpo.daily_minimum = dados.daily_minimum.trim();
    return nexusPedir("/api/missions/" + encodeURIComponent(missaoId) + "/direction", corpo, { metodo: "POST", auth: true });
  },
  /* Lembretes e novidades (PR 29). GET { reminders: { choice, decided_at },
     news: {...} }; PUT só com true/false de verdade. O site só mexe nos
     lembretes: o interruptor de novidades fica escondido (decisão de 22/11). */
  escolhasDeAvisos: function () {
    return nexusPedir("/api/users/me/notification-preferences", null, { metodo: "GET", auth: true });
  },
  mudarLembretes: function (ligado) {
    return nexusPedir("/api/users/me/notification-preferences", { reminders: ligado === true }, { metodo: "PUT", auth: true });
  },
  /* Aviso de mensagem nova do chat (migração 010 do servidor). Antes dela,
     GET devolve messages: null e o PUT responde 503. */
  mudarAvisosDeMensagem: function (ligado) {
    return nexusPedir("/api/users/me/notification-preferences", { messages: ligado === true }, { metodo: "PUT", auth: true });
  },
  /* Chat do Duo/Rival (PRs 32 a 35 do servidor). */
  /* GET /api/messages/:missionId → { mission_id, messages: [...] }: só o par
     atual; sem par ativo, a lista vem vazia. 403 sem acesso. */
  listarMensagens: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/messages/" + encodeURIComponent(missaoId)), null, { metodo: "GET", auth: true });
  },
  /* POST /api/messages com { mission_id, content }. 201 { message }; 200 com
     crisis: true (não foi enviada; a tela abre a ajuda); 400, 403, 429. */
  enviarMensagem: function (missaoId, texto) {
    return nexusPedir(caminhoComCenario("/api/messages"), { mission_id: missaoId, content: texto }, { metodo: "POST", auth: true });
  },
  /* POST /api/messages/:messageId/report com { reason, details? }. */
  denunciarMensagem: function (mensagemId, motivo, detalhes) {
    var corpo = { reason: motivo };
    if (typeof detalhes === "string" && detalhes.trim()) corpo.details = detalhes.trim();
    return nexusPedir(caminhoComCenario("/api/messages/" + encodeURIComponent(mensagemId) + "/report"), corpo, { metodo: "POST", auth: true });
  },
  /* POST /api/messages/:missionId/block: encerra o par e impede um novo. */
  bloquearPar: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/messages/" + encodeURIComponent(missaoId) + "/block"), null, { metodo: "POST", auth: true });
  },
  /* GET /api/users/me/blocks → { blocks: [{ block_id, username, created_at }] }.
     Só quem eu bloqueei, do mais recente ao mais antigo. O mock só responde
     em localhost, 127.0.0.1 e [::1]. */
  listarBloqueios: function () {
    return nexusPedir(caminhoComCenario("/api/users/me/blocks"), null, { metodo: "GET", auth: true });
  },
  /* DELETE /api/users/me/blocks/:blockId. 200 { unblocked: true } também quando
     a linha já não existe. O parâmetro é o id do bloqueio, nunca o da pessoa. */
  desbloquear: function (blockId) {
    return nexusPedir(caminhoComCenario("/api/users/me/blocks/" + encodeURIComponent(blockId)), null, { metodo: "DELETE", auth: true });
  },
  /* Só admin: denúncias do chat (trecho, motivo e comentário, sem nomes). */
  denunciasDoChat: function () {
    return nexusPedir(caminhoComCenario("/api/messages/admin/reports"), null, { metodo: "GET", auth: true });
  },
  /* DELETE /api/users/me com { password } (PR 26). 200 { deleted: true };
     403 wrong_password ou admin_account; 400 password_required; 429. */
  excluirConta: function (senha) {
    return nexusPedir("/api/users/me", { password: senha }, { metodo: "DELETE", auth: true });
  },
  /* POST /api/users/me/legal-acceptance com as versões que a tela mostrou.
     200 { legal }; 400 legal_acceptance_required ou legal_version_outdated;
     503 sem a migração 008. */
  aceitarTermos: function (versoes) {
    return nexusPedir("/api/users/me/legal-acceptance", {
      terms_version: versoes.terms_version,
      privacy_version: versoes.privacy_version
    }, { metodo: "POST", auth: true });
  },
  /* GET /api/missions devolve uma lista. Sem missão ativa, o começo abre o onboarding. */
  listarMissoes: function () {
    return nexusPedir(caminhoComCenario("/api/missions"), null, { metodo: "GET", auth: true });
  },
  /* POST /api/assistant/mission: uma pergunta ao Grande Irmão na missão atual.
     A resposta não é guardada nem vira histórico neste aparelho. */
  perguntarAssistente: function (missaoId, pergunta) {
    return nexusPedir("/api/assistant/mission", {
      mission_id: missaoId,
      question: pergunta
    }, { metodo: "POST", auth: true });
  },
  /* Grande Irmão do Duo (PR 75 do servidor), tudo com login e só para as
     duas pessoas do Duo ativo. Antes da migração 023: 503 calmo.
     GET  /api/assistant/duo/:id          → { consent: { choice }, uses_left, daily_limit }
     POST /api/assistant/duo/:id/consent  → { consent: true } (só com a caixa marcada)
     POST /api/assistant/duo/:id/ask      → { question }: crise, reserva, IA e note
     GET  /api/assistant/duo/:id/notes    → 20 notas e next_before (?before=)
     DELETE /api/assistant/duo/:id/consent → retira o aceite e apaga as perguntas da pessoa
     A pergunta e a resposta não são guardadas neste aparelho. */
  estadoGiDuo: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/assistant/duo/" + encodeURIComponent(missaoId)), null, { metodo: "GET", auth: true });
  },
  aceitarGiDuo: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/assistant/duo/" + encodeURIComponent(missaoId) + "/consent"), { consent: true }, { metodo: "POST", auth: true });
  },
  perguntarGiDuo: function (missaoId, pergunta) {
    return nexusPedir(caminhoComCenario("/api/assistant/duo/" + encodeURIComponent(missaoId) + "/ask"), { question: pergunta }, { metodo: "POST", auth: true });
  },
  /* Parar de usar o Grande Irmão da dupla (beta-4): apaga o aceite e as
     perguntas da própria pessoa (e as respostas a elas). */
  retirarGiDuo: function (missaoId) {
    return nexusPedir(caminhoComCenario("/api/assistant/duo/" + encodeURIComponent(missaoId) + "/consent"), null, { metodo: "DELETE", auth: true });
  },
  notasGiDuo: function (missaoId, antes) {
    var caminho = "/api/assistant/duo/" + encodeURIComponent(missaoId) + "/notes";
    var cursor = typeof antes === "string" && /^[1-9][0-9]{0,17}$/.test(antes) ? antes : "";
    var comCenario = caminhoComCenario(caminho);
    if (cursor) comCenario += (comCenario.indexOf("?") === -1 ? "?" : "&") + "before=" + cursor;
    return nexusPedir(comCenario, null, { metodo: "GET", auth: true });
  },
  /* GET /api/missions/:id devolve a missão.
     user_name é quem criou. partner_name é o par, ou null.
     O placar não vem neste pedido. */
  obterMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/missions/" + encodeURIComponent(id)), null, { metodo: "GET", auth: true });
  },
  /* GET /api/checkins/:missionId/score
     Forma no servidor: { mission_id, mode, scores, leader, my_streak }.
     scores é um mapa. A chave é o username de quem criou e o do par.
     O valor é a contagem de check-ins feitos, não my_streak.
     Se partner_name é null, a chave vira a string "null".
     leader é um username ou "Empate!".
     A tela Missão só usa isso no Rival ativo, e só os dois nomes e os dias. */
  /* Convite por link (PR 38 do servidor). O token vai SEMPRE no corpo,
     nunca na URL (a URL entra nos registros de acesso do servidor). */
  criarConvite: function (missaoId, tipo) {
    return nexusPedir(caminhoComCenario("/api/invites"), { mission_id: Number(missaoId), kind: tipo }, { metodo: "POST", auth: true });
  },
  cancelarConvite: function (conviteId) {
    return nexusPedir(caminhoComCenario("/api/invites/" + encodeURIComponent(conviteId)), null, { metodo: "DELETE", auth: true });
  },
  verConvite: function (token) {
    return nexusPedir(caminhoComCenario("/api/invites/preview"), { token: token }, { metodo: "POST", auth: true });
  },
  aceitarConvite: function (token, missaoId) {
    var corpo = { token: token };
    if (missaoId != null) corpo.mission_id = Number(missaoId);
    return nexusPedir(caminhoComCenario("/api/invites/accept"), corpo, { metodo: "POST", auth: true });
  },
  /* GET /api/checkins/:id/score: scores (dias), points (pontos do Rival, PR 37), leader. */
  placarDaMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/checkins/" + encodeURIComponent(id) + "/score"), null, { metodo: "GET", auth: true });
  },
  /* POST /api/missions/:id/abandon
     Solo, ou sem par: a missão fica abandoned e o registro para.
     Com par e modo parceiro ou rival: quem sai é removido e a outra
     pessoa continua na mesma missão, em solo. Não chama continue-solo.
     O corpo vai vazio. O servidor não lê o corpo. */
  abandonarMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/missions/" + encodeURIComponent(id) + "/abandon"), null, { metodo: "POST", auth: true });
  },
  /* GET /api/checkins/:missionId devolve { progress }, com o seu avanço e o do par. */
  progressoDaMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/checkins/" + encodeURIComponent(id)), null, { metodo: "GET", auth: true });
  },
  /* GET /api/checkins/:missionId/streak devolve today_done, recovery_needed,
     missed_yesterday, missed_days e recovered.
     recovered é do brio: houve um dia feito depois de uma falta anterior.
     Não quer dizer que o retorno de hoje já aconteceu.
     missed_days conta o vão desde hoje e inclui o dia de hoje aberto.
     missed_days_before_today, quando vier, já tira o hoje. Sem ele, a
     frase usa missed_days - 1. Zero e negativo não entram na frase.
     A branch de dia difícil também manda difficult_days,
     difficult_days_used e difficult_days_remaining.
     O placar não entra nesta chamada. */
  sequenciaDaMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/checkins/" + encodeURIComponent(id) + "/streak"), null, { metodo: "GET", auth: true });
  },
  /* POST /api/checkins. O corpo é só mission_id e note.
     A resposta traz day, already_done, checkin e message.
     O check-in não manda difficult. */
  registrarDia: function (id, nota, forDay) {
    var corpo = {
      mission_id: id,
      note: nota
    };
    /* Registrar ontem (Parte 3): só a palavra "yesterday". */
    if (forDay === "yesterday") corpo.for_day = "yesterday";
    return nexusPedir(caminhoComCenario("/api/checkins"), corpo, { metodo: "POST", auth: true });
  },
  /* Recaída na missão de parar (Parte 5): o mesmo POST com relapse: true.
     O dia conta e a sequência não zera. Sem o consentimento da tela 5-C:
     403 health_consent_required (nada gravado). A nota é opcional. */
  registrarRecaida: function (id, nota) {
    var corpo = { mission_id: id, relapse: true };
    if (typeof nota === "string" && nota.trim()) corpo.note = nota.trim();
    return nexusPedir(caminhoComCenario("/api/checkins"), corpo, { metodo: "POST", auth: true });
  },
  /* O mesmo POST, com difficult: true. O nome do campo é difficult.
     A tela só trata como salvo um 2xx em que checkin.difficult é true. */
  registrarDiaDificil: function (id, nota) {
    return nexusPedir(caminhoComCenario("/api/checkins"), {
      mission_id: id,
      note: nota,
      difficult: true,
      /* O toque em «Fiz o mínimo». Sem isto, o servidor responde 400. */
      minimum_done: true
    }, { metodo: "POST", auth: true });
  },
  /* duration_days: 7, 14 ou 30, escolhido no contrato (decisão de 05/12).
     Qualquer outro valor vira 30. Um servidor que ainda não lê esse campo
     cria a missão com 30 dias. Não mandamos level, description nem
     fallback_plan: o servidor não exige esses campos.
     mission_weekdays (1 = segunda ... 7 = domingo) só vai quando a pessoa
     escolheu de 3 a 6 dias. Com os 7, o campo fica de fora: o servidor já
     entende como todos os dias, e a missão não depende da migração 004. */
  criarMissao: function (dados) {
    var corpo = {
      title: dados.title,
      category: dados.category,
      daily_minimum: dados.daily_minimum,
      why_it_matters: dados.why_it_matters,
      mode: "solo",
      duration_days: [7, 14, 30].indexOf(dados.duration_days) !== -1 ? dados.duration_days : 30,
      proof_mode: dados.proof_mode
    };
    if (Array.isArray(dados.mission_weekdays)) corpo.mission_weekdays = dados.mission_weekdays.slice();
    /* Área opcional. Só vai se a pessoa escolheu uma das três. Sem escolha, o campo fica de fora. */
    if (dados.area === "mente" || dados.area === "corpo" || dados.area === "rotina") corpo.area = dados.area;
    /* Assunto opcional. Só vai se sobrou texto depois do trim. Vazio fica de fora. */
    if (typeof dados.subject === "string" && dados.subject.trim()) corpo.subject = dados.subject.trim();
    /* «Quando e onde» opcional, até 120: vai no mesmo pedido, então ou a missão
       nasce com ele ou não nasce. Vazio fica de fora. O par nunca o recebe. */
    if (typeof dados.commitment_window === "string" && dados.commitment_window.trim()) corpo.commitment_window = dados.commitment_window.trim();
    /* Contexto opcional (decisão de 01/12, migração 021): até 280. Vazio fica de fora. */
    if (typeof dados.context === "string" && dados.context.trim()) corpo.context = dados.context.trim();
    /* Direção (Parte 5): só "mais" ou "menos". O «quando der vontade» só vai
       na missão de parar e só depois do consentimento da tela 5-C. */
    if (dados.direction === "mais" || dados.direction === "menos") corpo.direction = dados.direction;
    if (corpo.direction === "menos" && typeof dados.urge_plan === "string" && dados.urge_plan.trim()) corpo.urge_plan = dados.urge_plan.trim();
    return nexusPedir("/api/missions", corpo, { metodo: "POST", auth: true });
  },
  /* PATCH /api/missions/:id/context com { context } (vazio apaga). 200
     { saved, context }; 200 com crisis: true (nada gravado); 400; 404 sem a
     rota (servidor antigo) ou missão de outra pessoa; 503 antes da 021.
     Não gasta as respostas do Grande Irmão. */
  guardarContexto: function (missaoId, texto) {
    return nexusPedir(caminhoComCenario("/api/missions/" + encodeURIComponent(missaoId) + "/context"), { context: texto }, { metodo: "PATCH", auth: true });
  },
  /* PATCH /api/missions/:id/commitment-window com { commitment_window } (vazio
     apaga). «Quando e onde»: opcional, até 120, só o dono vê e edita. 200
     { saved, commitment_window }; 200 com crisis: true (nada gravado); 400;
     404 missão de outra pessoa ou rota ainda sem o servidor. */
  guardarJanela: function (missaoId, texto) {
    return nexusPedir(caminhoComCenario("/api/missions/" + encodeURIComponent(missaoId) + "/commitment-window"), { commitment_window: texto }, { metodo: "PATCH", auth: true });
  },
  /* Opinião (Parte 8): POST /api/feedback { texto, kind? }. 201 { saved, id,
     message }; 200 com crisis: true (nada gravado); 400; 429 (5 por dia);
     503 sem a migração. */
  enviarFeedback: function (dados) {
    return nexusPedir(caminhoComCenario("/api/feedback"), dados, { metodo: "POST", auth: true });
  },
  /* Denúncia de resposta da IA (E2, PR 90 do servidor): POST
     /api/feedback/ai-report { answer, reason }. Só a resposta e o motivo:
     nunca a pergunta, a missão ou o parceiro. 201 { saved, message } ou
     { saved, crisis, message } (grava só o motivo); 400; 429 (10 por dia);
     503 sem a tabela. */
  denunciarRespostaIa: function (resposta, motivo) {
    return nexusPedir(caminhoComCenario("/api/feedback/ai-report"), { answer: resposta, reason: motivo }, { metodo: "POST", auth: true });
  },
  /* Lista do admin (só a conta de admin vê): id curto, data, tipo e texto. */
  feedbackAdmin: function () {
    return nexusPedir("/api/feedback/admin", null, { metodo: "GET", auth: true });
  },
  apagarFeedback: function (id) {
    return nexusPedir("/api/feedback/admin/" + encodeURIComponent(id), null, { metodo: "DELETE", auth: true });
  },
  chaveVapid: function () {
    return nexusPedir("/api/notifications/vapid-key", null, { metodo: "GET" });
  },
  inscreverNotificacao: function (subscription) {
    return nexusPedir("/api/notifications/subscribe", {
      subscription: subscription
    }, { metodo: "POST", auth: true });
  },
  /* Rota nova (auditoria de 30/11): DELETE /api/notifications/subscribe com
     { endpoint }. Só a inscrição deste aparelho e desta conta. Usada ao sair;
     404/405 (rota ainda não no ar) e 401 não mudam nada nem mostram aviso. */
  cancelarInscricao: function (endpoint) {
    return nexusPedir("/api/notifications/subscribe", { endpoint: endpoint }, { metodo: "DELETE", auth: true, semTratarSessao: true });
  },
  saveReminderTime: saveReminderTime,
  lerReminderTime: lerReminderTime,
  /* Rota planejada. O servidor de verdade ainda não tem POST /api/missions/:id/extend.
     O corpo é { days: 36 }. Não reutiliza continue-solo.
     O mock só aceita se a página estiver em localhost, 127.0.0.1 ou [::1].
     Se a resposta não for sucesso, a tela do fim mostra o erro e não segue. */
  estenderMissao: function (id) {
    return nexusPedir(caminhoComCenario("/api/missions/" + encodeURIComponent(id) + "/extend"), {
      days: 36
    }, { metodo: "POST", auth: true });
  },

  /* Painel do admin. Só totais. 401 sem login, 403 se não for admin. */
  pulso: function () {
    return nexusPedir("/api/insights/overview", null, { metodo: "GET", auth: true });
  }
};

/* Reaceitação (PR 28): quem já está com a sessão aberta e precisa aceitar a
   versão atual vai à tela de aceite. Confere uma vez por aba, pelo /me
   (user.legal.needs_acceptance). Não roda na tela de entrar (ela mesma
   cuida disso) nem sem sessão. Sem internet ou com falha: segue a tela,
   e a conferência tenta de novo na próxima tela. */
function nexusConferirAceite() {
  if (typeof document === "undefined" || typeof location === "undefined") return;
  if (/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  var token = "";
  try {
    token = localStorage.getItem("nexus_v2_token") || "";
    if (sessionStorage.getItem(NEXUS_CHAVE_ACEITE_OK) === "sim") return;
  } catch (erro) {
    return;
  }
  if (!token) return;
  NexusApi.eu().then(function (resultado) {
    if (!resultado.ok) return;
    var usuario = resultado.dados && resultado.dados.user;
    var legal = usuario && usuario.legal;
    if (!legal || typeof legal.needs_acceptance !== "boolean") return;
    if (legal.needs_acceptance) {
      location.replace("./index.html" + nexusBuscaTema() + "#aceitar-termos");
      return;
    }
    try {
      sessionStorage.setItem(NEXUS_CHAVE_ACEITE_OK, "sim");
    } catch (erroSessao) {}
  });
}

/* nova-senha.html não usa a sessão (NEXUS_PAGINA_SEM_SESSAO): conferir o
   aceite ou os avisos ali levaria à entrada com um 401, e o link se perderia. */
var NEXUS_SEM_SESSAO_AQUI = typeof window !== "undefined" && window.NEXUS_PAGINA_SEM_SESSAO === true;

if (!NEXUS_SEM_SESSAO_AQUI) nexusConferirAceite();

/* A inscrição do aviso pode ter sumido quando o aparelho limpou os dados
   do site. Refaz em silêncio em qualquer tela já com sessão. */
if (!NEXUS_SEM_SESSAO_AQUI) nexusGarantirAvisos();

/* Moedas (PR 94): o registro devolve coins_earned (1 ou 0). Só com 1 o Hoje
   diz «Você ganhou 1 moeda.» (uma vez, sessionStorage). */
var NEXUS_CHAVE_MOEDA_GANHA = "nexus_v2_moeda_ganha";
function nexusGuardarMoedaGanha(dados) {
  try {
    if (dados && dados.coins_earned === 1) sessionStorage.setItem(NEXUS_CHAVE_MOEDA_GANHA, "1");
  } catch (erro) {}
}
function nexusLerMoedaGanha() {
  try {
    var ganhou = sessionStorage.getItem(NEXUS_CHAVE_MOEDA_GANHA) === "1";
    sessionStorage.removeItem(NEXUS_CHAVE_MOEDA_GANHA);
    return ganhou;
  } catch (erro) {
    return false;
  }
}
