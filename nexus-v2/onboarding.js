/* Começo da missão, em quatro passos.
   Os passos 1, 2 e 3 não falam com o servidor.
   Parte 4 (18/12): o passo 1 tem a direção (começar/fazer mais × parar/fazer
   menos) e o passo 2 a Área, as duas sugeridas pela frase em direcao.js, no
   aparelho e sem IA. A área sempre vai; a direção fica só no aparelho.
   O passo 3 escolhe os dias da missão (de 3 a 7; textos em dias-da-missao.js).
   O passo 4 cria a missão e, se a pessoa aceitou, liga o aviso.
   Com os 7 dias marcados, mission_weekdays não vai no pedido: a missão sem
   escolha nunca depende da migração 004 do servidor. */

var CHAVE_RASCUNHO = "nexus_v2_onboarding";
var CHAVE_LEMBRETE = "nexus_v2_lembrete";
var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";
var TEXTO_SEM_REDE_MISSAO = NexusDias.TEXTOS.semRedeMissao;
var TEXTO_FALHA_MISSAO = "Não foi possível criar a missão. Tente de novo.";
var LIMITE_AVISO_MS = 8000;
var HORA_PADRAO = "20:00";
var rascunhoExistia = false;

var AREAS = ["mente", "corpo", "rotina"];
/* Lista fechada aceita pelo servidor. Qualquer outro valor volta como vazio. */
var CATEGORIAS = ["aprendizagem", "fitness", "outro"];
/* Duração da missão (decisão de 05/12). Só a de 30 dias conta para mérito
   e para criar comunidade. Valor fora da lista volta para 30. */
var DURACOES = [7, 14, 30];
var DURACAO_PADRAO = 30;

var estado = {
  passo: 1,
  category: "",
  title: "",
  area: "rotina",
  areaTocada: false,
  direcao: "mais",
  direcaoTocada: false,
  subject: "",
  context: "",
  why_it_matters: "",
  daily_minimum: "",
  commitment_window: "",
  duration_days: DURACAO_PADRAO,
  mission_weekdays: NexusDias.TODOS.slice(),
  diasVistos: false,
  reminder_time: ""
};

/* Missão de parar (Parte 5). O «quando der vontade» fica só na memória da
   página (nunca no rascunho do aparelho): é dado que pode revelar saúde.
   saude: escolha da tela 5-C lida no servidor ("yes", "no", "indisponivel"
   ou "desconhecida"); só é pedida quando a direção é «menos». */
var parar = { saude: "desconhecida", lendo: false, lida: false };

function iconeAviso(tipo) {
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
  } else if (tipo === "info") {
    traco.setAttribute("d", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01");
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
  el.className = "alerta alerta-" + tipo;
  el.replaceChildren(iconeAviso(tipo), paragrafo);
  el.hidden = false;
}

function esconderAviso(el) {
  if (!el) return;
  el.hidden = true;
  el.replaceChildren();
}

function definirErro(campo, aviso, texto) {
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

function textoLimpo(valor, maximo) {
  if (typeof valor !== "string") return "";
  var limpo = valor.replace(/[\u0000-\u001F]/g, "");
  if (limpo.length > maximo) limpo = limpo.slice(0, maximo);
  return limpo;
}

function lerRascunho() {
  try {
    var bruto = sessionStorage.getItem(CHAVE_RASCUNHO);
    if (!bruto) return;
    rascunhoExistia = true;
    var dados = JSON.parse(bruto);
    if (!dados || typeof dados !== "object") return;
    var categoria = categoriaValida(dados.category);
    var passo = dados.passo === 2 || dados.passo === 3 || dados.passo === 4 ? dados.passo : 1;
    var horario = normalizarHora(dados.reminder_time);
    estado.category = categoria;
    estado.title = textoLimpo(dados.title, 255);
    estado.area = areaValida(dados.area) || NexusDirecao.AREA_PADRAO;
    estado.areaTocada = dados.areaTocada === true;
    estado.direcao = NexusDirecao.valida(dados.direcao) || "mais";
    estado.direcaoTocada = dados.direcaoTocada === true;
    estado.subject = textoLimpo(dados.subject, 60);
    estado.context = textoLimpo(dados.context, 280);
    estado.why_it_matters = textoLimpo(dados.why_it_matters, 2000);
    estado.daily_minimum = textoLimpo(dados.daily_minimum, 120);
    estado.commitment_window = textoLimpo(dados.commitment_window, 120);
    estado.duration_days = duracaoValida(dados.duration_days);
    estado.reminder_time = horario;
    if (Array.isArray(dados.mission_weekdays)) estado.mission_weekdays = NexusDias.limpar(dados.mission_weekdays);
    estado.diasVistos = dados.diasVistos === true;
    estado.passo = passo;
    if (estado.passo > 1 && (!estado.category || !estado.title.trim())) estado.passo = 1;
    if (estado.passo > 2 && (!estado.why_it_matters.trim() || !estado.daily_minimum.trim())) estado.passo = 2;
    if (estado.passo > 3 && !NexusDias.pedido(estado.mission_weekdays).ok) estado.passo = 3;
  } catch (erro) {
    estado.passo = 1;
  }
}

/* Crise no contrato: apaga o rascunho (sessionStorage e, por garantia,
   localStorage), esvazia os campos e o estado. Nada do que foi escrito fica. */
function apagarContratoDoAparelho() {
  try {
    sessionStorage.removeItem(CHAVE_RASCUNHO);
  } catch (erroSessao) {}
  try {
    localStorage.removeItem(CHAVE_RASCUNHO);
  } catch (erroLocal) {}
  estado.title = "";
  estado.subject = "";
  estado.context = "";
  estado.why_it_matters = "";
  estado.daily_minimum = "";
  estado.category = "";
  estado.area = "rotina";
  estado.areaTocada = false;
  estado.direcao = "mais";
  estado.direcaoTocada = false;
  estado.passo = 1;
  rascunhoExistia = false;
  Array.prototype.forEach.call(document.querySelectorAll("form"), function (form) {
    try {
      form.reset();
    } catch (erroForm) {}
  });
  Array.prototype.forEach.call(document.querySelectorAll("input[type=text], textarea"), function (campo) {
    campo.value = "";
  });
}

/* A ajuda abre no lugar desta tela (replace): voltar não traz o contrato de volta. */
function abrirAjudaDoContrato() {
  var busca = "";
  try {
    var tema = new URLSearchParams(location.search).get("tema");
    if (tema === "claro" || tema === "escuro" || tema === "sistema") busca = "?tema=" + tema;
  } catch (erro) {}
  location.replace("crise.html" + busca);
}

function guardarRascunho() {
  try {
    sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({
      passo: estado.passo,
      category: estado.category,
      title: estado.title,
      area: estado.area,
      areaTocada: estado.areaTocada,
      direcao: estado.direcao,
      direcaoTocada: estado.direcaoTocada,
      subject: estado.subject,
      context: estado.context,
      why_it_matters: estado.why_it_matters,
      daily_minimum: estado.daily_minimum,
      commitment_window: estado.commitment_window,
      duration_days: estado.duration_days,
      mission_weekdays: estado.mission_weekdays,
      diasVistos: estado.diasVistos,
      reminder_time: estado.reminder_time
    }));
  } catch (erro) {
    /* Sem espaço no aparelho, os campos da página ainda guardam o que foi digitado. */
  }
}

function normalizarHora(valor) {
  if (typeof valor !== "string") return "";
  var achado = valor.match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!achado) return "";
  return achado[1] + ":" + achado[2];
}

function areaValida(valor) {
  return AREAS.indexOf(valor) === -1 ? "" : valor;
}

function duracaoValida(valor) {
  var n = typeof valor === "number" || typeof valor === "string" ? Number(valor) : NaN;
  return DURACOES.indexOf(n) === -1 ? DURACAO_PADRAO : n;
}

function duracaoEscolhida() {
  var botao = document.querySelector('.duracao[aria-pressed="true"]');
  return duracaoValida(botao ? botao.getAttribute("data-duracao") : DURACAO_PADRAO);
}

function aplicarDuracao(valor) {
  var escolhida = duracaoValida(valor);
  document.querySelectorAll(".duracao").forEach(function (botao) {
    botao.setAttribute("aria-pressed", Number(botao.getAttribute("data-duracao")) === escolhida ? "true" : "false");
  });
}

function ligarDuracao() {
  document.querySelectorAll(".duracao").forEach(function (botao) {
    botao.addEventListener("click", function () {
      aplicarDuracao(botao.getAttribute("data-duracao"));
      lerCampos();
      atualizarPrevia();
    });
  });
}

function categoriaValida(valor) {
  return CATEGORIAS.indexOf(valor) === -1 ? "" : valor;
}

function areaEscolhida() {
  var botao = document.querySelector('.area[aria-pressed="true"]');
  if (!botao) return "";
  return areaValida(botao.getAttribute("data-area"));
}

/* Sempre uma área marcada: valor fora da lista vira Rotina (o padrão). */
function aplicarArea(valor) {
  var escolhida = areaValida(valor) || NexusDirecao.AREA_PADRAO;
  document.querySelectorAll(".area").forEach(function (botao) {
    botao.setAttribute("aria-pressed", botao.getAttribute("data-area") === escolhida ? "true" : "false");
  });
}

/* ---------- Direção e área sugerida (Parte 4) ---------- */

var TEXTO_AREA_SUGERIDA = "Sugerida pela sua frase. Toque em outra para trocar.";
var TEXTO_AREA_PADRAO = "Sem pista na frase, fica Rotina. Toque em outra para trocar.";
var TEXTO_AREA_TOCADA = "Toque em outra para trocar.";

function direcaoEscolhida() {
  var botao = document.querySelector('.direcao[aria-pressed="true"]');
  return (botao && NexusDirecao.valida(botao.getAttribute("data-direcao"))) || "mais";
}

function aplicarDirecao(valor) {
  var escolhida = NexusDirecao.valida(valor) || "mais";
  document.querySelectorAll(".direcao").forEach(function (botao) {
    botao.setAttribute("aria-pressed", botao.getAttribute("data-direcao") === escolhida ? "true" : "false");
  });
}

/* Enquanto a pessoa não tocou na direção, ela acompanha a frase. Quando a
   frase troca a marcada, o leitor de tela ouve «Marcado: …» uma vez (só na
   troca, não a cada tecla; ao abrir a página, calado). */
function sugerirDirecao(evento) {
  if (estado.direcaoTocada) return;
  var antes = direcaoEscolhida();
  var nova = NexusDirecao.pareceParar(document.getElementById("objetivo").value) ? "menos" : "mais";
  if (nova === antes) return;
  aplicarDirecao(nova);
  var aviso = document.getElementById("direcao-aviso");
  var botao = document.querySelector('.direcao[data-direcao="' + nova + '"]');
  if (aviso && botao && evento) aviso.textContent = "Marcado: " + botao.textContent.trim();
}

/* Ao chegar no passo 2: sem toque na área, ela vem da frase. */
function sugerirArea() {
  var dica = document.getElementById("area-dica");
  if (estado.areaTocada) {
    if (dica) dica.textContent = TEXTO_AREA_TOCADA;
    return;
  }
  var pista = NexusDirecao.pistaDeArea(document.getElementById("objetivo").value);
  aplicarArea(pista || NexusDirecao.AREA_PADRAO);
  if (dica) dica.textContent = pista ? TEXTO_AREA_SUGERIDA : TEXTO_AREA_PADRAO;
}

function categoriaEscolhida() {
  var marcado = document.querySelector('input[name="categoria"]:checked');
  if (!marcado) return "";
  return categoriaValida(marcado.value);
}

function atualizarContadorJanela() {
  var campo = document.getElementById("janela");
  var contador = document.getElementById("janela-contador");
  if (!campo || !contador) return;
  var n = campo.value.length;
  contador.hidden = n < 100;
  contador.textContent = n >= 100 ? n + " de 120" : "";
  contador.classList.toggle("no-limite", n >= 120);
}

function atualizarContadorAssunto() {
  var campo = document.getElementById("assunto");
  var contador = document.getElementById("assunto-contador");
  if (!campo || !contador) return;
  var n = campo.value.length;
  contador.textContent = n + " de 60";
  contador.classList.toggle("no-limite", n >= 60);
}

/* O mesmo contador de 280 das notas e do chat (nota-limite.js). */
var atualizarContadorContexto = function () {};

function lerCampos() {
  estado.category = categoriaEscolhida();
  estado.title = document.getElementById("objetivo").value;
  estado.area = areaEscolhida() || NexusDirecao.AREA_PADRAO;
  estado.direcao = direcaoEscolhida();
  estado.subject = document.getElementById("assunto").value;
  estado.context = document.getElementById("contexto").value;
  estado.why_it_matters = document.getElementById("porque").value;
  estado.daily_minimum = document.getElementById("minimo").value;
  estado.commitment_window = document.getElementById("janela").value;
  estado.duration_days = duracaoEscolhida();
  estado.mission_weekdays = diasMarcados();
  estado.reminder_time = normalizarHora(document.getElementById("horario").value);
  NexusHorario.ler(document);
  guardarRascunho();
}

function aplicarRascunho() {
  document.querySelectorAll('input[name="categoria"]').forEach(function (radio) {
    radio.checked = radio.value === estado.category;
  });
  document.getElementById("objetivo").value = estado.title;
  aplicarArea(estado.area);
  aplicarDirecao(estado.direcao);
  sugerirDirecao();
  sugerirArea();
  document.getElementById("assunto").value = estado.subject;
  atualizarContadorAssunto();
  document.getElementById("contexto").value = estado.context;
  atualizarContadorContexto();
  document.getElementById("porque").value = estado.why_it_matters;
  document.getElementById("minimo").value = estado.daily_minimum;
  document.getElementById("janela").value = estado.commitment_window;
  atualizarContadorJanela();
  aplicarDuracao(estado.duration_days);
  NexusHorario.montar(document, estado.reminder_time || (rascunhoExistia ? "" : HORA_PADRAO));
  aplicarDias(estado.mission_weekdays);
  marcarCartas();
  atualizarExemplo();
  atualizarPrevia();
  atualizarNotaIphone();
}

function marcarCartas() {
  document.querySelectorAll(".carta").forEach(function (carta) {
    var input = carta.querySelector("input");
    carta.classList.toggle("escolhida", !!(input && input.checked));
  });
}

function atualizarExemplo() {
  var dica = document.getElementById("objetivo-dica");
  var categoria = categoriaEscolhida();
  if (categoria === "outro") dica.textContent = "Ex.: Meditar dez minutos por dia";
  else if (categoria === "fitness") dica.textContent = "Ex.: Treinar cinco vezes por semana";
  else dica.textContent = "Ex.: Praticar inglês todos os dias";
}

function ehIOS() {
  var agente = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(agente)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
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

/* O recado do iPhone só aparece no iOS, e some se o app já está na Tela de Início. */
function atualizarNotaIphone() {
  var nota = document.getElementById("nota-iphone");
  if (!nota) return;
  nota.hidden = !(ehIOS() && !instaladoNaTelaInicial());
}

function preencherTrecho(el, valor) {
  var texto = valor.trim();
  if (!texto) {
    el.textContent = "…";
    el.classList.add("vazio");
    return;
  }
  el.textContent = texto;
  el.classList.remove("vazio");
}

function atualizarPrevia() {
  var rotuloDuracao = document.getElementById("previa-duracao");
  if (rotuloDuracao) rotuloDuracao.textContent = "Em " + duracaoEscolhida() + " dias, vou";
  preencherTrecho(document.getElementById("previa-objetivo"), document.getElementById("objetivo").value);
  preencherTrecho(document.getElementById("previa-minimo"), document.getElementById("minimo").value);
  preencherTrecho(document.getElementById("previa-porque"), document.getElementById("porque").value);
  /* A linha «Dias» é preenchida depois que a pessoa passa pelo passo 3. */
  preencherTrecho(document.getElementById("previa-dias"), estado.diasVistos ? NexusDias.resumo(diasMarcados()) : "");
  /* Sem dias escolhidos ainda, a linha some em vez de ficar com «…». */
  var linhaDias = document.getElementById("previa-dias");
  if (linhaDias && linhaDias.parentElement) linhaDias.parentElement.hidden = !estado.diasVistos;
}

/* ---------- Passo 3: os dias ---------- */

var DESENHO_VISTO = "M5 12.5l4.5 4.5L19 7.5";

function montarDias() {
  var grade = document.getElementById("dias-grade");
  var pecas = NexusDias.CURTOS.map(function (curto, i) {
    var rotulo = document.createElement("label");
    rotulo.className = "dia";
    var caixa = document.createElement("input");
    caixa.type = "checkbox";
    caixa.name = "mission_weekdays";
    caixa.value = String(i + 1);
    caixa.checked = true;
    caixa.setAttribute("aria-label", NexusDias.LONGOS[i]);
    var visual = document.createElement("span");
    visual.className = "dia-caixa";
    visual.setAttribute("aria-hidden", "true");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "dia-visto");
    var traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
    traco.setAttribute("fill", "none");
    traco.setAttribute("stroke", "currentColor");
    traco.setAttribute("stroke-width", "2.5");
    traco.setAttribute("stroke-linecap", "round");
    traco.setAttribute("stroke-linejoin", "round");
    traco.setAttribute("d", DESENHO_VISTO);
    svg.appendChild(traco);
    var nome = document.createElement("span");
    nome.textContent = curto;
    visual.appendChild(svg);
    visual.appendChild(nome);
    rotulo.appendChild(caixa);
    rotulo.appendChild(visual);
    return rotulo;
  });
  grade.replaceChildren.apply(grade, pecas);
}

function caixasDosDias() {
  return Array.prototype.slice.call(document.querySelectorAll('input[name="mission_weekdays"]'));
}

function diasMarcados() {
  var caixas = caixasDosDias();
  if (!caixas.length) return estado.mission_weekdays.slice();
  return NexusDias.limpar(caixas.filter(function (c) { return c.checked; }).map(function (c) { return Number(c.value); }));
}

function aplicarDias(lista) {
  var marcados = {};
  NexusDias.limpar(lista).forEach(function (d) { marcados[d] = true; });
  caixasDosDias().forEach(function (caixa) {
    caixa.checked = !!marcados[Number(caixa.value)];
  });
  atualizarDias(false);
}

function mostrarErroDias(texto) {
  var aviso = document.getElementById("erro-dias");
  var grupo = document.getElementById("grupo-dias");
  if (!texto) {
    aviso.hidden = true;
    aviso.replaceChildren();
    grupo.removeAttribute("aria-invalid");
    return;
  }
  var frase = document.createElement("span");
  frase.textContent = texto;
  aviso.replaceChildren(iconeAviso("info"), frase);
  aviso.hidden = false;
  grupo.setAttribute("aria-invalid", "true");
}

/* Contador vivo. Abaixo de 3, o aviso aparece, mas o toque nunca é bloqueado. */
function atualizarDias(avisar) {
  var marcados = diasMarcados();
  document.getElementById("contador-dias").textContent = NexusDias.contador(marcados.length);
  if (marcados.length < NexusDias.MINIMO) {
    if (avisar) mostrarErroDias(NexusDias.TEXTOS.erroMinimo);
  } else {
    mostrarErroDias("");
  }
}

function focarGrupoDias() {
  var grupo = document.getElementById("grupo-dias");
  try {
    grupo.focus({ preventScroll: false });
  } catch (erro) {
    grupo.focus();
  }
}

function aplicarTextosDosDias() {
  document.querySelectorAll("[data-texto-dias]").forEach(function (el) {
    var chave = el.getAttribute("data-texto-dias");
    if (Object.prototype.hasOwnProperty.call(NexusDias.TEXTOS, chave)) el.textContent = NexusDias.TEXTOS[chave];
  });
}

function tituloDoPasso(numero) {
  if (numero === 2) return "O seu contrato — Nexus";
  if (numero === 3) return NexusDias.TEXTOS.titulo + " — Nexus";
  if (numero === 4) return "Quando lembramos você? — Nexus";
  return "O que você quer cumprir? — Nexus";
}

function mostrarPasso(numero, moverFoco) {
  estado.passo = numero;
  lerCampos();
  document.getElementById("passo-1").hidden = numero !== 1;
  document.getElementById("passo-2").hidden = numero !== 2;
  document.getElementById("passo-3").hidden = numero !== 3;
  document.getElementById("passo-4").hidden = numero !== 4;
  document.title = tituloDoPasso(numero);
  if (numero === 4) {
    fecharIndisponivel();
    aplicarAviso();
  }
  window.scrollTo(0, 0);
  if (!moverFoco) return;
  var titulo = document.getElementById("titulo-" + numero);
  try {
    titulo.focus({ preventScroll: true });
  } catch (erroFoco) {
    titulo.focus();
  }
}

function aplicarAviso() {
  var permissao = "Notification" in window ? Notification.permission : "ausente";
  var ok = document.getElementById("aviso-ok");
  var recusa = document.getElementById("aviso-recusado");
  var botao = document.getElementById("btn-aviso");
  /* Sem a caixa marcada, nada de pedido nem de aviso sobre permissão. */
  var quer = document.getElementById("quero-lembretes").checked;
  if (!quer) {
    ok.hidden = true;
    botao.hidden = true;
    recusa.hidden = true;
    recusa.textContent = "";
    return;
  }
  ok.hidden = permissao !== "granted";
  botao.hidden = permissao === "granted";
  if (permissao === "denied") {
    recusa.hidden = false;
    recusa.textContent = "O aviso não foi permitido. Você ainda pode começar a missão.";
    return;
  }
  if (permissao === "ausente") {
    recusa.hidden = false;
    recusa.textContent = "Este navegador não pediu o aviso. Você ainda pode começar a missão.";
    return;
  }
  recusa.hidden = true;
  recusa.textContent = "";
}

function pedirAviso() {
  if (!("Notification" in window) || typeof Notification.requestPermission !== "function") {
    aplicarAviso();
    return;
  }
  var pedido;
  try {
    pedido = Notification.requestPermission();
  } catch (erro) {
    aplicarAviso();
    return;
  }
  Promise.resolve(pedido).then(function () {
    aplicarAviso();
  }).catch(function () {
    aplicarAviso();
  });
}

function fusoHorario() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch (erro) {
    return "UTC";
  }
}

function guardarLembreteLocal(hora) {
  try {
    localStorage.setItem(CHAVE_LEMBRETE, JSON.stringify({
      reminder_time: hora,
      timezone: fusoHorario()
    }));
  } catch (erro) {
    /* O horário continua no campo da página. */
  }
}

function comTempo(promessa, ms) {
  return Promise.race([
    promessa,
    new Promise(function (_, rejeitar) {
      setTimeout(function () { rejeitar(new Error("tempo")); }, ms);
    })
  ]);
}

/* Só corre depois que a missão existe. Falha aqui não desfaz a missão.
   A inscrição fica em api.js (nexusInscreverAvisos), a mesma de Meus dados. */
async function inscreverSeAceito() {
  await nexusInscreverAvisos();
}

function travarPasso4(ligado) {
  document.querySelectorAll("[data-voltar]").forEach(function (botao) {
    botao.disabled = ligado;
  });
  var aviso = document.getElementById("btn-aviso");
  if (aviso && !aviso.hidden) aviso.disabled = ligado;
}

/* Parte 5: a pergunta do mínimo vira a do limite na missão de parar, o
   aviso «não é um tratamento» aparece quando a frase fala de saúde ou
   dependência, e o bloco da 5-C só existe na missão de parar. */
function aplicarDirecaoNoContrato() {
  var menos = direcaoEscolhida() === "menos";
  var T = window.NexusParar ? NexusParar.TEXTOS : null;
  if (T) {
    document.getElementById("minimo-rotulo").textContent = menos ? T.rotuloLimite : T.rotuloMinimo;
    document.getElementById("minimo-dica").textContent = menos ? T.dicaLimite : T.dicaMinimo;
    document.getElementById("previa-minimo-rotulo").textContent = menos ? T.previaLimite : T.previaMinimo;
  }
  var titulo = document.getElementById("objetivo").value;
  document.getElementById("aviso-tratamento").hidden = !(window.NexusDirecao && NexusDirecao.pareceSaude(titulo));
  var bloco = document.getElementById("bloco-parar");
  /* Antes da migração 026 o servidor não guarda o plano: o bloco não aparece. */
  bloco.hidden = !menos || parar.saude === "indisponivel";
  pintarConsentimento();
  if (menos && !parar.lida && !parar.lendo) lerEscolhaDeSaude();
}

function pintarConsentimento() {
  var jaDado = parar.saude === "yes";
  var caixa = document.getElementById("saude-caixa");
  document.getElementById("caixa-saude").hidden = jaDado;
  document.getElementById("consent-ja").hidden = !jaDado;
  document.getElementById("campo-vontade").hidden = !(jaDado || caixa.checked);
}

async function lerEscolhaDeSaude() {
  if (!window.NexusApi || !NexusApi.escolhaDeSaude) return;
  parar.lendo = true;
  try {
    var resposta = await NexusApi.escolhaDeSaude();
    parar.saude = window.NexusParar ? NexusParar.lerEscolha(resposta) : "desconhecida";
    parar.lida = parar.saude !== "desconhecida";
  } catch (erro) {
    parar.saude = "desconhecida";
  } finally {
    parar.lendo = false;
  }
  aplicarDirecaoNoContrato();
}

function atualizarContadorVontade() {
  var campo = document.getElementById("vontade");
  document.getElementById("vontade-contador").textContent = Array.from(campo.value).length + " de 200";
}

/* O plano só vai com o sim (já dado ou marcado agora) e só na missão de parar. */
function vontadeParaEnviar() {
  if (estado.direcao !== "menos") return "";
  if (parar.saude !== "yes" && !document.getElementById("saude-caixa").checked) return "";
  return document.getElementById("vontade").value.replace(/\s+/g, " ").trim();
}

function enviarPasso1(evento) {
  evento.preventDefault();
  var objetivo = document.getElementById("objetivo");
  var grupo = document.getElementById("grupo-categoria");
  var erroCategoria = document.getElementById("erro-categoria");
  var erroObjetivo = document.getElementById("erro-objetivo");
  var alerta = document.getElementById("alerta-1");
  esconderAviso(alerta);
  lerCampos();
  var textoCategoria = estado.category ? "" : "Escolha um caminho: estudo, academia ou outro objetivo.";
  var textoObjetivo = estado.title.trim() ? "" : "Escreva o objetivo em uma frase.";
  definirErro(grupo, erroCategoria, textoCategoria);
  definirErro(objetivo, erroObjetivo, textoObjetivo);
  if (textoCategoria || textoObjetivo) {
    if (textoCategoria) {
      var primeiro = grupo.querySelector("input");
      if (primeiro) primeiro.focus();
    } else {
      objetivo.focus();
    }
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }
  sugerirArea();
  aplicarDirecaoNoContrato();
  mostrarPasso(2, true);
}

function enviarPasso2(evento) {
  evento.preventDefault();
  var porque = document.getElementById("porque");
  var minimo = document.getElementById("minimo");
  var erroPorque = document.getElementById("erro-porque");
  var erroMinimo = document.getElementById("erro-minimo");
  var alerta = document.getElementById("alerta-2");
  esconderAviso(alerta);
  lerCampos();
  var textoPorque = estado.why_it_matters.trim() ? "" : "Diga por que isso importa para você.";
  var textoMinimo = estado.daily_minimum.trim() ? ""
    : (estado.direcao === "menos" && window.NexusParar ? NexusParar.TEXTOS.erroLimite : "Escreva o mínimo de cada dia.");
  definirErro(porque, erroPorque, textoPorque);
  definirErro(minimo, erroMinimo, textoMinimo);
  if (textoPorque || textoMinimo) {
    (textoPorque ? porque : minimo).focus();
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }
  mostrarPasso(3, true);
}

function enviarPasso3(evento) {
  evento.preventDefault();
  var alerta = document.getElementById("alerta-3");
  esconderAviso(alerta);
  lerCampos();
  var conferido = NexusDias.pedido(estado.mission_weekdays);
  if (!conferido.ok) {
    /* Menos de 3: não segue e não envia nada. O foco volta ao grupo com a mesma frase. */
    mostrarErroDias(conferido.erro);
    focarGrupoDias();
    return;
  }
  mostrarErroDias("");
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }
  estado.diasVistos = true;
  guardarRascunho();
  atualizarPrevia();
  mostrarPasso(4, true);
}

/* 503: a escolha dos dias ainda não existe no servidor (migração 004).
   O alerta explica e dá dois caminhos. Nada do que foi digitado some.
   Enquanto ele está aberto, «Começar a missão» some: um só botão principal
   («Começar com todos os dias»), e «Tentar de novo» fica como secundário. */
function fecharIndisponivel() {
  var alerta = document.getElementById("alerta-4");
  if (alerta && alerta.querySelector("#btn-todos-os-dias")) esconderAviso(alerta);
  document.getElementById("btn-comecar").hidden = false;
}

function mostrarIndisponivel(alerta, aoTodos, aoTentar) {
  var corpo = document.createElement("div");
  corpo.className = "alerta-corpo";
  var frase = document.createElement("p");
  frase.textContent = NexusDias.TEXTOS.indisponivel;
  var acoes = document.createElement("div");
  acoes.className = "alerta-acoes";
  var todos = document.createElement("button");
  todos.type = "button";
  todos.className = "btn btn-primario";
  todos.id = "btn-todos-os-dias";
  todos.textContent = NexusDias.TEXTOS.comecarComTodos;
  todos.addEventListener("click", aoTodos);
  var tentar = document.createElement("button");
  tentar.type = "button";
  tentar.className = "btn btn-secundario";
  tentar.id = "btn-tentar-dias";
  tentar.textContent = NexusDias.TEXTOS.tentarDeNovo;
  tentar.addEventListener("click", aoTentar);
  acoes.appendChild(todos);
  acoes.appendChild(tentar);
  corpo.appendChild(frase);
  corpo.appendChild(acoes);
  alerta.className = "alerta alerta-rede";
  alerta.replaceChildren(iconeAviso("info"), corpo);
  alerta.hidden = false;
  document.getElementById("btn-comecar").hidden = true;
}

function enviarPasso4(evento) {
  evento.preventDefault();
  criarAMissao({ semDias: false });
}

var TEXTO_LIMITE_MISSOES = "Você já tem {n} missões ativas. Termine ou abandone uma para abrir outra.";

async function criarAMissao(opcoes) {
  var form = document.getElementById("form-4");
  if (form.dataset.ocupado === "sim") return;
  var horario = document.getElementById("horario-hora");
  var erroHorario = document.getElementById("erro-horario");
  var alerta = document.getElementById("alerta-4");
  var botao = document.getElementById("btn-comecar");
  esconderAviso(alerta);
  botao.hidden = false;
  lerCampos();
  /* «Começar com todos os dias»: os 7 voltam a ficar marcados e o campo não vai. */
  if (opcoes && opcoes.semDias) {
    aplicarDias(NexusDias.TODOS);
    lerCampos();
    atualizarPrevia();
  }
  var conferido = NexusDias.pedido(estado.mission_weekdays);
  if (!conferido.ok) {
    /* Proteção: com menos de 3 dias nada é enviado. */
    mostrarPasso(3, false);
    mostrarErroDias(conferido.erro);
    focarGrupoDias();
    return;
  }
  /* Inscrição do aparelho só com a caixa marcada (sem ela, nada de aviso). */
  var querAviso = document.getElementById("quero-lembretes").checked && "Notification" in window && Notification.permission === "granted";
  var textoHora = querAviso && !estado.reminder_time ? "Escolha o horário do lembrete." : "";
  definirErro(horario, erroHorario, textoHora);

  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE_MISSAO);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  travarPasso4(true);
  var indo = false;
  try {
    var prova = estado.category === "outro" ? "text_note"
      : estado.category === "fitness" ? "workout_proof" : "study_note";
    var pedido = {
      title: estado.title.trim(),
      category: estado.category,
      daily_minimum: estado.daily_minimum.trim(),
      why_it_matters: estado.why_it_matters.trim(),
      proof_mode: prova
    };
    var janela = estado.commitment_window.replace(/\s+/g, " ").trim();
    if (janela) pedido.commitment_window = janela;
    if (conferido.campo) pedido.mission_weekdays = conferido.campo;
    /* A área sempre vai (Parte 4): a sugerida pela frase, a trocada ou Rotina. */
    pedido.area = areaValida(estado.area) || NexusDirecao.AREA_PADRAO;
    var assunto = estado.subject.trim();
    if (assunto) pedido.subject = assunto;
    var contexto = estado.context.replace(/\s+/g, " ").trim();
    if (contexto) pedido.context = contexto;
    pedido.duration_days = duracaoValida(estado.duration_days);
    /* Direção (Parte 5): sempre vai. O plano só com o sim da 5-C: se a caixa
       foi marcada agora, o sim é guardado ANTES; se falhar, a missão nasce
       sem o plano e a tela avisa depois. */
    pedido.direction = NexusDirecao.valida(estado.direcao) || "mais";
    var avisoSaude = "";
    if (pedido.direction === "menos" && parar.saude !== "yes" && parar.saude !== "indisponivel" && document.getElementById("saude-caixa").checked) {
      var sim = await NexusApi.autorizarSaude();
      if (sim && sim.ok) parar.saude = "yes";
      else avisoSaude = NexusParar.TEXTOS.consentFalhou;
    }
    var vontade = parar.saude === "yes" ? vontadeParaEnviar() : "";
    if (vontade) pedido.urge_plan = vontade;
    var resultado = await NexusApi.criarMissao(pedido);
    /* Servidor sem a missão de parar ainda (503 direction_unavailable, antes
       da 026): cria sem a direção e sem o plano. A direção fica só neste
       aparelho (como na Parte 4). */
    if (!resultado.ok && resultado.status === 503 && resultado.dados && resultado.dados.code === "direction_unavailable") {
      delete pedido.direction;
      delete pedido.urge_plan;
      resultado = await NexusApi.criarMissao(pedido);
    }
    /* Sem o sim no servidor (403): cria sem o plano. Nada do plano fica. */
    if (!resultado.ok && resultado.status === 403 && resultado.dados && resultado.dados.code === "health_consent_required") {
      delete pedido.urge_plan;
      avisoSaude = NexusParar.TEXTOS.consentFalhou;
      resultado = await NexusApi.criarMissao(pedido);
    }
    /* Servidor sem o contexto ainda (503 context_unavailable, antes da 021):
       cria a missão sem ele. O contexto pode ser escrito depois na Missão. */
    if (!resultado.ok && resultado.status === 503 && pedido.context && resultado.dados && resultado.dados.code === "context_unavailable") {
      delete pedido.context;
      resultado = await NexusApi.criarMissao(pedido);
    }
    if (resultado.semRede) {
      mostrarAviso(alerta, "rede", TEXTO_SEM_REDE_MISSAO);
      return;
    }
    /* Crise no contrato (PR 47 do servidor): 200 com crisis: true. A missão
       NÃO foi criada. Nada fica guardado neste aparelho, a tela não segue
       para o Hoje e a ajuda abre na hora, como no post da comunidade.
       Este ramo continua ANTES do tratamento da área, como pediu o Orfeu. */
    if (resultado.ok && resultado.dados && resultado.dados.crisis === true) {
      indo = true;
      apagarContratoDoAparelho();
      abrirAjudaDoContrato();
      return;
    }
    var codigo = resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
    /* No máximo 3 missões ativas (decisão de 01/12): 409 mission_limit.
       Nada é criado; a frase aprovada diz o que fazer. */
    if (!resultado.ok && resultado.status === 409 && codigo === "mission_limit") {
      var limite = Number(resultado.dados.limit);
      if (!isFinite(limite) || limite < 1) limite = 3;
      mostrarAviso(alerta, "neutro", TEXTO_LIMITE_MISSOES.replace("{n}", String(Math.floor(limite))));
      return;
    }
    if (!resultado.ok && (codigo === "invalid_area" || codigo === "invalid_subject" || codigo === "area_unavailable")) {
      /* 400 ou 503 da área: a frase que já existe. O que foi digitado fica.
         Não tenta de novo sem a área. */
      mostrarAviso(alerta, "neutro", TEXTO_FALHA_MISSAO);
      return;
    }
    if (!resultado.ok && resultado.status === 503 && conferido.campo) {
      mostrarIndisponivel(alerta, function () {
        criarAMissao({ semDias: true });
      }, function () {
        criarAMissao({ semDias: false });
      });
      return;
    }
    if (!resultado.ok && resultado.status === 400 && NexusDias.erroDoServidor(resultado.erro)) {
      /* O texto do servidor aparece no lugar do aviso dos dias, no passo 3. */
      mostrarPasso(3, false);
      mostrarErroDias(resultado.erro);
      focarGrupoDias();
      return;
    }
    /* Só conta como criada a resposta que traz a missão. */
    if (!resultado.ok || !resultado.dados || !resultado.dados.mission) {
      mostrarAviso(alerta, "falha", TEXTO_FALHA_MISSAO);
      return;
    }
    if (querAviso) {
      try {
        await comTempo(inscreverSeAceito(), LIMITE_AVISO_MS);
      } catch (erroAviso) {
        /* A missão já existe. O aviso pode ser ligado depois. */
      }
    }
    /* Lembretes: só com a confirmação marcada (PUT reminders: true). Sem ela,
       nada liga, mesmo com o aviso permitido. Falha aqui não desfaz a missão:
       a escolha pode ser feita depois em Ajustes › Meus dados. */
    if (document.getElementById("quero-lembretes").checked) {
      try {
        await NexusApi.mudarLembretes(true);
      } catch (erroEscolha) {
        /* Segue para o Hoje. */
      }
    }
    if (estado.reminder_time) {
      guardarLembreteLocal(estado.reminder_time);
      try {
        await NexusApi.saveReminderTime({
          reminder_time: estado.reminder_time,
          timezone: fusoHorario()
        });
      } catch (erroLembrete) {
        /* A rota ainda pode não existir. O horário fica neste aparelho. */
      }
    }
    /* A direção também fica neste aparelho (servidor antes da 026, Parte 4). */
    NexusDirecao.guardar(resultado.dados.mission.id, estado.direcao);
    /* Falhou o sim da 5-C: o Hoje mostra o aviso uma vez. */
    if (avisoSaude) {
      try { sessionStorage.setItem("nexus_v2_aviso_parar", avisoSaude); } catch (erroAviso) {}
    }
    indo = true;
    try {
      sessionStorage.removeItem(CHAVE_RASCUNHO);
      localStorage.removeItem(CHAVE_RASCUNHO);
    } catch (erroLimpar) {
      /* A página seguinte abre mesmo assim. */
    }
    location.href = "hoje.html" + location.search;
  } finally {
    if (!indo) {
      form.dataset.ocupado = "";
      definirCarregando(botao, false);
      travarPasso4(false);
    }
  }
}

function limparErroAoDigitar(campo, aviso) {
  campo.addEventListener("input", function () {
    if (campo.getAttribute("aria-invalid") === "true") definirErro(campo, aviso, "");
    lerCampos();
    atualizarPrevia();
  });
}

function atualizarBarra() {
  var tema = document.documentElement.getAttribute("data-theme");
  var escuro = tema !== "light";
  var meta = document.getElementById("cor-da-barra");
  if (meta) meta.setAttribute("content", escuro ? "#000000" : "#0B5F52");
}

function iniciar() {
  ligarDuracao();
  aplicarTextosDosDias();
  montarDias();
  lerRascunho();
  aplicarRascunho();
  mostrarPasso(estado.passo, false);

  document.getElementById("form-1").addEventListener("submit", enviarPasso1);
  document.getElementById("form-2").addEventListener("submit", enviarPasso2);
  document.getElementById("form-3").addEventListener("submit", enviarPasso3);
  document.getElementById("form-4").addEventListener("submit", enviarPasso4);
  caixasDosDias().forEach(function (caixa) {
    caixa.addEventListener("change", function () {
      atualizarDias(true);
      lerCampos();
    });
  });
  document.getElementById("atalho-todos").addEventListener("click", function () {
    aplicarDias(NexusDias.TODOS);
    lerCampos();
  });
  document.getElementById("atalho-uteis").addEventListener("click", function () {
    aplicarDias(NexusDias.UTEIS);
    lerCampos();
  });
  if (window.NexusDados) NexusDados.aplicar(document);
  document.getElementById("btn-aviso").addEventListener("click", pedirAviso);
  document.getElementById("quero-lembretes").addEventListener("change", aplicarAviso);

  document.querySelectorAll("[data-voltar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      mostrarPasso(Number(botao.getAttribute("data-voltar")), true);
    });
  });

  /* A área não desmarca: tocar de novo na marcada não muda nada. */
  document.querySelectorAll(".area").forEach(function (botao) {
    botao.addEventListener("click", function () {
      estado.areaTocada = true;
      aplicarArea(botao.getAttribute("data-area"));
      sugerirArea();
      lerCampos();
    });
  });

  document.querySelectorAll(".direcao").forEach(function (botao) {
    botao.addEventListener("click", function () {
      estado.direcaoTocada = true;
      document.getElementById("direcao-aviso").textContent = "";
      aplicarDirecao(botao.getAttribute("data-direcao"));
      lerCampos();
      aplicarDirecaoNoContrato();
    });
  });

  document.getElementById("objetivo").addEventListener("input", sugerirDirecao);
  if (window.NexusParar) NexusParar.aplicar(document);
  document.getElementById("saude-caixa").addEventListener("change", pintarConsentimento);
  document.getElementById("vontade").addEventListener("input", atualizarContadorVontade);
  aplicarDirecaoNoContrato();

  document.querySelectorAll('input[name="categoria"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      marcarCartas();
      atualizarExemplo();
      var grupo = document.getElementById("grupo-categoria");
      if (grupo.getAttribute("aria-invalid") === "true") {
        definirErro(grupo, document.getElementById("erro-categoria"), "");
      }
      lerCampos();
    });
  });

  document.getElementById("janela").addEventListener("input", function () {
    lerCampos();
    atualizarContadorJanela();
  });
  document.getElementById("assunto").addEventListener("input", function () {
    lerCampos();
    atualizarContadorAssunto();
  });
  atualizarContadorContexto = window.NexusNota.ligar("contexto", "contexto-contador", "contexto-aviso");
  /* Aviso de saúde do campo (beta-3): texto num lugar só, em contexto.js. */
  if (window.NexusContexto) window.NexusContexto.aplicar(document);
  document.getElementById("contexto").addEventListener("input", lerCampos);

  limparErroAoDigitar(document.getElementById("objetivo"), document.getElementById("erro-objetivo"));
  limparErroAoDigitar(document.getElementById("porque"), document.getElementById("erro-porque"));
  limparErroAoDigitar(document.getElementById("minimo"), document.getElementById("erro-minimo"));
  limparErroAoDigitar(document.getElementById("horario"), document.getElementById("erro-horario"));
  ["horario-hora", "horario-minuto"].forEach(function (id) {
    document.getElementById(id).addEventListener("change", function () {
      NexusHorario.ler(document);
      definirErro(document.getElementById("horario-hora"), document.getElementById("erro-horario"), "");
      lerCampos();
    });
  });

  atualizarBarra();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
}

iniciar();
