/* Urso animado, levas 1 a 4 (reuniões 18 e 19, 23/12).
   1. Leitura: só hoje.html e missao.html carregam urso.js/urso.css; só transform,
      sem laço, até 5 s; sem biblioteca, texto ou cor fixa no desenho; cache v120;
      Privacidade cita a escolha das animações.
   2. Os traços de dormindo, contente e acenando são os SVG finais que o Isaac viu
      (resumo sha256).
   3. Navegador (mock local):
      - dia livre: dorme no Hoje (200 px, o do canto some) e na Missão (160 px),
        uma respiração de 4,8 s; claro #0B5F52 sem halo, escuro em degradê com halo;
      - negados do dormindo: dia da missão, sem o campo, já registrado, recuperação,
        encerrada, parada, erro, sem internet, crise no «quando e onde»;
      - registro comum: um pulinho de 1,1 s no Hoje; recarregar não repete;
      - negados do pulo: difícil, «passei do limite», não cumprido, crise, volta,
        ontem, resposta sem confirmação, passagem pela ajuda, sem internet;
      - leva 3: dia difícil, «passei do limite», ontem sem registro, recuperação e
        volta: o compreensivo, igual em todos, inclina a cabeça uma vez por dia;
        comunidade sem publicação, troca de moedas confirmada e título novo;
      - não cumprido: nunca o contente;
      - erro forçado em qualquer função do urso: a tela abre inteira;
      - Animações desligadas e movimento reduzido: desenho parado; a escolha fica
        depois de sair; sem urso.js a tela funciona igual; 320 px a 200%.
      - leva 2: mão surpresa no canto do Hoje (3,4 s, espera de 2 a 6 s, uma vez por
        dia no aparelho, conta quando começa), aceno de 2 s para quem nunca teve
        missão e «sim» de 1,4 s depois do contrato, com os negados de cada um.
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
var COM_URSO = {
  "hoje.html": '<div class="urso-livre" id="urso-livre" aria-hidden="true" hidden></div>',
  "missao.html": '<div class="urso-missao" id="urso-missao" aria-hidden="true" hidden></div>',
  "missao.html ": '<div class="urso-livre" id="urso-livre" aria-hidden="true" hidden></div>',
  "comunidade.html": '<div class="urso-acena" id="urso-acena" aria-hidden="true" hidden></div>',
  "moedas.html": '<div class="urso-moedas" id="urso-moedas" aria-hidden="true" hidden></div>',
  "index.html": '<div class="urso-boas-vindas" id="urso-boas-vindas" aria-hidden="true"></div>',
  "novo-titulo.html": '<img class="urso-novo-titulo" id="urso" src="icons/urso-contente.svg" alt=""'
};
fs.readdirSync(raiz).filter(function (n) { return /\.html$/.test(n); }).forEach(function (nome) {
  var html = semComentarios(ler(nome));
  var tem = /urso\.(js|css)/.test(html);
  if (!COM_URSO[nome]) quer(!tem, nome + ": não pode carregar o urso (telas proibidas da ata 18)");
  else {
    quer(html.indexOf('<script src="urso.js"></script>') !== -1 && html.indexOf('<link rel="stylesheet" href="urso.css">') !== -1, nome + ": falta urso.js ou urso.css");
    quer(html.split(COM_URSO[nome]).length === 2, nome + ": o lugar do urso, um só, vazio e decorativo");
    if (nome === "missao.html") quer(html.split(COM_URSO["missao.html "]).length === 2, nome + ": o lugar do dormindo, um só");
  }
});
var css = semComentarios(ler("urso.css"));
var js = ler("urso.js");
quer(!/infinite/.test(css), "urso.css: nada em laço");
var animacoes = css.match(/animation:[^;]+;/g) || [];
quer(animacoes.length >= 4, "urso.css: não achei os gestos");
animacoes.filter(function (a) { return !/none/.test(a); }).forEach(function (a) {
  var d = a.match(/^animation: [a-z-]+ ([0-9.]+)s ease-in-out (?:var\(--espera, 2s\) )?1;$/);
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
quer(Object.keys(POSES).sort().join() === "acenando,compreensivo,contente,contente-mao,dormindo,firme,firme-mao", "poses: firme, contente, dormindo, acenando, compreensivo e as duas com a mão escondida");
Object.keys(POSES).forEach(function (nome) {
  var d = POSES[nome].desenho;
  quer(!/#(?!000\))[0-9a-f]{3,8}|rgba?\(|style=|\bid=|<text|<image|<script|href|\son\w+=/i.test(d), "pose " + nome + ": sem cor fixa, id, style, texto, bitmap ou link");
  quer(d.length <= 3200, "pose " + nome + ": passou de 3,1 KB");
});
var FINAIS = {
  dormindo: "f58ed4709d680f3852c40b7156faa1f5a976df020051c428086f08ade891b035",
  compreensivo: "f74562775690dc941f771bf3d03a6d124c522ecf608d04cf7e2eaf67267ef0d6",
  acenando: "06f4b9e5a7acc3a2f5a45a680ce9786571a56cc24ba19df144bca92a4ec65d25",
  contente: "34361a26ab7e42bcf2a04aab1229b671fcfda7ee98731c8324b474d0f3860457"
};
Object.keys(FINAIS).forEach(function (nome) {
  quer(crypto.createHash("sha256").update(POSES[nome].desenho).digest("hex") === FINAIS[nome], "pose " + nome + ": o traço não é o SVG final que o Isaac viu");
});
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v120"') !== -1, "o cache não está em nexus-v2-v120");
["./urso.js", "./urso.css"].forEach(function (a) { quer(sw.indexOf('"' + a + '"') !== -1, "sw.js não guarda " + a); });
quer(ler("privacidade.html").indexOf("preferências (tema, se as animações estão desligadas, a data que evita repetir o gesto do urso no mesmo dia,") !== -1, "a Privacidade tem de citar a escolha das animações e a data do aceno");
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
var VAZIO = "vazio@exemplo.com";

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
    /* O cartão de ontem só existe até as 12h. */
    if (d.manha) Date.prototype.getHours = function () { return 9; };
    if (typeof d.sorte === "number") Math.random = function () { return d.sorte; };
    document.addEventListener("animationstart", function (e) { if (/^u[adchks]-/.test(e.animationName)) window.__gestos.push(e.animationName); }, true);
  }, Object.assign({}, s, { local: o.local || {}, sessao: o.sessao || {}, sorte: o.sorte, manha: o.manha }));
  if (o.trava === "cheio" || o.trava === "finge") await ctx.addInitScript(function (modo) {
    var real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k !== "nexus_v2_urso_acenou") return real.call(this, k, v);
      if (modo === "cheio") throw new DOMException("cheio", "QuotaExceededError");
    };
  }, o.trava);
  /* quebra: "gesto" estoura dentro do mexer; "tudo" estoura em toda função do urso. */
  if (o.quebra) await ctx.addInitScript(function (qual) {
    window.__quebrou = 0;
    function estoura() { window.__quebrou += 1; throw new Error("erro forçado"); }
    if (qual === "gesto") { window.IntersectionObserver = estoura; return; }
    var real;
    Object.defineProperty(window, "NexusUrso", { get: function () { return real; }, set: function (v) { real = {}; Object.keys(v).forEach(function (k) { real[k] = typeof v[k] === "function" ? estoura : v[k]; }); } });
  }, o.quebra);
  var t = { ctx: ctx, erros: [], registrou: false, mutou: false, marcou: false };
  if (o.mutante) await ctx.route(new RegExp("/nexus-v2/" + o.mutante.arquivo.replace(/\./g, "\\.") + "(\\?|$)"), async function (route) {
    /* A tela pode fechar no meio do pedido: não é falha do caso. */
    var r = await route.fetch().catch(function () { return null; });
    if (!r) return route.abort().catch(function () {});
    var texto = (await r.text()).replace(/\r\n/g, "\n");
    /* mais: segundo trecho no mesmo arquivo, quando há duas travas para a mesma regra. */
    var trocas = [o.mutante].concat(o.mutante.mais || []);
    if (trocas.every(function (x) { return texto.indexOf(x.de) !== -1; })) { t.mutou = true; o.mutante.usado = true; }
    trocas.forEach(function (x) { texto = texto.replace(x.de, function () { return x.para; }); });
    await route.fulfill({ response: r, body: texto }).catch(function () {});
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
  t.url = function (pg) { return "http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pg + "?tema=claro"; };
  if (o.semEspera) await t.p.goto(t.url(pagina), { waitUntil: "load" });
  else await t.ir(pagina);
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
    /* O rosto do canto; a mão escondida («-mao») tem os casos dela, na leva 2. */
    canto: ve(canto) ? (canto.getAttribute("data-pose") || "").replace(/-mao$/, "") || (canto.getAttribute("src") || "").replace(/.*urso-|\.svg/g, "") : "",
    largura: alvo ? alvo.offsetWidth : 0, altura: alvo ? alvo.offsetHeight : 0, dentro: r.left >= -1 && r.right <= window.innerWidth + 1,
    gestos: window.__gestos.slice(),
    tempos: document.getAnimations().filter(function (a) { return /^u[adchks]-/.test(a.animationName || ""); }).map(function (a) { var t = a.effect.getComputedTiming(); return t.duration + "x" + t.iterations; }),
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
      if (s.dorme || s.gestos.indexOf("ud-corpo") !== -1) e.push(pg + ": " + nome + " não pode ter urso dormindo");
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
  return (await criseNoQuando(m, "")).concat(await criseNoQuando(m, "tudo"));
};
async function criseNoQuando(m, quebra) {
  var e = [];
  var t = await abrir("missao.html", { mutante: m, rotas: [[/^(PATCH|PUT) .*\/api\/missions/, function (r) { return r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ saved: false, crisis: true, message: "Texto de ajuda." }) }); }]] });
  if (!quebra && !(await ver(t)).dorme) e.push("Missão: o urso tinha de estar dormindo antes (o caso não valeria)");
  /* O urso já desenhado, e só então tudo nele passa a dar erro. */
  if (quebra) await t.p.evaluate(function () {
    window.__quebrou = 0;
    Object.keys(NexusUrso).forEach(function (k) { if (typeof NexusUrso[k] === "function") NexusUrso[k] = function () { window.__quebrou += 1; throw new Error("erro forçado"); }; });
  });
  /* Sem a trava geral do api.js (provada na comunidade), a da Missão vale sozinha. */
  await t.p.evaluate(function () { nexusAjudaApareceu = function () {}; });
  await t.p.click("#btn-editar-janela");
  await t.p.fill("#campo-janela", "terças às 20h");
  await t.p.click("#btn-guardar-janela");
  await t.p.waitForFunction(function () { return document.getElementById("janela-alerta").textContent !== ""; });
  await t.p.waitForTimeout(200);
  var frase = await t.p.evaluate(function () { var a = document.getElementById("janela-alerta"); return a.getClientRects().length ? a.textContent : ""; });
  if (frase !== "Texto de ajuda.") e.push("Missão" + (quebra ? " com o urso quebrado" : "") + ": a frase de crise não pode mudar (" + frase + ")");
  if (quebra && !(await t.p.evaluate(function () { return window.__quebrou > 0; }))) e.push("Missão: o erro forçado não aconteceu (o caso não valeria)");
  if ((await ver(t)).dorme) e.push("Missão" + (quebra ? " com o urso quebrado" : "") + ": com a frase de crise na tela, o urso tem de sair");
  await t.ctx.close();
  return e;
}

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
  var velho = await abrir("equipe.html", { email: COMUM, sessao: { nexus_v2_urso_pula: "1" }, mutante: m, semEspera: true });
  await velho.p.goto(velho.url("checkin.html"), { waitUntil: "load" });
  await velho.p.waitForTimeout(500);
  if (await velho.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_pula"); }) !== null) e.push("abrir o check-in apaga um sinal antigo");
  await velho.ctx.close();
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
        /* Sem o sinal da aba, a trava de onde a pessoa veio vale sozinha. */
        await t.p.evaluate(function () { sessionStorage.removeItem("nexus_v2_urso_parado"); location.href = "hoje.html?tema=claro"; });
        await t.p.waitForURL(/hoje/);
        await t.pronto();
      }
    }
    var s = await ver(t);
    if (s.caminho !== "hoje.html" || s.vista !== "vista-dia") e.push(nome + ": o Hoje não abriu (" + s.caminho + " " + s.vista + ")");
    if (s.gestos.indexOf("uc-pulo") !== -1) e.push(nome + ": o urso não pula");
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

/* ---------- Leva 3: o compreensivo ----------
   Dia difícil, «passei do limite» (nesta ou em outra missão), ontem sem registro,
   recuperação e volta: o mesmo desenho e o mesmo gesto em todos. */
var TRES = "tres-todas@exemplo.com";
var FEITAS = "hoje-todas-registradas@exemplo.com";
var ONTEM = { missed_yesterday: true, missed_days_before_today: 1 };
var SOME = {
  "dia difícil": { email: COMUM, seq: { today_done: true, difficult_days: [10] } },
  "passei do limite": { email: COMUM, seq: { today_done: true, relapse_days: [10] } },
  "outra missão em dia difícil": { email: TRES },
  "outra missão no limite": { email: FEITAS, seq: function (s) {
    /* A aberta está no dia 12: só a outra passou do limite. */
    if (s.today_done && s.day !== 12) s.relapse_days = [s.day];
  } },
  "cartão de ontem na recuperação": { email: COMUM, manha: true, cartao: true, seq: Object.assign({ recovery_needed: true }, ONTEM) },
  "cartão de ontem": { email: COMUM, manha: true, cartao: true, seq: ONTEM },
  "recuperação em dia livre": { email: LIVRE, seq: { recovery_needed: true } },
  "recuperação": { email: COMUM, vista: "vista-recuperacao", seq: { recovery_needed: true, missed_yesterday: true, missed_days_before_today: 2 } },
  "volta depois da falta": { email: COMUM, seq: Object.assign({ today_done: true }, ONTEM) }
};
function rosto() {
  var u = document.getElementById("urso-hoje");
  function ve(x) { return x.getClientRects().length > 0; }
  var r = u.getBoundingClientRect();
  var bate = [];
  if (ve(u)) document.querySelectorAll("#link-ajuda, #titulo-hoje, .vista:not([hidden]) .trilha30 li, .vista:not([hidden]) p, .cartao-ontem").forEach(function (x) {
    if (!ve(x) || u.contains(x)) return;
    var faixa = document.createRange();
    faixa.selectNodeContents(x);
    var q = x.matches("li, .cartao-ontem") ? x.getBoundingClientRect() : faixa.getBoundingClientRect();
    if (q.width && q.left < r.right && q.right > r.left && q.top < r.bottom - 1 && q.bottom > r.top) bate.push(x.id || x.className || x.tagName);
  });
  return {
    desenho: u.innerHTML.replace(/urso-tinta-\d+/g, "N"), classe: u.className, pose: u.getAttribute("data-pose"),
    ursos: Array.prototype.filter.call(document.querySelectorAll(".urso, .urso-hoje"), ve).length, bate: bate.join(),
    chaves: Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(function (k) { return /urso/.test(k); }).join(),
    guarda: localStorage.getItem("nexus_v2_urso_acenou")
  };
}
CASOS.compreende = async function (m) {
  var e = [];
  var lista = [];
  var iguais = {};
  Object.keys(SOME).forEach(function (nome) {
    [false, true].forEach(function (escuro) { ["", "urso.js"].forEach(function (sem) { lista.push([nome, escuro, sem]); }); });
  });
  await emLotes(lista, 4, async function (c) {
    var caso = SOME[c[0]];
    var onde = c[0] + (c[1] ? " escuro" : " claro") + (c[2] ? " sem urso.js" : "");
    /* Os sinais de pulo e de «sim» estão lá: nenhum dos dois pode valer. */
    var t = await abrir("hoje.html", Object.assign({ escuro: c[1], sem: c[2], sorte: 0, sessao: { nexus_v2_urso_pula: "1", nexus_v2_urso_sim: "1" }, mutante: m }, caso));
    var s = await ver(t);
    var cartao = await t.p.evaluate(function () { return document.getElementById("cartao-ontem").getClientRects().length > 0; });
    if (s.vista !== (caso.vista || "vista-dia") || cartao !== !!caso.cartao || t.erros.length) e.push(onde + ": a tela do caso não abriu (" + s.vista + ", " + (t.erros[0] || "") + ")");
    if (c[2]) {
      if (s.canto || s.dorme) e.push(onde + ": sem o script, nenhum urso (" + s.canto + ")");
      return t.ctx.close();
    }
    if (s.canto !== "compreensivo" || s.dorme || !s.mudo) e.push(onde + ": o urso compreensivo no canto (" + s.canto + ")");
    if (s.gestos.join() !== "uk-inclina" || s.tempos.join() !== "2200x1") e.push(onde + ": só a cabeça inclina, 2,2 s, uma vez (" + s.gestos + " " + s.tempos + ")");
    var r = await t.p.evaluate(rosto);
    if (r.ursos !== 1) e.push(onde + ": um urso só (" + r.ursos + ")");
    if (r.bate) e.push(onde + ": o urso encosta em " + r.bate);
    if (r.guarda !== hojeLocal() || r.chaves !== "nexus_v2_urso_acenou") e.push(onde + ": só a mesma data do aceno fica guardada (" + r.chaves + ")");
    iguais[r.desenho + "|" + r.pose + "|" + r.classe] = c[0];
    if (!c[1]) {
      await t.p.waitForTimeout(2300);
      var g = await ver(t);
      if (g.gestos.length !== 1 || await t.p.evaluate(function () { return document.getElementById("urso-hoje").classList.contains("urso-mexe"); })) e.push(onde + ": depois do gesto, parado");
      await t.p.reload({ waitUntil: "load" });
      await t.pronto();
      g = await ver(t);
      if (g.canto !== "compreensivo" || g.gestos.length) e.push(onde + ": no mesmo dia, de novo, só parado (" + g.canto + " " + g.gestos + ")");
    }
    await t.ctx.close();
  });
  if (Object.keys(iguais).length !== 1 && !e.length) e.push("privacidade: o desenho tem de ser igual em todos os casos (" + Object.keys(iguais).map(function (k) { return iguais[k]; }).join("; ") + ")");
  /* Prova de que várias missões em dia calmo não mostram o compreensivo. */
  var calma = await abrir("hoje.html", { email: FEITAS, mutante: m });
  if ((await ver(calma)).canto !== "contente") e.push("várias missões em dia calmo: o contente aparece");
  await calma.ctx.close();
  return e;
};

/* O compreensivo parado, ou nenhum urso. */
CASOS.compreendeParado = async function (m) {
  var e = [];
  var dificil = SOME["dia difícil"];
  var parados = {
    "já houve gesto hoje, ou a ajuda apareceu hoje": { local: { nexus_v2_urso_acenou: hojeLocal() } },
    "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } },
    "movimento reduzido": { reduzido: true },
    "armazenamento cheio": { trava: "cheio" }
  };
  await Promise.all(Object.keys(parados).map(async function (nome) {
    var t = await abrir("hoje.html", Object.assign({ mutante: m }, dificil, parados[nome]));
    var s = await ver(t);
    if (s.canto !== "compreensivo" || s.gestos.length || t.erros.length) e.push("dia difícil, " + nome + ": o rosto aparece parado (" + s.canto + " " + s.gestos + ")");
    await t.ctx.close();
  }));
  /* A ajuda abriu hoje: nada de gesto, também com a data apagada e voltando direto dela. */
  var a = await abrir("crise.html", Object.assign({ mutante: m }, dificil));
  if (await a.p.evaluate(function () { return !!document.querySelector("[class*=urso]"); })) e.push("tela de crise: nenhum urso");
  await a.p.evaluate(function () { localStorage.removeItem("nexus_v2_urso_acenou"); sessionStorage.removeItem("nexus_v2_urso_parado"); location.href = "hoje.html?tema=claro"; });
  await a.p.waitForURL(/hoje/);
  await a.pronto();
  var s = await ver(a);
  if (s.canto !== "compreensivo" || s.gestos.length) e.push("dia difícil, volta da ajuda: parado (" + s.canto + " " + s.gestos + ")");
  await a.ctx.close();
  /* A frase de crise na conversa tira também o compreensivo. */
  var c = await abrir("hoje.html", Object.assign({ mutante: m, rotas: [[/^POST .*\/api\/assistant/, json(200, { crisis: true, message: "Texto de ajuda.", source: "crisis" })]] }, dificil));
  await c.p.evaluate(function () {
    document.getElementById("assistente-pergunta").value = "uma pergunta";
    document.getElementById("assistente-form").requestSubmit();
  });
  await c.p.waitForSelector(".assistente.crise");
  if ((await ver(c)).canto) e.push("crise na conversa: nenhum urso, nem o compreensivo");
  await c.ctx.close();
  /* Sem internet: com o dia registrado, nenhum; na recuperação, parado. */
  for (var nome of ["dia difícil", "passei do limite", "volta depois da falta"]) {
    var off = await abrir("hoje.html", Object.assign({ escuro: true, mutante: m }, SOME[nome]));
    await off.ir("hoje.html?rede=off");
    s = await ver(off);
    if (s.vista !== "vista-dia" || s.canto) e.push(nome + ", sem internet: sem urso (" + s.vista + ", " + s.canto + ")");
    if (await off.p.evaluate(function () { return /relapse|recaida/i.test(JSON.stringify(localStorage)); })) e.push("o «passei do limite» não pode ficar no aparelho");
    await off.ctx.close();
  }
  var rec = await abrir("hoje.html", Object.assign({ escuro: true, mutante: m }, SOME["recuperação"]));
  await rec.p.evaluate(function () { localStorage.removeItem("nexus_v2_urso_acenou"); });
  await rec.ir("hoje.html?rede=off");
  s = await ver(rec);
  if (s.canto !== "compreensivo" || s.gestos.length) e.push("recuperação sem internet: parado (" + s.canto + " " + s.gestos + ")");
  await rec.ctx.close();
  var fim = await abrir("hoje.html", { email: COMUM, seq: { day: 31, recovery_needed: true, missed_yesterday: true, missed_days_before_today: 2 }, lista: { day: 31 }, sessao: { nexus_v2_adiar_fim: "1" }, mutante: m });
  s = await ver(fim);
  if (s.vista !== "vista-recuperacao" || s.canto) e.push("ciclo encerrado: sem urso (" + s.vista + ", " + s.canto + ")");
  await fim.ctx.close();
  var estreita = await abrir("hoje.html", Object.assign({ largura: 160, altura: 320, escala: 2, mutante: m }, SOME["recuperação"]));
  if ((await ver(estreita)).canto) e.push("recuperação a 320 px e 200%: o urso sai do canto");
  await estreita.ctx.close();
  return e;
};

/* No dia em que a ajuda apareceu, nenhum gesto em lugar nenhum: o desenho fica,
   parado. Dois jeitos: a tela de ajuda aberta na aba e a resposta do servidor. A
   data do aceno sozinha não pode tirar o pulo de um dia comum. */
CASOS.diaDaAjuda = async function (m) {
  var e = [];
  var PULA = { nexus_v2_urso_pula: "1" };
  var boa = [[COINS, json(200, moedas([], 30))], [COMPRA, json(200, moedas(["bolinha"], 23))], SEM_BLOQUEIO];
  var lugares = {
    "Hoje, pulo": ["hoje.html", { email: COMUM, seq: { today_done: true }, sessao: PULA }],
    "Hoje, «sim»": ["hoje.html", { email: COMUM, sessao: { nexus_v2_urso_sim: "1" } }],
    "Hoje, dia difícil": ["hoje.html", SOME["dia difícil"]],
    "Hoje, dia livre": ["hoje.html", {}],
    "Hoje, sem missão": ["hoje.html", { email: VAZIO }],
    "Missão, dia livre": ["missao.html", {}],
    "Comunidade": [VAZIA, { email: COMUM }],
    "Moedas": ["moedas.html", { email: COMUM }],
    "Novo título": ["novo-titulo.html", { email: COMUM, local: PENDENTE, sessao: PULA }]
  };
  async function olhar(t, nome) {
    if (nome === "Moedas") await trocar(t, "bolinha");
    await t.p.waitForTimeout(200);
    return t.p.evaluate(function () {
      return { gestos: window.__gestos.join(), ursos: Array.prototype.filter.call(document.querySelectorAll(".urso"), function (u) { return u.getClientRects().length > 0; }).length };
    });
  }
  await emLotes(Object.keys(lugares), 3, async function (nome) {
    var l = lugares[nome];
    var base = Object.assign({ mutante: m, rotas: boa }, l[1]);
    /* Prova de que o lugar tem gesto num dia comum. */
    if (!m) {
      var comum = await abrir(l[0], base);
      if (!(await olhar(comum, nome)).gestos) e.push(nome + ": o caso não vale, não há gesto num dia comum");
      await comum.ctx.close();
    }
    var t = await abrir("crise.html", base);
    /* Sem a data do aceno, o sinal da aba vale sozinho; e passa por outra tela,
       para não depender de onde a pessoa veio. */
    await t.ir("equipe.html");
    await t.p.evaluate(function (s) { localStorage.removeItem("nexus_v2_urso_acenou"); Object.keys(s).forEach(function (k) { sessionStorage.setItem(k, s[k]); }); }, l[1].sessao || {});
    await t.ir(l[0]);
    var s = await olhar(t, nome);
    if (s.gestos || s.ursos !== 1) e.push(nome + ", dia da ajuda: um urso, parado (" + JSON.stringify(s) + ")");
    await t.ctx.close();
  });
  /* Pela resposta do servidor: depois, registrar o dia não dá pulo nem visto. */
  for (var ajuda of [true, false]) {
    var r = await abrir("checkin.html", { email: COMUM, posta: CHECKIN_OK, mutante: m, rotas: [[/^POST .*\/api\/feedback/, json(200, { crisis: ajuda })]] });
    /* Num dia comum em que a mão já acenou, o registro continua com o pulo. */
    await r.p.evaluate(function (d) { localStorage.setItem("nexus_v2_urso_acenou", d); return nexusPedir("/api/feedback", { message: "x" }, { auth: true }); }, hojeLocal());
    await r.p.evaluate(function () {
      window.__visto = false;
      new MutationObserver(function () { if (document.querySelector(".sucesso-anima")) sessionStorage.setItem("teste_visto", "1"); }).observe(document.body, { childList: true, subtree: true, attributes: true });
    });
    await r.p.fill("#nota", "Fiz a minha parte hoje com calma");
    await r.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
    await r.p.waitForURL(/hoje/, { timeout: 8000 });
    await r.pronto();
    var h = await ver(r);
    var visto = await r.p.evaluate(function () { return sessionStorage.getItem("teste_visto") === "1"; });
    if (ajuda ? (h.gestos.length || visto || h.canto !== "contente") : (h.gestos.join() !== "uc-pulo" || !visto)) e.push("registro " + (ajuda ? "depois da ajuda: sem pulo nem visto" : "num dia comum em que já acenou: pula") + " (" + h.gestos + ", " + visto + ", " + h.canto + ")");
    if (ajuda) {
      /* Sair limpa a conta, não o sinal da aba; nada no aparelho conta a ajuda. */
      var guarda = await r.p.evaluate(function () { nexusLimparSessao(); return [sessionStorage.getItem("nexus_v2_urso_parado"), Object.keys(localStorage).filter(function (k) { return /urso/.test(k); }).join()]; });
      if (guarda[0] !== hojeLocal() || guarda[1] !== "nexus_v2_urso_acenou") e.push("dia da ajuda: o sinal fica só na aba (" + guarda + ")");
    }
    await r.ctx.close();
  }
  /* Amanhã volta ao normal; e o Dia 30 respeita o mesmo sinal. */
  var ontem = await abrir("hoje.html", { email: COMUM, seq: { today_done: true }, sessao: Object.assign({ nexus_v2_urso_parado: hojeLocal(1) }, PULA), mutante: m });
  if ((await ver(ontem)).gestos.join() !== "uc-pulo") e.push("a ajuda de ontem não tira o gesto de hoje");
  await ontem.ctx.close();
  for (var parado of [false, true]) {
    var f = await abrir("dia-30.html", { email: COMUM, escuro: true, lista: { day: 31 }, sessao: parado ? { nexus_v2_urso_parado: hojeLocal() } : {}, mutante: m });
    var fim = await f.p.evaluate(function () {
      var u = document.querySelector(".urso-dia30");
      if (!u || typeof animarUrsoDoFim !== "function") return null;
      u.classList.remove("urso-anima");
      Object.keys(localStorage).forEach(function (k) { if (/urso_fim/.test(k)) localStorage.removeItem(k); });
      document.querySelectorAll(".vista").forEach(function (v) { if (v.contains(u)) v.hidden = false; });
      modeloAtual = { id: 9 };
      animarUrsoDoFim();
      return u.classList.contains("urso-anima");
    });
    if (fim !== !parado) e.push("Dia 30, " + (parado ? "dia da ajuda: parado" : "dia comum: anima") + " (" + fim + ")");
    await f.ctx.close();
  }
  return e;
};

/* ---------- Leva 4: o urso do canto na Missão, sempre parado ---------- */
var LONGO = "Ler uma página de um livro difícil todas as noites antes de dormir, sem celular por perto";
function lugarNaMissao() {
  var u = document.getElementById("urso-missao").getBoundingClientRect();
  var bate = [];
  if (u.width) document.querySelectorAll("#link-ajuda, #link-voltar-lista, #sobretitulo, #titulo, #modo, #inicio-missao, #dia-numero, #trilha-missao li").forEach(function (x) {
    if (!x.getClientRects().length) return;
    var f = document.createRange();
    f.selectNodeContents(x);
    Array.prototype.forEach.call(x.matches("li, #modo") ? x.getClientRects() : f.getClientRects(), function (q) {
      if (q.width && q.right > u.left && q.left < u.right && q.bottom > u.top && q.top < u.bottom) bate.push(x.id || "trilha");
    });
  });
  return { bate: bate.join(), topo: ["link-ajuda", "link-voltar-lista", "titulo"].map(function (id) { return Math.round(document.getElementById(id).getBoundingClientRect().top); }).join(), livre: document.getElementById("urso-livre").getClientRects().length > 0, desenho: document.getElementById("urso-missao").innerHTML.replace(/urso-tinta-\d+/g, "N"), classe: document.getElementById("urso-missao").className, guarda: /relapse|recaida|limite/i.test(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)), largo: document.documentElement.scrollWidth > window.innerWidth };
}
CASOS.missaoCanto = async function (m) {
  var e = [];
  var estados = {
    "antes do registro": [{}, "firme"],
    "depois do registro": [{ seq: { today_done: true } }, "contente"],
    "Duo, só o par registrou": [{ email: "duo@exemplo.com", seq: { today_done: false } }, "firme"],
    "Duo, só a pessoa registrou": [{ email: "duo-sem@exemplo.com", seq: { today_done: true } }, "contente"],
    "Rival": [{ email: "rival-placar@exemplo.com", seq: { today_done: false } }, "firme"]
  };
  ["dia difícil", "passei do limite", "cartão de ontem", "recuperação", "volta depois da falta"].forEach(function (nome) { estados[nome] = [SOME[nome], "compreensivo"]; });
  var iguais = {};
  await emLotes(Object.keys(estados), 4, async function (nome) {
    var c = estados[nome];
    /* Os sinais do Hoje não valem aqui. */
    var t = await abrir("missao.html", Object.assign({ email: COMUM, mutante: m, sessao: { nexus_v2_urso_pula: "1", nexus_v2_urso_sim: "1" } }, c[0]));
    for (var tema of ["dark", "light"]) {
      await t.p.evaluate(function (x) { document.documentElement.setAttribute("data-theme", x); }, tema);
      var s = await t.p.evaluate(urso, "urso-missao");
      var l = await t.p.evaluate(lugarNaMissao);
      if (s.vista !== "vista-missao" || !s.ve || s.pose !== c[1] || s.largura !== 76 || !s.mudo || !s.dentro || s.ursos !== 1 || t.erros.length) e.push("Missão, " + nome + ": o urso " + c[1] + " no canto (" + JSON.stringify(s) + (t.erros[0] || "") + ")");
      if (l.bate || l.livre || l.guarda || l.largo) e.push("Missão, " + nome + ": sem encostar em nada, sem o dormindo e nada guardado (" + JSON.stringify([l.bate, l.livre, l.guarda, l.largo]) + ")");
    }
    await t.p.waitForTimeout(500);
    s = await t.p.evaluate(urso, "urso-missao");
    if (s.gestos || s.tempos || /mexe/.test(l.classe)) e.push("Missão, " + nome + ": sempre parado (" + s.gestos + ")");
    if (c[1] === "compreensivo") iguais[l.desenho + l.classe] = 1;
    await t.ctx.close();
  });
  if (Object.keys(iguais).length > 1) e.push("Missão: o compreensivo tem de ser igual em todos os casos");
  /* Título longo e selo do Duo, da tela de 341 px para cima; nada desce. */
  await emLotes([[COMUM, 341], [COMUM, 360], [COMUM, 390], ["duo@exemplo.com", 341], ["duo@exemplo.com", 390], ["rival-placar@exemplo.com", 341]], 3, async function (c) {
    var base = { email: c[0], largura: c[1], lista: { title: LONGO }, mutante: m };
    var com = await abrir("missao.html", base);
    var a = await com.p.evaluate(lugarNaMissao);
    var ve = (await com.p.evaluate(urso, "urso-missao")).ve;
    var sem = await abrir("missao.html", Object.assign({}, base, { sem: "urso.js" }));
    var b = await sem.p.evaluate(lugarNaMissao);
    if (!ve || a.bate || a.largo || a.topo !== b.topo) e.push("Missão, " + c + ", título longo: o urso não cobre nem empurra (" + JSON.stringify([ve, a.bate, a.topo, b.topo]) + ")");
    await com.ctx.close();
    await sem.ctx.close();
  });
  var PROGRESSO = /^GET .*\/api\/checkins\/\d+(\?|$)/;
  var negados = {
    "dia livre": { email: LIVRE, dorme: true },
    "dias com erro": { rotas: [[PROGRESSO, json(500, {})]] },
    "sequência com erro": { rotas: [[/^GET .*\/streak(\?|$)/, json(500, {})]] },
    "missão com erro": { rotas: [[LISTA, json(500, {})]], vista: "vista-erro" },
    "missão parada": { lista: { status: "paused" }, vista: "" },
    "missão à espera": { lista: { status: "waiting" } },
    "missão encerrada": { lista: { status: "completed" }, vista: "" },
    "ciclo no fim": { lista: { day: 31 }, seq: { day: 31 }, vista: "" },
    "sem missão": { email: VAZIO, vista: "" },
    "340 px": { largura: 340 },
    "320 px a 200%": { largura: 160, altura: 320, escala: 2 },
    "sem urso.js": { sem: "urso.js" },
    "urso com erro": { quebra: "tudo" }
  };
  await emLotes(Object.keys(negados), 4, async function (nome) {
    var c = negados[nome];
    var n = await abrir("missao.html", Object.assign({ email: COMUM, mutante: m }, c));
    var x = await n.p.evaluate(urso, "urso-missao");
    var l = await n.p.evaluate(lugarNaMissao);
    if (x.vista !== (c.vista === undefined ? "vista-missao" : c.vista || x.vista) || x.ve || l.livre !== !!c.dorme || n.erros.length) e.push("Missão, " + nome + ": sem urso no canto (" + JSON.stringify([x.vista, x.ve, l.livre, n.erros[0]]) + ")");
    await n.ctx.close();
  });
  var off = await abrir("missao.html", { email: COMUM, mutante: m });
  await off.ir("missao.html?rede=off");
  var o = await off.p.evaluate(urso, "urso-missao");
  if (o.vista !== "vista-missao" || o.ve) e.push("Missão, sem internet: sem urso (" + o.vista + ")");
  await off.ctx.close();
  /* Frase de crise: o urso do canto sai, sem a trava geral; e uma nova pintura da
     tela não o traz de volta. */
  for (var geral of [false, true]) {
    var k = await abrir("missao.html", { email: COMUM, mutante: m, rotas: [[/^(PATCH|PUT) .*\/api\/missions/, json(200, { saved: false, crisis: true, message: "Texto de ajuda." })]] });
    if (!(await k.p.evaluate(urso, "urso-missao")).ve) e.push("Missão: o urso tinha de estar no canto antes da frase de crise");
    if (!geral) await k.p.evaluate(function () { nexusAjudaApareceu = function () {}; });
    await k.p.click("#btn-editar-janela");
    await k.p.fill("#campo-janela", "terças às 20h");
    await k.p.click("#btn-guardar-janela");
    await k.p.waitForFunction(function () { return document.getElementById("janela-alerta").textContent === "Texto de ajuda."; });
    await k.p.waitForTimeout(100);
    if (geral) await k.p.evaluate(function () { pintarUrsoDaMissao(modeloAtual); });
    if ((await k.p.evaluate(urso, "urso-missao")).ve) e.push("Missão, frase de crise" + (geral ? " e nova pintura" : "") + ": nenhum urso");
    await k.ctx.close();
  }
  return e;
};

/* ---------- Leva 3: Comunidade, Moedas e Novo título ---------- */
function urso(id) {
  var c = document.getElementById(id);
  var r = c.getBoundingClientRect();
  return {
    vista: (document.querySelector(".vista:not([hidden])") || {}).id || "", tag: c.tagName, ve: c.getClientRects().length > 0, pose: c.getAttribute("data-pose") || "", largura: c.offsetWidth,
    mudo: (c.getAttribute("aria-hidden") === "true" || c.getAttribute("alt") === "") && !c.textContent.trim(), dentro: r.left >= 0 && r.right <= window.innerWidth,
    ursos: Array.prototype.filter.call(document.querySelectorAll(".urso, [class*=urso-]"), function (u) { return u.tagName !== "stop" && u.getClientRects().length > 0; }).length,
    gestos: window.__gestos.join(), tempos: document.getAnimations().filter(function (a) { return /^u[adchks]-/.test(a.animationName || ""); }).map(function (a) { var t = a.effect.getComputedTiming(); return t.duration + "x" + t.iterations; }).join()
  };
}
var VAZIA = "comunidade.html?c=leitura&cenario=comunidade-vazia";
var BLOQUEIOS = /^GET .*\/users\/me\/blocks/;
var SEM_BLOQUEIO = [BLOQUEIOS, json(200, { blocks: [] })];
var POSTS = /^GET .*\/communities\/[a-z-]+\/posts/;
var DESTAQUES = /^GET .*\/communities\/[a-z-]+\/highlights/;
CASOS.comunidade = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await abrir(VAZIA, { email: COMUM, escuro: escuro, mutante: m, rotas: [SEM_BLOQUEIO] });
    var s = await t.p.evaluate(urso, "urso-acena");
    if (s.vista !== "vista-feed" || !s.ve || s.pose !== "acenando" || s.largura !== 140 || !s.mudo || s.ursos !== 1 || s.tempos !== "2000x1,2000x1" || t.erros.length) e.push("comunidade vazia: um urso acena 2 s, uma vez (" + JSON.stringify(s) + (t.erros[0] || "") + ")");
    await t.p.waitForTimeout(2100);
    s = await t.p.evaluate(urso, "urso-acena");
    if (!s.ve || s.tempos || s.gestos.split(",").length !== 2) e.push("comunidade vazia: depois fica parado");
    /* A primeira publicação tira o urso. */
    await t.p.evaluate(function () { acrescentarPosts([{ id: 77, content: "Primeira", username: "x", created_at: new Date().toISOString() }]); });
    if ((await t.p.evaluate(urso, "urso-acena")).ve) e.push("comunidade: com uma publicação, sem urso");
    await t.ctx.close();
  }
  var post = { id: 5, content: "Oi", username: "x", created_at: new Date().toISOString(), supports: 4 };
  var negados = {
    "com publicações": { pagina: "comunidade.html?c=leitura", vista: "vista-feed" },
    "só um destaque": { rotas: [[DESTAQUES, json(200, { highlights: [post] })]], vista: "vista-feed" },
    "destaques com erro": { rotas: [[DESTAQUES, json(503, {})]], vista: "vista-feed" },
    "lista com erro": { rotas: [[POSTS, json(503, {})]], vista: "vista-feed" },
    "há mais páginas": { rotas: [[POSTS, json(200, { posts: [], next_cursor: "abc" })]], vista: "vista-feed" },
    "bloqueou alguém": { rotas: [[BLOQUEIOS, json(200, { blocks: [{ block_id: 1, username: "x" }] })]], vista: "vista-feed" },
    "bloqueios com erro": { rotas: [[BLOQUEIOS, json(500, {})]], vista: "vista-feed" },
    "comunidade fechada": { pagina: "comunidade.html?c=leitura&cenario=comunidade-fechada", rotas: [[DESTAQUES, json(200, { highlights: [] })], [POSTS, json(200, { posts: [], next_cursor: null })]], vista: "" },
    "área de Alimentação": { pagina: "comunidade.html?c=alimentacao&cenario=comunidade-vazia", vista: "vista-feed" },
    "erro ao abrir": { pagina: "comunidade.html?c=leitura&cenario=comunidade-erro", vista: "vista-aviso" },
    "confirmar 18+": { rotas: [[/^GET .*\/communities\/leitura(\?|$)/, json(403, { adult_confirmation_required: true })]], vista: "vista-idade" },
    "sem urso.js": { sem: "urso.js", vista: "vista-feed" },
    "sem internet": { pagina: VAZIA + "&rede=off", vista: "vista-aviso" },
    "320 px a 200%": { largura: 160, altura: 320, escala: 2, vista: "vista-feed" }
  };
  await emLotes(Object.keys(negados), 4, async function (nome) {
    var c = negados[nome];
    var n = await abrir(c.pagina || VAZIA, Object.assign({ email: COMUM, mutante: m }, c, { rotas: (c.rotas || []).concat([SEM_BLOQUEIO]) }));
    var x = await n.p.evaluate(urso, "urso-acena");
    if ((c.vista && x.vista !== c.vista) || x.ve || x.gestos || n.erros.length) e.push("comunidade, " + nome + ": sem urso (" + JSON.stringify([x.vista, x.ve, x.gestos, n.erros[0]]) + ")");
    await n.ctx.close();
  });
  var parados = { "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } }, "movimento reduzido": { reduzido: true }, "já acenou, ou a ajuda apareceu hoje": { local: { nexus_v2_urso_acenou: hojeLocal() } } };
  for (var p of Object.keys(parados)) {
    var q = await abrir(VAZIA, Object.assign({ email: COMUM, mutante: m, rotas: [SEM_BLOQUEIO] }, parados[p]));
    s = await q.p.evaluate(urso, "urso-acena");
    if (!s.ve || s.gestos) e.push("comunidade vazia, " + p + ": o urso aparece parado");
    await q.ctx.close();
  }
  /* A mesma trava na tela sem missão do Hoje. */
  var h = await abrir("hoje.html", { email: VAZIO, local: { nexus_v2_urso_acenou: hojeLocal() }, mutante: m });
  s = await h.p.evaluate(urso, "urso-acena");
  if (!s.ve || s.gestos) e.push("sem missão, a ajuda apareceu hoje: parado");
  await h.ctx.close();
  /* Alerta de crise ou de alimentação com o urso na tela: ele sai. */
  for (var alerta of [{ crisis: true }, { crisis: false, crisis_kind: "alimentar_aviso" }]) {
    var a = await abrir(VAZIA, { email: COMUM, mutante: m, rotas: [[/^POST .*\/api\/feedback/, json(200, alerta)], SEM_BLOQUEIO] });
    if (!(await a.p.evaluate(urso, "urso-acena")).ve) e.push("comunidade: o urso tinha de estar na tela antes do aviso");
    await a.p.evaluate(function () { return nexusPedir("/api/feedback", { message: "x" }, { auth: true }); });
    if ((await a.p.evaluate(urso, "urso-acena")).ve) e.push("comunidade: com o aviso de ajuda, o urso sai");
    await a.ctx.close();
  }
  return e;
};

function moedas(minhas, saldo, emUso) {
  var precos = { padrao: 0, bolinha: 7, folha: 14, arco: 21 };
  return { balance: saldo, in_use: emUso || "padrao", shapes: Object.keys(precos).map(function (k) {
    var minha = k === "padrao" || minhas.indexOf(k) !== -1;
    return { key: k, price: precos[k], owned: minha, in_use: (emUso || "padrao") === k, missing: minha ? 0 : Math.max(0, precos[k] - saldo) };
  }) };
}
var COINS = /^GET .*\/api\/coins(\?|$)/;
var COMPRA = /^POST .*\/api\/coins\/buy/;
var USO = /^POST .*\/api\/coins\/use/;
async function trocar(t, forma) {
  await t.p.click('.forma[data-forma="' + forma + '"] .btn-trocar');
  await t.p.click("#btn-confirmar-troca");
  await t.p.waitForFunction(function () { return document.getElementById("btn-confirmar-troca").getAttribute("aria-busy") === "false"; });
  await t.p.waitForTimeout(400);
}
CASOS.moedas = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var vez = 0;
    var t = await abrir("moedas.html", { email: COMUM, escuro: escuro, mutante: m, rotas: [
      [COINS, json(200, moedas([], 30))],
      [COMPRA, function (r) { vez += 1; return json(200, vez === 1 ? moedas(["bolinha"], 23) : moedas(["bolinha", "folha"], 9))(r); }],
      [USO, json(200, moedas(["bolinha", "folha"], 9, "bolinha"))]
    ] });
    var s = await t.p.evaluate(urso, "urso-moedas");
    if (s.vista !== "vista-moedas" || s.ve || s.gestos) e.push("Moedas: ao abrir, sem urso");
    var antes = await t.p.evaluate(function () { return document.getElementById("formas").getBoundingClientRect().top; });
    await trocar(t, "bolinha");
    s = await t.p.evaluate(urso, "urso-moedas");
    if (!s.ve || s.pose !== "contente" || s.largura !== 76 || !s.mudo || !s.dentro || s.ursos !== 1 || s.gestos !== "uc-pulo" || s.tempos !== "1100x1") e.push("Moedas: troca confirmada, um pulinho de 1,1 s (" + JSON.stringify(s) + ")");
    if (await t.p.evaluate(function () { return document.getElementById("formas").getBoundingClientRect().top; }) !== antes) e.push("Moedas: a lista não pode descer quando o urso entra");
    var bate = await t.p.evaluate(function () {
      var r = document.getElementById("urso-moedas").getBoundingClientRect();
      return ["link-ajuda", "voltar", "titulo", "saldo"].filter(function (id) { var f = document.createRange(); f.selectNodeContents(document.getElementById(id)); var q = f.getBoundingClientRect(); return q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }).join();
    });
    if (bate) e.push("Moedas: o urso encosta em " + bate);
    if (!/btn-usar/.test(await t.p.evaluate(function () { return document.activeElement.className; }))) e.push("Moedas: o foco continua no «Usar»");
    await t.p.waitForTimeout(900);
    await trocar(t, "folha");
    s = await t.p.evaluate(urso, "urso-moedas");
    if (s.gestos !== "uc-pulo,uc-pulo") e.push("Moedas: outra troca, outro pulo (" + s.gestos + ")");
    await t.p.waitForTimeout(900);
    await t.p.click('.forma[data-forma="bolinha"] .btn-usar');
    await t.p.waitForTimeout(400);
    s = await t.p.evaluate(urso, "urso-moedas");
    if (s.ve || s.gestos !== "uc-pulo,uc-pulo") e.push("Moedas: «Usar» não tem urso");
    if (t.erros.length) e.push("Moedas: erro de script " + t.erros[0]);
    await t.ctx.close();
  }
  var negados = {
    "saldo insuficiente": [[COMPRA, json(409, { code: "not_enough_coins", missing: 3 })]],
    "erro do servidor": [[COMPRA, json(500, {})]],
    "resposta sem as formas": [[COMPRA, json(200, { ok: true })]],
    "resposta sem a forma na conta": [[COMPRA, json(200, moedas([], 30))]]
  };
  await emLotes(Object.keys(negados), 4, async function (nome) {
    var n = await abrir("moedas.html", { email: COMUM, mutante: m, rotas: [[COINS, json(200, moedas([], 30))]].concat(negados[nome]) });
    await trocar(n, "bolinha");
    var x = await n.p.evaluate(urso, "urso-moedas");
    if (x.ve || x.gestos) e.push("Moedas, " + nome + ": sem urso");
    await n.ctx.close();
  });
  var boa = [[COINS, json(200, moedas([], 30))], [COMPRA, json(200, moedas(["bolinha"], 23))]];
  var modos = { "Animações desligadas": { local: { nexus_v2_animacoes: "nao" }, ve: true }, "movimento reduzido": { reduzido: true, ve: true }, "sem urso.js": { sem: "urso.js", ve: false }, "urso com erro": { quebra: "tudo", ve: false }, "320 px a 200%": { largura: 160, altura: 320, escala: 2, ve: false } };
  await emLotes(Object.keys(modos), 3, async function (nome) {
    var q = await abrir("moedas.html", Object.assign({ email: COMUM, mutante: m, rotas: boa }, modos[nome]));
    await trocar(q, "bolinha");
    var x = await q.p.evaluate(urso, "urso-moedas");
    var saldo = await q.p.evaluate(function () { return document.getElementById("saldo").textContent + "|" + document.getElementById("dialogo-trocar").open; });
    if (x.ve !== modos[nome].ve || x.gestos || q.erros.length || !/23.*\|false/.test(saldo)) e.push("Moedas, " + nome + ": a troca segue igual, sem gesto (" + JSON.stringify([x.ve, x.gestos, saldo, q.erros[0]]) + ")");
    await q.ctx.close();
  });
  return e;
};

var TITULO = { name: "Praticante", level: 2, marks: 5 };
var PENDENTE = { nexus_v2_titulo_pendente: JSON.stringify(TITULO), nexus_v2_titulo_visto: JSON.stringify(TITULO) };
CASOS.titulo = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await abrir("novo-titulo.html", { email: COMUM, escuro: escuro, local: PENDENTE, sessao: { nexus_v2_urso_pula: "1" }, mutante: m });
    var s = await t.p.evaluate(urso, "urso");
    if (s.vista !== "vista-titulo" || !s.ve || s.pose !== "contente" || s.largura !== 140 || !s.mudo || s.ursos !== 1 || s.gestos !== "uc-pulo" || s.tempos !== "1100x1" || t.erros.length) e.push("título novo: o mesmo urso de 140 px pula uma vez (" + JSON.stringify(s) + ")");
    await t.p.reload({ waitUntil: "load" });
    await t.pronto();
    s = await t.p.evaluate(urso, "urso");
    if (!s.ve || s.gestos) e.push("título novo: recarregar não repete");
    await t.ctx.close();
  }
  var parados = { "sem o sinal (dia difícil, limite, ajuda)": { sessao: {} }, "Animações desligadas": { local: Object.assign({ nexus_v2_animacoes: "nao" }, PENDENTE) }, "movimento reduzido": { reduzido: true }, "sem urso.js": { sem: "urso.js" }, "urso com erro": { quebra: "tudo" } };
  await emLotes(Object.keys(parados), 3, async function (nome) {
    var q = await abrir("novo-titulo.html", Object.assign({ email: COMUM, local: PENDENTE, sessao: { nexus_v2_urso_pula: "1" }, mutante: m }, parados[nome]));
    var x = await q.p.evaluate(urso, "urso");
    if (!x.ve || x.gestos || x.vista !== "vista-titulo" || q.erros.length || (/sem urso|erro/.test(nome) && x.tag !== "IMG")) e.push("título novo, " + nome + ": o urso fica parado (" + JSON.stringify([x.ve, x.tag, x.gestos, q.erros[0]]) + ")");
    await q.ctx.close();
  });
  /* O caminho de verdade: do registro e da entrada na comunidade até a tela. */
  var MERITO = [/^GET .*\/communities\/merit\/me/, json(200, { title: TITULO })];
  var ANTES = { nexus_v2_titulo_visto: JSON.stringify({ name: "Iniciante", level: 1, marks: 5 }) };
  var caminhos = { "dia comum": [CHECKIN_OK, {}, "uc-pulo"], "passei do limite": [com({ relapse: true }), {}, ""], "dia difícil": [com({ checkin: { completed: true, difficult: true } }), {}, ""], "volta": [CHECKIN_OK, { nexus_v2_origem_recuperacao: "1" }, ""] };
  await emLotes(Object.keys(caminhos), 2, async function (nome) {
    var c = caminhos[nome];
    var r = await abrir("checkin.html", { email: COMUM, posta: c[0], sessao: c[1], local: ANTES, rotas: [MERITO], mutante: m });
    await r.p.fill("#nota", "Fiz a minha parte hoje com calma");
    await r.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
    await r.p.waitForURL(/novo-titulo/, { timeout: 5000 });
    await r.pronto();
    var x = await r.p.evaluate(urso, "urso");
    if (!x.ve || x.gestos !== c[2]) e.push("registro (" + nome + ") com título novo: gesto «" + c[2] + "» (" + x.gestos + ")");
    if (await r.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_pula"); }) !== null) e.push("título novo: o sinal some na leitura");
    await r.ctx.close();
  });
  var STREAK = /^GET .*\/streak(\?|$)/;
  var entradas = {
    "dia comum": [{}, "uc-pulo"],
    "sem missão": [{ email: VAZIO }, "uc-pulo"],
    "dia difícil": [SOME["dia difícil"], ""],
    "passei do limite": [SOME["passei do limite"], ""],
    "outra missão em dia difícil": [SOME["outra missão em dia difícil"], ""],
    "recuperação": [{ seq: { recovery_needed: true } }, ""],
    "volta depois da falta": [SOME["volta depois da falta"], ""],
    "sem o dia": [{ seq: function (s) { delete s.day; } }, ""],
    "missões com erro": [{ rotas: [[LISTA, json(500, {})]] }, ""],
    "sequência com erro": [{ rotas: [[STREAK, json(500, {})]] }, ""],
    "servidor sem responder": [{ rotas: [[STREAK, function () {}]] }, ""]
  };
  /* Saiu durante a espera: o título ainda não conta como mostrado, e na volta a tela
     abre. Duas chamadas juntas abrem uma vez só. */
  var prende = true;
  var saiu = await abrir("comunidades.html", { email: COMUM, local: ANTES, mutante: m, rotas: [[STREAK, function (r) { if (!prende) return json(200, { day: 10, today_done: true, difficult_days: [], relapse_days: [] })(r); }]] });
  await saiu.p.evaluate(function (x) { NexusTituloNovo.verificar(x); }, TITULO);
  await saiu.p.waitForTimeout(300);
  await saiu.ir("equipe.html");
  if (await saiu.p.evaluate(function () { return localStorage.getItem("nexus_v2_titulo_pendente") !== null || !/Iniciante/.test(localStorage.getItem("nexus_v2_titulo_visto")); })) e.push("saiu na espera: o título novo não pode contar como mostrado");
  prende = false;
  await saiu.ir("comunidades.html");
  await saiu.p.evaluate(function (x) {
    var guarda = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k) { if (k === "nexus_v2_titulo_pendente") guarda.call(sessionStorage, "teste_aberturas", String(Number(sessionStorage.getItem("teste_aberturas") || 0) + 1)); return guarda.apply(this, arguments); };
    NexusTituloNovo.verificar(x);
    NexusTituloNovo.verificar(x);
  }, TITULO);
  await saiu.p.waitForURL(/novo-titulo/, { timeout: 6000 }).catch(function () { e.push("saiu na espera: na volta, a tela do título novo tem de abrir"); });
  await saiu.p.waitForTimeout(300);
  if (await saiu.p.evaluate(function () { return sessionStorage.getItem("teste_aberturas"); }) !== "1") e.push("título novo: duas chamadas juntas abrem a tela uma vez só");
  await saiu.ctx.close();
  await emLotes(Object.keys(entradas), 3, async function (nome) {
    var c = entradas[nome];
    var t = await abrir("comunidades.html", Object.assign({ email: COMUM, local: ANTES, mutante: m }, c[0]));
    await t.p.evaluate(function (x) { NexusTituloNovo.verificar(x); }, TITULO);
    await t.p.waitForURL(/novo-titulo/, { timeout: 6000 });
    await t.pronto();
    var x = await t.p.evaluate(urso, "urso");
    if (!x.ve || x.gestos !== c[1]) e.push("entrou na comunidade com título novo (" + nome + "): gesto «" + c[1] + "» (" + x.gestos + ")");
    var sobra = await t.p.evaluate(function () { return Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(function (k) { return /urso|dificil|limite/.test(k); }).join(); });
    if (sobra) e.push("entrou na comunidade (" + nome + "): nada novo guardado (" + sobra + ")");
    await t.ctx.close();
  });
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
    ["mão surpresa", "hoje.html", { email: COMUM }, "gesto"],
    ["aceno sem missão", "hoje.html", { email: VAZIO }, "gesto"],
    ["tudo, mão surpresa", "hoje.html", { email: COMUM }, "tudo"],
    ["tudo, sem missão", "hoje.html", { email: VAZIO }, "tudo"],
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
    if (s.vista !== (c[2].email === VAZIO ? "vista-vazia" : c[1] === "hoje.html" ? "vista-dia" : "vista-missao") || depois !== antes || t.erros.length) e.push(c[0] + " com erro: a tela tem de abrir inteira (" + s.vista + ", " + (t.erros[0] || "texto diferente") + ")");
    await t.ctx.close();
  });
  /* O texto de ajuda na conversa aparece mesmo com o urso quebrado. */
  var crise = await abrir("hoje.html", { email: COMUM, quebra: "tudo", mutante: m, rotas: [[/^POST .*\/api\/assistant/, json(200, { crisis: true, message: "Texto de ajuda.", source: "crisis" })]] });
  await crise.p.evaluate(function () {
    document.getElementById("assistente-pergunta").value = "uma pergunta";
    document.getElementById("assistente-form").requestSubmit();
  });
  await crise.p.waitForSelector(".assistente.crise");
  await crise.p.waitForTimeout(200);
  if (!/Texto de ajuda\./.test(await crise.p.evaluate(function () { return document.getElementById("conteudo").innerText; })) || crise.erros.length) e.push("crise na conversa com o urso quebrado: o texto de ajuda tem de aparecer");
  await crise.ctx.close();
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

/* ---------- Leva 2 ---------- */
var CORS = { "Access-Control-Allow-Origin": "*" };
function json(status, corpo) { return function (r) { return r.fulfill({ status: status, contentType: "application/json", headers: CORS, body: JSON.stringify(corpo) }); }; }
var LISTA = /^GET .*\/api\/missions(\?|$)/;
function hojeLocal(menos) {
  var d = new Date();
  d.setDate(d.getDate() - (menos || 0));
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function mao() {
  var u = document.getElementById("urso-hoje");
  return {
    armado: !!u && (u.classList.contains("urso-mao") || u.classList.contains("urso-mexe")),
    pose: u ? u.getAttribute("data-pose") || "" : "",
    espera: u && u.style ? u.style.getPropertyValue("--espera") : "",
    x: u ? Math.round(u.getBoundingClientRect().left * 10) / 10 : 0,
    alto: u ? Math.round(u.getBoundingClientRect().height) : 0,
    tempos: document.getAnimations().filter(function (a) { return /^uh-/.test(a.animationName || ""); }).map(function (a) { var t = a.effect.getComputedTiming(); return t.delay + "+" + t.duration + "x" + t.iterations; }).join(),
    data: localStorage.getItem("nexus_v2_urso_acenou"),
    acenou: window.__gestos.indexOf("uh-braco") !== -1,
    gestos: window.__gestos.join(),
    largo: document.documentElement.scrollWidth > window.innerWidth
  };
}

CASOS.surpresa = async function (m) {
  var e = [];
  var casos = [["pendente claro", {}, "firme"], ["registrado escuro", { escuro: true, seq: { today_done: true } }, "contente"]];
  await Promise.all(casos.map(async function (c) {
    var t = await abrir("hoje.html", Object.assign({ email: COMUM, sorte: 0, mutante: m }, c[1]));
    var a = await t.p.evaluate(mao);
    if (a.pose !== c[2] + "-mao" || a.espera !== "2.00s" || a.tempos !== "2000+3400x1,2000+3400x1") e.push(c[0] + ": mão escondida, espera sorteada e 3,4 s (" + JSON.stringify(a) + ")");
    if (a.data !== null || a.acenou) e.push(c[0] + ": só conta quando o gesto começa");
    if (a.largo) e.push(c[0] + ": criou rolagem lateral");
    await t.p.waitForFunction(function () { return window.__gestos.indexOf("uh-braco") !== -1; }, null, { timeout: 4000 }).catch(function () { e.push(c[0] + ": não acenou"); });
    var b = await t.p.evaluate(mao);
    if (b.data !== hojeLocal()) e.push(c[0] + ": guarda só a data de hoje (" + b.data + ")");
    if (b.largo) e.push(c[0] + ": rolagem lateral no aceno");
    await t.p.waitForTimeout(3700);
    var f = await t.p.evaluate(mao);
    if (f.armado || f.pose !== c[2] || Math.abs(f.x - a.x) > 0.2 || f.alto !== a.alto) e.push(c[0] + ": no fim volta ao urso sem mão, no mesmo lugar (" + JSON.stringify([a.x, a.alto, f]) + ")");
    await t.p.reload({ waitUntil: "load" });
    await t.pronto();
    if ((await t.p.evaluate(mao)).armado) e.push(c[0] + ": uma vez por dia");
    if (t.erros.length) e.push(c[0] + ": erro de script " + t.erros[0]);
    await t.ctx.close();
  }));
  var tarde = await abrir("hoje.html", { email: COMUM, sorte: 0.9999, local: { nexus_v2_urso_acenou: hojeLocal(1) }, mutante: m });
  var x = await tarde.p.evaluate(mao);
  if (!x.armado || x.espera !== "6.00s") e.push("outro dia acena de novo, espera de até 6 s (" + x.espera + ")");
  await tarde.p.evaluate(function () { nexusMarcarAceno(); nexusLimparSessao(); });
  if (await tarde.p.evaluate(function () { return localStorage.getItem("nexus_v2_urso_acenou"); }) !== hojeLocal()) e.push("sair da conta não pode zerar o «uma vez por dia» do aparelho");
  await tarde.ctx.close();
  return e;
};

var SEM_SURPRESA = {
  "já acenou hoje": { local: { nexus_v2_urso_acenou: hojeLocal() } },
  "pulou nesta abertura": { seq: { today_done: true }, sessao: { nexus_v2_urso_pula: "1" }, pulou: "uc-pulo" },
  "disse que sim nesta abertura": { sessao: { nexus_v2_urso_sim: "1" }, pulou: "us-sim" },
  "dia livre": { email: LIVRE },
  "recuperação": { seq: { recovery_needed: true } },
  "recuperação com o dia feito": { seq: { recovery_needed: true, today_done: true } },
  "ontem sem registro": { seq: { missed_yesterday: true, missed_days_before_today: 1 } },
  "dia difícil": { seq: { today_done: true, difficult_days: [10] } },
  "passei do limite": { seq: { today_done: true, relapse_days: [10] } },
  "missão parada": { lista: { status: "waiting" } },
  "ciclo encerrado": { seq: { day: 31 }, lista: { day: 31 }, sessao: { nexus_v2_adiar_fim: "1" } },
  "erro": { rotas: [[/^GET .*\/streak/, json(500, {})]] },
  "outra missão em dia difícil": { email: TRES },
  "outra missão no limite": SOME["outra missão no limite"],
  "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } },
  "movimento reduzido": { reduzido: true }
};
CASOS.semSurpresa = async function (m) {
  var e = [];
  await Promise.all(Object.keys(SEM_SURPRESA).map(async function (nome) {
    var c = SEM_SURPRESA[nome];
    var t = await abrir("hoje.html", Object.assign({ email: COMUM, sorte: 0, mutante: m }, c));
    var a = await t.p.evaluate(mao);
    if (c.pulou && a.gestos !== c.pulou) e.push(nome + ": o gesto da abertura era " + c.pulou + " (" + a.gestos + ")");
    if (nome === "dia livre") {
      /* Mesmo que o urso do canto voltasse a aparecer: nada estava à espera. */
      await t.p.evaluate(function () { document.getElementById("urso-hoje").classList.remove("urso-fora"); });
      await t.p.waitForTimeout(300);
      a = await t.p.evaluate(mao);
    }
    if (/-mao$/.test(a.pose) || a.tempos || a.acenou) e.push(nome + ": não pode acenar");
    if (c.pulou) {
      await t.p.waitForTimeout(1500);
      if ((await t.p.evaluate(mao)).armado) e.push(nome + ": depois do gesto, parado");
    }
    if (t.erros.length) e.push(nome + ": erro de script " + t.erros[0]);
    await t.ctx.close();
  }));
  /* Sem internet e volta da ajuda, na mesma aba. */
  for (var volta of ["rede", "ajuda"]) {
    var v = await abrir(volta === "rede" ? "hoje.html" : "crise.html", { email: COMUM, sorte: 0, mutante: m });
    if (volta === "rede") await v.ir("hoje.html?rede=off");
    else {
      /* Sem a data (armazenamento limpo no meio), a trava do referrer vale sozinha. */
      await v.p.evaluate(function () { localStorage.removeItem("nexus_v2_urso_acenou"); sessionStorage.removeItem("nexus_v2_urso_parado"); location.href = "hoje.html?tema=claro"; });
      await v.p.waitForURL(/hoje/);
      await v.pronto();
    }
    if ((await v.p.evaluate(mao)).armado) e.push(volta === "rede" ? "sem internet: não acena" : "volta da ajuda: não acena");
    await v.ctx.close();
  }
  return e;
};

/* Durante a espera: esconder a aba ou sair cancela, e o dia não conta. A ajuda
   cancela e encerra os gestos do dia. */
CASOS.desiste = async function (m) {
  var e = [];
  async function conferir(t, nome, ajuda) {
    await t.p.waitForTimeout(2300);
    var a = await t.p.evaluate(mao);
    if (a.armado || a.acenou || a.data !== (ajuda ? hojeLocal() : null)) e.push(nome + (ajuda ? ": cancela e não acena mais hoje (" : ": cancela e não conta o dia (") + "(" + JSON.stringify(a) + ")");
    await t.ctx.close();
  }
  await Promise.all([
    (async function () {
      var t = await abrir("hoje.html", { email: COMUM, sorte: 0, mutante: m });
      if (!(await t.p.evaluate(mao)).armado) e.push("aba escondida: a espera tinha de estar valendo");
      await t.p.evaluate(function () {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: function () { return "hidden"; } });
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.visibilityState;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await conferir(t, "aba escondida");
    })(),
    (async function () {
      var t = await abrir("hoje.html", { email: COMUM, sorte: 0, mutante: m });
      await t.p.evaluate(function () { window.dispatchEvent(new Event("pagehide")); });
      await conferir(t, "saiu da tela");
    })(),
    (async function () {
      var t = await abrir("hoje.html", { email: COMUM, sorte: 0, mutante: m, rotas: [[/^POST .*\/api\/assistant/, json(200, { crisis: true, message: "Texto de ajuda.", source: "crisis" })]] });
      await t.p.evaluate(function () {
        document.getElementById("assistente-pergunta").value = "uma pergunta";
        document.getElementById("assistente-form").requestSubmit();
      });
      await t.p.waitForSelector(".assistente.crise");
      /* Nem se o urso voltar a aparecer. */
      await t.p.evaluate(function () { document.getElementById("urso-hoje").hidden = false; });
      await conferir(t, "crise na conversa", true);
    })()
  ]);
  return e;
};

/* Ajuda de crise em qualquer lugar: nenhum gesto depois, mesmo voltando ao Hoje por
   outra tela (sem o referrer de crise.html). A marca é a do aceno comum, só a data. */
var ALERTA = { crisis: true, crisis_level: "alto", message: "Texto de ajuda.", source: "crisis" };
var LUGARES = {
  "conversa do Hoje": { pagina: "hoje.html", rotas: [[/^POST .*\/api\/assistant/, json(200, ALERTA)]], fazer: async function (t) {
    await t.p.evaluate(function () {
      document.getElementById("assistente-pergunta").value = "uma pergunta";
      document.getElementById("assistente-form").requestSubmit();
    });
    await t.p.waitForSelector(".assistente.crise");
  } },
  "quando e onde da Missão": { pagina: "missao.html", rotas: [[/^(PATCH|PUT) .*\/api\/missions/, json(200, ALERTA)]], fazer: async function (t) {
    await t.p.click("#btn-editar-janela");
    await t.p.fill("#campo-janela", "terças às 20h");
    await t.p.click("#btn-guardar-janela");
    await t.p.waitForFunction(function () { return document.getElementById("janela-alerta").textContent === "Texto de ajuda."; });
  } },
  "check-in": { pagina: "checkin.html", posta: ALERTA, fazer: async function (t) {
    await t.p.fill("#nota", "Fiz a minha parte hoje com calma");
    await t.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
    await t.p.waitForURL(/crise/);
  } },
  "tela de ajuda": { pagina: "crise.html", fazer: async function () {} },
  "qualquer resposta com o alerta": { pagina: "ajustes.html", rotas: [[/^POST .*\/api\/feedback/, json(200, ALERTA)]], fazer: async function (t) {
    await t.p.evaluate(function () { return nexusPedir("/api/feedback", { message: "x" }, { auth: true }); });
  } },
  "aviso calmo de alimentação": { pagina: "ajustes.html", rotas: [[/^POST .*\/api\/feedback/, json(200, { crisis: false, crisis_kind: "alimentar_aviso" })]], fazer: async function (t) {
    await t.p.evaluate(function () { return nexusPedir("/api/feedback", { message: "x" }, { auth: true }); });
  } }
};
CASOS.depoisDaAjuda = async function (m) {
  var e = [];
  await emLotes(Object.keys(LUGARES), 3, async function (nome) {
    var c = LUGARES[nome];
    var t = await abrir("equipe.html", { email: COMUM, sorte: 0, posta: c.posta, rotas: c.rotas, mutante: m, semEspera: true });
    await t.p.goto(t.url(c.pagina), { waitUntil: "load" });
    await t.p.waitForTimeout(500);
    await t.p.evaluate(function () { sessionStorage.setItem("nexus_v2_urso_pula", "1"); sessionStorage.setItem("nexus_v2_urso_sim", "1"); });
    if (c.pagina === "crise.html") await t.p.reload({ waitUntil: "load" });
    await c.fazer(t);
    await t.p.waitForTimeout(300);
    var g = await t.p.evaluate(function () {
      return { data: localStorage.getItem("nexus_v2_urso_acenou"), sinais: [sessionStorage.getItem("nexus_v2_urso_pula"), sessionStorage.getItem("nexus_v2_urso_sim")].join(""), chaves: Object.keys(localStorage).filter(function (k) { return /urso|cris|ajuda/i.test(k); }).join() };
    });
    if (g.data !== hojeLocal() || g.chaves !== "nexus_v2_urso_acenou") e.push(nome + ": fica só a data de hoje, igual à do aceno comum (" + JSON.stringify(g) + ")");
    if (g.sinais) e.push(nome + ": o pulo e o «sim» que esperavam somem");
    await t.ir("missao.html");
    await t.ir("hoje.html");
    await t.p.waitForTimeout(2300);
    var a = await t.p.evaluate(mao);
    if (a.armado || a.gestos) e.push(nome + ": de volta ao Hoje pela Missão, nenhum gesto (" + JSON.stringify([a.pose, a.gestos]) + ")");
    if (t.erros.length) e.push(nome + ": erro de script " + t.erros[0]);
    await t.ctx.close();
  });
  return e;
};

/* Armazenamento cheio (a escrita falha) ou que finge guardar: a mão não sai. */
CASOS.semGuardar = async function (m) {
  var e = [];
  await Promise.all(["cheio", "finge", "outra janela"].map(async function (modo) {
    var t = await abrir("hoje.html", { email: COMUM, sorte: 0, trava: modo, mutante: m });
    if (modo === "outra janela") await t.p.evaluate(function (d) { localStorage.setItem("nexus_v2_urso_acenou", d); }, hojeLocal());
    await t.p.waitForTimeout(2500);
    var a = await t.p.evaluate(mao);
    if (a.armado || a.tempos || a.pose !== "firme") e.push("armazenamento, " + modo + ": sem a data guardada, não acena (" + JSON.stringify([a.armado, a.pose, a.data]) + ")");
    if (t.erros.length) e.push("armazenamento, " + modo + ": erro de script " + t.erros[0]);
    await t.ctx.close();
  }));
  return e;
};

function vazia() {
  var c = document.getElementById("urso-acena");
  var r = c.getBoundingClientRect();
  return { vista: (document.querySelector(".vista:not([hidden])") || {}).id || "", ve: c.getClientRects().length > 0, pose: c.getAttribute("data-pose") || "", largura: c.offsetWidth, mudo: c.getAttribute("aria-hidden") === "true" && !c.textContent.trim(), dentro: r.right <= window.innerWidth && r.left >= 0,
    ursos: Array.prototype.filter.call(document.querySelectorAll(".urso, .urso-hoje"), function (u) { return u.getClientRects().length > 0; }).length,
    gestos: window.__gestos.join(), tempos: document.getAnimations().filter(function (a) { return /^ua-/.test(a.animationName || ""); }).map(function (a) { var t = a.effect.getComputedTiming(); return t.duration + "x" + t.iterations; }).join() };
}
CASOS.vazia = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await abrir("hoje.html", { email: VAZIO, escuro: escuro, mutante: m });
    var s = await t.p.evaluate(vazia);
    if (s.vista !== "vista-vazia" || !s.ve || s.pose !== "acenando" || s.largura !== 140 || !s.mudo || s.ursos !== 1 || s.tempos !== "2000x1,2000x1") e.push("sem missão: um urso de 140 px acena 2 s, uma vez (" + JSON.stringify(s) + ")");
    await t.p.waitForTimeout(2100);
    s = await t.p.evaluate(vazia);
    if (!s.ve || s.gestos.split(",").length !== 2 || await t.p.evaluate(function () { return document.getElementById("urso-acena").classList.contains("urso-mexe"); })) e.push("sem missão: depois do aceno fica parado");
    await t.ctx.close();
  }
  var estreita = await abrir("hoje.html", { email: VAZIO, largura: 160, altura: 320, escala: 2, mutante: m });
  s = await estreita.p.evaluate(vazia);
  if (s.vista !== "vista-vazia" || s.ve || s.gestos) e.push("sem missão a 320 px e 200%: sem urso, para o botão subir");
  await estreita.ctx.close();
  for (var largura of [340, 341]) {
    var beira = await abrir("hoje.html", { email: VAZIO, largura: largura, mutante: m });
    s = await beira.p.evaluate(vazia);
    if (s.ve !== (largura > 340) || !s.dentro) e.push("sem missão a " + largura + " px: o urso " + (largura > 340 ? "aparece" : "sai"));
    await beira.ctx.close();
  }
  var negados = {
    "encerrou uma missão": { rotas: [[LISTA, json(200, [{ id: 1, status: "abandoned", title: "x" }])]], vista: "vista-vazia" },
    "resposta estranha": { rotas: [[LISTA, json(200, { ok: true })]], vista: "vista-vazia" },
    "erro no servidor": { rotas: [[LISTA, json(500, {})]], vista: "vista-erro" },
    "sem urso.js": { sem: "urso.js", vista: "vista-vazia" }
  };
  for (var nome of Object.keys(negados)) {
    var n = await abrir("hoje.html", Object.assign({ email: VAZIO, mutante: m }, negados[nome]));
    s = await n.p.evaluate(vazia);
    if (s.vista !== negados[nome].vista || s.ve || s.gestos || n.erros.length) e.push(nome + ": sem aceno, com a tela de sempre (" + JSON.stringify(s) + ")");
    await n.ctx.close();
  }
  for (var modo of [{ local: { nexus_v2_animacoes: "nao" } }, { reduzido: true }]) {
    var q = await abrir("hoje.html", Object.assign({ email: VAZIO, mutante: m }, modo));
    s = await q.p.evaluate(vazia);
    if (!s.ve || s.gestos) e.push("sem missão, " + (modo.reduzido ? "movimento reduzido" : "Animações desligadas") + ": o urso aparece parado");
    await q.ctx.close();
  }
  return e;
};

var RASCUNHO = JSON.stringify({ formato: 5, passo: 5, category: "outro", title: "Escrever um pouco", area: "rotina", direcao: "mais", why_it_matters: "Quero terminar", daily_minimum: "Uma frase", duration_days: 30, mission_weekdays: [1, 2, 3, 4, 5, 6, 7], diasVistos: true });
async function assinar(o) {
  var t = await abrir("onboarding.html", Object.assign({ email: COMUM, sessao: { nexus_v2_onboarding: RASCUNHO }, sorte: 0 }, o));
  await t.p.evaluate(function () { document.getElementById("form-5").requestSubmit(); });
  return t;
}
var CRIAR = /^POST .*\/api\/missions(\?|$)/;
CASOS.sim = async function (m) {
  var e = [];
  for (var escuro of [false, true]) {
    var t = await assinar({ escuro: escuro, mutante: m, rotas: [[CRIAR, json(201, { mission: { id: 999, title: "x" } })]] });
    await t.p.waitForURL(/hoje/);
    await t.pronto();
    var s = await ver(t);
    if (s.canto !== "firme" || s.gestos.join() !== "us-sim" || s.tempos.join() !== "1400x1") e.push("contrato assinado: o urso do Hoje diz que sim, 1,4 s, uma vez (" + JSON.stringify([s.canto, s.gestos, s.tempos]) + ")");
    if (await t.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_sim"); }) !== null) e.push("contrato: o sinal some na leitura");
    await t.p.reload({ waitUntil: "load" });
    await t.pronto();
    if ((await ver(t)).gestos.indexOf("us-sim") !== -1) e.push("contrato: recarregar não repete");
    await t.ctx.close();
  }
  var negados = { "crise no contrato": json(200, { crisis: true, crisis_level: "alto" }), "erro do servidor": json(500, {}), "resposta sem a missão": json(200, {}) };
  for (var nome of Object.keys(negados)) {
    var n = await assinar({ mutante: m, rotas: [[CRIAR, negados[nome]]] });
    if (/crise/.test(nome)) await n.p.waitForURL(/crise\.html/);
    else await n.p.waitForSelector("#alerta-5:not([hidden])");
    if (await n.p.evaluate(function () { return sessionStorage.getItem("nexus_v2_urso_sim"); }) !== null) e.push(nome + ": sem o «sim» do urso");
    await n.ctx.close();
  }
  var hoje = { "dia livre": { email: LIVRE }, "difícil hoje": { seq: { today_done: true, difficult_days: [10] } }, "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } }, "movimento reduzido": { reduzido: true } };
  for (var h of Object.keys(hoje)) {
    var d = await abrir("hoje.html", Object.assign({ email: COMUM, sessao: { nexus_v2_urso_sim: "1" }, mutante: m }, hoje[h]));
    if ((await ver(d)).gestos.indexOf("us-sim") !== -1) e.push(h + ": o urso não diz que sim");
    await d.ctx.close();
  }
  return e;
};

var MUTANTES = [
  { nome: "a conversa não lembra da ajuda", caso: "depoisDaAjuda", arquivo: "api.js", de: "  if (nexusRespostaDeAjuda(dados)) nexusAjudaApareceu();\n", para: "" },
  { nome: "a tela de ajuda não lembra", caso: "depoisDaAjuda", arquivo: "crise.html", de: "NexusAbas.semGestoHoje();", para: "" },
  { nome: "pulo espera depois da ajuda", caso: "depoisDaAjuda", arquivo: "abas.js", de: '    sessionStorage.removeItem("nexus_v2_urso_pula");\n', para: "" },
  { nome: "«sim» espera depois da ajuda", caso: "depoisDaAjuda", arquivo: "api.js", de: "  nexusLerUrsoSim();\n  try", para: "  try" },
  { nome: "o aviso de alimentação não conta", caso: "depoisDaAjuda", arquivo: "api.js", de: ' || (typeof dados.crisis_kind === "string" && dados.crisis_kind !== "")', para: "" },
  { nome: "a marca revela a ajuda", caso: "depoisDaAjuda", arquivo: "api.js", de: "function nexusAjudaApareceu() {\n", para: 'function nexusAjudaApareceu() {\n  localStorage.setItem("nexus_v2_ajuda", "1");\n' },
  { nome: "acena com o armazenamento cheio", caso: "semGuardar", arquivo: "urso.js", de: "if (aoComecar() !== true) desarmar();", para: "aoComecar();" },
  { nome: "acredita na escrita sem ler", caso: "semGuardar", arquivo: "api.js", de: "    return nexusUrsoJaAcenou();\n  } catch", para: "    return true;\n  } catch" },
  { nome: "acena de novo em outra janela", caso: "semGuardar", arquivo: "hoje.js", de: "return !nexusUrsoJaAcenou() && nexusMarcarAceno();", para: "return nexusMarcarAceno();" },
  { nome: "urso empurra o botão a 200%", caso: "vazia", arquivo: "urso.css", de: "  .urso-acena {\n    display: none;\n  }", para: "" },
  { nome: "acena mais de uma vez por dia", caso: "semSurpresa", arquivo: "hoje.js", de: "veioDaAjuda() || nexusUrsoJaAcenou()", para: "veioDaAjuda()" },
  { nome: "acena depois do pulo", caso: "semSurpresa", arquivo: "hoje.js", de: "!urso || ursoMexeuAgora ||", para: "!urso ||" },
  { nome: "acena na volta da ajuda", caso: "semSurpresa", arquivo: "hoje.js", de: "veioDaAjuda() || nexusUrsoJaAcenou()", para: "nexusUrsoJaAcenou()" },
  { nome: "acena em dia difícil ou no limite", caso: "semSurpresa", arquivo: "hoje.js", de: "m.recaidaHoje === true || hojeEhDificil(m); })) return;", para: "false; })) return;", mais: { de: "return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);", para: "return false;" } },
  { nome: "acena depois de falta", caso: "semSurpresa", arquivo: "hoje.js", de: 'return m.missedYesterday === true || m.recuperacao === true || m.recaidaHoje === true || hojeEhDificil(m); })) return;\n  var avisos = ["cartao-ontem", "recomeco", ', para: 'return m.recaidaHoje === true || hojeEhDificil(m); })) return;\n  var avisos = [', mais: { de: "return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);", para: "return false;" } },
  { nome: "acena com a missão parada", caso: "semSurpresa", arquivo: "hoje.js", de: 'semRede || modelo.status !== "active" || modelo.cicloEncerrado', para: "semRede || modelo.cicloEncerrado" },
  { nome: "acena com o urso dormindo", caso: "semSurpresa", arquivo: "hoje.js", de: "  return temDiaHoje(modelo);\n}", para: "  return true;\n}" },
  { nome: "conta o dia antes do gesto", caso: "surpresa", arquivo: "hoje.js", de: "    U.surpreender(urso, function ()", para: "    nexusMarcarAceno(); U.surpreender(urso, function ()" },
  { nome: "mão fica de fora no fim", caso: "surpresa", arquivo: "urso.js", de: "soltarNoFim(caixa, desarmar);", para: "soltarNoFim(caixa);" },
  { nome: "urso muda de lugar com a mão", caso: "surpresa", arquivo: "urso.css", de: "margin-right: -6.08px;", para: "" },
  { nome: "sair zera o aceno do dia", caso: "surpresa", arquivo: "api.js", de: ' && chave !== "nexus_v2_urso_acenou"', para: "" },
  { nome: "aba escondida não cancela", caso: "desiste", arquivo: "urso.js", de: 'document.addEventListener("visibilitychange", sumiu);', para: "" },
  { nome: "sair não cancela", caso: "desiste", arquivo: "urso.js", de: 'window.addEventListener("pagehide", sumir);', para: "" },
  { nome: "acena para quem encerrou missão", caso: "vazia", arquivo: "hoje.js", de: "Array.isArray(lista) && lista.length === 0 &&", para: "Array.isArray(lista) &&" },
  { nome: "acena com resposta estranha", caso: "vazia", arquivo: "hoje.js", de: "Array.isArray(lista) && lista.length === 0 &&", para: "!lista.length &&" },
  { nome: "«sim» sem a confirmação", caso: "sim", arquivo: "onboarding.js", de: "    var resultado = await NexusApi.criarMissao(pedido);", para: "    nexusMarcarUrsoSim();\n    var resultado = await NexusApi.criarMissao(pedido);" },
  { nome: "«sim» repete ao recarregar", caso: "sim", arquivo: "api.js", de: "    sessionStorage.removeItem(NEXUS_CHAVE_URSO_SIM);\n    return pode;", para: "    return pode;" },
  { nome: "«sim» em dia difícil", caso: "sim", arquivo: "hoje.js", de: "if (ursoPodeDizerSim && !dorme && ursoPodeBrincar(modelo, semRede))", para: "if (ursoPodeDizerSim && !dorme)", mais: { de: "return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);", para: "return false;" } },
  { nome: "sem compreensivo no dia difícil", caso: "compreende", arquivo: "registro-dias.js", de: " || (Array.isArray(m.dificeis) && m.dificeis.map(Number).indexOf(Number(m.dia)) !== -1)", para: "" },
  { nome: "sem compreensivo depois do limite", caso: "compreende", arquivo: "registro-dias.js", de: "m.recaidaHoje === true || ", para: "" },
  { nome: "só olha a missão aberta", caso: "compreende", arquivo: "hoje.js", de: " || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite)", para: "" },
  { nome: "sem compreensivo na recuperação", caso: "compreende", arquivo: "registro-dias.js", de: "m.recuperacao === true || ", para: "", mais: { de: " || m.diaLivre !== true)", para: ")" } },
  { nome: "sem compreensivo no cartão de ontem", caso: "compreende", arquivo: "registro-dias.js", de: " || m.diaLivre !== true)", para: ")" },
  { nome: "sem compreensivo na volta", caso: "compreende", arquivo: "registro-dias.js", de: "(m.hojeFeito === true || m.diaLivre !== true)", para: "(m.hojeFeito !== true && m.diaLivre !== true)" },
  { nome: "o urso não vai para a tela de recuperação", caso: "compreende", arquivo: "hoje.js", de: '  levarUrsoPara("vista-recuperacao");\n', para: "" },
  { nome: "o caso aparece no desenho", caso: "compreende", arquivo: "hoje.js", de: "    if (compreende) {\n", para: '    if (compreende) {\n      if (modelo.recaidaHoje) canto.classList.add("limite");\n' },
  { nome: "guarda um sinal só do dia difícil", caso: "compreende", arquivo: "hoje.js", de: "    if (compreende) {\n", para: '    if (compreende) {\n      localStorage.setItem("nexus_v2_urso_inclinou", "1");\n' },
  { nome: "inclina toda vez que abre", caso: "compreende", arquivo: "hoje.js", de: "!veioDaAjuda() && !nexusUrsoJaAcenou() &&\n", para: "!veioDaAjuda() &&\n", mais: { de: "U.mexer(canto, \"\", function () { return !nexusUrsoJaAcenou() && nexusMarcarAceno(); });", para: "U.mexer(canto);" } },
  { nome: "o <img> fica sem urso.js", caso: "compreende", arquivo: "hoje.js", de: 'urso.classList.toggle("urso-fora", some || ursoCompreende(modelo));', para: 'urso.classList.toggle("urso-fora", some);' },
  { nome: "inclina em laço", caso: "compreende", arquivo: "urso.css", de: "uk-inclina 2.2s ease-in-out 1", para: "uk-inclina 2.2s ease-in-out infinite" },
  { nome: "inclina na volta da ajuda", caso: "compreendeParado", arquivo: "hoje.js", de: "!dorme && !veioDaAjuda() &&", para: "!dorme &&" },
  { nome: "inclina sem conseguir guardar", caso: "compreendeParado", arquivo: "urso.js", de: " || (podeAgora && podeAgora() !== true)", para: "", mais: { de: "      if (diz === \"sim\")", para: "      if (podeAgora) podeAgora();\n      if (diz === \"sim\")" } },
  { nome: "sem internet mostra o urso", caso: "compreendeParado", arquivo: "hoje.js", de: "return !!semRede && [modelo]", para: "return false && [modelo]" },
  { nome: "inclina sem internet", caso: "compreendeParado", arquivo: "hoje.js", de: "ursoMexeuAgora = !semRede && !some", para: "ursoMexeuAgora = !some" },
  { nome: "urso no ciclo encerrado", caso: "compreendeParado", arquivo: "hoje.js", de: '(modelo.cicloEncerrado === true || modelo.status !== "active")) return true;', para: 'modelo.status !== "active") return true;' },
  { nome: "comunidade: acena com publicações", caso: "comunidade", arquivo: "comunidade.js", de: "|| pagina.dados.posts.length || pagina.dados.next_cursor", para: "", mais: { de: ' || document.getElementById("posts").children.length) return;', para: ") return;" } },
  { nome: "comunidade: ignora mais páginas", caso: "comunidade", arquivo: "comunidade.js", de: " || pagina.dados.next_cursor", para: "" },
  { nome: "comunidade: ignora os destaques", caso: "comunidade", arquivo: "comunidade.js", de: "return !!destaques && destaques.ok === true && !!destaques.dados && Array.isArray(destaques.dados.highlights) && destaques.dados.highlights.length === 0;", para: "return true;" },
  { nome: "comunidade: ignora o bloqueio", caso: "comunidade", arquivo: "comunidade.js", de: " || r.dados.blocks.length) return;", para: ") return;" },
  { nome: "comunidade: acena na Alimentação", caso: "comunidade", arquivo: "comunidade.js", de: 'comunidade.slug === "alimentacao" || areaDaComunidade() === "alimentacao"', para: "false" },
  { nome: "comunidade: acena na fechada", caso: "comunidade", arquivo: "comunidade.js", de: " || (acesso && acesso.can_read_forum === false)", para: "" },
  { nome: "comunidade: acena depois da ajuda", caso: "comunidade", arquivo: "comunidade.js", de: "if (!nexusUrsoJaAcenou()) NexusUrso.mexer(caixa);", para: "NexusUrso.mexer(caixa);" },
  { nome: "comunidade: urso junto do aviso de ajuda", caso: "comunidade", arquivo: "api.js", de: "{ caixa.hidden = true; }", para: "{}" },
  { nome: "comunidade: urso fica com a primeira publicação", caso: "comunidade", arquivo: "comunidade.js", de: "  if (ol.children.length > 0) esconderUrsoDaVazia();\n", para: "" },
  { nome: "sem missão: acena depois da ajuda", caso: "comunidade", arquivo: "hoje.js", de: "if (acena && !nexusUrsoJaAcenou())", para: "if (acena)" },
  { nome: "gesto no dia da ajuda", caso: "diaDaAjuda", arquivo: "urso.js", de: "      if (nexusUrsoParadoHoje()) return false;\n", para: "", mais: { de: "nexusUrsoParadoHoje() || (podeAgora", para: "(podeAgora" } },
  { nome: "a tela de ajuda não avisa a aba", caso: "diaDaAjuda", arquivo: "abas.js", de: 'sessionStorage.setItem("nexus_v2_urso_parado", hoje);', para: "" },
  { nome: "a resposta de ajuda não avisa a aba", caso: "diaDaAjuda", arquivo: "api.js", de: "  try { sessionStorage.setItem(NEXUS_CHAVE_URSO_PARADO, nexusUrsoParadoEm); } catch (erroAba) {}\n", para: "" },
  { nome: "o aceno comum tira o pulo do dia", caso: "diaDaAjuda", arquivo: "api.js", de: "  if (nexusUrsoParadoEm === hoje) return true;\n", para: "  if (nexusUrsoJaAcenou()) return true;\n" },
  { nome: "sair apaga o sinal da aba", caso: "diaDaAjuda", arquivo: "api.js", de: 'chaveSessao !== "nexus_v2_urso_parado" && ', para: "" },
  { nome: "visto do registro depois da ajuda", caso: "diaDaAjuda", arquivo: "checkin.js", de: " && !nexusUrsoParadoHoje()", para: "" },
  { nome: "Dia 30 anima no dia da ajuda", caso: "diaDaAjuda", arquivo: "dia-30.js", de: " || nexusUrsoParadoHoje()", para: "" },
  { nome: "o sinal vale para sempre", caso: "diaDaAjuda", arquivo: "api.js", de: "sessionStorage.getItem(NEXUS_CHAVE_URSO_PARADO) === hoje", para: "!!sessionStorage.getItem(NEXUS_CHAVE_URSO_PARADO)" },
  { nome: "moedas: pula sem a forma na conta", caso: "moedas", arquivo: "moedas.js", de: " || !forma.minha) return;", para: ") return;" },
  { nome: "moedas: pula no erro", caso: "moedas", arquivo: "moedas.js", de: "  definirTrocando(false);\n", para: '  definirTrocando(false);\n  comemorarTroca({ formas: [{ key: f.key, minha: true }] }, f.key);\n' },
  { nome: "moedas: urso no «Usar»", caso: "moedas", arquivo: "moedas.js", de: "  esconderUrso();\n  esconderAviso(alerta);\n", para: "  esconderAviso(alerta);\n" },
  { nome: "moedas: a segunda troca não pula", caso: "moedas", arquivo: "moedas.js", de: '    caixa.removeAttribute("data-mexeu");\n', para: "" },
  { nome: "moedas: o urso empurra a lista", caso: "moedas", arquivo: "urso.css", de: ".urso-moedas {\n  position: absolute;", para: ".urso-moedas {" },
  { nome: "entrada: sair na espera perde o título", caso: "titulo", arquivo: "titulo-novo.js", de: "    if (repetido(atual)) {\n      registrar(atual);\n      return false;\n    }\n", para: "    if (repetido(atual)) return false;\n    registrar(atual);\n", mais: { de: "      if (repetido(atual)) return true;\n", para: "" } },
  { nome: "entrada: pedido derrubado ao sair conta como resposta", caso: "titulo", arquivo: "titulo-novo.js", de: "r && r.semRede ? new Promise(function () {}) : r", para: "r" },
  { nome: "entrada: abre duas vezes", caso: "titulo", arquivo: "titulo-novo.js", de: "      if (repetido(atual)) return true;\n", para: "" },
  { nome: "entrada: pula sem conferir o dia", caso: "titulo", arquivo: "titulo-novo.js", de: "nexusMarcarUrso(comemora);", para: "nexusMarcarUrso(true);" },
  { nome: "entrada: pula no dia difícil", caso: "titulo", arquivo: "titulo-novo.js", de: "!temHoje(s.difficult_days) && ", para: "" },
  { nome: "entrada: pula depois do limite", caso: "titulo", arquivo: "titulo-novo.js", de: "!temHoje(s.relapse_days) && ", para: "" },
  { nome: "entrada: pula na recuperação", caso: "titulo", arquivo: "titulo-novo.js", de: "s.recovery_needed !== true && ", para: "" },
  { nome: "entrada: pula na volta", caso: "titulo", arquivo: "titulo-novo.js", de: " && s.missed_yesterday !== true", para: "" },
  { nome: "entrada: pula sem saber o dia", caso: "titulo", arquivo: "titulo-novo.js", de: "dia > 0 && ", para: "" },
  { nome: "título: pula sem o sinal", caso: "titulo", arquivo: "novo-titulo.js", de: "if (urso && pode)", para: "if (urso)" },
  { nome: "título: o registro não avisa", caso: "titulo", arquivo: "checkin.js", de: "    if (window.NexusTituloNovo) nexusMarcarUrso(registroDeixaUrsoPular(dados, veioDaRecuperacao() || voltaPelaSequencia));\n", para: "" },
  { nome: "título: pula depois do limite", caso: "titulo", arquivo: "checkin.js", de: "nexusMarcarUrso(registroDeixaUrsoPular(dados, veioDaRecuperacao() || voltaPelaSequencia));", para: "nexusMarcarUrso(true);" },
  { nome: "título: erro do urso para a tela", caso: "titulo", arquivo: "novo-titulo.js", de: "NexusUrso.mexer(urso);\n    } catch (erro) {}", para: "NexusUrso.mexer(urso);\n    } finally {}" },
  { nome: "contente no não cumprido", caso: "naoCumprido", arquivo: "hoje.js", de: "var hojeFeito = !!(sequencia && sequencia.today_done);", para: "var hojeFeito = !!(sequencia && sequencia.today_done) || (grupos(progresso)[0] || { checkins: [] }).checkins.some(function (c) { return Number(c.day) === dia; });" },
  { nome: "erro do urso para o Hoje", caso: "falhaSegura", arquivo: "hoje.js", de: "  try {\n    pintarUrsoVivo(modelo, semRede, some);\n  } catch (erro) {}", para: "  pintarUrsoVivo(modelo, semRede, some);" },
  { nome: "erro da mão surpresa vaza", caso: "falhaSegura", arquivo: "hoje.js", de: "nexusMarcarAceno(); });\n  } catch (erro) {}", para: "nexusMarcarAceno(); });\n  } finally {}" },
  { nome: "erro do aceno esconde a tela sem missão", caso: "falhaSegura", arquivo: "hoje.js", de: "    if (acena && !nexusUrsoJaAcenou()) U.mexer(caixa);\n  } catch (erro) {}", para: "    if (acena && !nexusUrsoJaAcenou()) U.mexer(caixa);\n  } finally {}" },
  { nome: "erro do urso engole o texto de ajuda", caso: "falhaSegura", arquivo: "assistente.js", de: "window.NexusUrso.esconder(urso);\n    } catch (erro) {}", para: "window.NexusUrso.esconder(urso);\n    } finally {}" },
  { nome: "mão surpresa logo depois do contrato", caso: "semSurpresa", arquivo: "hoje.js", de: "  if (ursoPodeDizerSim) ursoMexeuAgora = true;\n", para: "", mais: { de: 'ursoMexeuAgora = U.mexer(canto, "sim")', para: 'U.mexer(canto, "sim")' } },
  { nome: "erro do urso para a Missão", caso: "falhaSegura", arquivo: "missao.js", de: "U.colocar(canto, rostoNaMissao(modelo)));\n  } catch (erro) {}", para: "U.colocar(canto, rostoNaMissao(modelo)));\n  } finally {}" },
  { nome: "dorme sem conferir o registro", caso: "naoDorme", arquivo: "hoje.js", de: "modelo.diaLivre !== true || modelo.hojeFeito === true) return false;\n  if (semRede", para: "modelo.diaLivre !== true) return false;\n  if (semRede" },
  { nome: "dorme fora do dia livre", caso: "naoDorme", arquivo: "hoje.js", de: "if (!modelo || modelo.diaLivre !== true || modelo.hojeFeito === true) return false;", para: "if (!modelo || modelo.hojeFeito === true) return false;" },
  { nome: "dorme na recuperação", caso: "naoDorme", arquivo: "hoje.js", de: "semRede || modelo.recuperacao === true || modelo.cicloEncerrado === true || modelo", para: "semRede || modelo.cicloEncerrado === true || modelo" },
  { nome: "dorme com o ciclo encerrado", caso: "naoDorme", arquivo: "hoje.js", de: "modelo.recuperacao === true || modelo.cicloEncerrado === true || modelo.status", para: "modelo.recuperacao === true || modelo.status" },
  { nome: "Missão dorme na recuperação", caso: "naoDorme", arquivo: "missao.js", de: " && s.recovery_needed !== true", para: "" },
  { nome: "Missão dorme parada", caso: "naoDorme", arquivo: "missao.js", de: 'modelo.status !== "active" || modelo.rastroErro', para: "modelo.rastroErro" },
  { nome: "dorme sem internet", caso: "semRede", arquivo: "hoje.js", de: "if (semRede || modelo.recuperacao", para: "if (modelo.recuperacao" },
  { nome: "crise deixa o urso na Missão", caso: "criseNaMissao", arquivo: "missao.js", de: '        document.getElementById("urso-livre").hidden = true;\n        document.getElementById("urso-missao").hidden = true;\n        if (window.NexusUrso) NexusUrso.esconder(document.getElementById("urso-livre"));', para: "" },
  { nome: "crise deixa o urso do canto", caso: "missaoCanto", arquivo: "missao.js", de: '        document.getElementById("urso-missao").hidden = true;\n', para: "" },
  { nome: "nova pintura traz o urso junto da frase de crise", caso: "missaoCanto", arquivo: "missao.js", de: " || nexusAjudaNestaTela()", para: "" },
  { nome: "canto e dormindo juntos", caso: "missaoCanto", arquivo: "missao.js", de: "    else canto.hidden = ", para: "    canto.hidden = " },
  { nome: "canto com a missão parada", caso: "missaoCanto", arquivo: "missao.js", de: 'modelo.status !== "active" || modelo.rastroErro', para: "modelo.rastroErro" },
  { nome: "canto com erro nos dias", caso: "missaoCanto", arquivo: "missao.js", de: "modelo.rastroErro === true || modelo.avisoRastro ||", para: "" },
  { nome: "canto depois do fim do ciclo", caso: "missaoCanto", arquivo: "missao.js", de: '  return !(typeof s.day === "number" && typeof modelo.duracao === "number" && s.day > modelo.duracao);', para: "  return true;" },
  { nome: "Missão sem o limite", caso: "missaoCanto", arquivo: "missao.js", de: "s.relapse_days.map(Number).indexOf(Number(modelo.dia)) !== -1", para: "false" },
  { nome: "Missão sem a recuperação", caso: "missaoCanto", arquivo: "missao.js", de: "s.recovery_needed === true, missedYesterday: s.missed_yesterday === true", para: "false, missedYesterday: false" },
  { nome: "o limite vai para o aparelho", caso: "missaoCanto", arquivo: "missao.js", de: "function rostoNaMissao(modelo) {\n", para: 'function rostoNaMissao(modelo) {\n  if ((sequenciaAtual.relapse_days || []).length) localStorage.setItem("nexus_v2_recaida", "1");\n' },
  { nome: "o urso da Missão se mexe", caso: "missaoCanto", arquivo: "missao.js", de: "rostoNaMissao(modelo)));\n", para: "rostoNaMissao(modelo)));\n    U.mexer(canto);\n" },
  { nome: "o urso da Missão empurra a tela", caso: "missaoCanto", arquivo: "urso.css", de: ".urso-moedas {\n  position: absolute;", para: ".urso-moedas {" },
  { nome: "o urso da Missão fica até 320 px", caso: "missaoCanto", arquivo: "urso.css", de: "(max-width: 340px) {\n  .urso-missao,\n", para: "(max-width: 340px) {\n" },
  { nome: "erro do urso troca a frase de crise", caso: "criseNaMissao", arquivo: "missao.js", de: "} catch (erroUrso) {}", para: "} finally {}" },
  { nome: "urso quebrado fica junto da frase de crise", caso: "criseNaMissao", arquivo: "missao.js", de: '        document.getElementById("urso-livre").hidden = true;\n', para: "" },
  { nome: "dois ursos no Hoje", caso: "dorme", arquivo: "hoje.js", de: 'canto.classList.toggle("urso-fora", dorme || some);', para: "" },
  { nome: "respiração em laço", caso: "dorme", arquivo: "urso.css", de: "ud-corpo 4.8s ease-in-out 1", para: "ud-corpo 4.8s ease-in-out infinite" },
  { nome: "id do degradê repetido", caso: "dorme", arquivo: "urso.js", de: "    contador += 1;\n", para: "" },
  { nome: "halo no claro", caso: "dorme", arquivo: "urso.css", de: "filter: var(--glow-urso);", para: "filter: drop-shadow(0 0 4px #2DF2D0);" },
  { nome: "recarregar repete o pulo", caso: "pula", arquivo: "api.js", de: '    sessionStorage.removeItem(NEXUS_CHAVE_URSO_PULA);\n    return pode;', para: "    return pode;" },
  { nome: "pula sem o servidor confirmar", caso: "naoPula", arquivo: "checkin.js", de: "if (!feito || feito.completed !== true) return false;", para: "if (!feito) return true;" },
  { nome: "pula no dia difícil", caso: "naoPula", arquivo: "checkin.js", de: "if (feito.difficult === true || feito.is_difficult === true) return false;", para: "" },
  { nome: "pula depois do limite", caso: "naoPula", arquivo: "checkin.js", de: "if (registroPassouDoLimite(dados)) return false;", para: "" },
  { nome: "pula na volta", caso: "naoPula", arquivo: "checkin.js", de: "return !volta && !ontemPedido();", para: "return !ontemPedido();" },
  { nome: "sinal sobra na crise", caso: "naoPula", arquivo: "checkin.js", de: "  nexusMarcarUrso(false);\n", para: "" },
  { nome: "dia difícil deixa sinal antigo", caso: "naoPula", arquivo: "dia-dificil.js", de: "  nexusMarcarUrso(false);\n", para: "" },
  { nome: "Hoje pula no dia difícil", caso: "sinalNoHoje", arquivo: "hoje.js", de: " && !hojeEhDificil(modelo);\n}", para: ";\n}", mais: { de: "return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);", para: "return false;" } },
  { nome: "Hoje pula depois do limite", caso: "sinalNoHoje", arquivo: "hoje.js", de: "modelo.recaidaHoje !== true && ", para: "", mais: { de: "return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);", para: "return false;" } },
  { nome: "pula depois da ajuda", caso: "sinalNoHoje", arquivo: "hoje.js", de: "return pode && !veioDaAjuda();", para: "return pode;" },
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

/* Gestos congelados no meio, para dar para ver no print. */
async function congelar(t, ms) {
  await t.p.evaluate(function (n) { document.getAnimations().filter(function (a) { return /^u[adchks]-/.test(a.animationName || ""); }).forEach(function (a) { a.pause(); a.currentTime = a.effect.getComputedTiming().delay + n; }); }, ms);
}
async function tirarPrints() {
  for (var escuro of [false, true]) {
    for (var tam of [["390", 390, 844, 2], ["341", 341, 740, 2], ["320", 320, 640, 2], ["320-a-200", 160, 320, 4]]) {
      var fim = "-" + (escuro ? "escuro" : "claro") + "-" + tam[0];
      var lista = [
        ["missao-antes", { email: COMUM }],
        ["missao-depois", { email: COMUM, seq: { today_done: true } }],
        ["missao-compreensivo", SOME["dia difícil"]],
        ["missao-dia-livre", { email: LIVRE }],
        ["missao-duo-titulo-longo", { email: "duo@exemplo.com", lista: { title: LONGO } }],
        ["missao-rival", { email: "rival-placar@exemplo.com" }],
        ["missao-sem-internet", { email: COMUM }, "missao.html?rede=off"]
      ];
      for (var it of lista) {
        /* Nas telas menores, bastam o título longo e a missão comum. */
        if (tam[1] < 390 && !/antes|longo/.test(it[0])) continue;
        var t = await abrir("missao.html", Object.assign({ escuro: escuro, largura: tam[1], altura: tam[2], escala: tam[3], reduzido: true }, it[1]));
        if (it[2]) await t.ir(it[2]);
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
      await login(VAZIO);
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
  console.log("ok: urso no dia livre e no dia registrado, mão surpresa, aceno e «sim» da leva 2, compreensivo, comunidade, moedas e título da leva 3, canto da Missão da leva 4, negados sem urso, Animações e movimento reduzido parados; " + MUTANTES.length + " mutantes reprovados");
})();
