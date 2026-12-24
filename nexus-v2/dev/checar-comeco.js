/* Começo da missão, uma pergunta por vez ⚠️ (spec «Arrumar a casa», PR 3, 24/12).
   No navegador, com site e API por rota simulada (sem mock e sem porta).
   - cinco passos; o primeiro tem só os três cartões; cada um com «Precisa de
     ajuda agora?» à vista, o título com o foco e um só botão com luz;
   - a missão nasce sem `context`, com a área, o assunto e a direção certos;
   - negados: sem caminho, sem frase, sem o porquê, sem o mínimo, com 2 dias ou
     sem internet a tela não anda e nada é enviado;
   - Voltar e recarregar preservam tudo; o plano «quando der vontade» volta com
     Voltar, mas nunca fica no aparelho;
   - rascunho antigo (4 passos) abre no passo certo, sem perder resposta, nem a
     descrição já escrita; rascunho estragado ou incompleto abre sem erro;
   - missão de parar: consentimento no contrato, desmarcado, antes do plano; sem
     ele o plano não vai; crise abre a ajuda e apaga o rascunho;
   - 390, 320, 195 e 160 px (200%): sem rolagem de lado, alvos de 44 px.
   Mutantes no arquivo servido têm de reprovar.
   Rode na raiz: node nexus-v2/dev/checar-comeco.js
   Prints: PRINTS=pasta node nexus-v2/dev/checar-comeco.js */

var fs = require("fs");
var path = require("path");
var Aba = require("async_hooks").AsyncLocalStorage;

var raiz = path.join(__dirname, "..");
var falhas = [];
var SITE = "http://localhost:8099/nexus-v2/";
var CHAVE = "nexus_v2_onboarding";
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
var mutanteAtual = new Aba();
var navegador = null;

function servir(route, m) {
  var nome = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/nexus-v2\//, "") || "index.html";
  var dados;
  try { dados = fs.readFileSync(path.join(raiz, nome)); } catch (erro) { return route.fulfill({ status: 404, body: "" }).catch(function () {}); }
  if (m && m.arquivo === nome) {
    var texto = dados.toString("utf8");
    if (texto.indexOf(m.de) !== -1) m.aplicado = true;
    dados = Buffer.from(texto.replace(m.de, function () { return m.para; }), "utf8");
  }
  return route.fulfill({ status: 200, contentType: TIPOS[path.extname(nome)] || "application/octet-stream", body: dados }).catch(function () {});
}

/* o: rascunho (texto ou objeto), resposta ({ status, corpo }) da criação,
   largura, altura, tema, escala, saude (true: sim já dado) */
async function abrir(o) {
  o = o || {};
  var m = mutanteAtual.getStore();
  var pedidos = [];
  var contexto = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, deviceScaleFactor: o.escala || 1, serviceWorkers: "block", locale: "pt-BR" });
  contexto.setDefaultTimeout(6000);
  contexto.setDefaultNavigationTimeout(30000);
  await contexto.route("**/*", function (route) {
    var req = route.request();
    if (req.url().indexOf(SITE) === 0) return servir(route, m);
    if (req.url().indexOf("http://localhost:3000/") !== 0) return route.abort();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS }).catch(function () {});
    var caminho = new URL(req.url()).pathname;
    var status = 200;
    var corpo = {};
    if (/\/missions$/.test(caminho)) {
      corpo = [];
      if (req.method() === "POST") {
        pedidos.push(JSON.parse(req.postData() || "{}"));
        status = o.resposta ? o.resposta.status : 201;
        corpo = o.resposta ? o.resposta.corpo : { mission: { id: 42, status: "active" } };
      }
    } else if (/health-consent$/.test(caminho)) corpo = { available: true, health_consent: null };
    return route.fulfill({ status: status, headers: CORS, contentType: "application/json", body: JSON.stringify(corpo) }).catch(function () {});
  });
  await contexto.addInitScript(function (dado) {
    localStorage.setItem("nexus_v2_token", "cartao-falso");
    if (dado.rascunho && !sessionStorage.getItem("posto")) { sessionStorage.setItem("posto", "1"); sessionStorage.setItem(dado.chave, dado.rascunho); }
  }, { chave: CHAVE, rascunho: o.rascunho ? (typeof o.rascunho === "string" ? o.rascunho : JSON.stringify(o.rascunho)) : "" });
  var p = await contexto.newPage();
  var erros = [];
  p.on("pageerror", function (e) { erros.push(e.message); });
  await p.goto(SITE + "onboarding.html?tema=" + (o.tema || "escuro"), { waitUntil: "load" });
  await p.waitForSelector("section[id^=passo-]:not([hidden])");
  return { p: p, contexto: contexto, erros: erros, pedidos: pedidos };
}

function ver() {
  function v(id) { var el = document.getElementById(id); return el ? el.value : null; }
  function marcada(s) { var b = document.querySelector(s + '[aria-pressed="true"]'); return b ? b.textContent : ""; }
  var passos = Array.prototype.filter.call(document.querySelectorAll("section[id^=passo-]"), function (s) { return s.getClientRects().length; });
  var ajuda = document.getElementById("link-ajuda");
  var caixa = ajuda ? ajuda.getBoundingClientRect() : { top: -1, bottom: -1, height: 0 };
  var radio = document.querySelector("input[name=categoria]:checked");
  return {
    passo: passos.map(function (s) { return Number(s.id.slice(6)); }).join(),
    foco: document.activeElement ? document.activeElement.id : "",
    titulo: document.title,
    h1: passos[0] ? passos[0].querySelector("h1").textContent : "",
    indicador: passos[0] ? passos[0].querySelector(".passo").textContent : "",
    luzes: passos[0] ? Array.prototype.filter.call(passos[0].querySelectorAll(".btn-luz"), function (b) { return b.getClientRects().length; }).length : 0,
    ajuda: ajuda && ajuda.textContent === "Precisa de ajuda agora?" && ajuda.getAttribute("href").indexOf("crise.html") === 0 && caixa.top >= 0 && caixa.bottom <= window.innerHeight && caixa.height >= 44,
    erros: passos[0] ? Array.prototype.filter.call(passos[0].querySelectorAll(".erro-campo, .dias-erro, .alerta"), function (x) { return x.getClientRects().length; }).map(function (x) { return x.textContent.trim(); }).join("|") : "",
    tudo: [radio ? radio.value : "", v("objetivo"), marcada(".direcao"), v("porque"), v("minimo"), v("janela"), v("assunto"), marcada(".area"), marcada(".duracao"),
      Array.prototype.filter.call(document.querySelectorAll("input[name=mission_weekdays]"), function (c) { return c.checked; }).map(function (c) { return c.value; }).join("")].join(" / "),
    guardado: sessionStorage.getItem("nexus_v2_onboarding")
  };
}
function estado(t) { return t.p.evaluate(ver); }
async function seguir(t) {
  await t.p.click("section[id^=passo-]:not([hidden]) button[type=submit]");
  await t.p.waitForTimeout(60);
}
async function voltar(t) {
  await t.p.click("#voltar-passo");
  await t.p.waitForTimeout(60);
}
async function dias(t, lista) {
  for (var n = 1; n <= 7; n++) await t.p.setChecked('input[name=mission_weekdays][value="' + n + '"]', lista.indexOf(n) !== -1, { force: true });
}
var FRASE = "Aprender violão aos poucos";
var TUDO = "aprendizagem / " + FRASE + " / Começar ou fazer mais / Quero tocar com a família / Tocar cinco minutos / À noite, na sala / violão / Mente / 14 dias / 1235";
/* Preenche até o passo pedido (e fica nele, já preenchido). */
async function preencher(t, ate, o) {
  o = o || {};
  await t.p.click('label.carta:has(input[value="aprendizagem"])');
  if (ate === 1) return;
  await seguir(t);
  await t.p.fill("#objetivo", o.frase || FRASE);
  if (ate === 2) return;
  await seguir(t);
  await t.p.fill("#porque", "Quero tocar com a família");
  await t.p.fill("#minimo", "Tocar cinco minutos");
  await t.p.click("#detalhes summary");
  await t.p.fill("#janela", "À noite, na sala");
  await t.p.fill("#assunto", "violão");
  await t.p.click('.area[data-area="mente"]');
  await t.p.click('.duracao[data-duracao="14"]');
  if (ate === 3) return;
  await seguir(t);
  await dias(t, [1, 2, 3, 5]);
  if (ate === 4) return;
  await seguir(t);
}

var CASOS = {};

CASOS.passos = async function () {
  var e = [];
  var t = await abrir();
  var r = await t.p.evaluate(function () {
    var s = document.getElementById("passo-1");
    return {
      campos: Array.prototype.map.call(s.querySelectorAll("input, textarea, select, fieldset button"), function (i) { return i.type + ":" + i.value; }).join(),
      cartas: Array.prototype.map.call(s.querySelectorAll(".carta-nome"), function (c) { return c.textContent; }).join(),
      descricao: !!document.querySelector('[name="context"], #contexto') || /Anthropic|Conte em duas linhas|conta para mérito/.test(document.body.textContent),
      ordem: Array.prototype.map.call(document.querySelectorAll("#form-3 input, #form-3 textarea, #form-3 .areas"), function (i) { return i.id; }).join(),
      checkin: /check-?in/i.test(document.querySelector("main").innerText + document.querySelector("main").textContent),
      frase: document.querySelector('label[for="objetivo"]').textContent,
      assunto: document.querySelector('label[for="assunto"]').textContent,
      direcao: document.querySelector(".direcoes-legenda").textContent,
      descritos: Array.prototype.every.call(document.querySelectorAll("[aria-describedby], [aria-labelledby]"), function (i) { return ((i.getAttribute("aria-describedby") || "") + " " + (i.getAttribute("aria-labelledby") || "")).trim().split(/\s+/).every(function (id) { return !!document.getElementById(id); }); }),
      respiro: [[".direcoes-legenda", ".direcoes-grade"], [".duracoes-legenda", ".duracoes-grade"]].map(function (par) { return parseFloat(getComputedStyle(document.querySelector(par[0])).paddingBottom); }),
      ids: (function () { var v = {}; return Array.prototype.filter.call(document.querySelectorAll("[id]"), function (x) { var rep = v[x.id]; v[x.id] = 1; return rep; }).length; })()
    };
  });
  if (r.campos !== "radio:aprendizagem,radio:fitness,radio:outro" || r.cartas !== "Estudo,Academia,Outro objetivo") e.push("o passo 1 tem só os três cartões " + JSON.stringify([r.campos, r.cartas]));
  if (r.descricao) e.push("a descrição (ou a dica do mérito) ainda está no começo");
  if (r.ordem !== "porque,minimo,saude-caixa,vontade,grupo-area,janela,assunto") e.push("contrato fora de ordem: " + r.ordem);
  if (r.checkin) e.push("no começo a pessoa lê «registro», nunca «check-in»");
  if (r.respiro.some(function (x) { return !(x >= 12); })) e.push("falta respiro entre a legenda e os botões " + r.respiro);
  if (r.frase !== "Seu objetivo") e.push("passo 2: o rótulo do campo é «Seu objetivo»");
  if (r.assunto !== "Assunto (opcional)" || r.direcao !== "A missão é para") e.push("rótulos " + JSON.stringify([r.assunto, r.direcao]));
  if (!r.descritos || r.ids) e.push("aria aponta para algo que não existe, ou id repetido");
  var titulos = ["O que você quer cumprir?", "Diga em uma frase", "O seu contrato", "Em quais dias você vai cumprir?", "Quer receber avisos?"];
  for (var n = 1; n <= 5; n++) {
    if (n > 1) { await t.p.evaluate(function () { sessionStorage.removeItem("nexus_v2_onboarding"); }); await t.p.reload({ waitUntil: "load" }); await preencher(t, n); }
    var s = await estado(t);
    if (n === 4) titulos[3] = await t.p.evaluate(function () { return NexusDias.TEXTOS.titulo; });
    if (s.passo !== String(n) || s.h1 !== titulos[n - 1] || s.indicador !== "Passo " + n + " de 5" || s.titulo !== titulos[n - 1] + " — Nexus") e.push("passo " + n + ": título e indicador " + JSON.stringify(s));
    await t.p.evaluate(function () { window.scrollTo(0, 0); });
    s = await estado(t);
    if (!s.ajuda) e.push("passo " + n + ": «Precisa de ajuda agora?» não está à vista");
    if (s.luzes !== 1) e.push("passo " + n + ": um só botão com luz (" + s.luzes + ")");
  }
  if (t.erros.length) e.push("erro na página " + t.erros.join());
  await t.contexto.close();
  return e;
};

CASOS.cria = async function () {
  var e = [];
  var t = await abrir();
  await preencher(t, 1);
  for (var n = 2; n <= 3; n++) {
    await seguir(t);
    if ((await estado(t)).foco !== "titulo-" + n) e.push("ao chegar no passo " + n + ", o foco vai para o título");
    if (n === 2) await t.p.fill("#objetivo", FRASE);
  }
  await t.p.evaluate(function () { sessionStorage.removeItem("nexus_v2_onboarding"); });
  await t.p.reload({ waitUntil: "load" });
  await preencher(t, 5);
  await t.p.click("#btn-comecar");
  await t.p.waitForURL(/hoje\.html/).catch(function () {});
  var veio = t.pedidos.map(function (c) { return JSON.stringify(Object.keys(c).sort().reduce(function (o, k) { o[k] = c[k]; return o; }, {})); });
  var certo = JSON.stringify({ area: "mente", category: "aprendizagem", commitment_window: "À noite, na sala", daily_minimum: "Tocar cinco minutos", direction: "mais", duration_days: 14, mission_weekdays: [1, 2, 3, 5], mode: "solo", proof_mode: "study_note", subject: "violão", title: FRASE, why_it_matters: "Quero tocar com a família" });
  if (veio.length !== 1 || veio[0] !== certo) e.push("a missão nasce com o que foi escrito e sem context " + veio.join());
  if (!/hoje\.html/.test(t.p.url()) || (await t.p.evaluate(function (c) { return sessionStorage.getItem(c); }, CHAVE)) !== null) e.push("depois de criar: vai ao Hoje e o rascunho sai do aparelho");
  await t.contexto.close();
  return e;
};

/* «Quando e onde» (24/12): vai junto na criação, num pedido só. Vazio não vai. */
CASOS.quandoOnde = async function () {
  var e = [];
  var lista = { "  Terças às 20h,\n na biblioteca  ": "Terças às 20h, na biblioteca", "   ": undefined, "": undefined };
  await Promise.all(Object.keys(lista).map(async function (texto) {
    var t = await abrir({ rascunho: novo({ commitment_window: "", subject: "" }) });
    for (var n = 0; n < 2; n++) await voltar(t);
    await t.p.click("#detalhes summary");
    await t.p.fill("#janela", texto);
    await seguir(t); await seguir(t);
    await t.p.click("#btn-comecar");
    await t.p.waitForURL(/hoje\.html/).catch(function () {});
    if (t.pedidos.length !== 1 || t.pedidos[0].commitment_window !== lista[texto] || (lista[texto] === undefined && "commitment_window" in t.pedidos[0])) e.push("quando e onde «" + texto.trim() + "»: " + JSON.stringify(t.pedidos));
    await t.contexto.close();
  }));
  /* Negado: o servidor recusa. Nada é criado, um pedido só, e o texto continua na tela. */
  var t = await abrir({ rascunho: novo(), resposta: { status: 400, corpo: { error: "x", code: "commitment_window_too_long" } } });
  await t.p.click("#btn-comecar");
  await t.p.waitForSelector("#alerta-5:not([hidden])").catch(function () {});
  var s = await estado(t);
  if (t.pedidos.length !== 1 || s.passo !== "5" || !s.erros || s.tudo !== TUDO) e.push("servidor recusou: não repete nem perde o texto " + JSON.stringify([t.pedidos.length, s]));
  await t.contexto.close();
  return e;
};

/* Os opcionais recolhidos (Clara, 24/12). */
CASOS.detalhes = async function () {
  var e = [];
  function bloco() {
    var d = document.getElementById("detalhes");
    return { aberto: d.open, nome: d.querySelector("summary").textContent, dentro: d.querySelectorAll("textarea, input").length, visto: document.getElementById("janela").checkVisibility(), janela: document.getElementById("janela").value, assunto: document.getElementById("assunto").value };
  }
  var t = await abrir();
  await preencher(t, 2);
  await seguir(t);
  var r = await t.p.evaluate(bloco);
  if (r.aberto || r.visto || r.dentro !== 2 || r.nome !== "Acrescentar detalhes (opcional)") e.push("sem nada escrito, os dois opcionais ficam recolhidos " + JSON.stringify(r));
  /* Teclado: Enter abre e fecha. */
  await t.p.focus("#detalhes summary");
  await t.p.keyboard.press("Enter");
  await t.p.fill("#janela", "À noite, na sala");
  await t.p.fill("#assunto", "violão");
  await t.p.focus("#detalhes summary");
  await t.p.keyboard.press("Enter");
  r = await t.p.evaluate(bloco);
  if (r.aberto || r.janela !== "À noite, na sala" || r.assunto !== "violão") e.push("fechar não apaga " + JSON.stringify(r));
  /* Fechado, segue, volta: abre sozinho, com tudo. */
  await t.p.fill("#porque", "x"); await t.p.fill("#minimo", "y");
  await seguir(t);
  await voltar(t);
  r = await t.p.evaluate(bloco);
  if (!r.visto || r.janela !== "À noite, na sala" || r.assunto !== "violão") e.push("ao voltar, o bloco com algo escrito abre sozinho " + JSON.stringify(r));
  /* Fechado de novo: vai para o servidor do mesmo jeito. */
  await t.p.click("#detalhes summary");
  await seguir(t); await seguir(t);
  await t.p.click("#btn-comecar");
  await t.p.waitForURL(/hoje\.html/).catch(function () {});
  if (t.pedidos.length !== 1 || t.pedidos[0].commitment_window !== "À noite, na sala" || t.pedidos[0].subject !== "violão") e.push("bloco fechado: o que foi escrito vai junto " + JSON.stringify(t.pedidos));
  await t.contexto.close();
  await Promise.all([[{ commitment_window: "" }, true], [{ subject: "" }, true], [{ commitment_window: " ", subject: "" }, false]].map(async function (par) {
    var u = await abrir({ rascunho: novo(Object.assign({ passo: 3 }, par[0])) });
    if ((await u.p.evaluate(bloco)).aberto !== par[1]) e.push("rascunho " + JSON.stringify(par[0]) + ": o bloco devia estar " + (par[1] ? "aberto" : "fechado"));
    await u.contexto.close();
  }));
  return e;
};

/* O contrato em cima do passo 3: a linha só existe com texto. */
CASOS.previa = async function () {
  var e = [];
  function linhas() { return Array.prototype.filter.call(document.querySelectorAll(".previa-linha"), function (p) { return p.getClientRects().length; }).map(function (p) { return Array.prototype.map.call(p.children, function (x) { return x.textContent; }).join(" "); }).join("|"); }
  var t = await abrir();
  await preencher(t, 2);
  await seguir(t);
  var certos = ["Em 30 dias, vou " + FRASE];
  var veio = [await t.p.evaluate(linhas)];
  await t.p.fill("#porque", "x"); veio.push(await t.p.evaluate(linhas)); certos.push(certos[0] + "|Porque x");
  await t.p.fill("#minimo", "y"); veio.push(await t.p.evaluate(linhas)); certos.push(certos[0] + "|O mínimo de cada dia y|Porque x");
  await t.p.fill("#porque", "  "); veio.push(await t.p.evaluate(linhas)); certos.push(certos[0] + "|O mínimo de cada dia y");
  if (JSON.stringify(veio) !== JSON.stringify(certos) || /…/.test(veio.join())) e.push("o contrato só mostra a linha com texto " + JSON.stringify(veio));
  await t.contexto.close();
  return e;
};

CASOS.negados = async function () {
  var e = [];
  var lista = {
    "sem escolher o caminho": { ate: 0, erro: "Escolha um caminho: estudo, academia ou outro objetivo.", passo: 1 },
    "sem a frase": { ate: 2, campo: "objetivo", erro: "Escreva o objetivo em uma frase.", passo: 2 },
    "sem o porquê": { ate: 3, campo: "porque", erro: "Diga por que isso importa para você.", passo: 3 },
    "sem o mínimo": { ate: 3, campo: "minimo", erro: "Escreva o mínimo de cada dia.", passo: 3 },
    "com 2 dias": { ate: 4, dias: [1, 2], passo: 4, foco: "grupo-dias" }
  };
  await Promise.all(Object.keys(lista).map(async function (nome) {
    var n = lista[nome];
    var t = await abrir();
    if (n.ate) await preencher(t, n.ate);
    if (n.campo) await t.p.fill("#" + n.campo, "   ");
    if (n.dias) await dias(t, n.dias);
    await seguir(t);
    var s = await estado(t);
    if (s.passo !== String(n.passo) || !s.erros || (n.erro && s.erros !== n.erro) || (n.campo && s.foco !== n.campo) || (n.foco && s.foco !== n.foco) || t.pedidos.length) e.push(nome + ": a tela não anda e diz o que falta " + JSON.stringify([s.passo, s.erros, s.foco]));
    await t.contexto.close();
  }));
  return e;
};

CASOS.semRede = async function () {
  var e = [];
  var t = await abrir();
  await t.p.evaluate(function () { Object.defineProperty(navigator, "onLine", { get: function () { return !window.semRede; }, configurable: true }); });
  for (var n = 1; n <= 5; n++) {
    if (n > 1) await seguir(t);
    if (n === 1) await t.p.click('label.carta:has(input[value="aprendizagem"])');
    if (n === 2) await t.p.fill("#objetivo", FRASE);
    if (n === 3) { await t.p.fill("#porque", "x"); await t.p.fill("#minimo", "y"); }
    await t.p.evaluate(function () { window.semRede = true; });
    await seguir(t);
    var s = await estado(t);
    if (s.passo !== String(n) || !/^Sem internet\./.test(s.erros) || t.pedidos.length) e.push("sem internet no passo " + n + ": fica e avisa " + JSON.stringify([s.passo, s.erros]));
    await t.p.evaluate(function () { window.semRede = false; });
  }
  await t.contexto.close();
  return e;
};

CASOS.volta = async function () {
  var e = [];
  var t = await abrir();
  await preencher(t, 5);
  for (var n = 5; n >= 1; n--) {
    var s = await estado(t);
    if (s.passo !== String(n) || s.tudo !== TUDO) e.push("Voltar até o passo " + n + " preserva tudo " + JSON.stringify([s.passo, s.tudo]));
    if (n < 5 && s.foco !== "titulo-" + n) e.push("Voltar leva o foco ao título do passo " + n);
    if (n > 1) await voltar(t);
  }
  for (n = 2; n <= 5; n++) {
    await seguir(t);
    await t.p.reload({ waitUntil: "load" });
    s = await estado(t);
    if (s.passo !== String(n) || s.tudo !== TUDO) e.push("recarregar no passo " + n + " volta ao mesmo lugar " + JSON.stringify([s.passo, s.tudo]));
  }
  await t.contexto.close();
  return e;
};

/* O que o site antigo (4 passos, sem `formato`) guardava. */
function antigo(passo, troca) {
  return Object.assign({ passo: passo, category: "aprendizagem", title: FRASE, area: "mente", areaTocada: true, direcao: "mais", direcaoTocada: false, subject: "violão", context: "Tenho um violão  parado em casa.", why_it_matters: "Quero tocar com a família", daily_minimum: "Tocar cinco minutos", commitment_window: "À noite, na sala", duration_days: 14, mission_weekdays: [1, 2, 3, 5], diasVistos: true }, troca);
}
function novo(troca) { return antigo(5, Object.assign({ formato: 5, context: undefined }, troca)); }
CASOS.antigo = async function () {
  var e = [];
  await Promise.all([1, 2, 3, 4].map(async function (passo) {
    var t = await abrir({ rascunho: antigo(passo) });
    var s = await estado(t);
    var certo = passo === 1 ? 1 : passo + 1;
    if (s.passo !== String(certo) || s.tudo !== TUDO || t.erros.length) e.push("rascunho antigo no passo " + passo + " abre no " + certo + " " + JSON.stringify([s.passo, s.tudo, t.erros]));
    /* Recarregar não anda mais uma casa. */
    await t.p.reload({ waitUntil: "load" });
    s = await estado(t);
    if (s.passo !== String(certo)) e.push("rascunho antigo no passo " + passo + ": recarregar mudou de passo (" + s.passo + ")");
    for (var n = certo; n <= 5; n++) await seguir(t);
    await t.p.waitForURL(/hoje\.html/).catch(function () {});
    if (t.pedidos.length !== 1 || t.pedidos[0].context !== "Tenho um violão parado em casa." || t.pedidos[0].subject !== "violão") e.push("rascunho antigo: a descrição já escrita não se perde " + JSON.stringify(t.pedidos));
    await t.contexto.close();
  }));
  var tortos = {
    "texto que não é JSON": ["{passo", 1], "null": ["null", 1], "lista": ["[]", 1], "passo desconhecido": [antigo(9), 1], "passo em texto": [antigo("3"), 1],
    "sem caminho": [antigo(4, { category: "" }), 1], "caminho desconhecido": [antigo(3, { category: "x" }), 1], "sem frase": [antigo(4, { title: " " }), 2],
    "sem o porquê": [antigo(4, { why_it_matters: "" }), 3], "sem o mínimo": [antigo(3, { daily_minimum: "" }), 3], "com 2 dias": [antigo(4, { mission_weekdays: [1, 2] }), 4],
    "só o primeiro passo, novo": [{ formato: 5, passo: 2, category: "fitness" }, 2]
  };
  await Promise.all(Object.keys(tortos).map(async function (nome) {
    var par = tortos[nome];
    var t = await abrir({ rascunho: par[0] });
    var s = await estado(t);
    if (s.passo !== String(par[1]) || t.erros.length) e.push("rascunho (" + nome + ") abre no passo " + par[1] + ", sem erro " + JSON.stringify([s.passo, t.erros]));
    await t.contexto.close();
  }));
  return e;
};

CASOS.parar = async function () {
  var e = [];
  var t = await abrir();
  await preencher(t, 2, { frase: "Parar de fumar" });
  await seguir(t);
  await t.p.waitForSelector("#bloco-parar:not([hidden])").catch(function () {});
  function consent() {
    var b = document.getElementById("bloco-parar"), c = document.getElementById("saude-caixa");
    function visivel(id) { return document.getElementById(id).getClientRects().length > 0; }
    return {
      bloco: b.getClientRects().length > 0, marcada: c.checked, plano: visivel("campo-vontade"), tratamento: visivel("aviso-tratamento"),
      textos: Array.prototype.every.call(document.querySelectorAll("#cartao-consent [data-texto-parar]"), function (x) { return x.textContent === NexusParar.TEXTOS[x.getAttribute("data-texto-parar")] && x.textContent.length > 0; }),
      quantos: document.querySelectorAll("#consent-textos p").length,
      antes: !!(document.getElementById("cartao-consent").compareDocumentPosition(document.getElementById("vontade")) & 4),
      vontade: document.getElementById("vontade").value, limite: document.getElementById("minimo-rotulo").textContent
    };
  }
  var r = await t.p.evaluate(consent);
  if (!r.bloco || r.marcada || r.plano || !r.tratamento || !r.textos || r.quantos !== 6 || !r.antes || r.limite !== "Qual é o seu limite por dia?") e.push("parar: consentimento desmarcado, com os textos, antes do plano " + JSON.stringify(r));
  await t.p.click('label[for="saude-caixa"]');
  await t.p.fill("#vontade", "beber agua gelada");
  await voltar(t);
  await seguir(t);
  r = await t.p.evaluate(consent);
  if (!r.marcada || r.vontade !== "beber agua gelada") e.push("parar: Voltar preserva a escolha e o plano " + JSON.stringify(r));
  var s = await estado(t);
  if (/beber agua/.test(await t.p.evaluate(function () { return JSON.stringify(sessionStorage) + JSON.stringify(localStorage); })) || !/"direcao":"menos"/.test(s.guardado)) e.push("parar: o plano nunca fica no aparelho");
  /* Tirou o sim: o plano escrito não vai. */
  await t.p.click('label[for="saude-caixa"]');
  await t.p.fill("#porque", "x");
  await t.p.fill("#minimo", "0");
  await seguir(t); await seguir(t); await seguir(t);
  await t.p.waitForURL(/hoje\.html/).catch(function () {});
  if (t.pedidos.length !== 1 || t.pedidos[0].direction !== "menos" || "urge_plan" in t.pedidos[0] || "context" in t.pedidos[0]) e.push("parar sem o sim: vai a direção, não vai o plano " + JSON.stringify(t.pedidos));
  await t.contexto.close();
  /* A frase de fazer mais, trocada à mão no passo 2, também leva ao consentimento. */
  t = await abrir();
  await preencher(t, 2);
  await seguir(t);
  if ((await t.p.evaluate(consent)).bloco) e.push("fazer mais não mostra o consentimento");
  await voltar(t);
  await t.p.click('.direcao[data-direcao="menos"]');
  await seguir(t);
  if (!(await t.p.evaluate(consent)).bloco) e.push("trocar para «Parar ou fazer menos» mostra o consentimento");
  await t.contexto.close();
  return e;
};

CASOS.crise = async function () {
  var e = [];
  var t = await abrir({ rascunho: antigo(4), resposta: { status: 200, corpo: { saved: false, crisis: true, message: "x" } } });
  await t.p.click("#btn-comecar");
  await t.p.waitForURL(/crise\.html/).catch(function () {});
  if (!/crise\.html/.test(t.p.url()) || (await t.p.evaluate(function (c) { return sessionStorage.getItem(c); }, CHAVE)) !== null) e.push("crise: abre a ajuda e apaga o rascunho (" + t.p.url() + ")");
  await t.contexto.close();
  /* Negado: erro do servidor fica no passo 5, com a frase calma e tudo escrito. */
  t = await abrir({ rascunho: antigo(4), resposta: { status: 500, corpo: { error: "x" } } });
  await t.p.click("#btn-comecar");
  await t.p.waitForSelector("#alerta-5:not([hidden])").catch(function () {});
  var s = await estado(t);
  if (s.passo !== "5" || s.erros !== "Não foi possível criar a missão. Tente de novo." || s.tudo !== TUDO) e.push("erro do servidor: fica no passo 5 " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

CASOS.estreito = async function () {
  var e = [];
  await Promise.all([390, 320, 195, 160].map(async function (largura) {
    var t = await abrir({ largura: largura });
    await preencher(t, 1);
    for (var n = 1; n <= 5; n++) {
      if (n > 1) await seguir(t);
      if (n === 2) await t.p.fill("#objetivo", "Parar de fumar");
      if (n === 3) { await t.p.waitForSelector("#bloco-parar:not([hidden])").catch(function () {}); await t.p.click("#detalhes summary"); await t.p.fill("#porque", "x"); await t.p.fill("#minimo", "0"); }
      var r = await t.p.evaluate(function () {
        var s = document.querySelector("section[id^=passo-]:not([hidden])");
        return {
          lado: document.documentElement.scrollWidth > window.innerWidth,
          cobertos: Array.prototype.filter.call(s.querySelectorAll(".dia + .dia"), function (d) { var a = d.previousElementSibling.getBoundingClientRect(), b = d.getBoundingClientRect(); return b.top < a.bottom && b.left < a.right; }).length,
          partidos: Array.prototype.filter.call(s.querySelectorAll(".carta-nome, .passo"), function (x) { return x.getBoundingClientRect().height > parseFloat(getComputedStyle(x).lineHeight) * 1.5 && x.textContent.indexOf("Outro") === -1; }).map(function (x) { return x.textContent; }),
          baixos: Array.prototype.filter.call(s.querySelectorAll("button, .carta, .dia, .campo input, .campo textarea, summary, .caixa-aceite input"), function (x) { var c = x.getBoundingClientRect(); return x.getClientRects().length && (c.height < 44 || c.width < 44); }).map(function (x) { return x.id || x.className + ":" + x.textContent.trim().slice(0, 20); }),
          fora: Array.prototype.filter.call(s.querySelectorAll("*"), function (x) { return !x.closest(".sr-only, .so-leitor, svg") && x.getClientRects().length && x.getBoundingClientRect().right > window.innerWidth + 1; }).map(function (x) { return x.id || x.className; })
        };
      });
      await t.p.evaluate(function () { window.scrollTo(0, 0); });
      var s = await estado(t);
      if (r.lado || r.cobertos || r.partidos.length || r.baixos.length || r.fora.length || s.passo !== String(n) || !s.ajuda) e.push(largura + " px, passo " + n + ": cabe, com alvos de 44 px e a ajuda à vista " + JSON.stringify([r, s.passo, s.ajuda]));
    }
    await t.contexto.close();
  }));
  return e;
};

var MUTANTES = [
  { nome: "o passo 1 anda sem caminho", caso: "negados", arquivo: "onboarding.js", de: "  if (!estado.category) {\n    var primeiro", para: "  if (false) {\n    var primeiro" },
  { nome: "o passo 2 anda sem a frase", caso: "negados", arquivo: "onboarding.js", de: "  if (!estado.title.trim()) {\n    objetivo.focus();", para: "  if (false) {\n    objetivo.focus();" },
  { nome: "o passo 2 anda sem internet", caso: "semRede", arquivo: "onboarding.js", de: "    return;\n  }\n  sugerirArea();\n  aplicarDirecaoNoContrato();\n  mostrarPasso(3, true);", para: "  }\n  sugerirArea();\n  aplicarDirecaoNoContrato();\n  mostrarPasso(3, true);" },
  { nome: "o rascunho antigo não anda uma casa", caso: "antigo", arquivo: "onboarding.js", de: "    if (dados.formato !== FORMATO_RASCUNHO && passo > 1) passo = Math.min(passo + 1, 5);\n", para: "" },
  { nome: "o rascunho novo anda uma casa", caso: "volta", arquivo: "onboarding.js", de: "dados.formato !== FORMATO_RASCUNHO && passo > 1", para: "passo > 1" },
  { nome: "o rascunho sem a marca", caso: "volta", arquivo: "onboarding.js", de: "      formato: FORMATO_RASCUNHO,\n", para: "" },
  { nome: "o rascunho antigo perde a descrição", caso: "antigo", arquivo: "onboarding.js", de: "      context: estado.context || undefined,\n", para: "" },
  { nome: "rascunho sem caminho pula o passo 1", caso: "antigo", arquivo: "onboarding.js", de: "    if (estado.passo > 1 && !estado.category) estado.passo = 1;\n", para: "" },
  { nome: "rascunho sem frase pula o passo 2", caso: "antigo", arquivo: "onboarding.js", de: "    if (estado.passo > 2 && !estado.title.trim()) estado.passo = 2;\n", para: "" },
  { nome: "rascunho sem contrato pula o passo 3", caso: "antigo", arquivo: "onboarding.js", de: "estado.passo > 3 && (!estado", para: "false && (!estado" },
  { nome: "rascunho com 2 dias pula o passo 4", caso: "antigo", arquivo: "onboarding.js", de: "if (estado.passo > 4 && ", para: "if (false && " },
  { nome: "Voltar do contrato pula a frase", caso: "volta", arquivo: "onboarding.js", de: "String(Math.max(1, numero - 1))", para: "String(numero === 3 ? 1 : numero - 1)" },
  { nome: "Voltar perde o assunto", caso: "volta", arquivo: "onboarding.js", de: '  estado.subject = document.getElementById("assunto").value;\n', para: "" },
  { nome: "a missão nasce com context vazio", caso: "cria", arquivo: "api.js", de: 'if (typeof dados.context === "string" && dados.context.trim()) corpo.context = dados.context.trim();', para: 'corpo.context = "";' },
  { nome: "«Quando e onde» não chega ao servidor", caso: "quandoOnde", arquivo: "api.js", de: 'corpo.commitment_window = dados.commitment_window.trim();', para: ";" },
  { nome: "«Quando e onde» vazio vai junto", caso: "quandoOnde", arquivo: "api.js", de: 'typeof dados.commitment_window === "string" && dados.commitment_window.trim()', para: "true" },
  { nome: "os detalhes não abrem sozinhos", caso: "detalhes", arquivo: "onboarding.js", de: "  if (numero === 3) abrirDetalhesSeEscritos();\n", para: "" },
  { nome: "fechar os detalhes apaga", caso: "detalhes", arquivo: "onboarding.js", de: "function iniciar() {\n", para: "function iniciar() {\n  document.getElementById(\"detalhes\").addEventListener(\"toggle\", function () { if (!this.open) document.getElementById(\"janela\").value = \"\"; });\n" },
  { nome: "linha vazia do contrato aparece", caso: "previa", arquivo: "onboarding.js", de: "  el.parentElement.hidden = !texto;\n", para: "  el.parentElement.hidden = false;\n" },
  { nome: "a frase volta ao passo 1", caso: "passos", arquivo: "onboarding.html", de: '          <p id="erro-categoria" class="erro-campo" hidden></p>\n', para: '          <p id="erro-categoria" class="erro-campo" hidden></p>\n          <input type="text">\n' },
  { nome: "a ajuda some do topo", caso: "passos", arquivo: "onboarding.html", de: 'id="link-ajuda" href="crise.html"', para: 'id="link-ajuda" hidden href="crise.html"' },
  { nome: "a caixa do consentimento já marcada", caso: "parar", arquivo: "onboarding.html", de: 'name="health_consent" type="checkbox"', para: 'name="health_consent" checked type="checkbox"' },
  { nome: "o plano vai sem o sim", caso: "parar", arquivo: "onboarding.js", de: 'var vontade = parar.saude === "yes" ? vontadeParaEnviar() : "";', para: 'var vontade = document.getElementById("vontade").value;' },
  { nome: "o consentimento não aparece depois da frase", caso: "parar", arquivo: "onboarding.js", de: '  bloco.hidden = !menos || parar.saude === "indisponivel";', para: "  bloco.hidden = true;" },
  { nome: "a 200% os dias se cobrem", caso: "estreito", arquivo: "onboarding.css", de: "  .dias-grade {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n", para: "" },
  { nome: "crise não abre a ajuda", caso: "crise", arquivo: "onboarding.js", de: "      apagarContratoDoAparelho();\n      abrirAjudaDoContrato();\n", para: "" }
];

async function rodar(nome) {
  try { return await CASOS[nome](); } catch (erro) { return [nome + ": " + erro.message.split("\n")[0]]; }
}
async function emFila(lista, quantos, faz) {
  var fila = lista.slice();
  await Promise.all(Array.from({ length: quantos }, async function () { while (fila.length) await faz(fila.shift()); }));
}

/* Prints de cada passo: claro e escuro; 390, 320 e 320 a 200% (160 px em dobro). */
async function prints(pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  var telas = [];
  ["claro", "escuro"].forEach(function (tema) { [["390", 390, 844, 2], ["320", 320, 640, 2], ["320-a-200", 160, 320, 4]].forEach(function (l) { telas.push([tema].concat(l)); }); });
  await emFila(telas, 2, async function (q) {
    var t = await abrir({ tema: q[0], largura: q[2], altura: q[3], escala: q[4] });
    async function foto(nome) {
      await t.p.evaluate(function () { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      await t.p.waitForTimeout(300);
      await t.p.screenshot({ path: path.join(pasta, nome + "-" + q[0] + "-" + q[1] + ".png"), fullPage: true });
    }
    await foto("1-caminho");
    if (q[1] === "390") { await seguir(t); await foto("1-caminho-erro"); }
    await preencher(t, 1); await seguir(t);
    await foto("2-frase");
    if (q[1] === "390") { await seguir(t); await foto("2-frase-erro"); }
    await t.p.fill("#objetivo", "Parar de fumar");
    await seguir(t);
    await t.p.waitForSelector("#bloco-parar:not([hidden])");
    await foto("3-contrato-parar");
    await voltar(t);
    await t.p.fill("#objetivo", FRASE); await seguir(t);
    await t.p.fill("#porque", "Quero tocar com a família"); await t.p.fill("#minimo", "Tocar cinco minutos");
    await foto("3-contrato");
    await t.p.click("#detalhes summary");
    await foto("3-contrato-detalhes"); await seguir(t);
    await foto("4-dias"); await seguir(t);
    await foto("5-avisos");
    if (q[1] === "390") {
      await t.p.evaluate(function () { Object.defineProperty(navigator, "onLine", { get: function () { return false; } }); });
      await seguir(t); await foto("5-avisos-sem-internet");
    }
    await t.contexto.close();
  });
}

(async function () {
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].some(function (n) { try { chromium = require(n).chromium; return true; } catch (e) { return false; } });
  if (!chromium) throw new Error("Playwright não encontrado");
  navegador = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    if (process.env.PRINTS) await prints(process.env.PRINTS);
    await emFila(Object.keys(CASOS), 4, async function (nome) { var erros = await rodar(nome); falhas = falhas.concat(erros); });
    if (!falhas.length) await emFila(MUTANTES, 4, async function (m) {
      var erros = await mutanteAtual.run(m, function () { return rodar(m.caso); });
      if (!m.aplicado) falhas.push("mutante «" + m.nome + "»: trecho não achado em " + m.arquivo);
      else if (!erros.length) falhas.push("mutante «" + m.nome + "» passou");
      else if (process.env.NEXUS_DETALHE) console.log(m.nome + " -> " + erros[0].slice(0, 200));
    });
  } finally {
    await navegador.close();
  }
})().catch(function (erro) { falhas.push("navegador: " + erro.message); }).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: começo em cinco passos (só os cartões no primeiro; ajuda à vista em todos; missão sem context; Voltar e rascunho antigo preservam tudo; consentimento de parar igual); " + MUTANTES.length + " mutantes reprovados");
});
