/* Boas-vindas antes do login (spec «Arrumar a casa», PR 1, 23/12).
   1. Leitura: a frase escolhida, um urso só, vazio e decorativo; Privacidade cita
      a marca; cache v124.
   2. Navegador (sem mock e sem porta: site e API por rota simulada):
      - quem é novo vê a tela inteira, e Entrar nunca pisca antes; «Começar» abre
        Criar conta, «Já tenho conta» abre Entrar, voltar devolve as boas-vindas;
      - negados, quadro a quadro (nem piscam): sessão, marca «já entrou», qualquer
        #, convite, link de confirmar, aviso de sessão, ajuda aberta nesta aba,
        aparelho que não deixa ler, sem JavaScript;
      - a marca é só «sim», nasce no login, no cadastro ou com a sessão que já
        existia, e continua depois de sair; só visitar não grava;
      - sair apaga tudo o que é da conta, em mais de mil combinações de chaves;
      - excluir a conta apaga tudo do Nexus, até do app antigo; recusada, nada sai;
      - os links da senha e da confirmação levam direto a Entrar;
      - o urso acena uma vez e para; parado com movimento reduzido, «Animações»
        desligadas ou aceno já dado hoje; sem urso.js a tela funciona;
      - a ajuda: primeira da tela, link comum, funciona sem o login.js; na volta
        dela, as boas-vindas não aparecem (nem pela memória do navegador);
      - 320 px e 200%: sem rolagem de lado, alvos de 44 px.
   Mutantes no arquivo servido têm de reprovar.
   Rode na raiz: node nexus-v2/dev/checar-boas-vindas.js */

var fs = require("fs");
var path = require("path");
var Aba = require("async_hooks").AsyncLocalStorage;

var raiz = path.join(__dirname, "..");
var falhas = [];
var FRASE = "Uma missão de 30 dias, um pouco por dia. Só você, ou com alguém que você conhece.";
var SITE = "http://localhost:8099/nexus-v2/";

function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }
function quer(ok, msg) { if (!ok) falhas.push(msg); }

/* ---------- 1. Leitura ---------- */
var html = ler("index.html");
quer(html.split('<div class="urso-boas-vindas" id="urso-boas-vindas" aria-hidden="true"></div>').length === 2, "index.html: um lugar do urso, vazio e decorativo");
quer(ler("privacidade.html").split("se alguém já entrou neste aparelho (só um sim, que continua depois de sair),").length === 2, "a Privacidade cita a marca «já entrou» uma vez");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v124"') !== -1, "o cache não está em nexus-v2-v124");
quer(JSON.parse(ler("manifest.webmanifest")).start_url === "./", "o app instalado abre no mesmo endereço de sempre");

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var mutanteAtual = new Aba();
var navegador = null;

function servir(route, o) {
  var nome = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/nexus-v2\//, "") || "index.html";
  if (nome === o.sem) return route.fulfill({ status: 404, body: "" });
  var dados;
  try { dados = fs.readFileSync(path.join(raiz, nome)); } catch (erro) { return route.fulfill({ status: 404, body: "" }); }
  var m = o.mutante;
  if (m && m.arquivo === nome) {
    var texto = dados.toString("utf8");
    if (texto.indexOf(m.de) !== -1) m.aplicado = true;
    dados = Buffer.from(texto.replace(m.de, function () { return m.para; }), "utf8");
  }
  var responder = function () { return route.fulfill({ status: 200, contentType: TIPOS[path.extname(nome)] || "application/octet-stream", body: dados }).catch(function () {}); };
  /* login.js atrasado: a tela é pintada antes dele, e um piscar aparece. */
  if (nome === "login.js") return new Promise(function (r) { setTimeout(r, 250); }).then(responder);
  return responder();
}

var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
function api(route, o) {
  var caminho = new URL(route.request().url()).pathname;
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
  var corpo = {};
  var status = 200;
  if (/\/users\/(login|register)$/.test(caminho)) corpo = { token: "cartao-falso", user: { username: "Teste", email: "a@exemplo.com" } };
  else if (/\/users\/me$/.test(caminho)) {
    if (o.vencida) { status = 401; corpo = { error: "x", code: "session_ended" }; }
    else corpo = { user: { username: "Teste", email: "a@exemplo.com" } };
  } else if (/\/missions$/.test(caminho)) corpo = [];
  if (o.exclusao && /\/users\/me$/.test(caminho) && route.request().method() === "DELETE") { status = o.exclusao.status; corpo = o.exclusao.corpo; }
  return route.fulfill({ status: status, headers: CORS, contentType: "application/json", body: JSON.stringify(corpo) }).catch(function () {});
}

/* Anota, quadro a quadro, o que ficou à vista, e conta os gestos. */
function vigiar() {
  window.__viu = {};
  window.__gestos = [];
  window.__antes = null;
  document.addEventListener("animationstart", function (e) { if (/^u/.test(e.animationName)) window.__gestos.push(e.animationName); }, true);
  (function olhar() {
    ["vista-boas-vindas", "vista-entrar", "vista-cadastro", "vista-pedir-link", "vista-esqueci"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.getClientRects().length && getComputedStyle(el).visibility === "visible") {
        window.__viu[id] = true;
        if (window.__antes === null) window.__antes = typeof window.mostrarVista === "function" ? "depois do login.js" : id;
      }
    });
    requestAnimationFrame(olhar);
  })();
}

/* o: local, sessao, reduzido, largura, sem, vencida, bloqueado, semRede, semJs, espera */
async function abrir(pagina, o) {
  o = Object.assign({ mutante: mutanteAtual.getStore() }, o);
  var contexto = await navegador.newContext({
    viewport: { width: o.largura || 390, height: 844 }, serviceWorkers: "block", locale: "pt-BR",
    reducedMotion: o.reduzido ? "reduce" : "no-preference", javaScriptEnabled: !o.semJs
  });
  contexto.setDefaultTimeout(6000);
  contexto.setDefaultNavigationTimeout(30000);
  await contexto.route("**/*", function (route) {
    var url = route.request().url();
    if (url.indexOf("http://localhost:3000/") === 0) return api(route, o);
    if (url.indexOf(SITE) === 0) return servir(route, o);
    return route.abort();
  });
  await contexto.addInitScript(function (d) {
    if (d.bloqueado) {
      Object.defineProperty(window, "localStorage", { get: function () { throw new Error("bloqueado"); } });
      return;
    }
    if (sessionStorage.getItem("__ini")) return;
    sessionStorage.setItem("__ini", "1");
    Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
    Object.keys(d.sessao).forEach(function (k) { sessionStorage.setItem(k, d.sessao[k]); });
  }, { local: o.local || {}, sessao: o.sessao || {}, bloqueado: !!o.bloqueado });
  if (o.semRede) await contexto.addInitScript(function () { Object.defineProperty(navigator, "onLine", { get: function () { return false; } }); });
  await contexto.addInitScript(vigiar);
  var p = await contexto.newPage();
  var erros = [];
  p.on("pageerror", function (e) { erros.push(e.message); });
  await p.goto(SITE + pagina, { waitUntil: "load" });
  await p.waitForTimeout(o.espera || 150);
  return { p: p, contexto: contexto, erros: erros };
}
function tela() {
  var vista = Array.prototype.filter.call(document.querySelectorAll("section[id^=vista-]"), function (s) { return s.getClientRects().length; }).map(function (s) { return s.id; }).join();
  var caixa = document.getElementById("urso-boas-vindas");
  var marca = null;
  try { marca = localStorage.getItem("nexus_v2_ja_entrou"); } catch (erro) {}
  return {
    vista: vista, viu: Object.keys(window.__viu || {}).sort().join(), titulo: document.title,
    pagina: location.pathname.split("/").pop(), marca: marca,
    foco: document.activeElement ? document.activeElement.id : "",
    pose: caixa ? caixa.getAttribute("data-pose") : null, gestos: (window.__gestos || []).join(),
    mexe: !!caixa && caixa.classList.contains("urso-mexe")
  };
}
function hojeLocal() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

var CASOS = {};

CASOS.novo = async function () {
  var e = [];
  var t = await abrir("");
  var s = await t.p.evaluate(tela);
  if (s.vista !== "vista-boas-vindas" || s.viu !== "vista-boas-vindas" || s.titulo !== "Nexus" || t.erros.length) e.push("quem é novo vê só as boas-vindas, sem piscar Entrar " + JSON.stringify([s, t.erros]));
  var partes = await t.p.evaluate(function () {
    var v = document.getElementById("vista-boas-vindas");
    return {
      textos: Array.prototype.map.call(v.querySelectorAll("h1, p, a"), function (x) { return x.tagName + ":" + x.textContent.trim(); }).join("|"),
      focaveis: Array.prototype.filter.call(document.querySelectorAll("a[href], button, input"), function (x) { return x.getClientRects().length; }).map(function (x) { return x.id; }).join(),
      ajuda: document.getElementById("link-ajuda").getAttribute("href"),
      ajudaTopo: document.getElementById("link-ajuda").getBoundingClientRect().bottom <= v.getBoundingClientRect().top
    };
  });
  if (partes.textos !== "H1:Nexus|P:" + FRASE + "|A:Começar|A:Já tenho conta") e.push("textos das boas-vindas: " + partes.textos);
  if (partes.focaveis !== "link-ajuda,btn-comecar,btn-ja-tenho-conta" || partes.ajuda !== "crise.html" || !partes.ajudaTopo) e.push("a ajuda vem primeiro e no topo, depois os dois botões " + JSON.stringify(partes));
  if ((await t.p.evaluate(function () { return window.__antes; })) !== "vista-boas-vindas") e.push("as boas-vindas já estão na primeira pintura, antes do login.js");
  if (s.marca !== null) e.push("só visitar não grava a marca");
  await t.p.click("#btn-comecar"); await pausa(100);
  s = await t.p.evaluate(tela);
  if (s.vista !== "vista-cadastro" || s.foco !== "titulo-cadastro") e.push("«Começar» abre Criar conta " + JSON.stringify(s));
  await t.p.goBack();
  await t.p.waitForTimeout(100);
  s = await t.p.evaluate(tela);
  if (s.vista !== "vista-boas-vindas" || s.foco !== "titulo-boas-vindas") e.push("voltar devolve as boas-vindas " + JSON.stringify(s));
  await t.p.click("#btn-ja-tenho-conta"); await pausa(100);
  s = await t.p.evaluate(tela);
  if (s.vista !== "vista-entrar" || s.foco !== "titulo-entrar" || s.titulo !== "Entrar — Nexus") e.push("«Já tenho conta» abre Entrar " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

var NEGADOS = {
  "já entrou neste aparelho": { local: { nexus_v2_ja_entrou: "sim" } },
  "sessão, sem internet": { local: { nexus_v2_token: "cartao-falso" }, semRede: true },
  "#entrar": { pagina: "#entrar" },
  "#criar-conta": { pagina: "#criar-conta", vista: "vista-cadastro" },
  "#esqueci-a-senha": { pagina: "#esqueci-a-senha", vista: "vista-pedir-link" },
  "#usar-chave": { pagina: "#usar-chave", vista: "vista-esqueci" },
  "# desconhecido": { pagina: "#outra-coisa" },
  "convite aberto": { sessao: { nexus_v2_convite_pendente: "x" } },
  "link de confirmar": { sessao: { nexus_v2_confirmar_email: "x" } },
  "aviso de sessão": { sessao: { nexus_v2_aviso_login: "sessao_encerrada" } },
  "ajuda aberta nesta aba": { sessao: { nexus_v2_urso_parado: hojeLocal() } },
  "aparelho que não deixa ler": { bloqueado: true }
};
CASOS.negados = async function () {
  var e = [];
  await Promise.all(Object.keys(NEGADOS).map(async function (nome) {
    var n = NEGADOS[nome];
    var t = await abrir(n.pagina || "", n);
    var s = await t.p.evaluate(tela);
    /* A vista de Entrar aberta por # é escolhida pelo login.js, como antes. */
    if (s.vista !== (n.vista || "vista-entrar") || /boas-vindas/.test(s.viu) || t.erros.length) e.push(nome + ": as boas-vindas não aparecem nem piscam " + JSON.stringify([s, t.erros]));
    await t.contexto.close();
  }));
  var semJs = await abrir("", { semJs: true });
  if (await semJs.p.locator("#vista-boas-vindas").isVisible() || !(await semJs.p.locator("#vista-entrar").isVisible())) e.push("sem JavaScript: Entrar com o aviso, como antes");
  await semJs.contexto.close();
  return e;
};

CASOS.marca = async function () {
  var e = [];
  /* Sessão que já existia: nada pisca, segue para dentro e a marca nasce. */
  var t = await abrir("", { local: { nexus_v2_token: "cartao-falso" } });
  var viu = await t.p.evaluate(function () { return Object.keys(window.__viu).join(); }).catch(function () { return ""; });
  await t.p.waitForURL(/onboarding\.html/).catch(function () {});
  var s = await t.p.evaluate(tela);
  if (/boas-vindas/.test(viu) || s.pagina !== "onboarding.html" || s.marca !== "sim") e.push("com sessão, segue direto e grava a marca " + JSON.stringify([viu, s]));
  await t.contexto.close();
  /* Sessão vencida: a marca fica e a entrada abre com o aviso. */
  t = await abrir("", { local: { nexus_v2_token: "cartao-falso" }, vencida: true, espera: 900 });
  s = await t.p.evaluate(tela);
  var aviso = await t.p.locator("#alerta-entrar").textContent();
  if (s.vista !== "vista-entrar" || /boas-vindas/.test(s.viu) || s.marca !== "sim" || !/Sessão encerrada/.test(aviso)) e.push("sessão vencida: Entrar com o aviso " + JSON.stringify([s, aviso]));
  await t.contexto.close();
  /* Entrar de verdade; depois sair: a marca é só «sim» e fica. */
  t = await abrir("");
  await t.p.click("#btn-ja-tenho-conta"); await pausa(100);
  await t.p.fill("#entrar-email", "a@exemplo.com");
  await t.p.fill("#entrar-senha", ["caderno", "azul"].join("-"));
  /* Só o login: a marca tem de estar gravada antes de qualquer outra página. */
  await t.p.evaluate(function () {
    var original = window.seguirDepoisDaSessao;
    window.seguirDepoisDaSessao = function () { window.__marca = localStorage.getItem("nexus_v2_ja_entrou"); return original.apply(null, arguments).then(function (r) { return r; }); };
    var guardar = window.nexusGarantirAvisos;
    window.nexusGarantirAvisos = function () { sessionStorage.setItem("__marca", String(localStorage.getItem("nexus_v2_ja_entrou"))); return guardar.apply(null, arguments); };
  });
  await t.p.click("#btn-entrar");
  await t.p.waitForURL(/onboarding\.html/).catch(function () {});
  s = await t.p.evaluate(tela);
  var noLogin = await t.p.evaluate(function () { return sessionStorage.getItem("__marca"); });
  if (s.pagina !== "onboarding.html" || s.marca !== "sim" || noLogin !== "sim") e.push("o login grava a marca, só «sim» " + JSON.stringify([s, noLogin]));
  await t.p.evaluate(function () { return nexusSairDaConta(); });
  await t.p.goto(SITE, { waitUntil: "load" });
  await t.p.waitForTimeout(150);
  s = await t.p.evaluate(tela);
  if (s.vista !== "vista-entrar" || /boas-vindas/.test(s.viu) || s.marca !== "sim") e.push("depois de sair, abre em Entrar " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

/* Sair não deixa nada da conta: muitas combinações de chaves, nos dois
   armazenamentos, porque a ordem delas muda a cada remoção. */
CASOS.limpeza = async function () {
  var e = [];
  var t = await abrir("#entrar");
  var sobras = await t.p.evaluate(function () {
    var nomes = ["token", "user", "forma", "missao", "fuso_conta", "escolha", "hoje", "titulo", "a1", "a2", "a3", "a4"];
    var ruins = [];
    [localStorage, sessionStorage].forEach(function (lugar) {
      var fica = lugar === localStorage ? ["nexus_v2_ja_entrou", "nexus_v2_tema"] : ["nexus_v2_urso_parado"];
      for (var n = 1; n < 1200; n += 1) {
        lugar.clear();
        nomes.forEach(function (nome, k) { if (n * 7 & (1 << k)) lugar.setItem("nexus_v2_" + nome, "1"); });
        fica.forEach(function (chave) { lugar.setItem(chave, "x"); });
        nexusLimparSessao();
        if (Object.keys(lugar).sort().join() !== fica.join()) ruins.push(Object.keys(lugar).join());
      }
    });
    return [ruins.length, ruins[0]];
  });
  if (sobras[0]) e.push("sair apaga tudo da conta e deixa só o que é do aparelho " + JSON.stringify(sobras));
  await t.contexto.close();
  return e;
};

/* Excluir a conta: nada do Nexus fica, nem do app antigo (nexus_token,
   nexus_user...). Recusada, não apaga nada. O que não é do Nexus não é tocado. */
CASOS.exclusao = async function () {
  var e = [];
  var CONTA = { nexus_v2_token: "cartao-falso", nexus_v2_user: "a", nexus_v2_hoje: "a", nexus_v2_tema: "escuro", nexus_token: "a", nexus_user: "a", nexus_suggest_7: "a", outra_coisa: "a" };
  /* A rolagem é só um número da página, gravado de novo ao sair dela. */
  function guardado() { return Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(function (k) { return k !== "__ini" && k.indexOf("nexus_v2_rolagem_") !== 0; }).sort().join(); }
  async function excluir(resposta) {
    var t = await abrir("meus-dados.html", { local: CONTA, sessao: { nexus_v2_escolha_nota: "yes", nexus_velho: "a" }, exclusao: resposta });
    await t.p.click("#btn-excluir");
    await t.p.fill("#senha-excluir", ["caderno", "azul"].join("-"));
    var antes = await t.p.evaluate(guardado);
    await t.p.click("#btn-confirmar-excluir");
    return { t: t, antes: antes };
  }
  var a = await excluir({ status: 200, corpo: { deleted: true } });
  await a.t.p.waitForURL(/conta-excluida\.html/).catch(function () {});
  var ficou = await a.t.p.evaluate(guardado);
  if (!/conta-excluida\.html/.test(a.t.p.url()) || ficou !== "outra_coisa") e.push("conta excluída: nada do Nexus fica no aparelho " + JSON.stringify([a.t.p.url(), ficou]));
  await a.t.contexto.close();
  a = await excluir({ status: 401, corpo: { error: "x", code: "wrong_password" } });
  await pausa(300);
  ficou = await a.t.p.evaluate(guardado);
  if (!/meus-dados\.html/.test(a.t.p.url()) || ficou !== a.antes || ficou.indexOf("nexus_v2_token") === -1) e.push("exclusão recusada: nada é apagado " + JSON.stringify([a.t.p.url(), a.antes, ficou]));
  var sobras = await a.t.p.evaluate(function () {
    var nomes = ["nexus_v2_token", "nexus_v2_user", "nexus_v2_hoje", "nexus_v2_missao", "nexus_v2_cantinho", "nexus_v2_forma", "nexus_token", "nexus_user", "nexus_suggest_7", "nexus_day10_community_7", "zukka_orders", "outra_coisa"];
    var ruins = [];
    [localStorage, sessionStorage].forEach(function (lugar) {
      for (var n = 1; n < 1200; n += 1) {
        lugar.clear();
        var fica = [];
        nomes.forEach(function (nome, k) {
          if (!(n * 7 & (1 << k))) return;
          lugar.setItem(nome, "1");
          if (k > 9) fica.push(nome);
        });
        limparAparelho();
        if (Object.keys(lugar).sort().join() !== fica.sort().join()) ruins.push(Object.keys(lugar).join());
      }
    });
    return [ruins.length, ruins[0]];
  });
  if (sobras[0]) e.push("excluir apaga tudo do Nexus, em qualquer combinação de chaves " + JSON.stringify(sobras));
  await a.t.contexto.close();
  return e;
};

CASOS.links = async function () {
  var e = [];
  await Promise.all([["nova-senha.html", "#link-entrar"], ["confirmar-email.html", "#link-entrar"], ["confirmar-email.html", "#link-sem-token"]].map(async function (par) {
    var t = await abrir(par[0]);
    var destino = await t.p.locator(par[1]).getAttribute("href");
    await t.p.goto(SITE + destino, { waitUntil: "load" });
    await t.p.waitForTimeout(100);
    var s = await t.p.evaluate(tela);
    if (s.vista !== "vista-entrar" || /boas-vindas/.test(s.viu)) e.push(par.join(" ") + ": leva direto a Entrar (" + destino + ") " + JSON.stringify(s));
    await t.contexto.close();
  }));
  return e;
};

CASOS.urso = async function () {
  var e = [];
  var t = await abrir("", { espera: 2900 });
  var s = await t.p.evaluate(tela);
  if (s.pose !== "acenando" || s.gestos.split(",").length !== 2 || s.mexe) e.push("o urso acena uma vez e para " + JSON.stringify(s));
  await t.p.click("#btn-comecar"); await pausa(100);
  await t.p.goBack();
  await t.p.waitForTimeout(500);
  var s2 = await t.p.evaluate(tela);
  if (s2.vista !== "vista-boas-vindas" || s2.gestos !== s.gestos) e.push("voltar não repete o aceno " + JSON.stringify(s2));
  await t.contexto.close();
  var parados = { "movimento reduzido": { reduzido: true }, "Animações desligadas": { local: { nexus_v2_animacoes: "nao" } }, "já acenou hoje": { local: { nexus_v2_urso_acenou: hojeLocal() } } };
  await Promise.all(Object.keys(parados).map(async function (nome) {
    var x = await abrir("", Object.assign({ espera: 600 }, parados[nome]));
    var r = await x.p.evaluate(tela);
    if (r.vista !== "vista-boas-vindas" || r.pose !== "acenando" || r.gestos || r.mexe) e.push(nome + ": o urso fica à vista e parado " + JSON.stringify(r));
    await x.contexto.close();
  }));
  var sem = await abrir("", { sem: "urso.js" });
  await sem.p.click("#btn-ja-tenho-conta"); await pausa(100);
  var f = await sem.p.evaluate(tela);
  if (f.vista !== "vista-entrar" || sem.erros.length) e.push("sem urso.js a tela funciona " + JSON.stringify([f, sem.erros]));
  await sem.contexto.close();
  return e;
};

CASOS.ajuda = async function () {
  var e = [];
  var q = await abrir("", { sem: "login.js" });
  if (!(await q.p.locator("#link-ajuda").isVisible())) e.push("sem o login.js a ajuda continua à vista");
  await q.contexto.close();
  var t = await abrir("");
  await t.p.click("#link-ajuda");
  await t.p.waitForURL(/crise\.html/).catch(function () {});
  await t.p.waitForTimeout(150);
  await t.p.goBack({ waitUntil: "load" });
  await t.p.waitForTimeout(400);
  var s = await t.p.evaluate(tela);
  if (s.vista !== "vista-entrar") e.push("na volta da ajuda, abre em Entrar " + JSON.stringify(s));
  await t.contexto.close();
  /* A página devolvida da memória do navegador, com a ajuda aberta no meio. */
  t = await abrir("");
  var memoria = await t.p.evaluate(function () {
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    var saiu = !document.getElementById("vista-boas-vindas").getClientRects().length;
    sessionStorage.setItem("nexus_v2_urso_parado", "2026-12-23");
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    return saiu;
  });
  s = await t.p.evaluate(tela);
  if (!memoria || s.vista !== "vista-entrar") e.push("devolvida da memória depois da ajuda: Entrar " + JSON.stringify([memoria, s]));
  await t.p.evaluate(function () {
    sessionStorage.removeItem("nexus_v2_urso_parado");
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  s = await t.p.evaluate(tela);
  if (s.vista !== "vista-boas-vindas") e.push("devolvida da memória sem nada novo: as boas-vindas ficam " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

CASOS.estreito = async function () {
  var e = [];
  await Promise.all([390, 320, 195, 160].map(async function (largura) {
    var t = await abrir("", { largura: largura });
    var r = await t.p.evaluate(function () {
      var urso = document.getElementById("urso-boas-vindas").getBoundingClientRect();
      var svg = document.querySelector("#urso-boas-vindas svg").getBoundingClientRect();
      var h1 = document.getElementById("titulo-boas-vindas");
      return {
        lado: document.documentElement.scrollWidth > window.innerWidth,
        alvos: ["link-ajuda", "btn-comecar", "btn-ja-tenho-conta"].every(function (id) { var b = document.getElementById(id).getBoundingClientRect(); return b.height >= 44 && b.right <= window.innerWidth; }),
        linhas: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)),
        pulo: Math.abs(urso.height - svg.height)
      };
    });
    if (r.lado || !r.alvos || r.linhas !== 1 || r.pulo > 1) e.push(largura + " px: cabe, com alvos de 44 px, «Nexus» numa linha e o lugar do urso guardado " + JSON.stringify(r));
    await t.contexto.close();
  }));
  return e;
};

var MUTANTES = [
  { nome: "aparece com sessão", caso: "negados", arquivo: "index.html", de: 'localStorage.getItem("nexus_v2_token") || localStorage.getItem("nexus_v2_ja_entrou")', para: 'localStorage.getItem("nexus_v2_ja_entrou")' },
  { nome: "ignora a marca", caso: "negados", arquivo: "index.html", de: ' || localStorage.getItem("nexus_v2_ja_entrou")', para: "" },
  { nome: "ignora o #", caso: "negados", arquivo: "index.html", de: "if (location.hash) return false;", para: "" },
  { nome: "ignora o convite", caso: "negados", arquivo: "index.html", de: '"nexus_v2_convite_pendente", ', para: "" },
  { nome: "ignora o link de confirmar", caso: "negados", arquivo: "index.html", de: '"nexus_v2_confirmar_email", ', para: "" },
  { nome: "ignora o aviso de sessão", caso: "negados", arquivo: "index.html", de: '"nexus_v2_aviso_login", ', para: "" },
  { nome: "ignora a ajuda", caso: "ajuda", arquivo: "index.html", de: ', "nexus_v2_urso_parado"]', para: "]" },
  { nome: "aparece quando não dá para ler", caso: "negados", arquivo: "index.html", de: "          return !!sessionStorage.getItem(chave);\n        });\n      } catch (erro) {\n        return false;", para: "          return !!sessionStorage.getItem(chave);\n        });\n      } catch (erro) {\n        return true;" },
  { nome: "Entrar pisca antes", caso: "novo", arquivo: "index.html", de: 'if (window.nexusCabeBoasVindas()) document', para: "if (false) document" },
  { nome: "tela vazia até o login.js", caso: "novo", arquivo: "login.css", de: "display: flex !important;", para: "display: flex;" },
  { nome: "boas-vindas piscam para quem já entrou", caso: "negados", arquivo: "index.html", de: 'if (window.nexusCabeBoasVindas()) document', para: "if (true) document" },
  { nome: "a marca some ao sair", caso: "marca", arquivo: "api.js", de: ' && chave !== "nexus_v2_ja_entrou"', para: "" },
  { nome: "sair deixa chave para trás", caso: "limpeza", arquivo: "api.js", de: "    for (var i = 0; i < localStorage.length; i += 1) chaves.push(localStorage.key(i));\n    chaves.forEach(function (chave) {", para: "    for (var i = localStorage.length - 1; i >= 0; i -= 1) chaves.push(i);\n    chaves.forEach(function (n) { var chave = localStorage.key(n);" },
  { nome: "sair deixa chave da aba para trás", caso: "limpeza", arquivo: "api.js", de: "    for (var j = 0; j < sessionStorage.length; j += 1) chavesDaAba.push(sessionStorage.key(j));\n    chavesDaAba.forEach(function (chaveSessao) {", para: "    for (var j = sessionStorage.length - 1; j >= 0; j -= 1) chavesDaAba.push(j);\n    chavesDaAba.forEach(function (n) { var chaveSessao = sessionStorage.key(n);" },
  { nome: "excluir deixa chave para trás", caso: "exclusao", arquivo: "meus-dados.js", de: "      for (var i = 0; i < area.length; i += 1) chaves.push(area.key(i));\n      chaves.forEach(function (chave) {", para: "      for (var i = area.length - 1; i >= 0; i -= 1) chaves.push(i);\n      chaves.forEach(function (n) { var chave = area.key(n);" },
  { nome: "excluir deixa o app antigo", caso: "exclusao", arquivo: "meus-dados.js", de: 'chave.indexOf("nexus_") === 0', para: 'chave.indexOf("nexus_v2_") === 0' },
  { nome: "excluir apaga o que não é do Nexus", caso: "exclusao", arquivo: "meus-dados.js", de: 'chave && chave.indexOf("nexus_") === 0', para: "chave" },
  { nome: "exclusão recusada apaga o aparelho", caso: "exclusao", arquivo: "meus-dados.js", de: "  if (resultado.ok && resultado.dados && resultado.dados.deleted === true) {", para: "  limparAparelho();\n  if (resultado.ok && resultado.dados && resultado.dados.deleted === true) {" },
  { nome: "a marca leva dado da conta", caso: "marca", arquivo: "api.js", de: 'localStorage.setItem("nexus_v2_ja_entrou", "sim")', para: 'localStorage.setItem("nexus_v2_ja_entrou", localStorage.getItem("nexus_v2_user") || "x")' },
  { nome: "a marca nasce sem sessão", caso: "novo", arquivo: "api.js", de: 'if (localStorage.getItem("nexus_v2_token")) localStorage.setItem("nexus_v2_ja_entrou"', para: 'localStorage.setItem("nexus_v2_ja_entrou"' },
  { nome: "o login não grava a marca", caso: "marca", arquivo: "login.js", de: "    nexusMarcarJaEntrou();\n", para: "" },
  { nome: "a sessão antiga não grava a marca", caso: "marca", arquivo: "api.js", de: "\nnexusMarcarJaEntrou();\n", para: "\n" },
  { nome: "senha trocada cai nas boas-vindas", caso: "links", arquivo: "nova-senha.js", de: ' + b + "#entrar"', para: " + b" },
  { nome: "sem token cai nas boas-vindas", caso: "links", arquivo: "confirmar-email.js", de: ': "index.html" + b + "#entrar"', para: ': "index.html" + b' },
  { nome: "o urso não acena", caso: "urso", arquivo: "login.js", de: "window.NexusUrso.mexer(caixa)", para: "void 0" },
  { nome: "o urso acena de novo na volta", caso: "urso", arquivo: "login.js", de: "!caixa.firstElementChild && ", para: "(caixa.removeAttribute(\"data-mexeu\"), true) && " },
  { nome: "acena mesmo já tendo acenado hoje", caso: "urso", arquivo: "login.js", de: "if (!nexusUrsoJaAcenou()) ", para: "" },
  { nome: "exige o urso.js", caso: "urso", arquivo: "login.js", de: "window.NexusUrso.mexer(caixa);\n  } catch (erro) {}", para: "window.NexusUrso.mexer(caixa);\n  } finally {}" },
  { nome: "volta da memória com as boas-vindas", caso: "ajuda", arquivo: "login.js", de: "if (evento.persisted && !location.hash) mostrarVista(vistaDoEndereco(), false);", para: 'if (evento.persisted) mostrarVista("boas-vindas", false);' },
  { nome: "a ajuda some da tela", caso: "novo", arquivo: "index.html", de: 'class="btn btn-texto link-ajuda-topo" id="link-ajuda"', para: 'hidden class="btn btn-texto" id="link-ajuda"' },
  { nome: "«Começar» abre Entrar", caso: "novo", arquivo: "index.html", de: 'id="btn-comecar" href="#criar-conta"', para: 'id="btn-comecar" href="#entrar"' },
  { nome: "«Nexus» quebra a 200%", caso: "estreito", arquivo: "base.css", de: "    --margem-tela: var(--space-3);", para: "    --margem-tela: 40px;" }
];

async function rodar(nome) {
  try { return await CASOS[nome](); } catch (erro) { return [nome + ": " + erro.message.split("\n")[0]]; }
}
/* Em lotes de 5, cada mutante no seu contexto. */
async function rodarMutantes() {
  var fila = MUTANTES.slice();
  async function braco() {
    while (fila.length) {
      var m = fila.shift();
      var erros = await mutanteAtual.run(m, function () { return rodar(m.caso); });
      if (!m.aplicado) falhas.push("mutante «" + m.nome + "»: trecho não achado em " + m.arquivo);
      else if (!erros.length) falhas.push("mutante «" + m.nome + "» passou");
      else if (process.env.NEXUS_DETALHE) console.log(m.nome + " -> " + erros[0].slice(0, 200));
    }
  }
  await Promise.all([1, 2, 3, 4, 5].map(braco));
}

(async function () {
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].some(function (n) { try { chromium = require(n).chromium; return true; } catch (e) { return false; } });
  if (!chromium) throw new Error("Playwright não encontrado");
  navegador = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    (await Promise.all(Object.keys(CASOS).map(rodar))).forEach(function (l) { falhas = falhas.concat(l); });
    if (!falhas.length) await rodarMutantes();
  } finally {
    await navegador.close();
  }
})().catch(function (erro) { falhas.push("navegador: " + erro.message); }).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: boas-vindas só para quem nunca entrou neste aparelho, sem piscar; marca só «sim»; urso acena uma vez; ajuda no topo; " + MUTANTES.length + " mutantes reprovados");
});
