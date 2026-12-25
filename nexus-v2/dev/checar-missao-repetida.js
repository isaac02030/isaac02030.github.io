/* A resposta de criar a missão pode se perder no caminho (24/12).
   No navegador, com site e API por rota simulada que guarda as missões, como o
   servidor (que aceita duas iguais de propósito).
   - a missão foi criada e a resposta caiu: a tela confere e segue, um pedido só;
   - não dá para conferir: a tela diz que não sabe, guarda o que foi escrito e,
     ao repetir, confere antes de mandar de novo; também depois de recarregar;
   - negados: sem conseguir ler a lista nada é enviado; missão antiga igual não
     conta como a nova; texto mudado depois não se perde nem cria sozinho;
   - duas missões iguais de propósito continuam possíveis;
   - o consentimento de saúde nunca se marca sozinho, e o já dado não se pede de
     novo; o plano da vontade não fica no aparelho; crise apaga tudo.
   Mutantes no arquivo servido têm de reprovar.
   Rode na raiz: node nexus-v2/dev/checar-missao-repetida.js
   Prints dos avisos: PRINTS=pasta node nexus-v2/dev/checar-missao-repetida.js */

var fs = require("fs");
var path = require("path");

var raiz = path.join(__dirname, "..");
var falhas = [];
var SITE = "http://localhost:8099/nexus-v2/";
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
var T = {
  semCerteza: "Não deu para saber se a missão foi criada. O que você escreveu continua aqui. Tente de novo quando a conexão voltar: antes de criar, o Nexus confere.",
  semRede: "Sem internet. A missão não foi criada. Tente de novo quando a conexão voltar.",
  falha: "Não foi possível criar a missão. Tente de novo.",
  jaCriada: "A missão já tinha sido criada, com o texto de antes. Se você começar de novo, será outra missão."
};
var FRASE = "Fumar menos no trabalho";
var PLANO = "beber um copo de água";
var navegador = null;

/* servidor: { missoes, post: fila de modos, lista: fila de modos }
   post: "ok", "perde" (cria e a resposta cai), "cai" (nem chegou), "500", "crise"
   lista: "ok", "cai", "500" */
async function abrir(m, servidor, rascunho, tela) {
  tela = tela || {};
  servidor.pedidos = [];
  servidor.sims = 0;
  servidor.leituras = 0;
  servidor.proximo = 100;
  var contexto = await navegador.newContext({ viewport: { width: tela.largura || 390, height: tela.altura || 844 }, deviceScaleFactor: tela.escala || 1, serviceWorkers: "block", locale: "pt-BR" });
  contexto.setDefaultTimeout(7000);
  await contexto.route("**/*", function (route) {
    var req = route.request();
    var url = req.url();
    if (url.indexOf(SITE) === 0) {
      var nome = new URL(url).pathname.replace(/^\/nexus-v2\//, "");
      if (nome !== "onboarding.html" && /\.html$/.test(nome)) return route.fulfill({ status: 200, contentType: TIPOS[".html"], body: "<!doctype html><title>" + nome + "</title>" }).catch(function () {});
      var dados;
      try { dados = fs.readFileSync(path.join(raiz, nome)); } catch (erro) { return route.fulfill({ status: 404, body: "" }).catch(function () {}); }
      if (m && m.arquivo === nome) {
        var texto = dados.toString("utf8");
        if (texto.indexOf(m.de) !== -1) m.aplicado = true;
        dados = Buffer.from(texto.replace(m.de, function () { return m.para; }), "utf8");
      }
      return route.fulfill({ status: 200, contentType: TIPOS[path.extname(nome)] || "application/octet-stream", body: dados }).catch(function () {});
    }
    if (url.indexOf("http://localhost:3000/") !== 0) return route.abort();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS }).catch(function () {});
    function responder(status, corpo) { return route.fulfill({ status: status, headers: CORS, contentType: "application/json", body: JSON.stringify(corpo) }).catch(function () {}); }
    var caminho = new URL(url).pathname;
    if (/\/missions$/.test(caminho) && req.method() === "GET") {
      servidor.leituras += 1;
      var ler = (servidor.lista || []).shift() || "ok";
      if (ler === "cai") return route.abort();
      if (ler === "500") return responder(500, { error: "Erro ao listar missoes." });
      return responder(200, servidor.missoes);
    }
    if (/\/missions$/.test(caminho)) {
      var corpo = JSON.parse(req.postData() || "{}");
      var modo = (servidor.post || []).shift() || "ok";
      servidor.pedidos.push(corpo);
      if (modo === "crise") return responder(200, { crisis: true, crisis_level: "alto" });
      if (modo === "cai") { if (servidor.aoCair) servidor.missoes.push(servidor.aoCair); return route.abort(); }
      if (modo === "500") return responder(500, { error: "Erro ao criar missao." });
      var nova = Object.assign({ id: servidor.proximo++, status: "active" }, corpo);
      if (modo === "tarde") { setTimeout(function () { servidor.missoes.unshift(nova); }, 900); return route.abort(); }
      servidor.missoes.unshift(nova);
      return modo === "perde" ? route.abort() : modo === "502" ? responder(502, {}) : responder(201, { mission: nova });
    }
    if (/health-consent$/.test(caminho)) {
      if (req.method() !== "GET") {
        servidor.sims += 1;
        if (servidor.simFalha) return responder(500, {});
        return responder(200, { available: true, health_consent: "yes" });
      }
      return responder(200, { available: true, health_consent: null });
    }
    return responder(200, {});
  });
  await contexto.addInitScript(function (r) {
    localStorage.setItem("nexus_v2_token", "cartao-falso");
    if (!sessionStorage.getItem("posto")) { sessionStorage.setItem("posto", "1"); sessionStorage.setItem("nexus_v2_onboarding", r); }
  }, JSON.stringify(Object.assign({
    formato: 5, passo: 5, category: "outro", title: FRASE, area: "corpo", areaTocada: true, direcao: "mais", direcaoTocada: true, subject: "", why_it_matters: "Pela família",
    daily_minimum: "Dois por dia", commitment_window: "No almoço", duration_days: 30, mission_weekdays: [1, 2, 3, 4, 5, 6, 7], diasVistos: true
  }, rascunho || {})));
  var p = await contexto.newPage();
  await p.goto(SITE + "onboarding.html" + (tela.tema ? "?tema=" + tela.tema : ""), { waitUntil: "load" });
  await p.waitForSelector("section[id^=passo-]:not([hidden])");
  return { p: p, contexto: contexto, s: servidor };
}
/* Toca em «Começar a missão» e espera a tela parar: outro endereço ou aviso. */
async function comecar(t) {
  await t.p.click("#btn-comecar");
  await t.p.waitForFunction(function () {
    var b = document.getElementById("btn-comecar");
    var a = document.getElementById("alerta-5");
    return !b || (!b.disabled && a && !a.hidden);
  }, null, { timeout: 7000 });
  return ver(t);
}
async function ver(t) {
  await t.p.waitForLoadState("load");
  var tela = new URL(t.p.url()).pathname.split("/").pop();
  var r = await t.p.evaluate(function () {
    var a = document.getElementById("alerta-5");
    return { aviso: a && !a.hidden ? a.querySelector("p").textContent : "", guardado: sessionStorage.getItem("nexus_v2_onboarding") || "", saude: sessionStorage.getItem("nexus_v2_aviso_parar") || "",
      frase: document.getElementById("objetivo") ? document.getElementById("objetivo").value : null, caixa: document.getElementById("saude-caixa") ? document.getElementById("saude-caixa").checked : null };
  });
  return Object.assign(r, { tela: tela, pedidos: t.s.pedidos.length, missoes: t.s.missoes.length });
}
function igual(e, o, quero) {
  Object.keys(quero).forEach(function (k) { if (o[k] !== quero[k]) e.push(k + ": " + JSON.stringify(o[k]) + ", e não " + JSON.stringify(quero[k])); });
}
async function aPasso(t, n) { await t.p.evaluate(function (x) { mostrarPasso(x, false); }, n); }

var CASOS = {
  "a resposta se perde e a missão existe": async function (abre, e) {
    for (var modo of ["perde", "502", "tarde"]) {
      var t = await abre({ missoes: [], post: [modo] });
      igual(e, await comecar(t), { tela: "hoje.html", pedidos: 1, missoes: 1, guardado: "" });
      await t.contexto.close();
    }
  },
  "não dá para conferir": async function (abre, e) {
    var t = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] });
    var o = await comecar(t);
    igual(e, o, { tela: "onboarding.html", aviso: T.semCerteza, pedidos: 1, frase: FRASE });
    if (o.guardado.indexOf("Pela família") === -1) e.push("o que foi escrito tem de ficar guardado");
    /* Ainda sem lista: nada novo sai, e a tela continua sem afirmar. */
    t.s.lista = ["500"];
    igual(e, await comecar(t), { aviso: T.semCerteza, pedidos: 1 });
    await t.contexto.setOffline(true);
    igual(e, await comecar(t), { aviso: T.semCerteza, pedidos: 1 });
    await t.contexto.setOffline(false);
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 1, missoes: 1, guardado: "" });
    await t.contexto.close();
  },
  "recarregar no meio": async function (abre, e) {
    var t = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] });
    await comecar(t);
    await t.p.reload();
    await t.p.waitForSelector("#passo-5:not([hidden])");
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 1, missoes: 1 });
    await t.contexto.close();
  },
  "o pedido nem chegou": async function (abre, e) {
    for (var modo of ["cai", "500"]) {
      var t = await abre({ missoes: [], post: [modo] });
      igual(e, await comecar(t), { tela: "onboarding.html", aviso: T.falha, pedidos: 1, missoes: 0, frase: FRASE });
      igual(e, await comecar(t), { tela: "hoje.html", pedidos: 2, missoes: 1 });
      await t.contexto.close();
    }
  },
  "negado: sem ler a lista, nada sai": async function (abre, e) {
    var t = await abre({ missoes: [], lista: ["cai", "500"] });
    igual(e, await comecar(t), { aviso: T.semRede, pedidos: 0 });
    igual(e, await comecar(t), { aviso: T.falha, pedidos: 0 });
    await t.contexto.close();
  },
  "duas iguais de propósito": async function (abre, e) {
    var antiga = { id: 7, title: FRASE, category: "outro", status: "active", why_it_matters: "Pela família", daily_minimum: "Dois por dia", duration_days: 30 };
    var t = await abre({ missoes: [antiga] });
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 1, missoes: 2 });
    await t.contexto.close();
    /* A antiga igual não passa pela nova, que nem chegou ao servidor. */
    var u = await abre({ missoes: [antiga], post: ["cai"] });
    igual(e, await comecar(u), { tela: "onboarding.html", aviso: T.falha, pedidos: 1, missoes: 1 });
    igual(e, await comecar(u), { tela: "hoje.html", pedidos: 2, missoes: 2 });
    await u.contexto.close();
  },
  "outra missão criada no meio não é esta": async function (abre, e) {
    var t = await abre({ missoes: [], post: ["cai"], lista: ["ok", "cai", "cai"] });
    await comecar(t);
    t.s.missoes.push({ id: 50, title: "Ler", category: "outro", why_it_matters: "Pela família", daily_minimum: "Dois por dia", duration_days: 30 }, { id: 51, title: FRASE, category: "fitness", why_it_matters: "Pela família", daily_minimum: "Dois por dia", duration_days: 30 });
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 2, missoes: 3 });
    await t.contexto.close();
  },
  "a mesma frase, criada por outro aparelho, não é esta": async function (abre, e) {
    for (var outro of [{ why_it_matters: "Outro motivo" }, { daily_minimum: "Outro mínimo" }, { duration_days: 7 }]) {
      var t = await abre({ missoes: [], post: ["cai"], lista: ["ok", "cai", "cai"] });
      await comecar(t);
      t.s.missoes.push(Object.assign({ id: 60, title: FRASE, category: "outro", why_it_matters: "Pela família", daily_minimum: "Dois por dia", duration_days: 30 }, outro));
      igual(e, await comecar(t), { tela: "hoje.html", pedidos: 2, missoes: 2 });
      await t.contexto.close();
    }
    /* Sem nova tentativa: a tela não segue calada nem apaga o que foi escrito. */
    var u = await abre({ missoes: [], post: ["cai"], lista: ["ok"] });
    u.s.aoCair = { id: 61, title: FRASE, category: "outro", why_it_matters: "Outro motivo", daily_minimum: "Dois por dia", duration_days: 30 };
    var o = await comecar(u);
    igual(e, o, { tela: "onboarding.html", aviso: T.falha, pedidos: 1 });
    if (o.guardado.indexOf("Pela família") === -1) e.push("⚠️ o rascunho foi apagado pela missão de outro aparelho");
    await u.contexto.close();
    /* A própria, com o limite trocado depois noutro aparelho, continua sendo ela. */
    var v = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] });
    await comecar(v);
    Object.assign(v.s.missoes[0], { daily_minimum: "Um por dia", direction_switched_at: "2026-12-24T10:00:00Z" });
    igual(e, await comecar(v), { tela: "hoje.html", pedidos: 1, missoes: 1 });
    await v.contexto.close();
  },
  "texto mudado depois": async function (abre, e) {
    var t = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] });
    await comecar(t);
    await t.p.fill("#porque", "Pelo fôlego", { force: true }).catch(function () {});
    await t.p.evaluate(function () { document.getElementById("porque").value = "Pelo fôlego"; });
    var o = await comecar(t);
    igual(e, o, { tela: "onboarding.html", aviso: T.jaCriada, pedidos: 1, missoes: 1 });
    if (o.guardado.indexOf("Pelo fôlego") === -1) e.push("o texto novo tem de ficar guardado");
    var href = await t.p.getAttribute("#link-ja-criada", "href");
    if (href !== "missao.html?missao=100") e.push("o botão leva à missão criada (" + href + ")");
    /* Tocar de novo é de propósito: cria outra, com o texto novo. */
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 2, missoes: 2 });
    if (t.s.pedidos[1].why_it_matters !== "Pelo fôlego") e.push("a outra missão leva o texto novo");
    await t.contexto.close();
  },
  "consentimento e plano": async function (abre, e) {
    var parar = { direcao: "menos" };
    /* Sim dado: guardado uma vez só, e o plano não vai para o aparelho. */
    var t = await abre({ missoes: [], post: ["cai"], lista: ["ok", "cai", "cai"] }, parar);
    await aPasso(t, 3);
    await t.p.check("#saude-caixa", { force: true });
    await t.p.fill("#vontade", PLANO);
    await aPasso(t, 5);
    var o = await comecar(t);
    igual(e, o, { aviso: T.semCerteza, pedidos: 1, caixa: true });
    if (o.guardado.indexOf(PLANO) !== -1) e.push("⚠️ o plano da vontade não fica no aparelho");
    igual(e, await comecar(t), { tela: "hoje.html", pedidos: 2, missoes: 1 });
    if (t.s.sims !== 1) e.push("o sim é mandado uma vez (" + t.s.sims + ")");
    if (t.s.pedidos[1].urge_plan !== PLANO) e.push("o plano com o sim vai de novo");
    await t.contexto.close();
    /* Sem o sim: nem o sim nem o plano saem, antes ou depois de recarregar. */
    var n = await abre({ missoes: [], post: ["cai"], lista: ["ok", "cai", "cai"] }, parar);
    await comecar(n);
    await n.p.reload();
    await n.p.waitForSelector("#passo-5:not([hidden])");
    igual(e, await ver(n), { caixa: false });
    igual(e, await comecar(n), { tela: "hoje.html", pedidos: 2 });
    if (n.s.sims || n.s.pedidos.some(function (x) { return "urge_plan" in x; })) e.push("⚠️ sem marcar, nada do consentimento sai");
    await n.contexto.close();
    /* O plano escrito depois que a missão já existia não some calado. */
    var d = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] }, parar);
    await comecar(d);
    await aPasso(d, 3);
    await d.p.check("#saude-caixa", { force: true });
    await d.p.fill("#vontade", PLANO);
    await aPasso(d, 5);
    igual(e, await comecar(d), { tela: "onboarding.html", aviso: T.jaCriada, pedidos: 1 });
    if (d.s.sims) e.push("⚠️ conferir não manda o sim");
    await d.contexto.close();
    /* O sim falhou e a resposta caiu: o aviso ainda chega ao Hoje. */
    var f = await abre({ missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"], simFalha: true }, parar);
    await aPasso(f, 3);
    await f.p.check("#saude-caixa", { force: true });
    await f.p.fill("#vontade", PLANO);
    await aPasso(f, 5);
    await comecar(f);
    o = await comecar(f);
    igual(e, o, { tela: "hoje.html", pedidos: 1 });
    if (!o.saude) e.push("o aviso de que o plano não foi guardado se perdeu");
    await f.contexto.close();
  },
  "crise depois da queda": async function (abre, e) {
    var t = await abre({ missoes: [], post: ["cai", "crise"], lista: ["ok", "cai", "cai"] });
    await comecar(t);
    igual(e, await comecar(t), { tela: "crise.html", pedidos: 2, missoes: 0, guardado: "" });
    await t.contexto.close();
  }
};

var MUTANTES = [
  { nome: "repete sem conferir", de: "var achada = estado.envio ? acharEnviada(estado.envio, antes.missoes) : null;", para: "var achada = null;", caso: "não dá para conferir" },
  { nome: "não confere depois da queda", de: "    if (perdida) {", para: "    if (perdida) { mostrarAviso(alerta, \"rede\", TEXTO_SEM_REDE_MISSAO); return;", caso: "a resposta se perde e a missão existe" },
  { nome: "confere uma vez só", de: "if (!achada && espera)", para: "if (false)", caso: "a resposta se perde e a missão existe" },
  { nome: "502 conta como resposta certa", de: "(resultado.status >= 500 && resultado.status !== 503)", para: "false", caso: "a resposta se perde e a missão existe" },
  { nome: "afirma o que não sabe", de: "if (conferida.semCerteza) mostrarAviso(", para: "if (false) mostrarAviso(", caso: "não dá para conferir" },
  { nome: "manda sem ter lido a lista", de: "    if (!antes.missoes) {", para: "    if (!antes.missoes) antes.missoes = [];\n    if (false) {", caso: "negado: sem ler a lista, nada sai" },
  { nome: "sem internet, afirma que não criou", de: "estado.envio ? NexusDias.TEXTOS.semCerteza : TEXTO_SEM_REDE_MISSAO", para: "TEXTO_SEM_REDE_MISSAO", caso: "não dá para conferir" },
  { nome: "o envio não fica no rascunho", de: "      envio: estado.envio || undefined\n", para: "", caso: "recarregar no meio" },
  { nome: "a missão antiga igual vira a nova", de: "envio.antes.indexOf(String(m.id)) === -1 &&", para: "", caso: "duas iguais de propósito" },
  { nome: "qualquer missão nova serve", de: '["title", "category", ', para: '["category", ', caso: "outra missão criada no meio não é esta" },
  { nome: "sem olhar o caminho", de: '["title", "category", ', para: '["title", ', caso: "outra missão criada no meio não é esta" },
  { nome: "sem olhar o porquê", de: '"why_it_matters", "duration_days"]', para: '"duration_days"]', caso: "a mesma frase, criada por outro aparelho, não é esta" },
  { nome: "sem olhar a duração", de: '"why_it_matters", "duration_days"]', para: '"why_it_matters"]', caso: "a mesma frase, criada por outro aparelho, não é esta" },
  { nome: "sem olhar o mínimo", de: '(m.direction_switched_at || igual(m, "daily_minimum"))', para: "true", caso: "a mesma frase, criada por outro aparelho, não é esta" },
  { nome: "o limite trocado vira outra missão", de: "(m.direction_switched_at || igual", para: "(igual", caso: "a mesma frase, criada por outro aparelho, não é esta" },
  { nome: "o texto novo some calado", de: "estado.envio.texto !== texto || planoNovo", para: "false", caso: "texto mudado depois" },
  { nome: "o plano novo some calado", de: "estado.envio.texto !== texto || planoNovo", para: "estado.envio.texto !== texto", caso: "consentimento e plano" },
  { nome: "o plano vai para o aparelho", de: "    var texto = JSON.stringify(pedido);", para: "    var texto = JSON.stringify(pedido) + vontadeParaEnviar();", caso: "consentimento e plano" },
  { nome: "marca o consentimento sozinho", de: "function aplicarRascunho() {", para: "function aplicarRascunho() {\n  document.getElementById(\"saude-caixa\").checked = !!estado.envio;", caso: "consentimento e plano" },
  { nome: "perde o aviso do sim que falhou", de: "      avisoSaude = estado.envio.aviso;\n", para: "", caso: "consentimento e plano" }
];

/* Os dois avisos, a 390 e a 320 com 200%: cabem na largura, com alvo de 44 px. */
async function avisos(tam) {
  for (var qual of ["sem-certeza", "ja-criada"]) {
    var t = await abrir(null, { missoes: [], post: ["perde"], lista: ["ok", "cai", "cai"] }, {}, tam);
    var onde = "aviso " + qual + " (" + tam.nome + ")";
    var o = await comecar(t);
    if (qual === "ja-criada") {
      await t.p.evaluate(function () { document.getElementById("porque").value = "Pelo fôlego"; });
      o = await comecar(t);
    }
    if (o.aviso !== (qual === "ja-criada" ? T.jaCriada : T.semCerteza)) falhas.push(onde + ": texto errado (" + o.aviso + ")");
    var m = await t.p.evaluate(function () {
      var a = document.getElementById("alerta-5");
      a.scrollIntoView({ block: "center" });
      var p = a.querySelector("p").getBoundingClientRect();
      var b = a.querySelector("a");
      /* Nenhuma palavra partida em duas linhas. */
      var no = a.querySelector("p").firstChild;
      var partidas = [];
      var i = 0;
      no.data.split(" ").forEach(function (palavra) {
        var q = document.createRange();
        q.setStart(no, i);
        q.setEnd(no, i + palavra.length);
        i += palavra.length + 1;
        if (new Set(Array.prototype.map.call(q.getClientRects(), function (x) { return Math.round(x.top); })).size > 1) partidas.push(palavra);
      });
      var solto = !b || b.getBoundingClientRect().top - p.bottom >= 8;
      return { partidas: partidas.join(), solto: solto, sobra: document.documentElement.scrollWidth - innerWidth, texto: p.width / innerWidth, alvo: b ? b.getBoundingClientRect().height : 44, dentro: !b || b.getBoundingClientRect().right <= a.getBoundingClientRect().right };
    });
    if (m.sobra > 0 || m.alvo < 44 || !m.dentro || m.partidas || !m.solto || m.texto < 0.3) falhas.push(onde + ": não cabe direito " + JSON.stringify(m));
    if (process.env.PRINTS) await t.p.screenshot({ path: path.join(process.env.PRINTS, "missao-" + qual + "-" + tam.nome + ".png"), fullPage: tam.escala === 2 });
    await t.contexto.close();
  }
}

async function emFila(tarefas, n) {
  var i = 0;
  await Promise.all(Array.from({ length: n }, async function () { while (i < tarefas.length) await tarefas[i++](); }));
}
async function correr(nome, m) {
  var e = [];
  var abertos = [];
  try { await CASOS[nome](async function (s, r) { var t = await abrir(m, s, r); abertos.push(t); return t; }, e); } catch (erro) { e.push(erro.message.split("\n")[0]); }
  await Promise.all(abertos.map(function (t) { return t.contexto.close().catch(function () {}); }));
  return e;
}
(async function () {
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].forEach(function (n) { try { chromium = chromium || require(n).chromium; } catch (erro) {} });
  if (!chromium) { console.error("Playwright não encontrado"); process.exit(1); }
  navegador = await chromium.launch({ headless: true, args: ["--no-sandbox"], executablePath: process.env.NEXUS_CHROME || undefined });
  var mortos = 0;
  try {
    await emFila(Object.keys(CASOS).map(function (nome) {
      return async function () { var e = await correr(nome); e.forEach(function (x) { falhas.push(nome + ": " + x); }); };
    }), 4);
    await emFila([{ nome: "390", tema: "claro" }, { nome: "390-escuro", tema: "escuro" }, { nome: "320-a-200", tema: "claro", largura: 160, altura: 284, escala: 2 }].map(function (tam) { return function () { return avisos(tam); }; }), 3);
    if (!falhas.length) await emFila(MUTANTES.map(function (m) {
      return async function () {
        m.arquivo = "onboarding.js";
        var e = await correr(m.caso, m);
        if (!m.aplicado) falhas.push("mutante «" + m.nome + "»: o trecho não existe mais");
        else if (!e.length) falhas.push("mutante «" + m.nome + "» passou");
        else mortos += 1;
      };
    }), 4);
  } finally { await navegador.close(); }
  if (falhas.length) { console.error("FALHOU\n- " + falhas.join("\n- ")); process.exit(1); }
  console.log("OK missão repetida: " + Object.keys(CASOS).length + " casos e " + mortos + " mutantes.");
})();
