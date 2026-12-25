/* A roupa do urso nas outras telas (Cantinho, spec da Clara de 23/12).
   - Hoje, Missão, Comunidade vazia, sem missão, novo título, dia livre e Dia 30: gorro
     no grupo da cabeça e cachecol antes dela, com os gestos de sempre; nada do chão.
   - Sem piscar: em nenhum quadro o urso aparece sem a roupa guardada.
   - O servidor mudou (outro aparelho): veste ou tira sem redesenhar o urso.
   - Sem internet e com erro, fica a cópia; sem a rota, sem roupa.
   - Crise e ajuda: nenhum urso, como antes. A roupa não vai em nenhum pedido
     (par, rival e comunidade não têm como ver). Resposta depois de sair não fica.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-roupa.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var raiz = path.join(__dirname, "..");
var falhas = [];
var PORTA = 0;
var PORTA_SITE = 0;
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";
function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }
function quer(ok, msg) { if (!ok) falhas.push(msg); }

/* ---------- 1. Leitura ---------- */
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v119"') !== -1, "o cache não está em nexus-v2-v119");
fs.readdirSync(raiz).filter(function (n) { return /\.(html|js)$/.test(n); }).forEach(function (n) {
  var t = ler(n);
  if (/cantinhoGuardado|nexus_v2_cantinho/.test(t)) quer(["urso.js", "moedas.js", "dia-30.js"].indexOf(n) !== -1, n + ": não pode ler a roupa do urso");
  if (/\.html$/.test(n) && /urso\.js/.test(t)) quer(["index.html", "hoje.html", "missao.html", "comunidade.html", "moedas.html", "novo-titulo.html", "dia-30.html"].indexOf(n) !== -1, n + ": tela sem urso");
});

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) { res.writeHead(404); return res.end(); }
    if (caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (r) { servidor.listen(0, "127.0.0.1", function () { PORTA_SITE = servidor.address().port; r(servidor); }); });
}
function portaLivre() {
  return new Promise(function (r) {
    var s = require("net").createServer();
    s.listen(0, "127.0.0.1", function () { var p = s.address().port; s.close(function () { r(p); }); });
  });
}
async function pedir(metodo, caminho, corpo, token) {
  var r = await fetch("http://127.0.0.1:" + PORTA + caminho, { method: metodo, headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}), body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, json: await r.json().catch(function () { return {}; }) };
}
async function esperarMock(n) {
  for (; n > 0; n--) {
    try { return await pedir("GET", "/api/notifications/vapid-key"); } catch (e) { await new Promise(function (r) { setTimeout(r, 100); }); }
  }
  throw new Error("mock não subiu");
}
async function login(email) {
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  return r.json;
}
function acharPlaywright() {
  var t = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < t.length; i++) { try { return require(t[i]).chromium; } catch (e) {} }
  return null;
}

var navegador = null;
var ROUPA = ["gorro", "cachecol", "caneca"];
var COPIA = JSON.stringify(ROUPA);
var COMUM = "semana-livre@exemplo.com";
var LIVRE = "dia-livre@exemplo.com";
var VAZIO = "vazio@exemplo.com";
var VAZIA = "comunidade.html?c=leitura&cenario=comunidade-vazia";
var TITULO = JSON.stringify({ name: "Praticante", level: 2, marks: 5 });
var PENDENTE = { nexus_v2_titulo_pendente: TITULO, nexus_v2_titulo_visto: TITULO };
var MOEDAS = /^GET .*\/api\/coins$/;

function json(status, corpo) {
  return function (route) { return route.fulfill({ status: status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(corpo) }); };
}
function doServidor(emUso) {
  return { balance: 5, in_use: "padrao", shapes: [{ key: "padrao", price: 0, owned: true, in_use: true, missing: 0 }], items: ["gorro", "cachecol", "caneca"].map(function (k) { return { key: k, price: 4, owned: true, in_use: emUso.indexOf(k) !== -1, missing: 0 }; }) };
}
function depois(ms, fazer) { return async function (route) { await new Promise(function (r) { setTimeout(r, ms); }); return fazer(route).catch(function () {}); }; }

/* o: email, escuro, largura, altura, escala, local, sessao, seq, lista, rotas, moedas (resposta), sorte, mutante, reduzido */
async function abrir(pagina, o) {
  o = o || {};
  var s = await login(o.email || COMUM);
  var ctx = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, deviceScaleFactor: o.escala || 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: o.escuro ? "dark" : "light", reducedMotion: o.reduzido ? "reduce" : "no-preference" });
  await ctx.addInitScript(function (d) {
    if (!sessionStorage.getItem("__ini")) {
      localStorage.setItem("nexus_v2_token", d.token);
      localStorage.setItem("nexus_v2_user", JSON.stringify(d.user || {}));
      localStorage.setItem("nexus_v2_aviso_perguntado", "1");
      Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
      Object.keys(d.sessao).forEach(function (k) { sessionStorage.setItem(k, d.sessao[k]); });
      sessionStorage.setItem("__ini", "1");
    }
    if (typeof d.sorte === "number") Math.random = function () { return d.sorte; };
    window.__gestos = [];
    window.__nus = [];
    document.addEventListener("animationstart", function (e) { if (/^(u[adchks]-|urso-passo)/.test(e.animationName)) window.__gestos.push(e.animationName); }, true);
    /* A cada quadro: o urso à vista já tem a roupa? */
    (function olhar() {
      Array.prototype.forEach.call(document.querySelectorAll('.urso, img[class*="urso-"]'), function (u) {
        if (u.getClientRects().length && !u.querySelector('[data-peca="gorro"]')) window.__nus.push(u.className || u.id);
      });
      requestAnimationFrame(olhar);
    })();
  }, Object.assign({}, s, { local: o.local || {}, sessao: o.sessao || {}, sorte: o.sorte }));
  var t = { ctx: ctx, erros: [], pedidos: [] };
  if (o.mutante) await ctx.route(new RegExp("/nexus-v2/" + o.mutante.arquivo.replace(/\./g, "\\.") + "(\\?|$)"), async function (route) {
    var r = await route.fetch().catch(function () { return null; });
    if (!r) return route.abort().catch(function () {});
    var texto = (await r.text()).replace(/\r\n/g, "\n");
    if (texto.indexOf(o.mutante.de) !== -1) o.mutante.usado = true;
    await route.fulfill({ response: r, body: texto.replace(o.mutante.de, function () { return o.mutante.para; }) }).catch(function () {});
  });
  await ctx.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    var linha = route.request().method() + " " + url.split("?")[0];
    t.pedidos.push(route.request().method() + " " + url + " " + (route.request().postData() || ""));
    var regras = (o.rotas || []).concat([[MOEDAS, o.moedas || depois(500, json(200, doServidor(ROUPA)))]]);
    for (var i = 0; i < regras.length; i++) if (regras[i][0].test(linha)) return regras[i][1](route);
    try {
      var r = await route.fetch({ url: url });
      if (/^GET .*\/streak$/.test(linha) && o.seq) return await route.fulfill({ response: r, json: Object.assign(await r.json(), o.seq) });
      if (/^GET .*\/api\/missions(\/\d+)?$/.test(linha) && o.lista) {
        var m = await r.json();
        (Array.isArray(m) ? m : [m]).forEach(function (x) { Object.assign(x, o.lista); });
        return await route.fulfill({ response: r, json: m });
      }
      await route.fulfill({ response: r });
    } catch (e) { await route.abort().catch(function () {}); }
  });
  ctx.setDefaultTimeout(8000);
  t.p = await ctx.newPage();
  t.p.on("pageerror", function (e) { t.erros.push(e.message); });
  await t.p.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pagina + (pagina.indexOf("?") === -1 ? "?" : "&") + "tema=" + (o.escuro ? "escuro" : "claro"), { waitUntil: "load" });
  if (o.semEspera) return t;
  await t.p.waitForFunction(function () { return !document.querySelector("#vista-carregando:not([hidden])"); });
  await t.p.waitForTimeout(o.espera || 800);
  return t;
}
/* Os ursos à vista, com as peças e o lugar delas no desenho. */
function ursos() {
  return {
    vista: Array.prototype.filter.call(document.querySelectorAll('.urso, img[class*="urso-"]'), function (u) { return u.getClientRects().length > 0; }).map(function (u) {
      var cabeca = u.querySelector(".uc-cabeca, .uk-cabeca, .ud-cabeca");
      var gorro = u.querySelector('[data-peca="gorro"]');
      var cachecol = u.querySelector('[data-peca="cachecol"]');
      return {
        pose: (u.getAttribute("data-pose") || "img").replace(/-mao$/, ""), pecas: Array.prototype.map.call(u.querySelectorAll("[data-peca]"), function (x) { return x.getAttribute("data-peca"); }).sort().join(),
        dentro: !!gorro && gorro.parentNode === cabeca && gorro === cabeca.lastElementChild, antes: !!cachecol && cachecol === cabeca.previousElementSibling,
        dorme: !!gorro && gorro.hasAttribute("transform"), mudo: !u.textContent.trim() && (u.getAttribute("aria-hidden") === "true" || u.getAttribute("alt") === ""), largura: u.offsetWidth || Math.round(u.getBoundingClientRect().width)
      };
    }),
    nus: window.__nus.length, gestos: Array.from(new Set(window.__gestos)).sort().join(), copia: localStorage.getItem("nexus_v2_cantinho"), sai: document.documentElement.scrollWidth > window.innerWidth + 1
  };
}
function ver(t) { return t.p.evaluate(ursos); }

/* [tela, pose, gestos, página, opções]: as cinco poses, cada uma onde ela já aparece. */
var DIFICIL = { today_done: true, difficult_days: [10] };
var FIM = { status: "completed", day: 31 };
var TELAS = [
  ["hoje-firme", "firme", "", "hoje.html", { local: { nexus_v2_urso_acenou: "HOJE" } }],
  ["hoje-contente", "contente", "uc-pulo", "hoje.html", { seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" } }],
  ["hoje-compreensivo", "compreensivo", "uk-inclina", "hoje.html", { seq: DIFICIL }],
  ["hoje-dia-livre", "dormindo", "ud-corpo,ud-sobe", "hoje.html", { email: LIVRE }],
  ["hoje-sem-missao", "acenando", "ua-aceno,ua-cabeca", "hoje.html", { email: VAZIO }],
  ["missao-firme", "firme", "", "missao.html", {}],
  ["missao-compreensivo", "compreensivo", "", "missao.html", { seq: DIFICIL }],
  ["missao-dia-livre", "dormindo", "ud-corpo,ud-sobe", "missao.html", { email: LIVRE }],
  ["comunidade-vazia", "acenando", "ua-aceno,ua-cabeca", VAZIA, { rotas: [[/^GET .*\/users\/me\/blocks/, json(200, { blocks: [] })]] }],
  ["novo-titulo", "contente", "uc-pulo", "novo-titulo.html", { local: PENDENTE, sessao: { nexus_v2_urso_pula: "1" } }],
  ["dia-30", "contente", "urso-passo", "dia-30.html", { escuro: true, lista: FIM, seq: { day: 31 } }]
];
function comRoupa(o, copia) {
  var local = Object.assign({}, copia ? { nexus_v2_cantinho: copia } : {}, o.local || {});
  if (local.nexus_v2_urso_acenou === "HOJE") {
    var d = new Date();
    local.nexus_v2_urso_acenou = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  return Object.assign({}, o, { local: local });
}

var CASOS = {};
CASOS.telas = async function (m) {
  var e = [];
  await emLotes(m && m.tela ? TELAS.filter(function (x) { return x[0] === m.tela; }) : TELAS, 3, async function (x) {
    var t = await abrir(x[3], Object.assign({ mutante: m }, comRoupa(x[4], COPIA)));
    var s = await ver(t);
    var u = s.vista[0] || {};
    if (s.vista.length !== 1 || u.pose !== x[1] || u.pecas !== "cachecol,gorro" || !u.dentro || !u.antes || !u.mudo || u.dorme !== (x[1] === "dormindo")) e.push(x[0] + ": o urso com gorro e cachecol no lugar " + JSON.stringify(s.vista));
    if (s.gestos !== x[2]) e.push(x[0] + ": os gestos de sempre (" + s.gestos + ")");
    if (s.nus) e.push(x[0] + ": o urso piscou sem a roupa (" + s.nus + " quadros)");
    if (s.sai || t.erros.length) e.push(x[0] + ": algo sai da tela ou erro " + t.erros[0]);
    await t.ctx.close();
  });
  return e;
};

/* A mão surpresa troca o desenho por um com braço: a roupa vai junto. */
CASOS.mao = async function (m) {
  var e = [];
  var t = await abrir("hoje.html", { mutante: m, sorte: 0, espera: 2600, local: { nexus_v2_cantinho: COPIA } });
  var s = await ver(t);
  if (s.gestos !== "uh-braco,uh-cabeca" || s.nus || !s.vista[0] || s.vista[0].pecas !== "cachecol,gorro") e.push("mão surpresa com a roupa " + JSON.stringify(s));
  await t.ctx.close();
  return e;
};

CASOS.conferir = async function (m) {
  var e = [];
  for (var x of TELAS.filter(function (y) { return /^(hoje-firme|missao-firme|dia-30)$/.test(y[0]); })) {
    /* Aparelho novo: o servidor diz que há gorro. O urso é o mesmo, sem redesenhar. */
    var t = await abrir(x[3], Object.assign({ mutante: m }, comRoupa(x[4], ""), { reduzido: true, espera: 100, moedas: depois(900, json(200, doServidor(["gorro"]))) }));
    await t.p.evaluate(function () { window.__svg = document.querySelector(".urso svg"); });
    if ((await ver(t)).vista[0].pecas) e.push(x[0] + ": roupa antes da resposta, sem cópia");
    await t.p.waitForTimeout(1100);
    var s = await ver(t);
    var mesmo = await t.p.evaluate(function () { return !window.__svg || window.__svg === Array.prototype.filter.call(document.querySelectorAll(".urso svg"), function (v) { return v.getClientRects().length; })[0]; });
    if (s.vista.length !== 1 || s.vista[0].pecas !== "gorro" || s.copia !== '["gorro"]' || !mesmo) e.push(x[0] + ": o gorro que veio do servidor " + JSON.stringify([s.vista, s.copia, mesmo]));
    await t.ctx.close();
    /* Tirou em outro aparelho. */
    t = await abrir(x[3], Object.assign({ mutante: m }, comRoupa(x[4], COPIA), { reduzido: true, moedas: json(200, doServidor([])) }));
    s = await ver(t);
    if (s.vista.length !== 1 || s.vista[0].pecas || s.copia !== "[]") e.push(x[0] + ": tirou em outro aparelho " + JSON.stringify([s.vista, s.copia]));
    await t.ctx.close();
  }
  /* Falhas: fica a cópia. Sem a rota ou sem items: sem roupa. */
  var antigo = doServidor([]);
  delete antigo.items;
  var respostas = { "500": [json(500, {}), true], "503 da sessão": [json(503, { code: "auth_unavailable" }), true], "404": [json(404, {}), false], "503 das moedas": [json(503, { code: "coins_unavailable" }), false], "servidor antigo": [json(200, antigo), false] };
  for (var nome of Object.keys(respostas)) {
    t = await abrir("hoje.html", { mutante: m, reduzido: true, moedas: respostas[nome][0], local: { nexus_v2_cantinho: COPIA } });
    s = await ver(t);
    if (s.vista.length !== 1 || !!s.vista[0].pecas !== respostas[nome][1] || t.erros.length) e.push("Hoje com " + nome + ": " + JSON.stringify([s.vista, t.erros[0]]));
    await t.ctx.close();
  }
  t = await abrir("hoje.html", { mutante: m, reduzido: true, local: { nexus_v2_cantinho: COPIA } });
  var antes = t.pedidos.length;
  await t.p.goto(t.p.url() + "&rede=off");
  await t.p.waitForTimeout(500);
  s = await ver(t);
  if (s.vista.some(function (u) { return u.pecas !== "cachecol,gorro"; }) || t.pedidos.slice(antes).some(function (p) { return /coins/.test(p); })) e.push("Hoje sem internet: a última roupa, sem pedido " + JSON.stringify(s.vista));
  await t.ctx.close();
  return e;
};

/* A resposta chega depois de sair, ou de entrar outra conta. */
CASOS.atrasada = async function (m) {
  var e = [];
  for (var outro of ["", "outra-conta"]) {
    var t = await abrir("hoje.html", { mutante: m, espera: 100, moedas: depois(900, json(200, Object.assign(doServidor(["gorro"]), { in_use: "folha" }))) });
    await t.p.evaluate(function (tk) { nexusLimparSessao(); if (tk) localStorage.setItem("nexus_v2_token", tk); }, outro);
    await t.p.waitForTimeout(1200);
    var r = await t.p.evaluate(function () { return [localStorage.getItem("nexus_v2_cantinho"), localStorage.getItem("nexus_v2_forma"), document.querySelectorAll("[data-peca]").length].join(); });
    if (r !== ",,0") e.push("resposta atrasada depois de " + (outro ? "trocar de conta" : "sair") + ": ficou (" + r + ")");
    await t.ctx.close();
  }
  return e;
};

/* Ajuda na tela: nenhum urso, com ou sem roupa. A tela de crise não tem peça. */
CASOS.ajuda = async function (m) {
  var e = [];
  var c = await abrir("crise.html", { mutante: m, local: { nexus_v2_cantinho: COPIA } });
  if (await c.p.evaluate(function () { return document.querySelectorAll('.urso, [data-peca], [class*="cg-"], img[src*="urso"]').length; })) e.push("crise.html: apareceu urso ou peça");
  if (c.pedidos.some(function (p) { return /coins/.test(p); })) e.push("crise.html: pediu as moedas");
  await c.ctx.close();
  for (var pg of ["hoje.html", "missao.html", VAZIA]) {
    var t = await abrir(pg, { mutante: m, local: { nexus_v2_cantinho: COPIA }, moedas: depois(1500, json(200, doServidor(["gorro"]))), rotas: [[/^GET .*\/users\/me\/blocks/, json(200, { blocks: [] })], [/^POST .*\/api\/feedback/, json(200, { crisis: true })]] });
    if ((await ver(t)).vista.length !== 1) e.push(pg + ": o urso tinha de estar à vista antes da ajuda");
    await t.p.evaluate(function () { return nexusPedir("/api/feedback", { message: "x" }, { auth: true }); });
    /* A roupa que chega depois não traz o urso de volta. */
    await t.p.waitForTimeout(1200);
    if ((await ver(t)).vista.length) e.push(pg + ": com a ajuda na tela, sem urso");
    await t.ctx.close();
  }
  return e;
};

/* O par, o rival e a comunidade não têm como ver: a roupa não sai em pedido nenhum,
   e a tela de quem não tem nada não mostra peça, mesmo com o outro vestido. */
CASOS.par = async function (m) {
  var e = [];
  for (var x of [["missao.html", "duo@exemplo.com"], ["missao.html", "rival-placar@exemplo.com"], ["hoje.html", "duo@exemplo.com"], ["comunidade.html?c=leitura", COMUM], ["conversa.html", "duo@exemplo.com"]]) {
    var t = await abrir(x[0], { email: x[1], mutante: m, local: { nexus_v2_cantinho: COPIA } });
    var vazou = t.pedidos.filter(function (p) { return /gorro|cachecol|caneca|cantinho/i.test(p); });
    if (vazou.length) e.push(x[0] + ": a roupa saiu num pedido " + vazou[0]);
    await t.ctx.close();
    /* O servidor nunca manda a roupa do par; se mandasse, a tela não usaria. */
    var o = await abrir(x[0], { email: x[1], mutante: m, moedas: json(200, doServidor([])), lista: { partner_cantinho_items: ROUPA, cantinho_items: ROUPA }, seq: { cantinho_items: ROUPA, partner: { cantinho_items: ROUPA } } });
    if (await o.p.evaluate(function () { return document.querySelectorAll("[data-peca]").length; })) e.push(x[0] + ": apareceu peça de outra pessoa");
    await o.ctx.close();
  }
  return e;
};

var MUTANTES = [
  { nome: "urso nasce sem roupa", caso: "telas", tela: "missao-firme", arquivo: "urso.js", de: "      vestir(caixa, cantinhoGuardado());\n", para: "" },
  { nome: "roupa só depois do servidor", caso: "telas", tela: "hoje-contente", arquivo: "urso.js", de: "      vestir(caixa, cantinhoGuardado());\n", para: "" },
  { nome: "gorro de frente no dormindo", caso: "telas", tela: "hoje-dia-livre", arquivo: "urso.js", de: 'caixa.getAttribute("data-pose") === "dormindo" ? "dormindo" : "frente"', para: '"frente"' },
  { nome: "Dia 30 com o <img>", caso: "telas", tela: "dia-30", arquivo: "dia-30.js", de: "vestirUrsoDoFim();\n", para: "" },
  { nome: "gorro fora da cabeça", caso: "telas", tela: "comunidade-vazia", arquivo: "urso.js", de: "        else cabeca.appendChild(g);", para: "        else cabeca.parentNode.appendChild(g);" },
  { nome: "mão surpresa sem roupa", caso: "mao", arquivo: "urso.js", de: "      vestir(caixa, cantinhoGuardado());\n", para: "      if (!/-mao$/.test(nome)) vestir(caixa, cantinhoGuardado());\n" },
  { nome: "não veste ao conferir", caso: "conferir", arquivo: "forma-trilha.js", de: "    if (U.guardarCantinho(emUso, dono)) U.vestirTela();", para: "    U.guardarCantinho(emUso, dono);" },
  { nome: "redesenha ao conferir", caso: "conferir", arquivo: "urso.js", de: "function (caixa) { vestir(caixa, lista); }", para: 'function (caixa) { var p = caixa.getAttribute("data-pose"); caixa.removeAttribute("data-pose"); colocar(caixa, p); }' },
  { nome: "erro tira a roupa", caso: "conferir", arquivo: "forma-trilha.js", de: "    if (!semRota && !(r.ok && r.dados)) return;", para: "    if (!(r.ok && r.dados)) semRota = true;" },
  { nome: "guardado conta como em uso", caso: "conferir", arquivo: "forma-trilha.js", de: "i.in_use === true", para: "i.owned === true" },
  { nome: "resposta atrasada fica", caso: "atrasada", arquivo: "forma-trilha.js", de: '      if (!dono || localStorage.getItem("nexus_v2_token") !== dono) return;', para: '      dono = localStorage.getItem("nexus_v2_token") || "x";' },
  { nome: "conferir traz o urso de volta na ajuda", caso: "ajuda", arquivo: "urso.js", de: "function (caixa) { vestir(caixa, lista); }", para: "function (caixa) { vestir(caixa, lista); caixa.hidden = false; }" },
  { nome: "roupa vai no pedido", caso: "par", arquivo: "forma-trilha.js", de: "      var r = await NexusApi.moedas();", para: '      nexusPedir("/api/users/me?c=" + localStorage.getItem("nexus_v2_cantinho"), null, { metodo: "GET", auth: true });\n      var r = await NexusApi.moedas();' }
];

async function emLotes(lista, n, fazer) {
  var fila = lista.slice();
  await Promise.all(Array.from({ length: n }, async function () { while (fila.length) await fazer(fila.shift()); }));
}

async function tirarPrints() {
  await emLotes(TELAS, 4, async function (x) {
    for (var escuro of x[0] === "dia-30" ? [true] : [false, true]) for (var tam of [["390", 390, 844, 2], ["320", 320, 640, 2]]) {
      var t = await abrir(x[3], Object.assign(comRoupa(x[4], COPIA), { escuro: escuro, largura: tam[1], altura: tam[2], escala: tam[3], reduzido: true }));
      await t.p.screenshot({ path: path.join(PASTA_PRINTS, "vestido-" + x[0] + "-" + (escuro ? "escuro" : "claro") + "-" + tam[0] + ".png") });
      await t.ctx.close();
    }
  });
}

(async function () {
  var chromium = acharPlaywright();
  if (!chromium) falhas.push("sem Playwright: a parte do navegador não rodou");
  else if (!falhas.length) {
    PORTA = await portaLivre();
    var mock = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { stdio: "ignore", env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }) });
    var site = await servirSite();
    try {
      await esperarMock(80);
      navegador = await chromium.launch();
      if (PASTA_PRINTS) { fs.mkdirSync(PASTA_PRINTS, { recursive: true }); await tirarPrints(); }
      await emLotes(Object.keys(CASOS), 4, async function (nome) {
        try { (await CASOS[nome]()).forEach(function (x) { falhas.push(x); }); } catch (erro) { falhas.push(nome + ": não rodou (" + erro.message.split("\n")[0] + ")"); }
      });
      if (!falhas.length) await emLotes(MUTANTES, 5, async function (m) {
        var r;
        try { r = await CASOS[m.caso](m); } catch (erro) { r = [erro.message]; }
        if (!m.usado) falhas.push("mutante «" + m.nome + "»: o trecho não existe mais no arquivo");
        else if (!r.length) falhas.push("mutante passou: " + m.nome);
        else if (process.env.NEXUS_VER) console.log(m.nome + " → " + r[0].slice(0, 120));
      });
    } catch (erro) {
      falhas.push("navegador: " + erro.message);
    } finally {
      if (navegador) await navegador.close();
      site.close();
      mock.kill();
    }
  }
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: roupa do urso em " + TELAS.length + " telas e na mão surpresa, sem piscar, conferida com o servidor, sem urso na ajuda, fora de todo pedido; " + MUTANTES.length + " mutantes reprovados");
})();
