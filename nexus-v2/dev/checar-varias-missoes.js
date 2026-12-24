/* Confere várias missões ativas e a comunidade por mérito (decisões de 30/11
   e 01/12; spec da Clara de 01/12; PR 65 do servidor).
   1. Textos aprovados, aba «Missões», ?missao= nas telas de registro, só textContent.
   2. A frase de mérito (Faltam n, Falta 1, comece) e a trava (casos negados).
   3. No navegador, com o mock: Hoje com 1, 2 e 3 missões (nenhuma, uma e
      todas registradas, dia difícil, dia livre, foco depois de registrar, sem
      internet), Grande Irmão com «Trocar missão» (mission_id certo), Minhas
      missões (lista, limite, vazio, erro), 409 no onboarding, comunidade e
      Maratona trancadas, denúncia aberta. Uma luz por tela, sem rolagem a 200%.
   4. Mutantes: frase do mérito, luz a mais e linha sem quebra a 200% reprovam.
   O navegador é opcional (Playwright). Sem ele, só as partes 1 e 2 rodam.
   Rode na raiz do repositório: node nexus-v2/dev/checar-varias-missoes.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3131;
var PORTA_SITE = 3132;
var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'\\])\/\/.*$/gm, "$1");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Textos e estrutura ---------- */
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v119"') !== -1, "o cache não está em nexus-v2-v119");
var abas = semComentarios(ler("abas.js"));
quer(/id: "missao",\s*href: "minhas-missoes\.html",\s*texto: "Missões"/.test(abas), "a aba não é «Missões» abrindo Minhas missões");
var hojeJs = semComentarios(ler("hoje.js"));
var hojeHtml = ler("hoje.html");
var assistenteJs = semComentarios(ler("assistente.js"));
var minhasJs = semComentarios(ler("minhas-missoes.js"));
var minhasHtml = ler("minhas-missoes.html");
var onboardingJs = semComentarios(ler("onboarding.js"));
var missaoHtml = ler("missao.html");
var textosCom = semComentarios(ler("comunidade-textos.js"));
var FRASES = [
  [hojeJs, '"Você registrou {n} de {total} missões hoje."'],
  [hojeJs, '"Tudo registrado hoje."'],
  [hojeJs, '"Dia livre."'],
  [hojeJs, '"Registrar"'],
  [hojeJs, '"Registrado."'],
  [hojeJs, '"Dia difícil registrado."'],
  [assistenteJs, '"Falando sobre: {missao}"'],
  [hojeHtml, ">Trocar missão</button>"],
  [minhasHtml, ">Minhas missões</h1>"],
  [minhasHtml, ">Nova missão</a>"],
  [minhasJs, '"Você já tem {n} missões ativas. Termine ou abandone uma para abrir outra."'],
  [onboardingJs, '"Você já tem {n} missões ativas. Termine ou abandone uma para abrir outra."'],
  [missaoHtml, ">Voltar para Minhas missões</a>"],
  [textosCom, '"Para participar, cumpra 7 dias numa missão de {area}. Faltam {n}."'],
  [textosCom, '"Para participar, cumpra 7 dias numa missão de {area}. Falta 1."'],
  [textosCom, '"Para participar, comece uma missão de {area} e cumpra 7 dias."'],
  [textosCom, '"{n} apoios"']
];
FRASES.forEach(function (par) { quer(par[0].indexOf(par[1]) !== -1, "falta a frase aprovada " + par[1]); });
["checkin.js", "dia-dificil.js", "missao.js", "grande-irmao.js"].forEach(function (nome) {
  quer(semComentarios(ler(nome)).indexOf("NexusAbas.missaoPedidaDaLista(lista)") !== -1, nome + ": não respeita a missão escolhida (?missao=)");
});
["hoje.js", "assistente.js", "minhas-missoes.js", "comunidade.js", "maratona.js", "maratona-comunidade.js", "comunidade-textos.js", "abas.js", "onboarding.js"].forEach(function (nome) {
  quer(!/\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=/.test(semComentarios(ler(nome))), nome + ": usa innerHTML");
});
/* Denúncia continua para quem só lê: nada no site esconde o «⋯» pela trava. */
quer(!/trancado[^\n]*btn-mais|btn-mais[^\n]*trancado/.test(semComentarios(ler("comunidade.js"))), "a denúncia não pode sumir para quem ainda não participa");

/* ---------- 2. Frase de mérito (vm) e mutante ---------- */
function carregarTextos(fonte) {
  var caixa = { window: {}, document: { querySelectorAll: function () { return []; } } };
  vm.runInNewContext(fonte, caixa);
  return caixa.window.NexusComunidade;
}
function casosDoMerito(C) {
  var erros = [];
  var mente = [{ id: 9, area: "mente", status: "active" }];
  var r = C.fraseDoMerito({ allowed: false, days_done: 4, days_left: 3, area: "mente" }, mente);
  if (r.texto !== "Para participar, cumpra 7 dias numa missão de Mente. Faltam 3." || r.caminho !== "Ir para a missão" || !r.missao || r.missao.id !== 9) erros.push("n=3: " + r.texto + " / " + r.caminho);
  r = C.fraseDoMerito({ allowed: false, days_done: 6, days_left: 1, area: "mente" }, mente);
  if (r.texto !== "Para participar, cumpra 7 dias numa missão de Mente. Falta 1.") erros.push("n=1: " + r.texto);
  r = C.fraseDoMerito({ allowed: false, days_done: 0, days_left: 7, area: "corpo" }, mente);
  if (r.texto !== "Para participar, comece uma missão de Corpo e cumpra 7 dias." || r.caminho !== "Começar uma missão" || r.missao) erros.push("sem missão da área: " + r.texto + " / " + r.caminho);
  /* Missão da área já terminada: conta os dias, mas o caminho é começar outra. */
  r = C.fraseDoMerito({ allowed: false, days_done: 2, days_left: 5, area: "mente" }, [{ id: 3, area: "mente", status: "abandoned" }]);
  if (r.texto !== "Para participar, cumpra 7 dias numa missão de Mente. Faltam 5." || r.caminho !== "Começar uma missão") erros.push("missão antiga da área: " + r.texto + " / " + r.caminho);
  /* Casos negados da trava: sem o campo, liberada, ou sem área, nada tranca. */
  if (C.trancada(null) || C.trancada(undefined) || C.trancada({ allowed: true, area: "mente" }) || C.trancada({ allowed: false, area: null }) || C.trancada({ allowed: "false", area: "mente" })) erros.push("trancou sem o servidor dizer allowed: false com área");
  if (!C.trancada({ allowed: false, area: "mente", days_left: 3 })) erros.push("não trancou com allowed: false");
  if (C.contarApoios(24) !== "24 apoios") erros.push("«{n} apoios»");
  /* has_mission do servidor manda quando vem (revisão do Argos). */
  r = C.fraseDoMerito({ allowed: false, days_done: 0, days_left: 7, area: "mente", has_mission: true }, []);
  if (r.texto !== "Para participar, cumpra 7 dias numa missão de Mente. Faltam 7.") erros.push("has_mission true sem lista: " + r.texto);
  r = C.fraseDoMerito({ allowed: false, days_done: 0, days_left: 7, area: "mente", has_mission: false }, mente);
  if (r.texto !== "Para participar, comece uma missão de Mente e cumpra 7 dias.") erros.push("has_mission false: " + r.texto);
  return erros;
}
var fonteTextos = ler("comunidade-textos.js");
casosDoMerito(carregarTextos(fonteTextos)).forEach(function (e) { falhas.push("mérito: " + e); });

/* 403 da participação: trancada recarrega, sem área mostra a frase calma que
   já existe (T.indisponivel). Em todos os pedidos de participar. */
var comJs = semComentarios(ler("comunidade.js"));
quer((comJs.match(/if \(tratouParticipacao\(resultado, /g) || []).length === 5, "os 5 pedidos de participar (entrar, postar, comentar, apoiar post e comentário) não tratam o 403 da participação");
(function () {
  var inicio = comJs.indexOf("function tratouParticipacao(");
  var fim = comJs.indexOf("\nfunction idDoPost(");
  var recargas = 0;
  var mostrado = "";
  var caixa = { T: { indisponivel: "Esta parte ainda não está disponível. Tente mais tarde." }, carregar: function () { recargas += 1; } };
  vm.runInNewContext(comJs.slice(inicio, fim), caixa);
  var t = caixa.tratouParticipacao;
  var mostrar = function (x) { mostrado = x; };
  if (!t({ status: 403, dados: { code: "participation_locked" } }, mostrar) || recargas !== 1) falhas.push("403 participation_locked não recarregou a tela");
  if (!t({ status: 403, dados: { code: "community_without_area" } }, mostrar) || mostrado !== "Esta parte ainda não está disponível. Tente mais tarde.") falhas.push("403 community_without_area sem a frase calma");
  if (t({ status: 403, dados: { code: "own_post" } }, mostrar) || t({ status: 500, dados: { code: "participation_locked" } }, mostrar) || recargas !== 1) falhas.push("caso negado: outro 403 (ou 500) foi tratado como participação");
})();
var mutanteTextos = fonteTextos.replace("else if (faltam === 1) texto", "else if (faltam === -1) texto");
quer(mutanteTextos !== fonteTextos && casosDoMerito(carregarTextos(mutanteTextos)).length > 0, "o teste não reprovou o mutante sem «Falta 1»");

/* ---------- 3. No navegador ---------- */
function acharPlaywright() {
  var nomes = ["playwright", "playwright-core"];
  for (var i = 0; i < nomes.length; i++) {
    try {
      return require(nomes[i]).chromium;
    } catch (erro) {
      if (erro.code !== "MODULE_NOT_FOUND") throw erro;
    }
  }
  return null;
}
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) { servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); }); });
}
function pedir(metodo, caminho, corpo, token) {
  return new Promise(function (resolve, reject) {
    var dados = corpo ? JSON.stringify(corpo) : "";
    var headers = { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) };
    if (token) headers.Authorization = "Bearer " + token;
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: headers }, function (res) {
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
async function token(email) {
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  return r.json.token;
}

/* Luzes por tela: elementos .btn-luz visíveis (a barra de abas fica fora). */
function medirTela() {
  var d = document.documentElement;
  var luzes = Array.prototype.filter.call(document.querySelectorAll("main .btn-luz"), function (e) {
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  }).length;
  var pequenos = [];
  document.querySelectorAll("main a.btn, main button, main input[type=radio]").forEach(function (e) {
    var alvo = e.type === "radio" ? e.closest("label") : e;
    var r = alvo.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(alvo).visibility === "hidden") return;
    if (r.height < 44 || r.width < 44) pequenos.push((e.id || e.className) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  });
  return { scrollWidth: d.scrollWidth, luzes: luzes, pequenos: pequenos, texto: (document.querySelector("main") || document.body).innerText };
}

var navegadorRodou = false;
async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    console.warn("aviso: checagem do navegador pulada: Playwright não encontrado");
    return;
  }
  navegadorRodou = true;
  var servidor = await servirSite();
  var navegador = null;
  var opcoes = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoes.executablePath = process.env.NEXUS_CHROME;
  try {
    navegador = await chromium.launch(opcoes);

    async function abrir(caminho, email, largura) {
      var tk = email ? await token(email) : null;
      var contexto = await navegador.newContext({ viewport: { width: largura || 390, height: largura === 195 ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block" });
      await contexto.addInitScript(function (t) {
        try {
          if (t && !sessionStorage.getItem("__ini")) {
            localStorage.setItem("nexus_v2_token", t);
            sessionStorage.setItem("__ini", "1");
          }
        } catch (e) {}
      }, tk);
      var pedidos = [];
      await contexto.route("http://localhost:3000/**", async function (route) {
        var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
        pedidos.push({ url: url, corpo: route.request().postData() });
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
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho, { waitUntil: "networkidle" });
      await pagina.waitForTimeout(300);
      return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
    }
    async function medir(t) {
      return t.pagina.evaluate(medirTela);
    }
    function semErros(nome, t) {
      quer(!t.erros.length, nome + ": erro de script " + t.erros.join("; "));
    }

    /* Hoje com 3 missões, nenhuma registrada (a 3.ª com dia livre). */
    var h3 = await abrir("hoje.html", "tres@exemplo.com");
    var m3 = await medir(h3);
    semErros("Hoje 3", h3);
    quer(m3.texto.indexOf("Você registrou 0 de 2 missões hoje.") !== -1, "Hoje 3: falta a contagem «0 de 2» (o dia livre não conta)");
    quer(m3.luzes === 1, "Hoje 3: " + m3.luzes + " luzes (máximo 1)");
    var linhas = await h3.pagina.evaluate(function () {
      return Array.from(document.querySelectorAll("#outras-missoes > li")).map(function (li) {
        var b = li.querySelector(".btn-registrar-linha");
        return { texto: li.innerText.replace(/\s+/g, " "), rotulo: b ? b.getAttribute("aria-label") : "", href: b ? b.getAttribute("href") : "", luz: b ? b.classList.contains("btn-luz") : false };
      });
    });
    quer(linhas.length === 2, "Hoje 3: esperava 2 linhas, veio " + linhas.length);
    quer(linhas[0] && linhas[0].rotulo === "Registrar o dia: Caminhar depois do almoço" && /checkin\.html\?missao=\d+$/.test(linhas[0].href) && !linhas[0].luz, "Hoje 3: a linha pendente não tem «Registrar» secundário com a missão certa (" + JSON.stringify(linhas[0]) + ")");
    quer(linhas[1] && /Dia livre\./.test(linhas[1].texto) && !linhas[1].href, "Hoje 3: a linha do dia livre tem botão ou não diz «Dia livre.»");
    var abertaHref = await h3.pagina.evaluate(function () { var b = document.getElementById("btn-registrar"); return b ? b.getAttribute("href") : ""; });
    quer(/missao=\d+/.test(abertaHref), "Hoje 3: o registro da missão aberta não leva a missão");
    /* Mutante: uma linha com luz própria tem de ser contada como 2.ª luz. */
    await h3.pagina.evaluate(function () { document.querySelector(".btn-registrar-linha").classList.add("btn-luz"); });
    quer((await medir(h3)).luzes === 2, "o teste não reprovou o mutante com duas luzes");
    await h3.contexto.close();

    /* Hoje a 200%: sem rolagem lateral, alvos de 44 px; mutante sem a quebra. */
    var h3e = await abrir("hoje.html", "tres@exemplo.com", 195);
    var m3e = await medir(h3e);
    quer(m3e.scrollWidth <= 195, "Hoje 3 a 200%: rolagem lateral (" + m3e.scrollWidth + ")");
    quer(!m3e.pequenos.length, "Hoje 3 a 200%: alvos pequenos " + m3e.pequenos.join(", "));
    await h3e.pagina.addStyleTag({ content: ".linha-outra{flex-direction:row!important;flex-wrap:nowrap!important}.linha-outra-textos{flex:0 0 auto!important;white-space:nowrap!important}" });
    quer((await medir(h3e)).scrollWidth > 195, "o teste não reprovou o mutante com a linha sem quebra a 200%");
    await h3e.contexto.close();

    /* Uma registrada; todas registradas (com dia difícil e dia livre). */
    var h1r = await abrir("hoje.html", "tres-uma@exemplo.com");
    var m1r = await medir(h1r);
    quer(m1r.texto.indexOf("Você registrou 1 de 2 missões hoje.") !== -1 && m1r.texto.indexOf("Registrado.") !== -1, "Hoje 3 (uma feita): contagem ou «Registrado.»");
    quer(/Caminhar depois do almoço/.test(await h1r.pagina.evaluate(function () { return document.getElementById("titulo-missao").textContent; })), "Hoje 3 (uma feita): a próxima pendente não abriu");
    await h1r.contexto.close();
    var hT = await abrir("hoje.html", "tres-todas@exemplo.com");
    var mT = await medir(hT);
    quer(mT.texto.indexOf("Tudo registrado hoje.") !== -1 && mT.texto.indexOf("Dia difícil registrado.") !== -1, "Hoje 3 (todas): falta «Tudo registrado hoje.» ou «Dia difícil registrado.»");
    quer(mT.luzes === 0 && (await hT.pagina.locator(".btn-registrar-linha").count()) === 0, "Hoje 3 (todas): ainda oferece registrar");
    await hT.contexto.close();

    /* Caso negado: uma missão só, o Hoje fica como era. */
    var h1 = await abrir("hoje.html", "nao-registrado@exemplo.com");
    var um = await h1.pagina.evaluate(function () {
      return { contagem: document.getElementById("contagem-missoes").hidden, bloco: document.getElementById("bloco-varias").hidden, sobre: document.getElementById("assistente-sobre").hidden, trocar: document.getElementById("assistente-trocar").hidden };
    });
    quer(um.contagem && um.bloco && um.sobre && um.trocar, "caso negado: com 1 missão apareceu contagem, linhas ou «Trocar missão» " + JSON.stringify(um));
    await h1.contexto.close();

    /* Foco depois de registrar: a próxima pendente abre e recebe o foco. */
    var hf = await abrir("hoje.html", "tres-foco@exemplo.com");
    await Promise.all([hf.pagina.waitForURL(/checkin\.html/), hf.pagina.click("#btn-registrar")]);
    await hf.pagina.waitForLoadState("networkidle");
    await hf.pagina.fill("textarea", "li duas paginas");
    await hf.pagina.click("#btn-registrar");
    await hf.pagina.waitForURL(/hoje\.html|grande-irmao\.html/, { timeout: 10000 });
    if (/grande-irmao/.test(hf.pagina.url())) await hf.pagina.goto(hf.pagina.url().replace(/grande-irmao\.html.*/, "hoje.html"));
    await hf.pagina.waitForLoadState("networkidle");
    await hf.pagina.waitForTimeout(500);
    var foco = await hf.pagina.evaluate(function () { return { id: document.activeElement && document.activeElement.id, contagem: document.getElementById("contagem-missoes").textContent, vivo: document.getElementById("contagem-missoes").getAttribute("aria-live"), titulo: document.getElementById("titulo-missao").textContent }; });
    quer(foco.id === "titulo-missao" && foco.titulo === "Caminhar depois do almoço", "foco depois de registrar: " + JSON.stringify(foco));
    quer(foco.contagem === "Você registrou 1 de 2 missões hoje." && foco.vivo === "polite", "depois de registrar: a contagem não foi anunciada");
    semErros("Hoje foco", hf);
    await hf.contexto.close();

    /* Sem internet: o que o aparelho guardou, «Registrar» não envia nada. */
    var ho = await abrir("hoje.html", "tres@exemplo.com");
    await ho.pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/hoje.html?rede=off", { waitUntil: "networkidle" });
    await ho.pagina.waitForTimeout(300);
    var off = await ho.pagina.evaluate(function () {
      var b = document.querySelector(".btn-registrar-linha");
      return { faixa: !document.getElementById("faixa-rede").hidden, linhas: document.querySelectorAll("#outras-missoes > li").length, tag: b ? b.tagName : "" };
    });
    quer(off.faixa && off.linhas === 2 && off.tag === "BUTTON", "sem internet: " + JSON.stringify(off));
    await ho.pagina.click(".btn-registrar-linha");
    await ho.pagina.waitForTimeout(200);
    quer((await ho.pagina.evaluate(function () { return document.getElementById("alerta-registro-linhas").innerText; })).indexOf("O registro não foi enviado.") !== -1, "sem internet: «Registrar» da linha não avisou");
    quer(!ho.pedidos.some(function (p) { return /\/api\/checkins$/.test(p.url); }), "sem internet: algo foi enviado");
    await ho.contexto.close();

    /* Grande Irmão: «Falando sobre», «Trocar missão» e o mission_id certo. */
    var gi = await abrir("hoje.html", "tres@exemplo.com");
    quer((await gi.pagina.evaluate(function () { return document.getElementById("assistente-sobre").textContent; })) === "Falando sobre: Ler dez páginas", "Grande Irmão: «Falando sobre» não é a missão aberta");
    await gi.pagina.click("#assistente-trocar");
    var radios = await gi.pagina.evaluate(function () {
      return Array.from(document.querySelectorAll("input[name=assistente-missao]")).map(function (i) { return { id: i.value, texto: i.closest("label").innerText.replace(/\s+/g, " ") }; });
    });
    quer(radios.length === 3 && /Dia 5 de 30/.test(radios[1].texto), "Grande Irmão: a lista de escolha " + JSON.stringify(radios));
    await gi.pagina.locator("input[name=assistente-missao]").nth(1).check();
    await gi.pagina.fill("#assistente-pergunta", "Como começo hoje?");
    await gi.pagina.click("#assistente-enviar");
    await gi.pagina.waitForTimeout(800);
    var pedido = gi.pedidos.filter(function (p) { return /\/api\/assistant\/mission$/.test(p.url); }).pop();
    var corpo = pedido ? JSON.parse(pedido.corpo || "{}") : {};
    quer(radios[1] && String(corpo.mission_id) === radios[1].id, "Grande Irmão: perguntou com mission_id " + corpo.mission_id + ", esperado " + (radios[1] && radios[1].id));
    quer((await gi.pagina.evaluate(function () { return document.getElementById("assistente-sobre").textContent; })) === "Falando sobre: Caminhar depois do almoço", "Grande Irmão: «Falando sobre» não mudou");
    await gi.contexto.close();
    /* Duo aberta com 2 Solo: «Falando sobre» e «Trocar missão» só com as Solo. */
    var ds = await abrir("hoje.html", "duo-solo@exemplo.com");
    await ds.pagina.click("#assistente-trocar");
    var dsi = await ds.pagina.evaluate(function () {
      return { aberta: document.getElementById("titulo-missao").textContent, sobre: document.getElementById("assistente-sobre").textContent, opcoes: Array.from(document.querySelectorAll(".assistente-opcao-nome")).map(function (e) { return e.textContent; }) };
    });
    quer(dsi.aberta === "Caminhar depois do almoço" && dsi.sobre === "Falando sobre: Ler dez páginas" && dsi.opcoes.join("|") === "Ler dez páginas|Arrumar a mesa", "Duo aberta + Solo: " + JSON.stringify(dsi));
    await ds.contexto.close();
    var rs = await abrir("hoje.html", "rival-solo@exemplo.com");
    var rsi = await rs.pagina.evaluate(function () { return { sobre: document.getElementById("assistente-sobre").textContent, trocar: document.getElementById("assistente-trocar").hidden }; });
    quer(rsi.sobre === "Falando sobre: Ler dez páginas" && rsi.trocar, "caso negado: Rival aberta + 1 Solo mostrou «Trocar missão» ou falou da Rival " + JSON.stringify(rsi));
    await rs.contexto.close();

    /* 200%: botão e estado logo abaixo do texto (sem o vão de ~150 px). */
    var hv = await abrir("hoje.html", "tres@exemplo.com", 195);
    var vaos = await hv.pagina.evaluate(function () {
      return Array.from(document.querySelectorAll(".linha-outra")).map(function (li) {
        var t = li.querySelector(".linha-outra-textos").getBoundingClientRect();
        var b = (li.querySelector(".btn-registrar-linha, .linha-outra-estado")).getBoundingClientRect();
        return Math.round(b.top - t.bottom);
      });
    });
    quer(vaos.length === 2 && vaos.every(function (v) { return v >= 0 && v <= 16; }), "200%: vão entre o nome e o botão/estado " + vaos.join(", "));
    await hv.contexto.close();

    /* A frase de contagem não passa por baixo do urso, no escuro e no claro (390 e 200%). */
    var sobrepoe = function () {
      var u = document.getElementById("urso-hoje").getBoundingClientRect();
      var c = document.getElementById("contagem-missoes");
      var faixa = document.createRange();
      faixa.selectNodeContents(c);
      return Array.from(faixa.getClientRects()).some(function (r) {
        return u.width > 0 && r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top;
      });
    };
    for (var tu of ["escuro", "claro"]) for (var lu of [390, 195]) {
      var hu = await abrir("hoje.html?tema=" + tu, "tres@exemplo.com", lu);
      quer(!(await hu.pagina.evaluate(sobrepoe)), tu + " a " + lu + " px: o urso cobre a frase de contagem");
      if (lu === 195) {
        /* O atalho de ajuda no topo (reunião 15) empurra o título para baixo;
           sem ele, o mutante volta a pôr a frase embaixo do urso. Até 340 px
           o urso some (#112, para não cobrir o atalho); o mutante o traz de volta. */
        await hu.pagina.addStyleTag({ content: ".hoje-titulo{min-height:0!important} #link-ajuda{display:none!important} .tela-hoje .urso-hoje.urso{display:block!important}" });
        quer(await hu.pagina.evaluate(sobrepoe), "o teste não reprovou o mutante com o urso por cima da frase");
      }
      await hu.contexto.close();
    }

    /* Detalhe da missão a 200%: nenhuma palavra do título partida. */
    var palavraCabe = function () {
      var h = document.getElementById("titulo");
      var largura = h.getBoundingClientRect().width;
      var cs = getComputedStyle(h);
      return h.textContent.split(/\s+/).every(function (p) {
        var s = document.createElement("span");
        s.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:" + cs.font + ";letter-spacing:" + cs.letterSpacing;
        s.textContent = p;
        document.body.appendChild(s);
        var ok = s.getBoundingClientRect().width <= largura + 0.5;
        s.remove();
        return ok;
      });
    };
    var linhasMm = await abrir("minhas-missoes.html", "tres@exemplo.com");
    var hrefCaminhar = await linhasMm.pagina.evaluate(function () { return document.querySelectorAll(".linha-missao")[1].getAttribute("href"); });
    await linhasMm.contexto.close();
    var dt = await abrir(hrefCaminhar, "tres@exemplo.com", 195);
    quer((await dt.pagina.evaluate(function () { return document.getElementById("titulo").textContent; })) === "Caminhar depois do almoço" && await dt.pagina.evaluate(palavraCabe), "detalhe a 200%: palavra do título partida");
    await dt.contexto.close();

    /* Caso negado: 1 Solo e 1 Duo, sem «Trocar missão» (o Duo conversa com o par). */
    var gd = await abrir("hoje.html", "duas-duo@exemplo.com");
    quer((await gd.pagina.evaluate(function () { return document.getElementById("assistente-trocar").hidden; })) === true, "caso negado: «Trocar missão» com uma Solo só");
    await gd.contexto.close();

    /* Minhas missões: 3 (no limite), 2, vazia, erro. */
    var mm = await abrir("minhas-missoes.html", "tres@exemplo.com");
    var mmi = await mm.pagina.evaluate(function () {
      return { linhas: document.querySelectorAll(".linha-missao").length, nova: !document.getElementById("btn-nova-missao").hidden, limite: document.getElementById("limite-missoes").textContent, aba: (document.querySelector('#abas [aria-current="page"]') || {}).textContent };
    });
    quer(mmi.linhas === 3 && !mmi.nova && mmi.limite === "Você já tem 3 missões ativas. Termine ou abandone uma para abrir outra." && mmi.aba === "Missões", "Minhas missões no limite: " + JSON.stringify(mmi));
    var hrefLinha = await mm.pagina.evaluate(function () { return document.querySelectorAll(".linha-missao")[1].getAttribute("href"); });
    await mm.contexto.close();
    var m2 = await abrir("minhas-missoes.html", "duas@exemplo.com");
    var m2i = await medir(m2);
    quer(m2i.luzes === 1 && (await m2.pagina.evaluate(function () { return !document.getElementById("btn-nova-missao").hidden && document.getElementById("limite-missoes").hidden; })), "Minhas missões com 2: falta «Nova missão» como a luz");
    await m2.contexto.close();
    var mv = await abrir("minhas-missoes.html", "vazio@exemplo.com");
    quer((await mv.pagina.evaluate(function () { return document.querySelectorAll(".linha-missao").length === 0 && !document.getElementById("btn-nova-missao").hidden; })), "Minhas missões vazia: falta «Nova missão»");
    await mv.contexto.close();
    /* Sem internet: a frase do Hoje, não a de erro. */
    var mo = await abrir("minhas-missoes.html", "tres@exemplo.com");
    await mo.contexto.route("http://localhost:3000/**", function (route) { return route.abort("internetdisconnected"); });
    await mo.pagina.reload({ waitUntil: "networkidle" });
    quer((await mo.pagina.evaluate(function () { return document.getElementById("erro-lista").textContent; })) === "Sem internet. Assim que a conexão voltar, tente de novo.", "Minhas missões sem internet: frase errada");
    await mo.contexto.close();
    var me = await abrir("minhas-missoes.html", "erro-hoje@exemplo.com");
    quer((await me.pagina.evaluate(function () { return !document.getElementById("erro-lista").hidden && document.getElementById("btn-nova-missao").hidden; })), "Minhas missões com erro: «Nova missão» não pode aparecer");
    await me.contexto.close();

    /* O detalhe abre a missão tocada; id estranho cai na primeira (negado). */
    var md = await abrir("missao.html" + hrefLinha.replace(/^missao\.html/, ""), "tres@exemplo.com");
    var mdTexto = (await medir(md)).texto;
    quer(mdTexto.indexOf("Caminhar depois do almoço") !== -1 && mdTexto.indexOf("Voltar para Minhas missões") !== -1, "o detalhe não abriu a missão tocada ou falta «Voltar para Minhas missões»");
    await md.contexto.close();
    var mx = await abrir("missao.html?missao=999999", "tres@exemplo.com");
    quer((await medir(mx)).texto.indexOf("Ler dez páginas") !== -1, "caso negado: missão de outra pessoa (id estranho) não caiu na primeira");
    await mx.contexto.close();

    /* Onboarding no limite: 409 mission_limit, nada criado, a frase aprovada. */
    var tk3 = await token("tres@exemplo.com");
    var antes = await pedir("GET", "/api/missions", null, tk3);
    var ob = await abrir("onboarding.html", "tres@exemplo.com");
    await ob.pagina.check("input[name=categoria][value=aprendizagem]", { force: true });
    await ob.pagina.click("#passo-1 button[type=submit]");
    await ob.pagina.fill("#objetivo", "Ler dez páginas");
    await ob.pagina.click("#passo-2 button[type=submit]");
    await ob.pagina.fill("#porque", "Quero terminar o livro");
    await ob.pagina.fill("#minimo", "Ler uma página");
    await ob.pagina.click("#passo-3 button[type=submit]");
    await ob.pagina.click("#passo-4 button[type=submit]");
    await ob.pagina.click("#btn-comecar");
    await ob.pagina.waitForTimeout(1000);
    quer((await ob.pagina.evaluate(function () { return document.body.innerText; })).indexOf("Você já tem 3 missões ativas. Termine ou abandone uma para abrir outra.") !== -1 && /onboarding\.html/.test(ob.pagina.url()), "onboarding no limite: a frase não apareceu ou a tela saiu");
    var depois = await pedir("GET", "/api/missions", null, tk3);
    quer(Array.isArray(depois.json) && depois.json.length === antes.json.length, "onboarding no limite: criou missão");
    await ob.contexto.close();

    /* Comunidade trancada: n=3, n=1, sem missão; aberta com os 7 dias. */
    async function comunidade(email, largura) {
      var t = await abrir("comunidade.html?c=leitura", email, largura);
      var info = await t.pagina.evaluate(function () {
        var c = document.getElementById("caminho-post");
        var corpo = document.body.innerText;
        return {
          frases: (corpo.match(/Para participar,/g) || []).length,
          motivo: document.getElementById("motivo-post").textContent,
          role: document.getElementById("motivo-post").getAttribute("role"),
          caminho: c.hidden ? "" : c.textContent + " " + c.getAttribute("href"),
          apoiar: document.querySelectorAll(".btn-apoiar").length,
          apoiosTexto: document.querySelectorAll(".apoios-total").length,
          entrar: document.querySelectorAll(".btn-entrar").length,
          form: !document.getElementById("form-post").hidden,
          maratona: !document.getElementById("btn-maratona-entrar").hidden,
          denuncia: document.querySelectorAll(".btn-mais").length
        };
      });
      var m = await medir(t);
      info.scrollWidth = m.scrollWidth;
      info.luzes = m.luzes;
      semErros("comunidade " + email, t);
      await t.contexto.close();
      return info;
    }
    var c3 = await comunidade("merito-3@exemplo.com");
    quer(c3.frases === 1 && c3.motivo === "Para participar, cumpra 7 dias numa missão de Mente. Faltam 3." && c3.role === "status", "trancada n=3: " + JSON.stringify(c3));
    quer(/^Ir para a missão missao\.html\?missao=\d+$/.test(c3.caminho), "trancada n=3: caminho " + c3.caminho);
    quer(c3.apoiar === 0 && c3.apoiosTexto > 0 && c3.entrar === 0 && !c3.form && !c3.maratona, "trancada: ainda oferece apoiar, entrar, postar ou a Maratona " + JSON.stringify(c3));
    quer(c3.denuncia > 0, "trancada: a denúncia sumiu (tem de continuar)");
    quer(c3.luzes <= 1, "trancada: mais de uma luz");
    var c1 = await comunidade("merito-1@exemplo.com", 195);
    quer(c1.motivo === "Para participar, cumpra 7 dias numa missão de Mente. Falta 1." && c1.scrollWidth <= 195, "trancada n=1 a 200%: " + JSON.stringify(c1));
    var c0 = await comunidade("merito-sem@exemplo.com");
    quer(c0.motivo === "Para participar, comece uma missão de Mente e cumpra 7 dias." && /^Começar uma missão onboarding\.html/.test(c0.caminho), "sem missão da área: " + JSON.stringify(c0));
    var cOk = await comunidade("merito-ok@exemplo.com");
    quer(cOk.frases === 0 && cOk.form && cOk.apoiar > 0, "caso negado: com os 7 dias, a comunidade trancou " + JSON.stringify(cOk));

    /* Trancada: «{n} apoios» só texto (sem borda), o link com recuo, e os
       comentários abertos sem a frase «Você pode ler os comentários…». */
    var ct = await abrir("comunidade.html?c=leitura", "merito-3@exemplo.com");
    var cti = await ct.pagina.evaluate(function () {
      var a = document.querySelector(".apoios-so-texto");
      var l = document.getElementById("caminho-post");
      return { borda: a ? getComputedStyle(a).borderTopWidth : "sem", recuo: parseFloat(getComputedStyle(l).paddingLeft) };
    });
    quer(cti.borda === "0px" && cti.recuo >= 12, "trancada: apoios com borda ou link sem recuo " + JSON.stringify(cti));
    await ct.pagina.locator(".btn-comentarios").first().click();
    await ct.pagina.waitForTimeout(600);
    var ctc = await ct.pagina.evaluate(function () { return document.body.innerText; });
    quer(ctc.indexOf("Você pode ler os comentários") === -1 && (ctc.match(/Para participar,/g) || []).length === 1, "trancada: os comentários repetem a frase ou mostram «Você pode ler os comentários…»");
    await ct.contexto.close();

    /* Mock como o servidor: participar recusa (403), denunciar não. */
    var tkM = await token("merito-3@exemplo.com");
    /* Em Estudos ela não é membro; em Leitura já era (continua membro, mas trancada). */
    var entrar = await pedir("POST", "/api/communities/estudos/join", {}, tkM);
    quer(entrar.status === 403 && entrar.json.code === "participation_locked" && entrar.json.days_left === 3, "mock: entrar sem os 7 dias não deu 403 participation_locked");
    var postar = await pedir("POST", "/api/communities/leitura/posts", { content: "oi" }, tkM);
    quer(postar.status === 403 && postar.json.code === "participation_locked", "mock: postar sem os 7 dias não deu 403");
    var lista = await pedir("GET", "/api/communities/leitura/posts", null, tkM);
    var umPost = lista.json && Array.isArray(lista.json.posts) && lista.json.posts[0];
    if (umPost) {
      var denunciar = await pedir("POST", "/api/communities/leitura/posts/" + umPost.id + "/report", { reason: "spam" }, tkM);
      quer(denunciar.status !== 403, "a denúncia de quem só lê foi recusada (" + denunciar.status + ")");
    } else {
      falhas.push("mock: sem post para denunciar");
    }

    /* Maratona trancada: a frase uma vez, sem «Entrar na maratona». */
    var mt = await abrir("maratona.html?c=leitura&m=1", "merito-3@exemplo.com");
    var mti = await mt.pagina.evaluate(function () {
      return { frases: (document.body.innerText.match(/Para participar,/g) || []).length, entrar: !document.getElementById("btn-entrar").hidden, registrar: !document.getElementById("btn-registrar").hidden };
    });
    quer(mti.frases === 1 && !mti.entrar && !mti.registrar, "Maratona trancada: " + JSON.stringify(mti));
    semErros("Maratona", mt);
    await mt.contexto.close();
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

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
  console.log("ok: várias missões (aba Missões, Hoje com 1 a 3, foco, sem internet, Grande Irmão com Trocar missão, limite de 3) e comunidade por mérito (Faltam n, Falta 1, comece, denúncia aberta), com mutantes" +
    (navegadorRodou ? " e casos negados no navegador" : ""));
});
