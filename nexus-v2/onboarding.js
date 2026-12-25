/* Começo da missão, em cinco passos, uma pergunta por vez (24/12):
   caminho, frase, contrato, dias e avisos. Os passos 1 a 4 não falam com o
   servidor. A descrição não é pedida aqui: fica na Missão e no Grande Irmão.
   Parte 4 (18/12): o passo 2 tem a direção (começar/fazer mais × parar/fazer
   menos) e o passo 3 a Área, as duas sugeridas pela frase em direcao.js, no
   aparelho e sem IA. A área sempre vai; a direção fica só no aparelho.
   O passo 4 escolhe os dias da missão (de 3 a 7; textos em dias-da-missao.js).
   O passo 5 cria a missão e, se a pessoa aceitou, liga o aviso.
   Com os 7 dias marcados, mission_weekdays não vai no pedido: a missão sem
   escolha nunca depende da migração 004 do servidor. */

var CHAVE_RASCUNHO = "nexus_v2_onboarding";
var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";
var TEXTO_SEM_REDE_MISSAO = NexusDias.TEXTOS.semRedeMissao;
var TEXTO_FALHA_MISSAO = "Não foi possível criar a missão. Tente de novo.";
var LIMITE_AVISO_MS = 8000;
/* Sem resposta, o servidor ainda pode estar gravando: a segunda conferida espera. */
var ESPERA_CONFERIR_MS = 2000;
/* Rascunho com 5 passos. Sem esta marca, é o antigo, de 4: o caminho e a
   frase eram um passo só, então do contrato em diante tudo anda uma casa. */
var FORMATO_RASCUNHO = 5;

var AREAS = ["mente", "corpo", "rotina"];
/* Lista fechada aceita pelo servidor. Qualquer outro valor volta como vazio. */
var CATEGORIAS = ["aprendizagem", "fitness", "outro"];
/* Duração da missão (decisão de 05/12). Valor fora da lista volta para 30. */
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
  /* Só vem de um rascunho antigo: esta tela não pede mais a descrição. */
  context: "",
  why_it_matters: "",
  daily_minimum: "",
  commitment_window: "",
  duration_days: DURACAO_PADRAO,
  mission_weekdays: NexusDias.TODOS.slice(),
  diasVistos: false,
  /* Pedido de criar que saiu e ainda não teve resposta certa (ver «Envio»). */
  envio: null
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
    var dados = JSON.parse(bruto);
    if (!dados || typeof dados !== "object") return;
    var categoria = categoriaValida(dados.category);
    var passo = [2, 3, 4, 5].indexOf(dados.passo) === -1 ? 1 : dados.passo;
    if (dados.formato !== FORMATO_RASCUNHO && passo > 1) passo = Math.min(passo + 1, 5);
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
    if (Array.isArray(dados.mission_weekdays)) estado.mission_weekdays = NexusDias.limpar(dados.mission_weekdays);
    estado.diasVistos = dados.diasVistos === true;
    estado.envio = envioValido(dados.envio);
    estado.passo = passo;
    if (estado.passo > 1 && !estado.category) estado.passo = 1;
    if (estado.passo > 2 && !estado.title.trim()) estado.passo = 2;
    if (estado.passo > 3 && (!estado.why_it_matters.trim() || !estado.daily_minimum.trim())) estado.passo = 3;
    if (estado.passo > 4 && !NexusDias.pedido(estado.mission_weekdays).ok) estado.passo = 4;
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
  estado.envio = null;
  estado.why_it_matters = "";
  estado.daily_minimum = "";
  estado.category = "";
  estado.area = "rotina";
  estado.areaTocada = false;
  estado.direcao = "mais";
  estado.direcaoTocada = false;
  estado.passo = 1;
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
      formato: FORMATO_RASCUNHO,
      passo: estado.passo,
      category: estado.category,
      title: estado.title,
      area: estado.area,
      areaTocada: estado.areaTocada,
      direcao: estado.direcao,
      direcaoTocada: estado.direcaoTocada,
      subject: estado.subject,
      context: estado.context || undefined,
      why_it_matters: estado.why_it_matters,
      daily_minimum: estado.daily_minimum,
      commitment_window: estado.commitment_window,
      duration_days: estado.duration_days,
      mission_weekdays: estado.mission_weekdays,
      diasVistos: estado.diasVistos,
      envio: estado.envio || undefined
    }));
  } catch (erro) {
    /* Sem espaço no aparelho, os campos da página ainda guardam o que foi digitado. */
  }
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

/* Ao chegar no contrato: sem toque na área, ela vem da frase. */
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

function lerCampos() {
  estado.category = categoriaEscolhida();
  estado.title = document.getElementById("objetivo").value;
  estado.area = areaEscolhida() || NexusDirecao.AREA_PADRAO;
  estado.direcao = direcaoEscolhida();
  estado.subject = document.getElementById("assunto").value;
  estado.why_it_matters = document.getElementById("porque").value;
  estado.daily_minimum = document.getElementById("minimo").value;
  estado.commitment_window = document.getElementById("janela").value;
  estado.duration_days = duracaoEscolhida();
  estado.mission_weekdays = diasMarcados();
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
  document.getElementById("porque").value = estado.why_it_matters;
  document.getElementById("minimo").value = estado.daily_minimum;
  document.getElementById("janela").value = estado.commitment_window;
  atualizarContadorJanela();
  aplicarDuracao(estado.duration_days);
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

/* A linha só aparece quando há texto (Clara, 24/12): nada de «…». */
function preencherTrecho(el, valor) {
  var texto = valor.trim();
  el.textContent = texto;
  el.parentElement.hidden = !texto;
}

function atualizarPrevia() {
  var rotuloDuracao = document.getElementById("previa-duracao");
  if (rotuloDuracao) rotuloDuracao.textContent = "Em " + duracaoEscolhida() + " dias, vou";
  preencherTrecho(document.getElementById("previa-objetivo"), document.getElementById("objetivo").value);
  preencherTrecho(document.getElementById("previa-minimo"), document.getElementById("minimo").value);
  preencherTrecho(document.getElementById("previa-porque"), document.getElementById("porque").value);
  /* A linha «Dias» é preenchida depois que a pessoa passa pelo passo 4. */
  preencherTrecho(document.getElementById("previa-dias"), estado.diasVistos ? NexusDias.resumo(diasMarcados()) : "");
}

/* ---------- Passo 4: os dias ---------- */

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
  if (numero === 2) return "Diga em uma frase — Nexus";
  if (numero === 3) return "O seu contrato — Nexus";
  if (numero === 4) return NexusDias.TEXTOS.titulo + " — Nexus";
  if (numero === 5) return "Quer receber avisos? — Nexus";
  return "O que você quer cumprir? — Nexus";
}

function mostrarPasso(numero, moverFoco) {
  estado.passo = numero;
  lerCampos();
  [1, 2, 3, 4, 5].forEach(function (n) {
    document.getElementById("passo-" + n).hidden = n !== numero;
  });
  /* O «Voltar» da faixa do topo leva ao passo de antes; no primeiro não há. */
  var voltar = document.getElementById("voltar-passo");
  voltar.hidden = numero === 1;
  voltar.setAttribute("data-voltar", String(Math.max(1, numero - 1)));
  document.title = tituloDoPasso(numero);
  if (numero === 3) abrirDetalhesSeEscritos();
  if (numero === 5) {
    fecharIndisponivel();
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

/* Só abre: quem fechou o bloco com algo escrito não perde nada. */
function abrirDetalhesSeEscritos() {
  if (estado.commitment_window.trim() || estado.subject.trim()) document.getElementById("detalhes").open = true;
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

function travarPasso5(ligado) {
  document.getElementById("voltar-passo").disabled = ligado;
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
  var grupo = document.getElementById("grupo-categoria");
  var alerta = document.getElementById("alerta-1");
  esconderAviso(alerta);
  lerCampos();
  definirErro(grupo, document.getElementById("erro-categoria"), estado.category ? "" : "Escolha um caminho: estudo, academia ou outro objetivo.");
  if (!estado.category) {
    var primeiro = grupo.querySelector("input");
    if (primeiro) primeiro.focus();
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }
  mostrarPasso(2, true);
}

function enviarPasso2(evento) {
  evento.preventDefault();
  var objetivo = document.getElementById("objetivo");
  var alerta = document.getElementById("alerta-2");
  esconderAviso(alerta);
  lerCampos();
  definirErro(objetivo, document.getElementById("erro-objetivo"), estado.title.trim() ? "" : "Escreva o objetivo em uma frase.");
  if (!estado.title.trim()) {
    objetivo.focus();
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }
  sugerirArea();
  aplicarDirecaoNoContrato();
  mostrarPasso(3, true);
}

function enviarPasso3(evento) {
  evento.preventDefault();
  var porque = document.getElementById("porque");
  var minimo = document.getElementById("minimo");
  var erroPorque = document.getElementById("erro-porque");
  var erroMinimo = document.getElementById("erro-minimo");
  var alerta = document.getElementById("alerta-3");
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
  mostrarPasso(4, true);
}

function enviarPasso4(evento) {
  evento.preventDefault();
  var alerta = document.getElementById("alerta-4");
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
  mostrarPasso(5, true);
}

/* 503: a escolha dos dias ainda não existe no servidor (migração 004).
   O alerta explica e dá dois caminhos. Nada do que foi digitado some.
   Enquanto ele está aberto, «Começar a missão» some: um só botão principal
   («Começar com todos os dias»), e «Tentar de novo» fica como secundário. */
function fecharIndisponivel() {
  var alerta = document.getElementById("alerta-5");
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

function enviarPasso5(evento) {
  evento.preventDefault();
  criarAMissao({ semDias: false });
}

/* ---------- Envio: a resposta de criar pode se perder ----------
   Antes de cada pedido, a tela lê as missões que já existem e anota os ids no
   rascunho. Se a resposta não chega, a missão criada é a que não estava na lista
   e tem o mesmo contrato (só a frase não basta: outro aparelho pode ter criado
   uma parecida). Assim, repetir nunca cria a segunda sem querer, e uma
   missão antiga igual (de propósito) não é confundida com a nova.
   envio: { antes: [ids], texto (o pedido), aviso }. O plano da vontade
   não entra: ele não fica no aparelho. */
function envioValido(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.antes) || typeof e.texto !== "string" || !e.texto) return null;
  return { antes: e.antes.map(String), texto: e.texto, aviso: typeof e.aviso === "string" ? e.aviso : "" };
}

function anotarEnvio(envio) {
  estado.envio = envio;
  guardarRascunho();
}

/* A lista de missões, ou null quando não deu para ler. */
async function lerMissoes() {
  var lista = await NexusApi.listarMissoes();
  if (lista.ok && Array.isArray(lista.dados)) return { missoes: lista.dados };
  return { missoes: null, semRede: lista.semRede === true, sessaoEncerrada: lista.sessaoEncerrada === true };
}

function acharEnviada(envio, missoes) {
  var enviado = {};
  try { enviado = JSON.parse(envio.texto) || {}; } catch (erro) { return null; }
  function igual(m, campo) { return String(m[campo] == null ? "" : m[campo]).trim() === String(enviado[campo] == null ? "" : enviado[campo]).trim(); }
  return missoes.filter(function (m) {
    return m && m.id != null && envio.antes.indexOf(String(m.id)) === -1 &&
      ["title", "category", "why_it_matters", "duration_days"].every(function (campo) { return igual(m, campo); }) &&
      /* O mínimo pode ter mudado na troca para «de parar». */
      (m.direction_switched_at || igual(m, "daily_minimum"));
  })[0] || null;
}

/* Depois de uma resposta perdida. missao: existe. semCerteza: não deu para ler. */
async function conferirEnvio(espera) {
  var lida = await lerMissoes();
  var achada = lida.missoes && acharEnviada(estado.envio, lida.missoes);
  if (!achada && espera) {
    await new Promise(function (resolve) { setTimeout(resolve, ESPERA_CONFERIR_MS); });
    lida = await lerMissoes();
    achada = lida.missoes && acharEnviada(estado.envio, lida.missoes);
  }
  return { missao: achada || null, semCerteza: !lida.missoes, sessaoEncerrada: lida.sessaoEncerrada };
}

/* A missão existe, mas a pessoa mudou o texto depois: nada se perde e nada é
   criado sozinho. Ela vê a que existe ou começa outra. */
function mostrarJaCriada(alerta, missao) {
  mostrarAviso(alerta, "info", NexusDias.TEXTOS.jaCriada);
  var corpo = document.createElement("div");
  corpo.className = "alerta-corpo";
  corpo.appendChild(alerta.querySelector("p"));
  var ver = document.createElement("a");
  ver.className = "btn btn-secundario";
  ver.id = "link-ja-criada";
  var busca = new URLSearchParams(location.search);
  busca.set("missao", String(missao.id));
  ver.href = "missao.html?" + busca.toString();
  ver.textContent = NexusDias.TEXTOS.verMissao;
  var acoes = document.createElement("div");
  acoes.className = "alerta-acoes";
  acoes.appendChild(ver);
  corpo.appendChild(acoes);
  alerta.appendChild(corpo);
}

var TEXTO_LIMITE_MISSOES = "Você já tem {n} missões ativas. Termine ou abandone uma para abrir outra.";

async function criarAMissao(opcoes) {
  var form = document.getElementById("form-5");
  if (form.dataset.ocupado === "sim") return;
  var alerta = document.getElementById("alerta-5");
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
    mostrarPasso(4, false);
    mostrarErroDias(conferido.erro);
    focarGrupoDias();
    return;
  }
  /* Inscrição do aparelho só com a caixa marcada (sem ela, nada de aviso). */
  var querAviso = document.getElementById("quero-lembretes").checked && "Notification" in window && Notification.permission === "granted";

  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", estado.envio ? NexusDias.TEXTOS.semCerteza : TEXTO_SEM_REDE_MISSAO);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  travarPasso5(true);
  var indo = false;
  var avisoSaude = "";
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
    /* A missão nasce sem descrição. A exceção é o que já estava num rascunho
       antigo: a pessoa escreveu para ir junto, e aparece na Missão. */
    var contexto = estado.context.replace(/\s+/g, " ").trim();
    if (contexto) pedido.context = contexto;
    pedido.duration_days = duracaoValida(estado.duration_days);
    /* Direção (Parte 5): sempre vai. O plano só com o sim da 5-C: se a caixa
       foi marcada agora, o sim é guardado ANTES; se falhar, a missão nasce
       sem o plano e a tela avisa depois. */
    pedido.direction = NexusDirecao.valida(estado.direcao) || "mais";
    /* Antes de criar: um pedido anterior sem resposta já virou missão? */
    var texto = JSON.stringify(pedido);
    var antes = await lerMissoes();
    if (antes.sessaoEncerrada) return;
    if (!antes.missoes) {
      /* Nada saiu agora. Só se sabe que não foi criada se nada saiu antes. */
      if (estado.envio) mostrarAviso(alerta, "rede", NexusDias.TEXTOS.semCerteza);
      else if (antes.semRede) mostrarAviso(alerta, "rede", TEXTO_SEM_REDE_MISSAO);
      else mostrarAviso(alerta, "falha", TEXTO_FALHA_MISSAO);
      return;
    }
    var achada = estado.envio ? acharEnviada(estado.envio, antes.missoes) : null;
    if (achada) {
      var plano = vontadeParaEnviar();
      var planoNovo = plano !== "" && !estado.envio.aviso && plano !== String(achada.urge_plan || "").trim();
      if (estado.envio.texto !== texto || planoNovo) {
        anotarEnvio(null);
        mostrarJaCriada(alerta, achada);
        return;
      }
      avisoSaude = estado.envio.aviso;
      await terminar(achada);
      return;
    }
    anotarEnvio({ antes: antes.missoes.map(function (m) { return String(m && m.id); }), texto: texto, aviso: "" });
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
    if (resultado.sessaoEncerrada) return;
    /* Sem resposta certa (a conexão caiu, ou o servidor falhou no meio): quem
       diz se a missão existe é a lista dele, nunca a tela. */
    var perdida = resultado.semRede || (resultado.status >= 500 && resultado.status !== 503) ||
      (resultado.ok && !(resultado.dados && (resultado.dados.mission || resultado.dados.crisis === true)));
    if (perdida) {
      estado.envio.aviso = avisoSaude;
      guardarRascunho();
      var conferida = await conferirEnvio(resultado.semRede || resultado.status > 500);
      if (conferida.sessaoEncerrada) return;
      if (conferida.missao) {
        await terminar(conferida.missao);
        return;
      }
      if (conferida.semCerteza) mostrarAviso(alerta, "rede", NexusDias.TEXTOS.semCerteza);
      else mostrarAviso(alerta, "falha", TEXTO_FALHA_MISSAO);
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
    /* Resposta certa do servidor: criou ou recusou. Não há o que conferir. */
    if (resultado.status !== 503) estado.envio = null;
    guardarRascunho();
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
      /* O texto do servidor aparece no lugar do aviso dos dias, no passo 4. */
      mostrarPasso(4, false);
      mostrarErroDias(resultado.erro);
      focarGrupoDias();
      return;
    }
    /* Só conta como criada a resposta que traz a missão. */
    if (!resultado.ok || !resultado.dados || !resultado.dados.mission) {
      mostrarAviso(alerta, "falha", TEXTO_FALHA_MISSAO);
      return;
    }
    await terminar(resultado.dados.mission);
  } finally {
    if (!indo) {
      form.dataset.ocupado = "";
      definirCarregando(botao, false);
      travarPasso5(false);
    }
  }

  /* A missão existe: avisos, limpeza do rascunho e Hoje. */
  async function terminar(missao) {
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
    /* A direção também fica neste aparelho (servidor antes da 026, Parte 4). */
    NexusDirecao.guardar(missao.id, estado.direcao);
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
    nexusMarcarUrsoSim();
    location.href = "hoje.html" + location.search;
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
  document.getElementById("form-5").addEventListener("submit", enviarPasso5);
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

  document.getElementById("voltar-passo").addEventListener("click", function () {
    mostrarPasso(Number(this.getAttribute("data-voltar")), true);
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

  limparErroAoDigitar(document.getElementById("objetivo"), document.getElementById("erro-objetivo"));
  limparErroAoDigitar(document.getElementById("porque"), document.getElementById("erro-porque"));
  limparErroAoDigitar(document.getElementById("minimo"), document.getElementById("erro-minimo"));

  atualizarBarra();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
}

iniciar();
