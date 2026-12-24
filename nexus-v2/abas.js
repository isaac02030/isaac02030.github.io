/* Barra Hoje, Missão, Comunidade e Ajustes. As telas seguintes chamam NexusAbas.montar. */

var ABAS = [
  {
    id: "hoje",
    href: "hoje.html",
    texto: "Hoje",
    icone: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"
  },
  {
    /* Várias missões (decisão de 01/12): a aba é «Missões» e abre a lista. */
    id: "missao",
    href: "minhas-missoes.html",
    texto: "Missões",
    icone: "M5 21V4h9l-1.5 3L14 10H5"
  },
  {
    /* Dois bustos de traço, um atrás e um na frente. Sem emoji e sem balão. */
    id: "comunidade",
    href: "comunidades.html",
    texto: "Comunidade",
    icone: "M10 7a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM2 19a5 5 0 0 1 10 0M20 8a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0zM7.5 21a6.5 6.5 0 0 1 13 0"
  },
  {
    id: "ajustes",
    href: "ajustes.html",
    texto: "Ajustes",
    /* Três controles deslizantes. O desenho antigo parecia um sol (tema ou brilho). */
    icone: "M4 6h9M17 6h3M15 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM4 12h3M11 12h9M9 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM4 18h11M19 18h1M17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"
  }
];

function buscaDasAbas(chaves) {
  var params;
  try {
    params = new URLSearchParams(location.search);
  } catch (erro) {
    return "";
  }
  var manter = new URLSearchParams();
  /* ia só existe no teste da tela 4. Sem o parâmetro, a busca fica igual. */
  var lista = chaves || ["tema", "cenario", "rede", "ia"];
  lista.forEach(function (chave) {
    var valor = params.get(chave);
    if (valor) manter.set(chave, valor);
  });
  var texto = manter.toString();
  return texto ? "?" + texto : "";
}

function iconeDaAba(caminho) {
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icone-aba");
  var traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
  traco.setAttribute("fill", "none");
  traco.setAttribute("stroke", "currentColor");
  traco.setAttribute("stroke-width", "2");
  traco.setAttribute("stroke-linecap", "round");
  traco.setAttribute("stroke-linejoin", "round");
  traco.setAttribute("d", caminho);
  svg.appendChild(traco);
  return svg;
}

/* Cada aba é um link para a página dela. O clique empilha no histórico.
   Não usamos location.replace para trocar de aba. */
function montarAbas(ativa) {
  var nav = document.getElementById("abas");
  if (!nav) return;
  if (!nav.getAttribute("aria-label")) nav.setAttribute("aria-label", "Seções");
  var busca = buscaDasAbas();
  nav.replaceChildren();
  ABAS.forEach(function (aba) {
    if (aba.id === "comunidade" && !comunidadeAtiva()) return;
    var link = document.createElement("a");
    link.className = "aba";
    link.href = aba.href + busca;
    link.appendChild(iconeDaAba(aba.icone));
    var texto = document.createElement("span");
    /* O rótulo é uma palavra só em todas as larguras: sem wbr, sem hífen. */
    texto.textContent = aba.texto;
    link.appendChild(texto);
    if (aba.id === ativa) link.setAttribute("aria-current", "page");
    nav.appendChild(link);
  });
  ligarRolagem();
}

var CHAVE_ROLAGEM = "nexus_v2_rolagem_";
var rolagemPronta = false;
var rolagemTimer = 0;
var rolagemTravada = false;

function nomeDaPagina() {
  var nome = "pagina";
  try {
    nome = (location.pathname.split("/").pop() || "hoje.html").toLowerCase();
  } catch (erro) {
    nome = "pagina";
  }
  if (!/^[a-z0-9.-]+$/.test(nome)) nome = "pagina";
  return nome;
}

function lerRolagem() {
  try {
    var bruto = sessionStorage.getItem(CHAVE_ROLAGEM + nomeDaPagina());
    if (bruto == null || bruto === "") return null;
    var y = Number(bruto);
    if (!isFinite(y) || y < 0) return null;
    return y;
  } catch (erro) {
    return null;
  }
}

function guardarRolagem() {
  if (!rolagemPronta || rolagemTravada) return;
  var y = window.scrollY || window.pageYOffset || 0;
  var guardado = lerRolagem();
  var maximo = 0;
  try {
    maximo = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  } catch (erro) {
    maximo = 0;
  }
  if (guardado != null && y + 1 < guardado && maximo + 1 < guardado) return;
  try {
    sessionStorage.setItem(CHAVE_ROLAGEM + nomeDaPagina(), String(y));
  } catch (erro) {}
}

function restaurarRolagem() {
  var y = lerRolagem();
  if (y == null) return;
  rolagemTravada = true;
  window.scrollTo(0, y);
  window.requestAnimationFrame(function () {
    rolagemTravada = false;
  });
}

function ligarRolagem() {
  if (window.__nexusRolagem) return;
  window.__nexusRolagem = true;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("scroll", function () {
    if (rolagemTimer) return;
    rolagemTimer = window.setTimeout(function () {
      rolagemTimer = 0;
      guardarRolagem();
    }, 80);
  }, { passive: true });
  window.addEventListener("pagehide", guardarRolagem);
  window.addEventListener("pageshow", function (evento) {
    if (!evento.persisted) return;
    restaurarRolagem();
  });
  window.addEventListener("DOMContentLoaded", restaurarRolagem);
}

/* Primeira visita desta página na sessão: não há valor, fica no topo.
   Ao voltar pela barra, o valor desta página é restaurado. */
function concluirRolagem() {
  ligarRolagem();
  rolagemPronta = true;
  restaurarRolagem();
  window.requestAnimationFrame(function () {
    restaurarRolagem();
  });
}

function focarSemRolar(el) {
  if (!el) return;
  try {
    el.focus({ preventScroll: true });
  } catch (erro) {
    el.focus();
  }
}

function iniciarAba(ativa) {
  montarAbas(ativa);
  concluirRolagem();
  focarSemRolar(document.querySelector("main h1"));
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
}

/* Tela 4, a resposta do Grande Irmão, fica desligada.
   false: o check-in e o dia difícil voltam para o Hoje.
   true: os dois abrem grande-irmao.html.
   Desenvolvimento é só localhost ou 127.0.0.1.
   ?ia=1 liga a tela só nesse host. Em qualquer outro, o parâmetro não faz nada. */
var NEXUS_ABRIR_TELA_IA_APOS_CHECKIN = false;

function emDesenvolvimento() {
  var host = "";
  try {
    host = String(location.hostname || "");
  } catch (erro) {
    host = "";
  }
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

function abrirTelaIaDepoisDoCheckin() {
  if (NEXUS_ABRIR_TELA_IA_APOS_CHECKIN === true) return true;
  if (!emDesenvolvimento()) return false;
  try {
    return new URLSearchParams(location.search).get("ia") === "1";
  } catch (erro) {
    return false;
  }
}

/* Conversa do Nexus (Grande Irmão) no Hoje. Ligada no beta por decisão do Isaac
   em 28/11, com 4 trocas por dia no servidor. Em desenvolvimento,
   ?cenario=assistente continua abrindo respostas de exemplo, sem API de verdade. */
var NEXUS_ASSISTENTE_ATIVO = true;

/* Interruptor da Comunidade. Ligado: a Comunidade fica no beta (Isaac em
   22/12, memoria/decisoes/2026-12-22-comunidade-fica.md no conselho).
   Com false, a aba some e as páginas da comunidade voltam ao Hoje, sem apagar
   nada; só em localhost, a chave nexus_v2_dev_comunidade = "1" liga de novo. */
var NEXUS_COMUNIDADE_ATIVA = true;
/* Sem ".html": o GitHub Pages também abre /nexus-v2/comunidades (revisão do Argos, 22/12). */
var PAGINAS_DA_COMUNIDADE = ["comunidades", "comunidade", "criar-comunidade", "maratona"];

function comunidadeAtiva() {
  if (NEXUS_COMUNIDADE_ATIVA === true) return true;
  if (!emDesenvolvimento()) return false;
  try {
    return localStorage.getItem("nexus_v2_dev_comunidade") === "1";
  } catch (erro) {
    return false;
  }
}

/* Entrada direta (link antigo, favorito, histórico): volta ao Hoje sem montar
   a página. Devolve true quando fechou, para a página parar antes de pedir algo. */
function fecharComunidadeSeDesligada() {
  if (comunidadeAtiva()) return false;
  if (PAGINAS_DA_COMUNIDADE.indexOf(nomeDaPagina().replace(/\.html?$/, "")) === -1) return false;
  try {
    location.replace("hoje.html" + buscaDasAbas(["tema"]));
  } catch (erro) {}
  return true;
}

function assistenteAtivo() {
  if (NEXUS_ASSISTENTE_ATIVO === true) return true;
  if (!emDesenvolvimento()) return false;
  try {
    return /^assistente/.test(new URLSearchParams(location.search).get("cenario") || "");
  } catch (erro) {
    return false;
  }
}

/* ?missao=ID: a missão escolhida (Minhas missões, linha do Hoje). Só um número. */
function missaoPedida() {
  try {
    var valor = new URLSearchParams(location.search).get("missao") || "";
    return /^[0-9]{1,12}$/.test(valor) ? valor : "";
  } catch (erro) {
    return "";
  }
}

/* A mesma busca com ?missao=ID no lugar do que houver. */
function comMissao(busca, id) {
  var params = new URLSearchParams(busca);
  params.set("missao", String(id));
  return "?" + params.toString();
}

/* A missão pedida, se ela está na lista e ativa (ou à espera do par). */
function missaoPedidaDaLista(lista) {
  var pedida = missaoPedida();
  if (!pedida || !Array.isArray(lista)) return null;
  for (var i = 0; i < lista.length; i++) {
    var m = lista[i];
    if (m && String(m.id) === pedida && (m.status === "active" || m.status === "waiting")) return m;
  }
  return null;
}

/* Quem é a pessoa: o userId que o servidor põe no cartão de entrada (JWT). Só lê
   o que já está no aparelho; nada a mais é guardado. Quem confere a assinatura é
   o servidor, em cada pedido. Sem saber: null. */
function meuId() {
  try {
    var meio = (localStorage.getItem("nexus_v2_token") || "").split(".")[1] || "";
    var id = JSON.parse(atob(meio.replace(/-/g, "+").replace(/_/g, "/"))).userId;
    return Number.isInteger(Number(id)) && Number(id) > 0 ? String(Number(id)) : null;
  } catch (erro) {
    return null;
  }
}

/* ⚠️ Só os check-ins da própria pessoa. O progresso vem num grupo por id de quem
   registrou, e quem ainda não registrou não aparece: aí são zero, nunca «o que
   sobrou», que são os dias do par (ou de um par que já saiu). */
function meusRegistros(progresso) {
  var todos = progresso && progresso.progress;
  var eu = meuId();
  var meu = eu && todos && typeof todos === "object" && Object.prototype.hasOwnProperty.call(todos, eu) ? todos[eu] : null;
  return meu && Array.isArray(meu.checkins) ? meu.checkins : [];
}

/* A pessoa é a dona da missão (quem criou, ou quem ficou com ela depois do Duo).
   Só o dono lê e escreve a descrição. Sem saber quem é a pessoa: não é. */
function souDono(missao) {
  var eu = meuId();
  return !!eu && !!missao && missao.user_id != null && String(missao.user_id) === eu;
}

/* A missão é da pessoa se foi ela que criou, ou no Duo em que ela é o par (a
   missão é a mesma para os dois). Num Rival antigo a lista pode trazer a missão
   do outro: essa não é. Sem saber quem é a pessoa, nenhuma é. */
function missaoMinha(missao) {
  var eu = meuId();
  if (!eu || !missao) return false;
  if (souDono(missao)) return true;
  return missao.mode === "parceiro" && missao.partner_id != null && String(missao.partner_id) === eu;
}

/* A lista sem as missões do outro (Rival antigo). O Hoje e as telas que escolhem
   missão usam a mesma, para o registro nunca cair na missão de outra pessoa. */
function missoesMinhas(lista) {
  return Array.isArray(lista) ? lista.filter(missaoMinha) : [];
}

/* Crise da lista de transtorno alimentar (PR 66 do servidor): crisis_kind
   escolhe a frase da tela de ajuda. Só estes três valores; qualquer outro
   (ou nenhum) abre a tela de sempre. O aviso calmo (alimentar_aviso) não é
   crise e não abre a tela sozinho. */
var TIPOS_DE_CRISE = ["alimentar", "alimentar_suave", "alimentar_outra"];

function tipoDeCrise(dados) {
  var tipo = dados && typeof dados.crisis_kind === "string" ? dados.crisis_kind : "";
  return TIPOS_DE_CRISE.indexOf(tipo) !== -1 ? tipo : "";
}

function comTipoDeCrise(busca, dados) {
  var tipo = tipoDeCrise(dados);
  if (!tipo) return busca;
  return (busca ? busca + "&" : "?") + "tipo=" + tipo;
}

/* A tela de ajuda não carrega o api.js. Ela deixa a mesma data do aceno comum do
   urso (nexusMarcarAceno), que não diz que a ajuda abriu, e apaga o pulo e o
   «sim» que esperavam. Assim nenhum gesto alegre vem depois. */
function semGestoHoje() {
  try {
    sessionStorage.removeItem("nexus_v2_urso_pula");
    sessionStorage.removeItem("nexus_v2_urso_sim");
  } catch (erroSinal) {}
  try {
    var d = new Date();
    var hoje = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    /* Só nesta aba: também sem pulo, visto do registro nem Dia 30 (api.js). */
    try { sessionStorage.setItem("nexus_v2_urso_parado", hoje); } catch (erroAba) {}
    localStorage.setItem("nexus_v2_urso_acenou", hoje);
  } catch (erroData) {}
}

var NexusAbas = {
  semGestoHoje: semGestoHoje,
  tipoDeCrise: tipoDeCrise,
  comTipoDeCrise: comTipoDeCrise,
  comMissao: comMissao,
  missaoPedida: missaoPedida,
  missaoPedidaDaLista: missaoPedidaDaLista,
  souDono: souDono,
  missaoMinha: missaoMinha,
  missoesMinhas: missoesMinhas,
  meuId: meuId,
  meusRegistros: meusRegistros,
  montar: montarAbas,
  iniciar: iniciarAba,
  busca: buscaDasAbas,
  concluirRolagem: concluirRolagem,
  focar: focarSemRolar,
  emDev: emDesenvolvimento,
  abrirTelaIa: abrirTelaIaDepoisDoCheckin,
  assistenteAtivo: assistenteAtivo,
  comunidadeAtiva: comunidadeAtiva,
  fecharComunidadeSeDesligada: fecharComunidadeSeDesligada
};

/* Atalho de ajuda (reunião 15): o link do topo leva o tema junto para a tela
   de ajuda. Não guarda o clique. Sem abas.js (tela de entrar), fica
   crise.html, que já funciona. */
(function () {
  var link = document.getElementById("link-ajuda");
  if (link && link.classList.contains("link-ajuda-topo")) link.href = "crise.html" + buscaDasAbas(["tema", "cenario", "rede"]);
})();
