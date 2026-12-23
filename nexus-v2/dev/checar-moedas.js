/* Moedas (spec da Clara, 22/12, parte 1; contrato no PR 94 do servidor).
   1. Leitura: frases da spec; a tela nova tem o atalho de ajuda; sw.js guarda os
      arquivos novos (cache v115); a forma só muda .s-f e .s-d (nunca o dia de
      hoje); a linha da Comunidade fica fora do portão 18+.
   2. Navegador (mock local):
      - Comunidade: «Moedas · 12» acima de «Meu mérito»; some sem a rota; aparece
        também para quem não confirmou 18+;
      - tela: saldo, 4 linhas, «Trocar por 7 moedas», «Faltam 2 moedas.» sem botão
        apagado, «Em uso», vazio, «Você tem 1 moeda.», «Falta 1 moeda.»;
      - trocar: confirmação com o foco em Cancelar; botão desligado e Esc preso
        durante o envio; trocar NÃO muda a forma em uso; depois «Usar»;
      - a trilha (Hoje, Missão) usa a forma em uso; o dia de hoje não muda; sem
        internet, fica a última forma salva;
      - erros calmos (abrir 500/503/404, trocar 500, usar 500), sem internet sem
        pedido; «Você ganhou 1 moeda.» só com coins_earned 1 (registro de verdade);
      - Meus dados mostra saldo e forma; negados no mock.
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
var TM = M.TEXTOS;
var FRASES = {
  titulo: "Moedas", linha: "Moedas · {n}", saldoUma: "Você tem 1 moeda.", saldo: "Você tem {n} moedas.",
  vazio: "Você ainda não tem moedas. A primeira vem no próximo registro.",
  regra: "Cada dia registrado vale 1 moeda, mesmo quando não saiu como o combinado.",
  forma: "A forma muda os dias cumpridos na sua trilha.", trocarPor: "Trocar por {n} moedas", usar: "Usar", emUso: "Em uso",
  falta: "Falta 1 moeda.", faltam: "Faltam {n} moedas.", confirmar: "Trocar {n} moedas pela forma {forma}?",
  trocar: "Trocar", cancelar: "Cancelar", ganhou: "Você ganhou 1 moeda.", abrindo: "Abrindo as moedas…",
  erroAbrir: "Não deu para abrir agora.", tentar: "Tentar de novo",
  erroTrocar: "Não deu para trocar agora. Confira seu saldo e tente de novo.",
  semRede: "Sem internet. Para trocar, conecte e tente de novo.",
  semRedeAbrir: "Sem internet. Conecte para ver suas moedas."
};
Object.keys(FRASES).forEach(function (k) { quer(TM[k] === FRASES[k], "frase da spec mudou: " + k); });
quer(ler("hoje.js").indexOf('var TEXTO_MOEDA_GANHA = "Você ganhou 1 moeda.";') !== -1, "Hoje: «Você ganhou 1 moeda.» igual à spec");
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';
quer(ler("moedas.html").split(LINK).length === 2, "moedas.html precisa do atalho de ajuda");
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v115"') !== -1, "o cache não está em nexus-v2-v115");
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


function estadoMoedas() {
  var linhas = Array.prototype.map.call(document.querySelectorAll("#formas .forma"), function (li) {
    var b = li.querySelector("button");
    var amostra = li.querySelector(".amostra i");
    return {
      key: li.dataset.forma,
      nome: li.querySelector(".forma-nome").textContent,
      preco: (li.querySelector(".forma-preco") || {}).textContent || "",
      botao: b ? b.textContent.trim() : "",
      botaoAlto: b ? Math.round(b.getBoundingClientRect().height) : 0,
      apagado: li.querySelectorAll("button[disabled], button[aria-disabled=true]").length,
      estado: (li.querySelector(".forma-estado") || {}).textContent || "",
      falta: (li.querySelector(".forma-falta") || {}).textContent || "",
      amostras: li.querySelectorAll(".amostra i").length,
      raio: amostra ? getComputedStyle(amostra).borderTopLeftRadius : ""
    };
  });
  var saldo = document.getElementById("saldo");
  return { saldo: saldo && !saldo.closest("[hidden]") ? saldo.textContent : "", linhas: linhas, sai: document.documentElement.scrollWidth > window.innerWidth + 1 };
}
function porChave(st, key) {
  return st.linhas.filter(function (l) { return l.key === key; })[0] || {};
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
  if (!r.ve || r.texto !== "Moedas · 12" || !r.antes || !/^moedas\.html/.test(r.href)) e.push("Comunidade: «Moedas · 12» acima de «Meu mérito» (" + JSON.stringify(r) + ")");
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

CASOS.abrir = async function (escuro) {
  var e = [];
  var t = await abrir("moedas.html", { email: "registrado@exemplo.com", escuro: escuro });
  await t.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var st = await t.pagina.evaluate(estadoMoedas);
  if (st.saldo !== "Você tem 12 moedas.") e.push("moedas: saldo «Você tem 12 moedas.» (" + st.saldo + ")");
  if (st.linhas.map(function (l) { return l.key; }).join() !== "padrao,bolinha,folha,arco") e.push("moedas: 4 linhas na ordem da spec");
  var p = porChave(st, "padrao"), b = porChave(st, "bolinha"), f = porChave(st, "folha"), a = porChave(st, "arco");
  if (p.estado !== "Em uso" || p.preco !== "Grátis") e.push("moedas: Padrão grátis e «Em uso» " + JSON.stringify(p));
  if (b.botao !== "Trocar por 7 moedas" || b.botaoAlto < 44) e.push("moedas: Bolinha com «Trocar por 7 moedas» de 44 px " + JSON.stringify(b));
  if (f.falta !== "Faltam 2 moedas." || f.botao) e.push("moedas: Folha sem saldo diz «Faltam 2 moedas.», sem botão " + JSON.stringify(f));
  if (a.falta !== "Faltam 9 moedas." || a.botao) e.push("moedas: Arco «Faltam 9 moedas.» " + JSON.stringify(a));
  if (st.linhas.some(function (l) { return l.apagado; })) e.push("moedas: nenhum botão apagado");
  if (st.linhas.some(function (l) { return l.amostras !== 5; })) e.push("moedas: amostra de 5 quadrados");
  if (b.raio !== "50%" || p.raio !== "4px") e.push("moedas: a amostra mostra a forma (" + p.raio + ", " + b.raio + ")");
  if (st.sai) e.push("moedas: algo sai da tela");
  if (!(await t.pagina.evaluate(visivel, "#link-ajuda"))) e.push("moedas: sem o atalho de ajuda");
  if (t.erros.length) e.push("moedas: erro de script " + t.erros.join("; "));
  await print(t, "moedas" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
};

CASOS.saldos = async function () {
  var e = [];
  var v = await abrir("moedas.html", { email: "vazio@exemplo.com" });
  await v.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var sv = await v.pagina.evaluate(estadoMoedas);
  if (sv.saldo !== FRASES.vazio) e.push("moedas vazio: «" + FRASES.vazio + "» (" + sv.saldo + ")");
  if (porChave(sv, "bolinha").falta !== "Faltam 7 moedas.") e.push("moedas vazio: Bolinha «Faltam 7 moedas.»");
  await print(v, "moedas-vazio");
  await v.contexto.close();
  var u = await abrir("moedas.html", { email: "solo@exemplo.com" });
  await u.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var su = await u.pagina.evaluate(estadoMoedas);
  if (su.saldo !== "Você tem 1 moeda.") e.push("moedas: «Você tem 1 moeda.» (" + su.saldo + ")");
  await u.contexto.close();
  var seis = await abrir("moedas.html", { email: "estudo@exemplo.com" });
  await seis.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var s6 = await seis.pagina.evaluate(estadoMoedas);
  if (porChave(s6, "bolinha").falta !== "Falta 1 moeda.") e.push("moedas: «Falta 1 moeda.» com 6 moedas " + JSON.stringify(porChave(s6, "bolinha")));
  await print(seis, "moedas-sem-saldo");
  await seis.contexto.close();
  return e;
};

CASOS.trocar = async function (escuro) {
  var e = [];
  var email = escuro ? "academia@exemplo.com" : "duo@exemplo.com";
  var t = await abrir("moedas.html?cenario=troca-lenta", { email: email, escuro: escuro });
  await t.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
  await t.pagina.waitForTimeout(150);
  var d = await t.pagina.evaluate(function () {
    var dl = document.getElementById("dialogo-trocar");
    return { aberto: dl.open, titulo: document.getElementById("trocar-titulo").textContent, foco: document.activeElement && document.activeElement.id };
  });
  if (!d.aberto || d.titulo !== "Trocar 7 moedas pela forma Bolinha?" || d.foco !== "btn-cancelar-troca") e.push("trocar: confirmação com o foco em Cancelar " + JSON.stringify(d));
  if (PASTA_PRINTS) await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "moedas-confirmar" + (escuro ? "-escuro" : "") + ".png") });
  await t.pagina.click("#btn-cancelar-troca");
  await t.pagina.waitForTimeout(150);
  var depoisCancelar = await t.pagina.evaluate(function () { return { aberto: document.getElementById("dialogo-trocar").open, foco: document.activeElement && document.activeElement.className }; });
  if (depoisCancelar.aberto || !/btn-trocar/.test(depoisCancelar.foco || "")) e.push("trocar: Cancelar fecha e devolve o foco " + JSON.stringify(depoisCancelar));
  if (t.pedidosMoedas.some(function (x) { return /buy/.test(x); })) e.push("trocar: Cancelar não pode mandar nada");
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
  await t.pagina.click("#btn-confirmar-troca");
  await t.pagina.waitForTimeout(300);
  var durante = await t.pagina.evaluate(function () { var b = document.getElementById("btn-confirmar-troca"); return { desligado: b.disabled, texto: b.textContent.trim(), busy: b.getAttribute("aria-busy") }; });
  if (!durante.desligado || durante.texto !== "Trocando…" || durante.busy !== "true") e.push("trocar: durante o envio o botão fica desligado " + JSON.stringify(durante));
  await t.pagina.keyboard.press("Escape");
  await t.pagina.waitForTimeout(150);
  if (!(await t.pagina.evaluate(function () { return document.getElementById("dialogo-trocar").open; }))) e.push("trocar: Esc fechou a confirmação durante o envio");
  await t.pagina.waitForFunction(function () { return !document.getElementById("dialogo-trocar").open; }, null, { timeout: 6000 }).catch(function () {});
  var st = await t.pagina.evaluate(estadoMoedas);
  var b = porChave(st, "bolinha");
  if (st.saldo !== "Você tem 5 moedas.") e.push("trocar: saldo depois «Você tem 5 moedas.» (" + st.saldo + ")");
  if (b.botao !== "Usar" || porChave(st, "padrao").estado !== "Em uso") e.push("trocar: trocar não muda a forma em uso; aparece «Usar» " + JSON.stringify(b));
  var foco = await t.pagina.evaluate(function () { return document.activeElement && document.activeElement.className; });
  if (!/btn-usar/.test(foco || "")) e.push("trocar: o foco vai para «Usar» (" + foco + ")");
  if (t.pedidosMoedas.filter(function (x) { return /buy/.test(x); }).length !== 1) e.push("trocar: um toque, um pedido");
  /* Passo 2: Usar. */
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-usar');
  await t.pagina.waitForFunction(function () { var l = document.querySelector('.forma[data-forma="bolinha"] .forma-estado'); return !!l; }, null, { timeout: 4000 }).catch(function () {});
  var usado = await t.pagina.evaluate(function () {
    return { estado: (document.querySelector('.forma[data-forma="bolinha"] .forma-estado') || {}).textContent, guardada: localStorage.getItem("nexus_v2_forma"), attr: document.documentElement.getAttribute("data-forma") };
  });
  if (usado.estado !== "Em uso" || usado.guardada !== "bolinha" || usado.attr !== "bolinha") e.push("usar: Bolinha em uso e guardada " + JSON.stringify(usado));
  await print(t, "moedas-em-uso" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
};

/* A 200%: nada sai da tela, a lista e a confirmação cabem (claro e escuro). */
CASOS.zoom = async function (escuro) {
  var e = [];
  var t = await abrir("moedas.html", { email: "registrado@exemplo.com", escuro: escuro, zoom: true });
  await t.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var st = await t.pagina.evaluate(estadoMoedas);
  if (st.sai) e.push("moedas a 200%: algo sai da tela");
  var quebra = await t.pagina.evaluate(function () {
    return Array.prototype.filter.call(document.querySelectorAll(".forma button, .forma-nome, .forma-falta"), function (el) { return el.scrollWidth > el.clientWidth + 1; }).length;
  });
  if (quebra) e.push("moedas a 200%: texto cortado em " + quebra + " lugar(es)");
  if (porChave(st, "bolinha").botaoAlto < 44) e.push("moedas a 200%: botão com 44 px");
  if (PASTA_PRINTS) await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "moedas-200" + (escuro ? "-escuro" : "") + ".png") });
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
  await t.pagina.waitForTimeout(150);
  var d = await t.pagina.evaluate(function () {
    var dl = document.getElementById("dialogo-trocar").getBoundingClientRect();
    var bs = Array.prototype.map.call(document.querySelectorAll("#dialogo-trocar button"), function (b) { var r = b.getBoundingClientRect(); return { dentro: r.left >= dl.left - 1 && r.right <= dl.right + 1 && r.right <= window.innerWidth + 1, alto: r.height, cabe: b.scrollWidth <= b.clientWidth + 1 }; });
    return { cabe: dl.left >= -1 && dl.right <= window.innerWidth + 1, bs: bs, sai: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  if (!d.cabe || d.sai || d.bs.some(function (b) { return !b.dentro || b.alto < 44 || !b.cabe; })) e.push("confirmação a 200%: cabe na tela, botões de 44 px " + JSON.stringify(d));
  if (PASTA_PRINTS) await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "moedas-confirmar-200" + (escuro ? "-escuro" : "") + ".png") });
  await t.contexto.close();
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

async function erroAoAbrir(rotas, cenario, rotulo, esperado) {
  var t = await abrir("moedas.html" + (cenario ? "?cenario=" + cenario : ""), { email: "registrado@exemplo.com", rotas: rotas });
  var r = await t.pagina.evaluate(function () {
    return { texto: (document.getElementById("alerta-abrir") || {}).textContent, tentar: !!document.getElementById("btn-tentar").getClientRects().length, lista: !document.getElementById("vista-moedas").hidden };
  });
  await t.contexto.close();
  if ((r.texto || "").trim() !== esperado || !r.tentar || r.lista) return [rotulo + ": «" + esperado + "» com «Tentar de novo» (" + JSON.stringify(r) + ")"];
  return [];
}
CASOS.erros = async function (escuro) {
  var e = [];
  if (!escuro && !RAPIDO) {
    e = e.concat(await erroAoAbrir([], "moedas-erro", "abrir com 500", FRASES.erroAbrir));
    e = e.concat(await erroAoAbrir([], "moedas-503", "abrir com 503", FRASES.erroAbrir));
    e = e.concat(await erroAoAbrir([], "moedas-sem-rota", "abrir sem a rota", FRASES.erroAbrir));
  }
  var off = await abrir("moedas.html?rede=off", { email: "registrado@exemplo.com", escuro: escuro });
  var to = await off.pagina.evaluate(textoDe, "#alerta-abrir");
  if (to !== FRASES.semRedeAbrir) e.push("abrir sem internet: «" + FRASES.semRedeAbrir + "» (" + to + ")");
  if (off.pedidosMoedas.length) e.push("abrir sem internet: não pede nada");
  await print(off, "moedas-sem-internet" + (escuro ? "-escuro" : ""));
  await off.contexto.close();
  /* Troca com 500: a confirmação mostra o erro e o saldo não muda. */
  var t = await abrir("moedas.html?cenario=troca-erro", { email: "registrado@exemplo.com", escuro: escuro });
  await t.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  var antes = (await t.pagina.evaluate(estadoMoedas)).saldo;
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
  await t.pagina.click("#btn-confirmar-troca");
  await t.pagina.waitForSelector("#alerta-dialogo:not([hidden])", { timeout: 4000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () { var a = document.getElementById("alerta-dialogo"); return { texto: a.hidden ? "" : a.textContent.trim(), role: a.getAttribute("role"), botao: document.getElementById("btn-confirmar-troca").disabled }; });
  if (r.texto !== FRASES.erroTrocar || r.role !== "alert" || r.botao) e.push("trocar com 500: «" + FRASES.erroTrocar + "» " + JSON.stringify(r));
  await print(t, "moedas-erro-troca" + (escuro ? "-escuro" : ""));
  await t.pagina.click("#btn-cancelar-troca");
  if ((await t.pagina.evaluate(estadoMoedas)).saldo !== antes) e.push("trocar com 500: o saldo mudou");
  await t.contexto.close();
  if (!escuro && !RAPIDO) {
    /* Trocar sem internet: nada sai. */
    var so = await abrir("moedas.html", { email: "registrado@exemplo.com" });
    await so.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
    await so.pagina.evaluate(function () {
      window.__pedidos = 0;
      var original = window.fetch;
      window.fetch = function (url) { if (String(url).indexOf("/api/coins/") !== -1) window.__pedidos += 1; return original.apply(this, arguments); };
    });
    await so.contexto.setOffline(true);
    await so.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
    await so.pagina.click("#btn-confirmar-troca");
    await so.pagina.waitForTimeout(300);
    var tso = await so.pagina.evaluate(textoDe, "#alerta-dialogo");
    if (tso !== FRASES.semRede || await so.pagina.evaluate(function () { return window.__pedidos; })) e.push("trocar sem internet: «" + FRASES.semRede + "» e nenhum pedido (" + tso + ")");
    await so.contexto.close();
    /* Usar com 500. */
    var s = await login("duo-sem@exemplo.com");
    await pedir("POST", "/api/coins/buy", { shape: "bolinha" }, s.token);
    var u = await abrir("moedas.html?cenario=usar-erro", { email: "duo-sem@exemplo.com" });
    await u.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
    await u.pagina.click('.forma[data-forma="bolinha"] .btn-usar');
    await u.pagina.waitForSelector("#alerta-troca:not([hidden])", { timeout: 4000 }).catch(function () {});
    var ru = await u.pagina.evaluate(function () { return { texto: (document.getElementById("alerta-troca") || {}).textContent.trim(), uso: (document.querySelector('.forma[data-forma="padrao"] .forma-estado') || {}).textContent, botao: (document.querySelector('.forma[data-forma="bolinha"] .btn-usar') || {}).disabled }; });
    if (ru.texto !== FRASES.erroTrocar || ru.uso !== "Em uso" || ru.botao !== false) e.push("usar com 500: o Padrão continua em uso e o botão volta " + JSON.stringify(ru));
    await u.contexto.close();
  }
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
  var t = await abrir("meus-dados.html", { email: "registrado@exemplo.com", escuro: escuro });
  await t.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.waitForTimeout(300);
  var r = await t.pagina.evaluate(function () {
    var s = document.getElementById("secao-moedas");
    return { ve: !!(s && !s.hidden), saldo: (document.getElementById("moedas-saldo") || {}).textContent, forma: (document.getElementById("moedas-forma") || {}).textContent };
  });
  if (!r.ve || !/^Saldo: \d+$/.test(r.saldo || "") || !/^Forma da trilha: (Padrão|Bolinha|Folha|Arco)$/.test(r.forma || "")) e.push("Meus dados: saldo e forma " + JSON.stringify(r));
  if (PASTA_PRINTS) {
    await t.pagina.evaluate(function () { document.getElementById("secao-moedas").scrollIntoView({ block: "start" }); });
    await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "meus-dados-moedas" + (escuro ? "-escuro" : "") + ".png") });
  }
  await t.contexto.close();
  var velho = await abrir("meus-dados.html", { email: "registrado@exemplo.com", rotas: [[SO_MOEDAS, sem503]] });
  await velho.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  await velho.pagina.waitForTimeout(300);
  if (!(await velho.pagina.evaluate(function () { var s = document.getElementById("secao-moedas"); return !s || s.hidden; }))) e.push("Meus dados: sem as moedas no servidor, a seção some");
  await velho.contexto.close();
  return e;
};

/* Erro depois de o servidor gravar (a resposta se perdeu): o site pede o saldo
   de novo e mostra o que vale (Argos, #114). */
var rodadaGravou = 0;
CASOS.gravou = async function () {
  var e = [];
  rodadaGravou += 1;
  var email = "gravou-" + rodadaGravou + "@exemplo.com";
  var t = await abrir("moedas.html?cenario=troca-gravou-erro", { email: email });
  await t.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.click('.forma[data-forma="bolinha"] .btn-trocar');
  await t.pagina.click("#btn-confirmar-troca");
  await t.pagina.waitForFunction(function () { return !document.getElementById("dialogo-trocar").open; }, null, { timeout: 4000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () {
    return { aberto: document.getElementById("dialogo-trocar").open, saldo: document.getElementById("saldo").textContent, foco: document.activeElement && document.activeElement.className, usar: !!document.querySelector('.forma[data-forma="bolinha"] .btn-usar') };
  });
  if (r.aberto || r.saldo !== "Você tem 5 moedas." || !r.usar || !/btn-usar/.test(r.foco || "")) e.push("troca gravada com erro: pede o saldo de novo e leva ao «Usar» " + JSON.stringify(r));
  if (t.pedidosMoedas.filter(function (x) { return x === "GET /api/coins"; }).length < 2) e.push("troca gravada com erro: pede GET /api/coins de novo");
  await t.contexto.close();
  var u = await abrir("moedas.html?cenario=usar-gravou-erro", { email: email });
  await u.pagina.waitForSelector("#vista-moedas:not([hidden])", { timeout: 6000 }).catch(function () {});
  await u.pagina.click('.forma[data-forma="bolinha"] .btn-usar');
  await u.pagina.waitForSelector("#alerta-troca:not([hidden])", { timeout: 4000 }).catch(function () {});
  await u.pagina.waitForTimeout(300);
  var ru = await u.pagina.evaluate(function () {
    return { aviso: (document.getElementById("alerta-troca") || {}).textContent.trim(), uso: (document.querySelector('.forma[data-forma="bolinha"] .forma-estado') || {}).textContent, forma: localStorage.getItem("nexus_v2_forma") };
  });
  if (ru.aviso !== FRASES.erroTrocar || ru.uso !== "Em uso" || ru.forma !== "bolinha") e.push("usar gravado com erro: o aviso fica e a tela mostra a forma que vale " + JSON.stringify(ru));
  await u.contexto.close();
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
  { nome: "erro na troca sem pedir o saldo de novo", arquivo: "moedas.js", de: "  if (r && r.semRede) return;\n  var novos = await conferirDeNovo();\n  if (!novos || !estado.pendente) return;", para: "  return;\n  var novos;", casos: ["gravou"] },
  { nome: "erro no usar sem pedir o saldo de novo", arquivo: "moedas.js", de: "  if (r && r.semRede) return;\n  var novos = await conferirDeNovo();\n  if (!novos) return;", para: "  return;\n  var novos;", casos: ["gravou"] },
  { nome: "sair deixa a forma no aparelho", arquivo: "api.js", de: '      if (chave && chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema" && chave !== "nexus_v2_animacoes" && chave !== "nexus_v2_urso_acenou") localStorage.removeItem(chave);', para: '      if (chave && chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema" && chave !== "nexus_v2_animacoes" && chave !== "nexus_v2_urso_acenou" && chave !== "nexus_v2_forma") localStorage.removeItem(chave);', casos: ["sair"] },
  { nome: "linha das moedas com servidor antigo", arquivo: "comunidades.js", de: "      if (!isFinite(saldo) || saldo < 0) return;", para: "      if (!isFinite(saldo)) saldo = 0;", casos: ["entrada"] },
  { nome: "linha das moedas atrás do portão 18+", arquivo: "comunidades.js", de: '    if (qual === "idade") document.getElementById("vista-idade").appendChild(linha);', para: "    if (false) {}", casos: ["entrada"] },
  { nome: "sem saldo com botão apagado", arquivo: "moedas.js", de: "  } else if (f.falta > 0) {", para: "  } else if (false) {", casos: ["abrir"] },
  { nome: "trocar sem confirmação", arquivo: "moedas.js", de: '  abrirDialogo(document.getElementById("dialogo-trocar"));\n  document.getElementById("btn-cancelar-troca").focus();', para: '  abrirDialogo(document.getElementById("dialogo-trocar"));\n  confirmarTroca();', casos: ["trocar"] },
  { nome: "trocar já usa a forma", arquivo: "moedas.js", de: "    pintar(dados);\n    /* Trocar não muda", para: "    await NexusApi.usarForma(f.key); dados = lerDados((await NexusApi.moedas()).dados) || dados;\n    pintar(dados);\n    /* Trocar não muda", casos: ["trocar"] },
  { nome: "botão ligado durante a troca", arquivo: "moedas.js", de: "  b.disabled = ligado;", para: "", casos: ["trocar"] },
  { nome: "Esc fecha durante a troca", arquivo: "moedas.js", de: '    if (evento.key === "Escape" && estado.ocupado && d.open) {', para: "    if (false) {", casos: ["trocar"] },
  { nome: "forma muda o dia de hoje", arquivo: "trilha.css", de: '[data-forma="folha"] .trilha30 .s-f:not(.e-hoje) i,', para: '[data-forma="folha"] .trilha30 .e-hoje i,\n[data-forma="folha"] .trilha30 .s-f i,', casos: ["trilha"] },
  { nome: "Missão não confere a forma", arquivo: "missao.js", de: "  if (window.NexusForma && !semRedeAgora()) NexusForma.conferir();", para: "", casos: ["trilha"] },
  { nome: "Hoje não confere a forma", arquivo: "hoje.js", de: "  if (window.NexusForma && !semRedeAgora()) NexusForma.conferir();", para: "", casos: ["trilha"] },
  { nome: "sem internet esquece a forma", arquivo: "forma-trilha.js", de: "  aplicar(guardada());", para: "", casos: ["trilha"] },
  { nome: "erro de troca muda o saldo", arquivo: "moedas.js", de: "  var dados = r && r.ok ? lerDados(r.dados) : null;\n  if (dados) {\n    estado.pendente = null;", para: "  var dados = lerDados(r && r.dados) || Object.assign({}, estado.dados, { saldo: 0 });\n  if (dados) {\n    estado.pendente = null;", casos: ["erros"] },
  { nome: "sem internet abre com a frase errada", arquivo: "moedas.js", de: '      mostrarAviso(alerta, "rede", TM.semRedeAbrir);\n      mostrarVista("erro");', para: '      mostrarAviso(alerta, "rede", TM.semRede);\n      mostrarVista("erro");', casos: ["erros"] },
  { nome: "aviso da moeda com coins_earned 0", arquivo: "api.js", de: "    if (dados && dados.coins_earned === 1) sessionStorage", para: "    if (dados) sessionStorage", casos: ["ganho"] },
  { nome: "registro não guarda o ganho", arquivo: "checkin.js", de: "  if (resultado.ok) {\n    if (typeof nexusGuardarMoedaGanha === \"function\") nexusGuardarMoedaGanha(dados);\n    /* A nota", para: "  if (resultado.ok) {\n    /* A nota", casos: ["ganho"] },
  { nome: "Meus dados com servidor antigo", arquivo: "meus-dados.js", de: "  if (!isFinite(saldo) || saldo < 0) return;\n  secao.querySelectorAll", para: "  if (!isFinite(saldo)) saldo = 0;\n  secao.querySelectorAll", casos: ["meusDados"] }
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
    falhas = falhas.concat(await rodarCasos(["abrir", "trocar", "zoom", "trilha", "erros", "meusDados"], true));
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
var SALDOS = { "gravou-1@exemplo.com": 12, "gravou-2@exemplo.com": 12, "gravou-3@exemplo.com": 12, "gravou-4@exemplo.com": 12, "gravou-5@exemplo.com": 12, "recuperacao@exemplo.com": 40, "registrado@exemplo.com": 12, "solo@exemplo.com": 1, "estudo@exemplo.com": 6, "duo@exemplo.com": 12, "academia@exemplo.com": 12, "duo-sem@exemplo.com": 10, "esperando@exemplo.com": 8, "falta-1@exemplo.com": 9, "sem-idade@exemplo.com": 3 };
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
  console.log("ok: moedas (Comunidade fora do portão 18+, 4 linhas, sem saldo sem botão apagado, trocar com confirmação e usar em dois passos, trilha na forma em uso sem mudar hoje, erros calmos, sem internet sem pedido, ganho só com coins_earned 1, erro depois de gravar pede o saldo de novo, forma sai ao sair da conta, Meus dados, negados), " + reprovados + " mutantes reprovados, claro e escuro");
});
