/* ⚠️ Atalho de ajuda (reunião 15 e decisão de 22/12; memoria/decisoes/
   2026-12-22-reunioes-13-a-17.md no conselho).
   1. Leitura: o MESMO link de Ajustes («Precisa de ajuda agora?» para
      crise.html, texto no HTML) no topo de Hoje, Missões, Comunidade (lista e
      por dentro), registro, Missão, conversa e tela de entrar, antes do
      título, e em todas as outras telas (fora só privacidade, termos e a
      própria crise.html; Dia difícil e Ajustes já tinham); sem vermelho, sem
      ícone, sem guardar clique; cache v104.
   2. Navegador: em cada tela, claro e escuro, a 390 px e a 200% (195 px de
      CSS), o link aparece, tem 44 px ou mais, não cobre nada, fica longe das
      abas e do «Registrar o dia», e abre a tela de ajuda; sem login (tela de
      entrar) e sem internet (cópia guardada pelo service worker). Também
      Contrato, Dia 30, Mérito, Maratona, Meus dados e Pessoas bloqueadas.
   3. Conversa com o teclado aberto (390 x 450): o atalho cede o lugar às
      mensagens e volta ao fechar; em tela alta, fica.
   Mutantes no arquivo servido têm de reprovar.
   Sem internet: o sw.js servido roda isolado (cache e rede simulados), porque
   o Chromium deste ambiente fecha a página quando um service worker registra.
   Com --prints <pasta>, guarda prints.
   Rode na raiz do repositório: node nexus-v2/dev/checar-atalho-ajuda.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3481;
var PORTA_SITE = 3482;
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
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';
var TELAS = [
  { arquivo: "hoje.html", antes: 'id="titulo-hoje"', email: "registrado@exemplo.com", nome: "hoje" },
  { arquivo: "minhas-missoes.html", antes: '<h1 class="titulo" id="titulo"', email: "registrado@exemplo.com", nome: "missoes" },
  { arquivo: "comunidades.html", antes: '<h1 class="comunidade-titulo"', email: "registrado@exemplo.com", nome: "comunidades" },
  { arquivo: "comunidade.html", busca: "c=leitura", antes: 'id="link-voltar"', email: "registrado@exemplo.com", nome: "comunidade" },
  { arquivo: "checkin.html", antes: 'id="voltar"', email: "nao-registrado@exemplo.com", nome: "registro", pronto: "#vista-form:not([hidden])" },
  { arquivo: "missao.html", antes: 'id="link-voltar-lista"', email: "registrado@exemplo.com", nome: "missao", pronto: "#vista-missao:not([hidden])" },
  { arquivo: "conversa.html", antes: 'class="topo-conversa"', email: "registrado@exemplo.com", busca: "cenario=chat&missao=7", nome: "conversa", pronto: "#vista-conversa:not([hidden])" },
  { arquivo: "index.html", antes: '<div class="cartao">', email: "", nome: "entrar" },
  /* Revisão do Argos (#112): a decisão diz todas as telas. */
  { arquivo: "onboarding.html", antes: 'id="titulo-1"', email: "registrado@exemplo.com", nome: "contrato" },
  /* recuperacao.html só repassa ao Hoje (a recuperação mora lá): fica na leitura abaixo. */
  { arquivo: "dia-30.html", antes: '<h1 class="titulo" id="titulo"', email: "fim-30@exemplo.com", nome: "dia30" },
  { arquivo: "merito.html", antes: 'id="link-voltar"', email: "registrado@exemplo.com", nome: "merito" },
  { arquivo: "maratona.html", busca: "c=leitura&m=1", antes: 'id="link-voltar"', email: "registrado@exemplo.com", nome: "maratona" },
  { arquivo: "meus-dados.html", antes: 'id="voltar"', email: "registrado@exemplo.com", nome: "meus-dados", pronto: "#vista-dados:not([hidden])" },
  { arquivo: "pessoas-bloqueadas.html", antes: 'id="voltar"', email: "registrado@exemplo.com", nome: "bloqueadas" }
];
/* Todas as outras telas também têm o link; fora só as páginas legais e a própria ajuda. */
var FORA = ["privacidade.html", "termos.html", "crise.html"];
fs.readdirSync(raiz).filter(function (n) { return /\.html$/.test(n) && FORA.indexOf(n) === -1; }).forEach(function (n) {
  var html = ler(n);
  var temAjustes = n === "ajustes.html" || n === "dia-dificil.html";
  if (temAjustes) {
    quer(/id="link-ajuda" href="crise\.html">Precisa de ajuda agora\?<\/a>/.test(html), n + ": sem o link de ajuda");
    return;
  }
  var k = html.split(LINK).length - 1;
  quer(k === 1, n + ": precisa de exatamente 1 link de ajuda no topo (achou " + k + ")");
});
var ajustes = ler("ajustes.html");
var textoAjustes = (ajustes.match(/id="link-ajuda" href="crise\.html">([^<]+)<\/a>/) || [])[1];
quer(textoAjustes === "Precisa de ajuda agora?", "o link de Ajustes mudou (o texto precisa ser o mesmo)");
TELAS.forEach(function (t) {
  var html = ler(t.arquivo);
  var n = html.split(LINK).length - 1;
  quer(n === 1, t.arquivo + ": precisa de exatamente 1 link igual ao de Ajustes (achou " + n + ")");
  quer(n !== 1 || html.indexOf(LINK) < html.indexOf(t.antes), t.arquivo + ": o link fica no topo, antes de " + t.antes);
});
/* Sem guardar clique: nada escuta o link nas telas novas. */
["hoje.js", "minhas-missoes.js", "comunidades.js", "comunidade.js", "checkin.js", "missao.js", "conversa.js", "login.js", "abas.js"].forEach(function (a) {
  if (!fs.existsSync(path.join(raiz, a))) return;
  var js = ler(a);
  quer(!/link-ajuda"\)\.addEventListener|link-ajuda[^\n]*sendBeacon|link-ajuda[^\n]*localStorage/.test(js), a + ": o atalho não pode guardar clique");
});
var base = ler("base.css");
var bloco = (base.match(/\.link-ajuda-topo \{[\s\S]*?\n\}/) || [""])[0];
quer(bloco && !/color|background|animation|transition|border/.test(bloco), "o atalho não tem cor própria, fundo, borda nem animação (sem vermelho)");
quer(/min-height: var\(--target\)/.test(bloco), "o atalho precisa de 44 px");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v120"') !== -1, "o cache não está em nexus-v2-v120");
quer(ler("sw.js").indexOf('"./crise.html"') !== -1, "a tela de ajuda precisa ficar guardada para abrir sem internet");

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
    /* Como o GitHub Pages: /nexus-v2/comunidades serve comunidades.html. */
    if (!path.extname(caminho) && fs.existsSync(path.join(raiz, "..", caminho + ".html"))) caminho += ".html";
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

async function abrir(tela, opcoes) {
  opcoes = opcoes || {};
  var s = tela.email ? await login(tela.email) : null;
  var largura = opcoes.zoom ? 195 : 390;
  var contexto = await navegador.newContext({ viewport: { width: largura, height: opcoes.altura || (opcoes.zoom ? 422 : 844) }, deviceScaleFactor: opcoes.zoom ? 2 : 1, locale: "pt-BR", serviceWorkers: opcoes.sw ? "allow" : "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  if (s) {
    await contexto.addInitScript(function (dados) {
      try {
        if (!sessionStorage.getItem("__ini")) {
          localStorage.setItem("nexus_v2_token", dados.token);
          localStorage.setItem("nexus_v2_user", JSON.stringify(dados.user || {}));
          sessionStorage.setItem("__ini", "1");
        }
      } catch (e) {}
    }, s);
  }
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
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
  var url = "http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + tela.arquivo + "?" + (tela.busca ? tela.busca + "&" : "") + "tema=" + tema;
  if (tela.via) {
    /* A conversa abre pela Missão, que monta o ?missao= certo. */
    await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/missao.html?tema=" + tema, { waitUntil: "load" });
    await pagina.waitForSelector(tela.via + "[href*='missao=']", { timeout: 8000 });
    url = new URL(await pagina.getAttribute(tela.via, "href"), pagina.url()).href;
  }
  var t0 = Date.now();
  await pagina.goto(url, { waitUntil: "load" });
  await pagina.waitForLoadState("networkidle", { timeout: 4000 }).catch(function () {});
  await pagina.waitForTimeout(300);
  if (process.env.NEXUS_TEMPO) console.log(tela.nome, Date.now() - t0, "ms");
  return { pagina: pagina, contexto: contexto, erros: erros };
}
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}
function medir() {
  var a = document.getElementById("link-ajuda");
  if (!a || a.hidden || !a.getClientRects().length) return null;
  var r = a.getBoundingClientRect();
  var cs = getComputedStyle(a);
  var abas = document.getElementById("abas");
  var abasTopo = abas && abas.getClientRects().length ? abas.getBoundingClientRect().top + window.scrollY : null;
  var reg = document.getElementById("btn-registrar");
  var regR = reg && reg.getClientRects().length ? reg.getBoundingClientRect() : null;
  /* Nada visível cobre o link nem fica embaixo dele. */
  var sobre = [];
  [[r.left + 4, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2], [r.left + r.width / 2, r.top + 4]].forEach(function (p) {
    var el = document.elementFromPoint(p[0], p[1]);
    if (el && el !== a && !a.contains(el)) sobre.push(el.tagName + "#" + el.id + "." + el.className);
  });
  var vizinhos = Array.prototype.filter.call(document.querySelectorAll("main h1, main a, main button, main img, main svg, .urso, [class*=urso]"), function (el) {
    if (el === a || a.contains(el) || el.contains(a) || !el.getClientRects().length) return false;
    var o = el.getBoundingClientRect();
    if (!o.width || !o.height) return false;
    return o.left < r.right - 1 && o.right > r.left + 1 && o.top < r.bottom - 1 && o.bottom > r.top + 1;
  }).map(function (el) { return el.tagName + "#" + el.id; });
  return {
    texto: a.textContent.trim(), href: a.getAttribute("href"), altura: r.height, direita: r.right, largura: window.innerWidth,
    topo: r.top + window.scrollY, fim: r.bottom + window.scrollY, cor: cs.color, fundo: cs.backgroundColor,
    perigo: getComputedStyle(document.documentElement).getPropertyValue("--danger").trim(),
    abasTopo: abasTopo, registrar: regR ? { topo: regR.top + window.scrollY, fim: regR.bottom + window.scrollY } : null,
    sobre: sobre, vizinhos: vizinhos, img: !!a.querySelector("svg, img")
  };
}
function corEmRgb(cor) {
  var c = document.createElement("span");
  c.style.color = cor;
  document.body.appendChild(c);
  var v = getComputedStyle(c).color;
  c.remove();
  return v;
}

var CASOS = {};
async function conferirTela(tela, opcoes, rotulo) {
  var e = [];
  var t = await abrir(tela, opcoes);
  /* A tela tem de continuar aberta (sem voltar ao Hoje nem à Missão). */
  var caminho = new URL(t.pagina.url()).pathname;
  if (caminho !== "/nexus-v2/" + tela.arquivo) e.push(rotulo + ": a tela não ficou aberta (foi para " + caminho + ")");
  if (tela.pronto) {
    var ok = await t.pagina.waitForSelector(tela.pronto, { timeout: 4000 }).then(function () { return true; }, function () { return false; });
    if (!ok) e.push(rotulo + ": a tela não abriu de verdade (" + tela.pronto + ")");
  }
  await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  var m = await t.pagina.evaluate(medir);
  if (!m) {
    e.push(rotulo + ": o atalho não aparece");
  } else {
    if (m.texto !== "Precisa de ajuda agora?") e.push(rotulo + ": texto diferente do de Ajustes (" + m.texto + ")");
    if (!/^crise\.html(\?|$)/.test(m.href || "")) e.push(rotulo + ": o atalho não leva à tela de ajuda (" + m.href + ")");
    if (m.altura < 44) e.push(rotulo + ": o atalho tem menos de 44 px (" + m.altura + ")");
    if (m.direita > m.largura + 0.5) e.push(rotulo + ": o atalho sai da tela");
    if (m.img) e.push(rotulo + ": o atalho tem ícone");
    var perigo = await t.pagina.evaluate(corEmRgb, m.perigo || "red");
    if (m.cor === perigo || /^rgb\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}\)$/.test(m.cor)) e.push(rotulo + ": o atalho está vermelho (" + m.cor + ")");
    if (m.sobre.length) e.push(rotulo + ": algo cobre o atalho (" + m.sobre.join(", ") + ")");
    if (m.vizinhos.length) e.push(rotulo + ": o atalho encosta em " + m.vizinhos.join(", "));
    if (m.abasTopo !== null && m.abasTopo - m.fim < 200) e.push(rotulo + ": o atalho está perto das abas");
    if (m.registrar && m.registrar.topo - m.fim < 120) e.push(rotulo + ": o atalho está perto do «Registrar o dia»");
  }
  if (t.erros.length) e.push(rotulo + ": erro de script " + t.erros.join("; "));
  if (opcoes.print) await print(t, opcoes.print);
  await t.contexto.close();
  return e;
}
/* Nos mutantes, só as telas que o mutante toca (a suíte tem 300 s por checagem). */
var SO_TELAS = null;
function telaDaVez(tela) {
  return !SO_TELAS || SO_TELAS.indexOf(tela.nome) !== -1;
}
CASOS.telas = async function (escuro) {
  var e = [];
  for (var i = 0; i < TELAS.length; i++) {
    if (!telaDaVez(TELAS[i])) continue;
    e = e.concat(await conferirTela(TELAS[i], { escuro: escuro, print: TELAS[i].nome + (escuro ? "-escuro" : "") }, TELAS[i].nome + (escuro ? " (escuro)" : "")));
  }
  return e;
};
CASOS.zoom = async function () {
  var e = [];
  for (var i = 0; i < TELAS.length; i++) {
    if (!telaDaVez(TELAS[i])) continue;
    /* A 200% no claro e no escuro (no escuro entra o urso do Hoje). */
    e = e.concat(await conferirTela(TELAS[i], { zoom: true, print: TELAS[i].nome + "-200" }, TELAS[i].nome + " a 200%"));
    e = e.concat(await conferirTela(TELAS[i], { zoom: true, escuro: true, print: TELAS[i].nome + "-200-escuro" }, TELAS[i].nome + " a 200% (escuro)"));
  }
  return e;
};
/* Sem login: da tela de entrar, um toque abre a ajuda. */
/* Conversa com o teclado aberto (390 x 450): o atalho cede o lugar às
   mensagens e volta quando o campo perde o foco (revisão do Argos, #112). */
CASOS.teclado = async function () {
  var e = [];
  var tela = TELAS.filter(function (x) { return x.nome === "conversa"; })[0];
  var t = await abrir(tela, { altura: 450 });
  await t.pagina.waitForSelector("#vista-conversa:not([hidden])", { timeout: 4000 }).catch(function () {});
  await t.pagina.focus("#campo-mensagem");
  await t.pagina.waitForTimeout(150);
  var aberto = await t.pagina.evaluate(function () {
    var a = document.getElementById("link-ajuda");
    var fio = document.getElementById("fio").getBoundingClientRect();
    var campo = document.getElementById("campo-mensagem").getBoundingClientRect();
    return { link: !!(a && a.getClientRects().length), fioVisivel: Math.min(fio.bottom, window.innerHeight) - Math.max(fio.top, 0), campoNaTela: campo.bottom <= window.innerHeight + 1 };
  });
  if (aberto.link) e.push("conversa com teclado: o atalho continua ocupando o topo");
  if (aberto.fioVisivel < 60) e.push("conversa com teclado: não sobra espaço para as mensagens (" + Math.round(aberto.fioVisivel) + " px)");
  if (PASTA_PRINTS) await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "conversa-teclado.png") });
  await t.pagina.evaluate(function () { document.getElementById("campo-mensagem").blur(); });
  await t.pagina.waitForTimeout(150);
  var fechado = await t.pagina.evaluate(function () {
    var a = document.getElementById("link-ajuda");
    return !!(a && a.getClientRects().length);
  });
  if (!fechado) e.push("conversa: o atalho não volta quando o teclado fecha");
  if (t.erros.length) e.push("conversa com teclado: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  /* Tela alta (computador): com o foco no campo, o atalho fica. */
  var alta = await abrir(tela, {});
  await alta.pagina.waitForSelector("#vista-conversa:not([hidden])", { timeout: 4000 }).catch(function () {});
  await alta.pagina.focus("#campo-mensagem");
  await alta.pagina.waitForTimeout(150);
  var fica = await alta.pagina.evaluate(function () {
    var a = document.getElementById("link-ajuda");
    return !!(a && a.getClientRects().length);
  });
  if (!fica) e.push("conversa em tela alta: o atalho sumiu só com o foco no campo");
  await alta.contexto.close();
  return e;
};
CASOS.semLogin = async function () {
  var e = [];
  var t = await abrir(TELAS[7], {});
  await t.pagina.click("#link-ajuda");
  await t.pagina.waitForLoadState("networkidle");
  var url = t.pagina.url();
  var titulo = await t.pagina.evaluate(function () { var h = document.querySelector("h1"); return h ? h.textContent.trim() : ""; });
  if (!/\/nexus-v2\/crise\.html/.test(url) || !titulo) e.push("sem login: o atalho não abriu a tela de ajuda (" + url + ")");
  await t.contexto.close();
  return e;
};
/* Sem internet: o service worker servido devolve a cópia guardada da tela de
   ajuda para o link do atalho (com ?tema=). O Chromium deste ambiente fecha a
   página quando um service worker registra, então o teste roda o sw.js servido
   num contexto isolado, com o cache e a rede simulados (rede sempre falha). */
function baixar(caminho) {
  return new Promise(function (resolve, reject) {
    http.get("http://127.0.0.1:" + PORTA_SITE + caminho, function (res) {
      var bruto = "";
      res.setEncoding("utf8");
      res.on("data", function (p) { bruto += p; });
      res.on("end", function () { resolve(bruto); });
    }).on("error", reject);
  });
}
CASOS.semInternet = async function () {
  var e = [];
  var vm = require("vm");
  var codigo = await baixar("/nexus-v2/sw.js");
  var ouvintes = {};
  var guardados = { "./crise.html": "CRISE", "./offline.html": "SEM-INTERNET" };
  var instalados = [];
  var ctx = {
    self: {
      addEventListener: function (nome, fn) { ouvintes[nome] = fn; },
      location: { origin: "http://127.0.0.1" },
      registration: { scope: "http://127.0.0.1/nexus-v2/" },
      skipWaiting: function () { return Promise.resolve(); },
      clients: { claim: function () { return Promise.resolve(); } }
    },
    caches: {
      match: function (p) { return Promise.resolve(typeof p === "string" ? guardados[p] : undefined); },
      open: function () { return Promise.resolve({ put: function () {}, addAll: function (lista) { instalados = lista.slice(); return Promise.resolve(); } }); },
      keys: function () { return Promise.resolve([]); },
      delete: function () { return Promise.resolve(true); }
    },
    fetch: function () { return Promise.reject(new Error("sem internet")); },
    URL: URL, Promise: Promise, console: console,
    Response: function (corpo, op) { this.corpo = corpo; this.status = op && op.status; }
  };
  try {
    vm.runInNewContext(codigo, ctx);
  } catch (erro) {
    return ["sem internet: o sw.js não rodou (" + erro.message + ")"];
  }
  if (ouvintes.install) {
    await new Promise(function (resolve) {
      ouvintes.install({ waitUntil: function (p) { Promise.resolve(p).then(resolve, resolve); } });
    });
  }
  if (instalados.indexOf("./crise.html") === -1) e.push("sem internet: a tela de ajuda não é guardada na instalação");
  var hrefs = ["/nexus-v2/crise.html", "/nexus-v2/crise.html?tema=escuro"];
  for (var i = 0; i < hrefs.length; i++) {
    var resposta = await new Promise(function (resolve) {
      ouvintes.fetch({
        request: { method: "GET", url: "http://127.0.0.1" + hrefs[i], mode: "navigate" },
        respondWith: function (p) { Promise.resolve(p).then(resolve, function () { resolve(null); }); }
      });
    });
    if (resposta !== "CRISE") e.push("sem internet: " + hrefs[i] + " não abre a cópia da tela de ajuda (" + JSON.stringify(resposta) + ")");
  }
  return e;
};

var MUTANTES = [
  { nome: "Hoje sem o atalho", arquivo: "hoje.html", de: LINK, para: "", casos: ["telas"], telas: ["hoje"] },
  { nome: "conversa sem o atalho", arquivo: "conversa.html", de: LINK, para: "", casos: ["telas"], telas: ["conversa"] },
  { nome: "registro sem o atalho", arquivo: "checkin.html", de: LINK, para: "", casos: ["telas"], telas: ["registro"] },
  { nome: "atalho fica com o teclado aberto", arquivo: "conversa.css", de: ".tela-conversa.com-teclado .link-ajuda-topo {\n  display: none;", para: ".tela-conversa.com-teclado .link-ajuda-topo {\n  display: flex;", casos: ["teclado"] },
  { nome: "atalho não volta ao fechar o teclado", arquivo: "conversa.js", de: '  campo.addEventListener("blur", ajustarAtalhoComTeclado);', para: "", casos: ["teclado"] },
  { nome: "atalho some em tela alta", arquivo: "conversa.js", de: "var ALTURA_COM_TECLADO = 600;", para: "var ALTURA_COM_TECLADO = 99999;", casos: ["teclado"] },
  { nome: "Maratona com o atalho na linha do Voltar", arquivo: "base.css", de: "  display: flex;\n  width: fit-content;", para: "  display: inline-flex;\n  width: auto;", casos: ["telas"], telas: ["maratona"] },
  { nome: "Meus dados sem o atalho", arquivo: "meus-dados.html", de: LINK, para: "", casos: ["telas"], telas: ["meus-dados"] },
  { nome: "urso em cima do atalho a 200%", arquivo: "hoje.css", de: "@media (max-width: 340px) {\n  .tela-hoje .urso-hoje.so-escuro,\n  .tela-hoje .urso-hoje.urso {\n    display: none;", para: "@media (max-width: 1px) {\n  .tela-hoje .urso-hoje.so-escuro,\n  .tela-hoje .urso-hoje.urso {\n    display: none;", casos: ["zoom"], telas: ["hoje"] },
  { nome: "atalho vermelho", arquivo: "base.css", de: ".link-ajuda-topo {\n", para: ".link-ajuda-topo {\n  color: var(--danger) !important;\n", casos: ["telas"], telas: ["hoje"] },
  { nome: "atalho baixinho", arquivo: "base.css", de: "  min-height: var(--target);\n  margin: 0 0 var(--space-2);", para: "  min-height: 0 !important;\n  height: 20px;\n  margin: 0 0 var(--space-2);", casos: ["telas"], telas: ["hoje"] },
  { nome: "atalho sai da tela a 200%", arquivo: "base.css", de: "  max-width: 100%;\n  justify-content: flex-start;", para: "  max-width: none;\n  white-space: nowrap !important;\n  min-width: 260px;\n  justify-content: flex-start;", casos: ["zoom"], telas: ["hoje"] },
  { nome: "atalho perto das abas", arquivo: "minhas-missoes.html", de: LINK, para: "", casos: ["telas"], telas: ["missoes"] },
  { nome: "texto diferente", arquivo: "missao.html", de: ">Precisa de ajuda agora?</a>", para: ">Ajuda</a>", casos: ["telas"], telas: ["missao"] },
  { nome: "atalho para outra tela", arquivo: "abas.js", de: 'link.href = "crise.html" + buscaDasAbas', para: 'link.href = "hoje.html" + buscaDasAbas', casos: ["telas"], telas: ["hoje"] },
  { nome: "tela de ajuda fora do cache", arquivo: "sw.js", de: '"./crise.html",', para: "", casos: ["semInternet"] },
  { nome: "sem internet com ?tema= não abre", arquivo: "sw.js", de: '/\\/crise\\.html$/.test(url.pathname)', para: "false", casos: ["semInternet"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      erros = erros.concat(await CASOS[nomes[i]](escuro));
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
    falhas = falhas.concat(await rodarCasos(["telas"], true));
    if (falhas.length) return;
    var guarda = PASTA_PRINTS;
    PASTA_PRINTS = "";
    for (var m = 0; m < MUTANTES.length; m++) {
      mutacao = MUTANTES[m];
      mutacaoAplicada = false;
      SO_TELAS = mutacao.telas || null;
      var erros = await rodarCasos(mutacao.casos, false);
      SO_TELAS = null;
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

if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
  stdio: "ignore"
});
esperarMock(50).then(function () { if (!falhas.length) return casosDoNavegador(); }).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: atalho de ajuda (o link de Ajustes no topo de todas as telas, fora as legais e a ajuda; no navegador: Hoje, Missões, Comunidade, registro, Missão, conversa, entrar, Contrato, Dia 30, Mérito, Maratona, Meus dados e Pessoas bloqueadas; cede o lugar com o teclado aberto na conversa; 44 px, sem vermelho, sem ícone, longe das abas e do «Registrar o dia»; 390 px e 200%; sem login e sem internet), " + reprovados + " mutantes reprovados, claro e escuro");
});
