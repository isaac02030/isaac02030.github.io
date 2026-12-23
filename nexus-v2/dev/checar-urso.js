/* Urso animado, leva 1 (reunião 18, 23/12).
   1. Leitura: só hoje.html e missao.html carregam urso.js/urso.css; só transform,
      sem laço, até 5 s; sem biblioteca, texto ou cor fixa no desenho; cache v107;
      Privacidade cita a escolha das animações.
   2. Os traços de dormindo e contente são os SVG finais que o Isaac viu (resumo
      sha256); acenando e «dizendo que sim» ficam fora deste PR.
   3. Navegador (mock local):
      - dia livre: dorme no Hoje (200 px, o do canto some) e na Missão (160 px),
        uma respiração de 4,8 s; claro #0B5F52 sem halo, escuro em degradê com halo;
      - negados do dormindo: dia da missão, sem o campo, já registrado, recuperação,
        encerrada, parada, erro, sem internet, crise no «quando e onde»;
      - registro comum: um pulinho de 1,1 s no Hoje; recarregar não repete;
      - negados do pulo: difícil, «passei do limite», não cumprido, crise, volta,
        ontem, resposta sem confirmação, passagem pela ajuda, sem internet;
      - dia difícil ou «passei do limite», nesta ou em outra missão: nenhum urso no
        canto, com e sem urso.js; não cumprido: nunca o contente;
      - erro forçado em qualquer função do urso: a tela abre inteira;
      - Animações desligadas e movimento reduzido: desenho parado; a escolha fica
        depois de sair; sem urso.js a tela funciona igual; 320 px a 200%.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-urso.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var crypto = require("crypto");
var spawn = require("child_process").spawn;

/* Portas livres, sorteadas pelo sistema: dois checadores ao mesmo tempo não brigam. */
var PORTA = 0;
var PORTA_SITE = 0;
function portaLivre() {
  return new Promise(function (r) {
    var s = require("net").createServer();
    s.listen(0, "127.0.0.1", function () { var p = s.address().port; s.close(function () { r(p); }); });
  });
}
var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }
function quer(ok, msg) { if (!ok) falhas.push(msg); }
function semComentarios(t) { return t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, ""); }

/* ---------- 1. Leitura ---------- */
var COM_URSO = ["hoje.html", "missao.html"];
fs.readdirSync(raiz).filter(function (n) { return /\.html$/.test(n); }).forEach(function (nome) {
  var html = semComentarios(ler(nome));
  var tem = /urso\.(js|css)/.test(html);
  if (COM_URSO.indexOf(nome) === -1) quer(!tem, nome + ": não pode carregar o urso (telas proibidas da ata 18)");
  else {
    quer(html.indexOf('<script src="urso.js"></script>') !== -1 && html.indexOf('<link rel="stylesheet" href="urso.css">') !== -1, nome + ": falta urso.js ou urso.css");
    quer(/<div class="urso-livre" id="urso-livre" aria-hidden="true" hidden><\/div>/.test(html), nome + ": o lugar do urso começa vazio, escondido e aria-hidden");
  }
});
var css = semComentarios(ler("urso.css"));
var js = ler("urso.js");
quer(!/infinite/.test(css), "urso.css: nada em laço");
var animacoes = css.match(/animation:[^;]+;/g) || [];
quer(animacoes.length >= 4, "urso.css: não achei os gestos");
animacoes.filter(function (a) { return !/none/.test(a); }).forEach(function (a) {
  var d = a.match(/ ([0-9.]+)s /);
  quer(d && Number(d[1]) <= 5 && / 1;$/.test(a), "urso.css: o gesto dura até 5 s e roda uma vez (" + a + ")");
});
(css.match(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})+\s*\}/g) || []).forEach(function (k) {
  (k.match(/\{([^{}]*)\}/g) || []).forEach(function (q) {
    quer(q.slice(1, -1).split(";").every(function (d) { return !d.trim() || /^\s*transform\s*:/.test(d); }), "urso.css: só transform se mexe (" + q + ")");
  });
});
quer(/@media \(prefers-reduced-motion: reduce\)[\s\S]*ud-corpo[\s\S]*uc-pulo[\s\S]*animation: none/.test(css), "urso.css: movimento reduzido desliga os gestos");
quer(!/innerHTML|fetch\(|XMLHttp|https?:\/\/(?!www\.w3\.org)/.test(semComentarios(js)), "urso.js: sem innerHTML, sem rede e sem biblioteca");
var caixaVm = { window: {} };
vm.runInNewContext(js, caixaVm);
var POSES = caixaVm.window.NexusUrso.POSES;
quer(Object.keys(POSES).sort().join() === "contente,dormindo,firme", "poses: firme, contente e dormindo");
Object.keys(POSES).forEach(function (nome) {
  var d = POSES[nome].desenho;
  quer(!/#(?!000\))[0-9a-f]{3,8}|rgba?\(|style=|\bid=|<text|<image|<script|href|\son\w+=/i.test(d), "pose " + nome + ": sem cor fixa, id, style, texto, bitmap ou link");
  quer(d.length <= 3200, "pose " + nome + ": passou de 3,1 KB");
});
var FINAIS = {
  dormindo: "f58ed4709d680f3852c40b7156faa1f5a976df020051c428086f08ade891b035",
  contente: "34361a26ab7e42bcf2a04aab1229b671fcfda7ee98731c8324b474d0f3860457"
};
Object.keys(FINAIS).forEach(function (nome) {
  quer(crypto.createHash("sha256").update(POSES[nome].desenho).digest("hex") === FINAIS[nome], "pose " + nome + ": o traço não é o SVG final que o Isaac viu");
});
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v107"') !== -1, "o cache não está em nexus-v2-v107");
["./urso.js", "./urso.css"].forEach(function (a) { quer(sw.indexOf('"' + a + '"') !== -1, "sw.js não guarda " + a); });
quer(ler("privacidade.html").indexOf("preferências (tema, se as animações estão desligadas,") !== -1, "a Privacidade tem de citar a escolha das animações");
/* O que vai para a cópia do dia no aparelho não leva a recaída. */
quer(!/recaida/i.test(ler("hoje.js").slice(ler("hoje.js").indexOf("function guardarCache("), ler("hoje.js").indexOf("function lerCache("))), "hoje.js: a recaída não pode ir para a cópia do aparelho");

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
  var t = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < t.length; i++) { try { return require(t[i]).chromium; } catch (e) {} }
  return null;
}
var navegador = null;
var LIVRE = "dia-livre@exemplo.com";
var COMUM = "semana-livre@exemplo.com";

/* o: email, escuro, largura, altura, escala, reduzido, local, sessao, extra (busca),
   seq (muda a resposta do /streak), lista (muda cada missão), posta (resposta do registro),
   mutante, sem (arquivo que falha), rotas. Nada é gravado no mock: o registro é respondido aqui. */
async function abrir(pagina, o) {
  o = o || {};
  var s = await login(o.email || LIVRE);
  var ctx = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, deviceScaleFactor: o.escala || 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: o.escuro ? "dark" : "light", reducedMotion: o.reduzido ? "reduce" : "no-preference" });
  await ctx.addInitScript(function (d) {
    try {
      if (!sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", d.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(d.user || {}));
        localStorage.setItem("nexus_v2_aviso_perguntado", "1");
        Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
        Object.keys(d.sessao).forEach(function (k) { sessionStorage.setItem(k, d.sessao[k]); });
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
    window.__gestos = [];
    document.addEventListener("animationstart", function (e) { if (/^u[dc]-/.test(e.animationName)) window.__gestos.push(e.animationName); }, true);
  }, Object.assign({}, s, { local: o.local || {}, sessao: o.sessao || {} }));
  /* quebra: "gesto" estoura dentro do mexer; "tudo" estoura em toda função do urso. */
  if (o.quebra) await ctx.addInitScript(function (qual) {
    window.__quebrou = 0;
    function estoura() { window.__quebrou += 1; throw new Error("erro forçado"); }
    if (qual === "gesto") { window.IntersectionObserver = estoura; return; }
    var real;
    Object.defineProperty(window, "NexusUrso", { get: function () { return real; }, set: function (v) { real = {}; Object.keys(v).forEach(function (k) { real[k] = typeof v[k] === "function" ? estoura : v[k]; }); } });
  }, o.quebra);
  var t = { ctx: ctx, erros: [], registrou: false, mutou: false, marcou: false };
  if (o.mutante) await ctx.route("**/nexus-v2/" + o.mutante.arquivo, async function (route) {
    var r = await route.fetch();
    var texto = (await r.text()).replace(/\r\n/g, "\n");
    /* mais: segundo trecho no mesmo arquivo, quando há duas travas para a mesma regra. */
    var trocas = [o.mutante].concat(o.mutante.mais || []);
    if (trocas.every(function (x) { return texto.indexOf(x.de) !== -1; })) { t.mutou = true; o.mutante.usado = true; }
    trocas.forEach(function (x) { texto = texto.replace(x.de, function () { return x.para; }); });
    await route.fulfill({ response: r, body: texto });
  });
  if (o.sem) await ctx.route("**/nexus-v2/" + o.sem, function (route) { return route.fulfill({ status: 404, body: "" }); });
  await ctx.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    var metodo = route.request().method();
    var regras = o.rotas || [];
    for (var i = 0; i < regras.length; i++) if (regras[i][0].test(metodo + " " + url)) return regras[i][1](route);
    try {
      if (metodo === "POST" && /\/api\/checkins(\?|$)/.test(url) && o.posta) {
        t.registrou = !o.posta.crisis;
        return await route.fulfill({ status: 201, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(o.posta) });
      }
      var r = await route.fetch({ url: url });
      if (metodo === "GET" && /\/streak(\?|$)/.test(url)) {
        var seq = await r.json();
        if (t.registrou && !o.ontem) seq.today_done = true;
        if (typeof o.seq === "function") o.seq(seq);
        else Object.assign(seq, o.seq || {});
        if (o.semCampo) delete seq.today_is_mission_day;
        return await route.fulfill({ response: r, json: seq });
      }
      if (o.naoCumprido && metodo === "GET" && /\/api\/checkins\/\d+(\?|$)/.test(url)) {
        var prog = await r.json();
        var meu = Object.keys(prog.progress || {}).map(function (k) { return prog.progress[k]; })[0];
        if (meu && Array.isArray(meu.checkins)) {
          meu.checkins = meu.checkins.filter(function (x) { return Number(x.day) !== 10; }).concat({ day: 10, completed: false });
          t.marcou = true;
        }
        return await route.fulfill({ response: r, json: prog });
      }
      if (o.lista && metodo === "GET" && /\/api\/missions(\/\d+)?(\?|$)/.test(url)) {
        var m = await r.json();
        (Array.isArray(m) ? m : [m]).forEach(function (x) { Object.assign(x, o.lista); });
        return await route.fulfill({ response: r, json: m });
      }
      return await route.fulfill({ response: r });
    } catch (e) { return route.abort().catch(function () {}); }
  });
  ctx.setDefaultTimeout(5000);
  t.p = await ctx.newPage();
  t.p.on("pageerror", function (e) { t.erros.push(e.message); });
  t.ir = async function (pg) {
    await t.p.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pg + (pg.indexOf("?") === -1 ? "?" : "&") + "tema=" + (o.escuro ? "escuro" : "claro") + (o.extra || ""), { waitUntil: "load" });
    await t.pronto();
  };
  t.pronto = async function () {
    await t.p.waitForFunction(function () { var c = document.getElementById("conteudo"); return !!c && c.getAttribute("aria-busy") !== "true" && !document.querySelector("#vista-carregando:not([hidden])"); });
    await t.p.waitForTimeout(450);
  };
  await t.ir(pagina);
  return t;
}
function estado() {
  function ve(el) { return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden"); }
  var livre = document.getElementById("urso-livre");
  var canto = document.getElementById("urso-hoje");
  var alvo = ve(livre) ? livre : canto;
  var r = alvo ? alvo.getBoundingClientRect() : { width: 0, height: 0 };
  var g = alvo && alvo.querySelector("svg > g");
  return {
    caminho: location.pathname.split("/").pop(),
    vista: (document.querySelector(".vista:not([hidden])") || {}).id || "",
    dorme: ve(livre) && livre.getAttribute("data-pose") === "dormindo",
    canto: ve(canto) ? canto.getAttribute("data-pose") || (canto.getAttribute("src") || "").replace(/.*urso-|\.svg/g, "") : "",
    largura: alvo ? alvo.offsetWidth : 0, altura: alvo ? alvo.offsetHeight : 0, dentro: r.left >= -1 && r.right <= window.innerWidth + 1,
    gestos: window.__gestos.slice(),
    tempos: document.getAnimations().filter(function (a) { return /^u[dc]-/.test(a.animationName || ""); }).map(function (a) { var t = a.effect.getComputedTiming(); return t.duration + "x" + t.iterations; }),
    mudo: !!alvo && alvo.getAttribute("aria-hidden") === "true" && !alvo.textContent.trim(),
    tons: alvo ? Array.prototype.map.call(alvo.querySelectorAll("stop[class]"), function (s) { return getComputedStyle(s).stopColor; }).join("|") : "",
    traco: g ? getComputedStyle(g).stroke : "",
    idsRepetidos: (function () { var ids = Array.prototype.map.call(document.querySelectorAll("[id]"), function (x) { return x.id; }); return ids.length - new Set(ids).size; })(),
    preenche: alvo && alvo.querySelector("[fill=currentColor]") ? getComputedStyle(alvo.querySelector("[fill=currentColor]")).fill : "",
    halo: alvo ? getComputedStyle(alvo).filter : "",
    sinal: sessionStorage.getItem("nexus_v2_urso_pula"),
    frase: (document.getElementById("estado") || document.getElementById("minimo") || {}).textContent || ""
  };
}
async function ver(t) { return t.p.evaluate(estado); }
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.p.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}

var CHECKIN_OK = { checkin: { completed: true, difficult: false }, day: 10, already_done: false, relapse: false, note_saved: false };
var CASOS = {};

CASOS.dorme = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    for (var par of [["hoje.html", 200, 147], ["missao.html", 160, 117]]) {
      var t = await abrir(par[0], { escuro: escuro, mutante: m });
      await t.p.waitForFunction(function () { return window.__gestos.length > 0; }, null, { timeout: 2000 }).catch(function () {});
      var s = await ver(t);
      var onde = par[0] + (escuro ? " escuro" : " claro");
      if (!s.dorme || s.canto) e.push(onde + ": só o urso dormindo no dia livre (" + s.dorme + ", canto " + s.canto + ")");
      if (s.largura !== par[1] || s.altura !== par[2]) e.push(onde + ": tamanho " + s.largura + "x" + s.altura);
      if (!s.mudo) e.push(onde + ": decorativo, aria-hidden e sem texto");
      if (!s.gestos.length || s.gestos.some(function (g) { return !/^ud-(corpo|sobe)$/.test(g); })) e.push(onde + ": falta a respiração (" + s.gestos + ")");
      if (!s.tempos.length || s.tempos.some(function (x) { return x !== "4800x1"; })) e.push(onde + ": respiração de 4,8 s, uma vez (" + s.tempos + ")");
      if (escuro ? s.tons !== "rgb(45, 242, 208)|rgb(61, 216, 255)" || !/drop-shadow/.test(s.halo) : s.tons !== "rgb(11, 95, 82)|rgb(11, 95, 82)" || s.halo !== "none") e.push(onde + ": cor ou halo (" + s.tons + ", " + s.halo + ")");
      if (!/url\("?#urso-tinta-\d+"?\)/.test(s.traco) || s.idsRepetidos) e.push(onde + ": um degradê com id próprio por urso (" + s.traco + ", " + s.idsRepetidos + ")");
      if (s.preenche !== (escuro ? "rgb(45, 242, 208)" : "rgb(11, 95, 82)")) e.push(onde + ": cor do nariz " + s.preenche);
      if (t.erros.length) e.push(onde + ": erro de script " + t.erros[0]);
      await t.ctx.close();
    }
  }
  return e;
};

/* Casos negados do dormindo: nenhum pode mostrar o urso dormindo. */
var NEGADOS = {
  "dia da missão": { email: COMUM },
  "sem o campo do servidor": { semCampo: true },
  "já registrado": { seq: { today_done: true } },
  "recuperação": { seq: { recovery_needed: true } },
  "missão parada": { lista: { status: "waiting" } },
  "missão encerrada": { lista: { status: "completed" } },
  "ciclo passou do fim": { seq: { day: 31 }, lista: { day: 31 }, sessao: { nexus_v2_adiar_fim: "1" } },
  "erro no servidor": { rotas: [[/^GET .*\/streak/, function (r) { return r.fulfill({ status: 500, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: "{}" }); }]] }
};
CASOS.naoDorme = async function (m) {
  var e = [];
  await Promise.all(Object.keys(NEGADOS).map(async function (nome) {
    for (var pg of ["hoje.html", "missao.html"]) {
      var t = await abrir(pg, Object.assign({ mutante: m }, NEGADOS[nome]));
      var s = await ver(t);
      if (s.dorme || s.gestos.length) e.push(pg + ": " + nome + " não pode ter urso dormindo");
      if (nome === "já registrado" && pg === "hoje.html" && s.canto !== "contente") e.push("Hoje: registrou no dia livre, volta o contente");
      if (t.erros.length) e.push(pg + " (" + nome + "): erro de script " + t.erros[0]);
      await t.ctx.close();
    }
  }));
  return e;
};

CASOS.semRede = async function (m) {
  var e = [];
  for (var pg of ["hoje.html", "missao.html"]) {
    var t = await abrir(pg, { mutante: m });
    if (!(await ver(t)).dorme) e.push(pg + ": a cópia com rede tinha de dormir (o caso sem rede não valeria)");
    await t.ir(pg + "?rede=off");
    var s = await ver(t);
    if (s.vista !== "vista-dia" && s.vista !== "vista-missao") e.push(pg + ": sem internet abre a cópia guardada (" + s.vista + ")");
    if (s.dorme || s.canto) e.push(pg + ": sem internet, no claro, não tem urso");
    await t.ctx.close();
  }
  return e;
};

/* Aba Missão: crise no «quando e onde» tira o urso da tela. */
CASOS.criseNaMissao = async function (m) {
  var e = [];
  var t = await abrir("missao.html", { mutante: m, rotas: [[/^(PATCH|PUT) .*\/api\/missions/, function (r) { return r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ saved: false, crisis: true, message: "Texto de ajuda." }) }); }]] });
  await t.p.click("#btn-editar-janela");
  await t.p.fill("#campo-janela", "terças às 20h");
  await t.p.click("#btn-guardar-janela");
  await t.p.waitForFunction(function () { return document.getElementById("janela-alerta").textContent === "Texto de ajuda."; });
  if ((await ver(t)).dorme) e.push("Missão: com a frase de crise na tela, o urso tem de sair");
  await t.ctx.close();
  return e;
};

async function registrar(o) {
  var t = await abrir("checkin.html" + (o.ontem ? "?for_day=yesterday" : ""), Object.assign({ email: COMUM }, o));
  await t.p.fill("#nota", "Fiz a minha parte hoje com calma");
  await t.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
  await t.p.waitForURL(o.posta.crisis ? /crise/ : /hoje/, { timeout: 5000 });
  if (!o.posta.crisis) await t.pronto();
  return t;
}
CASOS.pula = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await registrar({ posta: CHECKIN_OK, mutante: m, escuro: escuro });
    var s = await ver(t);
    var onde = "registro comum" + (escuro ? " escuro" : " claro");
    if (s.canto !== "contente" || s.dorme || s.largura !== 76) e.push(onde + ": urso contente de 76 px no canto (" + s.canto + ", " + s.largura + ")");
    if (s.gestos.join() !== "uc-pulo" || s.tempos.join() !== "1100x1") e.push(onde + ": um pulinho de 1,1 s (" + s.gestos + " " + s.tempos + ")");
    if (s.sinal !== null) e.push(onde + ": o sinal tem de sumir depois de usado");
    await t.p.reload({ waitUntil: "load" });
    await t.pronto();
    s = await ver(t);
    if (s.canto !== "contente" || s.gestos.length) e.push(onde + ": recarregar não repete (" + s.gestos + ")");
    if (t.erros.length) e.push(onde + ": erro de script " + t.erros[0]);
    await t.ctx.close();
  }
  return e;
};

function com(mudar) { return Object.assign({}, CHECKIN_OK, mudar); }
var SEM_PULO = {
  "dia difícil": { posta: com({ checkin: { completed: true, difficult: true } }) },
  "dia difícil (coluna do banco)": { posta: com({ checkin: { completed: true, is_difficult: true } }) },
  "passei do limite": { posta: com({ relapse: true }) },
  "não cumprido": { posta: com({ checkin: { completed: false } }) },
  "sem confirmação do servidor": { posta: { note_saved: false } },
  "volta da recuperação": { posta: CHECKIN_OK, sessao: { nexus_v2_origem_recuperacao: "1" } },
  "registro de ontem": { posta: CHECKIN_OK, ontem: true }
};
CASOS.naoPula = async function (m) {
  var e = [];
  await Promise.all(Object.keys(SEM_PULO).map(async function (nome) {
    var t = await registrar(Object.assign({ mutante: m }, SEM_PULO[nome]));
    var s = await ver(t);
    if (s.gestos.length) e.push(nome + ": o urso não pula");
    if (s.sinal !== null) e.push(nome + ": não pode sobrar sinal");
    await t.ctx.close();
  }));
  /* Crise: abre a ajuda, sem sinal, e o Hoje depois não pula. */
  var c = await registrar({ posta: com({ crisis: true, crisis_level: "alto" }), sessao: { nexus_v2_urso_pula: "1" }, mutante: m });
  if (await c.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_pula") !== null || !!document.querySelector("[class*=urso]"); })) e.push("crise: sem sinal e sem urso na ajuda");
  await c.ctx.close();
  var d = await abrir("dia-dificil.html", { email: COMUM, sessao: { nexus_v2_urso_pula: "1" }, mutante: m });
  if (await d.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_pula"); }) !== null) e.push("dia difícil: um sinal antigo tem de sumir ao abrir");
  await d.ctx.close();
  return e;
};

/* O sinal no Hoje: vale com o dia feito e comum; nos outros casos some sem pulo. */
CASOS.sinalNoHoje = async function (m) {
  var e = [];
  var sinal = { nexus_v2_urso_pula: "1" };
  var vale = await abrir("hoje.html", { email: COMUM, sessao: sinal, seq: { today_done: true }, mutante: m });
  if ((await ver(vale)).gestos.join() !== "uc-pulo") e.push("Hoje: com o sinal e o dia feito, pula");
  await vale.ctx.close();
  var casos = {
    "difícil hoje": { seq: { today_done: true, difficult_days: [10] } },
    "passei do limite hoje": { seq: { today_done: true, relapse_days: [10] } },
    "sem registro hoje": {},
    "sem internet": { seq: { today_done: true }, semRede: true },
    "veio da ajuda": { seq: { today_done: true }, daCrise: true }
  };
  await Promise.all(Object.keys(casos).map(async function (nome) {
    var c = casos[nome];
    var t = await abrir(c.daCrise ? "crise.html" : "hoje.html", { email: COMUM, seq: c.seq, sessao: c.semRede || c.daCrise ? {} : sinal, mutante: m });
    if (c.semRede || c.daCrise) {
      await t.p.evaluate(function () { sessionStorage.setItem("nexus_v2_urso_pula", "1"); });
      if (c.semRede) await t.ir("hoje.html?rede=off");
      else {
        await t.p.evaluate(function () { location.href = "hoje.html?tema=claro"; });
        await t.p.waitForURL(/hoje/);
        await t.pronto();
      }
    }
    var s = await ver(t);
    if (s.caminho !== "hoje.html" || s.vista !== "vista-dia") e.push(nome + ": o Hoje não abriu (" + s.caminho + " " + s.vista + ")");
    if (s.gestos.length) e.push(nome + ": o urso não pula");
    if (s.sinal !== null) e.push(nome + ": o sinal some na primeira leitura");
    await t.ctx.close();
  }));
  return e;
};

CASOS.parado = async function (m) {
  var e = [];
  var modos = { "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } }, "movimento reduzido": { reduzido: true } };
  for (var nome of Object.keys(modos)) {
    for (var pg of ["hoje.html", "missao.html"]) {
      var t = await abrir(pg, Object.assign({ mutante: m }, modos[nome]));
      var s = await ver(t);
      if (!s.dorme || s.gestos.length) e.push(pg + ", " + nome + ": o desenho aparece parado (" + s.dorme + ", " + s.gestos + ")");
      await t.ctx.close();
    }
    var f = await abrir("hoje.html", Object.assign({ mutante: m, email: COMUM, seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" } }, modos[nome]));
    var h = await ver(f);
    if (h.canto !== "contente" || h.gestos.length) e.push("dia registrado, " + nome + ": contente e parado");
    await f.ctx.close();
  }
  return e;
};

CASOS.ajustes = async function (m) {
  var e = [];
  var t = await abrir("ajustes.html", { mutante: m });
  function sw() {
    var b = document.getElementById("sw-animacoes");
    return [b.getAttribute("role"), b.getAttribute("aria-checked"), document.getElementById("animacoes-estado").textContent, localStorage.getItem("nexus_v2_animacoes")].join("|");
  }
  var pedidos = 0;
  t.p.on("request", function (r) { if (/localhost:3000/.test(r.url())) pedidos += 1; });
  await t.p.waitForTimeout(300);
  pedidos = 0;
  if (await t.p.evaluate(sw) !== "switch|true|Ligadas neste aparelho|") e.push("Ajustes: ligada por padrão (" + await t.p.evaluate(sw) + ")");
  await t.p.click("#sw-animacoes");
  if (await t.p.evaluate(sw) !== "switch|false|Desligadas neste aparelho|nao") e.push("Ajustes: desligar (" + await t.p.evaluate(sw) + ")");
  if (pedidos) e.push("Ajustes: a escolha não vai ao servidor");
  if ((await t.p.locator("#sw-animacoes").boundingBox()).height < 48) e.push("Ajustes: alvo menor que 48 px");
  await t.p.reload({ waitUntil: "load" });
  if (!/\|false\|/.test(await t.p.evaluate(sw))) e.push("Ajustes: a escolha não ficou guardada");
  /* Sair da conta limpa a sessão, não a escolha do aparelho. */
  await t.p.evaluate(function () { nexusLimparSessao(); });
  if (await t.p.evaluate(function () { return localStorage.getItem("nexus_v2_animacoes") + "|" + localStorage.getItem("nexus_v2_token"); }) !== "nao|null") e.push("Ajustes: depois de sair, a escolha continua e a sessão some");
  await t.p.click("#sw-animacoes");
  if (!/\|true\|Ligadas neste aparelho\|$/.test(await t.p.evaluate(sw))) e.push("Ajustes: ligar de novo");
  await t.ctx.close();
  return e;
};

/* Sem o script, tudo igual ao que era. */
CASOS.semScript = async function (m) {
  var e = [];
  var o = { sem: "urso.js", escuro: true, mutante: m };
  var livre = await abrir("hoje.html", o);
  var s = await ver(livre);
  if (s.dorme || s.canto !== "firme" || !/dia livre/i.test(s.frase) || livre.erros.length) e.push("Hoje sem urso.js: a frase e o <img> firme (" + JSON.stringify([s.canto, s.frase, livre.erros]) + ")");
  await livre.ctx.close();
  var feito = await abrir("hoje.html", Object.assign({ email: COMUM, seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" } }, o));
  s = await ver(feito);
  if (s.canto !== "contente" || feito.erros.length) e.push("Hoje sem urso.js: o <img> contente");
  await feito.ctx.close();
  var mi = await abrir("missao.html", o);
  s = await ver(mi);
  if (s.vista !== "vista-missao" || s.dorme || mi.erros.length) e.push("Missão sem urso.js: abre igual");
  await mi.ctx.close();
  return e;
};

/* Dia difícil, «passei do limite» (nesta ou em outra missão do dia): nenhum urso
   no canto. Nos dois temas, com e sem urso.js. */
var TRES = "tres-todas@exemplo.com";
var FEITAS = "hoje-todas-registradas@exemplo.com";
var SOME = {
  "dia difícil": { email: COMUM, seq: { today_done: true, difficult_days: [10] } },
  "passei do limite": { email: COMUM, seq: { today_done: true, relapse_days: [10] } },
  "outra missão em dia difícil": { email: TRES },
  "outra missão no limite": { email: FEITAS, seq: function (s) {
    /* A aberta está no dia 12: só a outra passou do limite. */
    if (s.today_done && s.day !== 12) s.relapse_days = [s.day];
  } }
};
CASOS.some = async function (m) {
  var e = [];
  var lista = [];
  Object.keys(SOME).forEach(function (nome) {
    [false, true].forEach(function (escuro) { ["", "urso.js"].forEach(function (sem) { lista.push([nome, escuro, sem]); }); });
  });
  await emLotes(lista, 4, async function (c) {
    var onde = c[0] + (c[1] ? " escuro" : " claro") + (c[2] ? " sem urso.js" : "");
    var t = await abrir("hoje.html", Object.assign({ escuro: c[1], sem: c[2], sessao: { nexus_v2_urso_pula: "1" }, mutante: m }, SOME[c[0]]));
    var s = await ver(t);
    if (s.vista !== "vista-dia" || t.erros.length) e.push(onde + ": o Hoje não abriu");
    if (s.canto || s.dorme || s.gestos.length) e.push(onde + ": sem urso nenhum no dia (" + JSON.stringify([s.canto, s.dorme, s.gestos]) + ")");
    await t.ctx.close();
  });
  /* Prova de que várias missões, sem dia duro, mostram o urso. */
  var calma = await abrir("hoje.html", { email: FEITAS, mutante: m });
  if ((await ver(calma)).canto !== "contente") e.push("várias missões em dia calmo: o contente aparece");
  await calma.ctx.close();
  /* Sem internet, a cópia não sabe do «passei do limite»: dia registrado, sem urso. */
  var off = await abrir("hoje.html", { email: COMUM, escuro: true, seq: { today_done: true, relapse_days: [10] }, mutante: m });
  await off.ir("hoje.html?rede=off");
  var s = await ver(off);
  if (s.vista !== "vista-dia" || s.canto) e.push("passei do limite, sem internet: sem urso (" + s.vista + ", " + s.canto + ")");
  if (await off.p.evaluate(function () { return /relapse|recaida/i.test(JSON.stringify(localStorage)); })) e.push("o «passei do limite» não pode ficar no aparelho");
  await off.ctx.close();
  return e;
};

/* «Não cumprido»: registro com completed false; o servidor segue com today_done false. */
CASOS.naoCumprido = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await abrir("hoje.html", { email: COMUM, escuro: escuro, sessao: { nexus_v2_urso_pula: "1" }, naoCumprido: true, seq: { today_done: false }, mutante: m });
    var s = await ver(t);
    if (!t.marcou) e.push("não cumprido: o registro de hoje não entrou na resposta (o caso não valeria)");
    if (s.vista !== "vista-dia" || s.canto === "contente" || s.gestos.length || t.erros.length) e.push("não cumprido: nada de urso contente (" + JSON.stringify([s.vista, s.canto, s.gestos]) + ")");
    await t.ctx.close();
  }
  return e;
};

/* Qualquer função do urso que estoure: a tela termina de carregar inteira. */
CASOS.falhaSegura = async function (m) {
  var e = [];
  var casos = [
    ["mexer, dia livre", "hoje.html", { email: LIVRE }, "gesto"],
    ["mexer, pulo", "hoje.html", { email: COMUM, seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" } }, "gesto"],
    ["mexer, Missão", "missao.html", { email: LIVRE }, "gesto"],
    ["tudo, Hoje", "hoje.html", { email: LIVRE }, "tudo"],
    ["tudo, Hoje registrado", "hoje.html", { email: COMUM, seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" } }, "tudo"],
    ["tudo, Missão", "missao.html", { email: LIVRE }, "tudo"]
  ];
  await emLotes(casos, 3, async function (c) {
    var certa = await abrir(c[1], c[2]);
    var antes = await certa.p.evaluate(function () { return document.getElementById("conteudo").innerText; });
    await certa.ctx.close();
    var t = await abrir(c[1], Object.assign({ quebra: c[3], mutante: m }, c[2]));
    var s = await ver(t);
    var depois = await t.p.evaluate(function () { return document.getElementById("conteudo").innerText; });
    if (!(await t.p.evaluate(function () { return window.__quebrou > 0; }))) e.push(c[0] + ": o erro forçado não aconteceu (o caso não valeria)");
    if (s.vista !== (c[1] === "hoje.html" ? "vista-dia" : "vista-missao") || depois !== antes || t.erros.length) e.push(c[0] + " com erro: a tela tem de abrir inteira (" + s.vista + ", " + (t.erros[0] || "texto diferente") + ")");
    await t.ctx.close();
  });
  return e;
};

/* 320 px a 200% (160 px de CSS): cabe, e o do canto não cobre nada. */
CASOS.estreito = async function (m) {
  var e = [];
  for (var pg of ["hoje.html", "missao.html"]) {
    var t = await abrir(pg, { largura: 160, altura: 320, escala: 2, mutante: m });
    var s = await ver(t);
    if (!s.dorme || !s.dentro || s.largura > 96) e.push(pg + " a 320 px e 200%: o urso cabe (" + s.largura + ", " + s.dentro + ")");
    await t.ctx.close();
  }
  var c = await abrir("hoje.html", { email: COMUM, largura: 160, altura: 320, escala: 2, mutante: m });
  if ((await ver(c)).canto) e.push("Hoje a 320 px e 200%: o urso do canto sai para não cobrir o atalho de ajuda");
  await c.ctx.close();
  return e;
};

var MUTANTES = [
  { nome: "urso fica no dia difícil", caso: "some", arquivo: "hoje.js", de: "m.recaidaHoje === true || hojeEhDificil(m) ||", para: "m.recaidaHoje === true ||" },
  { nome: "urso fica depois do limite", caso: "some", arquivo: "hoje.js", de: "m.recaidaHoje === true || hojeEhDificil(m) ||", para: "hojeEhDificil(m) ||" },
  { nome: "só olha a missão aberta", caso: "some", arquivo: "hoje.js", de: "[modelo].concat(missoesDoDia || [])", para: "[modelo]" },
  { nome: "sem internet mostra o contente", caso: "some", arquivo: "hoje.js", de: " || (!!semRede && m.hojeFeito === true)", para: "" },
  { nome: "o <img> fica sem urso.js", caso: "some", arquivo: "hoje.js", de: '  urso.classList.toggle("urso-fora", some);\n', para: "" },
  { nome: "o urso do tema volta", caso: "some", arquivo: "hoje.js", de: 'toggle("urso-fora", dorme || some)', para: 'toggle("urso-fora", dorme)' },
  { nome: "contente no não cumprido", caso: "naoCumprido", arquivo: "hoje.js", de: "var hojeFeito = !!(sequencia && sequencia.today_done);", para: "var hojeFeito = !!(sequencia && sequencia.today_done) || (grupos(progresso)[0] || { checkins: [] }).checkins.some(function (c) { return Number(c.day) === dia; });" },
  { nome: "erro do urso para o Hoje", caso: "falhaSegura", arquivo: "hoje.js", de: "  try {\n    pintarUrsoVivo(modelo, semRede, some);\n  } catch (erro) {}", para: "  pintarUrsoVivo(modelo, semRede, some);" },
  { nome: "erro do urso para a Missão", caso: "falhaSegura", arquivo: "missao.js", de: "    if (dorme) U.mexer(caixa);\n  } catch (erro) {}", para: "    if (dorme) U.mexer(caixa);\n  } finally {}" },
  { nome: "dorme sem conferir o registro", caso: "naoDorme", arquivo: "hoje.js", de: "modelo.diaLivre !== true || modelo.hojeFeito === true) return false;\n  if (semRede", para: "modelo.diaLivre !== true) return false;\n  if (semRede" },
  { nome: "dorme fora do dia livre", caso: "naoDorme", arquivo: "hoje.js", de: "if (!modelo || modelo.diaLivre !== true || modelo.hojeFeito === true) return false;", para: "if (!modelo || modelo.hojeFeito === true) return false;" },
  { nome: "dorme na recuperação", caso: "naoDorme", arquivo: "hoje.js", de: "semRede || modelo.recuperacao === true || modelo.cicloEncerrado === true || modelo", para: "semRede || modelo.cicloEncerrado === true || modelo" },
  { nome: "dorme com o ciclo encerrado", caso: "naoDorme", arquivo: "hoje.js", de: "modelo.recuperacao === true || modelo.cicloEncerrado === true || modelo.status", para: "modelo.recuperacao === true || modelo.status" },
  { nome: "Missão dorme na recuperação", caso: "naoDorme", arquivo: "missao.js", de: " || s.recovery_needed === true", para: "" },
  { nome: "Missão dorme parada", caso: "naoDorme", arquivo: "missao.js", de: 'modelo.status !== "active" || modelo.rastroErro', para: "modelo.rastroErro" },
  { nome: "dorme sem internet", caso: "semRede", arquivo: "hoje.js", de: "if (semRede || modelo.recuperacao", para: "if (modelo.recuperacao" },
  { nome: "crise deixa o urso na Missão", caso: "criseNaMissao", arquivo: "missao.js", de: 'if (window.NexusUrso) NexusUrso.esconder(document.getElementById("urso-livre"));', para: "" },
  { nome: "dois ursos no Hoje", caso: "dorme", arquivo: "hoje.js", de: 'canto.classList.toggle("urso-fora", dorme || some);', para: "" },
  { nome: "respiração em laço", caso: "dorme", arquivo: "urso.css", de: "ud-corpo 4.8s ease-in-out 1", para: "ud-corpo 4.8s ease-in-out infinite" },
  { nome: "id do degradê repetido", caso: "dorme", arquivo: "urso.js", de: "    contador += 1;\n", para: "" },
  { nome: "halo no claro", caso: "dorme", arquivo: "urso.css", de: "filter: var(--glow-urso);", para: "filter: drop-shadow(0 0 4px #2DF2D0);" },
  { nome: "recarregar repete o pulo", caso: "pula", arquivo: "api.js", de: '    sessionStorage.removeItem(NEXUS_CHAVE_URSO_PULA);\n    return pode;', para: "    return pode;" },
  { nome: "pula sem o servidor confirmar", caso: "naoPula", arquivo: "checkin.js", de: "if (!feito || feito.completed !== true) return false;", para: "if (!feito) return true;" },
  { nome: "pula no dia difícil", caso: "naoPula", arquivo: "checkin.js", de: "if (feito.difficult === true || feito.is_difficult === true) return false;", para: "" },
  { nome: "pula depois do limite", caso: "naoPula", arquivo: "checkin.js", de: "if (sucessoRecaida || dados.relapse === true || feito.relapse === true) return false;", para: "" },
  { nome: "pula na volta", caso: "naoPula", arquivo: "checkin.js", de: "return !volta && !ontemPedido();", para: "return !ontemPedido();" },
  { nome: "sinal sobra na crise", caso: "naoPula", arquivo: "checkin.js", de: "  nexusMarcarUrso(false);\n", para: "" },
  { nome: "dia difícil deixa sinal antigo", caso: "naoPula", arquivo: "dia-dificil.js", de: "  nexusMarcarUrso(false);\n", para: "" },
  { nome: "Hoje pula no dia difícil", caso: "sinalNoHoje", arquivo: "hoje.js", de: " && !hojeEhDificil(modelo);\n}", para: ";\n}", mais: { de: "return !!m && (m.recaidaHoje", para: "return false && (m.recaidaHoje" } },
  { nome: "Hoje pula depois do limite", caso: "sinalNoHoje", arquivo: "hoje.js", de: "modelo.recaidaHoje !== true && ", para: "", mais: { de: "return !!m && (m.recaidaHoje", para: "return false && (m.recaidaHoje" } },
  { nome: "pula depois da ajuda", caso: "sinalNoHoje", arquivo: "hoje.js", de: 'return pode && !/', para: 'return pode || !/' },
  { nome: "a escolha de Ajustes não vale", caso: "parado", arquivo: "urso.js", de: "return nexusAnimacoesLigadas() === true;", para: "return true;" },
  { nome: "sair apaga a escolha", caso: "ajustes", arquivo: "api.js", de: ' && chave !== "nexus_v2_animacoes"', para: "" },
  { nome: "Hoje exige o urso.js", caso: "semScript", arquivo: "hoje.js", de: "  if (!U) return;\n  var livre", para: "  var livre", mais: { de: "  } catch (erro) {}\n}\n\nfunction pintarAcao", para: "  } finally {}\n}\n\nfunction pintarAcao" } },
  { nome: "urso largo demais a 200%", caso: "estreito", arquivo: "urso.css", de: "width: min(200px, 60vw);", para: "width: 200px;" },
  { nome: "urso do canto cobre a ajuda", caso: "estreito", arquivo: "hoje.css", de: ".tela-hoje .urso-hoje.so-escuro,\n  .tela-hoje .urso-hoje.urso {", para: ".tela-hoje .urso-hoje.so-escuro {" }
];

async function emLotes(lista, n, fazer) {
  var fila = lista.slice();
  await Promise.all(Array.from({ length: n }, async function () { while (fila.length) await fazer(fila.shift()); }));
}

async function tirarPrints() {
  for (var escuro of [false, true]) {
    for (var tam of [["390", 390, 844, 2], ["320-a-200", 160, 320, 4]]) {
      var base = { escuro: escuro, largura: tam[1], altura: tam[2], escala: tam[3], reduzido: true };
      var fim = "-" + (escuro ? "escuro" : "claro") + "-" + tam[0];
      var lista = [
        ["hoje-dia-livre", "hoje.html", {}, "#urso-livre"],
        ["missao-dia-livre", "missao.html", {}, "#urso-livre"],
        ["hoje-registrado", "hoje.html", { email: COMUM, seq: { today_done: true } }, ""],
        ["hoje-pendente", "hoje.html", { email: COMUM }, ""],
        ["hoje-dia-dificil", "hoje.html", SOME["dia difícil"], ""],
        ["hoje-passei-do-limite", "hoje.html", SOME["passei do limite"], ""],
        ["ajustes-animacoes", "ajustes.html", {}, "#sw-animacoes"]
      ];
      for (var it of lista) {
        var t = await abrir(it[1], Object.assign({}, base, it[2]));
        if (it[3] && (tam[1] < 300 || it[3] === "#sw-animacoes")) await t.p.evaluate(function (q) { document.querySelector(q).scrollIntoView({ block: "center" }); }, it[3]);
        await t.p.waitForTimeout(150);
        await print(t, it[0] + fim);
        await t.ctx.close();
      }
    }
  }
}

(async function () {
  var chromium = acharPlaywright();
  if (!chromium) falhas.push("sem Playwright: a parte do navegador não rodou");
  else {
    PORTA = await portaLivre();
    var mock = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { stdio: "ignore", env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }) });
    var site = await servirSite();
    try {
      await esperarMock(80);
      await login(LIVRE);
      await login(COMUM);
      await login(TRES);
      await login(FEITAS);
      navegador = await chromium.launch();
      if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
      if (PASTA_PRINTS) await tirarPrints();
      await emLotes(Object.keys(CASOS), 4, async function (nome) {
        try { (await CASOS[nome]()).forEach(function (x) { falhas.push(x); }); } catch (erro) { falhas.push(nome + ": não rodou (" + erro.message.split("\n")[0] + ")"); }
      });
      if (!falhas.length) await emLotes(MUTANTES, 4, async function (m) {
        var r;
        try { r = await CASOS[m.caso](m); } catch (erro) { r = [erro.message]; }
        if (!m.usado) falhas.push("mutante «" + m.nome + "»: o trecho não existe mais no arquivo");
        else if (!r.length) falhas.push("mutante passou: " + m.nome);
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
  console.log("ok: urso no dia livre e no dia registrado, negados sem urso, Animações e movimento reduzido parados; " + MUTANTES.length + " mutantes reprovados");
})();
