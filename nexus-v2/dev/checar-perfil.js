/* Perfil (spec da Clara, 22/12, parte 2; contrato no PR 93 do servidor).
   1. Leitura: os 8 desenhos (as mesmas chaves do servidor), traço em
      currentColor sem cor própria; frases da spec; a tela nova tem o atalho
      de ajuda; o sw.js guarda os arquivos novos (cache v105); o desenho não
      entra em crise, Hoje, trilha, Grande Irmão, compartilhar nem denúncia.
   2. Navegador (mock local):
      - Ajustes mostra «Perfil» só com o servidor do PR 93 (campo avatar);
      - a tela abre com o círculo da inicial, 9 opções (4 colunas; 2 a 200%);
      - salvar: botão desligado e «Salvando…» durante o envio, «Desenho salvo.»
        só depois do 200, o servidor guardou;
      - 503, 500 e 404: «Não deu para salvar. O desenho anterior continua.» e o
        desenho grande fica o salvo; sem internet: nada sai daqui;
      - abrir com falha ou servidor antigo: «Não deu para abrir agora.»;
      - negados: sem login volta à entrada; o PUT sem token é 401; corpo
        estranho é 400 sem gravar; uma conta não muda o desenho da outra;
      - o desenho aparece ao lado do nome na comunidade (post e comentário),
        no ranking, na conversa e no placar do Rival; post escondido não;
      - Meus dados mostra o desenho; servidor antigo esconde a seção.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-perfil.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3591;
var PORTA_SITE = 3592;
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
var CHAVES = ["gato", "barco", "xicara", "bicicleta", "regador", "pipa", "cacto", "peixe"];
global.window = {};
require(path.join(raiz, "avatares.js"));
require(path.join(raiz, "perfil-textos.js"));
var AV = global.window.NexusAvatares;
var TP = global.window.NexusPerfil.TEXTOS;
quer(JSON.stringify(AV.CHAVES) === JSON.stringify(CHAVES), "as 8 chaves precisam ser as do servidor, na ordem da spec");
quer(AV.chaveValida("gato") === "gato" && AV.chaveValida("https://x") === null && AV.chaveValida("Gato") === null && AV.chaveValida("__proto__") === null && AV.chaveValida(3) === null, "chave desconhecida vira «sem desenho»");
var av = ler("avatares.js");
quer(!/fill: "(?!none)|stroke: "(?!currentColor)|#[0-9a-fA-F]{3,6}\b|filter|glow/.test(av.replace(/\/\*[\s\S]*?\*\//g, "")), "o desenho não tem cor própria nem brilho");
quer(!/avatar_url|<img|url\(/.test(av + ler("perfil.js")), "nada de foto nem URL");
var FRASES = {
  titulo: "Perfil", apoio: "Escolha um desenho. Quem vê seu nome no Nexus também vê o desenho.", semDesenho: "Sem desenho",
  salvar: "Salvar", salvando: "Salvando…", salvo: "Desenho salvo.", erroSalvar: "Não deu para salvar. O desenho anterior continua.",
  semRede: "Sem internet. Nada foi salvo.", abrindo: "Abrindo o perfil…", erroAbrir: "Não deu para abrir agora."
};
Object.keys(FRASES).forEach(function (k) { quer(TP[k] === FRASES[k], "frase da spec mudou: " + k); });
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';
quer(ler("perfil.html").split(LINK).length === 2, "perfil.html precisa do atalho de ajuda");
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v112"') !== -1, "o cache não está em nexus-v2-v112");
["./perfil.html", "./perfil.css", "./perfil.js", "./perfil-textos.js", "./avatares.js"].forEach(function (a) {
  quer(sw.indexOf('"' + a + '"') !== -1, "sw.js não guarda " + a);
});
/* Não aparece: crise, avisos, Hoje, trilha, Grande Irmão, compartilhar, denúncia. */
["crise.html", "hoje.html", "grande-irmao.html", "grande-irmao-duo.html", "dia-30.html", "checkin.html"].forEach(function (n) {
  quer(ler(n).indexOf("avatares.js") === -1, n + ": o desenho não aparece aqui");
});
["compartilhar.js", "trilha.js", "hoje.js"].forEach(function (n) {
  if (fs.existsSync(path.join(raiz, n))) quer(!/NexusAvatares/.test(ler(n)), n + ": o desenho não aparece aqui");
});
quer(/id="link-perfil" href="perfil\.html" hidden>/.test(ler("ajustes.html")), "a linha Perfil começa escondida");
quer(ler("ajustes.html").indexOf('id="link-perfil"') < ler("ajustes.html").indexOf('id="link-meus-dados"'), "Perfil vem antes de Meus dados");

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
async function desenhoNoServidor(email) {
  var s = await login(email);
  var r = await pedir("GET", "/api/users/me", undefined, s.token);
  return r.json.user ? r.json.user.avatar : "sem campo";
}
async function limpar(email) {
  var s = await login(email);
  await pedir("PUT", "/api/users/me/avatar", { avatar: null }, s.token);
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
          sessionStorage.setItem("__ini", "1");
        }
      } catch (e) {}
    }, s);
  }
  var pedidosDesenho = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    if (url.indexOf("/api/users/me/avatar") !== -1) pedidosDesenho.push(route.request().method());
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
  contexto.setDefaultTimeout(5000);
  var aba = await contexto.newPage();
  var erros = [];
  aba.on("pageerror", function (e) { erros.push(e.message); });
  var tema = opcoes.escuro ? "escuro" : "claro";
  var sep = pagina.indexOf("?") === -1 ? "?" : "&";
  await aba.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pagina + sep + "tema=" + tema, { waitUntil: "load" });
  await aba.waitForLoadState("networkidle", { timeout: 4000 }).catch(function () {});
  await aba.waitForTimeout(200);
  return { pagina: aba, contexto: contexto, erros: erros, pedidosDesenho: pedidosDesenho };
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
function estadoPerfil() {
  var radios = Array.prototype.slice.call(document.querySelectorAll("#opcoes input[name=desenho]"));
  var opcoes = Array.prototype.slice.call(document.querySelectorAll("#opcoes .opcao"));
  var topos = opcoes.map(function (o) { return Math.round(o.getBoundingClientRect().top); });
  var porLinha = topos.filter(function (t) { return t === topos[0]; }).length;
  var grande = document.querySelector("#desenho-atual > *");
  var marcado = document.querySelector("#opcoes input:checked");
  var caixaMarcada = marcado ? marcado.closest(".opcao") : null;
  return {
    radios: radios.length, valores: radios.map(function (r) { return r.value; }),
    rotulos: opcoes.map(function (o) { return o.querySelector(".opcao-nome").textContent; }),
    porLinha: porLinha, marcado: marcado ? marcado.value : null,
    borda: caixaMarcada ? getComputedStyle(caixaMarcada).borderTopWidth : "",
    marca: caixaMarcada ? getComputedStyle(caixaMarcada.querySelector(".opcao-marca")).display : "",
    grande: grande ? (grande.tagName.toLowerCase() === "svg" ? "svg" : "inicial:" + grande.textContent) : "",
    grandeLado: grande ? Math.round(grande.getBoundingClientRect().width) : 0,
    nome: (document.getElementById("nome-atual") || {}).textContent || "",
    menores: opcoes.filter(function (o) { return o.getBoundingClientRect().height < 44; }).length,
    /* Nome de uma palavra só numa linha (nada de «Biciclet / a»). */
    partidos: opcoes.filter(function (o) {
      var n = o.querySelector(".opcao-nome");
      if (/\s/.test(n.textContent.trim())) return false;
      var faixa = document.createRange();
      faixa.selectNodeContents(n);
      var largura = Math.max.apply(null, Array.from(faixa.getClientRects()).map(function (r) { return r.width; }).concat([0]));
      return faixa.getClientRects().length > 1 || largura > o.clientWidth - 2;
    }).map(function (o) { return o.querySelector(".opcao-nome").textContent; }),
    sai: opcoes.some(function (o) { return o.getBoundingClientRect().right > window.innerWidth + 0.5; }) || document.documentElement.scrollWidth > window.innerWidth + 1
  };
}

var CASOS = {};

/* Servidor sem o PR 93: o /me sai sem o campo avatar. */
async function servidorAntigo(route, url) {
  var resposta = await route.fetch({ url: url.replace("/api/users/me", "/api/users/me?cenario=perfil-sem-rota") });
  await route.fulfill({ response: resposta });
}

CASOS.entrada = async function () {
  var e = [];
  var t = await abrir("ajustes.html", { email: "registrado@exemplo.com" });
  await t.pagina.waitForTimeout(300);
  var linha = await t.pagina.evaluate(function () {
    var a = document.getElementById("link-perfil");
    return { ve: !!(a && !a.hidden && a.getClientRects().length), href: a ? a.getAttribute("href") : "", texto: a ? a.textContent.trim() : "" };
  });
  if (!linha.ve) e.push("Ajustes: a linha Perfil não aparece com o servidor novo");
  if (!/^perfil\.html\?/.test(linha.href) || linha.texto !== "Perfil") e.push("Ajustes: linha Perfil errada (" + JSON.stringify(linha) + ")");
  await print(t, "ajustes-com-perfil");
  await t.contexto.close();
  var velho = await abrir("ajustes.html", { email: "registrado@exemplo.com", rotas: [[/\/api\/users\/me(\?|$)/, servidorAntigo]] });
  await velho.pagina.waitForTimeout(300);
  var some = await velho.pagina.evaluate(function () { var a = document.getElementById("link-perfil"); return !!(a && !a.hidden); });
  if (some) e.push("Ajustes: com o servidor antigo, a linha Perfil tem de sumir");
  await velho.contexto.close();
  return e;
};

CASOS.abrir = async function (escuro) {
  var e = [];
  await limpar("nao-registrado@exemplo.com");
  var t = await abrir("perfil.html", { email: "nao-registrado@exemplo.com", escuro: escuro });
  await t.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  var st = await t.pagina.evaluate(estadoPerfil);
  if (st.radios !== 9) e.push("perfil: precisa de 9 opções (achou " + st.radios + ")");
  if (JSON.stringify(st.valores) !== JSON.stringify(CHAVES.concat([""]))) e.push("perfil: ordem das opções errada " + JSON.stringify(st.valores));
  if (st.rotulos[8] !== FRASES.semDesenho) e.push("perfil: a última opção é «Sem desenho»");
  if (st.porLinha !== 4) e.push("perfil: a grade tem 4 colunas a 390 px (achou " + st.porLinha + ")");
  if (st.marcado !== "") e.push("perfil: sem desenho salvo, «Sem desenho» vem marcado");
  if (st.borda !== "2px" || st.marca !== "block") e.push("perfil: a escolhida tem borda de 2px e ✓ (" + st.borda + ", " + st.marca + ")");
  if (!/^inicial:\S/.test(st.grande) || st.grandeLado < 90) e.push("perfil: sem desenho, o círculo grande com a inicial (" + st.grande + ", " + st.grandeLado + ")");
  if (!st.nome) e.push("perfil: o nome aparece (só leitura)");
  if (st.menores) e.push("perfil: opção com menos de 44 px");
  if (st.sai) e.push("perfil: algo sai da tela a 390 px");
  var ajuda = await t.pagina.evaluate(visivel, "#link-ajuda");
  if (!ajuda) e.push("perfil: sem o atalho de ajuda");
  var apoio = await t.pagina.evaluate(textoDe, "#perfil-apoio");
  if (apoio !== FRASES.apoio) e.push("perfil: frase de apoio errada");
  if (t.erros.length) e.push("perfil: erro de script " + t.erros.join("; "));
  await print(t, "perfil-vazio" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
};

CASOS.zoom = async function () {
  var e = [];
  var t = await abrir("perfil.html", { email: "nao-registrado@exemplo.com", zoom: true, escuro: true });
  await t.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  var st = await t.pagina.evaluate(estadoPerfil);
  if (st.porLinha !== 2) e.push("perfil a 200%: a grade tem 2 colunas (achou " + st.porLinha + ")");
  if (st.sai) e.push("perfil a 200%: algo sai da tela");
  if (st.partidos.length) e.push("perfil a 200%: nome partido no meio (" + st.partidos.join(", ") + ")");
  await print(t, "perfil-200-escuro");
  if (PASTA_PRINTS) {
    await t.pagina.evaluate(function () { document.getElementById("opcoes").scrollIntoView({ block: "start" }); });
    await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "perfil-200-escuro-grade.png") });
  }
  await t.contexto.close();
  return e;
};

CASOS.salvar = async function (escuro) {
  var e = [];
  var email = "registrado@exemplo.com";
  await limpar(email);
  var t = await abrir("perfil.html?cenario=perfil-lento", { email: email, escuro: escuro });
  await t.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  await t.pagina.click("#opcoes .opcao:has(input[value=gato])");
  await t.pagina.click("#btn-salvar");
  await t.pagina.waitForTimeout(300);
  var durante = await t.pagina.evaluate(function () {
    var b = document.getElementById("btn-salvar");
    return { desligado: b.disabled, busy: b.getAttribute("aria-busy"), texto: b.textContent.trim(), grande: document.querySelector("#desenho-atual > *").tagName.toLowerCase() };
  });
  if (!durante.desligado || durante.busy !== "true" || durante.texto !== FRASES.salvando) e.push("salvar: durante o envio o botão fica desligado e diz «Salvando…» (" + JSON.stringify(durante) + ")");
  if (durante.grande === "svg") e.push("salvar: o desenho grande mudou antes da resposta");
  await t.pagina.click("#btn-salvar", { force: true, timeout: 500 }).catch(function () {});
  await t.pagina.waitForSelector("#aviso-salvo:not([hidden])", { timeout: 6000 }).catch(function () {});
  var depois = await t.pagina.evaluate(function () {
    var aviso = document.getElementById("aviso-salvo");
    return { aviso: aviso.hidden ? "" : aviso.textContent, role: aviso.getAttribute("role"), grande: document.querySelector("#desenho-atual > *").tagName.toLowerCase(), botao: document.getElementById("btn-salvar").disabled };
  });
  if (depois.aviso !== FRASES.salvo || depois.role !== "status") e.push("salvar: depois do 200, «Desenho salvo.» (" + JSON.stringify(depois) + ")");
  if (depois.grande !== "svg") e.push("salvar: o desenho grande não mudou depois do 200");
  if (depois.botao) e.push("salvar: o botão não volta");
  if (t.pedidosDesenho.length !== 1) e.push("salvar: um toque, um pedido (foram " + t.pedidosDesenho.length + ")");
  if (await desenhoNoServidor(email) !== "gato") e.push("salvar: o servidor não guardou o gato");
  await print(t, "perfil-salvo" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  /* Ao voltar, abre com o gato marcado. */
  var de = await abrir("perfil.html", { email: email, escuro: escuro });
  await de.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  var st = await de.pagina.evaluate(estadoPerfil);
  if (st.marcado !== "gato" || st.grande !== "svg") e.push("perfil: ao voltar, o gato salvo vem marcado (" + st.marcado + ")");
  await de.contexto.close();
  return e;
};

async function falhaAoSalvar(cenario, rotulo, escuro, nomePrint) {
  var e = [];
  var email = "solo@exemplo.com";
  var s = await login(email);
  await pedir("PUT", "/api/users/me/avatar", { avatar: "barco" }, s.token);
  var t = await abrir("perfil.html?cenario=" + cenario, { email: email, escuro: escuro });
  await t.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  await t.pagina.click("#opcoes .opcao:has(input[value=peixe])");
  await t.pagina.click("#btn-salvar");
  await t.pagina.waitForSelector("#alerta-salvar:not([hidden])", { timeout: 4000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () {
    var a = document.getElementById("alerta-salvar");
    var grande = document.querySelector("#desenho-atual > *");
    var ok = document.getElementById("aviso-salvo");
    return { texto: a.hidden ? "" : a.textContent.trim(), role: a.getAttribute("role"), classe: a.className, grande: grande ? grande.innerHTML.length : 0, salvo: !ok.hidden, botao: document.getElementById("btn-salvar").disabled };
  });
  var barco = await t.pagina.evaluate(function () { return window.NexusAvatares.desenho("barco").innerHTML.length; });
  if (r.texto !== FRASES.erroSalvar || r.role !== "alert") e.push(rotulo + ": a tela diz «" + FRASES.erroSalvar + "» com role=alert (" + r.texto + ")");
  if (/perigo|danger|erro/.test(r.classe)) e.push(rotulo + ": o aviso não é vermelho");
  if (r.grande !== barco) e.push(rotulo + ": o desenho grande tem de continuar o barco");
  if (r.salvo) e.push(rotulo + ": «Desenho salvo.» apareceu sem o 200");
  if (r.botao) e.push(rotulo + ": o botão não volta");
  if (await desenhoNoServidor(email) !== "barco") e.push(rotulo + ": o servidor mudou o desenho");
  if (nomePrint) await print(t, nomePrint);
  await t.contexto.close();
  return e;
}
CASOS.erros = async function (escuro) {
  var e = [];
  e = e.concat(await falhaAoSalvar("perfil-503", "salvar com 503", escuro, "perfil-erro" + (escuro ? "-escuro" : "")));
  if (!escuro) {
    e = e.concat(await falhaAoSalvar("perfil-erro", "salvar com 500", false));
    e = e.concat(await falhaAoSalvar("perfil-sem-rota", "salvar sem a rota (404)", false));
  }
  return e;
};

CASOS.semInternet = async function (escuro) {
  var e = [];
  var email = "solo@exemplo.com";
  var t = await abrir("perfil.html", { email: email, escuro: escuro });
  await t.pagina.waitForSelector("#vista-perfil:not([hidden])", { timeout: 4000 }).catch(function () {});
  /* Conta os pedidos na própria página (sem rede, o navegador nem chega à rota). */
  await t.pagina.evaluate(function () {
    window.__pedidosDesenho = 0;
    var original = window.fetch;
    window.fetch = function (url) {
      if (String(url).indexOf("/api/users/me/avatar") !== -1) window.__pedidosDesenho += 1;
      return original.apply(this, arguments);
    };
  });
  await t.contexto.setOffline(true);
  await t.pagina.click("#opcoes .opcao:has(input[value=pipa])");
  await t.pagina.click("#btn-salvar");
  await t.pagina.waitForTimeout(300);
  var texto = await t.pagina.evaluate(textoDe, "#alerta-salvar");
  if (texto !== FRASES.semRede) e.push("sem internet: a tela diz «" + FRASES.semRede + "» (" + texto + ")");
  var tentou = await t.pagina.evaluate(function () { return window.__pedidosDesenho; });
  if (t.pedidosDesenho.length || tentou) e.push("sem internet: a tela tentou mandar mesmo assim");
  await print(t, "perfil-sem-internet" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  /* Abrir já sem internet: diz a verdade, sem chamar o servidor. */
  var off = await abrir("perfil.html?rede=off", { email: email, escuro: escuro });
  var abrir1 = await off.pagina.evaluate(textoDe, "#alerta-abrir");
  if (abrir1 !== FRASES.erroAbrir) e.push("sem internet ao abrir: «" + FRASES.erroAbrir + "» (" + abrir1 + ")");
  await off.contexto.close();
  return e;
};

CASOS.abrirComFalha = async function () {
  var e = [];
  var quinhentos = function (route) { return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "x" }) }); };
  var t = await abrir("perfil.html", { email: "solo@exemplo.com", rotas: [[/\/api\/users\/me(\?|$)/, quinhentos]] });
  var r = await t.pagina.evaluate(function () { return { texto: (document.getElementById("alerta-abrir") || {}).textContent, botao: !document.getElementById("vista-erro").hidden && !!document.getElementById("btn-tentar").getClientRects().length, form: !document.getElementById("vista-perfil").hidden }; });
  if ((r.texto || "").trim() !== FRASES.erroAbrir || !r.botao || r.form) e.push("abrir com 500: «Não deu para abrir agora.» e «Tentar de novo», sem a grade (" + JSON.stringify(r) + ")");
  await print(t, "perfil-erro-abrir");
  await t.contexto.close();
  var velho = await abrir("perfil.html?cenario=perfil-sem-rota", { email: "solo@exemplo.com", rotas: [[/\/api\/users\/me(\?|$)/, async function (route, url) {
    var resposta = await route.fetch({ url: url.replace("/api/users/me", "/api/users/me?cenario=perfil-sem-rota") });
    await route.fulfill({ response: resposta });
  }]] });
  var v = await velho.pagina.evaluate(function () { return { texto: (document.getElementById("alerta-abrir") || {}).textContent, form: !document.getElementById("vista-perfil").hidden }; });
  if ((v.texto || "").trim() !== FRASES.erroAbrir || v.form) e.push("servidor antigo: a tela diz «Não deu para abrir agora.» (" + JSON.stringify(v) + ")");
  await velho.contexto.close();
  return e;
};

CASOS.negados = async function () {
  var e = [];
  /* Sem login: a tela volta à entrada, sem pedir nada. */
  var t = await abrir("perfil.html", {});
  var url = new URL(t.pagina.url()).pathname;
  if (/perfil\.html$/.test(url)) e.push("sem login: a tela do perfil não pode abrir");
  if (t.pedidosDesenho.length) e.push("sem login: pediu o desenho");
  await t.contexto.close();
  var semToken = await pedir("PUT", "/api/users/me/avatar", { avatar: "gato" });
  if (semToken.status !== 401) e.push("mock: PUT sem token tem de ser 401 (" + semToken.status + ")");
  var a = await login("duo@exemplo.com");
  await pedir("PUT", "/api/users/me/avatar", { avatar: "cacto" }, a.token);
  var estranhos = [{ avatar: "https://exemplo.com/x.png" }, { avatar: "Gato" }, { avatar: 3 }, { avatar_url: "gato" }, {}, ["gato"], { avatar: ["gato"] }];
  for (var i = 0; i < estranhos.length; i++) {
    var r = await pedir("PUT", "/api/users/me/avatar", estranhos[i], a.token);
    if (r.status !== 400 || r.json.code !== "invalid_avatar") e.push("mock: corpo estranho tem de ser 400 " + JSON.stringify(estranhos[i]) + " (" + r.status + ")");
  }
  if (await desenhoNoServidor("duo@exemplo.com") !== "cacto") e.push("corpo estranho mudou o desenho");
  /* Uma conta não muda a outra (o id vem do token). */
  var b = await login("duo-sem@exemplo.com");
  await pedir("PUT", "/api/users/me/avatar", { avatar: "pipa", user_id: a.user && a.user.id }, b.token);
  if (await desenhoNoServidor("duo@exemplo.com") !== "cacto") e.push("outra conta mudou o desenho desta");
  await limpar("duo@exemplo.com");
  await limpar("duo-sem@exemplo.com");
  return e;
};

/* O desenho ao lado do nome: comunidade (post, comentário), ranking, conversa, placar. */
function desenhosAoLado(sel) {
  return Array.prototype.map.call(document.querySelectorAll(sel), function (el) {
    var svg = el.querySelector("svg.desenho-nome");
    return { svg: !!svg, hidden: svg ? svg.getAttribute("aria-hidden") : "", lado: svg ? Math.round(svg.getBoundingClientRect().width) : 0, texto: el.textContent.trim().slice(0, 40) };
  });
}
CASOS.nomes = async function (escuro) {
  var e = [];
  /* Post e comentário (o mock dá desenho a caderno_azul e leitura_lenta). */
  var c = await abrir("comunidade.html?c=leitura", { email: "registrado@exemplo.com", escuro: escuro });
  await c.pagina.waitForSelector(".post", { timeout: 6000 }).catch(function () {});
  var posts = await c.pagina.evaluate(desenhosAoLado, ".post .post-cabeca");
  var comDesenho = posts.filter(function (p) { return p.svg; });
  if (!comDesenho.length) e.push("comunidade: o desenho não aparece ao lado do nome no post");
  if (comDesenho.some(function (p) { return p.hidden !== "true" || p.lado !== 32; })) e.push("comunidade: desenho decorativo de 32 px " + JSON.stringify(comDesenho));
  var escondidos = await c.pagina.evaluate(function () { return document.querySelectorAll(".post-escondido svg.desenho-nome").length; });
  if (escondidos) e.push("comunidade: post escondido não mostra desenho");
  await print(c, "comunidade-desenhos" + (escuro ? "-escuro" : ""));
  /* Comentários do primeiro post com desenho. */
  var abriu = await c.pagina.evaluate(function () {
    var b = document.querySelector(".post .btn-comentarios, .post [data-acao=comentarios], .post .btn-comentar");
    if (b) b.click();
    return !!b;
  });
  if (abriu) {
    await c.pagina.waitForSelector(".comentario-cabeca", { timeout: 4000 }).catch(function () {});
    var com = await c.pagina.evaluate(desenhosAoLado, ".comentario-cabeca");
    if (com.length && !com.some(function (x) { return x.svg; })) e.push("comunidade: o desenho não aparece no comentário");
  }
  await c.contexto.close();
  /* Ranking (mérito). */
  var m = await abrir("merito.html?c=estudos", { email: "solo@exemplo.com", escuro: escuro });
  await m.pagina.waitForSelector(".linha-ranking", { timeout: 6000 }).catch(function () {});
  var ranking = await m.pagina.evaluate(desenhosAoLado, ".linha-ranking");
  if (!ranking.some(function (x) { return x.svg; })) e.push("ranking: o desenho não aparece ao lado do nome " + JSON.stringify(ranking));
  /* Quem não tem desenho guarda o espaço de 32 px (pagina_10 está sem desenho). */
  var vazios = await m.pagina.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll(".linha-ranking"), function (li) {
      var v = li.querySelector(".desenho-vazio");
      return { svg: !!li.querySelector("svg.desenho-nome"), vazio: v ? Math.round(v.getBoundingClientRect().width) : 0, nomeX: Math.round(li.querySelector(".ranking-nome").getBoundingClientRect().left), texto: v ? v.textContent + v.childElementCount : "" };
    });
  });
  var semDesenho = vazios.filter(function (v) { return !v.svg; });
  if (!semDesenho.length || semDesenho.some(function (v) { return v.vazio !== 32 || v.texto !== "0"; })) e.push("ranking: sem desenho, o espaço vazio de 32 px " + JSON.stringify(vazios));
  if (vazios.some(function (v) { return v.nomeX !== vazios[0].nomeX; })) e.push("ranking: os nomes ficam alinhados " + JSON.stringify(vazios));
  if (PASTA_PRINTS) {
    await m.pagina.evaluate(function () { var b = document.getElementById("bloco-ranking"); if (b) b.scrollIntoView({ block: "start" }); });
    await m.pagina.screenshot({ path: path.join(PASTA_PRINTS, "ranking-desenho" + (escuro ? "-escuro" : "") + ".png") });
  }
  await m.contexto.close();
  /* Conversa (Ana, gato). */
  var cv = await abrir("conversa.html?cenario=chat&missao=7", { email: "registrado@exemplo.com", escuro: escuro });
  await cv.pagina.waitForSelector("#vista-conversa:not([hidden])", { timeout: 6000 }).catch(function () {});
  var topo = await cv.pagina.evaluate(desenhosAoLado, "#titulo");
  if (!topo[0] || !topo[0].svg || topo[0].hidden !== "true") e.push("conversa: o desenho da Ana não aparece no cabeçalho " + JSON.stringify(topo));
  if (topo[0] && topo[0].texto !== "Conversa com Ana") e.push("conversa: o título mudou (" + (topo[0] && topo[0].texto) + ")");
  await print(cv, "conversa-desenho" + (escuro ? "-escuro" : ""));
  await cv.contexto.close();
  /* Placar do Rival (Ana, gato). */
  var r = await abrir("missao.html", { email: "rival-placar@exemplo.com", escuro: escuro });
  await r.pagina.waitForSelector("#placar:not([hidden])", { timeout: 6000 }).catch(function () {});
  var placar = await r.pagina.evaluate(desenhosAoLado, ".placar-nome");
  var ana = placar.filter(function (p) { return /Ana/.test(p.texto); })[0];
  if (!ana || !ana.svg) e.push("placar: o desenho da Ana não aparece " + JSON.stringify(placar));
  if (PASTA_PRINTS) {
    await r.pagina.evaluate(function () { var p = document.getElementById("placar"); if (p) p.scrollIntoView({ block: "center" }); });
    await r.pagina.screenshot({ path: path.join(PASTA_PRINTS, "placar-desenho" + (escuro ? "-escuro" : "") + ".png") });
  }
  await r.contexto.close();
  return e;
};

CASOS.meusDados = async function (escuro) {
  var e = [];
  var email = "estudo@exemplo.com";
  var s = await login(email);
  await pedir("PUT", "/api/users/me/avatar", { avatar: "xicara" }, s.token);
  var t = await abrir("meus-dados.html", { email: email, escuro: escuro });
  await t.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () {
    var sec = document.getElementById("secao-perfil");
    return { ve: !!(sec && !sec.hidden), texto: (document.getElementById("perfil-desenho") || {}).textContent, svg: !!document.querySelector("#perfil-mini svg"), link: (document.getElementById("link-mudar-perfil") || {}).getAttribute ? document.getElementById("link-mudar-perfil").getAttribute("href") : "" };
  });
  if (!r.ve || r.texto !== "Desenho: Xícara" || !r.svg || !/^perfil\.html\?/.test(r.link)) e.push("Meus dados: mostra o desenho e o link para o Perfil (" + JSON.stringify(r) + ")");
  if (PASTA_PRINTS) {
    await t.pagina.evaluate(function () { document.getElementById("secao-perfil").scrollIntoView({ block: "start" }); });
    await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, "meus-dados-desenho" + (escuro ? "-escuro" : "") + ".png") });
  }
  await t.contexto.close();
  await limpar(email);
  /* Sem desenho: só «Sem desenho», sem «Desenho:» antes (Clara). */
  var sem = await abrir("meus-dados.html", { email: email });
  await sem.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  var ts = await sem.pagina.evaluate(function () { return (document.getElementById("perfil-desenho") || {}).textContent; });
  if (ts !== "Sem desenho") e.push("Meus dados sem desenho: só «Sem desenho» (" + ts + ")");
  await sem.contexto.close();
  var velho = await abrir("meus-dados.html", { email: email, rotas: [[/\/api\/users\/me(\?|$)/, async function (route, url) {
    var resposta = await route.fetch({ url: url.replace("/api/users/me", "/api/users/me?cenario=perfil-sem-rota") });
    await route.fulfill({ response: resposta });
  }]] });
  await velho.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 6000 }).catch(function () {});
  var esc = await velho.pagina.evaluate(function () { var s = document.getElementById("secao-perfil"); return !s || s.hidden; });
  if (!esc) e.push("Meus dados: com o servidor antigo, a seção Perfil fica escondida");
  await velho.contexto.close();
  return e;
};

var MUTANTES = [
  { nome: "linha Perfil com servidor antigo", arquivo: "ajustes.js", de: 'if (perfil && usuario && Object.prototype.hasOwnProperty.call(usuario, "avatar")) perfil.hidden = false;', para: "if (perfil) perfil.hidden = false;", casos: ["entrada"] },
  { nome: "grade em 3 colunas", arquivo: "perfil.css", de: "grid-template-columns: repeat(4, minmax(0, 1fr));", para: "grid-template-columns: repeat(3, minmax(0, 1fr));", casos: ["abrir"] },
  { nome: "nome partido a 200%", arquivo: "perfil.css", de: "    font-size: 0.8125rem;\n  }", para: "    font-size: 1.25rem;\n  }", casos: ["zoom"] },
  { nome: "200% sem 2 colunas", arquivo: "perfil.css", de: "    grid-template-columns: repeat(2, minmax(0, 1fr));", para: "    grid-template-columns: repeat(4, minmax(0, 1fr));", casos: ["zoom"] },
  { nome: "escolhida sem borda de 2px", arquivo: "perfil.css", de: "  border: 2px solid var(--text);\n  padding: calc", para: "  border: 1px solid var(--text);\n  padding: calc", casos: ["abrir"] },
  { nome: "botão ligado durante o envio", arquivo: "perfil.js", de: "  botao.disabled = ligado;", para: "", casos: ["salvar"] },
  { nome: "desenho grande muda no erro", arquivo: "perfil.js", de: '  mostrarAviso(alerta, r && r.semRede ? "rede" : "falha", r && r.semRede ? TP.semRede : TP.erroSalvar);', para: '  estado.salvo = escolhaAtual(); pintarAtual();\n  mostrarAviso(alerta, "falha", TP.erroSalvar);', casos: ["erros"] },
  { nome: "«Desenho salvo.» no erro", arquivo: "perfil.js", de: "  if (r && r.ok && r.dados && Object.prototype.hasOwnProperty.call(r.dados, \"avatar\")) {", para: "  if (true) {", casos: ["erros"] },
  { nome: "sem internet com a frase errada", arquivo: "perfil.js", de: '    mostrarAviso(alerta, "rede", TP.semRede);\n    return;', para: '    mostrarAviso(alerta, "rede", TP.erroSalvar);\n    return;', casos: ["semInternet"] },
  { nome: "servidor antigo abre a grade", arquivo: "perfil.js", de: '    if (!usuario || !Object.prototype.hasOwnProperty.call(usuario, "avatar")) {', para: "    if (!usuario) {", casos: ["abrirComFalha"] },
  { nome: "sem «Sem desenho»", arquivo: "perfil.js", de: "  itens.push(sem);", para: "", casos: ["abrir"] },
  { nome: "post sem desenho", arquivo: "comunidade.js", de: "  if (figura) cabeca.appendChild(figura);", para: "", casos: ["nomes"] },
  { nome: "ranking sem o espaço vazio", arquivo: "merito.js", de: "    else if (rankingComDesenho) {", para: "    else if (false) {", casos: ["nomes"] },
  { nome: "«Desenho: Sem desenho»", arquivo: "meus-dados.js", de: '.textContent = chave ? TP.dadosDesenho.replace("{nome}", AV.nomeDe(chave)) : TP.semDesenho;', para: '.textContent = TP.dadosDesenho.replace("{nome}", chave ? AV.nomeDe(chave) : TP.semDesenho);', casos: ["meusDados"] },
  { nome: "ranking sem desenho", arquivo: "merito.js", de: "    if (figura) item.appendChild(figura);", para: "", casos: ["nomes"] },
  { nome: "conversa sem desenho", arquivo: "conversa.js", de: "  if (figura) h1.insertBefore(figura, h1.firstChild);", para: "", casos: ["nomes"] },
  { nome: "placar sem desenho", arquivo: "missao.js", de: "      nome.insertBefore(figura, nome.firstChild);", para: "", casos: ["nomes"] },
  { nome: "Meus dados sem o desenho", arquivo: "meus-dados.js", de: "  pintarPerfil(usuario);", para: "", casos: ["meusDados"] },
  { nome: "Meus dados com servidor antigo", arquivo: "meus-dados.js", de: '  if (!secao || !TP || !AV || !usuario || !Object.prototype.hasOwnProperty.call(usuario, "avatar")) {', para: "  if (!secao || !TP || !AV || !usuario) {", casos: ["meusDados"] }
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
    falhas = falhas.concat(await rodarCasos(["abrir", "salvar", "erros", "semInternet", "nomes", "meusDados"], true));
    if (falhas.length) return;
    var guarda = PASTA_PRINTS;
    PASTA_PRINTS = "";
    for (var m = 0; m < MUTANTES.length; m++) {
      mutacao = MUTANTES[m];
      mutacaoAplicada = false;
      var erros = await rodarCasos(mutacao.casos, false);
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
/* Nomes de exemplo (não são pessoas reais) com desenho, para a comunidade, o ranking e a Ana. */
var EXEMPLOS = { Ana: "gato", caderno_azul: "barco", leitura_lenta: "xicara", estante_baixa: "pipa", marcador_verde: "cacto", treino_cedo: "bicicleta" };
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA), NEXUS_MOCK_AVATARES: JSON.stringify(EXEMPLOS) }),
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
  console.log("ok: perfil (8 desenhos, Ajustes só com o servidor novo, grade 4/2 colunas, salvar só depois do 200, 503/500/404 e sem internet sem mudar nada, negados, desenho ao lado do nome na comunidade, ranking, conversa e placar, Meus dados), " + reprovados + " mutantes reprovados, claro e escuro");
});
