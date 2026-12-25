/* Cantinho do urso (spec da Clara, 23/12; contrato no PR 98 do servidor).
   1. Leitura: textos da spec, traço das peças igual ao desenho que o Isaac viu,
      Privacidade com o texto da spec e sem versão nova, sw.js com o cache novo.
   2. Navegador (mock local):
      - abrir: ordem, saldo, grupos, nomes acessíveis, botões de 44 px, as 5 formas à vista;
      - experimentar: nenhum pedido e nada gravado; «Faltam 2 moedas.» sem botão;
        «Parar» volta atrás; a forma aparece em 5 quadrados;
      - trocar: foco em Cancelar; Cancelar e Esc não mandam nada; toque duplo manda
        um pedido só; depois coloca sozinho, num segundo pedido;
      - trocado sem colocar, lugar cheio, 503, erro e resposta perdida;
      - colocar e tirar; servidor antigo; sem internet; erro sem urso;
      - sair, trocar de conta e resposta atrasada não deixam a cópia no aparelho;
      - crise, erro, login e telas proibidas sem peça; 320 px e 200%.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-cantinho.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var crypto = require("crypto");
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
var caixa = { window: {} };
vm.runInNewContext(ler("moedas-textos.js"), caixa);
var TM = caixa.window.NexusMoedas.TEXTOS;
var SPEC = {
  titulo: "Cantinho do urso", noUrso: "No urso", noChao: "No chão", formaDosDias: "Forma dos dias",
  linha: "Cantinho do urso · {n} moedas", saldo: "Você tem {n} moedas.", saldoUma: "Você tem 1 moeda.",
  regra: "Cada dia registrado vale 1 moeda, mesmo quando não saiu como o combinado.", gratisMudar: "Colocar e tirar é grátis.",
  experimentar: "Experimentar", colocar: "Colocar", tirar: "Tirar", usar: "Usar", parar: "Parar",
  provando: "Só uma prova: {item}. Nada foi trocado.", trocarPor: "Trocar por {n} moedas", faltam: "Faltam {n} moedas.",
  trocar: "Trocar", cancelar: "Cancelar", trocadoSemColocar: "Trocado. Não deu para colocar agora.",
  chaoCheio: "Os dois lugares do chão estão ocupados. Tire um para colocar este.", lugarCheio: "Tire o que está aí para colocar este.",
  abrindo: "Abrindo o cantinho…", erroAbrir: "Não deu para abrir agora.", tentar: "Tentar de novo",
  erroTrocar: "Não deu para trocar agora. Confira seu saldo e tente de novo.",
  semRede: "Sem internet. Para mudar o cantinho, conecte e tente de novo.",
  indisponivel: "Isso ainda não está disponível. Suas moedas estão guardadas."
};
Object.keys(SPEC).forEach(function (k) { quer(TM[k] === SPEC[k], "frase da spec mudou: " + k); });

/* O traço: os SVGs finais da Eco (marketing/urso-app/cantinho). */
var fonte = ler("urso.js");
var caixaUrso = { window: {} };
vm.runInNewContext(fonte.replace("window.NexusUrso = {", "window.PECAS = PECAS; window.NexusUrso = {"), caixaUrso);
var PECAS = caixaUrso.window.PECAS;
var TRACO = {
  "gorro.frente": "6e75d3d7d9df39db26b1f1735d1a42a2afb55f44e0ce23b39a43b55a5dc5cbfe", "gorro.dormindo": "0d617e7e2a5ce891ebc0868fbb1101be5c4b8e156ec6e5fe202fd4db31f036c3", "cachecol.frente": "f188f6a4be1302cbfb1d3599326c978a8825c3130137745bfc0618657d892da3",
  "cachecol.dormindo": "2cc1213ff29bc86d1a3b2ce2bd95f5ee41d95c231c14338d10c7b2eed2028f9e", "caneca.chao": "2c680e48835f52c4fcf22791a32ced357c183a0f5b06bd3717322d607fc6ffce", "vaso.chao": "dd6d525b3ad38d7694a72c82944e40caca57c6017517f03e3843aea2c1fd9217"
};
Object.keys(TRACO).forEach(function (k) {
  var p = k.split(".");
  quer(crypto.createHash("sha256").update(PECAS[p[0]][p[1]]).digest("hex") === TRACO[k], k + ": o traço não é o desenho que o Isaac viu");
});

var priv = ler("privacidade.html");
["Moedas e Cantinho: um registro por dia com registro (a data e a hora, nunca o motivo; “passei do limite” paga igual), os itens e formas que você trocou e os que estão em uso. Uma cópia do que está em uso fica neste aparelho",
  "Só você vê; nada vai para ranking, parceiro, rival ou comunidade. Sai quando você exclui a conta",
  "a forma da trilha e os itens do Cantinho que você usa, que saem quando você sai da conta"].forEach(function (f) {
  quer(priv.split(f).length === 2, "Privacidade sem o texto do Cantinho: " + f.slice(0, 50));
});
quer(/VERSAO_PRIVACIDADE = "beta-4"/.test(ler("legal-textos.js")), "a versão da política não pode mudar");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v117"') !== -1, "o cache não está em nexus-v2-v117");
quer(!/@keyframes|animation|transition/.test(ler("moedas.css")), "Cantinho: sem animação própria");
quer(!/innerHTML/.test(ler("moedas.js")), "Cantinho: sem innerHTML");
/* As telas proibidas não carregam o urso nem leem a cópia. */
["crise.html", "privacidade.html", "termos.html", "excluir-conta.html", "conta-excluida.html", "meus-dados.html", "offline.html", "equipe.html", "conversa.html"].forEach(function (n) {
  quer(!/urso\.js|moedas\.js/.test(ler(n)), n + ": não pode ter o urso nem as peças");
});
/* As boas-vindas (index.html) têm o urso, mas não as peças. */
quer(!/moedas\.js/.test(ler("index.html")), "index.html: não pode ter as peças");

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

/* Cada caso usa uma conta nova: o prefixo diz o saldo e os itens (preparar). */
var conta = 0;
async function contaCom(saldo, itens) {
  conta += 1;
  var email = "cantinho-" + conta + "@exemplo.com";
  var r = await pedir("POST", "/api/dev/cantinho", { email: email, saldo: saldo, itens: itens || [] });
  if (r.status !== 200) throw new Error("preparo da conta de teste falhou");
  return email;
}

var navegador = null;
/* o: email, escuro, largura, altura, escala, local, mutante, sem, rotas, reduzido */
async function abrir(pagina, o) {
  o = o || {};
  var s = o.email ? await login(o.email) : null;
  var ctx = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, deviceScaleFactor: o.escala || 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: o.escuro ? "dark" : "light", reducedMotion: o.reduzido ? "reduce" : "no-preference" });
  await ctx.addInitScript(function (d) {
    try {
      if (d.token && !sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", d.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(d.user || {}));
        Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
    window.__gestos = [];
    document.addEventListener("animationstart", function (e) { if (/^u[adchks]-/.test(e.animationName)) window.__gestos.push(e.animationName); }, true);
  }, Object.assign({}, s || {}, { local: o.local || {} }));
  var t = { ctx: ctx, erros: [], pedidos: [] };
  if (o.mutante) await ctx.route(new RegExp("/nexus-v2/" + o.mutante.arquivo.replace(/\./g, "\\.") + "(\\?|$)"), async function (route) {
    var r = await route.fetch().catch(function () { return null; });
    if (!r) return route.abort().catch(function () {});
    var texto = (await r.text()).replace(/\r\n/g, "\n");
    if (texto.indexOf(o.mutante.de) !== -1) o.mutante.usado = true;
    await route.fulfill({ response: r, body: texto.replace(o.mutante.de, function () { return o.mutante.para; }) }).catch(function () {});
  });
  if (o.sem) await ctx.route("**/nexus-v2/" + o.sem, function (route) { return route.fulfill({ status: 404, body: "" }); });
  await ctx.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    var linha = route.request().method() + " " + url.replace(/^.*?(\/api\/[^?]*).*$/, "$1");
    if (/\/api\/coins/.test(linha)) t.pedidos.push(linha + (route.request().postData() ? " " + route.request().postData() : ""));
    var regras = o.rotas || [];
    for (var i = 0; i < regras.length; i++) if (regras[i][0].test(linha)) return regras[i][1](route);
    try { await route.fulfill({ response: await route.fetch({ url: url }) }); } catch (e) { await route.abort().catch(function () {}); }
  });
  ctx.setDefaultTimeout(5000);
  t.p = await ctx.newPage();
  t.p.on("pageerror", function (e) { t.erros.push(e.message); });
  t.ir = async function (pg) {
    await t.p.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pg + (pg.indexOf("?") === -1 ? "?" : "&") + "tema=" + (o.escuro ? "escuro" : "claro"), { waitUntil: "load" });
    await t.p.waitForFunction(function () { return !document.querySelector("#vista-carregando:not([hidden])"); });
    await t.p.waitForTimeout(150);
  };
  await t.ir(pagina);
  t.ver = function () { return t.p.evaluate(tela); };
  t.livre = async function () {
    await t.p.waitForFunction(function () { return !document.querySelector("[aria-busy=true]"); });
    await t.p.waitForTimeout(120);
  };
  return t;
}
function tela() {
  function ve(el) { return !!(el && el.getClientRects().length); }
  function txt(id) { var el = document.getElementById(id); return ve(el) ? el.textContent.trim() : ""; }
  var cena = document.getElementById("cena");
  var foco = document.activeElement;
  var linhas = {};
  document.querySelectorAll(".forma").forEach(function (li) {
    if (!ve(li)) return;
    var b = li.querySelector("button");
    var n = b && b.getBoundingClientRect();
    linhas[li.dataset.item || li.dataset.forma] = {
      nome: li.querySelector(".forma-nome").textContent, preco: (li.querySelector(".forma-preco") || {}).textContent || "",
      acao: b ? b.textContent.trim() : (li.querySelector(".forma-estado") || {}).textContent, rotulo: b ? b.getAttribute("aria-label") : "",
      alto: b ? Math.round(n.height) : 0, largo: b ? Math.round(n.width) : 0, linhaLarga: Math.round(li.getBoundingClientRect().width), desligado: !!b && b.disabled
    };
  });
  var d = document.getElementById("dialogo-trocar");
  return {
    vista: (document.querySelector("main .vista:not([hidden])") || {}).id || "",
    cena: ve(cena) ? cena.getAttribute("aria-label") : "", papel: cena ? cena.getAttribute("role") : "",
    urso: ve(document.getElementById("urso-moedas")) ? document.getElementById("urso-moedas").offsetWidth : 0,
    pecas: ve(cena) ? Array.prototype.map.call(cena.querySelectorAll("[data-peca]"), function (x) { return x.getAttribute("data-peca"); }).concat(cena.querySelector("#cena-esquerda svg") ? "vaso" : [], cena.querySelector("#cena-direita svg") ? "caneca" : []).sort().join() : "",
    saldo: txt("saldo"), regra: txt("regra"), linhas: linhas, ordem: Object.keys(linhas).join(),
    grupos: Array.prototype.filter.call(document.querySelectorAll(".grupo"), ve).map(function (g) { return g.querySelector("h2").textContent; }).join(),
    prova: txt("prova-texto"), falta: txt("prova-falta"), provaTrocar: txt("btn-prova-trocar"), quadrados: document.querySelectorAll("#prova-amostra i").length,
    dialogo: d && d.open ? txt("trocar-titulo") : "", erroDialogo: txt("alerta-dialogo"), alerta: txt("alerta-troca"), erroAbrir: txt("alerta-abrir"),
    tentar: ve(document.getElementById("btn-tentar")),
    foco: foco ? foco.id || foco.getAttribute("aria-label") || foco.className : "", dito: (document.getElementById("cena-aviso") || {}).textContent,
    copia: localStorage.getItem("nexus_v2_cantinho"), forma: localStorage.getItem("nexus_v2_forma"),
    gestos: window.__gestos.join(), sai: document.documentElement.scrollWidth > window.innerWidth + 1
  };
}
async function print(t, nome, inteira) {
  if (!PASTA_PRINTS) return;
  await t.p.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png"), fullPage: inteira === true });
}
function so(t, de) { return t.pedidos.filter(function (x) { return de.test(x); }); }
var POSTS = /^POST /;
function json(status, corpo) {
  return function (route) { return route.fulfill({ status: status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(corpo) }); };
}
async function experimentar(t, sel) { await t.p.click(".forma[data-" + sel + "] .btn-experimentar"); await t.p.waitForTimeout(60); }
async function confirmar(t) {
  await t.p.click("#btn-prova-trocar");
  await t.p.click("#btn-confirmar-troca");
  await t.livre();
}

var CASOS = {};
CASOS.abrir = async function (m) {
  var e = [];
  var t = await abrir("moedas.html", { email: await contaCom(12, ["caneca"]), mutante: m });
  var s = await t.ver();
  if (s.vista !== "vista-moedas" || s.saldo !== "Você tem 12 moedas." || s.regra !== SPEC.regra) e.push("abrir: saldo e regra (" + JSON.stringify([s.vista, s.saldo]) + ")");
  if (s.cena !== "Urso com caneca." || s.papel !== "img" || s.pecas !== "caneca" || s.gestos) e.push("abrir: a cena com o que está em uso (" + s.cena + ", " + s.pecas + ")");
  if (s.grupos !== "No urso,No chão,Forma dos dias" || s.ordem !== "gorro,cachecol,caneca,vaso,padrao,bolinha,folha,arco,costura") e.push("abrir: grupos e ordem (" + s.grupos + " | " + s.ordem + ")");
  var l = s.linhas;
  if (l.gorro.acao !== "Experimentar" || l.gorro.preco !== "14 moedas" || l.gorro.rotulo !== "Experimentar gorro" || l.caneca.rotulo !== "Tirar caneca" || l.vaso.nome !== "Planta" || l.padrao.acao !== "Em uso" || l.bolinha.rotulo !== "Experimentar forma Bolinha") e.push("abrir: um botão por linha, com o item no nome (" + JSON.stringify(l) + ")");
  if (Object.keys(l).some(function (k) { return l[k].alto && l[k].alto < 44; })) e.push("abrir: botões de 44 px");
  if (!l.costura || l.costura.preco !== "9 moedas" || l.costura.rotulo !== "Experimentar forma Costura" || await t.p.locator("#grupo-formas button").filter({ hasText: "Ver tudo" }).count()) e.push("abrir: as 5 formas à vista, sem «Ver tudo»");
  if (s.copia !== '["caneca"]') e.push("abrir: a cópia do aparelho tem só o que está em uso (" + s.copia + ")");
  var acima = await t.p.evaluate(function () { return ["link-ajuda", "voltar", "titulo", "cena", "saldo", "regra", "grupo-urso"].map(function (id) { return document.getElementById(id).getBoundingClientRect().top; }); });
  if (acima.some(function (y, i) { return i && y <= acima[i - 1]; })) e.push("abrir: a ajuda vem primeiro e a ordem é a da spec");
  if (t.erros.length) e.push("abrir: erro de script " + t.erros[0]);
  await t.ctx.close();
  var um = await abrir("moedas.html", { email: await contaCom(1), mutante: m });
  s = await um.ver();
  if (s.saldo !== "Você tem 1 moeda." || s.cena !== "Urso.") e.push("abrir com 1 moeda (" + s.saldo + ", " + s.cena + ")");
  await um.ctx.close();
  return e;
};

CASOS.provar = async function (m) {
  var e = [];
  var t = await abrir("moedas.html", { email: await contaCom(12, ["caneca"]), mutante: m });
  var antes = t.pedidos.length;
  var guardado = await t.p.evaluate(function () { return JSON.stringify([localStorage, sessionStorage].map(function (a) { return Object.keys(a).filter(function (k) { return !/rolagem/.test(k); }).sort().map(function (k) { return k + a.getItem(k); }); })); });
  await experimentar(t, "item=gorro");
  var s = await t.ver();
  if (s.prova !== "Só uma prova: gorro. Nada foi trocado." || s.falta !== "Faltam 2 moedas." || s.provaTrocar || s.foco !== "prova") e.push("provar sem saldo: o texto, sem botão de trocar, com o foco na barra " + JSON.stringify([s.prova, s.falta, s.provaTrocar, s.foco]));
  if (s.cena !== "Urso com gorro e caneca." || s.pecas !== "caneca,gorro") e.push("provar: o urso com o gorro (" + s.cena + ")");
  await experimentar(t, "item=cachecol");
  s = await t.ver();
  if (s.pecas !== "cachecol,caneca" || s.provaTrocar !== "Trocar por 12 moedas" || s.falta) e.push("provar outra peça troca a prova (" + s.pecas + ", " + s.provaTrocar + ")");
  await experimentar(t, "forma=bolinha");
  s = await t.ver();
  if (s.prova !== "Só uma prova: forma Bolinha. Nada foi trocado." || s.quadrados !== 5 || s.pecas !== "caneca") e.push("provar a forma: 5 quadrados (" + s.prova + ", " + s.quadrados + ")");
  await experimentar(t, "item=gorro");
  await t.p.click("#btn-prova-parar");
  s = await t.ver();
  if (s.prova || s.pecas !== "caneca" || s.foco !== "Experimentar gorro") e.push("«Parar» tira a prova e devolve o foco " + JSON.stringify([s.prova, s.pecas, s.foco]));
  var depois = await t.p.evaluate(function () { return JSON.stringify([localStorage, sessionStorage].map(function (a) { return Object.keys(a).filter(function (k) { return !/rolagem/.test(k); }).sort().map(function (k) { return k + a.getItem(k); }); })); });
  if (t.pedidos.length !== antes) e.push("provar: chamou o servidor " + t.pedidos.slice(antes));
  if (depois !== guardado) e.push("provar: gravou no aparelho");
  await t.ctx.close();
  return e;
};

CASOS.trocar = async function (m) {
  var e = [];
  var t = await abrir("moedas.html?cenario=troca-lenta", { email: await contaCom(20), mutante: m });
  await experimentar(t, "item=gorro");
  await t.p.click("#btn-prova-trocar");
  var s = await t.ver();
  if (s.dialogo !== "Trocar 14 moedas pelo gorro?" || s.foco !== "btn-cancelar-troca") e.push("trocar: confirmação com o foco em Cancelar " + JSON.stringify([s.dialogo, s.foco]));
  await t.p.keyboard.press("Enter");
  await t.p.waitForTimeout(80);
  s = await t.ver();
  if (s.dialogo || s.foco !== "btn-prova-trocar" || so(t, POSTS).length) e.push("trocar: Cancelar fecha, devolve o foco e não manda nada " + JSON.stringify([s.dialogo, s.foco, so(t, POSTS)]));
  await t.p.click("#btn-prova-trocar");
  await t.p.keyboard.press("Escape");
  await t.p.waitForTimeout(80);
  if ((await t.ver()).dialogo || so(t, POSTS).length) e.push("trocar: Esc fecha sem mandar nada");
  await t.p.click("#btn-prova-trocar");
  /* Toque duplo, no mesmo instante. */
  await t.p.evaluate(function () { var b = document.getElementById("btn-confirmar-troca"); b.dispatchEvent(new MouseEvent("click")); b.dispatchEvent(new MouseEvent("click")); confirmarTroca(); });
  await t.p.waitForTimeout(250);
  /* Duas vezes: na segunda, o Chromium ignora o «cancel» segurado. */
  await t.p.keyboard.press("Escape");
  await t.p.keyboard.press("Escape");
  s = await t.ver();
  if (!s.dialogo || s.saldo !== "Você tem 20 moedas." || s.gestos || s.copia !== "[]") e.push("trocar: antes da resposta nada vale e o Esc não fecha " + JSON.stringify([s.dialogo, s.saldo, s.gestos, s.copia]));
  if (!(await t.p.evaluate(function () { return document.getElementById("btn-confirmar-troca").disabled; }))) e.push("trocar: botão desligado durante o envio");
  await t.p.waitForFunction(function () { return !document.getElementById("dialogo-trocar").open; });
  await t.p.waitForTimeout(250);
  s = await t.ver();
  if (so(t, POSTS).join(" | ") !== 'POST /api/coins/buy {"item":"gorro"} | POST /api/coins/use {"item":"gorro","on":true}') e.push("trocar: um pedido de troca e um de colocar, mesmo com toque duplo (" + so(t, POSTS).join(" | ") + ")");
  if (s.saldo !== "Você tem 6 moedas." || s.linhas.gorro.acao !== "Tirar" || s.linhas.gorro.preco || s.cena !== "Urso com gorro." || s.prova || s.foco !== "Tirar gorro" || s.dito !== "Urso com gorro." || s.copia !== '["gorro"]') e.push("trocar: gorro trocado e colocado " + JSON.stringify([s.saldo, s.linhas.gorro, s.cena, s.prova, s.foco, s.dito, s.copia]));
  if (s.gestos !== "uc-pulo") e.push("trocar: um pulinho depois da resposta (" + s.gestos + ")");
  /* A forma: troca e já usa. */
  await t.ir("moedas.html");
  await t.p.evaluate(function () { return NexusApi.trocarItem; });
  await experimentar(t, "item=caneca");
  await t.p.click("#btn-prova-trocar");
  if ((await t.ver()).dialogo !== "Trocar 4 moedas pela caneca?") e.push("confirmar: «pela caneca»");
  await t.ctx.close();
  var f = await abrir("moedas.html", { email: await contaCom(20), mutante: m });
  await experimentar(f, "forma=costura");
  await f.p.click("#btn-prova-trocar");
  if ((await f.ver()).dialogo !== "Trocar 9 moedas pela forma Costura?") e.push("confirmar: «pela forma Costura»");
  await f.p.click("#btn-confirmar-troca");
  await f.livre();
  s = await f.ver();
  if (!s.linhas.costura || s.linhas.costura.acao !== "Em uso" || s.forma !== "costura") e.push("trocar a forma: já fica em uso (" + JSON.stringify(s.linhas.costura) + ", " + s.forma + ")");
  await f.ir("moedas.html");
  s = await f.ver();
  if (!s.linhas.costura || s.linhas.costura.acao !== "Em uso") e.push("a forma em uso continua à vista ao voltar");
  await f.ctx.close();
  return e;
};

/* Cada erro diz o que houve, sem mudar o que a pessoa tem. */
CASOS.erros = async function (m) {
  var e = [];
  async function troca(cenario, rotas) {
    var t = await abrir("moedas.html" + (cenario ? "?cenario=" + cenario : ""), { email: await contaCom(20), mutante: m, rotas: rotas });
    await experimentar(t, "item=gorro");
    await confirmar(t);
    var s = await t.ver();
    s.todos = t.pedidos;
    s.scripts = t.erros;
    await t.ctx.close();
    return s;
  }
  var s = await troca("troca-erro");
  if (s.erroDialogo !== SPEC.erroTrocar || !s.dialogo || s.saldo !== "Você tem 20 moedas." || s.gestos || s.copia !== "[]" || s.linhas.gorro.acao !== "Experimentar") e.push("troca com 500: a frase, sem valer " + JSON.stringify([s.erroDialogo, s.saldo, s.gestos, s.copia]));
  if (s.todos.filter(function (x) { return x === "GET /api/coins"; }).length !== 2 || s.todos.some(function (x) { return /use/.test(x); })) e.push("troca com 500: pede o saldo de novo e não coloca (" + s.todos + ")");
  s = await troca("itens-503");
  if (s.erroDialogo !== SPEC.indisponivel || s.saldo !== "Você tem 20 moedas.") e.push("troca com 503: «Isso ainda não está disponível…» (" + s.erroDialogo + ")");
  s = await troca("", [[/POST .*buy/, json(503, { code: "auth_unavailable" })]]);
  if (s.erroDialogo !== SPEC.erroTrocar) e.push("503 da sessão não é «não está disponível» (" + s.erroDialogo + ")");
  s = await troca("", [[/POST .*buy/, json(200, { ok: true })]]);
  if (s.erroDialogo !== SPEC.erroTrocar || s.gestos) e.push("resposta sem o item na conta não vale como troca (" + s.erroDialogo + ")");
  s = await troca("usar-erro");
  if (s.dialogo || s.alerta !== SPEC.trocadoSemColocar || s.saldo !== "Você tem 6 moedas." || s.linhas.gorro.acao !== "Colocar" || s.pecas || s.foco !== "Colocar gorro") e.push("trocou e não colocou: «Trocado. Não deu para colocar agora.» " + JSON.stringify([s.alerta, s.saldo, s.linhas.gorro, s.pecas, s.foco]));
  s = await troca("lugar-cheio");
  if (s.alerta !== SPEC.lugarCheio || s.linhas.gorro.acao !== "Colocar") e.push("lugar da cabeça cheio: «Tire o que está aí…» (" + s.alerta + ")");
  s = await troca("troca-gravou-erro");
  if (s.dialogo || s.alerta !== SPEC.trocadoSemColocar || s.saldo !== "Você tem 6 moedas." || s.foco !== "Colocar gorro") e.push("resposta perdida depois de gravar: mostra o que vale " + JSON.stringify([s.dialogo, s.alerta, s.saldo, s.foco]));
  /* Sem internet na hora de trocar: nada sai. */
  var t = await abrir("moedas.html", { email: await contaCom(20), mutante: m });
  await experimentar(t, "item=gorro");
  await t.ctx.setOffline(true);
  await confirmar(t);
  s = await t.ver();
  if (s.erroDialogo !== SPEC.semRede || so(t, POSTS).length) e.push("trocar sem internet: a frase e nenhum pedido (" + s.erroDialogo + ")");
  await t.ctx.close();
  return e;
};

CASOS.mudar = async function (m) {
  var e = [];
  var t = await abrir("moedas.html", { email: await contaCom(0, ["gorro", "cachecol", "caneca", "vaso"]), mutante: m });
  var s = await t.ver();
  if (s.cena !== "Urso com gorro, cachecol, caneca e planta." || s.saldo !== "Você tem 0 moedas.") e.push("tudo em uso (" + s.cena + ", " + s.saldo + ")");
  /* O gorro mora no grupo da cabeça; o cachecol, antes dela e depois do colar. */
  var lugar = await t.p.evaluate(function () {
    var c = document.querySelector("#urso-moedas .uc-cabeca");
    return [c.lastElementChild.getAttribute("data-peca"), c.previousElementSibling.getAttribute("data-peca"), c.previousElementSibling.previousElementSibling.tagName].join();
  });
  if (lugar !== "gorro,cachecol,rect") e.push("camadas do gorro e do cachecol (" + lugar + ")");
  await t.p.evaluate(function () { var b = document.querySelector("[data-item=gorro] button"); b.dispatchEvent(new MouseEvent("click")); b.dispatchEvent(new MouseEvent("click")); });
  await t.livre();
  s = await t.ver();
  if (so(t, POSTS).join() !== 'POST /api/coins/use {"item":"gorro","on":false}') e.push("tirar: um pedido só (" + so(t, POSTS) + ")");
  if (s.linhas.gorro.acao !== "Colocar" || s.cena !== "Urso com cachecol, caneca e planta." || s.foco !== "Colocar gorro" || s.copia.indexOf("gorro") !== -1 || s.gestos) e.push("tirar o gorro " + JSON.stringify([s.linhas.gorro, s.cena, s.foco, s.copia, s.gestos]));
  await t.p.click("[data-item=gorro] button");
  await t.livre();
  if ((await t.ver()).linhas.gorro.acao !== "Tirar") e.push("colocar de volta");
  await t.ctx.close();
  var email = await contaCom(0, ["caneca"]);
  var token = (await login(email)).token;
  await pedir("POST", "/api/coins/use", { item: "caneca", on: false }, token);
  var c = await abrir("moedas.html?cenario=lugar-cheio", { email: email, mutante: m });
  await c.p.click("[data-item=caneca] button");
  await c.livre();
  s = await c.ver();
  if (s.alerta !== SPEC.chaoCheio || s.linhas.caneca.acao !== "Colocar" || s.linhas.caneca.desligado || s.pecas) e.push("chão cheio: a frase, e nada sai sozinho " + JSON.stringify([s.alerta, s.linhas.caneca, s.pecas]));
  await c.ctx.close();
  return e;
};

CASOS.semServidor = async function (m) {
  var e = [];
  var antigo = await abrir("moedas.html?cenario=moedas-antigo", { email: await contaCom(12), mutante: m, local: { nexus_v2_cantinho: '["gorro"]' } });
  var s = await antigo.ver();
  if (s.vista !== "vista-moedas" || s.grupos !== "Forma dos dias" || s.ordem !== "padrao,bolinha,folha,arco" || s.cena !== "Urso." || s.alerta || s.copia !== "[]" || antigo.erros.length) e.push("servidor antigo: só urso e formas, sem erro " + JSON.stringify([s.grupos, s.ordem, s.cena, s.copia, antigo.erros]));
  await experimentar(antigo, "forma=bolinha");
  await confirmar(antigo);
  if ((await antigo.ver()).linhas.bolinha.acao !== "Em uso") e.push("servidor antigo: trocar a forma continua");
  await antigo.ctx.close();
  var vazio = await abrir("moedas.html", { email: await contaCom(12), mutante: m, rotas: [[/GET .*coins$/, json(200, { balance: 3, in_use: "padrao", items: [], shapes: [{ key: "padrao", price: 0, owned: true, in_use: true, missing: 0 }] })]] });
  s = await vazio.ver();
  if (s.grupos !== "Forma dos dias" || s.cena !== "Urso.") e.push("servidor novo sem a 031: só urso e formas");
  await vazio.ctx.close();
  var off = await abrir("moedas.html?rede=off", { email: await contaCom(12), mutante: m, local: { nexus_v2_cantinho: '["gorro","caneca","x"]' } });
  s = await off.ver();
  if (s.erroAbrir !== SPEC.semRede || s.cena !== "Urso com gorro e caneca." || s.ordem || off.pedidos.length || !s.tentar) e.push("sem internet: o último urso, sem botões e sem pedido " + JSON.stringify([s.erroAbrir, s.cena, s.ordem, off.pedidos]));
  await off.ctx.close();
  var off2 = await abrir("moedas.html?rede=off", { email: await contaCom(12), mutante: m });
  s = await off2.ver();
  if (s.erroAbrir !== SPEC.semRede || s.cena) e.push("sem internet e sem cópia: sem urso");
  await off2.ctx.close();
  var casos = { "moedas-erro": SPEC.erroAbrir, "moedas-sem-rota": SPEC.erroAbrir, "moedas-503": SPEC.indisponivel };
  for (var nome of Object.keys(casos)) {
    var t = await abrir("moedas.html?cenario=" + nome, { email: await contaCom(12), mutante: m, local: { nexus_v2_cantinho: '["gorro"]' } });
    s = await t.ver();
    if (s.erroAbrir !== casos[nome] || s.cena || s.urso || !s.tentar || s.copia !== '["gorro"]') e.push("abrir com " + nome + ": a frase, sem urso " + JSON.stringify([s.erroAbrir, s.cena]));
    await t.ctx.close();
  }
  var su = await abrir("moedas.html", { email: await contaCom(20), mutante: m, sem: "urso.js" });
  s = await su.ver();
  if (s.vista !== "vista-moedas" || s.cena || su.erros.length) e.push("sem urso.js: a lista funciona " + su.erros);
  await su.ctx.close();
  var anonimo = await abrir("moedas.html", {});
  if (/moedas/.test(new URL(anonimo.p.url()).pathname) || anonimo.pedidos.length) e.push("sem login: não abre nem pede");
  await anonimo.ctx.close();
  return e;
};

/* A cópia do aparelho sai com a conta. */
CASOS.sair = async function (m) {
  var e = [];
  var t = await abrir("ajustes.html", { email: await contaCom(12, ["gorro"]), mutante: m, local: { nexus_v2_cantinho: '["gorro"]' } });
  await t.p.click("#btn-pedir-saida");
  await t.p.click("#btn-sair");
  await t.p.waitForSelector("#form-entrar");
  var copia = function () { return t.p.evaluate(function () { return localStorage.getItem("nexus_v2_cantinho"); }); };
  if (await copia() !== null) e.push("sair: a cópia do Cantinho sai do aparelho");
  /* Entrar por cima (a cópia da outra conta ainda ali, sem passar por sair). */
  await t.p.evaluate(function () { localStorage.setItem("nexus_v2_cantinho", '["gorro"]'); });
  await t.p.fill("#entrar-email", await contaCom(0));
  await t.p.fill("#entrar-senha", "senha123");
  await t.p.click("#btn-entrar");
  await t.p.waitForFunction(function () { return !!localStorage.getItem("nexus_v2_token"); });
  if (/gorro/.test(await copia() || "")) e.push("trocar de conta: a outra não herda o gorro");
  await t.ctx.close();
  /* A resposta chega depois de a pessoa sair, ou de entrar outra conta: não fica. */
  for (var outro of ["", "outra-conta"]) {
    var solta = null;
    var trava = new Promise(function (r) { solta = r; });
    var a = await abrir("moedas.html", { email: await contaCom(20, ["caneca"]), mutante: m, rotas: [[/POST .*use/, async function (route) { await trava; return json(200, { balance: 1, in_use: "folha", shapes: [{ key: "padrao", owned: true }], items: [{ key: "gorro", owned: true, in_use: true }] })(route); }]] });
    await a.p.click("[data-item=caneca] button");
    await a.p.evaluate(function (tk) { nexusLimparSessao(); if (tk) localStorage.setItem("nexus_v2_token", tk); }, outro);
    solta();
    await a.livre();
    var s = await a.ver();
    if (s.copia !== null || s.forma !== null) e.push("resposta atrasada depois de sair" + (outro ? " e entrar outra conta" : "") + ": ficou no aparelho (" + s.copia + ", " + s.forma + ")");
    await a.ctx.close();
  }
  return e;
};

/* Telas proibidas, com a cópia no aparelho: nenhuma peça. */
CASOS.proibidas = async function (m) {
  var e = [];
  for (var pg of ["crise.html", "privacidade.html", "excluir-conta.html", "meus-dados.html"]) {
    var t = await abrir(pg, { email: await contaCom(0, ["gorro", "cachecol"]), mutante: m, local: { nexus_v2_cantinho: '["gorro","cachecol"]' } });
    if (await t.p.evaluate(function () { return document.querySelectorAll(".urso, [data-peca], .cg-gorro, .cg-cachecol").length; })) e.push(pg + ": apareceu urso ou peça");
    if (t.p.url().indexOf(pg) === -1) e.push(pg + ": a tela não ficou aberta");
    await t.ctx.close();
  }
  return e;
};

/* Palavra à vista que ocupa duas linhas. */
function palavrasQuebradas() {
  var achadas = [], n, m;
  var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while ((n = w.nextNode())) {
    if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentNode.tagName) || n.parentNode.closest(".so-leitor, .saltar, .abas") || !n.parentNode.getClientRects().length) continue;
    var re = /\S+/g;
    while ((m = re.exec(n.data))) {
      var f = document.createRange();
      f.setStart(n, m.index);
      f.setEnd(n, m.index + m[0].length);
      var topos = Array.prototype.map.call(f.getClientRects(), function (r) { return Math.round(r.top); });
      if (topos.some(function (y) { return Math.abs(y - topos[0]) > 4; })) achadas.push(m[0]);
    }
  }
  return achadas;
}
CASOS.estreito = async function (m) {
  var e = [];
  for (var par of [[320, 640, 1], [195, 422, 2], [160, 320, 2]]) {
    var t = await abrir("moedas.html", { email: await contaCom(20, ["cachecol", "caneca", "vaso"]), mutante: m, largura: par[0], altura: par[1], escala: par[2] });
    await experimentar(t, "item=gorro");
    var s = await t.ver();
    if (s.sai || !s.urso || s.urso > 140) e.push(par[0] + " px: o urso continua, até 140 px, e nada sai da tela " + JSON.stringify([s.sai, s.urso]));
    if (s.linhas.gorro.largo !== s.linhas.gorro.linhaLarga || s.linhas.gorro.alto < 44) e.push(par[0] + " px: botão na largura toda " + JSON.stringify(s.linhas.gorro));
    var fora = await t.p.evaluate(function () {
      var c = document.getElementById("cena").parentNode.getBoundingClientRect();
      return Array.prototype.filter.call(document.querySelectorAll(".cena svg, .prova, .prova button, .forma-nome"), function (x) { var r = x.getBoundingClientRect(); return r.width && (r.left < c.left || r.right > c.right || x.scrollWidth > x.clientWidth + 2 && x.tagName !== "svg"); }).length + "|" + getComputedStyle(document.getElementById("prova")).position;
    });
    if (fora !== "0|static") e.push(par[0] + " px: algo sai do cartão ou a barra é fixa (" + fora + ")");
    await t.p.click("#btn-prova-trocar");
    var cabe = await t.p.evaluate(function () { var r = document.getElementById("dialogo-trocar").getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && Array.prototype.every.call(document.querySelectorAll("#dialogo-trocar button"), function (b) { return b.offsetHeight >= 44; }); });
    if (!cabe) e.push(par[0] + " px: a confirmação não cabe");
    /* Os avisos e os 5 quadrados cabem nas caixas deles. */
    var cabeTexto = function () {
      return Array.prototype.filter.call(document.querySelectorAll(".alerta p, .prova p, .prova i"), function (x) {
        var f = document.createRange();
        f.selectNodeContents(x);
        var r = x.tagName === "I" ? x.getBoundingClientRect() : f.getBoundingClientRect();
        return r.width && r.right > x.closest(".alerta, .prova").getBoundingClientRect().right;
      }).map(function (x) { return x.textContent || "quadrado"; }).join(" | ");
    };
    /* Com o erro dentro, a janela rola até o último botão. */
    var rola = await t.p.evaluate(function () {
      var d = document.getElementById("dialogo-trocar"), a = document.getElementById("alerta-dialogo"), b = document.getElementById("btn-confirmar-troca");
      mostrarAviso(a, "falha", TM.erroTrocar);
      d.scrollTop = d.scrollHeight;
      var r = b.getBoundingClientRect(), c = d.getBoundingClientRect();
      return r.bottom <= Math.min(c.bottom, window.innerHeight) && r.top >= c.top;
    });
    if (!rola) e.push(par[0] + " px: com erro, a confirmação não rola até os botões");
    var quebradas = await t.p.evaluate(palavrasQuebradas);
    var corta = await t.p.evaluate(cabeTexto);
    await t.p.evaluate(function () { esconderAviso(document.getElementById("alerta-dialogo")); });
    await t.p.click("#btn-cancelar-troca");
    await experimentar(t, "forma=bolinha");
    corta += await t.p.evaluate(cabeTexto);
    await t.p.evaluate(function () { ["semRede", "chaoCheio", "erroTrocar", "trocadoSemColocar"].forEach(function (k) { var a = document.getElementById("alerta-troca").cloneNode(); document.getElementById("vista-moedas").prepend(a); mostrarAviso(a, "falha", TM[k]); }); });
    corta += await t.p.evaluate(cabeTexto);
    quebradas = quebradas.concat(await t.p.evaluate(palavrasQuebradas));
    if (quebradas.length) e.push(par[0] + " px: palavra quebrada no meio (" + quebradas.join(", ") + ")");
    if (corta) e.push(par[0] + " px: texto fora da caixa (" + corta + ")");
    await t.ctx.close();
  }
  return e;
};

var MUTANTES = [
  { nome: "experimentar já troca", caso: "provar", arquivo: "moedas.js", de: "  estado.prova = p;\n  pintarProva();\n  var barra", para: "  estado.prova = p;\n  NexusApi.trocarItem(p.key);\n  pintarProva();\n  var barra" },
  { nome: "experimentar guarda a prova", caso: "provar", arquivo: "moedas.js", de: "  estado.prova = p;\n  pintarProva();\n  var barra", para: "  estado.prova = p;\n  NexusUrso.guardarCantinho([p.key], estado.dono);\n  pintarProva();\n  var barra" },
  { nome: "sem saldo com botão de trocar", caso: "provar", arquivo: "moedas.js", de: "  trocar.hidden = p.falta > 0;", para: "" },
  { nome: "«Parar» deixa a peça", caso: "provar", arquivo: "moedas.js", de: "  estado.prova = null;\n  pintarProva();\n  var origem", para: "  document.getElementById(\"prova\").hidden = true;\n  var origem" },
  { nome: "foco em Trocar", caso: "trocar", arquivo: "moedas.js", de: '  document.getElementById("btn-cancelar-troca").focus();', para: '  document.getElementById("btn-confirmar-troca").focus();' },
  { nome: "toque duplo manda dois", caso: "trocar", arquivo: "moedas.js", de: "  if (estado.ocupado || !estado.pendente) return;", para: "  if (!estado.pendente) return;" },
  { nome: "a troca vale antes da resposta", caso: "trocar", arquivo: "moedas.js", de: "  definirTrocando(true);\n", para: "  definirTrocando(true);\n  comemorarTroca();\n" },
  { nome: "Esc fecha durante o envio", caso: "trocar", arquivo: "moedas.js", de: '    if (evento.key === "Escape" && estado.ocupado && d.open) {', para: "    if (false) {" },
  { nome: "não coloca depois de trocar", caso: "trocar", arquivo: "moedas.js", de: "  var u = await pedirMudanca(p, true);", para: "  var u = r;" },
  { nome: "resposta sem o item vale", caso: "erros", arquivo: "moedas.js", de: "  if (!minha || !minha.minha) {", para: "  if (!r || !r.ok) {" },
  { nome: "erro sem pedir o saldo de novo", caso: "erros", arquivo: "moedas.js", de: "r && r.semRede ? null : await conferirDeNovo();", para: "null;" },
  { nome: "falha ao colocar em silêncio", caso: "erros", arquivo: "moedas.js", de: "  if (!prontos) avisar(", para: "  if (false) avisar(" },
  { nome: "todo 503 é «não disponível»", caso: "erros", arquivo: "moedas.js", de: '  return code === "items_unavailable" || code === "coins_unavailable";', para: "  return !!r && r.status === 503;" },
  { nome: "tirar com toque duplo", caso: "mudar", arquivo: "moedas.js", de: "async function mudar(p, b) {\n  if (estado.ocupado) return;", para: "async function mudar(p, b) {" },
  { nome: "gorro fora da cabeça", caso: "mudar", arquivo: "urso.js", de: "        else cabeca.appendChild(g);", para: "        else cabeca.parentNode.appendChild(g);" },
  { nome: "cachecol por cima da cabeça", caso: "mudar", arquivo: "urso.js", de: "        if (peca.antes) cabeca.parentNode.insertBefore(g, cabeca);", para: "        if (peca.antes) cabeca.parentNode.appendChild(g);" },
  { nome: "chão cheio com a frase da cabeça", caso: "mudar", arquivo: "moedas.js", de: 'return p.lugar === "chao" ? TM.chaoCheio : TM.lugarCheio;', para: "return TM.lugarCheio;" },
  { nome: "urso na tela de erro", caso: "semServidor", arquivo: "moedas.js", de: "indisponivel(r) ? TM.indisponivel : TM.erroAbrir);\n      mostrarVista(\"erro\");", para: "indisponivel(r) ? TM.indisponivel : TM.erroAbrir);\n      mostrarVista(\"erro\");\n      pintarCena([]);" },
  { nome: "servidor antigo é erro", caso: "semServidor", arquivo: "moedas.js", de: "|| !formas.length) return null;", para: "|| !formas.length || !bruto.items) return null;" },
  { nome: "grupo vazio à vista", caso: "semServidor", arquivo: "moedas.js", de: "  document.getElementById(grupo).hidden = !coisas.length;", para: "" },
  { nome: "sem internet pede ao servidor", caso: "semServidor", arquivo: "moedas.js", de: "    if (semRedeAgora()) return abrirSemRede();", para: "" },
  { nome: "sair deixa a cópia", caso: "sair", arquivo: "api.js", de: 'chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_tema"', para: 'chave.indexOf("nexus_v2_") === 0 && chave !== "nexus_v2_cantinho" && chave !== "nexus_v2_tema"' },
  { nome: "resposta atrasada fica", caso: "sair", arquivo: "moedas.js", de: "  if (!estado.dono || tokenAgora() !== estado.dono) return;", para: "  estado.dono = tokenAgora() || \"x\";" },
  { nome: "só 4 formas à vista", caso: "abrir", arquivo: "moedas.js", de: "coisas.map(linha)", para: "coisas.slice(0, 4).map(linha)" },
  { nome: "palavra quebra a 320 px com 200%", caso: "estreito", arquivo: "moedas.css", de: "@media (max-width: 200px) {", para: "@media (max-width: 20px) {" },
  { nome: "urso some no estreito", caso: "estreito", arquivo: "moedas.css", de: "  .forma .btn,", para: "  .cena { display: none; }\n  .forma .btn," },
  { nome: "aviso da janela sai da caixa", caso: "estreito", arquivo: "moedas.css", de: "    flex-direction: column;\n    align-items: flex-start;\n", para: "" },
  { nome: "linha não empilha", caso: "estreito", arquivo: "moedas.css", de: "  .forma .btn,\n", para: "" }
];

async function emLotes(lista, n, fazer) {
  var fila = lista.slice();
  await Promise.all(Array.from({ length: n }, async function () { while (fila.length) await fazer(fila.shift()); }));
}

/* Os prints da spec: dois temas, 390 px e 200%. */
async function tirarPrints() {
  var TUDO = ["gorro", "cachecol", "caneca", "vaso"];
  var telas = [
    ["vazio", 0, []], ["cheio", 9, TUDO], ["prova", 20, ["caneca"], async function (t) { await experimentar(t, "item=gorro"); }],
    ["prova-sem-saldo", 12, [], async function (t) { await experimentar(t, "item=gorro"); }],
    ["prova-costura", 20, [], async function (t) { await experimentar(t, "forma=costura"); }],
    ["confirmacao", 20, [], async function (t) { await experimentar(t, "item=gorro"); await t.p.click("#btn-prova-trocar"); }],
    ["erro-troca", 20, [], async function (t) { await experimentar(t, "item=gorro"); await confirmar(t); }, "?cenario=troca-erro"],
    ["lugar-cheio", 20, [], async function (t) { await experimentar(t, "item=vaso"); await confirmar(t); }, "?cenario=lugar-cheio"],
    ["sem-internet", 9, [], null, "?rede=off", { nexus_v2_cantinho: JSON.stringify(TUDO) }],
    ["erro-abrir", 9, [], null, "?cenario=moedas-erro"], ["servidor-antigo", 12, [], null, "?cenario=moedas-antigo"]
  ];
  await emLotes(telas, 4, async function (x) {
    for (var escuro of [false, true]) for (var tam of [["390", 390, 844, 2], ["320", 320, 640, 2], ["200", 195, 422, 4], ["320-200", 160, 320, 4]]) {
      var t = await abrir("moedas.html" + (x[4] || ""), { email: await contaCom(x[1], x[2]), escuro: escuro, largura: tam[1], altura: tam[2], escala: tam[3], reduzido: true, local: x[5] });
      if (x[3]) await x[3](t);
      await print(t, "cantinho-" + x[0] + "-" + (escuro ? "escuro" : "claro") + "-" + tam[0], !x[3]);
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
  console.log("ok: Cantinho do urso (provar não grava nem pede, trocar com confirmação e sem toque duplo, colocar e tirar, erros, servidor antigo, sem internet, sair limpa a cópia, telas proibidas, 320 px e 200%); " + MUTANTES.length + " mutantes reprovados");
})();
