/* Bloquear na Comunidade (PR 91 do servidor; plano do Vitrúvio, PR 0).
   1. Leitura: rotas sem corpo e sem user_id; textos (os do chat e os do
      servidor, mais uma frase nova); confirmação em dialog; cache v103.
   2. Navegador, com o mock: no post, «Bloquear esta pessoa» fica no «⋯»
      junto de «Denunciar» e não aparece no próprio post; no comentário, a
      pressão longa (ou o menu de contexto) abre Denunciar e Bloquear, sem
      Compartilhar, e o próprio comentário não tem; confirma antes, com o foco
      em «Cancelar»; só depois do 200 com blocked: true mostra a frase do
      servidor e recarrega a lista (o que a pessoa publicou some); toque duplo
      manda 1 pedido; 409, 503, 500, 404 not_found (recarrega), 404 sem code
      (rota fora do ar: nunca diz «Pronto»), 200 sem blocked e sem internet.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints (390 px, claro e escuro).
   Rode na raiz do repositório: node nexus-v2/dev/checar-bloquear-comunidade.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3471;
var PORTA_SITE = 3472;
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
var api = ler("api.js");
var blocoApi = (api.match(/bloquearPost: function[\s\S]*?\n  \/\* Só admin/) || [""])[0];
quer(/bloquearPost: function \(slug, postId\) \{\n    return nexusPedir\(caminhoComCenario\("\/api\/communities\/" \+ encodeURIComponent\(slug\) \+ "\/posts\/" \+ encodeURIComponent\(postId\) \+ "\/block"\), null, \{ metodo: "POST", auth: true \}\);/.test(api), "bloquearPost: rota, sem corpo, com login");
quer(/"\/comments\/" \+ encodeURIComponent\(commentId\) \+ "\/block";\n    return nexusPedir\(caminhoComCenario\(caminho\), null, \{ metodo: "POST", auth: true \}\);/.test(api), "bloquearComentario: rota, sem corpo, com login");
quer(blocoApi && !/user_?id/i.test(blocoApi.replace(/\/\*[\s\S]*?\*\//g, "")), "o pedido de bloqueio não pode levar user_id");
var textos = ler("comunidade-textos.js");
var ESPERADOS = {
  bloquear: "Bloquear esta pessoa",
  bloquearTitulo: "Bloquear esta pessoa?",
  bloquearTextoComunidade: "Você não vai mais ver o que essa pessoa publica na comunidade, e ela não vai ver o que você publica. Para desfazer, vá em Ajustes, Pessoas bloqueadas.",
  bloquearConfirmar: "Bloquear",
  bloqueando: "Bloqueando…",
  bloquearOk: "Pronto. Você não vai mais ver o que essa pessoa publica, e ela não vai ver o que você publica. Para desfazer, vá em Ajustes, Pessoas bloqueadas.",
  bloquearSemLista: "Pessoa bloqueada, mas a lista não atualizou. Toque em “Tentar de novo”.",
  fechar: "Fechar",
  bloquearSumiu: "Não encontramos este conteúdo. Ele pode ter sido removido.",
  bloquearMeu: "Este conteúdo é seu. Não dá para bloquear a si mesmo.",
  bloquearPar: "Vocês estão numa missão juntos. Para bloquear, use “Bloquear” no chat da missão: isso encerra a dupla e o outro lado fica sabendo que acabou.",
  bloquearErro: "Não foi possível bloquear agora. Tente de novo.",
  bloquearSemRede: "Sem internet. O bloqueio não foi feito.",
  bloquearIndisponivel: "O bloqueio ainda não está disponível. Tente de novo mais tarde."
};
/* As palavras do chat vêm de chat-textos.js (sem cópia); as outras ficam em
   comunidade-textos.js. */
var DO_CHAT = ["bloquear", "bloquearTitulo", "bloquearConfirmar", "bloqueando", "bloquearErro", "bloquearSemRede", "bloquearIndisponivel"];
var chat = ler("chat-textos.js");
Object.keys(ESPERADOS).forEach(function (k) {
  var linha = "    " + k + ": " + JSON.stringify(ESPERADOS[k]);
  if (DO_CHAT.indexOf(k) !== -1) {
    quer(chat.indexOf(linha) !== -1, "«" + ESPERADOS[k] + "» não é a frase do chat");
    quer(textos.indexOf("    " + k + ": ") === -1, k + ": copiado em comunidade-textos.js (use o do chat)");
  } else {
    quer(textos.indexOf(linha) !== -1, "texto " + k + " diferente do combinado");
  }
});
quer(/<script src="comunidade-textos\.js"><\/script>\n  <script src="chat-textos\.js"><\/script>/.test(ler("comunidade.html")), "comunidade.html precisa carregar chat-textos.js");
var comHtml = ler("comunidade.html");
quer(/<dialog class="folha dialogo-sair dialogo-bloquear" id="dialogo-bloquear" aria-labelledby="titulo-bloquear" aria-describedby="texto-bloquear">/.test(comHtml), "a confirmação precisa ser um dialog com título e texto");
quer(/id="alerta-bloquear" class="alerta" role="alert" hidden/.test(comHtml), "o erro do bloqueio precisa de role=alert");
quer(/id="aviso-bloqueio" role="status"/.test(comHtml), "a frase do servidor precisa de role=status");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v125"') !== -1, "o cache não está em nexus-v2-v125");
var css = ler("comunidade.css");
quer(/\.folha-mais \.btn-mais-bloquear \{\n  color: var\(--text\);\n\}/.test(css), "«Bloquear» no menu sem vermelho");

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
async function abrir(caminho, opcoes) {
  opcoes = opcoes || {};
  var s = await login(opcoes.email || "registrado@exemplo.com");
  var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  await contexto.addInitScript(function (dados) {
    try {
      if (!sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", dados.s.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(dados.s.user || {}));
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
  }, { s: s });
  var pedidos = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    /* Quem pediu: a página de origem (o Hoje também pede depois de voltar). */
    var de = "";
    try { de = route.request().frame().url(); } catch (e) { de = ""; }
    pedidos.push({ url: url, de: de });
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
  await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
  await pagina.waitForTimeout(300);
  return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
}
async function rotulosDasAbas(t) {
  return t.pagina.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#abas .aba"), function (a) { return a.textContent.trim(); }).join(",");
  });
}
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}

var FRASE_DUO = "O Duo e o Rival são só para maiores de 18 anos.";
var FRASE_TODOS = "A comunidade, o Duo e o Rival são só para maiores de 18 anos.";
var RESTO_IDADE = " Contas antigas podem confirmar aqui. A data serve só para conferir a idade e não é guardada.";

/* ---------- Desligado (abas.js servido com false) ---------- */

var PAGINA = "comunidade.html?c=leitura";
var SUCESSO = ESPERADOS.bloquearOk;

async function cenario(t, nome) {
  await t.pagina.evaluate(function (n) { window.NEXUS_CENARIO = n; }, nome);
}
async function contagem() {
  var r = await pedir("GET", "/api/dev/bloqueios-comunidade");
  return r.json;
}
/* Depois de cada caso, desfaz os bloqueios novos (como em Ajustes). */
async function desfazer(email) {
  var s = await login(email);
  async function pedirComToken(metodo, caminho) {
    return new Promise(function (resolve, reject) {
      var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: { Authorization: "Bearer " + s.token, Origin: "http://127.0.0.1:" + PORTA_SITE } }, function (res) {
        var bruto = "";
        res.on("data", function (p) { bruto += p; });
        res.on("end", function () { try { resolve(JSON.parse(bruto || "{}")); } catch (e) { resolve({}); } });
      });
      req.on("error", reject);
      req.end();
    });
  }
  var lista = await pedirComToken("GET", "/api/users/me/blocks");
  var blocos = (lista && lista.blocks) || [];
  for (var i = 0; i < blocos.length; i++) {
    if (blocos[i].username !== "Pessoa Leste" && blocos[i].username !== "Pessoa Oeste") await pedirComToken("DELETE", "/api/users/me/blocks/" + blocos[i].block_id);
  }
}
async function abrirMenuDoPost(t, id) {
  await t.pagina.click('.post[data-post="' + id + '"] .btn-mais');
  await t.pagina.waitForTimeout(150);
}
function estadoDoMenu() {
  function vis(sel) { var e = document.querySelector(sel); return !!e && !e.hidden && e.getClientRects().length > 0; }
  return { aberto: document.getElementById("folha-mais").open, compartilhar: vis("#btn-mais-compartilhar"), denunciar: vis("#btn-mais-denunciar"), bloquear: vis("#btn-mais-bloquear") };
}
async function confirmar(t) {
  await t.pagina.click("#btn-bloquear-confirmar");
  await t.pagina.waitForTimeout(700);
}
function textoVisivel(sel) {
  var e = document.querySelector(sel);
  return e && !e.hidden ? e.textContent.trim() : "";
}
async function postsNaTela(t) {
  return t.pagina.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll("#posts .post"), function (p) { return p.dataset.post; }); });
}

var CASOS = {};
CASOS.menuDoPost = async function (escuro) {
  var e = [];
  var t = await abrir(PAGINA, { escuro: escuro });
  await abrirMenuDoPost(t, "64");
  var m = await t.pagina.evaluate(estadoDoMenu);
  if (!m.aberto || !m.denunciar || !m.bloquear || !m.compartilhar) e.push("post de outra pessoa: o «⋯» precisa de Compartilhar, Denunciar e Bloquear " + JSON.stringify(m));
  var ordem = await t.pagina.evaluate(function () { var d = document.getElementById("btn-mais-denunciar"), b = document.getElementById("btn-mais-bloquear"); return d.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING; });
  if (!ordem) e.push("«Bloquear» precisa ficar junto de «Denunciar», logo depois");
  var cor = await t.pagina.evaluate(function () { return [getComputedStyle(document.getElementById("btn-mais-bloquear")).color, getComputedStyle(document.getElementById("btn-mais-fechar")).color]; });
  if (cor[0] !== cor[1]) e.push("«Bloquear» no menu não pode ser vermelho (" + cor[0] + ")");
  var alto = await t.pagina.evaluate(function () { return document.getElementById("btn-mais-bloquear").getBoundingClientRect().height; });
  if (alto < 44) e.push("«Bloquear» no menu com menos de 44 px");
  await print(t, "menu-post" + (escuro ? "-escuro" : ""));
  await t.pagina.click("#btn-mais-fechar");
  await abrirMenuDoPost(t, "50");
  var meu = await t.pagina.evaluate(estadoDoMenu);
  if (meu.bloquear || meu.denunciar) e.push("no próprio post não aparece Denunciar nem Bloquear " + JSON.stringify(meu));
  if (t.erros.length) e.push("erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
};
CASOS.bloqueiaPost = async function (escuro) {
  var e = [];
  var antes = (await contagem()).total;
  var t = await abrir(PAGINA, { escuro: escuro });
  await abrirMenuDoPost(t, "64");
  await t.pagina.click("#btn-mais-bloquear");
  await t.pagina.waitForTimeout(150);
  var d = await t.pagina.evaluate(function () {
    var dl = document.getElementById("dialogo-bloquear");
    return { aberto: dl.open, titulo: document.getElementById("titulo-bloquear").textContent, texto: document.getElementById("texto-bloquear").textContent, foco: document.activeElement ? document.activeElement.id : "" };
  });
  if (!d.aberto) e.push("«Bloquear» precisa pedir confirmação antes");
  if (d.titulo !== ESPERADOS.bloquearTitulo || d.texto !== ESPERADOS.bloquearTextoComunidade) e.push("a confirmação não diz o que acontece " + JSON.stringify(d));
  if (d.foco !== "btn-bloquear-cancelar") e.push("o foco começa em «Cancelar» (" + d.foco + ")");
  if ((await contagem()).total !== antes) e.push("bloqueou antes de confirmar");
  await print(t, "confirmar" + (escuro ? "-escuro" : ""));
  await cenario(t, "bloquear-lento");
  await t.pagina.dblclick("#btn-bloquear-confirmar");
  var ocupado = await t.pagina.evaluate(function () { var b = document.getElementById("btn-bloquear-confirmar"); return { busy: b.getAttribute("aria-busy"), dis: b.disabled, rotulo: b.textContent.trim() }; });
  if (ocupado.busy !== "true" || !ocupado.dis || ocupado.rotulo !== ESPERADOS.bloqueando) e.push("durante o envio o botão fica desligado e diz «Bloqueando…» " + JSON.stringify(ocupado));
  await t.pagina.waitForTimeout(1500);
  var c = await contagem();
  if (c.total - antes !== 1) e.push("toque duplo mandou " + (c.total - antes) + " pedidos");
  var ultimo = c.ultimos[c.ultimos.length - 1] || {};
  if (ultimo.caminho !== "/api/communities/leitura/posts/64/block") e.push("rota errada: " + ultimo.caminho);
  if (ultimo.corpo && Object.keys(ultimo.corpo).length) e.push("o pedido levou corpo: " + JSON.stringify(ultimo.corpo));
  var aviso = await t.pagina.evaluate(textoVisivel, "#aviso-bloqueio");
  if (aviso !== SUCESSO) e.push("depois do 200 aparece a frase do servidor (" + aviso + ")");
  var foco = await t.pagina.evaluate(function () { return document.activeElement ? document.activeElement.id : ""; });
  if (foco !== "aviso-bloqueio") e.push("o foco vai para a frase do servidor (" + foco + ")");
  var ids = await postsNaTela(t);
  if (ids.indexOf("64") !== -1) e.push("a lista não recarregou: o post de quem foi bloqueado continua");
  if (ids.indexOf("50") === -1) e.push("o próprio post sumiu depois do bloqueio");
  if (await t.pagina.evaluate(function () { return document.getElementById("dialogo-bloquear").open; })) e.push("a confirmação continua aberta depois do 200");
  await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  await print(t, "bloqueado" + (escuro ? "-escuro" : ""));
  if (t.erros.length) e.push("erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
};
async function falha(nome, esperado, extra) {
  var e = [];
  var antes = (await contagem()).total;
  var t = await abrir(PAGINA, {});
  await abrirMenuDoPost(t, "64");
  await t.pagina.click("#btn-mais-bloquear");
  await t.pagina.waitForTimeout(150);
  if (extra && extra.offline) await t.contexto.setOffline(true);
  else await cenario(t, nome);
  await confirmar(t);
  var alerta = await t.pagina.evaluate(textoVisivel, "#alerta-bloquear");
  var aviso = await t.pagina.evaluate(textoVisivel, "#aviso-bloqueio");
  if (aviso === SUCESSO || alerta === SUCESSO) e.push(nome + ": disse que bloqueou");
  if (extra && extra.recarrega) {
    if (aviso !== esperado) e.push(nome + ": a frase do servidor não aparece no topo (" + aviso + ")");
    if (await t.pagina.evaluate(function () { return document.getElementById("dialogo-bloquear").open; })) e.push(nome + ": a confirmação não fechou");
  } else {
    if (alerta !== esperado) e.push(nome + ": esperava «" + esperado + "» no diálogo, veio «" + alerta + "»");
    if (!(await t.pagina.evaluate(function () { return document.getElementById("dialogo-bloquear").open; }))) e.push(nome + ": a confirmação fechou com erro");
    var bot = await t.pagina.evaluate(function () { var b = document.getElementById("btn-bloquear-confirmar"); return !b.disabled && b.getAttribute("aria-busy") === "false"; });
    if (!bot) e.push(nome + ": o botão não voltou depois do erro");
    if ((await postsNaTela(t)).indexOf("64") === -1) e.push(nome + ": o post sumiu sem bloqueio");
  }
  var depois = (await contagem()).total;
  if (extra && extra.offline && depois !== antes) e.push(nome + ": sem internet não pode mandar pedido");
  if (extra && extra.print) await print(t, extra.print);
  if (extra && extra.depois) e = e.concat(await extra.depois(t));
  if (t.erros.length) e.push(nome + ": erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
}
/* A frase do servidor chega como ele manda (com « »); a cópia local só troca as aspas. */
CASOS.par = async function () {
  var e = await falha("bloquear-par", ESPERADOS.bloquearPar.replace("“Bloquear”", "«Bloquear»"), { print: "erro-par", depois: async function (t) {
    var b = await t.pagina.evaluate(function () {
      return { bloquear: !document.getElementById("btn-bloquear-confirmar").hidden, fechar: document.getElementById("btn-bloquear-cancelar").textContent.trim(), foco: document.activeElement ? document.activeElement.id : "" };
    });
    var r = [];
    if (b.bloquear || b.fechar !== ESPERADOS.fechar) r.push("par ativo: fica só «Fechar» depois do 409 " + JSON.stringify(b));
    if (b.foco !== "btn-bloquear-cancelar") r.push("par ativo: o foco vai para «Fechar»");
    /* Abrir de novo traz «Bloquear» e «Cancelar» de volta. */
    await t.pagina.click("#btn-bloquear-cancelar");
    await abrirMenuDoPost(t, "64");
    await t.pagina.click("#btn-mais-bloquear");
    await t.pagina.waitForTimeout(150);
    var c = await t.pagina.evaluate(function () { return { bloquear: !document.getElementById("btn-bloquear-confirmar").hidden, cancelar: document.getElementById("btn-bloquear-cancelar").textContent.trim() }; });
    if (!c.bloquear || c.cancelar !== "Cancelar") r.push("par ativo: ao abrir de novo, «Bloquear» e «Cancelar» não voltaram " + JSON.stringify(c));
    return r;
  } });
  return e;
};
/* Esc duas vezes no meio do envio não fecha; o erro aparece. */
CASOS.escEnviando = async function () {
  var e = [];
  var t = await abrir(PAGINA, {});
  await abrirMenuDoPost(t, "64");
  await t.pagina.click("#btn-mais-bloquear");
  await t.pagina.waitForTimeout(150);
  await cenario(t, "bloquear-lento-bloquear-erro");
  await t.pagina.click("#btn-bloquear-confirmar");
  await t.pagina.waitForTimeout(80);
  await t.pagina.keyboard.press("Escape");
  await t.pagina.waitForTimeout(60);
  await t.pagina.keyboard.press("Escape");
  await t.pagina.waitForTimeout(60);
  if (!(await t.pagina.evaluate(function () { return document.getElementById("dialogo-bloquear").open; }))) e.push("Esc fechou a confirmação no meio do envio");
  await t.pagina.waitForTimeout(1200);
  var alerta = await t.pagina.evaluate(textoVisivel, "#alerta-bloquear");
  if (alerta !== "Não foi possível bloquear agora. Tente de novo daqui a pouco.") e.push("depois do Esc, o erro não aparece (" + alerta + ")");
  await t.contexto.close();
  return e;
};
/* 200 e a recarga falha: diz que bloqueou e que a lista não atualizou. */
CASOS.recargaFalha = async function () {
  var e = [];
  var t = await abrir(PAGINA, {});
  var cortar = false;
  await t.contexto.route(/http:\/\/localhost:3000\/api\/communities\/leitura(\?|$)/, async function (route) {
    if (cortar) return route.abort();
    return route.fallback();
  });
  await abrirMenuDoPost(t, "64");
  await t.pagina.click("#btn-mais-bloquear");
  await t.pagina.waitForTimeout(150);
  cortar = true;
  await confirmar(t);
  var estado = await t.pagina.evaluate(function () {
    return { aviso: !document.getElementById("vista-aviso").hidden, texto: (document.getElementById("alerta").textContent || "").trim() };
  });
  if (!estado.aviso || estado.texto !== ESPERADOS.bloquearSemLista) e.push("recarga falhou: a tela não diz que bloqueou e que a lista não atualizou " + JSON.stringify(estado));
  await t.contexto.close();
  return e;
};
CASOS.indisponivel = function () { return falha("bloquear-503", "Ainda não dá para bloquear pessoas. Tente de novo mais tarde."); };
CASOS.erro = function () { return falha("bloquear-erro", "Não foi possível bloquear agora. Tente de novo daqui a pouco."); };
CASOS.semRota = function () { return falha("bloquear-sem-rota", ESPERADOS.bloquearIndisponivel); };
CASOS.vazio = function () { return falha("bloquear-vazio", ESPERADOS.bloquearErro); };
CASOS.semRede = function () { return falha("sem internet", ESPERADOS.bloquearSemRede, { offline: true, print: "sem-internet" }); };
CASOS.sumiu = function () { return falha("bloquear-sumiu", ESPERADOS.bloquearSumiu, { recarrega: true }); };
CASOS.comentario = async function (escuro) {
  var e = [];
  var antes = (await contagem()).total;
  var t = await abrir(PAGINA, { escuro: escuro });
  await t.pagina.click('#posts .post[data-post="64"] .btn-comentarios');
  await t.pagina.waitForTimeout(600);
  var n = await t.pagina.locator('.post[data-post="64"] .comentario').count();
  if (!n) { e.push("comentário: os comentários não abriram"); await t.contexto.close(); return e; }
  var semBotao = await t.pagina.evaluate(function () {
    return Array.prototype.some.call(document.querySelectorAll(".comentario"), function (c) {
      var nome = c.querySelector(".comentario-autor");
      return nome && nome.textContent === "Você" && c.querySelector(".btn-bloquear-comentario");
    });
  });
  if (semBotao) e.push("comentário: o próprio comentário tem «Bloquear»");
  var teclado = await t.pagina.evaluate(function () {
    var b = document.querySelector('.post[data-post="64"] .comentario .btn-bloquear-comentario');
    return b ? { texto: b.textContent, desc: b.getAttribute("aria-describedby") || "", popup: b.getAttribute("aria-haspopup") } : null;
  });
  if (!teclado || teclado.texto !== ESPERADOS.bloquear || !teclado.desc || teclado.popup !== "dialog") e.push("comentário: falta «Bloquear esta pessoa» para teclado e leitor de tela " + JSON.stringify(teclado));
  var autor = await t.pagina.evaluate(function () { var c = document.querySelector('.post[data-post="64"] .comentario .comentario-autor'); return c ? c.textContent : ""; });
  await t.pagina.locator('.post[data-post="64"] .comentario .comentario-texto').first().click({ button: "right" });
  await t.pagina.waitForTimeout(200);
  var m = await t.pagina.evaluate(estadoDoMenu);
  if (!m.aberto || !m.denunciar || !m.bloquear || m.compartilhar) e.push("comentário: a pressão longa abre Denunciar e Bloquear, sem Compartilhar " + JSON.stringify(m));
  await print(t, "menu-comentario" + (escuro ? "-escuro" : ""));
  await t.pagina.click("#btn-mais-bloquear");
  await t.pagina.waitForTimeout(150);
  if (!(await t.pagina.evaluate(function () { return document.getElementById("dialogo-bloquear").open; }))) e.push("comentário: «Bloquear» não pediu confirmação");
  await confirmar(t);
  var c = await contagem();
  var ultimo = c.ultimos[c.ultimos.length - 1] || {};
  if (c.total - antes !== 1 || !/^\/api\/communities\/leitura\/posts\/64\/comments\/\d+\/block$/.test(ultimo.caminho || "")) e.push("comentário: rota errada " + ultimo.caminho);
  if (ultimo.corpo && Object.keys(ultimo.corpo).length) e.push("comentário: o pedido levou corpo");
  if ((await t.pagina.evaluate(textoVisivel, "#aviso-bloqueio")) !== SUCESSO) e.push("comentário: sem a frase do servidor");
  /* estante_baixa também tem post na lista: some depois do bloqueio. */
  if (autor === "estante_baixa" && (await postsNaTela(t)).indexOf("63") !== -1) e.push("comentário: a lista não recarregou sem a pessoa");
  if (t.erros.length) e.push("comentário: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
};

var MUTANTES = [
  { nome: "409 deixa «Bloquear»", arquivo: "comunidade.js", de: "    botao.hidden = true;\n", para: "", casos: ["par"] },
  { nome: "Esc fecha no envio", arquivo: "comunidade.js", de: '    if (evento.key === "Escape" && dialogo.open && enviando()) evento.preventDefault();', para: "", casos: ["escEnviando"] },
  { nome: "recarga falha sem dizer que bloqueou", arquivo: "comunidade.js", de: "      mostrarAviso(document.getElementById(\"alerta\"), \"falha\", T.bloquearSemLista);", para: "", casos: ["recargaFalha"] },
  { nome: "Bloquear no próprio post", arquivo: "comunidade.js", de: "  if (bloquear) bloquear.hidden = ehMeu(post);", para: "  if (bloquear) bloquear.hidden = false;", casos: ["menuDoPost"] },
  { nome: "sem confirmação", arquivo: "comunidade.js", de: '  document.getElementById("btn-bloquear-cancelar").focus();\n}', para: '  document.getElementById("btn-bloquear-cancelar").focus();\n  confirmarBloqueio();\n}', casos: ["bloqueiaPost"] },
  { nome: "foco em Bloquear", arquivo: "comunidade.js", de: '  document.getElementById("btn-bloquear-cancelar").focus();\n}', para: '  document.getElementById("btn-bloquear-confirmar").focus();\n}', casos: ["bloqueiaPost"] },
  { nome: "toque duplo", arquivo: "comunidade.js", de: '  botao.disabled = ligado;\n  botao.setAttribute("aria-busy", ligado ? "true" : "false");\n  botao.querySelector(".btn-rotulo").textContent = ligado ? TX.bloqueando', para: '  botao.disabled = false;\n  botao.querySelector(".btn-rotulo").textContent = ligado ? TX.bloqueando', casos: ["bloqueiaPost"] },
  { nome: "manda user_id", arquivo: "api.js", de: '"/block"), null, { metodo: "POST", auth: true });', para: '"/block"), { user_id: 1 }, { metodo: "POST", auth: true });', casos: ["bloqueiaPost"] },
  { nome: "não recarrega", arquivo: "comunidade.js", de: "async function recarregarComAviso(texto, bloqueou) {\n  await carregar();", para: "async function recarregarComAviso(texto, bloqueou) {", casos: ["bloqueiaPost"] },
  { nome: "frase local no lugar da do servidor", arquivo: "comunidade.js", de: 'typeof dados.message === "string" && dados.message ? dados.message : T.bloquearOk', para: '"Bloqueado."', casos: ["bloqueiaPost"] },
  { nome: "200 sem blocked conta", arquivo: "comunidade.js", de: "  if (resultado.ok && dados.blocked === true) {", para: "  if (resultado.ok) {", casos: ["vazio"] },
  { nome: "rota fora do ar parece sumiço", arquivo: "comunidade.js", de: '  if (resultado.status === 404 && codigo === "not_found") {', para: "  if (resultado.status === 404) {", casos: ["semRota"] },
  { nome: "409 sem a frase do servidor", arquivo: "comunidade.js", de: '    mostrarAviso(alerta, "falha", resultado.erro || T.bloquearPar);', para: '    mostrarAviso(alerta, "falha", TX.bloquearErro);', casos: ["par"] },
  { nome: "503 genérico", arquivo: "comunidade.js", de: '  if (resultado.status === 503) return mostrarAviso(alerta, "falha", resultado.erro || TX.bloquearIndisponivel);', para: '  if (resultado.status === 503) return mostrarAviso(alerta, "falha", TX.bloquearErro);', casos: ["indisponivel"] },
  { nome: "sem internet com frase de erro", arquivo: "comunidade.js", de: '  if (semRedeAgora()) return mostrarAviso(alerta, "rede", TX.bloquearSemRede);\n  var alvo = alvoDoBloqueio;', para: '  if (semRedeAgora()) return mostrarAviso(alerta, "rede", TX.bloquearErro);\n  var alvo = alvoDoBloqueio;', casos: ["semRede"] },
  { nome: "Compartilhar no comentário", arquivo: "comunidade.js", de: "  if (compartilhar) compartilhar.hidden = !!doComentario;", para: "  if (compartilhar) compartilhar.hidden = false;", casos: ["comentario"] },
  { nome: "comentário pela rota do post", arquivo: "comunidade.js", de: "      await NexusApi.bloquearComentario(slugAtual, alvo.post.id, alvo.comentario.id) :", para: "      await NexusApi.bloquearPost(slugAtual, alvo.post.id) :", casos: ["comentario"] },
  { nome: "pressão longa só denuncia", arquivo: "comunidade.js", de: '    var bloquear = item.querySelector(".btn-bloquear-comentario");\n    if (!bloquear) {', para: "    var bloquear = null;\n    if (!bloquear) {", casos: ["comentario"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      erros = erros.concat(await CASOS[nomes[i]](escuro));
    } catch (erro) {
      erros.push(nomes[i] + ": " + erro.message.split("\n")[0]);
    } finally {
      /* Cada caso começa sem bloqueio novo. */
      await desfazer("registrado@exemplo.com");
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
    falhas = falhas.concat(await rodarCasos(Object.keys(CASOS), false));
    falhas = falhas.concat(await rodarCasos(["menuDoPost", "bloqueiaPost", "comentario"], true));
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
  console.log("ok: bloquear na Comunidade (post pelo «⋯», comentário pela pressão longa e pelo teclado, confirmação antes, frase do servidor e lista recarregada só depois do 200, toque duplo, 409, 503, 500, 404 not_found, rota fora do ar, 200 sem blocked, sem internet, sem user_id), " + reprovados + " mutantes reprovados, claro e escuro");
});
