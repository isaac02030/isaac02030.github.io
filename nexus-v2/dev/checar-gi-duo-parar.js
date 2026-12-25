/* Parar de usar o Grande Irmão da dupla (beta-4). Desenho da Clara em
   visual/beta-4/botao-desistir-gi-duo.md; frases aprovadas pelo Isaac em
   11/12 (memoria/decisoes/2026-12-11-beta-4-frases-botao.md); rota
   DELETE /api/assistant/duo/:missionId/consent (PR 75 do servidor).
   1. Estrutura: as frases exatas num lugar só (grande-irmao-duo-textos.js);
      o botão no fim da tela, depois das notas, link de texto na cor da tinta,
      sem luz e sem vermelho; a confirmação é tela própria com «Voltar», título
      com tabindex=-1, «Manter como está» principal e «Apagar e parar» com
      contorno; erro em role=alert e sucesso em role=status; só textContent;
      api.js manda DELETE em /consent; cache nexus-v2-v125.
   2. No navegador, com o mock (porta própria, um mock novo por rodada):
      - sem aceite, o botão não existe; com aceite, aparece depois das notas;
      - «Manter como está» e «Voltar» não apagam nada e o foco volta ao botão;
      - «Apagar e parar»: um DELETE só, a tela volta ao aceite (sem o botão),
        o aviso «Pronto…» uma vez, as minhas perguntas somem e as do par ficam;
      - erro 500 e 503: fica na confirmação com a frase aprovada (no 503, a do
        servidor embaixo, como vem), o botão volta ao normal e NADA some (não
        finge que apagou);
      - sem internet (aparelho e ?rede=off): nada é enviado;
      - enviando: botão desabilitado e aria-busy, dois toques = um pedido;
      - casos negados: sem login (a tela manda para o início), outra pessoa
        (404 na rota), ex-participante (tela «sem par», sem botão).
      Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda os prints a 390 px, claro e escuro (botão,
   confirmação, sucesso, erro, sem internet) e provas.json nessa pasta.
   Rode na raiz do repositório: node nexus-v2/dev/checar-gi-duo-parar.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3193;
var PORTA_SITE = 3194;
var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Estrutura ---------- */
var APROVADAS = {
  desistir: "Parar de usar o Grande Irmão da dupla",
  desistirTitulo: "Parar de usar o Grande Irmão da dupla?",
  desistirTexto: "Vamos apagar as suas perguntas e as respostas a elas das notas da dupla. O que {Nome} já leu não se desfaz. As perguntas de {Nome} continuam. Você pode aceitar de novo quando quiser.",
  manter: "Manter como está",
  apagar: "Apagar e parar",
  desistiuOk: "Pronto. Suas perguntas foram apagadas.",
  desistirErro: "Não deu certo agora. Nada foi apagado. Tente de novo."
};
var FRASE_NOVA_ACEITE = "Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois.";
var ctxTextos = { window: {} };
vm.runInNewContext(ler("grande-irmao-duo-textos.js"), ctxTextos);
var G = ctxTextos.window.NexusGiDuo;
Object.keys(APROVADAS).forEach(function (k) {
  quer(G.TEXTOS[k] === APROVADAS[k], "frase «" + k + "» diferente da aprovada: " + JSON.stringify(G.TEXTOS[k]));
});
quer(/ Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois\.$/.test(G.TEXTOS.aceiteTexto), "o aceite não termina com a frase nova aprovada");
/* As páginas legais (geradas) citam o nome do botão de propósito (Política, 5-B). */
fs.readdirSync(raiz).filter(function (n) { return /\.(js|html)$/.test(n) && ["grande-irmao-duo-textos.js", "privacidade.html", "termos.html"].indexOf(n) === -1; }).forEach(function (nome) {
  var t = semComentarios(ler(nome));
  ["Parar de usar o Grande Irmão", "Nada foi apagado", "Suas perguntas foram apagadas", "Apagar e parar", "Manter como está"].forEach(function (f) {
    quer(t.indexOf(f) === -1, "«" + f + "» escrita em " + nome + " (fica só em grande-irmao-duo-textos.js)");
  });
});
var html = semComentarios(ler("grande-irmao-duo.html"));
var js = semComentarios(ler("grande-irmao-duo.js"));
var css = ler("grande-irmao-duo.css");
var iNotasFim = html.indexOf("</section>", html.indexOf('id="notas"'));
var iBloco = html.indexOf('id="bloco-desistir"');
quer(iBloco > iNotasFim && iBloco < html.indexOf('id="vista-desistir"'), "o botão não fica no fim da tela, depois das notas");
quer(/<div class="desistir-gi-duo" id="bloco-desistir" hidden>\s*<button type="button" class="btn btn-texto btn-desistir" id="btn-desistir" data-texto-gi-duo="desistir"><\/button>/.test(html), "o botão não é link de texto (btn btn-texto) escondido de início");
quer(/<section class="vista vista-desistir" id="vista-desistir" aria-labelledby="desistir-titulo" hidden>/.test(html), "falta a confirmação em tela própria");
quer(/<button type="button" class="btn btn-texto topo-voltar" id="btn-desistir-voltar" data-texto-chat="voltar" hidden>Voltar<\/button>/.test(html) && /<h1 class="titulo" id="desistir-titulo" tabindex="-1" data-texto-gi-duo="desistirTitulo"><\/h1>/.test(html), "a confirmação sem «Voltar» no topo ou sem o título focável");
quer(/id="alerta-desistir" class="alerta alerta-neutro" role="alert" hidden/.test(html), "o erro da confirmação não tem role=alert");
quer(/class="aviso-desistiu" id="desistiu-ok" role="status" tabindex="-1" hidden/.test(html), "o aviso de sucesso não tem role=status");
quer(/<button type="button" class="btn btn-primario" id="btn-manter" data-texto-gi-duo="manter"><\/button>/.test(html), "«Manter como está» não é o botão principal");
quer(/<button type="button" class="btn btn-secundario" id="btn-apagar" aria-busy="false" data-texto-gi-duo="apagar"><\/button>/.test(html), "«Apagar e parar» não é o de contorno com aria-busy");
var trechoNovo = html.slice(html.indexOf('id="bloco-desistir"') - 40);
quer(!/btn-luz|perigo|danger|alerta-erro|icone|<svg/.test(trechoNovo.slice(0, trechoNovo.indexOf("</main>"))), "o botão ou a confirmação com luz, vermelho ou ícone");
var cssNovo = css.slice(css.indexOf("Parar de usar (beta-4"));
quer(/\.btn-desistir \{[^}]*color: var\(--text\);/.test(cssNovo), "o botão não está na cor da tinta");
quer(!/danger|red|#c|#d|#e|#f/i.test(cssNovo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/border-soft|text/g, "")), "cor de alarme no CSS novo");
quer(/\.desistir-gi-duo \{[^}]*border-top: 1px solid var\(--border-soft\);/.test(cssNovo), "falta a linha fina acima do botão");
quer(/\.topo-gi-duo\[hidden\] \{\s*display: none;/.test(css), "o topo da tela não some na confirmação");
quer(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js), "texto só por textContent");
quer(!/localStorage|sessionStorage|indexedDB|caches\./.test(js), "grande-irmao-duo.js não guarda nada no aparelho");
quer(/retirarGiDuo: function \(missaoId\) \{\s*return nexusPedir\(caminhoComCenario\("\/api\/assistant\/duo\/" \+ encodeURIComponent\(missaoId\) \+ "\/consent"\), null, \{ metodo: "DELETE", auth: true \}\);/.test(ler("api.js")), "api.js: «Apagar e parar» não manda DELETE em /consent com login");
quer(/Access-Control-Allow-Methods": "[^"]*DELETE/.test(ler("dev/mock-api.js")), "o mock não libera DELETE");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v125"') !== -1, "o cache não está em nexus-v2-v125");

/* ---------- 2. Navegador ---------- */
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
var mutacao = null;
var mutacaoAplicada = false;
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
/* Um mock novo por rodada: os testes mudam o estado das contas. O mock
   anterior tem de ter saído (porta livre) antes de subir o próximo; se o
   mock cair no meio, a rodada não vale (erro de infraestrutura). */
var mockCaiu = false;
async function comMock(fn) {
  await portaLivre(50);
  var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
    env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
    stdio: "ignore"
  });
  var saiu = new Promise(function (r) { filho.once("exit", function () { mockCaiu = true; r(); }); });
  mockCaiu = false;
  sessoes = {};
  try {
    await esperarMock(50);
    var resultado = await fn();
    if (mockCaiu) throw new Error("o mock caiu no meio da rodada");
    return resultado;
  } finally {
    filho.kill();
    var forca = setTimeout(function () { try { filho.kill("SIGKILL"); } catch (e) {} }, 3000);
    await saiu;
    clearTimeout(forca);
  }
}
function portaLivre(n) {
  return pedir("GET", "/api/notifications/vapid-key").then(function () {
    if (n <= 0) throw new Error("a porta " + PORTA + " continua ocupada");
    return new Promise(function (r) { setTimeout(r, 100); }).then(function () { return portaLivre(n - 1); });
  }, function () { return null; });
}
/* Erro que não é do site (o mock não respondeu): a rodada não vale. */
function deInfra(msg) {
  return /login de .* sem token|ECONNREFUSED|ECONNRESET|mock não subiu|o mock caiu/.test(msg);
}
var sessoes = {};
async function login(email) {
  if (sessoes[email]) return sessoes[email];
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  sessoes[email] = r.json;
  return r.json;
}
async function missaoDe(email) {
  var s = await login(email);
  var r = await pedir("GET", "/api/missions", null, s.token);
  var lista = Array.isArray(r.json) ? r.json : [];
  return lista[0] ? String(lista[0].id) : "";
}

function lerTela() {
  function vis(id) {
    var e = document.getElementById(id);
    return !!e && !e.hidden && e.getClientRects().length > 0;
  }
  function txt(id) {
    var e = document.getElementById(id);
    return e && vis(id) ? e.textContent.trim() : "";
  }
  var botao = document.getElementById("btn-desistir");
  var notas = document.getElementById("notas");
  var enviar = document.getElementById("btn-enviar");
  var apagar = document.getElementById("btn-apagar");
  return {
    url: location.pathname,
    vista: ["carregando", "erro", "sem-par", "gi", "desistir"].filter(function (v) { var e = document.getElementById("vista-" + v); return e && !e.hidden; }).join(","),
    topo: vis("topo-gi"),
    botao: vis("btn-desistir") ? botao.textContent : "",
    botaoDepoisDasNotas: vis("btn-desistir") && notas ? notas.getBoundingClientRect().bottom <= botao.getBoundingClientRect().top : null,
    distanciaDoEnviar: vis("btn-desistir") && enviar && vis("btn-enviar") ? botao.getBoundingClientRect().top - enviar.getBoundingClientRect().bottom : null,
    corBotao: botao ? getComputedStyle(botao).color : "",
    corTexto: getComputedStyle(document.body).color,
    alturaBotao: vis("btn-desistir") ? botao.getBoundingClientRect().height : null,
    aceite: vis("form-aceite"),
    perguntar: vis("perguntar"),
    titulo: txt("desistir-titulo"),
    texto: txt("desistir-texto"),
    manter: txt("btn-manter"),
    apagar: txt("btn-apagar"),
    apagarOcupado: apagar ? apagar.getAttribute("aria-busy") : null,
    apagarDesabilitado: apagar ? apagar.disabled : null,
    alturas: ["btn-manter", "btn-apagar", "btn-desistir-voltar"].map(function (id) { return vis(id) ? Math.round(document.getElementById(id).getBoundingClientRect().height) : null; }),
    alerta: vis("alerta-desistir") ? Array.prototype.map.call(document.querySelectorAll("#alerta-desistir p"), function (p) { return p.textContent; }) : [],
    ok: txt("desistiu-ok"),
    aceiteTexto: txt("aceite-texto"),
    semPar: txt("texto-sem-par"),
    foco: document.activeElement ? document.activeElement.id : "",
    notas: Array.prototype.map.call(document.querySelectorAll("#lista-notas .nota .nota-quem"), function (q) { return q.textContent; }),
    luzes: Array.prototype.filter.call(document.querySelectorAll("main .btn-luz"), function (e) { return e.getClientRects().length > 0; }).map(function (e) { return e.id; }),
    scrollWidth: document.documentElement.scrollWidth
  };
}

var navegadorRodou = false;
var provas = { tarefa: "Parar de usar o Grande Irmão da dupla (beta-4)", desenho: "visual/beta-4/botao-desistir-gi-duo.md", decisao: "memoria/decisoes/2026-12-11-beta-4-frases-botao.md", servidor: "nexus-backend PR 75 (DELETE /api/assistant/duo/:id/consent)", estados: {}, prints: [] };
var navegador = null;

async function abrir(caminho, email, escuro, largura) {
  var s = email ? await login(email) : null;
  var contexto = await navegador.newContext({ viewport: { width: largura || 390, height: 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: escuro ? "dark" : "light" });
  await contexto.addInitScript(function (sessao) {
    try {
      if (sessao && !sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", sessao.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(sessao.user || {}));
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
  }, s);
  var pedidos = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    pedidos.push({ url: url, metodo: route.request().method() });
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
  await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + (escuro ? "escuro" : "claro"), { waitUntil: "networkidle" });
  await pagina.waitForTimeout(250);
  return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
}
async function abrirGi(email, escuro, extra) {
  var id = await missaoDe(email);
  return abrir("grande-irmao-duo.html?missao=" + id + (extra || ""), email, escuro);
}
function deletes(t) {
  return t.pedidos.filter(function (p) { return p.metodo === "DELETE" && /\/api\/assistant\/duo\/[^/]+\/consent/.test(p.url); });
}
var EU = "Você perguntou";
var PAR = "Ana perguntou";

var TESTES = {
  semAceite: async function () {
    var e = [];
    var t = await abrirGi("gi-aceite-2@exemplo.com");
    var g = await t.pagina.evaluate(lerTela);
    if (!g.aceite) e.push("sem aceite: a tela de aceite não apareceu");
    if (g.botao) e.push("sem aceite: o botão de parar apareceu antes do aceite");
    if (g.aceiteTexto.slice(-FRASE_NOVA_ACEITE.length) !== FRASE_NOVA_ACEITE) e.push("sem aceite: o aceite sem a frase nova: " + g.aceiteTexto);
    /* Depois de aceitar, o botão aparece. */
    await t.pagina.click("#aceite-rotulo");
    await t.pagina.click("#btn-continuar");
    await t.pagina.waitForTimeout(400);
    g = await t.pagina.evaluate(lerTela);
    if (g.botao !== APROVADAS.desistir) e.push("sem aceite: depois de aceitar, o botão não apareceu");
    if (t.erros.length) e.push("sem aceite: erro de script " + t.erros.join("; "));
    provas.estados.semAceite = g;
    await t.contexto.close();
    return e;
  },
  apagar: async function () {
    var e = [];
    var t = await abrirGi("gi-duo-2@exemplo.com");
    var g = await t.pagina.evaluate(lerTela);
    if (g.botao !== APROVADAS.desistir) e.push("apagar: o botão não aparece com o aceite feito (" + g.botao + ")");
    if (g.botaoDepoisDasNotas !== true) e.push("apagar: o botão não fica depois das notas");
    if (!(g.distanciaDoEnviar > 150)) e.push("apagar: o botão perto de «Enviar para os dois» (" + g.distanciaDoEnviar + " px)");
    if (g.corBotao !== g.corTexto) e.push("apagar: o botão não está na cor da tinta (" + g.corBotao + ")");
    if (!(g.alturaBotao >= 44)) e.push("apagar: o botão com menos de 44 px (" + g.alturaBotao + ")");
    if (JSON.stringify(g.notas) !== JSON.stringify([PAR, EU, PAR])) e.push("apagar: notas de início " + JSON.stringify(g.notas));
    /* Revisão da Clara (PR 89): um fio só acima do botão. */
    var fios = await t.pagina.evaluate(function () {
      var ultima = document.querySelector("#lista-notas .nota:last-child");
      return { nota: ultima ? getComputedStyle(ultima).borderBottomWidth : "", bloco: getComputedStyle(document.getElementById("bloco-desistir")).borderTopWidth };
    });
    if (fios.nota !== "0px" || fios.bloco !== "1px") e.push("apagar: mais de um fio acima do botão " + JSON.stringify(fios));
    provas.estados.botao = g;
    /* Abrir e «Manter como está»: nada é apagado. */
    await t.pagina.click("#btn-desistir");
    await t.pagina.waitForTimeout(150);
    g = await t.pagina.evaluate(lerTela);
    if (g.vista !== "desistir" || g.topo) e.push("apagar: a confirmação não é tela própria (" + g.vista + ", topo " + g.topo + ")");
    if (g.titulo !== APROVADAS.desistirTitulo) e.push("apagar: título " + g.titulo);
    if (g.texto !== APROVADAS.desistirTexto.split("{Nome}").join("Ana")) e.push("apagar: texto " + g.texto);
    if (g.manter !== APROVADAS.manter || g.apagar !== APROVADAS.apagar) e.push("apagar: botões " + g.manter + " / " + g.apagar);
    if (g.foco !== "desistir-titulo") e.push("apagar: o foco não foi ao título (" + g.foco + ")");
    if (g.luzes.length) e.push("apagar: confirmação com luz " + JSON.stringify(g.luzes));
    if (g.alturas.some(function (a) { return !(a >= 44); })) e.push("apagar: alvo com menos de 44 px " + JSON.stringify(g.alturas));
    provas.estados.confirmacao = g;
    await t.pagina.click("#btn-manter");
    await t.pagina.waitForTimeout(150);
    g = await t.pagina.evaluate(lerTela);
    if (g.vista !== "gi" || !g.perguntar) e.push("apagar: «Manter como está» não voltou à tela com o aceite");
    if (g.foco !== "btn-desistir") e.push("apagar: depois de «Manter», o foco não voltou ao botão (" + g.foco + ")");
    /* «Voltar» também não apaga. */
    await t.pagina.click("#btn-desistir");
    await t.pagina.click("#btn-desistir-voltar");
    await t.pagina.waitForTimeout(150);
    g = await t.pagina.evaluate(lerTela);
    if (g.vista !== "gi" || g.foco !== "btn-desistir") e.push("apagar: «Voltar» não voltou ao botão (" + g.vista + ", " + g.foco + ")");
    if (deletes(t).length) e.push("apagar: «Manter» ou «Voltar» mandou o DELETE");
    /* «Apagar e parar». */
    await t.pagina.click("#btn-desistir");
    await t.pagina.click("#btn-apagar");
    await t.pagina.waitForTimeout(600);
    g = await t.pagina.evaluate(lerTela);
    if (deletes(t).length !== 1) e.push("apagar: esperado um DELETE, foram " + deletes(t).length);
    if (g.vista !== "gi" || !g.aceite || g.perguntar) e.push("apagar: não voltou ao estado sem aceite (" + g.vista + ", aceite " + g.aceite + ")");
    if (g.botao) e.push("apagar: o botão continuou depois de parar");
    if (g.ok !== APROVADAS.desistiuOk) e.push("apagar: aviso de sucesso «" + g.ok + "»");
    /* Revisão da Clara (PR 89): o aviso tem fio e respiro antes do aceite. */
    var separado = await t.pagina.evaluate(function () {
      var a = document.getElementById("desistiu-ok"), b = document.getElementById("aceite-texto");
      return { fio: getComputedStyle(a).borderBottomWidth, vao: Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) };
    });
    if (separado.fio !== "1px" || !(separado.vao >= 16)) e.push("apagar: o aviso de sucesso não está separado do aceite " + JSON.stringify(separado));
    if (g.foco !== "desistiu-ok") e.push("apagar: o foco não foi ao aviso (" + g.foco + ")");
    if (g.notas.indexOf(EU) !== -1 || JSON.stringify(g.notas) !== JSON.stringify([PAR, PAR])) e.push("apagar: as notas depois " + JSON.stringify(g.notas) + " (as minhas somem, as do par ficam)");
    if (g.aceiteTexto.slice(-FRASE_NOVA_ACEITE.length) !== FRASE_NOVA_ACEITE) e.push("apagar: o aceite de novo sem a frase nova");
    provas.estados.sucesso = g;
    /* De novo, do zero: o servidor também não tem mais o aceite. */
    await t.pagina.reload({ waitUntil: "networkidle" });
    await t.pagina.waitForTimeout(250);
    g = await t.pagina.evaluate(lerTela);
    if (!g.aceite || g.botao || g.ok) e.push("apagar: ao abrir de novo, o aceite, o botão ou o aviso estão errados");
    if (g.notas.indexOf(EU) !== -1) e.push("apagar: ao abrir de novo, as minhas perguntas voltaram");
    if (t.erros.length) e.push("apagar: erro de script " + t.erros.join("; "));
    await t.contexto.close();
    return e;
  },
  /* 500: a frase do servidor é genérica e repetiria a aprovada; só a aprovada. */
  erro500: async function () { return erroDoServidor("gi-parar-erro-2@exemplo.com", "", "erro500"); },
  erro503: async function () { return erroDoServidor("gi-parar-503-2@exemplo.com", "O Grande Irmão da dupla ainda não está disponível. Tente de novo mais tarde.", "erro503"); },
  semInternet: async function () {
    var e = [];
    /* O aparelho sem rede. */
    var t = await abrirGi("gi-duo-3@exemplo.com");
    await t.pagina.click("#btn-desistir");
    await t.contexto.setOffline(true);
    await t.pagina.click("#btn-apagar");
    await t.pagina.waitForTimeout(400);
    var g = await t.pagina.evaluate(lerTela);
    if (deletes(t).length) e.push("sem internet: o DELETE foi enviado");
    if (g.vista !== "desistir" || JSON.stringify(g.alerta) !== JSON.stringify([APROVADAS.desistirErro])) e.push("sem internet: " + g.vista + " " + JSON.stringify(g.alerta));
    if (g.apagarDesabilitado || g.apagarOcupado !== "false") e.push("sem internet: o botão não voltou ao normal");
    provas.estados.semInternet = g;
    await t.contexto.setOffline(false);
    await t.contexto.close();
    /* ?rede=off (atalho de teste em localhost). */
    t = await abrirGi("gi-duo-4@exemplo.com", false, "");
    await t.pagina.evaluate(function () { history.replaceState(null, "", location.href + "&rede=off"); });
    await t.pagina.click("#btn-desistir");
    await t.pagina.click("#btn-apagar");
    await t.pagina.waitForTimeout(400);
    g = await t.pagina.evaluate(lerTela);
    if (deletes(t).length) e.push("?rede=off: o DELETE foi enviado");
    if (JSON.stringify(g.alerta) !== JSON.stringify([APROVADAS.desistirErro])) e.push("?rede=off: alerta " + JSON.stringify(g.alerta));
    await t.contexto.close();
    return e;
  },
  enviando: async function () {
    var e = [];
    var t = await abrirGi("gi-parar-lento-2@exemplo.com");
    await t.pagina.click("#btn-desistir");
    await t.pagina.click("#btn-apagar");
    await t.pagina.waitForTimeout(300);
    var g = await t.pagina.evaluate(lerTela);
    if (!g.apagarDesabilitado || g.apagarOcupado !== "true") e.push("enviando: o botão não fica desabilitado com aria-busy (" + g.apagarDesabilitado + ", " + g.apagarOcupado + ")");
    await t.pagina.click("#btn-apagar", { force: true }).catch(function () {});
    await t.pagina.click("#btn-manter");
    await t.pagina.waitForTimeout(100);
    if ((await t.pagina.evaluate(lerTela)).vista !== "desistir") e.push("enviando: «Manter» saiu da confirmação no meio do envio");
    await t.pagina.waitForTimeout(4600);
    if (deletes(t).length !== 1) e.push("enviando: esperado um DELETE, foram " + deletes(t).length);
    g = await t.pagina.evaluate(lerTela);
    if (g.ok !== APROVADAS.desistiuOk) e.push("enviando: sem o aviso depois da espera");
    await t.contexto.close();
    return e;
  },
  negados: async function () {
    var e = [];
    /* Sem login: a tela manda para o início, nada é pedido. */
    var id = await missaoDe("gi-duo-2@exemplo.com");
    var t = await abrir("grande-irmao-duo.html?missao=" + id, null);
    var url = await t.pagina.evaluate(function () { return location.pathname; });
    if (url !== "/nexus-v2/") e.push("sem login: a tela abriu (" + url + ")");
    if (deletes(t).length) e.push("sem login: DELETE enviado");
    await t.contexto.close();
    /* Rota sem login: 401. Outra pessoa: 404 (sem dizer se a missão existe). */
    var semLogin = await pedir("DELETE", "/api/assistant/duo/" + id + "/consent");
    if (semLogin.status !== 401) e.push("rota sem login: " + semLogin.status);
    var outra = await login("gi-vazio-3@exemplo.com");
    var alheia = await missaoDe("gi-21-2@exemplo.com");
    var r = await pedir("DELETE", "/api/assistant/duo/" + alheia + "/consent", null, outra.token);
    if (r.status !== 404) e.push("outra pessoa: " + r.status);
    /* Ex-participante (o par saiu, a missão voltou a Solo): sem a tela da dupla e sem botão. */
    t = await abrirGi("gi-sem-par-2@exemplo.com");
    var g = await t.pagina.evaluate(lerTela);
    if (g.vista !== "sem-par" || g.botao) e.push("ex-participante: " + g.vista + ", botão «" + g.botao + "»");
    await t.contexto.close();
    return e;
  }
};

async function erroDoServidor(email, fraseServidor, nome) {
  var e = [];
  var t = await abrirGi(email);
  var antes = (await t.pagina.evaluate(lerTela)).notas;
  await t.pagina.click("#btn-desistir");
  await t.pagina.click("#btn-apagar");
  await t.pagina.waitForTimeout(500);
  var g = await t.pagina.evaluate(lerTela);
  if (deletes(t).length !== 1) e.push(nome + ": esperado um DELETE, foram " + deletes(t).length);
  if (g.vista !== "desistir") e.push(nome + ": saiu da confirmação (" + g.vista + ")");
  var esperado = fraseServidor ? [APROVADAS.desistirErro, fraseServidor] : [APROVADAS.desistirErro];
  if (JSON.stringify(g.alerta) !== JSON.stringify(esperado)) e.push(nome + ": alerta " + JSON.stringify(g.alerta));
  /* Uma frase por linha, uma embaixo da outra. */
  var linhas = await t.pagina.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll("#alerta-desistir p"), function (p) { return Math.round(p.getBoundingClientRect().left); }); });
  if (linhas.length > 1 && linhas[0] !== linhas[1]) e.push(nome + ": as frases do erro lado a lado " + JSON.stringify(linhas));
  if (g.ok) e.push(nome + ": fingiu que apagou («" + g.ok + "»)");
  if (g.apagarDesabilitado || g.apagarOcupado !== "false") e.push(nome + ": o botão não voltou ao normal");
  provas.estados[nome] = g;
  await t.pagina.click("#btn-desistir-voltar");
  await t.pagina.waitForTimeout(150);
  g = await t.pagina.evaluate(lerTela);
  if (!g.perguntar || g.aceite || g.botao !== APROVADAS.desistir) e.push(nome + ": depois do erro, o aceite não continua");
  if (JSON.stringify(g.notas) !== JSON.stringify(antes) || g.notas.indexOf(EU) === -1) e.push(nome + ": as notas mudaram depois do erro " + JSON.stringify(g.notas));
  await t.pagina.reload({ waitUntil: "networkidle" });
  await t.pagina.waitForTimeout(250);
  g = await t.pagina.evaluate(lerTela);
  if (!g.perguntar || g.aceite) e.push(nome + ": ao abrir de novo, o aceite sumiu");
  if (t.erros.length) e.push(nome + ": erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
}

async function rodarTodos(nomes) {
  var erros = [];
  for (var nome of (nomes || Object.keys(TESTES))) {
    try {
      erros = erros.concat(await TESTES[nome]());
    } catch (x) {
      if (deInfra(x.message)) throw x;
      erros.push(nome + ": " + x.message.split("\n")[0]);
    }
  }
  return erros;
}

/* [nome, arquivo, de, para, testes que têm de reprovar]. */
var MUTANTES = [
  ["o botão aparece sem aceite", "grande-irmao-duo.js", '  /* Sem aceite, o botão de parar não existe. */\n  el("bloco-desistir").hidden = true;', "", ["semAceite", "apagar"]],
  ["o botão não aparece com aceite", "grande-irmao-duo.js", '  el("perguntar").hidden = false;\n  el("bloco-desistir").hidden = false;', '  el("perguntar").hidden = false;', ["apagar"]],
  ["finge que apagou no erro", "grande-irmao-duo.js", "if (r.ok && dados.consent && typeof dados.consent === \"object\" && dados.consent.choice === null) {", "if (true) {", ["erro500"]],
  ["envia sem rede (?rede=off)", "grande-irmao-duo.js", '  if (semRedeAgora()) return desistirFalhou("");', "", ["semInternet"]],
  ["sem a frase aprovada no erro", "grande-irmao-duo.js", "  var linhas = [T.desistirErro];", "  var linhas = [];", ["erro503"]],
  ["botão não desabilita ao enviar", "grande-irmao-duo.js", "  botao.disabled = true;\n  botao.setAttribute(\"aria-busy\", \"true\");\n  var r;\n  try {\n    r = await NexusApi.retirarGiDuo", "  var r;\n  try {\n    r = await NexusApi.retirarGiDuo", ["enviando"]],
  ["foco não vai ao título", "grande-irmao-duo.js", '  NexusAbas.focar(el("desistir-titulo"));', "", ["apagar"]],
  ["«Manter» apaga", "grande-irmao-duo.js", '  el("btn-manter").addEventListener("click", voltarDoDesistir);', '  el("btn-manter").addEventListener("click", apagarEParar);', ["apagar"]],
  ["dois fios acima do botão", "grande-irmao-duo.css", ".notas-gi-duo:has(~ .desistir-gi-duo:not([hidden])) .lista-notas .nota:last-child {\n  border-bottom: 0;", ".notas-gi-duo:has(~ .desistir-gi-duo:not([hidden])) .lista-notas .nota:last-child {\n  border-bottom-color: inherit;", ["apagar"]],
  ["sucesso colado no aceite", "grande-irmao-duo.css", "  padding-bottom: var(--space-4);\n  border-bottom: 1px solid var(--border-soft);", "", ["apagar"]],
  ["aceite sem a frase nova", "grande-irmao-duo-textos.js", " Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois.\",", "\",", ["semAceite"]]
];

async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    console.warn("aviso: checagem do navegador pulada: Playwright não encontrado");
    return;
  }
  navegadorRodou = true;
  var servidor = await servirSite();
  var opcoesNav = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoesNav.executablePath = process.env.NEXUS_CHROME;
  try {
    navegador = await chromium.launch(opcoesNav);
    falhas = falhas.concat(await comMock(function () { return rodarTodos(); }));
    for (var m of MUTANTES) {
      mutacao = { arquivo: m[1], de: m[2], para: m[3] };
      mutacaoAplicada = false;
      var erros = await comMock(function () { return rodarTodos(m[4]); });
      if (!mutacaoAplicada) falhas.push("mutante não aplicado: " + m[0]);
      else if (!erros.length) falhas.push("o teste não reprovou o mutante: " + m[0]);
    }
    mutacao = null;
    provas.mutantes = MUTANTES.map(function (x) { return x[0]; });
    if (PASTA_PRINTS) await comMock(tirarPrints);
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

/* ---------- Prints (390 px, claro e escuro) ---------- */
async function tirarPrints() {
  fs.mkdirSync(PASTA_PRINTS, { recursive: true });
  var ESTADOS = [
    { nome: "parar-01-botao", conta: "gi-duo", alvo: "#bloco-desistir", bloco: "end" },
    { nome: "parar-02-confirmacao", conta: "gi-duo", acao: async function (p) { await p.click("#btn-desistir"); } },
    { nome: "parar-03-sucesso", conta: "gi-duo", acao: async function (p) { await p.click("#btn-desistir"); await p.click("#btn-apagar"); await p.waitForTimeout(600); } },
    { nome: "parar-04-erro", conta: "gi-parar-erro", acao: async function (p) { await p.click("#btn-desistir"); await p.click("#btn-apagar"); await p.waitForTimeout(600); } },
    { nome: "parar-05-sem-internet", conta: "gi-duo", offline: true }
  ];
  for (var s of ESTADOS) {
    for (var escuro of [false, true]) {
      /* O sucesso apaga o aceite: contas próprias (-7 e -8); as outras, -5 e -6. */
      var email = s.conta + "-" + (s.nome === "parar-03-sucesso" ? (escuro ? 8 : 7) : (escuro ? 6 : 5)) + "@exemplo.com";
      var t = await abrirGi(email, escuro);
      if (s.offline) {
        await t.pagina.click("#btn-desistir");
        await t.contexto.setOffline(true);
        await t.pagina.click("#btn-apagar");
        await t.pagina.waitForTimeout(300);
      }
      if (s.acao) await s.acao(t.pagina);
      await t.pagina.evaluate(function (a) {
        var el = a.alvo ? document.querySelector(a.alvo) : null;
        if (el) { el.scrollIntoView({ block: a.bloco || "start" }); window.scrollBy(0, 120); } else window.scrollTo(0, 0);
      }, { alvo: s.alvo, bloco: s.bloco });
      await t.pagina.waitForTimeout(150);
      var arquivo = s.nome + "-390-" + (escuro ? "escuro" : "claro") + ".png";
      await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, arquivo) });
      var medida = await t.pagina.evaluate(function () {
        var d = document.documentElement;
        return { url: location.pathname, tema: d.getAttribute("data-theme"), scrollWidth: d.scrollWidth, larguraJanela: window.innerWidth, foco: document.activeElement ? document.activeElement.id : "" };
      });
      if (medida.scrollWidth > medida.larguraJanela) falhas.push("print " + arquivo + ": rolagem lateral " + medida.scrollWidth);
      if (t.erros.length) falhas.push("print " + arquivo + ": erro de script " + t.erros.join("; "));
      medida.arquivo = arquivo;
      medida.estado = s.nome;
      medida.largura = "390 px";
      provas.prints.push(medida);
      await t.contexto.close();
    }
  }
  fs.writeFileSync(path.join(PASTA_PRINTS, "provas-parar.json"), JSON.stringify(provas, null, 2) + "\n");
}

casosDoNavegador().catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: parar de usar o Grande Irmão da dupla (frases aprovadas num lugar só, botão só com aceite e depois das notas, confirmação em tela própria, um DELETE, as minhas perguntas somem e as do par ficam, erro 500/503 e sem internet sem fingir que apagou, sem login, outra pessoa e ex-participante)" +
    (navegadorRodou ? ", " + MUTANTES.length + " mutantes reprovados, navegador a 390 px" : ""));
});
