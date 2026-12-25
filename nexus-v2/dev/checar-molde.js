/* Molde único das telas (arrumar a casa, parte 5).
   Percorre TODAS as telas (fora crise, privacidade e termos, que não mudam):
   1. ⚠️ A faixa do topo: «Precisa de ajuda agora?» sempre à direita, com o mesmo
      tamanho e a mesma cor, 44 px, à vista sem rolar, sem nada em cima, em
      390 px (claro e escuro), 320 px, 320 px com a letra a 200% e 320 px com
      zoom de 200% (160 px). Se não couber, quebra linha; nunca vira ícone.
      A medida é feita como a tela abriu, sem rolar antes: a Conversa abre no fim.
      Nela, também com a conversa comprida, no meio da rolagem, com o teclado
      aberto e no iPhone, sem tapar a última mensagem nem o campo de escrever.
   2. «Voltar» à esquerda, antes da ajuda no teclado e na leitura; a ordem do
      teclado é a ordem da tela.
   3. O título: um por tela, um estilo só, à esquerda, sem partir palavra.
   4. Um botão principal e um urso por tela; as quatro abas inteiras.
   5. «Voltar» leva de onde a pessoa veio; aberta por aviso, link direto ou app
      instalado, não sai do app nem fica indo e voltando entre duas telas.
   Tela nova sem caso aqui reprova. Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints; NEXUS_RAIZ aponta outra cópia do site
   (só para prints de antes). NEXUS_SEM_MUTANTES=1 pula os mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-molde.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = Number(process.env.NEXUS_PORTA_BASE || 3491);
var PORTA_SITE = PORTA + 1;
var raiz = process.env.NEXUS_RAIZ || path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";
var PARALELO = 4;

function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }
function quer(ok, msg) { if (!ok) falhas.push(msg); }

var COMUM = "registrado@exemplo.com";
var TELAS = [
  { nome: "boas-vindas", arquivo: "index.html", semTitulo: true },
  { nome: "entrar", arquivo: "index.html", hash: "#entrar", semTitulo: true },
  { nome: "criar-conta", arquivo: "index.html", hash: "#criar-conta" },
  { nome: "hoje", arquivo: "hoje.html", email: "nao-registrado@exemplo.com", pronto: "#vista-dia:not([hidden])" },
  { nome: "hoje-volta", arquivo: "hoje.html", email: COMUM, voltaDepois: true, pronto: "#vista-recuperacao:not([hidden])" },
  { nome: "minhas-missoes", arquivo: "minhas-missoes.html", email: COMUM, pronto: "#lista li, #lista a" },
  { nome: "missao", arquivo: "missao.html", email: COMUM, pronto: "#vista-missao:not([hidden])", volta: "link-voltar-lista" },
  { nome: "registro", arquivo: "checkin.html", email: "nao-registrado@exemplo.com", pronto: "#vista-form:not([hidden])", volta: "voltar" },
  { nome: "dia-dificil", arquivo: "dia-dificil.html", email: "nao-registrado@exemplo.com", pronto: "#vista-form:not([hidden])", volta: "voltar" },
  { nome: "ajustes", arquivo: "ajustes.html", email: COMUM, pronto: "#sw-avisos" },
  { nome: "perfil", arquivo: "perfil.html", email: COMUM, pronto: "#vista-perfil:not([hidden])", volta: "voltar" },
  { nome: "cantinho", arquivo: "moedas.html", email: COMUM, pronto: "#vista-moedas:not([hidden])", volta: "voltar" },
  { nome: "merito", arquivo: "merito.html", email: COMUM, pronto: "#vista-merito:not([hidden])", volta: "link-voltar" },
  { nome: "meus-dados", arquivo: "meus-dados.html", email: COMUM, pronto: "#vista-dados:not([hidden])", volta: "voltar" },
  { nome: "pessoas-bloqueadas", arquivo: "pessoas-bloqueadas.html", email: COMUM, volta: "voltar" },
  { nome: "opiniao", arquivo: "feedback.html", email: COMUM, volta: "link-voltar" },
  { nome: "comunidades", arquivo: "comunidades.html", email: COMUM, pronto: "#vista-lista:not([hidden])" },
  { nome: "comunidade", arquivo: "comunidade.html", busca: "c=leitura", email: COMUM, pronto: "#vista-feed:not([hidden])", volta: "link-voltar" },
  { nome: "criar-comunidade", arquivo: "criar-comunidade.html", email: COMUM, volta: "link-voltar" },
  { nome: "maratona", arquivo: "maratona.html", busca: "c=leitura", email: COMUM, volta: "link-voltar" },
  { nome: "conversa", arquivo: "conversa.html", busca: "cenario=chat&missao=7", email: COMUM, pronto: "#vista-conversa:not([hidden])", volta: "voltar" },
  { nome: "grande-irmao-duo", arquivo: "grande-irmao-duo.html", email: "gi-duo@exemplo.com", missaoDaConta: true, pronto: "#vista-gi:not([hidden])", volta: "voltar" },
  { nome: "grande-irmao", arquivo: "grande-irmao.html", busca: "cenario=cumpriu", email: COMUM },
  { nome: "comeco", arquivo: "onboarding.html", email: "vazio@exemplo.com" },
  { nome: "dia-30", arquivo: "dia-30.html", email: "fim-30@exemplo.com", pronto: "#vista-fim:not([hidden])" },
  { nome: "convite", arquivo: "aceitar-convite.html", email: COMUM },
  { nome: "novo-titulo", arquivo: "novo-titulo.html", email: COMUM, comTitulo: true },
  { nome: "equipe", arquivo: "equipe.html", email: "admin@exemplo.com" },
  { nome: "pulso", arquivo: "pulso.html", email: "admin@exemplo.com" },
  /* Hoje ela só repassa ao Hoje; aqui fica aberta sem JavaScript. */
  { nome: "recuperacao", arquivo: "recuperacao.html", email: COMUM, semJs: true },
  { nome: "nova-senha", arquivo: "nova-senha.html" },
  { nome: "confirmar-email", arquivo: "confirmar-email.html" },
  { nome: "conta-excluida", arquivo: "conta-excluida.html" },
  { nome: "excluir-conta", arquivo: "excluir-conta.html" },
  { nome: "sem-internet", arquivo: "offline.html" }
];
var FORA = ["crise.html", "privacidade.html", "termos.html"];
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';

/* ---------- 1. Leitura ---------- */
if (!process.env.NEXUS_RAIZ) {
  fs.readdirSync(raiz).filter(function (n) { return /\.html$/.test(n) && FORA.indexOf(n) === -1; }).forEach(function (n) {
    var html = ler(n);
    quer(TELAS.some(function (t) { return t.arquivo === n; }), n + ": tela nova sem caso no checar-molde.js");
    var faixa = (html.match(/<main[^>]*>\s*(?:<!--(?:(?!-->)[\s\S])*-->\s*)*<div class="topo">([\s\S]*?)<\/div>/) || [])[1];
    quer(faixa !== undefined, n + ": a faixa .topo tem de ser a primeira coisa do <main>");
    quer(faixa !== undefined && faixa.trim().slice(-LINK.length) === LINK, n + ": o link de ajuda é o último da faixa, igual em todas");
    quer(html.split('id="link-ajuda"').length === 2, n + ": um link de ajuda só");
    quer(html.split('class="topo"').length === 2, n + ": uma faixa só");
    quer(!/Voltar para Minhas missões/.test(html), n + ": o «Voltar» da faixa é curto");
    var volta = /<a class="btn btn-texto topo-voltar"/.test(html);
    quer(volta === /<script src="topo\.js">/.test(html) || !volta, n + ": «Voltar» sem o topo.js");
  });
  /* Nenhum estilo esconde a faixa ou a ajuda, nem lhe dá outra cor. */
  fs.readdirSync(raiz).filter(function (n) { return /\.css$/.test(n); }).forEach(function (n) {
    var css = ler(n).replace(/\/\*[\s\S]*?\*\//g, "");
    (css.match(/[^{}]+\{[^{}]*\}/g) || []).forEach(function (regra) {
      /* Só quando a faixa ou a ajuda é quem recebe o estilo. */
      var delas = regra.split("{")[0].replace(/:(has|not|is|where)\((?:[^()]|\([^()]*\))*\)/g, "").split(",").some(function (seletor) {
        return /link-ajuda|\.topo(?![\w-])/.test(seletor.trim().split(/[\s>~+]+/).pop());
      });
      if (!delas) return;
      /* Só o papel atrás da faixa que acompanha a conversa: é o da tela. */
      if (n === "base.css" && regra.split("{")[0].trim() === ".tela-conversa > .topo::before") return quer(/background: var\(--bg\);/.test(regra), "base.css: a faixa da Conversa tem o papel da tela atrás");
      if (n === "base.css" && regra.replace(/\s+/g, " ").trim() === ".tela-conversa.rolada > .topo::before { border-bottom-color: var(--border-soft); }") return;
      quer(n === "base.css", n + ": a faixa do topo só tem estilo em base.css (" + regra.trim().split("\n")[0] + ")");
      if (/^\s*body:has/.test(regra)) return; /* o papel da tela, não a faixa */
      quer(!/display: none|visibility|opacity|color|font|background|animation|transition/.test(regra), n + ": a faixa não some nem muda de cor ou de letra (" + regra.trim().split("\n")[0] + ")");
    });
  });
  quer(ler("sw.js").indexOf('"./topo.js"') !== -1, "o topo.js fica guardado para abrir sem internet");
  quer(!/localStorage|sessionStorage|fetch\(|sendBeacon/.test(ler("topo.js")), "o topo.js não guarda nem manda nada");
}

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho === "/fora.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end("<!doctype html><title>Fora</title><p>Outro site</p>");
    }
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) { res.writeHead(404); return res.end(); }
    if (caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, caminho.slice("/nexus-v2/".length)), function (erro, dados) {
      if (erro) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) { servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); }); });
}
function pedir(metodo, caminho, corpo, token) {
  return new Promise(function (resolve, reject) {
    var dados = corpo ? JSON.stringify(corpo) : "";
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
function login(email) {
  if (!sessoes[email]) {
    sessoes[email] = pedir("POST", "/api/users/login", { email: email, password: "senha123" }).then(async function (r) {
      if (!r.json.token) throw new Error("login de " + email + " sem token");
      return r.json;
    });
  }
  return sessoes[email];
}
function acharPlaywright() {
  var tentativas = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < tentativas.length; i++) {
    try { return require(tentativas[i]).chromium; } catch (e) {}
  }
  return null;
}

var navegador = null;
var SITE = "http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/";
var TAMANHOS = {
  "390": { largura: 390, altura: 844 },
  "390-escuro": { largura: 390, altura: 844, escuro: true },
  "390-letra-200": { largura: 390, altura: 844, letra: true },
  "320": { largura: 320, altura: 568 },
  "320-letra-200": { largura: 320, altura: 568, letra: true },
  "320-a-200": { largura: 160, altura: 284, escala: 2 }
};

/* o: { tamanho, mutante, semLista (sem a lista do navegador), off } */
async function abrirAba(email, o) {
  var t = o.tamanho || TAMANHOS["390"];
  var s = email ? await login(email) : null;
  var contexto = await navegador.newContext({ viewport: { width: t.largura, height: t.altura }, deviceScaleFactor: t.escala || 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: t.escuro ? "dark" : "light", reducedMotion: "reduce", javaScriptEnabled: !o.semJs });
  await contexto.addInitScript(function (d) {
    try {
      if (d.sessao && !localStorage.getItem("nexus_v2_token") && !sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", d.sessao.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(d.sessao.user || {}));
      }
      sessionStorage.setItem("__ini", "1");
      localStorage.setItem("nexus_v2_tema", d.tema);
    } catch (e) {}
    if (d.semLista) Object.defineProperty(window, "navigation", { value: undefined });
    if (d.letra) document.addEventListener("DOMContentLoaded", function () { document.documentElement.style.fontSize = "200%"; });
  }, { sessao: s, semLista: !!o.semLista, letra: !!t.letra, tema: t.escuro ? "escuro" : "claro" });
  await contexto.route("http://localhost:3000/**", async function (route) {
    if (o.off) return route.abort();
    try {
      await route.fulfill({ response: await route.fetch({ url: route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA) }) });
    } catch (e) { await route.abort().catch(function () {}); }
  });
  if (o.voltaDepois && !o.off) {
    /* O servidor diz «faltou ontem, dá para voltar». */
    await contexto.route("**/api/checkins/*/streak*", async function (route) {
      var r = await route.fetch({ url: route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA) });
      await route.fulfill({ response: r, json: Object.assign(await r.json(), { recovery_needed: true, missed_yesterday: true, missed_days_before_today: 2, today_done: false }) });
    });
  }
  var m = o.mutante;
  if (m) {
    await contexto.route(SITE + m.arquivo + "**", async function (route) {
      var texto = ler(m.arquivo);
      if (texto.indexOf(m.de) !== -1) m.aplicado = true;
      await route.fulfill({ body: texto.split(m.de).join(m.para), contentType: TIPOS[path.extname(m.arquivo)] });
    });
  }
  var p = await contexto.newPage();
  var erros = [];
  p.on("pageerror", function (e) { erros.push(e.message); });
  return { p: p, contexto: contexto, erros: erros };
}
async function assentar(p) {
  await p.waitForLoadState("load");
  await p.waitForLoadState("networkidle", { timeout: 4000 }).catch(function () {});
  await p.waitForTimeout(150);
}
async function endereco(tela) {
  var busca = tela.busca || "";
  if (tela.missaoDaConta) {
    var s = await login(tela.email);
    var r = await pedir("GET", "/api/missions", null, s.token);
    var lista = Array.isArray(r.json) ? r.json : r.json.missions || [];
    if (lista[0]) busca = "missao=" + lista[0].id;
  }
  return SITE + tela.arquivo + (busca ? "?" + busca : "") + (tela.hash || "");
}

function medir() {
  function ve(el) { return !!el && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0; }
  function caixa(el) { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom, a: r.height }; }
  function nome(el) { return el.id || el.className || el.tagName; }
  var faixa = document.querySelector("main .topo");
  var ajuda = document.getElementById("link-ajuda");
  var volta = Array.prototype.filter.call(document.querySelectorAll(".topo-voltar"), ve);
  var cs = ajuda ? getComputedStyle(ajuda) : {};
  var ra = ajuda ? ajuda.getBoundingClientRect() : null;
  var cobre = !ra ? [] : [[ra.left + 3, ra.top + 5], [ra.right - 3, ra.bottom - 5], [(ra.left + ra.right) / 2, (ra.top + ra.bottom) / 2]].map(function (q) {
    var el = document.elementFromPoint(q[0], q[1]);
    return el === ajuda ? "" : el ? nome(el) : "fora da tela";
  }).filter(Boolean);
  var focaveis = Array.prototype.filter.call(document.querySelectorAll("a[href], button, input, textarea, select, summary"), function (el) {
    return ve(el) && !el.disabled && el.tabIndex >= 0 && !el.classList.contains("saltar");
  });
  /* Ordem da tela: cada foco começa abaixo do anterior ou à direita na mesma linha.
     Os botões presos no rodapé e a barra das abas ficam fora desta conta. */
  var antes = null;
  var fora = [];
  focaveis.forEach(function (el) {
    for (var pai = el; pai && pai !== document.body; pai = pai.parentElement) if (/fixed|sticky/.test(getComputedStyle(pai).position)) return;
    var r = el.getBoundingClientRect();
    /* «Mostrar senha» fica na linha do rótulo e age sobre o campo: vem depois dele. */
    var olho = /-olho$/.test(el.id);
    if (antes && !olho && r.bottom <= antes.r.top + 2) fora.push(nome(antes.el) + " > " + nome(el));
    antes = { el: el, r: r };
  });
  var titulos = Array.prototype.filter.call(document.querySelectorAll("h1"), ve);
  var h = titulos[0];
  var partidas = [];
  if (h) {
    var andar = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    while (andar.nextNode()) {
      (andar.currentNode.data.match(/[^\s-]+/g) || []).reduce(function (de, palavra) {
        var i = andar.currentNode.data.indexOf(palavra, de);
        var q = document.createRange();
        q.setStart(andar.currentNode, i);
        q.setEnd(andar.currentNode, i + palavra.length);
        var linhas = Array.prototype.map.call(q.getClientRects(), function (x) { return Math.round(x.top); });
        if (new Set(linhas).size > 1) partidas.push(palavra);
        return i + palavra.length;
      }, 0);
    }
  }
  var ch = h ? getComputedStyle(h) : {};
  var abas = Array.prototype.map.call(document.querySelectorAll(".abas .icone-aba"), caixa);
  return {
    temFaixa: !!faixa, faixa: faixa ? caixa(faixa) : null, ajudaVe: ve(ajuda), ajuda: ajuda ? caixa(ajuda) : null,
    texto: ajuda ? ajuda.innerText.replace(/\s+/g, " ").trim() : "", desenho: !!(ajuda && ajuda.querySelector("svg, img")), cobre: cobre,
    estilo: [cs.fontSize, cs.fontWeight, cs.color, cs.textDecorationLine].join(" "),
    volta: volta.map(function (v) { return { id: v.id, texto: v.innerText.trim(), c: caixa(v) }; }),
    foco: focaveis.slice(0, 2).map(function (x) { return x.id; }), foraDeOrdem: fora,
    titulos: titulos.length, titulo: h ? { estilo: [ch.fontSize, ch.fontWeight, ch.textAlign, ch.color].join(" "), x: caixa(h).x, y: caixa(h).y, partidas: partidas } : null,
    principais: Array.prototype.filter.call(document.querySelectorAll(".btn-primario"), ve).map(nome),
    ursos: Array.prototype.filter.call(document.querySelectorAll(".urso, img[src*=urso]"), function (u) { return ve(u) && !u.closest(".cena-esquerda, .cena-direita"); }).length,
    /* Cartão em volta: um pai do título com borda, sombra ou fundo próprio. */
    moldura: (function () {
      for (var pai = h && h.parentElement; pai && pai !== document.body; pai = pai.parentElement) {
        var c = getComputedStyle(pai);
        if (c.boxShadow !== "none" || parseFloat(c.borderLeftWidth) > 0 || !/, 0\)$|transparent/.test(c.backgroundColor)) return nome(pai);
      }
      return getComputedStyle(document.body).backgroundImage === "none" ? "" : "linhas de caderno";
    })(),
    largura: innerWidth, altura: innerHeight, sobra: document.documentElement.scrollWidth - innerWidth, abas: abas
  };
}

/* "" quando a ajuda inteira está à vista e nada a cobre; senão, o motivo. */
function aVista() {
  var ajuda = document.getElementById("link-ajuda");
  if (!ajuda || !ajuda.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return "não aparece";
  var r = ajuda.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth + 0.5) return "de " + Math.round(r.top) + " a " + Math.round(r.bottom) + " numa tela de " + innerHeight;
  return [[r.left + 3, r.top + 5], [r.right - 3, r.bottom - 5]].map(function (q) {
    var el = document.elementFromPoint(q[0], q[1]);
    return el === ajuda ? "" : "coberta por " + (el ? el.id || el.className || el.tagName : "nada");
  }).filter(Boolean)[0] || "";
}

/* ---------- 2b. ⚠️ Conversa: abre no fim ---------- */
function medirConversa() {
  function livre(el, inteiro) {
    var r = el.getBoundingClientRect();
    var topo = document.getElementById("link-ajuda").getBoundingClientRect().bottom;
    if (r.bottom > innerHeight + 0.5 || (inteiro && r.top < topo - 0.5)) return "de " + Math.round(r.top) + " a " + Math.round(r.bottom) + ", com a ajuda até " + Math.round(topo) + " e a tela com " + innerHeight;
    var x = (r.left + r.right) / 2;
    return [inteiro ? r.top + 4 : r.bottom - 4, r.bottom - 4].map(function (y) {
      var q = document.elementFromPoint(x, y);
      return q === el || el.contains(q) ? "" : "coberto por " + (q ? q.id || q.className || q.tagName : "nada");
    }).filter(Boolean)[0] || "";
  }
  var baloes = document.querySelectorAll(".balao");
  var campo = document.getElementById("campo-mensagem");
  return {
    fim: document.documentElement.scrollHeight - scrollY - innerHeight,
    rolavel: document.documentElement.scrollHeight - innerHeight,
    ultima: livre(baloes[baloes.length - 1], false),
    campo: livre(campo, true),
    solto: getComputedStyle(document.getElementById("form-mensagem")).position === "static"
  };
}
var CONVERSA = Object.keys(TAMANHOS).reduce(function (lista, tam) {
  [false, true].forEach(function (comprida) { lista.push({ tam: tam, comprida: comprida }); });
  return lista;
}, []);
/* Quanto sobra da tela com o teclado aberto. A 200%, o teclado tem metade dos px. */
var COM_TECLADO = { "390": 420, "390-escuro": 420, "390-letra-200": 420, "320": 290, "320-letra-200": 290, "320-a-200": 145 };
async function conferirConversa(c, o) {
  var onde = "conversa " + (c.comprida ? "comprida" : "curta") + " (" + c.tam + ")";
  var e = [];
  var tela = TELAS.filter(function (x) { return x.nome === "conversa"; })[0];
  var tam = TAMANHOS[c.tam];
  var t = await abrirAba(tela.email, { tamanho: tam, mutante: o && o.mutante });
  async function ajuda(quando) {
    var a = await t.p.evaluate(aVista);
    if (a) e.push(onde + ", " + quando + ": ⚠️ a ajuda não está à vista (" + a + ")");
  }
  try {
    await t.contexto.addInitScript(function () {
      /* No iPhone o teclado não muda a altura da tela: só desloca o que se vê. */
      var falso = new EventTarget();
      falso.offsetTop = 0;
      falso.scale = 1;
      Object.defineProperty(window, "visualViewport", { value: falso });
    });
    if (c.comprida) await t.contexto.route("**/api/messages/7*", function (rota) {
      var lista = [];
      for (var i = 1; i <= 30; i++) lista.push({ id: i, sender_name: i % 2 ? "Ana" : "eu", content: "Mensagem " + i + " de exemplo, com texto que quebra a linha.", created_at: "2026-12-2" + (i < 16 ? "2" : "3") + "T10:" + (10 + i) + ":00Z" });
      return rota.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, json: { mission_id: 7, messages: lista } });
    });
    await t.p.goto(await endereco(tela), { waitUntil: "load" });
    await t.p.waitForSelector(tela.pronto);
    await assentar(t.p);
    await ajuda("ao abrir");
    var m = await t.p.evaluate(medirConversa);
    if (m.fim > 1) e.push(onde + ": não abriu no fim (faltam " + Math.round(m.fim) + " px)");
    if (m.ultima && !m.solto) e.push(onde + ": a última mensagem não está à vista (" + m.ultima + ")");
    if (m.campo) e.push(onde + ": o campo de escrever não está à vista (" + m.campo + ")");
    /* A letra (ou a fonte) que chega depois não tira a conversa do fim. */
    await t.p.evaluate(function () { document.getElementById("fio").style.fontSize = "1.2rem"; document.getElementById("fio").style.gap = "2rem"; });
    await t.p.waitForTimeout(80);
    m = await t.p.evaluate(medirConversa);
    if (m.fim > 1) e.push(onde + ": a conversa cresceu e saiu do fim (faltam " + Math.round(m.fim) + " px)");
    await t.p.evaluate(function () { document.getElementById("fio").removeAttribute("style"); });
    await t.p.waitForTimeout(80);
    if (PASTA_PRINTS && !o) await t.p.screenshot({ path: path.join(PASTA_PRINTS, "conversa-aberta-" + (c.comprida ? "comprida-" : "") + c.tam + ".png") });
    /* No meio, e no começo. */
    for (var parte of [0.5, 0]) {
      await t.p.evaluate(function (x) { scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * x); }, parte);
      await t.p.waitForTimeout(60);
      await ajuda(parte ? "no meio" : "no começo");
    }
    /* O foco do teclado numa mensagem não para atrás da faixa nem do campo. */
    var escondidos = [];
    var opcoes = await t.p.locator(".btn-opcoes").count();
    await t.p.evaluate(function () { document.getElementById("link-ajuda").focus(); });
    for (var k = 0; k < Math.min(opcoes, 6); k++) {
      await t.p.keyboard.press("Tab");
      await t.p.waitForTimeout(40);
      var atras = await t.p.evaluate(function () {
        var el = document.activeElement;
        var r = el.getBoundingClientRect();
        var q = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return q === el || el.contains(q) ? "" : (el.className || el.id) + " atrás de " + (q ? q.id || q.className || q.tagName : "nada");
      });
      if (atras) escondidos.push(atras);
    }
    if (escondidos.length) e.push(onde + ": foco escondido: " + escondidos[0]);
    /* Teclado aberto a partir do fim: a tela encolhe e a conversa continua no fim. */
    await t.p.evaluate(function () { irParaOFim(); });
    await t.p.waitForTimeout(60);
    await t.p.click("#campo-mensagem");
    await t.p.setViewportSize({ width: tam.largura, height: COM_TECLADO[c.tam] });
    await t.p.waitForTimeout(150);
    await t.p.keyboard.type("Oi");
    await t.p.waitForTimeout(100);
    await ajuda("com o teclado aberto");
    m = await t.p.evaluate(medirConversa);
    /* Onde quase não sobra tela, o campo inteiro vale mais que os últimos px do fim. */
    if (m.fim > (m.solto ? 60 : 1)) e.push(onde + ", com o teclado: saiu do fim (faltam " + Math.round(m.fim) + " px)");
    if (m.ultima && !m.solto) e.push(onde + ", com o teclado: a última mensagem não está à vista (" + m.ultima + ")");
    if (m.campo) e.push(onde + ", com o teclado: o campo não está à vista (" + m.campo + ")");
    if (PASTA_PRINTS && !o) await t.p.screenshot({ path: path.join(PASTA_PRINTS, "conversa-teclado-" + (c.comprida ? "comprida-" : "") + c.tam + ".png") });
    /* O toque em «Enviar» acerta o botão: nada muda de lugar no meio dele. */
    await t.p.click("#btn-enviar");
    await t.p.waitForTimeout(250);
    if ((await t.p.locator(".balao").last().textContent()) !== "Oi") e.push(onde + ", com o teclado: o toque em «Enviar» não mandou a mensagem");
    await ajuda("depois de enviar");
    await t.p.setViewportSize({ width: tam.largura, height: tam.altura });
    await t.p.evaluate(function () { document.activeElement.blur(); });
    await t.p.waitForTimeout(100);
    if (!(await t.p.isVisible(".abas"))) e.push(onde + ": as abas não voltaram");
    /* iPhone: a parte que se vê desce 40 px dentro da tela; a ajuda desce junto. */
    if (m.rolavel > 100) {
      await t.p.evaluate(function () { irParaOFim(); visualViewport.offsetTop = 40; visualViewport.dispatchEvent(new Event("scroll")); });
      await t.p.waitForTimeout(60);
      var y = await t.p.evaluate(function () { return document.getElementById("link-ajuda").getBoundingClientRect().top; });
      if (y < 40) e.push(onde + ": ⚠️ no iPhone, com o teclado, a ajuda sai de vista (" + Math.round(y) + ")");
    }
    if (t.erros.length) e.push(onde + ": erro de script " + t.erros.join("; "));
  } finally { await t.contexto.close(); }
  return e;
}

/* O estilo da ajuda e do título tem de ser o mesmo em todas as telas do mesmo tamanho. */
async function conferirTela(tela, tam, o, comum) {
  var onde = tela.nome + " (" + tam + (o.off ? ", sem internet" : "") + ")";
  var e = [];
  var t = await abrirAba(tela.email, { tamanho: TAMANHOS[tam], mutante: o.mutante, off: o.off, semJs: tela.semJs, voltaDepois: tela.voltaDepois });
  try {
    if (tela.comTitulo) await t.contexto.addInitScript(function () { localStorage.setItem("nexus_v2_titulo_pendente", JSON.stringify({ level: 1, name: "Iniciante", marks: 5 })); });
    await t.p.goto(await endereco(tela), { waitUntil: "load" });
    await assentar(t.p);
    if (tela.pronto && !o.off) {
      var ok = await t.p.waitForSelector(tela.pronto, { timeout: 5000 }).then(function () { return true; }, function () { return false; });
      if (!ok) e.push(onde + ": a tela não abriu de verdade (" + tela.pronto + ", em " + t.p.url().split("/").pop() + ")");
    }
    /* Como a tela abriu, antes de qualquer rolagem deste script. */
    if (!process.env.NEXUS_RAIZ) {
      var a = await t.p.evaluate(aVista);
      if (a) e.push(onde + ": ⚠️ ao abrir, a ajuda não está à vista (" + a + ")");
    }
    await t.p.evaluate(function () { window.scrollTo(0, 0); });
    if (PASTA_PRINTS && !o.mutante && !o.off) await t.p.screenshot({ path: path.join(PASTA_PRINTS, tela.nome + "-" + tam + ".png") });
    if (process.env.NEXUS_RAIZ) return [];
    if (new URL(t.p.url()).pathname !== "/nexus-v2/" + tela.arquivo) return o.off ? e : e.concat(onde + ": a tela não ficou aberta (foi para " + t.p.url().split("/").pop() + ")");
    var m = await t.p.evaluate(medir);
    if (!m.temFaixa || !m.ajudaVe) return e.concat(onde + ": ⚠️ sem a faixa ou sem a ajuda à vista");
    if (m.texto !== "Precisa de ajuda agora?" || m.desenho) e.push(onde + ": ⚠️ a ajuda é o texto inteiro, sem ícone (" + m.texto + ")");
    if (m.ajuda.a < 44) e.push(onde + ": ⚠️ a ajuda tem menos de 44 px (" + m.ajuda.a + ")");
    if (m.ajuda.y < 0 || m.ajuda.b > m.altura || m.ajuda.x < 0 || m.ajuda.d > m.largura + 0.5) e.push(onde + ": ⚠️ a ajuda não cabe à vista, sem rolar");
    if (Math.abs(m.ajuda.d - m.faixa.d) > 1) e.push(onde + ": ⚠️ a ajuda não está à direita da faixa");
    if (m.cobre.length) e.push(onde + ": ⚠️ algo tapa a ajuda (" + m.cobre.join(", ") + ")");
    if (m.volta.length !== (tela.volta ? 1 : 0)) e.push(onde + ": «Voltar» na faixa: " + JSON.stringify(m.volta.map(function (v) { return v.id; })));
    m.volta.forEach(function (v) {
      if (v.texto !== "Voltar" || v.id !== tela.volta) e.push(onde + ": o texto é só «Voltar» (" + v.id + ": " + v.texto + ")");
      if (Math.abs(v.c.x - m.faixa.x) > 1 || v.c.a < 44 || v.c.y > m.ajuda.y + 1) e.push(onde + ": «Voltar» fica à esquerda, 44 px, nunca abaixo da ajuda");
    });
    var esperado = tela.volta ? tela.volta + ",link-ajuda" : "link-ajuda";
    if (m.foco.slice(0, tela.volta ? 2 : 1).join() !== esperado) e.push(onde + ": o teclado começa por " + m.foco.join() + ", e não por " + esperado);
    if (m.foraDeOrdem.length) e.push(onde + ": teclado fora da ordem da tela (" + m.foraDeOrdem.join("; ") + ")");
    if (m.sobra > 0) e.push(onde + ": a tela rola para o lado (" + m.sobra + " px)");
    if (m.ursos > 1) e.push(onde + ": mais de um urso (" + m.ursos + ")");
    if (m.principais.length > 1) e.push(onde + ": mais de um botão principal (" + m.principais.join(", ") + ")");
    if (m.moldura) e.push(onde + ": a tela tem cartão em volta (" + m.moldura + ")");
    if (m.titulos !== 1 && !o.off) e.push(onde + ": um título por tela (" + m.titulos + ")");
    if (m.titulo && m.titulo.partidas.length) e.push(onde + ": o título parte a palavra " + m.titulo.partidas.join(", "));
    if (m.abas.some(function (a) { return a.x < 0 || a.d > m.largura || a.d - a.x < 20 || a.b > m.altura || a.a < 20; })) e.push(onde + ": ícone das abas cortado");
    if (m.titulo && !tela.semTitulo) {
      if (Math.abs(m.titulo.x - m.faixa.x) > 1) e.push(onde + ": o título não começa na margem da tela");
      if (!/ (left|start) /.test(m.titulo.estilo)) e.push(onde + ": o título fica à esquerda");
      if (m.titulo.y < m.ajuda.b - 1) e.push(onde + ": o título fica abaixo da faixa");
    }
    var chave = tam + "|";
    /* O título começa na mesma altura; no Hoje a linha guarda o lugar do urso, e
       onde há logo, «Sua missão» ou urso em cima ele vem depois. */
    var alto = /^(ajustes|perfil|cantinho|merito|meus-dados|pessoas-bloqueadas|opiniao|minhas-missoes|registro|dia-dificil|comunidades|comunidade|criar-comunidade|conversa|equipe|grande-irmao|convite)$/.test(tela.nome) && m.titulo ? String(Math.round(m.titulo.y - m.faixa.b)) : null;
    [["altura do título", alto], ["ajuda", m.estilo], ["topo", [m.faixa.x, m.faixa.y, m.faixa.d].map(Math.round).join()], ["título", tela.semTitulo || !m.titulo ? null : m.titulo.estilo]].forEach(function (par) {
      if (par[1] === null || o.off || tela.semJs) return;
      if (!comum[chave + par[0]]) comum[chave + par[0]] = { v: par[1], de: tela.nome };
      else if (comum[chave + par[0]].v !== par[1]) e.push(onde + ": " + par[0] + " diferente de " + comum[chave + par[0]].de + " (" + par[1] + " x " + comum[chave + par[0]].v + ")");
    });
    if (t.erros.length) e.push(onde + ": erro de script " + t.erros.join("; "));
  } finally { await t.contexto.close(); }
  return e;
}

/* ---------- 3. «Voltar» ---------- */
async function andar(t, seletor) {
  await Promise.all([t.p.waitForEvent("framenavigated", { timeout: 6000 }), t.p.click(seletor)]);
  await assentar(t.p);
}
function onde(t) { return new URL(t.p.url()).pathname.split("/").pop(); }
var VOLTAR = {
  "de onde veio": async function (o) {
    var e = [];
    var t = await abrirAba("nao-registrado@exemplo.com", o);
    await t.p.goto(SITE + "hoje.html");
    await assentar(t.p);
    var total = [];
    await t.p.goto(SITE + "checkin.html", { referer: SITE + "hoje.html" });
    await assentar(t.p);
    await andar(t, "#link-dificil");
    total.push(onde(t));
    await andar(t, "#voltar");
    total.push(onde(t));
    await andar(t, "#voltar");
    total.push(onde(t));
    if (total.join() !== "dia-dificil.html,checkin.html,hoje.html") e.push("o caminho de volta foi " + total.join(" > "));
    await t.contexto.close();
    /* A mesma tela, aberta por outro caminho, volta para o outro caminho. */
    var u = await abrirAba(COMUM, o);
    await u.p.goto(SITE + "hoje.html");
    await u.p.evaluate(function () { location.href = "missao.html"; });
    await u.p.waitForURL("**/missao.html*");
    await assentar(u.p);
    await andar(u, "#link-voltar-lista");
    if (onde(u) !== "hoje.html") e.push("a Missão aberta pelo Hoje voltou para " + onde(u));
    await u.contexto.close();
    return e;
  },
  "aberta direto": async function (o) {
    var e = [];
    /* Vinda de outro site (link), e como primeira página (aviso, app instalado). */
    for (var antes of [true, false]) {
      var t = await abrirAba("nao-registrado@exemplo.com", o);
      if (antes) await t.p.goto("http://127.0.0.1:" + PORTA_SITE + "/fora.html");
      if (antes) await t.p.evaluate(function (u) { location.href = u; }, SITE + "dia-dificil.html");
      else await t.p.goto(SITE + "dia-dificil.html");
      await t.p.waitForURL("**/dia-dificil.html*");
      await assentar(t.p);
      var passos = [];
      var tamanho = await t.p.evaluate(function () { return history.length; });
      for (var i = 0; i < 2; i++) {
        await andar(t, "#voltar");
        passos.push(onde(t));
      }
      if (await t.p.evaluate(function () { return history.length; }) !== tamanho) e.push("a tela-mãe tem de abrir no lugar desta, sem crescer o histórico");
      if (passos.join() !== "checkin.html,hoje.html") e.push((antes ? "por link" : "por aviso") + ": o caminho foi " + passos.join(" > "));
      await t.contexto.close();
    }
    return e;
  },
  "depois da ajuda": async function (o) {
    var e = [];
    var t = await abrirAba(COMUM, o);
    await t.p.goto(SITE + "minhas-missoes.html");
    await assentar(t.p);
    await andar(t, "#lista a");
    await andar(t, "#link-ajuda");
    if (onde(t) !== "crise.html") e.push("a ajuda não abriu (" + onde(t) + ")");
    await andar(t, "#voltar-missao");
    var passos = [onde(t)];
    for (var i = 0; i < 3 && await t.p.locator(".topo-voltar").count(); i++) {
      await andar(t, "#link-voltar-lista");
      passos.push(onde(t));
    }
    if (passos.indexOf("crise.html") !== -1 || passos[passos.length - 1] !== "minhas-missoes.html" || passos.length > 3) e.push("depois da ajuda, «Voltar» foi " + passos.join(" > "));
    await t.contexto.close();
    return e;
  },
  "Cantinho e Mérito em Ajustes": async function (o) {
    var e = [];
    var t = await abrirAba(COMUM, o);
    await t.p.goto(SITE + "ajustes.html");
    await assentar(t.p);
    var linhas = await t.p.evaluate(function () {
      return Array.prototype.filter.call(document.querySelectorAll(".linha-lista"), function (x) { return x.checkVisibility(); }).map(function (x) { return x.id + "=" + x.innerText.trim(); });
    });
    if (!/^link-perfil=Perfil,link-moedas=Cantinho do urso · \d+ moedas?,link-meu-merito=Meu mérito,link-meus-dados=/.test(linhas.join())) e.push("as linhas são " + linhas.join());
    for (var par of [["#link-moedas", "#voltar"], ["#link-meu-merito", "#link-voltar"]]) {
      await andar(t, par[0]);
      var ativa = await t.p.evaluate(function () { return document.querySelector(".aba[aria-current]").innerText.trim(); });
      if (ativa !== "Ajustes") e.push(par[0] + ": a aba acesa é " + ativa);
      await andar(t, par[1]);
      if (onde(t) !== "ajustes.html") e.push(par[0] + ": voltou para " + onde(t));
    }
    await t.p.goto(SITE + "comunidades.html");
    await assentar(t.p);
    if (await t.p.locator("#link-moedas, #link-meu-merito, main a[href^='moedas'], main a[href^='merito']").count()) e.push("a lista de Comunidades ainda tem Cantinho ou Mérito");
    if (!(await t.p.locator("#link-criar").count())) e.push("a lista de Comunidades perdeu «Criar uma comunidade»");
    /* Dentro de uma comunidade, o Mérito continua e volta para ela. */
    await t.p.goto(SITE + "merito.html?c=leitura");
    await assentar(t.p);
    if ((await t.p.getAttribute("#link-voltar", "href")).indexOf("comunidade.html?") !== 0) e.push("o Mérito de uma comunidade volta para ela");
    await t.contexto.close();
    /* Negado: servidor sem a rota das moedas ou fora do ar. */
    var n = await abrirAba(COMUM, o);
    await n.contexto.route("**/api/coins", function (rota) { return rota.fulfill({ status: 503, json: { error: "x" } }); });
    await n.p.goto(SITE + "ajustes.html");
    await assentar(n.p);
    if (await n.p.isVisible("#link-moedas") || !(await n.p.isVisible("#link-meu-merito"))) e.push("sem as moedas do servidor, só a linha do Cantinho some");
    await n.contexto.close();
    return e;
  },
  "relê a tela guardada": async function (o) {
    var e = [];
    var t = await abrirAba(COMUM, o);
    await t.p.goto(SITE + "hoje.html");
    await assentar(t.p);
    function devolver() { window.__antiga = true; window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); }
    var campo = await t.p.evaluate(function () {
      var c = document.querySelector("textarea, input:not([type=radio]):not([type=checkbox])");
      if (c) c.value = "algo escrito";
      return !!c;
    });
    if (campo) {
      await t.p.evaluate(devolver);
      await t.p.waitForTimeout(400);
      if (!(await t.p.evaluate(function () { return window.__antiga === true; }))) e.push("com algo escrito, a tela não pode recarregar");
      await t.p.evaluate(function () { document.querySelectorAll("textarea, input").forEach(function (c) { if (c.type !== "radio" && c.type !== "checkbox") c.value = c.defaultValue; }); });
    }
    await t.p.evaluate(devolver).catch(function () {});
    await t.p.waitForTimeout(700);
    if (await t.p.evaluate(function () { return window.__antiga === true; })) e.push("a tela devolvida da memória tinha de ser relida");
    await t.contexto.close();
    return e;
  },
  "começo e confirmação": async function (o) {
    var e = [];
    var t = await abrirAba("vazio@exemplo.com", o);
    await t.p.goto(SITE + "onboarding.html");
    await assentar(t.p);
    if (await t.p.isVisible("#voltar-passo")) e.push("no passo 1 não há «Voltar»");
    await t.p.evaluate(function () { mostrarPasso(3, true); });
    if (!(await t.p.isVisible("#voltar-passo"))) e.push("no passo 3 falta «Voltar»");
    await t.p.click("#voltar-passo");
    if (!(await t.p.isVisible("#passo-2"))) e.push("«Voltar» no passo 3 leva ao passo 2");
    await t.contexto.close();
    return e;
  }
};

/* ---------- 4. Mutantes ---------- */
var MUTANTES = [
  { nome: "a ajuda vai para a esquerda", arquivo: "base.css", de: "  margin: 0 0 0 auto;", para: "  margin: 0;", tela: "hoje", tam: "390" },
  { nome: "a ajuda some sem «Voltar»", arquivo: "hoje.html", de: LINK, para: "", tela: "hoje", tam: "390" },
  { nome: "a ajuda antes do «Voltar»", arquivo: "base.css", de: ".link-ajuda-topo {\n  display: flex;", para: ".link-ajuda-topo {\n  order: -1;\n  display: flex;", tela: "perfil", tam: "320-a-200" },
  { nome: "a ajuda vira ícone", arquivo: "missao.html", de: "Precisa de ajuda agora?</a>", para: '<svg width="24" height="24"></svg></a>', tela: "missao", tam: "390" },
  { nome: "a ajuda encolhe", arquivo: "comunidade.css", de: "body:has(.tela-comunidade) {", para: ".link-ajuda-topo { font-size: 0.75rem !important; }\nbody:has(.tela-comunidade) {", tela: "comunidades", tam: "390", comum: "ajuda" },
  { nome: "a faixa não quebra linha", arquivo: "base.css", de: "  flex-wrap: wrap;\n  align-items: center;\n  gap: 0 var(--space-4);", para: "  align-items: center;\n  gap: 0 var(--space-4);\n  white-space: nowrap;", tela: "missao", tam: "320-letra-200", extra: { de: "  text-align: right;\n  white-space: normal;", para: "  white-space: nowrap;" } },
  { nome: "a ajuda baixinha", arquivo: "base.css", de: "  justify-content: flex-end;\n  min-height: var(--target);", para: "  justify-content: flex-end;\n  min-height: 0;", tela: "hoje", tam: "390" },
  { nome: "urso em cima da ajuda", arquivo: "hoje.css", de: "  bottom: calc(100% + 3px);", para: "  bottom: calc(100% + 60px);\n  pointer-events: auto !important;", tela: "hoje", tam: "390" },
  { nome: "título partido a 200%", arquivo: "base.css", de: "  font-size: clamp(1.25rem, 8.2vw, 2rem);", para: "  font-size: 2rem;", tela: "comunidades", tam: "320-letra-200" },
  { nome: "«Voltar» comprido na Missão", arquivo: "missao.html", de: '">Voltar</a>', para: '">Voltar para Minhas missões</a>', tela: "missao", tam: "390" },
  { nome: "ícone de Ajustes cortado", arquivo: "abas.css", de: "    min-width: 0;\n    padding-left: 0;", para: "    min-width: 44px;\n    padding-left: 0;", tela: "ajustes", tam: "320-a-200" },
  { nome: "⚠️ Conversa: a ajuda rola junto", arquivo: "base.css", de: ".tela-conversa > .topo {\n  position: sticky;", para: ".tela-conversa > .topo {\n  position: relative;", conversa: { tam: "320", comprida: false } },
  { nome: "⚠️ Conversa: prende o «Voltar» e cobre o campo", arquivo: "conversa.js", de: '(desce - linha) + "px"', para: 'desce + "px"', conversa: { tam: "320-a-200", comprida: false } },
  { nome: "⚠️ Conversa: no iPhone a ajuda fica para trás", arquivo: "conversa.js", de: "Math.max(0, Math.round(visual.offsetTop))", para: "0", conversa: { tam: "390", comprida: true } },
  { nome: "Conversa: não abre no fim", arquivo: "conversa.js", de: "  focarTitulo();\n  irParaOFim();\n", para: "  focarTitulo();\n", conversa: { tam: "390", comprida: true } },
  { nome: "Conversa: o teclado tira do fim", arquivo: "conversa.js", de: "  if (fica) {", para: "  if (false) {", conversa: { tam: "390", comprida: true } },
  { nome: "Conversa: cresceu e saiu do fim", arquivo: "conversa.js", de: "    medidas.observe(document.getElementById(\"conteudo\"), { box: \"border-box\" });\n", para: "", conversa: { tam: "390", comprida: true } },
  { nome: "Conversa: o campo preso cobre tudo", arquivo: "conversa.js", de: "- pe.offsetHeight < 96", para: "- pe.offsetHeight < -9999", conversa: { tam: "320-a-200", comprida: true } },
  { nome: "Conversa: o campo some com o teclado", arquivo: "conversa.js", de: 'campo.scrollIntoView({ block: "nearest" });', para: "", conversa: { tam: "320-a-200", comprida: false } },
  { nome: "Conversa: as abas voltam no meio do toque", arquivo: "conversa.css", de: ".compositor:focus-within", para: ".compositor textarea:focus", conversa: { tam: "390", comprida: true } },
  { nome: "Conversa: o foco para atrás da faixa", arquivo: "conversa.css", de: "  scroll-margin-top: var(--alto-faixa, 4rem);\n  scroll-margin-bottom: var(--alto-pe, 12rem);", para: "", conversa: { tam: "320", comprida: true } },
  { nome: "«Voltar» sempre abre a tela-mãe", arquivo: "topo.js", de: "      if (n) history.go(-n);", para: "      if (false) history.go(-n);", caso: "de onde veio" },
  { nome: "«Voltar» empilha a tela-mãe", arquivo: "topo.js", de: "      else location.replace(link.href);", para: "      else location.href = link.href;", caso: "aberta direto" },
  { nome: "«Voltar» confia só no histórico", arquivo: "topo.js", de: "      var n = passos();", para: "      var n = 1;", caso: "aberta direto" },
  { nome: "«Voltar» leva à ajuda de novo", arquivo: "topo.js", de: '"crise", ', para: "", caso: "depois da ajuda" },
  { nome: "sem a lista do navegador, sai do app", arquivo: "topo.js", de: 'history.length > 1 && serve(document.referrer || "") ? 1 : 0', para: "1", caso: "aberta direto", semLista: true },
  { nome: "a tela guardada fica velha", arquivo: "topo.js", de: "    if (!escrito) location.reload();", para: "", caso: "relê a tela guardada" },
  { nome: "recarrega e perde o que foi escrito", arquivo: "topo.js", de: "    if (!escrito) location.reload();", para: "    location.reload();", caso: "relê a tela guardada" },
  { nome: "cartão em volta da tela", arquivo: "base.css", de: ".miolo {\n", para: ".miolo {\n  border: 1px solid;\n  padding: 16px;\n", tela: "perfil", tam: "390" },
  { nome: "linhas de caderno atrás do texto", arquivo: "base.css", de: "body:has(> main > .topo)", para: "body.nunca", tela: "ajustes", tam: "390" },
  { nome: "Cantinho aparece sem o servidor", arquivo: "ajustes.html", de: 'id="link-moedas" href="moedas.html" hidden', para: 'id="link-moedas" href="moedas.html"', caso: "Cantinho e Mérito em Ajustes" },
  { nome: "Cantinho volta para a Comunidade", arquivo: "moedas.js", de: 'NexusAbas.iniciar("ajustes")', para: 'NexusAbas.iniciar("comunidade")', caso: "Cantinho e Mérito em Ajustes" },
  { nome: "Mérito de uma comunidade volta para Ajustes", arquivo: "merito.js", de: 'B.link("comunidade.html", { c: slug })', para: 'B.link("ajustes.html")', caso: "Cantinho e Mérito em Ajustes" },
  { nome: "«Voltar» do começo fica no lugar", arquivo: "onboarding.js", de: "String(Math.max(1, numero - 1))", para: "String(numero)", caso: "começo e confirmação" }
];

async function emFila(tarefas) {
  var saida = [];
  var i = 0;
  async function braco() {
    while (i < tarefas.length) {
      var k = i++;
      var r;
      try { r = await tarefas[k](); } catch (erro) { r = [tarefas[k].nome + ": " + erro.message.split("\n")[0]]; }
      saida.push.apply(saida, r);
    }
  }
  var bracos = [];
  for (var b = 0; b < PARALELO; b++) bracos.push(braco());
  await Promise.all(bracos);
  return saida;
}

var reprovados = 0;
async function rodar() {
  var chromium = acharPlaywright();
  if (!chromium) { falhas.push("Playwright não encontrado: a parte do navegador não rodou"); return; }
  var servidor = await servirSite();
  navegador = await chromium.launch({ headless: true, args: ["--no-sandbox"], executablePath: process.env.NEXUS_CHROME || undefined });
  try {
    var so = process.env.NEXUS_TELAS ? process.env.NEXUS_TELAS.split(",") : null;
    var tams = process.env.NEXUS_TAMANHOS ? process.env.NEXUS_TAMANHOS.split(",") : Object.keys(TAMANHOS);
    var comum = {};
    var tarefas = [];
    TELAS.forEach(function (tela) {
      if (so && so.indexOf(tela.nome) === -1) return;
      tams.forEach(function (tam) { tarefas.push(function () { return conferirTela(tela, tam, {}, comum); }); });
      if (!process.env.NEXUS_RAIZ && tams.indexOf("320-a-200") !== -1) tarefas.push(function () { return conferirTela(tela, "320-a-200", { off: true }, comum); });
    });
    if ((!so || so.indexOf("conversa") !== -1) && !process.env.NEXUS_RAIZ) CONVERSA.forEach(function (c) {
      if (tams.indexOf(c.tam) !== -1) tarefas.push(function () { return conferirConversa(c); });
    });
    falhas.push.apply(falhas, await emFila(tarefas));
    if (process.env.NEXUS_RAIZ) return;
    if (!so) {
      falhas.push.apply(falhas, await emFila([].concat.apply([], Object.keys(VOLTAR).map(function (nome) {
        return [false, true].map(function (semLista) {
          return async function () { return (await VOLTAR[nome]({ semLista: semLista })).map(function (x) { return "voltar, " + nome + (semLista ? " (sem a lista do navegador)" : "") + ": " + x; }); };
        });
      }))));
    }
    if (falhas.length || (so && !process.env.NEXUS_MUTANTES) || process.env.NEXUS_SEM_MUTANTES) return;
    falhas.push.apply(falhas, await emFila(MUTANTES.filter(function (m) { return !so || !!m.conversa; }).map(function (m) {
      return async function () {
        var erros;
        try {
          if (m.caso) erros = await VOLTAR[m.caso]({ mutante: m, semLista: m.semLista });
          else if (m.conversa) erros = await conferirConversa(m.conversa, { mutante: m });
          else erros = await conferirTela(TELAS.filter(function (t) { return t.nome === m.tela; })[0], m.tam, { mutante: m }, m.comum ? Object.assign({}, comum) : {});
        } catch (erro) { erros = [erro.message]; }
        if (!m.aplicado) return ["mutante «" + m.nome + "»: trecho não achado em " + m.arquivo];
        if (!erros.length) return ["mutante «" + m.nome + "» passou"];
        reprovados += 1;
        return [];
      };
    })));
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }), stdio: "ignore" });
esperarMock(50).then(rodar).catch(function (erro) { falhas.push("mock/navegador: " + erro.message); }).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU (" + falhas.length + "):\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: molde das telas (" + TELAS.length + " telas: faixa do topo, ajuda sempre à direita e à vista, «Voltar» de onde veio, título e ordem do teclado; 390, 320, letra a 200% e zoom de 200%; com e sem internet), " + reprovados + " mutantes reprovados");
});
