/* Interruptor da Comunidade (abas.js), nos dois estados.
   A Comunidade fica no beta (Isaac em 22/12, memoria/decisoes/
   2026-12-22-comunidade-fica.md no conselho): ligado é o normal.
   1. Leitura: NEXUS_COMUNIDADE_ATIVA está true; o atalho de localhost só vale
      em localhost; as 4 páginas da comunidade param antes de pedir algo quando
      desligada; nada do código da comunidade foi apagado.
   2. Ligado (o arquivo como está): barra Hoje, Missões, Comunidade e Ajustes;
      as páginas da comunidade abrem (com e sem .html); Dia 30 com «Ver as
      comunidades»; Mérito volta à comunidade; dica do contrato à vista;
      Ajustes com «A comunidade, o Duo e o Rival são só para maiores de 18
      anos.».
   3. Desligado (o servidor de teste troca true por false no abas.js servido):
      barra sem Comunidade; entrar direto em cada página da comunidade (com e
      sem .html) volta ao Hoje sem pedir nada à API da comunidade; sem o link
      do Dia 30; Mérito volta ao Hoje; sem a dica do onboarding; Ajustes mantém
      a «Confirmação de idade» (o portão 18+ vale também no convite de Duo e
      Rival) com «O Duo e o Rival são só para maiores de 18 anos.»; a chave de
      localhost liga de novo.
   Mutantes no arquivo servido têm de reprovar, nos dois estados.
   Com --prints <pasta>, guarda prints (390 px, claro e escuro).
   Rode na raiz do repositório: node nexus-v2/dev/checar-sem-comunidade.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3391;
var PORTA_SITE = 3392;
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

var PAGINAS = ["comunidades.html", "comunidade.html?c=leitura", "criar-comunidade.html", "maratona.html?c=leitura&m=1",
  /* Sem ".html": o GitHub Pages abre assim também (revisão do Argos, 22/12). */
  "comunidades", "comunidade?c=leitura", "criar-comunidade", "maratona?c=leitura&m=1"];

/* ---------- 1. Leitura ---------- */
var abas = ler("abas.js");
quer(/\nvar NEXUS_COMUNIDADE_ATIVA = true;\n/.test(abas), "o interruptor da Comunidade não está ligado (a Comunidade fica no beta)");
quer(/function comunidadeAtiva\(\) \{\n  if \(NEXUS_COMUNIDADE_ATIVA === true\) return true;\n  if \(!emDesenvolvimento\(\)\) return false;/.test(abas), "o atalho da Comunidade vale fora de localhost");
quer(abas.indexOf('if (aba.id === "comunidade" && !comunidadeAtiva()) return;') !== -1, "a barra não esconde a aba Comunidade");
quer(abas.indexOf('id: "comunidade",') !== -1, "a aba Comunidade foi apagada (era para só esconder)");
[["comunidades.js", "  function iniciar() {\n    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n"],
 ["criar-comunidade.js", "  function iniciar() {\n    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n"],
 ["maratona.js", "  function iniciar() {\n    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n"],
 ["comunidade.js", "function iniciar() {\n  if (NexusAbas.fecharComunidadeSeDesligada()) return;\n"]].forEach(function (par) {
  quer(ler(par[0]).indexOf(par[1]) !== -1, par[0] + " não para antes de montar a página");
});
["comunidades.html", "comunidade.html", "criar-comunidade.html", "maratona.html", "comunidades.js", "comunidade.js", "comunidade-textos.js"].forEach(function (a) {
  quer(fs.existsSync(path.join(raiz, a)), "apagou " + a + " (era para só esconder)");
});
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v119"') !== -1, "o cache não está em nexus-v2-v119");

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var mutacao = null;
var mutacaoAplicada = false;
/* Estado desligado: o abas.js servido troca o interruptor para false. */
var desligada = false;
var INTERRUPTOR = "var NEXUS_COMUNIDADE_ATIVA = true;";
var SEM_INTERRUPTOR = "estado desligado: interruptor não achado no abas.js servido";
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    /* Como o GitHub Pages: /nexus-v2/comunidades serve comunidades.html. */
    if (!path.extname(caminho) && fs.existsSync(path.join(raiz, "..", caminho + ".html"))) caminho += ".html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      if (desligada && caminho === "/nexus-v2/abas.js") {
        var base = dados.toString("utf8");
        if (base.indexOf(INTERRUPTOR) === -1 && falhas.indexOf(SEM_INTERRUPTOR) === -1) falhas.push(SEM_INTERRUPTOR);
        dados = Buffer.from(base.replace(INTERRUPTOR, "var NEXUS_COMUNIDADE_ATIVA = false;"), "utf8");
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
function pedir(metodo, caminho, corpo) {
  return new Promise(function (resolve, reject) {
    var dados = corpo ? JSON.stringify(corpo) : "";
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) } }, function (res) {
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
async function abrir(caminho, opcoes) {
  opcoes = opcoes || {};
  var s = await login(opcoes.email || "registrado@exemplo.com");
  var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  await contexto.addInitScript(function (dados) {
    try {
      if (!sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", dados.s.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(dados.s.user || {}));
        if (dados.dev) localStorage.setItem("nexus_v2_dev_comunidade", "1");
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
  }, { s: s, dev: !!opcoes.devComunidade });
  var pedidos = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    /* Quem pediu: a página de origem (o Hoje também pede depois de voltar). */
    var de = "";
    try { de = route.request().frame().url(); } catch (e) { de = ""; }
    pedidos.push({ url: url, de: de });
    try {
      var resposta = await route.fetch({ url: url });
      await route.fulfill({ response: resposta });
    } catch (e) {
      await route.abort();
    }
  });
  var pagina = await contexto.newPage();
  var erros = [];
  pagina.on("pageerror", function (e) { erros.push(e.message); });
  var tema = opcoes.escuro ? "escuro" : "claro";
  await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
  await pagina.waitForTimeout(300);
  return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
}
async function rotulosDasAbas(t) {
  return t.pagina.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#abas .aba"), function (a) { return a.textContent.trim(); }).join(",");
  });
}
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}

var FRASE_DUO = "O Duo e o Rival são só para maiores de 18 anos.";
var FRASE_TODOS = "A comunidade, o Duo e o Rival são só para maiores de 18 anos.";
var RESTO_IDADE = " Contas antigas podem confirmar aqui. A data serve só para conferir a idade e não é guardada.";

/* ---------- Desligado (abas.js servido com false) ---------- */
var CASOS = {};
CASOS.barra = async function (escuro) {
  var e = [];
  var telas = [["hoje.html", "hoje"], ["minhas-missoes.html", "missoes"], ["ajustes.html", "ajustes"]];
  for (var i = 0; i < telas.length; i++) {
    var t = await abrir(telas[i][0], { escuro: escuro });
    var r = await rotulosDasAbas(t);
    if (r !== "Hoje,Missões,Ajustes") e.push("barra em " + telas[i][0] + ": " + r);
    var link = await t.pagina.evaluate(function () { return !!document.querySelector('a[href^="comunidades.html"]'); });
    if (link) e.push(telas[i][0] + ": ainda há link para comunidades.html");
    await print(t, "barra-" + telas[i][1] + (escuro ? "-escuro" : ""));
    if (t.erros.length) e.push(telas[i][0] + ": erro de script " + t.erros.join("; "));
    await t.contexto.close();
  }
  return e;
};
CASOS.entradaDireta = async function () {
  var e = [];
  for (var i = 0; i < PAGINAS.length; i++) {
    var t = await abrir(PAGINAS[i]);
    var url = t.pagina.url();
    if (!/\/nexus-v2\/hoje\.html(\?|$)/.test(url)) e.push(PAGINAS[i] + ": não voltou ao Hoje (" + url + ")");
    if (!/tema=claro/.test(url)) e.push(PAGINAS[i] + ": perdeu o tema ao voltar");
    if (!t.pedidos.length || t.pedidos.some(function (p) { return !p.de; })) e.push(PAGINAS[i] + ": não deu para saber de que página veio cada pedido");
    var daPagina = t.pedidos.filter(function (p) { return p.de.indexOf("/nexus-v2/" + PAGINAS[i].split("?")[0]) !== -1 && p.de.indexOf("/nexus-v2/hoje") === -1 && /\/api\/(communities|marathons?)\b/.test(p.url); });
    if (daPagina.length) e.push(PAGINAS[i] + ": pediu à API da comunidade antes de voltar (" + daPagina[0].url + ")");
    await t.contexto.close();
  }
  return e;
};
CASOS.dia30 = async function () {
  var e = [];
  var t = await abrir("dia-30.html", { email: "fim-30@exemplo.com" });
  var vis = await t.pagina.evaluate(function () {
    var l = document.getElementById("link-comunidades");
    return !!l && !l.hidden && l.getClientRects().length > 0;
  });
  if (vis) e.push("dia 30: «Ver as comunidades» aparece");
  await print(t, "dia-30");
  await t.contexto.close();
  return e;
};
CASOS.merito = async function () {
  var e = [];
  var t = await abrir("merito.html");
  var href = await t.pagina.evaluate(function () { var l = document.getElementById("link-voltar"); return l ? l.getAttribute("href") : ""; });
  if (!/^hoje\.html/.test(href)) e.push("mérito: «Voltar» vai para " + href);
  if (await rotulosDasAbas(t) !== "Hoje,Missões,Ajustes") e.push("mérito: barra com Comunidade");
  await t.contexto.close();
  return e;
};
/* Onboarding: a dica «…para criar comunidade» some (Clara, 22/12). */
CASOS.onboarding = async function () {
  var e = [];
  var t = await abrir("onboarding.html", { email: "vazio@exemplo.com" });
  var dica = await t.pagina.evaluate(function () {
    var d = document.getElementById("duracao-dica");
    return { existe: !!d, hidden: d ? d.hidden : null, desc: document.getElementById("grupo-duracao").getAttribute("aria-describedby") };
  });
  if (!dica.existe) e.push("onboarding: a dica foi apagada (era para só esconder)");
  else if (!dica.hidden) e.push("onboarding: a dica «…para criar comunidade» aparece");
  if (dica.desc) e.push("onboarding: a duração ainda é descrita pela dica escondida");
  if (t.erros.length) e.push("onboarding: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  var on = await abrir("onboarding.html", { email: "vazio@exemplo.com", devComunidade: true });
  if (await on.pagina.evaluate(function () { return document.getElementById("duracao-dica").hidden; })) e.push("onboarding: a dica não volta com a Comunidade ligada");
  await on.contexto.close();
  return e;
};
CASOS.idade = async function (escuro) {
  /* O portão 18+ do servidor vale também para convite de Duo e Rival
     (routes/invites.js): o bloco fica, só muda a primeira frase. */
  var e = [];
  var RESTO = RESTO_IDADE;
  function estado() {
    var b = document.getElementById("bloco-idade");
    var d = b ? b.querySelector(".dica") : null;
    return { existe: !!b, hidden: b ? b.hidden : null, dica: d ? d.textContent : "" };
  }
  var t = await abrir("ajustes.html", { email: "sem-idade@exemplo.com", escuro: escuro });
  await t.pagina.waitForTimeout(300);
  var est = await t.pagina.evaluate(estado);
  if (!est.existe || est.hidden) e.push("ajustes: conta sem confirmação não vê «Confirmação de idade» com a Comunidade desligada");
  if (est.dica !== FRASE_DUO + RESTO) e.push("ajustes: texto da idade errado com a Comunidade desligada (" + est.dica + ")");
  if (!t.pedidos.some(function (p) { return /\/api\/users\/me(\?|$)/.test(p.url); })) e.push("ajustes: não busca /me para saber se a idade já foi confirmada");
  if (!est.hidden) {
    await t.pagina.evaluate(function () { document.getElementById("bloco-idade").scrollIntoView({ block: "center" }); });
    await print(t, "ajustes-idade-duo-rival" + (escuro ? "-escuro" : ""));
    await t.pagina.fill("#nascimento", "1990-05-10");
    await t.pagina.click("#btn-confirmar-idade");
    await t.pagina.waitForTimeout(400);
    var feito = await t.pagina.evaluate(function () {
      var x = document.getElementById("estado-idade");
      return { texto: x && !x.hidden ? x.textContent : "", erro: document.getElementById("erro-idade").hidden ? "" : document.getElementById("erro-idade").textContent };
    });
    if (feito.texto !== "Idade confirmada.") e.push("ajustes: não confirma a idade com a Comunidade desligada (" + JSON.stringify(feito) + ")");
  }
  if (t.erros.length) e.push("ajustes: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  if (!escuro) {
    var ja = await abrir("ajustes.html", { email: "registrado@exemplo.com" });
    await ja.pagina.waitForTimeout(300);
    if (!(await ja.pagina.evaluate(estado)).hidden) e.push("ajustes: conta já confirmada ainda vê o bloco de idade");
    await ja.contexto.close();
    var on = await abrir("ajustes.html", { email: "sem-idade@exemplo.com", devComunidade: true });
    await on.pagina.waitForTimeout(300);
    var eon = await on.pagina.evaluate(estado);
    if (eon.hidden) e.push("ajustes: «Confirmação de idade» some com a Comunidade ligada");
    if (eon.dica !== FRASE_TODOS + RESTO) e.push("ajustes: a frase com a comunidade não volta com a chave ligada (" + eon.dica + ")");
    await on.contexto.close();
  }
  return e;
};
/* Reversível: a chave de localhost traz a aba e as páginas de volta. */
CASOS.reversivel = async function () {
  var e = [];
  var t = await abrir("hoje.html", { devComunidade: true });
  if (await rotulosDasAbas(t) !== "Hoje,Missões,Comunidade,Ajustes") e.push("reversível: a aba não volta com a chave de localhost");
  await t.contexto.close();
  var c = await abrir("comunidades.html", { devComunidade: true });
  if (!/\/nexus-v2\/comunidades\.html/.test(c.pagina.url())) e.push("reversível: a página da comunidade não abre com a chave de localhost");
  await c.contexto.close();
  return e;
};

/* ---------- Ligado (o normal) ---------- */
var LIGADO = {};
LIGADO.barraLigada = async function (escuro) {
  var e = [];
  var telas = [["hoje.html", "hoje"], ["minhas-missoes.html", "missoes"], ["comunidades.html", "comunidades"], ["ajustes.html", "ajustes"]];
  for (var i = 0; i < telas.length; i++) {
    var t = await abrir(telas[i][0], { escuro: escuro });
    var r = await rotulosDasAbas(t);
    if (r !== "Hoje,Missões,Comunidade,Ajustes") e.push("ligado, barra em " + telas[i][0] + ": " + r);
    if (telas[i][0] === "comunidades.html") {
      if (!/\/nexus-v2\/comunidades\.html/.test(t.pagina.url())) e.push("ligado: comunidades.html não abriu (" + t.pagina.url() + ")");
      if (!t.pedidos.some(function (p) { return /\/api\/communities\b/.test(p.url); })) e.push("ligado: a lista de comunidades não pediu à API");
      var marcada = await t.pagina.evaluate(function () { var a = document.querySelector('#abas .aba[aria-current="page"]'); return a ? a.textContent.trim() : ""; });
      if (marcada !== "Comunidade") e.push("ligado: a aba Comunidade não fica marcada na lista (" + marcada + ")");
    }
    await print(t, "ligado-" + telas[i][1] + (escuro ? "-escuro" : ""));
    if (t.erros.length) e.push("ligado, " + telas[i][0] + ": erro de script " + t.erros.join("; "));
    await t.contexto.close();
  }
  return e;
};
LIGADO.entradaLigada = async function () {
  var e = [];
  for (var i = 0; i < PAGINAS.length; i++) {
    var t = await abrir(PAGINAS[i]);
    var url = t.pagina.url();
    if (/\/nexus-v2\/hoje\.html/.test(url)) e.push("ligado, " + PAGINAS[i] + ": voltou ao Hoje");
    if (t.erros.length) e.push("ligado, " + PAGINAS[i] + ": erro de script " + t.erros.join("; "));
    await t.contexto.close();
  }
  return e;
};
LIGADO.dia30Ligado = async function () {
  var e = [];
  var t = await abrir("dia-30.html", { email: "fim-30@exemplo.com" });
  var vis = await t.pagina.evaluate(function () {
    var l = document.getElementById("link-comunidades");
    return !!l && !l.hidden && l.getClientRects().length > 0;
  });
  if (!vis) e.push("ligado, dia 30: «Ver as comunidades» não aparece");
  await t.contexto.close();
  return e;
};
LIGADO.meritoLigado = async function () {
  var e = [];
  var t = await abrir("merito.html");
  var href = await t.pagina.evaluate(function () { var l = document.getElementById("link-voltar"); return l ? l.getAttribute("href") : ""; });
  if (!/^comunidades\.html/.test(href)) e.push("ligado, mérito: «Voltar» vai para " + href);
  await t.contexto.close();
  return e;
};
LIGADO.onboardingLigado = async function () {
  var e = [];
  var t = await abrir("onboarding.html", { email: "vazio@exemplo.com" });
  var dica = await t.pagina.evaluate(function () {
    var d = document.getElementById("duracao-dica");
    return { hidden: d ? d.hidden : true, texto: d ? d.textContent : "", desc: document.getElementById("grupo-duracao").getAttribute("aria-describedby") };
  });
  if (dica.hidden || dica.texto !== "Só a missão de 30 dias conta para mérito e para criar comunidade.") e.push("ligado, onboarding: a dica do contrato não aparece");
  if (dica.desc !== "duracao-dica") e.push("ligado, onboarding: a duração perdeu a descrição da dica");
  await t.contexto.close();
  return e;
};
LIGADO.idadeLigada = async function (escuro) {
  var e = [];
  var t = await abrir("ajustes.html", { email: "sem-idade@exemplo.com", escuro: escuro });
  await t.pagina.waitForTimeout(300);
  var est = await t.pagina.evaluate(function () {
    var b = document.getElementById("bloco-idade");
    return { hidden: b ? b.hidden : true, dica: b ? b.querySelector(".dica").textContent : "" };
  });
  if (est.hidden) e.push("ligado, ajustes: conta sem confirmação não vê «Confirmação de idade»");
  if (est.dica !== FRASE_TODOS + RESTO_IDADE) e.push("ligado, ajustes: texto da idade errado (" + est.dica + ")");
  if (!est.hidden) {
    await t.pagina.evaluate(function () { document.getElementById("bloco-idade").scrollIntoView({ block: "center" }); });
    await print(t, "ligado-ajustes-idade" + (escuro ? "-escuro" : ""));
  }
  await t.contexto.close();
  return e;
};

var MUTANTES_LIGADO = [
  { nome: "interruptor desligado", arquivo: "abas.js", de: "var NEXUS_COMUNIDADE_ATIVA = true;", para: "var NEXUS_COMUNIDADE_ATIVA = false;", casos: ["barraLigada"] },
  { nome: "a barra sempre tira a Comunidade", arquivo: "abas.js", de: '    if (aba.id === "comunidade" && !comunidadeAtiva()) return;\n', para: '    if (aba.id === "comunidade") return;\n', casos: ["barraLigada"] },
  { nome: "páginas sempre fecham", arquivo: "abas.js", de: "  if (comunidadeAtiva()) return false;\n  if (PAGINAS_DA_COMUNIDADE", para: "  if (PAGINAS_DA_COMUNIDADE", casos: ["entradaLigada"] },
  { nome: "dia 30 sempre sem link", arquivo: "dia-30.js", de: 'document.getElementById("link-comunidades").hidden = !NexusAbas.comunidadeAtiva();', para: 'document.getElementById("link-comunidades").hidden = true;', casos: ["dia30Ligado"] },
  { nome: "mérito sempre ao Hoje", arquivo: "merito.js", de: 'NexusAbas.comunidadeAtiva() ? B.link("comunidades.html") : "hoje.html" + B.busca()', para: '"hoje.html" + B.busca()', casos: ["meritoLigado"] },
  { nome: "dica sempre escondida", arquivo: "onboarding.js", de: "  if (dicaDuracao && !(window.NexusAbas && NexusAbas.comunidadeAtiva())) {", para: "  if (dicaDuracao) {", casos: ["onboardingLigado"] },
  { nome: "frase antiga da idade", arquivo: "ajustes.html", de: "A comunidade, o Duo e o Rival são só para maiores de 18 anos.", para: "A comunidade é só para maiores de 18 anos.", casos: ["idadeLigada"] }
];

var MUTANTES = [
  { nome: "interruptor ligado", arquivo: "abas.js", de: "var NEXUS_COMUNIDADE_ATIVA = false;", para: "var NEXUS_COMUNIDADE_ATIVA = true;", casos: ["barra"] },
  { nome: "a barra não filtra", arquivo: "abas.js", de: '    if (aba.id === "comunidade" && !comunidadeAtiva()) return;\n', para: "", casos: ["barra"] },
  { nome: "atalho vale em qualquer host", arquivo: "abas.js", de: "  if (!emDesenvolvimento()) return false;\n  try {\n    return localStorage.getItem(\"nexus_v2_dev_comunidade\") === \"1\";", para: "  try {\n    return localStorage.getItem(\"nexus_v2_dev_comunidade\") !== \"0\";", casos: ["barra"] },
  { nome: "comunidades.html abre", arquivo: "comunidades.js", de: "    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n", para: "", casos: ["entradaDireta"] },
  { nome: "comunidade.html abre", arquivo: "comunidade.js", de: "  if (NexusAbas.fecharComunidadeSeDesligada()) return;\n", para: "", casos: ["entradaDireta"] },
  { nome: "criar-comunidade.html abre", arquivo: "criar-comunidade.js", de: "    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n", para: "", casos: ["entradaDireta"] },
  { nome: "maratona.html abre", arquivo: "maratona.js", de: "    if (NexusAbas.fecharComunidadeSeDesligada()) return;\n", para: "", casos: ["entradaDireta"] },
  { nome: "página fora da lista", arquivo: "abas.js", de: '"criar-comunidade", "maratona"]', para: '"criar-comunidade"]', casos: ["entradaDireta"] },
  { nome: "sem .html passa", arquivo: "abas.js", de: 'nomeDaPagina().replace(/\\.html?$/, "")', para: "nomeDaPagina()", casos: ["entradaDireta"] },
  { nome: "dica da comunidade no onboarding", arquivo: "onboarding.js", de: "  if (dicaDuracao && !(window.NexusAbas && NexusAbas.comunidadeAtiva())) {", para: "  if (false) {", casos: ["onboarding"] },
  { nome: "bloco de idade escondido sem a Comunidade", arquivo: "ajustes.js", de: "  verificarIdade();\n  document.getElementById(\"btn-baixar-chave\")", para: "  if (!NexusAbas.comunidadeAtiva()) document.getElementById(\"bloco-idade\").hidden = true;\n  else verificarIdade();\n  document.getElementById(\"btn-baixar-chave\")", casos: ["idade"] },
  { nome: "frase da comunidade com ela desligada", arquivo: "ajustes.js", de: '  if (!NexusAbas.comunidadeAtiva()) document.getElementById("idade-quem")', para: '  if (false) document.getElementById("idade-quem")', casos: ["idade"] },
  { nome: "frase do Duo com a Comunidade ligada", arquivo: "ajustes.js", de: '  if (!NexusAbas.comunidadeAtiva()) document.getElementById("idade-quem")', para: '  if (true) document.getElementById("idade-quem")', casos: ["idade"] },
  { nome: "dia 30 com o link", arquivo: "dia-30.js", de: 'document.getElementById("link-comunidades").hidden = !NexusAbas.comunidadeAtiva();', para: "", casos: ["dia30"] },
  { nome: "mérito volta à comunidade", arquivo: "merito.js", de: 'NexusAbas.comunidadeAtiva() ? B.link("comunidades.html") : "hoje.html" + B.busca()', para: 'B.link("comunidades.html")', casos: ["merito"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      erros = erros.concat(await (CASOS[nomes[i]] || LIGADO[nomes[i]])(escuro));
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
    desligada = false;
    falhas = falhas.concat(await rodarCasos(Object.keys(LIGADO), false));
    falhas = falhas.concat(await rodarCasos(["barraLigada", "idadeLigada"], true));
    desligada = true;
    falhas = falhas.concat(await rodarCasos(Object.keys(CASOS), false));
    falhas = falhas.concat(await rodarCasos(["barra", "idade"], true));
    if (falhas.length) return;
    var guarda = PASTA_PRINTS;
    PASTA_PRINTS = "";
    var todos = MUTANTES_LIGADO.map(function (x) { return Object.assign({ desligada: false }, x); })
      .concat(MUTANTES.map(function (x) { return Object.assign({ desligada: true }, x); }));
    for (var m = 0; m < todos.length; m++) {
      mutacao = todos[m];
      desligada = mutacao.desligada;
      mutacaoAplicada = false;
      var erros = await rodarCasos(mutacao.casos, false);
      if (!mutacaoAplicada) falhas.push("mutante «" + mutacao.nome + "»: trecho não achado em " + mutacao.arquivo);
      else if (!erros.length) falhas.push("mutante «" + mutacao.nome + "» passou");
      else reprovados += 1;
    }
    mutacao = null;
    desligada = false;
    PASTA_PRINTS = guarda;
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
  stdio: "ignore"
});
esperarMock(50).then(casosDoNavegador).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: interruptor da Comunidade nos dois estados. Ligado (o normal): barra com Hoje, Missões, Comunidade e Ajustes, páginas da comunidade abrem com e sem .html, Dia 30, Mérito, dica do contrato e idade com a comunidade, o Duo e o Rival. Desligado (barra com Hoje, Missões e Ajustes; as 4 páginas, com e sem .html, voltam ao Hoje sem pedir à API da comunidade; Dia 30 e Mérito sem caminho para a comunidade; sem a dica do onboarding; Confirmação de idade com a frase do Duo e do Rival; reversível em localhost), " + reprovados + " mutantes reprovados, claro e escuro");
});
