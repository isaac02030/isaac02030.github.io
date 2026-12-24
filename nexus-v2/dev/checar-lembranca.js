/* Lembrança do Dia 30 (spec da Clara e reunião 19, seção 2; decisão do Isaac de 23/12).
   A pessoa entra pela tela de login de verdade, com o mock-api.js, e a sessão dos
   casos é só o que o login guardou (sem id posto à mão). As missões são simuladas
   aqui (page.route). Site e mock saem em portas livres sorteadas.
   1. Leitura: lembranca.js não pede rede, não guarda nada e não usa biblioteca.
   2. Navegador: o que é desenhado (cada fillText), o PNG, o nome do arquivo e o
      texto alternativo; a caixa desligada e não lembrada; salvar, compartilhar,
      cancelar e erro; 0, 1 e muitas faltas; sem internet; ⚠️ a ajuda primeiro.
   3. Quem chega: ?missao=ID só para missão da própria pessoa e terminada; ID
      alheio, inválido, em curso ou abandonado volta ao Hoje; Minhas missões.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda as telas e os PNG gerados (dados fictícios).
   Rode na raiz do repositório: node nexus-v2/dev/checar-lembranca.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA = argPrints !== -1 ? process.argv[argPrints + 1] : "";
var SITE = "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}
function semComentarios(js) {
  return js.replace(/\/\*[\s\S]*?\*\//g, "");
}

/* ---------- 1. Leitura ---------- */
var js = semComentarios(ler("lembranca.js"));
quer(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|importScripts|import\(|NexusApi|https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(js), "lembranca.js: não pode ter pedido de rede");
quer(!/localStorage|sessionStorage|indexedDB|caches\b|document\.cookie/.test(js), "lembranca.js: não pode guardar nada");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(js), "lembranca.js: texto só por textContent");
quer(!/createLinearGradient|createRadialGradient|shadowBlur|shadowColor|\.filter\b\s*=/.test(js), "a imagem não tem brilho nem degradê");
quer(!/dificil|difícil|falta|livre\(|note|minimum|partner|why_/i.test(js), "lembranca.js: nome de campo que nunca pode entrar");
var CONTENTE = (ler("urso.js").match(/contente: \{\s*degrade[^\n]*\n\s*desenho: '(<svg.*?<\/svg>)'/) || [])[1] || "";
quer(CONTENTE && ler("lembranca.js").indexOf("var URSO = '" + CONTENTE + "';") !== -1, "o urso da lembrança não é, letra por letra, o contente de urso.js");
quer(ler("sw.js").indexOf('"./lembranca.js"') !== -1, "sw.js: falta lembranca.js para abrir sem internet");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v116"') !== -1, "o cache não está em nexus-v2-v116");
var htmlDia = ler("dia-30.html");
quer(htmlDia.indexOf('id="link-ajuda"') < htmlDia.indexOf('id="lembranca"'), "⚠️ a ajuda vem antes da lembrança");
quer(htmlDia.indexOf('id="ritmo"') < htmlDia.indexOf('id="lembranca"') && htmlDia.indexOf('id="lembranca"') < htmlDia.indexOf('id="link-outra-missao"'), "a lembrança fica depois da frase final e antes de «Começar outra missão»");
quer(!/<input[^>]*id="lembranca-com-nome"[^>]*checked/.test(htmlDia), "a caixa do nome começa desligada");

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var MS_DIA = 24 * 60 * 60 * 1000;
/* Preenchidos por entrar(): o que o mock diz da conta, e o que o login guardou. */
var EU = {};
var SESSAO = {};
/* Tudo o que nunca pode aparecer, com palavras fáceis de achar. */
var SEGREDOS = ["PORQUESECRETO", "MINIMOSECRETO", "NOTASECRETA", "PLANOSECRETO", "JANELASECRETA", "CONTEXTOSECRETO", "par_teste"];

function faixa(n, menos) {
  var lista = [];
  for (var d = 1; d <= n; d++) if ((menos || []).indexOf(d) === -1) lista.push(d);
  return lista;
}
/* Datas fixas: «hoje» do servidor é 13 de janeiro de 2027. */
function missao(campos) {
  var dia = campos.day || 31;
  var hoje = Date.UTC(2027, 0, 13);
  return Object.assign({
    id: 7, user_id: EU.id, partner_id: null, title: "Ler dez páginas", category: "aprendizagem",
    description: "CONTEXTOSECRETO", context: "CONTEXTOSECRETO", daily_minimum: "MINIMOSECRETO", commitment_window: "JANELASECRETA",
    why_it_matters: "PORQUESECRETO", fallback_plan: "PLANOSECRETO", mode: "solo", duration_days: 30, status: "completed",
    started_at: new Date(hoje - (dia - 1) * MS_DIA + 12 * 60 * 60 * 1000).toISOString(),
    user_name: EU.username, partner_name: null, mission_weekdays: null, day: dia, local_date: "2027-01-13"
  }, campos);
}
function registros(dias, dificeis, nota) {
  return dias.map(function (d) {
    return { day: d, completed: true, difficult: (dificeis || []).indexOf(d) !== -1, note: nota ? "NOTASECRETA" : null };
  });
}
/* Um caso: { missoes, feitos: { id: [registros] }, forma, lista (opcional) }. */
function simples(campos, dias, dificeis) {
  var m = missao(campos || {});
  var feitos = {};
  feitos[m.id] = registros(dias || faixa(30, [8, 16, 24, 27]), dificeis, true);
  return { missoes: [m], feitos: feitos };
}

/* O mutante de cada rodada, para as rodadas poderem correr em paralelo. */
var rodada = new (require("async_hooks").AsyncLocalStorage)();
function servir() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) { res.writeHead(404); return res.end(); }
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (pronto) {
    servidor.listen(0, "127.0.0.1", function () {
      SITE = "http://127.0.0.1:" + servidor.address().port + "/nexus-v2/";
      pronto(servidor);
    });
  });
}

function acharPlaywright() {
  var tentativas = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < tentativas.length; i++) {
    try { return require(tentativas[i]).chromium; } catch (e) {}
  }
  return null;
}

var navegador = null;

var mock = null;
function portaLivre() {
  return new Promise(function (pronto) {
    var s = http.createServer().listen(0, "127.0.0.1", function () {
      var porta = s.address().port;
      s.close(function () { pronto(porta); });
    });
  });
}
async function entrar() {
  var porta = await portaLivre();
  mock = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(porta) }), stdio: "ignore" });
  for (var n = 0; n < 100; n++) {
    if (await fetch("http://127.0.0.1:" + porta + "/api/notifications/vapid-key").then(function () { return true; }, function () { return false; })) break;
    await new Promise(function (r) { setTimeout(r, 100); });
  }
  var contexto = await navegador.newContext({ serviceWorkers: "block" });
  await contexto.route("http://localhost:3000/**", async function (route) {
    try { await route.fulfill({ response: await route.fetch({ url: route.request().url().replace("localhost:3000", "127.0.0.1:" + porta) }) }); } catch (e) { await route.abort().catch(function () {}); }
  });
  var pagina = await contexto.newPage();
  await pagina.goto(SITE + "index.html#entrar");
  await pagina.fill("#entrar-email", "duas@exemplo.com");
  await pagina.fill("#entrar-senha", "senha123");
  await pagina.click("#btn-entrar");
  await pagina.waitForURL(/hoje|onboarding/, { timeout: 15000 });
  SESSAO = await pagina.evaluate(function () { return { nexus_v2_token: localStorage.getItem("nexus_v2_token"), nexus_v2_user: localStorage.getItem("nexus_v2_user") }; });
  await contexto.close();
  /* O id vem do mock por outro caminho, não do cartão que o site lê. */
  EU = (await (await fetch("http://127.0.0.1:" + porta + "/api/users/me", { headers: { Authorization: "Bearer " + SESSAO.nexus_v2_token } })).json()).user;
  SEGREDOS.push(EU.username);
  quer(Number.isInteger(EU.id) && EU.id !== 99, "o mock não disse o id da conta de teste");
  quer(Object.keys(JSON.parse(SESSAO.nexus_v2_user)).sort().join() === "email,username", "o login guardou outra coisa: " + SESSAO.nexus_v2_user);
}

/* opcoes: { escuro, largura, altura, escala, caso, semApi, sessao, local, preparo } */
async function abrir(tela, opcoes) {
  var caso = opcoes.caso;
  var contexto = await navegador.newContext({ viewport: { width: opcoes.largura || 390, height: opcoes.altura || 844 }, deviceScaleFactor: opcoes.escala || 1, locale: "pt-BR", timezoneId: "Europe/Lisbon", serviceWorkers: "block", acceptDownloads: true });
  contexto.setDefaultTimeout(6000);
  await contexto.addInitScript(function (d) {
    try {
      if (!sessionStorage.getItem("__ini")) {
        Object.keys(d.login).forEach(function (k) { localStorage.setItem(k, d.login[k]); });
        Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
        Object.keys(d.sessao).forEach(function (k) { sessionStorage.setItem(k, d.sessao[k]); });
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
    /* Anota tudo o que é escrito em qualquer canvas. */
    window.__escritos = [];
    var antes = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (texto) {
      window.__escritos.push(String(texto));
      return antes.apply(this, arguments);
    };
  }, { login: SESSAO, local: opcoes.local || {}, sessao: opcoes.sessao || {} });
  if (opcoes.preparo) await contexto.addInitScript(opcoes.preparo);
  var mutante = rodada.getStore();
  if (mutante) {
    await contexto.route("**/nexus-v2/" + mutante.arquivo, function (route) {
      return route.fulfill({ contentType: TIPOS[path.extname(mutante.arquivo)], body: ler(mutante.arquivo).replace(mutante.de, function () { return mutante.para; }) });
    });
  }
  var pedidos = [];
  var rede = { fora: opcoes.semApi === true };
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = new URL(route.request().url());
    pedidos.push(url.pathname);
    if (caso.demora && /coins/.test(url.pathname)) await new Promise(function (r) { setTimeout(r, caso.demora); });
    if (rede.fora) return route.abort("internetdisconnected");
    function dar(status, corpo) {
      return route.fulfill({ status: status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, body: JSON.stringify(corpo) });
    }
    if (route.request().method() === "OPTIONS") return dar(200, {});
    if (caso.erroApi) return dar(500, { error: "Erro." });
    if (url.pathname === "/api/missions") return dar(200, caso.lista || caso.missoes);
    if (url.pathname === "/api/coins") return dar(200, { in_use: caso.forma || "padrao" });
    var uma = url.pathname.match(/^\/api\/(missions|checkins)\/(\d+)$/);
    var achada = uma && caso.missoes.filter(function (m) { return String(m.id) === uma[2]; })[0];
    if (achada && uma[1] === "missions") return dar(200, Object.assign({}, achada, caso.detalhe || {}, caso.ajuda ? { crisis: true, crisis_level: "high" } : {}));
    if (achada) {
      /* Como no servidor: quem nunca registrou não aparece no progresso. */
      var progresso = {};
      if ((caso.feitos[achada.id] || []).length) progresso[EU.id] = { username: EU.username, checkins: caso.feitos[achada.id] };
      if (achada.partner_name || caso.exPar) progresso["99"] = { username: "par_teste", checkins: registros(faixa(30), [], true) };
      return dar(200, { progress: progresso, day: achada.day, local_date: achada.local_date });
    }
    if (/\/streak$/.test(url.pathname)) return dar(200, { my_streak: 1, today_done: false, recovery_needed: false, missed_yesterday: false, missed_days: 0, recovered: false });
    return dar(404, { error: "Não encontrado." });
  });
  var pagina = await contexto.newPage();
  var erros = [];
  var saidas = [];
  pagina.on("request", function (p) { if (/^(https?|wss?):/.test(p.url())) saidas.push(p.url()); });
  pagina.on("pageerror", function (e) { erros.push(e.message); });
  await pagina.goto(SITE + tela + (tela.indexOf("?") === -1 ? "?" : "&") + "tema=" + (opcoes.escuro ? "escuro" : "claro"), { waitUntil: "load" });
  await pagina.waitForLoadState("networkidle").catch(function () {});
  return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos, saidas: saidas, rede: rede };
}

function pronta(t) {
  return t.pagina.waitForSelector("#btn-lembranca-salvar:not([disabled])").then(function () { return true; }, function () { return false; });
}
function estado(t) {
  return t.pagina.evaluate(function () {
    function ve(id) { var e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }
    var img = document.querySelector("#lembranca-previa img");
    return {
      url: location.pathname.replace(/^.*\//, "") + location.search, bloco: ve("lembranca"), caixa: ve("lembranca-caixa"), ligada: document.getElementById("lembranca-com-nome") ? document.getElementById("lembranca-com-nome").checked : null,
      alt: img ? img.alt : "", largura: img ? img.naturalWidth : 0, altura: img ? img.naturalHeight : 0,
      salvar: ve("btn-lembranca-salvar"), compartilhar: ve("btn-lembranca-compartilhar"), tentar: ve("btn-lembranca-tentar"),
      aviso: document.getElementById("lembranca-aviso") ? document.getElementById("lembranca-aviso").textContent : "", escritos: window.__escritos.slice(), titulo: (document.getElementById("titulo") || {}).textContent
    };
  });
}
/* A impressão dos pontos da imagem: duas imagens iguais dão o mesmo texto. */
function impressao(t) {
  return t.pagina.evaluate(async function () {
    var img = document.querySelector("#lembranca-previa img");
    var dados = await (await fetch(img.src)).arrayBuffer();
    var soma = await crypto.subtle.digest("SHA-256", dados);
    return Array.from(new Uint8Array(soma)).map(function (b) { return b.toString(16); }).join("-");
  });
}
async function guardarTela(t, nome, alvo) {
  if (!PASTA || rodada.getStore()) return;
  if (alvo) await t.pagina.evaluate(function (id) { document.getElementById(id).scrollIntoView({ block: "start" }); window.scrollBy(0, -16); }, alvo);
  else await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  await t.pagina.screenshot({ path: path.join(PASTA, nome + ".png") });
}
async function baixar(t) {
  var espera = t.pagina.waitForEvent("download");
  await t.pagina.click("#btn-lembranca-salvar");
  var d = await espera;
  return { nome: d.suggestedFilename(), dados: fs.readFileSync(await d.path()) };
}
function vazou(texto) {
  return SEGREDOS.filter(function (s) { return String(texto).indexOf(s) !== -1; });
}

var CASOS = {};

/* O caso comum, nos dois temas, com tudo o que é proibido presente nos dados. */
CASOS.comum = async function () {
  var e = [];
  for (var escuro of [false, true]) {
    var r = escuro ? "escuro: " : "claro: ";
    var t = await abrir("dia-30.html", { caso: simples({ mode: "parceiro", partner_id: 99, partner_name: "par_teste" }, null, [2, 5]), escuro: escuro });
    if (!await pronta(t)) { e.push(r + "a imagem não ficou pronta"); await t.contexto.close(); continue; }
    var i = await estado(t);
    if (i.escritos.join("|") !== "30 dias|14 dez. 2026 a 12 jan. 2027|Nexus|26 dias registrados") e.push(r + "textos da imagem: " + i.escritos.join("|"));
    if (i.alt !== "Lembrança: 30 dias, 26 registrados") e.push(r + "texto alternativo: " + i.alt);
    if (i.largura !== 1080 || i.altura !== 1350) e.push(r + "imagem com " + i.largura + "x" + i.altura);
    if (i.ligada !== false || !i.caixa) e.push(r + "a caixa do nome não está à vista e desligada");
    if (i.aviso) e.push(r + "aviso sobrando: " + i.aviso);
    if (t.erros.length) e.push(r + "erro na página: " + t.erros[0]);
    await guardarTela(t, "tela-" + (escuro ? "escuro" : "claro"), "lembranca");
    /* Ligar, salvar: nenhum pedido sai e nada fica guardado. */
    var antes = await t.pagina.evaluate(function () { return JSON.stringify([Object.assign({}, localStorage), Object.assign({}, sessionStorage)]); });
    var redeAntes = t.saidas.length;
    var d = await baixar(t);
    if (d.nome !== "nexus-30-dias.png") e.push(r + "nome do arquivo: " + d.nome);
    if (d.dados.slice(1, 4).toString() !== "PNG" || d.dados.readUInt32BE(16) !== 1080 || d.dados.readUInt32BE(20) !== 1350) e.push(r + "o arquivo não é um PNG de 1080x1350");
    if (vazou(d.dados.toString("latin1")).length || d.dados.toString("latin1").indexOf("Ler dez") !== -1) e.push(r + "texto da pessoa dentro do arquivo");
    if ((await estado(t)).aviso !== "Imagem baixada.") e.push(r + "falta «Imagem baixada.»");
    if (PASTA && !rodada.getStore()) fs.writeFileSync(path.join(PASTA, "imagem-" + (escuro ? "escuro" : "claro") + ".png"), d.dados);
    await t.pagina.click("#lembranca-caixa");
    await t.pagina.waitForSelector("#lembranca-previa img[alt*='Ler dez']").catch(function () { e.push(r + "ligar a caixa não pôs o nome"); });
    await t.pagina.click("#lembranca-caixa");
    await t.pagina.waitForSelector("#lembranca-previa img:not([alt*='Ler dez'])").catch(function () { e.push(r + "desligar a caixa não tirou o nome"); });
    if (t.saidas.length !== redeAntes) e.push(r + "a lembrança fez pedido de rede: " + t.saidas.slice(redeAntes).join(", "));
    var depois = await t.pagina.evaluate(function () { return JSON.stringify([Object.assign({}, localStorage), Object.assign({}, sessionStorage)]); });
    if (depois !== antes) e.push(r + "a lembrança guardou algo no aparelho");
    if (/Ler dez/.test(depois) || vazou(depois.split(EU.email).join("").split(SESSAO.nexus_v2_token).join("")).filter(function (s) { return s !== EU.username; }).length) e.push(r + "nome da missão ou texto da pessoa no aparelho");
    var fim = await estado(t);
    if (vazou(fim.escritos.join("|") + fim.alt).length) e.push(r + "nunca pode entrar: " + vazou(fim.escritos.join("|") + fim.alt).join(", "));
    await t.contexto.close();
  }
  return e;
};

/* Prova negada: a imagem não muda com dia difícil, nota, porquê, par nem com o
   motivo do dia sem registro (falta ou dia livre). Ponto por ponto igual. */
CASOS.igual = async function () {
  var e = [];
  var dias = faixa(30, [8, 16, 24, 27]);
  var casos = {
    base: simples({}, dias),
    "dias difíceis": simples({}, dias, [2, 5, 9, 11]),
    "dias livres": simples({ mission_weekdays: [1, 2, 3, 4, 5] }, dias),
    "com par": simples({ mode: "rival", partner_id: 99, partner_name: "par_teste", why_it_matters: "outro", daily_minimum: "outro" }, dias)
  };
  var primeira = "";
  for (var nome of Object.keys(casos)) {
    var t = await abrir("dia-30.html", { caso: casos[nome] });
    if (!await pronta(t)) { e.push(nome + ": a imagem não ficou pronta"); await t.contexto.close(); continue; }
    var s = await impressao(t);
    if (!primeira) primeira = s;
    else if (s !== primeira) e.push("a imagem muda com: " + nome);
    await t.contexto.close();
  }
  return e;
};

/* O nome: só com a caixa, até 3 linhas, e nunca lembrado. */
CASOS.nome = async function () {
  var e = [];
  var longo = "Estudar inglês todas as manhãs antes do trabalho com o livro novo e escrever um resumo curto de cada capítulo para rever no domingo com calma e sem pressa";
  var t = await abrir("dia-30.html", { caso: simples({ title: longo }) });
  await pronta(t);
  await t.pagina.click("#lembranca-caixa");
  await t.pagina.waitForSelector("#lembranca-previa img[alt*='Missão: Estudar']").catch(function () { e.push("o texto alternativo não leva o nome ligado"); });
  var i = await estado(t);
  var desde = i.escritos.lastIndexOf("30 dias");
  var linhas = i.escritos.slice(desde + 1, i.escritos.indexOf("14 dez. 2026 a 12 jan. 2027", desde));
  if (linhas.length !== 3 || !/…$/.test(linhas[2])) e.push("nome longo: " + linhas.length + " linhas, fim «" + linhas[linhas.length - 1] + "»");
  await guardarTela(t, "tela-nome-longo", "lembranca");
  var d = await baixar(t);
  if (d.nome !== "nexus-30-dias.png") e.push("o nome da missão foi para o arquivo: " + d.nome);
  if (PASTA && !rodada.getStore()) fs.writeFileSync(path.join(PASTA, "imagem-nome-longo.png"), d.dados);
  await t.pagina.reload({ waitUntil: "networkidle" });
  await pronta(t);
  i = await estado(t);
  if (i.ligada !== false || i.alt.indexOf("Estudar") !== -1 || i.escritos.join("|").indexOf("Estudar") !== -1) e.push("a caixa ligada foi lembrada");
  await t.contexto.close();
  /* Uma palavra só, sem espaço, não sai da imagem. */
  var p = await abrir("dia-30.html", { caso: simples({ title: "a".repeat(200) }) });
  await pronta(p);
  await p.pagina.click("#lembranca-caixa");
  await p.pagina.waitForSelector("#lembranca-previa img[alt*='aaa']").catch(function () { e.push("palavra longa: sem imagem"); });
  var l = await p.pagina.evaluate(function () {
    var c = document.createElement("canvas").getContext("2d");
    c.font = "600 48px Figtree, system-ui, sans-serif";
    return Math.max.apply(null, window.__escritos.filter(function (x) { return /^a+…?$/.test(x); }).map(function (x) { return c.measureText(x).width; }));
  });
  if (!(l > 0 && l <= 888)) e.push("palavra longa: linha com " + l + " px");
  await p.contexto.close();
  return e;
};

/* 0 e 1 registro, muitas faltas, 7 dias, data sem confiança e a forma em uso. */
CASOS.quantidades = async function () {
  var e = [];
  var zero = await abrir("dia-30.html", { caso: simples({}, []) });
  await zero.pagina.waitForTimeout(300);
  var z = await estado(zero);
  if (z.titulo !== "Os 30 dias chegaram ao fim") e.push("sem registro: o Dia 30 não abriu");
  if (z.bloco || z.escritos.length) e.push("sem registro: a lembrança apareceu");
  await zero.contexto.close();
  var lista = [
    { nome: "um", caso: simples({}, [4]), quer: "1 dia registrado", alt: "Lembrança: 30 dias, 1 registrado" },
    { nome: "muitas-faltas", caso: simples({}, [1, 2, 3, 9, 20]), quer: "5 dias registrados", alt: "Lembrança: 30 dias, 5 registrados" },
    { nome: "7-dias", caso: simples({ duration_days: 7, day: 8 }, faixa(7, [3])), quer: "6 dias registrados", alt: "Lembrança: 7 dias, 6 registrados", arquivo: "nexus-7-dias.png" },
    { nome: "forma-folha", caso: Object.assign(simples(), { forma: "folha" }), local: { nexus_v2_forma: "folha" }, quer: "26 dias registrados", alt: "Lembrança: 30 dias, 26 registrados" },
    { nome: "forma-costura", caso: Object.assign(simples(), { forma: "costura" }), local: { nexus_v2_forma: "costura" }, quer: "26 dias registrados", alt: "Lembrança: 30 dias, 26 registrados" },
    { nome: "forma-costura-escuro", escuro: true, caso: Object.assign(simples(), { forma: "costura" }), local: { nexus_v2_forma: "costura" }, quer: "26 dias registrados", alt: "Lembrança: 30 dias, 26 registrados" }
  ];
  var vistas = {};
  for (var c of lista) {
    var t = await abrir("dia-30.html", { caso: c.caso, local: c.local, escuro: c.escuro });
    if (!await pronta(t)) e.push(c.nome + ": sem imagem");
    var i = await estado(t);
    if (i.escritos.indexOf(c.quer) === -1 || i.alt !== c.alt) e.push(c.nome + ": " + i.escritos.join("|") + " / " + i.alt);
    if (i.escritos.length !== 4) e.push(c.nome + ": frase a mais na imagem (" + i.escritos.join("|") + ")");
    if (c.nome !== "7-dias" && c.nome.indexOf("forma-") !== 0) await guardarTela(t, "tela-" + (c.nome === "um" ? "1-registro" : c.nome), "lembranca");
    var d = await baixar(t);
    vistas[c.nome] = d.dados.toString("base64");
    if (d.nome !== (c.arquivo || "nexus-30-dias.png")) e.push(c.nome + ": arquivo " + d.nome);
    if (PASTA && !rodada.getStore()) fs.writeFileSync(path.join(PASTA, "imagem-" + c.nome + ".png"), d.dados);
    await t.contexto.close();
  }
  var comum = await abrir("dia-30.html", { caso: simples() });
  await pronta(comum);
  if ((await baixar(comum)).dados.toString("base64") === vistas["forma-folha"]) e.push("a forma em uso não chegou à imagem");
  if ((await baixar(comum)).dados.toString("base64") === vistas["forma-costura"]) e.push("a Costura saiu como a forma padrão");
  await comum.contexto.close();
  /* A forma muda com a resposta do servidor: a imagem acompanha. */
  var tardia = await abrir("dia-30.html", { caso: Object.assign(simples(), { forma: "folha", demora: 900 }) });
  await pronta(tardia);
  await tardia.pagina.waitForTimeout(1000);
  await pronta(tardia);
  if ((await baixar(tardia)).dados.toString("base64") !== vistas["forma-folha"]) e.push("a forma conferida depois não chegou à imagem");
  await tardia.contexto.close();
  /* Data que não bate: some, e o resto fica. */
  for (var campos of [{ started_at: "2026-10-01T12:00:00Z" }, { local_date: null }, { started_at: null }]) {
    var s = await abrir("dia-30.html", { caso: simples(campos) });
    await pronta(s);
    var x = (await estado(s)).escritos.join("|");
    if (x !== "30 dias|Nexus|26 dias registrados") e.push("data sem confiança " + JSON.stringify(campos) + ": " + x);
    await s.contexto.close();
  }
  return e;
};

/* O urso: o mesmo desenho de urso.js, posto lado a lado com o SVG do navegador. */
CASOS.urso = async function () {
  var e = [];
  var t = await abrir("dia-30.html", { caso: simples() });
  await pronta(t);
  var r = await t.pagina.evaluate(async function (contente) {
    var img = document.querySelector("#lembranca-previa img");
    await img.decode();
    var a = document.createElement("canvas");
    a.width = 1080; a.height = 1350;
    var ca = a.getContext("2d");
    ca.drawImage(img, 0, 0);
    /* Onde está o urso: as linhas com verde entre a data e a trilha. */
    var svg = contente.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1120" ').replace('overflow="visible"', 'overflow="hidden"').replace(/currentColor/g, "#0B5F52").replace(/var\(--bg,#000\)/g, "#EEF1EC");
    var ref = new Image();
    ref.src = "data:image/svg+xml," + encodeURIComponent(svg);
    await ref.decode();
    var livreTopo = 196 + 68 + 44;
    var topoTrilha = 1350 - 168 - 54 - 52 - (3 * 60 + 2 * 26);
    var alt = Math.min(topoTrilha - 56 - livreTopo, 440);
    var y = livreTopo + (topoTrilha - 56 - livreTopo - alt) / 2;
    var w = alt * 200 / 224;
    var b = document.createElement("canvas");
    b.width = 1080; b.height = 1350;
    var cb = b.getContext("2d");
    cb.fillStyle = "#EEF1EC";
    cb.fillRect(0, 0, 1080, 1350);
    cb.drawImage(ref, 540 - w / 2, y, w, alt);
    var x0 = Math.round(540 - w / 2), y0 = Math.round(y);
    var da = ca.getImageData(x0, y0, Math.round(w), Math.round(alt)).data;
    var db = cb.getImageData(x0, y0, Math.round(w), Math.round(alt)).data;
    var fora = 0, cheios = 0;
    for (var i = 0; i < da.length; i += 4) {
      if (Math.abs(da[i] - db[i]) > 90) fora += 1;
      if (db[i] < 100) cheios += 1;
    }
    return { fora: fora, cheios: cheios };
  }, CONTENTE);
  if (r.cheios < 5000 || r.fora > r.cheios * 0.01) e.push("o urso da imagem não é o contente do Isaac: " + JSON.stringify(r));
  await t.contexto.close();
  return e;
};

/* Compartilhar: só o arquivo; cancelar não é erro; recusa tem saída. */
CASOS.compartilhar = async function () {
  var e = [];
  var preparo = function () {
    navigator.canShare = function (d) { return !!d && Array.isArray(d.files) && window.__aceita !== false; };
    navigator.share = function (d) {
      window.__dado = { chaves: Object.keys(d).join(), nome: d.files[0].name, tipo: d.files[0].type, n: d.files.length };
      return window.__falha ? Promise.reject(new DOMException("x", window.__falha)) : Promise.resolve();
    };
  };
  var t = await abrir("dia-30.html", { caso: simples(), preparo: preparo });
  await pronta(t);
  if (!(await estado(t)).compartilhar) e.push("o aparelho aceita e «Compartilhar» não aparece");
  await guardarTela(t, "tela-compartilhar", "lembranca-botoes");
  await t.pagina.click("#btn-lembranca-compartilhar");
  var dado = JSON.stringify(await t.pagina.evaluate(function () { return window.__dado; }));
  if (dado !== JSON.stringify({ chaves: "files", nome: "nexus-30-dias.png", tipo: "image/png", n: 1 })) e.push("foi mais do que o arquivo: " + dado);
  for (var par of [["AbortError", ""], ["NotAllowedError", "Não deu para compartilhar. Use Salvar imagem."]]) {
    await t.pagina.evaluate(function (n) { window.__falha = n; }, par[0]);
    await t.pagina.click("#btn-lembranca-compartilhar");
    await t.pagina.waitForTimeout(100);
    var a = (await estado(t)).aviso;
    if (a !== par[1]) e.push(par[0] + ": aviso «" + a + "»");
  }
  await t.contexto.close();
  var sem = await abrir("dia-30.html", { caso: simples(), preparo: function () { navigator.share = function () {}; navigator.canShare = function () { return false; }; } });
  await pronta(sem);
  var s = await estado(sem);
  if (s.compartilhar || !s.salvar) e.push("sem canShare, só «Salvar imagem» pode aparecer");
  await sem.contexto.close();
  return e;
};

/* O canvas falha: diz o que houve, sem botão morto, e tenta de novo. */
CASOS.erro = async function () {
  var e = [];
  var t = await abrir("dia-30.html", { caso: simples(), preparo: function () {
    var antes = HTMLCanvasElement.prototype.toDataURL;
    window.__quebrado = true;
    HTMLCanvasElement.prototype.toDataURL = function () { return window.__quebrado ? "data:," : antes.apply(this, arguments); };
  } });
  await t.pagina.waitForSelector("#btn-lembranca-tentar:not([hidden])").catch(function () {});
  var i = await estado(t);
  if (i.aviso !== "Não deu para criar a imagem." || !i.tentar || i.salvar || i.compartilhar || i.alt) e.push("erro: " + JSON.stringify(i));
  if (!/chegaram ao fim/.test(i.titulo)) e.push("o erro da imagem não pode derrubar a tela");
  await guardarTela(t, "tela-erro", "lembranca");
  await t.pagina.evaluate(function () { window.__quebrado = false; });
  await t.pagina.click("#btn-lembranca-tentar");
  if (!await pronta(t)) e.push("«Tentar de novo» não criou a imagem");
  if (await t.pagina.evaluate(function () { return document.activeElement.id; }) !== "btn-lembranca-salvar") e.push("depois de tentar de novo, o foco se perdeu");
  await t.contexto.close();
  return e;
};

/* Sem internet: usa a cópia do Dia 30. Sem nome guardado, a caixa sai. */
CASOS.semRede = async function () {
  var e = [];
  var t = await abrir("dia-30.html", { caso: simples() });
  await pronta(t);
  t.rede.fora = true;
  await t.pagina.reload({ waitUntil: "networkidle" });
  if (!await pronta(t)) e.push("sem internet: sem imagem");
  var i = await estado(t);
  if (i.escritos.join("|") !== "30 dias|Nexus|26 dias registrados") e.push("sem internet: " + i.escritos.join("|"));
  if (i.caixa) e.push("sem internet: a caixa do nome não tem nome para mostrar");
  await guardarTela(t, "tela-sem-internet", "lembranca");
  await t.contexto.close();
  return e;
};

/* 320 px e 200%: alvos de 44 px, botões empilhados e nada sai da tela. */
CASOS.acesso = async function () {
  var e = [];
  var aceita = function () { navigator.share = function () { return Promise.resolve(); }; navigator.canShare = function () { return true; }; };
  for (var m of [[390, 844, 1, "390"], [320, 640, 1, "320"], [195, 422, 2, "200%"]]) {
    var t = await abrir("dia-30.html", { caso: simples(), largura: m[0], altura: m[1], escala: m[2], preparo: aceita, escuro: m[0] === 195 });
    await pronta(t);
    var r = await t.pagina.evaluate(function () {
      function q(id) { var b = document.getElementById(id).getBoundingClientRect(); return { w: b.width, h: b.height, x: b.left, y: b.top, d: b.right }; }
      return { caixa: q("lembranca-caixa"), salvar: q("btn-lembranca-salvar"), comp: q("btn-lembranca-compartilhar"), previa: q("lembranca-previa"), rola: document.documentElement.scrollWidth > window.innerWidth, vivo: document.getElementById("lembranca-aviso").getAttribute("aria-live"), larg: window.innerWidth };
    });
    [r.caixa, r.salvar, r.comp].forEach(function (b, n) { if (b.h < 44 || b.w < 44) e.push(m[3] + ": alvo " + n + " com " + b.w + "x" + b.h); });
    if (r.rola || r.previa.d > r.larg) e.push(m[3] + ": a tela rola para o lado");
    if (m[0] < 390 && r.comp.y <= r.salvar.y) e.push(m[3] + ": os botões não empilham");
    if (r.vivo !== "polite") e.push("o aviso não é anunciado");
    if (m[0] < 390) await guardarTela(t, "tela-" + (m[0] === 320 ? "320" : "200-por-cento"), "lembranca-caixa");
    /* Pelo teclado. */
    await t.pagina.focus("#lembranca-com-nome");
    await t.pagina.keyboard.press("Space");
    await t.pagina.waitForSelector("#lembranca-previa img[alt*='Ler dez']").catch(function () { e.push(m[3] + ": a caixa não liga pelo teclado"); });
    await t.contexto.close();
  }
  /* Contorno do dia sem registro com 3:1 ou mais, nos dois temas. */
  function luz(h) { return [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  [["#7A756C", "#EEF1EC"], ["#6F8A8C", "#000000"]].forEach(function (p) {
    var a = luz(p[0]), b = luz(p[1]);
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 3) e.push("contorno abaixo de 3:1: " + p.join(" em "));
    if (ler("tokens.css").indexOf(p[0]) === -1) e.push("tokens.css mudou: " + p[0]);
  });
  return e;
};

/* ⚠️ A ajuda: o link continua primeiro e inteiro; no dia em que ela apareceu,
   nenhum gesto; e com ela à vista nesta tela, a lembrança não aparece. */
CASOS.ajuda = async function () {
  var e = [];
  var d = new Date();
  var hoje = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  var t = await abrir("dia-30.html", { caso: simples(), escuro: true, sessao: { nexus_v2_urso_parado: hoje } });
  await pronta(t);
  var r = await t.pagina.evaluate(function () {
    var a = document.getElementById("link-ajuda");
    var alvos = Array.from(document.querySelectorAll("main a, main button, main input")).filter(function (x) { return x.getClientRects().length; });
    return { texto: a.textContent, href: a.getAttribute("href"), primeiro: alvos[0] === a, topo: a.getBoundingClientRect().bottom + scrollY <= document.getElementById("lembranca").getBoundingClientRect().top + scrollY, h: a.getBoundingClientRect().height, gestos: document.getAnimations().length, mexe: document.querySelectorAll(".urso-anima, .urso-mexe").length, bloco: document.querySelectorAll("#lembranca svg, #lembranca .urso").length };
  });
  if (r.texto !== "Precisa de ajuda agora?" || !/^crise\.html/.test(r.href) || !r.primeiro || !r.topo || r.h < 44) e.push("a ajuda não ficou primeiro e intacta: " + JSON.stringify(r));
  if (r.gestos || r.mexe || r.bloco) e.push("houve gesto do urso no dia da ajuda: " + JSON.stringify(r));
  await guardarTela(t, "tela-ajuda-primeiro");
  await t.contexto.close();
  var c = await abrir("dia-30.html", { caso: Object.assign(simples(), { ajuda: true }) });
  await c.pagina.waitForSelector("#vista-fim:not([hidden])").catch(function () {});
  await c.pagina.waitForTimeout(300);
  var i = await estado(c);
  if (i.bloco || i.escritos.length) e.push("com a ajuda de crise à vista, a lembrança apareceu");
  await c.contexto.close();
  return e;
};

/* ⚠️ Só os dias da própria pessoa: no Duo por convite, o convidado não tem missão
   própria e, sem registro, só o par aparece no progresso. Vale para o total e a
   trilha da tela, não só para a imagem. */
CASOS.meusDias = async function () {
  var e = [];
  var convidado = { mode: "parceiro", user_id: 99, user_name: "par_teste", partner_id: EU.id, partner_name: EU.username };
  var casos = [
    { nome: "convidado sem registro", caso: simples(convidado, []), n: 0 },
    { nome: "convidado com 3", caso: simples(convidado, [2, 5, 9]), n: 3 },
    { nome: "dona do Duo sem registro", caso: simples({ mode: "parceiro", partner_id: 99, partner_name: "par_teste" }, []), n: 0 },
    { nome: "Solo depois que o par saiu, sem registro", caso: Object.assign(simples({}, []), { exPar: true }), n: 0 }
  ];
  for (var c of casos) for (var tela of ["dia-30.html", "dia-30.html?missao=7"]) {
    var t = await abrir(tela, { caso: c.caso });
    if (c.n) await pronta(t);
    var i = await estado(t);
    var r = await t.pagina.evaluate(function () { return { fato: document.getElementById("fato").textContent, cheios: document.querySelectorAll("#marcas .s-f, #marcas .s-d").length, copia: localStorage.getItem("nexus_v2_dia30") || "" }; });
    if (r.fato !== "Você registrou " + c.n + " de 30 dias." || r.cheios !== c.n) e.push(c.nome + ": a tela diz «" + r.fato + "» com " + r.cheios + " cheios");
    if (i.bloco !== c.n > 0 || (c.n && i.alt !== "Lembrança: 30 dias, 3 registrados")) e.push(c.nome + ": imagem com dias do par (" + i.alt + ")");
    if (JSON.parse(r.copia).registrados !== c.n) e.push(c.nome + ": a cópia guardou os dias do par");
    if (!c.n && tela === "dia-30.html" && c.nome.indexOf("convidado") === 0) await guardarTela(t, "tela-convidado-sem-registro");
    await t.contexto.close();
  }
  /* Sem internet: a cópia antiga (versão 2) e a do Hoje não provam de quem são os
     dias. A tela abre sem total, sem trilha e sem lembrança. */
  var dias = faixa(30);
  var local = {
    nexus_v2_dia30: JSON.stringify({ versao: 2, id: 7, status: "completed", dia: 31, duracao: 30, registrados: 30, dias: dias, dificeis: null }),
    nexus_v2_hoje: JSON.stringify({ versao: 1, id: 7, status: "completed", dia: 31, duracao: 30, feitos: dias, dificeis: [2], titulo: "Ler dez páginas" })
  };
  var o = await abrir("dia-30.html", { caso: simples(), semApi: true, local: local });
  var x = await estado(o);
  var v = await o.pagina.evaluate(function () { return ["marcas", "contagem", "legenda", "fato", "ritmo"].filter(function (id) { return document.getElementById(id).getClientRects().length; }).join(); });
  if (!/^dia-30/.test(x.url) || x.titulo !== "Os 30 dias chegaram ao fim") e.push("cópia do Hoje: a tela não abriu (" + x.url + ")");
  if (v || x.bloco || x.escritos.length) e.push("cópia sem prova: mostrou " + (v || "a lembrança"));
  await o.contexto.close();
  return e;
};

/* Rival antigo (sem mission_matches): a lista traz a missão do outro. O login de
   verdade não guarda o id; ele sai do cartão de entrada. */
CASOS.doOutro = async function () {
  var e = [];
  var outra = missao({ id: 88, user_id: 99, user_name: "par_teste", partner_id: EU.id, partner_name: EU.username, mode: "rival", title: "Missão do outro" });
  var minha = missao({ id: 7, mode: "rival", partner_id: 99, partner_name: "par_teste" });
  var feitos = { 88: [], 7: registros([1, 2, 3]) };
  /* Sem ?missao=: abre a da pessoa, mesmo com a do outro primeiro na lista. */
  var t = await abrir("dia-30.html", { caso: { missoes: [outra, minha], feitos: feitos } });
  await pronta(t);
  if ((await estado(t)).alt !== "Lembrança: 30 dias, 3 registrados" || t.pedidos.indexOf("/api/missions/88") !== -1) e.push("sem ID, escolheu a missão do outro");
  await t.contexto.close();
  /* Só a do outro: o Hoje não manda para cá, e as duas não se chamam. */
  for (var caso of [{ missoes: [outra], feitos: feitos }, { missoes: [Object.assign({}, outra, { status: "active" }), missao({ id: 12, status: "active", day: 5 })], feitos: feitos }]) {
    var h = await abrir("hoje.html", { caso: caso });
    await h.pagina.waitForTimeout(1500);
    var idas = h.saidas.filter(function (u) { return /dia-30\.html/.test(u); }).length;
    if (!/hoje\.html/.test(h.pagina.url()) || idas) e.push("Hoje e Dia 30 se chamam (" + idas + " idas, " + h.pagina.url() + ")");
    if ((await estado(h)).escritos.length) e.push("a missão do outro virou imagem");
    await h.contexto.close();
  }
  /* Cartão que não dá para ler: não se sabe quem é, então nada aparece. */
  var ruim = { nexus_v2_token: "cartao-sem-miolo" };
  var m = await abrir("minhas-missoes.html", { caso: { missoes: [outra, minha], feitos: feitos }, local: ruim });
  if (await m.pagina.evaluate(function () { return document.querySelectorAll("#lista-terminadas li, .link-fim").length; })) e.push("sem saber quem é a pessoa, mostrou missões terminadas");
  await m.contexto.close();
  var d = await abrir("dia-30.html?missao=7", { caso: { missoes: [minha], feitos: feitos }, local: ruim });
  await d.pagina.waitForTimeout(600);
  if (!/hoje\.html/.test(d.pagina.url())) e.push("sem saber quem é a pessoa, abriu a missão");
  await d.contexto.close();
  return e;
};

/* ---------- 3. Quem chega ---------- */
function comOutraAtiva() {
  var missoes = [
    missao({ id: 12, title: "Caminhar depois do almoço", status: "active", day: 5 }),
    missao({ id: 11, title: "Arrumar a mesa", status: "active", day: 31 }),
    missao({ id: 9, title: "Desenhar toda noite", status: "abandoned", day: 40 }),
    missao({ id: 7, status: "completed" }),
    missao({ id: 5, title: "Beber água", status: "completed", duration_days: 7, day: 60 })
  ];
  return { missoes: missoes, feitos: { 12: registros(faixa(4)), 11: registros(faixa(29)), 9: registros(faixa(10)), 7: registros(faixa(30, [8, 16, 24, 27])), 5: registros(faixa(7)) } };
}
CASOS.chegar = async function () {
  var e = [];
  var bons = [["7", "nexus-30-dias.png", "Lembrança: 30 dias, 26 registrados"], ["11", "nexus-30-dias.png", "Lembrança: 30 dias, 29 registrados"], ["5", "nexus-7-dias.png", "Lembrança: 7 dias, 7 registrados"]];
  for (var b of bons) {
    var t = await abrir("dia-30.html?missao=" + b[0], { caso: comOutraAtiva() });
    if (!await pronta(t)) e.push("missão " + b[0] + " terminada não abriu");
    else {
      var i = await estado(t);
      if (i.alt !== b[2]) e.push("missão " + b[0] + ": " + i.alt);
      if ((await baixar(t)).nome !== b[1]) e.push("missão " + b[0] + ": arquivo errado");
    }
    await t.contexto.close();
  }
  /* Rival antigo: a lista traz a missão do outro, e ela não abre. */
  var rival = comOutraAtiva();
  rival.missoes.push(missao({ id: 88, user_id: 99, partner_id: EU.id, mode: "rival", title: "Missão do outro" }));
  rival.feitos[88] = registros(faixa(30));
  var negados = [["999", "de outra pessoa"], ["12", "em curso"], ["9", "abandonada"], ["88", "do rival"], ["abc", "inválido"], ["", "vazio"], ["7%20or%201", "com espaço"], ["-7", "negativo"]];
  for (var n of negados) {
    var x = await abrir("dia-30.html?missao=" + n[0], { caso: n[0] === "88" ? rival : comOutraAtiva() });
    await x.pagina.waitForURL(/\/hoje\.html/).catch(function () {});
    var u = x.pagina.url();
    if (!/\/hoje\.html/.test(u)) e.push("ID " + n[1] + ": não voltou ao Hoje (" + u + ")");
    if (/missao=/.test(u)) e.push("ID " + n[1] + ": o endereço do Hoje leva o ID");
    if (["999", "88", "9"].indexOf(n[0]) !== -1 && x.pedidos.some(function (p) { return p === "/api/missions/" + n[0]; })) e.push("ID " + n[1] + ": pediu a missão ao servidor");
    await x.contexto.close();
  }
  /* A missão foi abandonada entre a lista e o detalhe. */
  var caso = comOutraAtiva();
  caso.detalhe = { status: "abandoned" };
  var ab = await abrir("dia-30.html?missao=11", { caso: caso });
  await ab.pagina.waitForURL(/\/hoje\.html/).catch(function () { e.push("abandonada no meio: abriu"); });
  await ab.contexto.close();
  /* Sem internet, a cópia de outra missão não aparece no lugar da pedida. */
  var copia = JSON.stringify({ versao: 3, id: 7, status: "completed", dia: 31, duracao: 30, registrados: 1, dias: [1], dificeis: null });
  for (var f of [["7", true], ["5", false], ["abc", false]]) {
    var off = await abrir("dia-30.html?missao=" + f[0], { caso: comOutraAtiva(), semApi: true, local: { nexus_v2_dia30: copia } });
    await off.pagina.waitForTimeout(400);
    if (/dia-30/.test(off.pagina.url()) !== f[1]) e.push("sem internet, missão " + f[0] + ": " + off.pagina.url());
    await off.contexto.close();
  }
  /* Sem ?missao=, nada muda: com outra ativa, volta ao Hoje. */
  var padrao = await abrir("dia-30.html", { caso: comOutraAtiva() });
  await padrao.pagina.waitForURL(/\/hoje\.html/).catch(function () { e.push("sem ID e com outra ativa: não voltou ao Hoje"); });
  await padrao.contexto.close();
  return e;
};

CASOS.minhasMissoes = async function () {
  var e = [];
  var caso = comOutraAtiva();
  caso.missoes.push(missao({ id: 88, user_id: 99, partner_id: EU.id, mode: "rival", title: "Missão do outro" }));
  for (var escuro of [false, true]) {
    var t = await abrir("minhas-missoes.html", { caso: caso, escuro: escuro, altura: 960 });
    var r = await t.pagina.evaluate(function () {
      function linhas(id) { return Array.from(document.querySelectorAll("#" + id + " .linha-missao")).map(function (a) { return a.querySelector(".nome").textContent + ">" + a.getAttribute("href").replace(/[?].*missao=/, "?") + ">" + a.querySelector(".detalhe").textContent; }).join("|"); }
      return { ativas: linhas("lista"), fim: Array.from(document.querySelectorAll(".link-fim")).map(function (a) { return a.textContent + ">" + a.getAttribute("href").replace(/[?].*missao=/, "?") + ">" + (a.getBoundingClientRect().height >= 44); }).join("|"), terminadas: linhas("lista-terminadas"), titulo: document.getElementById("terminadas-titulo").getClientRects().length > 0, texto: document.body.innerText };
    });
    if (r.ativas !== "Caminhar depois do almoço>missao.html?12>Dia 5 de 30|Arrumar a mesa>missao.html?11>Dia 30 de 30") e.push("ativas: " + r.ativas);
    if (r.fim !== "Ver o fim dos 30 dias>dia-30.html?11>true") e.push("fim do ciclo: " + r.fim);
    if (r.terminadas !== "Ler dez páginas>dia-30.html?7>30 dias|Beber água>dia-30.html?5>7 dias" || !r.titulo) e.push("terminadas: " + r.terminadas);
    if (/Desenhar toda noite|Missão do outro/.test(r.texto)) e.push("abandonada ou do outro apareceu em Minhas missões");
    await guardarTela(t, "minhas-missoes-" + (escuro ? "escuro" : "claro"));
    if (!escuro) {
      await t.pagina.click("#lista-terminadas .linha-missao");
      await t.pagina.waitForURL(/dia-30\.html/).catch(function () {});
      if (!await pronta(t)) e.push("o caminho por Minhas missões não chega à lembrança");
    }
    await t.contexto.close();
  }
  var sem = await abrir("minhas-missoes.html", { caso: { missoes: [caso.missoes[0]], feitos: {} } });
  if (await sem.pagina.evaluate(function () { return document.getElementById("terminadas").getClientRects().length; })) e.push("sem missão terminada, o título não pode aparecer");
  await sem.contexto.close();
  return e;
};

var MUTANTES = [
  { nome: "nome sem a caixa", casos: ["comum"], arquivo: "lembranca.js", de: 'comNome === true ? limparNome(dados.nome) : ""', para: "limparNome(dados.nome)" },
  { nome: "nome no arquivo", casos: ["nome"], arquivo: "lembranca.js", de: 'arquivo: "nexus-" + duracao', para: 'arquivo: "nexus-" + nome + duracao' },
  { nome: "caixa lembrada", casos: ["comum"], arquivo: "lembranca.js", de: 'el("lembranca-com-nome").checked = false;\n    el("lembranca-caixa")', para: 'el("lembranca-com-nome").checked = true;\n    el("lembranca-caixa")' },
  { nome: "nome vai para o cache", casos: ["comum"], arquivo: "dia-30.js", de: "      status: modelo.status,\n      dia: modelo.dia,", para: "      status: modelo.status,\n      nome: modelo.nome,\n      dia: modelo.dia," },
  { nome: "dia difícil não conta", casos: ["igual"], arquivo: "dia-30.js", de: "dias: modelo.dias, inicio: modelo.inicio", para: "dias: modelo.dias.filter(function (d) { return (modelo.dificeis || []).indexOf(d) === -1; }), inicio: modelo.inicio" },
  { nome: "bloco com zero", casos: ["quantidades"], arquivo: "lembranca.js", de: "if (!registrados) return null;", para: "" },
  { nome: "singular errado", casos: ["quantidades"], arquivo: "lembranca.js", de: '"dia registrado", "dias registrados"', para: '"dias registrados", "dias registrados"' },
  { nome: "data sem conferir", casos: ["quantidades"], arquivo: "lembranca.js", de: "return comeco.getTime() - inicio > 2 * MS_DIA || inicio - comeco.getTime() > MS_DIA ? null : inicio;", para: "return inicio;" },
  { nome: "Costura sem o pesponto", casos: ["quantidades"], arquivo: "lembranca.js", de: 'if (forma === "costura") pesponto(', para: "if (false) pesponto(" },
  { nome: "forma ignorada", casos: ["quantidades"], arquivo: "lembranca.js", de: "raios(forma, lado));", para: 'raios("", lado));' },
  { nome: "forma tardia ignorada", casos: ["quantidades"], arquivo: "lembranca.js", de: "if (dadosAtuais && formaPedida !== formaEmUso()) preparar();", para: "" },
  { nome: "outro urso", casos: ["urso"], arquivo: "lembranca.js", de: "M66 86Q76 74 86 86M114 86Q124 74 134 86", para: "M58 70L90 78M142 70L110 78" },
  { nome: "sem os 3 de limite", casos: ["nome"], arquivo: "lembranca.js", de: "LARGURA - 2 * MARGEM, 3)", para: "LARGURA - 2 * MARGEM, 9)" },
  { nome: "compartilha título", casos: ["compartilhar"], arquivo: "lembranca.js", de: "{ files: [pronta.arquivo] });", para: '{ files: [pronta.arquivo], title: "Nexus" });' },
  { nome: "cancelar vira erro", casos: ["compartilhar"], arquivo: "lembranca.js", de: 'if (!erro || erro.name !== "AbortError") ', para: "" },
  { nome: "erro calado", casos: ["erro"], arquivo: "lembranca.js", de: "avisar(TEXTOS.erro);", para: "" },
  { nome: "lembrança com a ajuda à vista", casos: ["ajuda"], arquivo: "lembranca.js", de: " || nexusAjudaNestaTela()", para: "" },
  { nome: "gesto no dia da ajuda", casos: ["ajuda"], arquivo: "dia-30.js", de: " || nexusUrsoParadoHoje()", para: "" },
  { nome: "ID ignorado", casos: ["chegar"], arquivo: "dia-30.js", de: "var resumo = pediuMissao()\n    ? escolherTerminadaPedida(minhas)\n    : ", para: "var resumo = " },
  { nome: "abandonada abre", casos: ["chegar"], arquivo: "dia-30.js", de: '  if (missao.status !== "completed" && missao.status !== "active") return false;\n', para: "" },
  { nome: "missão do rival abre", casos: ["chegar"], arquivo: "dia-30.js", de: "NexusAbas.missoesMinhas(lista.dados)", para: "lista.dados" },
  { nome: "missão do rival escolhida sem ID", casos: ["doOutro"], arquivo: "dia-30.js", de: "NexusAbas.missoesMinhas(lista.dados)", para: "lista.dados" },
  { nome: "id lido de onde o login não guarda", casos: ["minhasMissoes"], arquivo: "abas.js", de: 'var eu = meuId();\n  if (!eu || !missao) return false;', para: 'var eu = String(JSON.parse(localStorage.getItem("nexus_v2_user") || "{}").id || "");\n  if (!eu) return true;' },
  { nome: "sem id, tudo é da pessoa", casos: ["doOutro"], arquivo: "abas.js", de: "if (!eu || !missao) return false;", para: "if (!eu) return true;" },
  { nome: "Hoje e Dia 30 em círculo", casos: ["doOutro"], arquivo: "hoje.js", de: "primeiraConcluida(minhas)", para: "primeiraConcluida(lista.dados)" },
  { nome: "convidado perde o Duo", casos: ["meusDias"], arquivo: "abas.js", de: 'return missao.mode === "parceiro" && ', para: "return false && " },
  { nome: "dias do par no lugar dos meus", casos: ["meusDias"], arquivo: "abas.js", de: "? todos[eu] : null;", para: "? todos[eu] : (todos || {})[Object.keys(todos || {})[0]];" },
  { nome: "cópia antiga aceita", casos: ["meusDias"], arquivo: "dia-30.js", de: "dados.versao !== 3", para: "dados.versao < 2" },
  { nome: "cópia do Hoje com total", casos: ["meusDias"], arquivo: "dia-30.js", de: "hidden = modelo.incerto === true;", para: "hidden = false;" },
  { nome: "cópia de outra missão", casos: ["chegar"], arquivo: "dia-30.js", de: "  if (pediuMissao() && (!NexusAbas.missaoPedida() || String(copia.id) !== NexusAbas.missaoPedida())) return null;\n", para: "" },
  { nome: "sem as terminadas", casos: ["minhasMissoes"], arquivo: "minhas-missoes.js", de: "    pintarTerminadas(resultado.dados);\n", para: "" },
  { nome: "missão do rival na lista", casos: ["minhasMissoes"], arquivo: "minhas-missoes.js", de: 'm.status === "completed" && NexusAbas.missaoMinha(m)', para: 'm.status === "completed"' }
];

(async function () {
  var chromium = acharPlaywright();
  if (!chromium) quer(false, "Playwright não encontrado");
  if (falhas.length) return;
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  var servidor = await servir();
  navegador = await chromium.launch();
  var so = process.env.SO ? process.env.SO.split(",") : Object.keys(CASOS);
  /* Seis de cada vez: cada rodada tem o próprio contexto do navegador. */
  async function emLotes(lista, fazer) {
    var fila = lista.slice();
    await Promise.all([1, 2, 3, 4, 5, 6].map(async function () {
      while (fila.length) await fazer(fila.shift());
    }));
  }
  try {
    await entrar();
    await emLotes(so, async function (nome) {
      var lista = await CASOS[nome]();
      lista.forEach(function (m) { falhas.push(nome + ": " + m); });
      if (process.env.VER) console.log(nome, lista.length ? "FALHOU" : "ok");
    });
    if (!falhas.length && !process.env.SO) {
      await emLotes(MUTANTES, async function (m) {
        if (ler(m.arquivo).split(m.de).length !== 2) return falhas.push("mutante não aplicado (ou âncora repetida): " + m.nome);
        var achados = [];
        for (var c of m.casos) achados = achados.concat(await rodada.run(m, CASOS[c]).catch(function (erro) { return ["quebrou: " + erro.message]; }));
        if (!achados.length) falhas.push("mutante vivo: " + m.nome);
        if (process.env.VER) console.log("mutante", m.nome, "->", (achados[0] || "VIVO").slice(0, 160));
      });
    }
  } finally {
    if (mock) mock.kill();
    await navegador.close();
    servidor.close();
  }
})().catch(function (erro) {
  falhas.push("quebrou: " + (erro && erro.stack || erro));
}).then(function () {
  if (falhas.length) {
    console.log("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: lembrança do Dia 30 só com a lista fechada, sem rede e sem guardar nada; " + Object.keys(CASOS).length + " casos e " + MUTANTES.length + " mutantes reprovados");
});
