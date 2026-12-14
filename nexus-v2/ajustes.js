/* Tela Ajustes. Horário, aviso no iPhone e saída da conta.
   O interruptor do Grande Irmão fica para outra etapa. */

var CHAVE_TOKEN = "nexus_v2_token";
var CHAVE_USUARIO = "nexus_v2_user";
var CHAVE_LEMBRETE = "nexus_v2_lembrete";
var HORA_PADRAO = "20:00";
var TEXTO_HORA = "Escolha o horário do lembrete.";
var TEXTO_OK = "Horário salvo.";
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

function normalizarHora(valor) {
  if (typeof valor !== "string") return "";
  var achado = valor.match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!achado) return "";
  return achado[1] + ":" + achado[2];
}

function fusoHorario() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (erro) {
    return "UTC";
  }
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

function definirErro(texto) {
  var campo = document.getElementById("horario-hora");
  var aviso = document.getElementById("erro-horario");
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

async function aplicarHorarioGuardado() {
  var campo = document.getElementById("horario");
  var hora = "";
  try {
    var bruto = localStorage.getItem(CHAVE_LEMBRETE);
    if (bruto) {
      var dados = JSON.parse(bruto);
      hora = normalizarHora(dados && dados.reminder_time);
    }
  } catch (erro) {
    hora = "";
  }
  NexusHorario.montar(document, hora || HORA_PADRAO);
  var inicial = document.getElementById("horario").value;
  if (semRedeAgora()) return;
  var resultado;
  try {
    resultado = await NexusApi.lerReminderTime();
  } catch (erro) {
    return;
  }
  if (!resultado || !resultado.ok || !resultado.dados) return;
  var servidor = normalizarHora(resultado.dados.reminder_time);
  if (!servidor || document.getElementById("horario").value !== inicial) return;
  NexusHorario.montar(document, servidor);
  guardarLembreteLocal(servidor);
}

function guardarLembreteLocal(hora) {
  try {
    localStorage.setItem(CHAVE_LEMBRETE, JSON.stringify({
      reminder_time: hora,
      timezone: fusoHorario()
    }));
  } catch (erro) {
    /* O horário continua no campo. A confirmação só aparece se o servidor aceitar. */
  }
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

async function salvarHorario(evento) {
  evento.preventDefault();
  var form = evento.currentTarget;
  if (form.dataset.ocupado === "sim") return;
  var campo = document.getElementById("horario");
  var aviso = document.getElementById("aviso-lembrete");
  var botao = document.getElementById("btn-salvar");
  NexusHorario.ler(document);
  var hora = normalizarHora(campo.value);
  esconderAviso(aviso);
  definirErro("");
  if (!hora) {
    definirErro(TEXTO_HORA);
    document.getElementById("horario-hora").focus();
    return;
  }
  if (semRedeAgora()) {
    mostrarAviso(aviso, "rede", TEXTO_OFF);
    evitarCorte();
    return;
  }
  /* O servidor já tem PUT /api/users/me/reminder. O horário só fica guardado
     no aparelho depois que ele aceita; se falhar, o número continua no campo. */
  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  try {
    var resultado = await NexusApi.saveReminderTime({
      reminder_time: hora,
      timezone: fusoHorario()
    });
    if (!resultado || resultado.semRede) {
      mostrarAviso(aviso, "rede", TEXTO_OFF);
      return;
    }
    if (!resultado.ok) {
      mostrarAviso(aviso, "falha", TEXTO_FALHA);
      return;
    }
    guardarLembreteLocal(hora);
    mostrarAviso(aviso, "ok", TEXTO_OK);
  } catch (erro) {
    mostrarAviso(aviso, "falha", TEXTO_FALHA);
  } finally {
    form.dataset.ocupado = "";
    definirCarregando(botao, false);
    evitarCorte();
  }
}

/* Se um bloco fica cortado pela barra, sobe só o bastante para ele aparecer inteiro. */
function evitarCorte() {
  var barra = document.getElementById("abas");
  if (!barra) return;
  var limite = barra.getBoundingClientRect().top - 8;
  var corte = 0;
  ["titulo-sair", "btn-pedir-saida", "btn-sair", "btn-cancelar", "aviso-lembrete", "aviso-chave"].forEach(function (id) {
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

async function verificarIdade() {
  var bloco = document.getElementById("bloco-idade");
  if (!bloco || !window.NexusApi || !NexusApi.eu) return;
  try {
    var resultado = await NexusApi.eu();
    if (!resultado.ok) return;
    var usuario = resultado.dados && resultado.dados.user;
    if (usuario && usuario.adult_confirmed === true) bloco.hidden = true;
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
  aplicarHorarioGuardado();
  atualizarNotaIphone();

  document.getElementById("form-lembrete").addEventListener("submit", salvarHorario);
  document.getElementById("horario").addEventListener("input", function () {
    if (document.getElementById("horario").getAttribute("aria-invalid") === "true") definirErro("");
  });
  document.getElementById("form-idade").addEventListener("submit", confirmarIdade);
  document.getElementById("nascimento").addEventListener("input", function () {
    if (document.getElementById("nascimento").getAttribute("aria-invalid") === "true") erroIdade("");
  });
  verificarIdade();
  document.getElementById("btn-baixar-chave").addEventListener("click", baixarChave);
  document.getElementById("btn-pedir-saida").addEventListener("click", pedirSaida);
  document.getElementById("btn-cancelar").addEventListener("click", cancelarSaida);
  document.getElementById("btn-sair").addEventListener("click", sairDaConta);
  document.getElementById("btn-tema-escuro").addEventListener("click", function () { escolherTema("escuro"); });
  document.getElementById("btn-tema-claro").addEventListener("click", function () { escolherTema("claro"); });

  atualizarBarra();
  atualizarBotoesTema();
  window.addEventListener("pageshow", irParaEntrarSeSemSessao);

  if (window.NexusDados) NexusDados.aplicar(document);
  document.getElementById("link-meus-dados").href = "meus-dados.html" + buscaTema();
  document.getElementById("link-pessoas-bloqueadas").href = "pessoas-bloqueadas.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  NexusAbas.iniciar("ajustes");
}

iniciar();
