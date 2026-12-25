/* Tela Ajustes. Avisos (interruptor, sem horário desde o N1), aviso no
   iPhone e saída da conta. O interruptor do Grande Irmão fica para outra etapa. */

var CHAVE_TOKEN = "nexus_v2_token";
var CHAVE_USUARIO = "nexus_v2_user";
var CHAVE_AVISO_PERGUNTADO = "nexus_v2_aviso_perguntado";
var LIMITE_INSCRICAO_MS = 8000;
var TEXTO_AVISOS_LIGADOS = "Pronto. Os avisos estão ligados neste aparelho.";
var TEXTO_AVISOS_CARREGANDO = "Carregando…";
var TEXTO_INSCRICAO_FALHOU = "A escolha ficou salva, mas não deu para ligar os avisos neste aparelho agora. Toque em “Permitir neste aparelho” para tentar de novo.";
var TEXTO_SEM_REDE_APARELHO = "Sem internet. Tente de novo quando a conexão voltar.";
var TEXTO_OFF = "Não foi possível salvar agora. Tente de novo quando houver rede.";
var TEXTO_FALHA = "Não foi possível salvar agora. Tente de novo.";

function cenarioDaPagina() {
  try {
    return new URLSearchParams(location.search).get("cenario") || "";
  } catch (erro) {
    return "";
  }
}

function semRedeAgora() {
  var rede = "";
  try {
    rede = new URLSearchParams(location.search).get("rede") || "";
  } catch (erro) {
    rede = "";
  }
  return rede === "off" || navigator.onLine === false;
}

function buscaTema() {
  var tema = "";
  try {
    tema = new URLSearchParams(location.search).get("tema") || "";
  } catch (erro) {
    tema = "";
  }
  if (tema === "claro" || tema === "escuro" || tema === "sistema") return "?tema=" + tema;
  return "";
}

var CHAVE_TEMA = "nexus_v2_tema";

function temaAtual() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "claro" : "escuro";
}

function atualizarBotoesTema() {
  var atual = temaAtual();
  [["btn-tema-escuro", "escuro"], ["btn-tema-claro", "claro"]].forEach(function (par) {
    var botao = document.getElementById(par[0]);
    if (botao) botao.setAttribute("aria-pressed", String(atual === par[1]));
  });
}

/* Animações: escolha só deste aparelho (api.js). Desligadas, os desenhos ficam parados. */
function pintarAnimacoes() {
  var ligadas = nexusAnimacoesLigadas();
  document.getElementById("sw-animacoes").setAttribute("aria-checked", String(ligadas));
  document.getElementById("animacoes-estado").textContent = ligadas ? "Ligadas neste aparelho" : "Desligadas neste aparelho";
}

function alternarAnimacoes() {
  var guardou = nexusGuardarAnimacoes(!nexusAnimacoesLigadas());
  pintarAnimacoes();
  if (!guardou) document.getElementById("animacoes-estado").textContent = "Não deu para guardar a escolha. Tente de novo.";
}

function escolherTema(valor) {
  try {
    localStorage.setItem(CHAVE_TEMA, valor);
  } catch (erro) {
    /* Sem armazenamento, a escolha vale só nesta visita. */
  }
  var destino = location.pathname;
  try {
    var alvo = new URL(location.href);
    alvo.searchParams.delete("tema");
    destino = alvo.pathname + alvo.search;
  } catch (erro) {
    destino = location.pathname;
  }
  location.replace(destino);
}

function icone(tipo) {
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icone");
  var traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
  traco.setAttribute("fill", "none");
  traco.setAttribute("stroke", "currentColor");
  traco.setAttribute("stroke-width", "2");
  traco.setAttribute("stroke-linecap", "round");
  traco.setAttribute("stroke-linejoin", "round");
  if (tipo === "ok") {
    traco.setAttribute("d", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.6 2.6L16.5 9");
  } else if (tipo === "rede") {
    traco.setAttribute("d", "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18");
  } else {
    traco.setAttribute("d", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01");
  }
  svg.appendChild(traco);
  return svg;
}

function mostrarAviso(el, tipo, texto) {
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  var erro = tipo !== "ok";
  el.className = "alerta" + (tipo === "ok" ? " alerta-ok" : " alerta-rede");
  el.setAttribute("role", erro ? "alert" : "status");
  el.setAttribute("aria-live", erro ? "assertive" : "polite");
  el.replaceChildren(icone(tipo), paragrafo);
  el.hidden = false;
}

function esconderAviso(el) {
  if (!el) return;
  el.hidden = true;
  el.replaceChildren();
}

function definirCarregando(botao, ligado) {
  var rotulo = botao.querySelector(".btn-rotulo");
  var spinner = botao.querySelector(".spinner");
  botao.disabled = ligado;
  botao.setAttribute("aria-busy", ligado ? "true" : "false");
  if (rotulo) {
    rotulo.textContent = ligado ? botao.getAttribute("data-carregando") : botao.getAttribute("data-texto");
  }
  if (spinner) spinner.hidden = !ligado;
}

function instaladoNaTelaInicial() {
  var modoSolto = false;
  try {
    modoSolto = window.matchMedia("(display-mode: standalone)").matches;
  } catch (erro) {
    modoSolto = false;
  }
  return navigator.standalone === true || modoSolto;
}

/* iPhone, iPad e iPadOS (que se apresenta como Mac com toque). */
function ehIOS() {
  var agente = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(agente)) return true;
  var plataforma = navigator.platform || "";
  return plataforma === "MacIntel" && navigator.maxTouchPoints > 1;
}

/* O texto é o mesmo do passo 3 do começo.
   Só aparece no iPhone ou iPad, e some se o app já está na Tela de Início. */
function atualizarNotaIphone() {
  var bloco = document.getElementById("bloco-iphone");
  if (!bloco) return;
  bloco.hidden = !(ehIOS() && !instaladoNaTelaInicial());
}

/* ---------- Avisos (N1, 21/12) ----------
   O interruptor é a escolha da conta (PUT notification-preferences
   { reminders }), a mesma de Meus dados. Só muda depois que o servidor
   confirma. Ligar também pede a permissão do aparelho (se ainda não foi
   decidida) e inscreve o aparelho. Desligar não cancela a inscrição: os
   avisos de mensagem usam a mesma. Mexer aqui conta como «já perguntado»:
   o check-in não pergunta de novo. */
var avisos = { lido: false, ligado: false, ocupado: false, inscricaoFalhou: false };

function textoDados(chave) {
  return window.NexusDados ? NexusDados.texto(chave) : "";
}

function pintarAvisos() {
  var botao = document.getElementById("sw-avisos");
  var estadoEl = document.getElementById("avisos-estado");
  if (!botao || !estadoEl) return;
  var aparelho = nexusEstadoDoAviso();
  botao.setAttribute("aria-checked", avisos.ligado ? "true" : "false");
  botao.setAttribute("aria-busy", avisos.ocupado ? "true" : "false");
  botao.disabled = !avisos.lido;
  var texto = textoDados(avisos.ligado ? "ligado" : "desligado");
  if (avisos.ligado && aparelho === "pendente") texto = textoDados("ligadoSemPermissao");
  if (avisos.ligado && aparelho === "bloqueado") texto = textoDados("ligadoBloqueado");
  if (avisos.ligado && aparelho === "sem-suporte") texto = textoDados("ligadoSemSuporte");
  if (!avisos.lido) texto = TEXTO_AVISOS_CARREGANDO;
  if (avisos.ocupado) texto = textoDados("salvando");
  estadoEl.textContent = texto;
  document.getElementById("avisos-bloqueados").hidden = !(avisos.lido && aparelho === "bloqueado");
  document.getElementById("avisos-sem-suporte").hidden = !(avisos.lido && avisos.ligado && aparelho === "sem-suporte" && ehIOS());
  var permitir = document.getElementById("btn-permitir-aparelho");
  if (permitir) permitir.hidden = !(avisos.lido && avisos.ligado && !avisos.ocupado && (aparelho === "pendente" || (aparelho === "permitido" && avisos.inscricaoFalhou)));
}

/* Pede a permissão (se ainda não decidida) e inscreve o aparelho. Devolve
   "inscrito", "falhou" (permitido, mas a inscrição não deu) ou
   "sem-permissao". O pedido do navegador vem do toque (iPhone exige). */
async function permitirNoAparelho() {
  try {
    if (nexusEstadoDoAviso() === "pendente" && typeof Notification.requestPermission === "function") {
      await Promise.resolve(Notification.requestPermission());
    }
  } catch (erroPedido) {
    /* O estado abaixo diz o que o aparelho permitiu. */
  }
  if (nexusEstadoDoAviso() !== "permitido") return "sem-permissao";
  var inscrito = false;
  try {
    inscrito = await nexusComLimite(nexusInscreverAvisos(), LIMITE_INSCRICAO_MS);
  } catch (erroInscricao) {
    inscrito = false;
  }
  avisos.inscricaoFalhou = !inscrito;
  return inscrito ? "inscrito" : "falhou";
}

/* «Permitir neste aparelho»: não muda a escolha da conta. */
async function permitirAparelho() {
  var botao = document.getElementById("btn-permitir-aparelho");
  var aviso = document.getElementById("aviso-avisos");
  if (!botao || botao.disabled) return;
  esconderAviso(aviso);
  if (semRedeAgora()) {
    mostrarAviso(aviso, "rede", TEXTO_SEM_REDE_APARELHO);
    evitarCorte();
    return;
  }
  definirCarregando(botao, true);
  var resultado = await permitirNoAparelho();
  definirCarregando(botao, false);
  pintarAvisos();
  if (resultado === "inscrito") mostrarAviso(aviso, "ok", TEXTO_AVISOS_LIGADOS);
  else if (resultado === "falhou") mostrarAviso(aviso, "falha", TEXTO_INSCRICAO_FALHOU);
  evitarCorte();
  focar(document.getElementById("sw-avisos"));
}

async function carregarAvisos() {
  if (avisos.lido || avisos.ocupado) return;
  var aviso = document.getElementById("aviso-avisos");
  if (semRedeAgora()) {
    mostrarAviso(aviso, "rede", textoDados("carregarAvisosErro"));
    pintarAvisos();
    return;
  }
  var resultado;
  try {
    resultado = await NexusApi.escolhasDeAvisos();
  } catch (erro) {
    resultado = null;
  }
  if (resultado && resultado.sessaoEncerrada) return;
  if (!resultado || !resultado.ok || !resultado.dados) {
    mostrarAviso(aviso, resultado && resultado.semRede ? "rede" : "falha", textoDados("carregarAvisosErro"));
    pintarAvisos();
    return;
  }
  esconderAviso(aviso);
  /* Só «yes» liga. null (nunca escolheu) = desligado. */
  avisos.ligado = !!(resultado.dados.reminders && resultado.dados.reminders.choice === "yes");
  avisos.lido = true;
  pintarAvisos();
}

async function alternarAvisos() {
  if (!avisos.lido || avisos.ocupado) return;
  var aviso = document.getElementById("aviso-avisos");
  esconderAviso(aviso);
  var queroLigar = !avisos.ligado;
  if (semRedeAgora()) {
    mostrarAviso(aviso, "rede", TEXTO_OFF);
    evitarCorte();
    return;
  }
  try { localStorage.setItem(CHAVE_AVISO_PERGUNTADO, "1"); } catch (erroMarca) {}
  avisos.ocupado = true;
  pintarAvisos();
  var aparelho = "";
  if (queroLigar) aparelho = await permitirNoAparelho();
  var resultado;
  try {
    resultado = await NexusApi.mudarLembretes(queroLigar);
  } catch (erro) {
    resultado = null;
  }
  avisos.ocupado = false;
  if (resultado && resultado.sessaoEncerrada) return;
  var confirmou = !!(resultado && resultado.ok && resultado.dados && resultado.dados.reminders && resultado.dados.reminders.choice === (queroLigar ? "yes" : "no"));
  if (!confirmou) {
    pintarAvisos();
    mostrarAviso(aviso, resultado && resultado.semRede ? "rede" : "falha", resultado && resultado.semRede ? TEXTO_OFF : TEXTO_FALHA);
    evitarCorte();
    return;
  }
  avisos.ligado = queroLigar;
  pintarAvisos();
  /* Argos, 22/12: só diz «ligados neste aparelho» com a inscrição feita. */
  if (queroLigar && aparelho === "falhou") {
    mostrarAviso(aviso, "falha", TEXTO_INSCRICAO_FALHOU);
    evitarCorte();
    return;
  }
  var texto = textoDados("lembretesDesligou");
  if (queroLigar) texto = aparelho === "inscrito" ? TEXTO_AVISOS_LIGADOS : textoDados("lembretesLigou");
  mostrarAviso(aviso, "ok", texto);
  evitarCorte();
}

/* Se um bloco fica cortado pela barra, sobe só o bastante para ele aparecer inteiro. */
function evitarCorte() {
  var barra = document.getElementById("abas");
  if (!barra) return;
  var limite = barra.getBoundingClientRect().top - 8;
  var corte = 0;
  ["titulo-sair", "btn-pedir-saida", "btn-sair", "btn-cancelar", "aviso-avisos", "aviso-chave"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el || !el.offsetParent) return;
    var caixa = el.getBoundingClientRect();
    if (caixa.top < limite && caixa.bottom > limite) {
      corte = Math.max(corte, caixa.bottom - limite);
    }
  });
  if (corte > 0) window.scrollBy(0, Math.ceil(corte + 4));
}

function focar(el) {
  if (!el) return;
  try {
    el.focus({ preventScroll: true });
  } catch (erro) {
    el.focus();
  }
}

function pedirSaida() {
  var botao = document.getElementById("btn-pedir-saida");
  var box = document.getElementById("confirma-sair");
  botao.hidden = true;
  botao.setAttribute("aria-expanded", "true");
  box.hidden = false;
  evitarCorte();
  focar(document.getElementById("btn-cancelar"));
}

function cancelarSaida() {
  var botao = document.getElementById("btn-pedir-saida");
  document.getElementById("confirma-sair").hidden = true;
  botao.hidden = false;
  botao.setAttribute("aria-expanded", "false");
  focar(botao);
}

/* Sair apaga tudo o que é nexus_v2_ deste aparelho, inclusive o título visto
   e o pendente. Quem entrar depois não herda o título de outra conta.
   O tema fica. A limpeza é a mesma de api.js, usada na saída por sessão. */
function limparSessao() {
  nexusLimparSessao();
}

/* Auditoria de 30/11 (item 2): antes de limpar, cancela os avisos deste
   aparelho (no servidor e no navegador), para a próxima conta não receber
   os lembretes desta. Com limite de tempo: a saída nunca fica presa. */
async function sairDaConta() {
  var sair = document.getElementById("btn-sair");
  var cancelar = document.getElementById("btn-cancelar");
  if (sair && sair.disabled) return;
  if (sair) {
    sair.disabled = true;
    sair.setAttribute("aria-busy", "true");
  }
  if (cancelar) cancelar.disabled = true;
  await nexusCancelarAvisos(true);
  limparSessao();
  /* O rascunho do onboarding também sai (Argos, 13/12). */
  try { sessionStorage.removeItem("nexus_v2_onboarding"); } catch (erroRascunho) {}
  location.replace("./" + buscaTema());
}

/* Conta antiga: confirmar 18+ sem criar conta nova e sem guardar a data. */
function erroIdade(texto) {
  var campo = document.getElementById("nascimento");
  var aviso = document.getElementById("erro-idade");
  if (!campo || !aviso) return;
  if (texto) {
    aviso.hidden = false;
    aviso.textContent = texto;
    campo.setAttribute("aria-invalid", "true");
    return;
  }
  aviso.hidden = true;
  aviso.textContent = "";
  campo.removeAttribute("aria-invalid");
}

/* Senha por e-mail (PR 95). O endereço vem do /me ou da cópia guardada no
   login; o estado só com o servidor novo (user.email_verified booleano). */
function emailGuardado() {
  try {
    var u = JSON.parse(localStorage.getItem(CHAVE_USUARIO) || "{}");
    return u && typeof u.email === "string" ? u.email : "";
  } catch (erro) {
    return "";
  }
}

function pintarEmail(usuario) {
  if (!window.NexusSenhaEmail) return;
  var T = NexusSenhaEmail.TEXTOS;
  var bloco = document.getElementById("conta-email");
  var email = usuario && typeof usuario.email === "string" && usuario.email ? usuario.email : emailGuardado();
  if (!email) return;
  document.getElementById("email-endereco").textContent = email;
  bloco.hidden = false;
  var estado = document.getElementById("email-estado");
  var confirmar = document.getElementById("email-confirmar");
  var verificado = usuario ? usuario.email_verified : undefined;
  if (verificado !== true && verificado !== false) {
    /* /me falhou ou servidor antigo: só o endereço, sem estado nem botão. */
    estado.hidden = true;
    confirmar.hidden = true;
    return;
  }
  estado.textContent = verificado ? T.confirmado : T.naoConfirmado;
  estado.hidden = false;
  confirmar.hidden = verificado;
}

function avisoEmail(qual, texto) {
  var erro = document.getElementById("email-erro");
  var ok = document.getElementById("email-ok");
  erro.textContent = qual === "erro" ? texto : "";
  erro.hidden = qual !== "erro";
  ok.textContent = qual === "ok" ? texto : "";
  ok.hidden = qual !== "ok";
}

var enviandoEmail = false;

async function pedirConfirmacaoEmail() {
  if (enviandoEmail || !window.NexusSenhaEmail) return;
  var T = NexusSenhaEmail.TEXTOS;
  var botao = document.getElementById("btn-confirmar-email");
  var rotulo = botao.querySelector(".btn-rotulo");
  avisoEmail("", "");
  if (navigator.onLine === false || new URLSearchParams(location.search).get("rede") === "off" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    avisoEmail("erro", T.semRedeLink);
    return;
  }
  enviandoEmail = true;
  botao.disabled = true;
  botao.setAttribute("aria-busy", "true");
  rotulo.textContent = T.enviando;
  var r;
  try {
    r = await NexusApi.pedirConfirmacaoEmail();
  } catch (erro) {
    r = { ok: false, status: 0 };
  }
  enviandoEmail = false;
  botao.disabled = false;
  botao.setAttribute("aria-busy", "false");
  rotulo.textContent = botao.getAttribute("data-texto");
  if (r.sessaoEncerrada) return;
  if (r.ok && r.dados && r.dados.email_verified === true) {
    /* Já estava confirmado: nada foi enviado. */
    pintarEmail({ email: document.getElementById("email-endereco").textContent, email_verified: true });
    return;
  }
  if (r.ok) {
    botao.setAttribute("data-texto", T.enviarDeNovo);
    rotulo.textContent = T.enviarDeNovo;
    avisoEmail("ok", T.enviado);
    return;
  }
  if (r.semRede) return avisoEmail("erro", T.semRedeLink);
  if (r.status === 429) return avisoEmail("erro", T.ajustes429);
  /* 503, 404 (servidor antigo) ou outro erro: o e-mail não saiu. */
  avisoEmail("erro", T.ajustes503);
}

/* Cantinho do urso: a linha só aparece com o saldo dito pelo servidor. */
async function mostrarMoedas() {
  var M = window.NexusMoedas;
  if (!M || !window.NexusApi || !NexusApi.moedas) return;
  try {
    var r = await NexusApi.moedas();
    var saldo = r.ok && r.dados ? Number(r.dados.balance) : NaN;
    if (!isFinite(saldo) || saldo < 0) return;
    document.getElementById("link-moedas-texto").textContent = M.textoLinha(Math.floor(saldo));
    document.getElementById("link-moedas").hidden = false;
  } catch (erro) {
    /* Sem resposta: a linha fica escondida e o resto de Ajustes segue. */
  }
}

async function verificarIdade() {
  var bloco = document.getElementById("bloco-idade");
  if (!bloco || !window.NexusApi || !NexusApi.eu) return;
  try {
    var resultado = await NexusApi.eu();
    if (!resultado.ok) return;
    var usuario = resultado.dados && resultado.dados.user;
    if (usuario && usuario.adult_confirmed === true) bloco.hidden = true;
    /* Perfil: a linha aparece só com o servidor do PR 93 (campo avatar presente). */
    var perfil = document.getElementById("link-perfil");
    if (perfil && usuario && Object.prototype.hasOwnProperty.call(usuario, "avatar")) perfil.hidden = false;
    pintarEmail(usuario);
  } catch (erro) {
    /* Sem resposta, o campo continua à mão para tentar de novo. */
  }
}

async function confirmarIdade(evento) {
  evento.preventDefault();
  var botao = document.getElementById("btn-confirmar-idade");
  var campo = document.getElementById("nascimento");
  if (!botao || botao.disabled || !campo) return;
  erroIdade("");
  var valor = campo.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    erroIdade("Escolha sua data de nascimento.");
    return;
  }
  if (navigator.onLine === false) {
    erroIdade("Sem internet. Tente de novo quando a conexão voltar.");
    return;
  }
  definirCarregando(botao, true);
  try {
    var resultado = await NexusApi.confirmarIdade(valor);
    if (!resultado.ok) {
      var mensagem = resultado.erro || "Não foi possível confirmar agora. Tente de novo.";
      if (resultado.status === 403 && resultado.dados && resultado.dados.under_age) {
        mensagem = "O Nexus é só para maiores de 18 anos.";
      }
      erroIdade(mensagem);
      return;
    }
    var bloco = document.getElementById("bloco-idade");
    var formulario = document.getElementById("form-idade");
    var estado = document.getElementById("estado-idade");
    if (formulario) formulario.hidden = true;
    if (estado) {
      estado.hidden = false;
      estado.textContent = "Idade confirmada.";
      estado.focus();
    }
    if (bloco && estado && !formulario) bloco.hidden = true;
  } finally {
    definirCarregando(botao, false);
  }
}

/* A chave é baixada com a sessão e escrita num arquivo de texto. O valor
   nunca aparece na tela, no diário nem em endereço de navegador. */
async function baixarChave() {
  var botao = document.getElementById("btn-baixar-chave");
  var aviso = document.getElementById("aviso-chave");
  if (!botao || botao.disabled) return;
  var rotulo = botao.querySelector(".btn-rotulo");
  var spinner = botao.querySelector(".spinner");
  aviso.hidden = true;
  aviso.textContent = "";
  if (navigator.onLine === false) {
    aviso.textContent = "Sem internet. Assim que a conexão voltar, tente de novo.";
    aviso.hidden = false;
    evitarCorte();
    return;
  }
  botao.disabled = true;
  botao.setAttribute("aria-busy", "true");
  rotulo.textContent = botao.getAttribute("data-carregando");
  if (spinner) spinner.hidden = false;
  try {
    var resultado = await NexusApi.chaveRecuperacao();
    var chave = resultado.ok && resultado.dados && typeof resultado.dados.key === "string" ? resultado.dados.key : "";
    if (!chave) {
      aviso.textContent = "Não foi possível criar a chave agora. Tente de novo em instantes.";
      aviso.hidden = false;
      evitarCorte();
      return;
    }
    var texto = "Chave de recuperação do Nexus\nGuarde este arquivo em lugar só seu.\n\n" + chave + "\n";
    var endereco = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
    var link = document.createElement("a");
    link.href = endereco;
    link.download = "nexus-chave-de-recuperacao.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(endereco); }, 1000);
    aviso.textContent = "Chave baixada. Guarde o arquivo em lugar só seu.";
    aviso.hidden = false;
    evitarCorte();
  } finally {
    botao.disabled = false;
    botao.setAttribute("aria-busy", "false");
    rotulo.textContent = botao.getAttribute("data-texto");
    if (spinner) spinner.hidden = true;
  }
}

function atualizarBarra() {
  var tema = document.documentElement.getAttribute("data-theme");
  var escuro = tema !== "light";
  var meta = document.getElementById("cor-da-barra");
  if (meta) meta.setAttribute("content", escuro ? "#000000" : "#0B5F52");
}

function irParaEntrarSeSemSessao() {
  var token = "";
  try {
    token = localStorage.getItem(CHAVE_TOKEN) || "";
  } catch (erro) {
    token = "";
  }
  if (token) return;
  location.replace("./" + buscaTema());
}

/* «Meu mérito» saiu daqui: agora é a última linha da aba Comunidade. */

function iniciar() {
  window.NEXUS_CENARIO = cenarioDaPagina();
  var link = document.getElementById("link-ajuda");
  if (link) link.href = "crise.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  atualizarNotaIphone();

  document.getElementById("form-idade").addEventListener("submit", confirmarIdade);
  document.getElementById("nascimento").addEventListener("input", function () {
    if (document.getElementById("nascimento").getAttribute("aria-invalid") === "true") erroIdade("");
  });
  /* O portão 18+ do servidor vale na comunidade e também para criar e aceitar
     convite de Duo e Rival (routes/invites.js). Com a Comunidade fora do beta
     (abas.js), o bloco fica e a primeira frase fala só do Duo e do Rival. */
  if (!NexusAbas.comunidadeAtiva()) document.getElementById("idade-quem").textContent = "O Duo e o Rival são só para maiores de 18 anos.";
  if (window.NexusSenhaEmail) {
    NexusSenhaEmail.aplicar(document);
    pintarEmail(null);
    document.getElementById("btn-confirmar-email").addEventListener("click", pedirConfirmacaoEmail);
  }
  mostrarMoedas();
  verificarIdade();
  document.getElementById("btn-baixar-chave").addEventListener("click", baixarChave);
  document.getElementById("btn-pedir-saida").addEventListener("click", pedirSaida);
  document.getElementById("btn-cancelar").addEventListener("click", cancelarSaida);
  document.getElementById("btn-sair").addEventListener("click", sairDaConta);
  document.getElementById("btn-tema-escuro").addEventListener("click", function () { escolherTema("escuro"); });
  document.getElementById("btn-tema-claro").addEventListener("click", function () { escolherTema("claro"); });

  atualizarBarra();
  atualizarBotoesTema();
  pintarAnimacoes();
  document.getElementById("sw-animacoes").addEventListener("click", alternarAnimacoes);
  window.addEventListener("pageshow", irParaEntrarSeSemSessao);

  if (window.NexusDados) NexusDados.aplicar(document);
  document.getElementById("sw-avisos").addEventListener("click", alternarAvisos);
  document.getElementById("btn-permitir-aparelho").addEventListener("click", permitirAparelho);
  window.addEventListener("online", carregarAvisos);
  pintarAvisos();
  carregarAvisos();
  document.getElementById("link-meus-dados").href = "meus-dados.html" + buscaTema();
  document.getElementById("link-perfil").href = "perfil.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("link-moedas").href = "moedas.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("link-meu-merito").href = "merito.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("link-pessoas-bloqueadas").href = "pessoas-bloqueadas.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  NexusAbas.iniciar("ajustes");
}

iniciar();
