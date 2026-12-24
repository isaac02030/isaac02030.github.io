/* Moedas fora da tela do Cantinho (a tela é do checar-cantinho.js).
   1. Leitura: a forma só muda .s-f e .s-d, nunca o dia de hoje; os arquivos no
      sw.js; os preços vêm do servidor.
   2. Navegador (mock local):
      - Comunidade: «Cantinho do urso · 12 moedas» acima de «Meu mérito»; some
        sem a rota; aparece também para quem não confirmou 18+;
      - a trilha (Hoje, Missão) usa a forma em uso, também a Costura; o dia de
        hoje não muda; sem internet, fica a última forma salva;
      - «Você ganhou 1 moeda.» só com coins_earned 1 (registro de verdade);
      - Meus dados mostra saldo, forma, itens guardados e as trocas; negados.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-moedas.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3601;
var PORTA_SITE = 3602;
var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Leitura ---------- */
global.window = {};
require(path.join(raiz, "moedas-textos.js"));
var M = global.window.NexusMoedas;
var FRASES = { ganhou: "Você ganhou 1 moeda." };
quer(ler("hoje.js").indexOf('var TEXTO_MOEDA_GANHA = "Você ganhou 1 moeda.";') !== -1, "Hoje: «Você ganhou 1 moeda.» igual à spec");
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';
quer(ler("moedas.html").split(LINK).length === 2, "moedas.html precisa do atalho de ajuda");
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v116"') !== -1, "o cache não está em nexus-v2-v116");
["./moedas.html", "./moedas.css", "./moedas.js", "./moedas-textos.js", "./forma-trilha.js"].forEach(function (a) {
  quer(sw.indexOf('"' + a + '"') !== -1, "sw.js não guarda " + a);
});
var trilhaCss = ler("trilha.css");
var blocoForma = trilhaCss.slice(trilhaCss.indexOf("/* Moedas (spec da Clara"));
quer(/\.s-f:not\(\.e-hoje\) i/.test(blocoForma) && /\.s-d:not\(\.e-hoje\) i/.test(blocoForma) && !/\.s-x|\.s-l|\.s-n|e-hoje i/.test(blocoForma.replace(/:not\(\.e-hoje\)/g, "")), "a forma só muda .s-f e .s-d, nunca hoje, falta, dia livre ou futuro");
quer(!/color|background|shadow|glow|filter/.test(blocoForma.replace(/\/\*[\s\S]*?\*\//g, "")), "a forma não muda cor nem brilho");
["hoje.html", "missao.html", "dia-30.html"].forEach(function (n) { quer(ler(n).indexOf('<script src="forma-trilha.js"></script>') !== -1, n + ": sem forma-trilha.js"); });
quer(!/animation|@keyframes|transition/.test(ler("moedas.css")), "moedas: sem animação nem contagem");
quer(!/(price|preco)\s*[:=]\s*(7|14|21)\b|"(7|14|21)"|\b(7|14|21) moedas/.test(ler("moedas.js")), "moedas.js: os preços vêm do servidor");

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var mutacao = null;
var mutacaoAplicada = false;
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    if (caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      if (mutacao && caminho === "/nexus-v2/" + mutacao.arquivo) {
        var texto = dados.toString("utf8");
        if (texto.indexOf(mutacao.de) !== -1) mutacaoAplicada = true;
        dados = Buffer.from(texto.replace(mutacao.de, mutacao.para), "utf8");
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) { servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); }); });
}
function pedir(metodo, caminho, corpo, token) {
  return new Promise(function (resolve, reject) {
    var dados = corpo === undefined ? "" : (typeof corpo === "string" ? corpo : JSON.stringify(corpo));
    var cab = { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) };
    if (token) cab.Authorization = "Bearer " + token;
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: cab }, function (res) {
      var bruto = "";
      res.on("data", function (p) { bruto += p; });
      res.on("end", function () {
        var json = {};
        try { json = JSON.parse(bruto || "{}"); } catch (e) { json = {}; }
        resolve({ status: res.statusCode, json: json });
      });
    });
    req.on("error", reject);
    if (dados) req.write(dados);
    req.end();
  });
}
function esperarMock(n) {
  return pedir("GET", "/api/notifications/vapid-key").catch(function () {
    if (n <= 0) throw new Error("mock não subiu");
    return new Promise(function (r) { setTimeout(r, 100); }).then(function () { return esperarMock(n - 1); });
  });
}
var sessoes = {};
async function login(email) {
  if (sessoes[email]) return sessoes[email];
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  sessoes[email] = r.json;
  return r.json;
}
function acharPlaywright() {
  var tentativas = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < tentativas.length; i++) {
    try { return require(tentativas[i]).chromium; } catch (e) {}
  }
  return null;
}

var navegador = null;

/* opcoes: email, escuro, zoom, rotas (lista de [padrão, função]) */
async function abrir(pagina, opcoes) {
  opcoes = opcoes || {};
  var s = opcoes.email ? await login(opcoes.email) : null;
  var largura = opcoes.zoom ? 195 : 390;
  var contexto = await navegador.newContext({ viewport: { width: largura, height: opcoes.zoom ? 422 : 844 }, deviceScaleFactor: opcoes.zoom ? 2 : 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  if (s) {
    await contexto.addInitScript(function (dados) {
      try {
        if (!sessionStorage.getItem("__ini")) {
          localStorage.setItem("nexus_v2_token", dados.token);
          localStorage.setItem("nexus_v2_user", JSON.stringify(dados.user || {}));
          Object.keys(dados.local || {}).forEach(function (k) { localStorage.setItem(k, dados.local[k]); });
          Object.keys(dados.sessao || {}).forEach(function (k) { sessionStorage.setItem(k, dados.sessao[k]); });
          sessionStorage.setItem("__ini", "1");
        }
      } catch (e) {}
    }, Object.assign({}, s, { local: opcoes.local || {}, sessao: opcoes.sessao || {} }));
  }
  var pedidosMoedas = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    if (url.indexOf("/api/coins") !== -1) pedidosMoedas.push(route.request().method() + " " + url.replace(/^.*\/api\/coins/, "/api/coins").split("?")[0]);
    var regras = opcoes.rotas || [];
    for (var i = 0; i < regras.length; i++) {
      if (regras[i][0].test(url)) return regras[i][1](route, url);
    }
    try {
      var resposta = await route.fetch({ url: url });
      await route.fulfill({ response: resposta });
    } catch (e) {
      await route.abort();
    }
  });
  /* Um clique que não acha o botão falha em 5 s, não em 30 (mutantes). */
  contexto.setDefaultTimeout(5000);
  var aba = await contexto.newPage();
  var erros = [];
  aba.on("pageerror", function (e) { erros.push(e.message); });
  var tema = opcoes.escuro ? "escuro" : "claro";
  var sep = pagina.indexOf("?") === -1 ? "?" : "&";
  await aba.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pagina + sep + "tema=" + tema, { waitUntil: "load" });
  await aba.waitForLoadState("networkidle", { timeout: 4000 }).catch(function () {});
  await aba.waitForTimeout(200);
  return { pagina: aba, contexto: contexto, erros: erros, pedidosMoedas: pedidosMoedas };
}
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png"), fullPage: false });
}
function visivel(sel) {
  var el = document.querySelector(sel);
  return !!(el && !el.closest("[hidden]") && el.getClientRects().length);
}
function textoDe(sel) {
  var el = document.querySelector(sel);
  return el && !el.closest("[hidden]") ? el.textContent.trim() : "";
}


function sem503(route) { return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "x", code: "coins_unavailable" }) }); }
function sem404(route) { return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Não encontrado." }) }); }
var SO_MOEDAS = /\/api\/coins(\?|$)/;

var CASOS = {};
/* Nos mutantes, os casos pulam as partes que nenhum mutante toca. */
var RAPIDO = false;

CASOS.entrada = async function () {
  var e = [];
  var t = await abrir("comunidades.html", { email: "registrado@exemplo.com" });
  await t.pagina.waitForSelector("#vista-lista:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.waitForTimeout(300);
  var r = await t.pagina.evaluate(function () {
    var a = document.getElementById("link-moedas");
    var m = document.getElementById("link-meu-merito");
    return { ve: !!(a && !a.closest("[hidden]") && a.getClientRects().length), texto: a ? a.textContent.trim() : "", antes: !!(a && m && (a.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)), href: a ? a.getAttribute("href") : "" };
  });
  if (!r.ve || r.texto !== "Cantinho do urso · 12 moedas" || !r.antes || !/^moedas\.html/.test(r.href)) e.push("Comunidade: «Cantinho do urso · 12 moedas» acima de «Meu mérito» (" + JSON.stringify(r) + ")");
  await print(t, "comunidade-moedas");
  await t.contexto.close();
  var velho = await abrir("comunidades.html", { email: "registrado@exemplo.com", rotas: [[SO_MOEDAS, sem404]] });
  await velho.pagina.waitForTimeout(500);
  if (await velho.pagina.evaluate(visivel, "#link-moedas")) e.push("Comunidade: sem a rota, a linha das moedas some");
  await velho.contexto.close();
  var s503 = await abrir("comunidades.html", { email: "registrado@exemplo.com", rotas: [[SO_MOEDAS, sem503]] });
  await s503.pagina.waitForTimeout(500);
  if (await s503.pagina.evaluate(visivel, "#link-moedas")) e.push("Comunidade: com 503, a linha das moedas some");
  await s503.contexto.close();
  /* Fora do portão 18+: aparece também na vista da idade. */
  var idade = await abrir("comunidades.html", { email: "sem-idade@exemplo.com" });
  await idade.pagina.waitForSelector("#vista-idade:not([hidden])", { timeout: 6000 }).catch(function () {});
  await idade.pagina.waitForTimeout(400);
  var vi = await idade.pagina.evaluate(function () { var a = document.getElementById("link-moedas"); return !!(a && !a.closest("[hidden]") && a.closest("#vista-idade")); });
  if (!vi) e.push("Comunidade: sem confirmar 18+, a linha das moedas também aparece");
  await print(idade, "comunidade-moedas-sem-idade");
  await idade.contexto.close();
  return e;
};

/* A trilha do Hoje e da Missão usa a forma em uso; hoje e falta não mudam. */
function raiosDaTrilha() {
  function raio(sel) { var i = document.querySelector(sel); return i ? getComputedStyle(i).borderTopLeftRadius : ""; }
  return {
    attr: document.documentElement.getAttribute("data-forma"),
    feito: raio(".trilha30 .s-f:not(.e-hoje) i"),
    dificil: raio(".trilha30 .s-d:not(.e-hoje) i"),
    hoje: raio(".trilha30 .e-hoje i"),
    falta: raio(".trilha30 .s-x i")
  };
}
CASOS.trilha = async function (escuro) {
  var e = [];
  var email = "recuperacao@exemplo.com";
  var s = await login(email);
  await pedir("POST", "/api/coins/buy", { shape: "folha" }, s.token).catch(function () {});
  await pedir("POST", "/api/coins/use", { shape: "folha" }, s.token);
  var h = await abrir("hoje.html", { email: email, escuro: escuro });
  await h.pagina.waitForSelector(".trilha30 .s-f i", { timeout: 6000 }).catch(function () {});
  await h.pagina.waitForTimeout(400);
  var r = await h.pagina.evaluate(raiosDaTrilha);
  if (r.attr !== "folha" || r.feito !== "11px 2px" && r.feito !== "11px") e.push("Hoje: os dias cumpridos na forma Folha " + JSON.stringify(r));
  if (r.dificil && r.dificil !== r.feito) e.push("Hoje: o dia difícil também muda de forma " + JSON.stringify(r));
  if (!r.hoje || r.hoje === r.feito) e.push("Hoje: o dia de hoje não muda " + JSON.stringify(r));
  if (r.falta && r.falta === r.feito) e.push("Hoje: a falta não muda " + JSON.stringify(r));
  await print(h, "hoje-folha" + (escuro ? "-escuro" : ""));
  await h.contexto.close();
  var m = await abrir("missao.html", { email: email, escuro: escuro });
  await m.pagina.waitForSelector("#trilha-missao .s-f i", { timeout: 6000 }).catch(function () {});
  var rm = await m.pagina.evaluate(raiosDaTrilha);
  if (rm.attr !== "folha" || !/^11px/.test(rm.feito)) e.push("Missão: a trilha na forma Folha " + JSON.stringify(rm));
  await m.contexto.close();
  await pedir("POST", "/api/coins/buy", { shape: "costura" }, s.token).catch(function () {});
  await pedir("POST", "/api/coins/use", { shape: "costura" }, s.token);
  var cost = await abrir("hoje.html", { email: email, escuro: escuro });
  await cost.pagina.waitForTimeout(400);
  var rc = await cost.pagina.evaluate(function () {
    function ponto(sel) { var i = document.querySelector(sel); return i ? getComputedStyle(i, "::before").borderTopStyle : ""; }
    return [ponto(".trilha30 .s-f:not(.e-hoje) i"), ponto(".trilha30 .e-hoje i"), ponto(".trilha30 .s-x i")];
  });
  if (rc[0] !== "dashed" || rc[1] === "dashed" || rc[2] === "dashed") e.push("Hoje: o pesponto só nos dias cumpridos " + JSON.stringify(rc));
  await print(cost, "hoje-costura" + (escuro ? "-escuro" : ""));
  await cost.contexto.close();
  await pedir("POST", "/api/coins/use", { shape: "padrao" }, s.token);
  /* Sem internet: fica a última forma guardada neste aparelho. */
  var off = await abrir("hoje.html?rede=off", { email: email, local: { nexus_v2_forma: "arco" } });
  await off.pagina.waitForTimeout(400);
  var ro = await off.pagina.evaluate(raiosDaTrilha);
  if (ro.attr !== "arco") e.push("Hoje sem internet: mantém a última forma salva " + JSON.stringify(ro));
  if (off.pedidosMoedas.length) e.push("Hoje sem internet: não pede as moedas");
  await off.contexto.close();
  /* Sem a rota: volta ao padrão. */
  if (RAPIDO) return e;
  var velho = await abrir("hoje.html", { email: email, local: { nexus_v2_forma: "arco" }, rotas: [[SO_MOEDAS, sem404]] });
  await velho.pagina.waitForTimeout(500);
  var rv = await velho.pagina.evaluate(raiosDaTrilha);
  if (rv.attr) e.push("Hoje sem a rota: volta ao padrão " + JSON.stringify(rv));
  await velho.contexto.close();
  return e;
};

/* Registro de verdade: o Hoje diz «Você ganhou 1 moeda.» só com coins_earned 1. */
CASOS.ganho = async function () {
  var e = [];
  var email = "nao-registrado@exemplo.com";
  var t = await abrir("checkin.html", { email: email });
  await t.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.fill("#nota", "Li duas páginas antes do almoço");
  await t.pagina.click("#btn-registrar");
  await t.pagina.waitForURL(/hoje\.html/, { timeout: 8000 }).catch(function () {});
  await t.pagina.waitForTimeout(600);
  var aviso = await t.pagina.evaluate(textoDe, "#aviso-volta");
  if (aviso !== FRASES.ganhou) e.push("registro: o Hoje diz «Você ganhou 1 moeda.» (" + aviso + ") em " + t.pagina.url());
  await print(t, "hoje-ganhou");
  /* O mesmo registro aparece em Meus dados, com o dia e a hora. */
  var dados = await abrir("meus-dados.html", { email: email });
  await dados.pagina.waitForSelector("#linha-moedas-dias:not([hidden])", { timeout: 6000 }).catch(function () {});
  var dia = await dados.pagina.evaluate(textoDe, "#moedas-dias-lista");
  if (!/^\d\d\/\d\d\/\d{4}, 1 moeda, guardado em \d\d\/\d\d\/\d{4}, \d\d:\d\d$/.test(dia)) e.push("Meus dados: o registro que valeu moeda, com o dia e a hora (" + dia + ")");
  await dados.contexto.close();
  /* Recarregar não repete o aviso. */
  await t.pagina.reload({ waitUntil: "load" });
  await t.pagina.waitForTimeout(500);
  if (await t.pagina.evaluate(textoDe, "#aviso-volta") === FRASES.ganhou) e.push("registro: o aviso da moeda aparece uma vez só");
  await t.contexto.close();
  /* coins_earned 0 (ou sem o campo): nada. */
  var zero = await abrir("hoje.html", { email: email });
  var guardou = await zero.pagina.evaluate(function () {
    nexusGuardarMoedaGanha({ coins_earned: 0 });
    var a = sessionStorage.getItem("nexus_v2_moeda_ganha");
    nexusGuardarMoedaGanha({});
    var b = sessionStorage.getItem("nexus_v2_moeda_ganha");
    nexusGuardarMoedaGanha({ coins_earned: "1" });
    return [a, b, sessionStorage.getItem("nexus_v2_moeda_ganha")];
  });
  if (guardou.some(function (x) { return x; })) e.push("registro: sem coins_earned 1, nenhum aviso de moeda " + JSON.stringify(guardou));
  await zero.contexto.close();
  return e;
};

CASOS.meusDados = async function (escuro) {
  var e = [];
  var s = await login("academia@exemplo.com");
  await pedir("POST", "/api/coins/buy", { item: "gorro" }, s.token);
  await pedir("POST", "/api/coins/buy", { item: "caneca" }, s.token);
  await pedir("POST", "/api/coins/buy", { shape: "bolinha" }, s.token);
  await pedir("POST", "/api/coins/use", { item: "caneca" }, s.token);
  var t = await abrir("meus-dados.html", { email: "academia@exemplo.com", escuro: escuro });
  await t.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.waitForTimeout(300);
  var r = await t.pagina.evaluate(function () {
    var s = document.getElementById("secao-moedas");
    return { ve: !!(s && !s.hidden), saldo: (document.getElementById("moedas-saldo") || {}).textContent, forma: (document.getElementById("moedas-forma") || {}).textContent, itens: document.getElementById("moedas-itens").textContent, uso: document.getElementById("moedas-em-uso").textContent, trocas: Array.prototype.map.call(document.querySelectorAll("#moedas-trocas li"), function (x) { return x.textContent.replace(/\d\d\/\d\d\/\d{4}$/, "DATA"); }).join(" | ") };
  });
  if (!r.ve || !/^Saldo: \d+$/.test(r.saldo || "") || !/^Forma da trilha: (Padrão|Bolinha|Folha|Arco)$/.test(r.forma || "")) e.push("Meus dados: saldo e forma " + JSON.stringify(r));
  if (r.itens !== "Itens guardados: gorro e caneca" || r.uso !== "Em uso no Cantinho: caneca" || r.trocas !== "Forma Bolinha, 7 moedas, em DATA | Caneca, 4 moedas, em DATA | Gorro, 14 moedas, em DATA") e.push("Meus dados: itens guardados, em uso e as trocas como itens " + JSON.stringify(r));
  if (PASTA_PRINTS) {
    await t.pagina.evaluate(function () { document.getElementById("secao-moedas").scrollIntoView({ block: "start" }); });
    await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "meus-dados-moedas" + (escuro ? "-escuro" : "") + ".png") });
  }
  await t.contexto.close();
  /* Os registros que valeram moeda: fechados, na ordem do servidor. O que não tem
     dia ou hora de verdade não entra, e o que vier a mais nunca aparece. */
  var LEDGER = [{ kind: "dia", date: "2026-12-23", amount: 1, created_at: "2026-12-24T00:10:00Z" }, { kind: "item", item: "gorro", amount: -14, created_at: "2026-12-23T12:00:00Z" }, { kind: "dia", date: "2026-12-22", amount: 1, created_at: "2026-12-22T21:04:00Z", status: "MOTIVO", note: "MOTIVO" }, { kind: "dia", date: "<b>x</b>", amount: 1, created_at: "2026-12-21T21:04:00Z" }, { kind: "dia", date: "2026-12-20", amount: 1, created_at: null }];
  var dias = await abrir("meus-dados.html", { email: "academia@exemplo.com", escuro: escuro, rotas: [[/\/api\/coins\/ledger/, function (route) { return route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ entries: LEDGER, max: 1000 }) }); }]] });
  await dias.pagina.waitForSelector("#linha-moedas-dias:not([hidden])", { timeout: 6000 }).catch(function () {});
  var lista = function () { return { titulo: document.getElementById("moedas-dias-titulo").textContent, aberto: document.getElementById("moedas-dias").open, dias: Array.prototype.map.call(document.querySelectorAll("#moedas-dias-lista li"), function (x) { return x.textContent; }).join(" | "), alto: document.querySelector("#moedas-dias summary").offsetHeight, motivo: document.body.innerHTML.indexOf("MOTIVO") !== -1, trocas: document.querySelectorAll("#moedas-trocas li").length }; };
  var ld = await dias.pagina.evaluate(lista);
  if (ld.titulo !== "Registros que valeram moeda (2)" || ld.aberto || ld.alto < 44 || ld.motivo || ld.trocas !== 1 || ld.dias !== "23/12/2026, 1 moeda, guardado em 24/12/2026, 00:10 | 22/12/2026, 1 moeda, guardado em 22/12/2026, 21:04") e.push("Meus dados: os registros que valeram moeda " + JSON.stringify(ld));
  await dias.pagina.click("#moedas-dias summary");
  if (!(await dias.pagina.evaluate(lista)).aberto) e.push("Meus dados: a lista dos registros abre com um toque");
  if (PASTA_PRINTS) {
    await dias.pagina.evaluate(function () { document.getElementById("secao-moedas").scrollIntoView({ block: "start" }); });
    await dias.pagina.screenshot({ path: path.join(PASTA_PRINTS, "meus-dados-registros" + (escuro ? "-escuro" : "") + ".png") });
  }
  await dias.contexto.close();
  var antigo = await abrir("meus-dados.html", { email: "registrado@exemplo.com", rotas: [[SO_MOEDAS, function (route) { return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ balance: 3, in_use: "padrao", shapes: [] }) }); }]] });
  await antigo.pagina.waitForTimeout(300);
  if (await antigo.pagina.evaluate(function () { return document.getElementById("secao-moedas").hidden || !document.getElementById("linha-moedas-itens").hidden || !document.getElementById("linha-moedas-trocas").hidden || !document.getElementById("linha-moedas-dias").hidden; })) e.push("Meus dados, servidor antigo: só saldo e forma");
  await antigo.contexto.close();
  var velho = await abrir("meus-dados.html", { email: "registrado@exemplo.com", rotas: [[SO_MOEDAS, sem503]] });
  await velho.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  await velho.pagina.waitForTimeout(300);
  if (!(await velho.pagina.evaluate(function () { var s = document.getElementById("secao-moedas"); return !s || s.hidden; }))) e.push("Meus dados: sem as moedas no servidor, a seção some");
  await velho.contexto.close();
  return e;
};

/* A forma da trilha sai ao sair da conta e não passa para a próxima conta. */
CASOS.sair = async function () {
  var e = [];
  var t = await abrir("ajustes.html", { email: "solo@exemplo.com", local: { nexus_v2_forma: "folha" } });
  await t.pagina.click("#btn-pedir-saida");
  await t.pagina.click("#btn-sair");
  await t.pagina.waitForURL(/index\.html|\/nexus-v2\/(\?|$)/, { timeout: 6000 }).catch(function () {});
  await t.pagina.waitForSelector("#form-entrar", { timeout: 6000 }).catch(function () {});
  var depois = await t.pagina.evaluate(function () { return { forma: localStorage.getItem("nexus_v2_forma"), token: localStorage.getItem("nexus_v2_token") }; });
  if (depois.forma !== null || depois.token !== null) e.push("sair: a forma da trilha sai do aparelho " + JSON.stringify(depois));
  await t.pagina.fill("#entrar-email", "registrado@exemplo.com");
  await t.pagina.fill("#entrar-senha", "senha123");
  await t.pagina.click("#btn-entrar");
  await t.pagina.waitForURL(/hoje\.html|onboarding\.html/, { timeout: 8000 }).catch(function () {});
  await t.pagina.waitForTimeout(600);
  var outra = await t.pagina.evaluate(function () { return { attr: document.documentElement.getAttribute("data-forma"), forma: localStorage.getItem("nexus_v2_forma"), url: location.pathname }; });
  if (outra.attr === "folha" || outra.forma === "folha") e.push("sair: a outra conta não herda a forma " + JSON.stringify(outra));
  await t.contexto.close();
  return e;
};

CASOS.negados = async function () {
  var e = [];
  var t = await abrir("moedas.html", {});
  if (/moedas\.html$/.test(new URL(t.pagina.url()).pathname)) e.push("sem login: a tela das moedas não abre");
  if (t.pedidosMoedas.length) e.push("sem login: pediu as moedas");
  await t.contexto.close();
  var semToken = await pedir("GET", "/api/coins");
  if (semToken.status !== 401) e.push("mock: GET sem token 401 (" + semToken.status + ")");
  var a = await login("esperando@exemplo.com");
  var padrao = await pedir("POST", "/api/coins/buy", { shape: "padrao" }, a.token);
  if (padrao.status !== 400) e.push("mock: trocar Padrão é 400");
  var sem = await pedir("POST", "/api/coins/buy", { shape: "arco" }, a.token);
  if (sem.status !== 409 || sem.json.code !== "not_enough_coins") e.push("mock: sem saldo é 409");
  var naoMinha = await pedir("POST", "/api/coins/use", { shape: "folha" }, a.token);
  if (naoMinha.status !== 403) e.push("mock: usar forma não trocada é 403");
  var outra = await login("falta-1@exemplo.com");
  await pedir("POST", "/api/coins/buy", { shape: "bolinha", user_id: a.user && a.user.id }, outra.token);
  var saldoA = await pedir("GET", "/api/coins", undefined, a.token);
  if (saldoA.json.balance !== 8) e.push("mock: a troca de uma conta não mexe no saldo da outra (" + saldoA.json.balance + ")");
  return e;
};

var MUTANTES = [
  { nome: "sair deixa a forma no aparelho", arquivo: "api.js", de: '      if (chave && chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema" && chave !== "nexus_v2_animacoes" && chave !== "nexus_v2_urso_acenou") localStorage.removeItem(chave);', para: '      if (chave && chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema" && chave !== "nexus_v2_animacoes" && chave !== "nexus_v2_urso_acenou" && chave !== "nexus_v2_forma") localStorage.removeItem(chave);', casos: ["sair"] },
  { nome: "linha das moedas com servidor antigo", arquivo: "comunidades.js", de: "      if (!isFinite(saldo) || saldo < 0) return;", para: "      if (!isFinite(saldo)) saldo = 0;", casos: ["entrada"] },
  { nome: "linha das moedas atrás do portão 18+", arquivo: "comunidades.js", de: '    if (qual === "idade") document.getElementById("vista-idade").appendChild(linha);', para: "    if (false) {}", casos: ["entrada"] },
  { nome: "forma muda o dia de hoje", arquivo: "trilha.css", de: '[data-forma="folha"] .trilha30 .s-f:not(.e-hoje) i,', para: '[data-forma="folha"] .trilha30 .e-hoje i,\n[data-forma="folha"] .trilha30 .s-f i,', casos: ["trilha"] },
  { nome: "Missão não confere a forma", arquivo: "missao.js", de: "  if (window.NexusForma && !semRedeAgora()) NexusForma.conferir();", para: "", casos: ["trilha"] },
  { nome: "Hoje não confere a forma", arquivo: "hoje.js", de: "  if (window.NexusForma && !semRedeAgora()) NexusForma.conferir();", para: "", casos: ["trilha"] },
  { nome: "sem internet esquece a forma", arquivo: "forma-trilha.js", de: "  aplicar(guardada());", para: "", casos: ["trilha"] },
  { nome: "aviso da moeda com coins_earned 0", arquivo: "api.js", de: "    if (dados && dados.coins_earned === 1) sessionStorage", para: "    if (dados) sessionStorage", casos: ["ganho"] },
  { nome: "registro não guarda o ganho", arquivo: "checkin.js", de: "  if (resultado.ok) {\n    if (typeof nexusGuardarMoedaGanha === \"function\") nexusGuardarMoedaGanha(dados);\n    /* A nota", para: "  if (resultado.ok) {\n    /* A nota", casos: ["ganho"] },
  { nome: "Meus dados com servidor antigo", arquivo: "meus-dados.js", de: "  if (!isFinite(saldo) || saldo < 0) return;\n  secao.querySelectorAll", para: "  if (!isFinite(saldo)) saldo = 0;\n  secao.querySelectorAll", casos: ["meusDados"] },
  { nome: "Meus dados sem as trocas", arquivo: "meus-dados.js", de: "  carregarTrocas(M);\n", para: "", casos: ["meusDados"] },
  { nome: "Meus dados sem os registros que valeram moeda", arquivo: "meus-dados.js", de: "  pintarDiasDeMoeda(M, registros);\n", para: "", casos: ["meusDados"] },
  { nome: "registro sem hora aparece", arquivo: "meus-dados.js", de: "    if (!quando) return;\n    var li = document.createElement(\"li\");\n    li.textContent = M.preencher(M.TEXTOS.dadosDia", para: "    if (!dia) return;\n    var li = document.createElement(\"li\");\n    li.textContent = M.preencher(M.TEXTOS.dadosDia", casos: ["meusDados"] },
  { nome: "pesponto no dia de hoje", arquivo: "trilha.css", de: '[data-forma="costura"] .trilha30 .s-f:not(.e-hoje) i::before,', para: '[data-forma="costura"] .trilha30 i::before,', casos: ["trilha"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      var t0 = Date.now();
      erros = erros.concat(await CASOS[nomes[i]](escuro));
      if (process.env.NEXUS_TEMPO) console.log((mutacao ? mutacao.nome + " / " : "") + nomes[i], Date.now() - t0, "ms");
    } catch (erro) {
      erros.push(nomes[i] + ": " + erro.message.split("\n")[0]);
    }
  }
  return erros;
}

var reprovados = 0;
async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    falhas.push("Playwright não encontrado: a parte do navegador não rodou");
    return;
  }
  var servidor = await servirSite();
  var opcoesNav = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoesNav.executablePath = process.env.NEXUS_CHROME;
  navegador = await chromium.launch(opcoesNav);
  try {
    var so = process.env.NEXUS_CASOS ? process.env.NEXUS_CASOS.split(",") : null;
    if (so) {
      falhas = falhas.concat(await rodarCasos(so, false));
      return;
    }
    falhas = falhas.concat(await rodarCasos(Object.keys(CASOS), false));
    /* No escuro, as telas com print. */
    falhas = falhas.concat(await rodarCasos(["trilha", "meusDados"], true));
    if (falhas.length) return;
    var guarda = PASTA_PRINTS;
    PASTA_PRINTS = "";
    for (var m = 0; m < MUTANTES.length; m++) {
      mutacao = MUTANTES[m];
      mutacaoAplicada = false;
      RAPIDO = true;
      var erros = await rodarCasos(mutacao.casos, false);
      RAPIDO = false;
      if (!mutacaoAplicada) falhas.push("mutante «" + mutacao.nome + "»: trecho não achado em " + mutacao.arquivo);
      else if (!erros.length) falhas.push("mutante «" + mutacao.nome + "» passou");
      else reprovados += 1;
    }
    mutacao = null;
    PASTA_PRINTS = guarda;
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
/* Saldos iniciais das contas de teste (nenhuma é pessoa real). */
var SALDOS = { "gravou-1@exemplo.com": 12, "gravou-2@exemplo.com": 12, "gravou-3@exemplo.com": 12, "gravou-4@exemplo.com": 12, "gravou-5@exemplo.com": 12, "recuperacao@exemplo.com": 40, "registrado@exemplo.com": 12, "solo@exemplo.com": 1, "estudo@exemplo.com": 6, "duo@exemplo.com": 12, "academia@exemplo.com": 40, "duo-sem@exemplo.com": 10, "esperando@exemplo.com": 8, "falta-1@exemplo.com": 9, "sem-idade@exemplo.com": 3 };
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA), NEXUS_MOCK_MOEDAS: JSON.stringify(SALDOS) }),
  stdio: "ignore"
});
esperarMock(50).then(function () { return casosDoNavegador(); }).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: moedas (linha da Comunidade fora do portão 18+, trilha na forma em uso sem mudar hoje, ganho só com coins_earned 1, forma sai ao sair da conta, Meus dados com itens e trocas, negados), " + reprovados + " mutantes reprovados, claro e escuro");
});
