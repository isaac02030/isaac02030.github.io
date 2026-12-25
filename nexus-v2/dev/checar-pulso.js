/* Confere o painel do admin «Pulso do Nexus» (PR-B).
   1. Sem link nas outras telas; noindex, nofollow; HTML inicial sem números.
   2. No navegador, com backend falso: 401 vai ao login sem dado; 403 sem dado;
      200 pinta só totais e ignora texto; last_login ausente não quebra.
   O navegador é opcional (Playwright). Sem ele, só a parte 1 roda.
   Rode na raiz do repositório: node nexus-v2/dev/checar-pulso.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var PORTA_SITE = 3160;
var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

var html = ler("pulso.html");
var js = ler("pulso.js");
var css = ler("pulso.css");
var api = ler("api.js");
var abas = ler("abas.js");

/* ---------- 1. Arquivos ---------- */
quer(/<meta name="robots" content="noindex, nofollow">/.test(html), "falta noindex, nofollow");
quer(html.indexOf("pulso.js") !== -1 && html.indexOf("api.js") !== -1, "a tela não carrega pulso.js e api.js");
quer(html.indexOf("tokens.css") !== -1 && html.indexOf("pulso.css") !== -1, "a tela não usa os tokens do v2");
quer(html.indexOf('id="painel" hidden') !== -1 || html.indexOf('id="painel" hidden>') !== -1, "o painel precisa começar escondido");
quer(/id="painel"[^>]*hidden/.test(html), "o painel precisa do hidden inicial");
quer(/<p class="marco-fracao"[^>]*><\/p>/.test(html) && /<p class="marco-pct"[^>]*><\/p>/.test(html), "as frações e os % precisam nascer vazios");
quer(/id="estado"[^>]*(role="status"[^>]*aria-live="polite"|aria-live="polite"[^>]*role="status")/.test(html), "«Carregando…» precisa de role=status ou aria-live=polite");
quer(js.indexOf('TEXTO_CARREGANDO') !== -1 && /setAttribute\("role", alerta \? "alert" : "status"\)/.test(js), "o estado de carregar não usa role=status");
quer(html.indexOf("Pulso do Nexus") !== -1, "falta o título Pulso do Nexus");
quer(html.indexOf("Contas no total") !== -1, "falta o rótulo Contas no total");
quer(html.indexOf("Novas contas em 7 dias") !== -1, "falta o rótulo Novas contas em 7 dias");
quer(html.indexOf("Pulso do Nexus") < html.indexOf("Contas no total") && html.indexOf("Contas no total") < html.indexOf("Novas contas em 7 dias"), "as contas do cabeçalho não vêm logo abaixo do título");
quer(/id="contas-total"><\/span>/.test(html) && /id="contas-novas"><\/span>/.test(html), "os números das contas precisam nascer vazios");
quer(/id="contas-cabeca"[^>]*hidden/.test(html), "as contas do cabeçalho precisam começar escondidas");
quer(js.indexOf("total_users") !== -1 && js.indexOf("new_users_7d") !== -1, "não pinta total_users e new_users_7d");
quer(js.indexOf("Check-ins hoje") !== -1, "falta o rótulo Check-ins hoje");
quer(js.indexOf("Registros hoje") === -1, "ainda usa Registros hoje");
quer(css.indexOf(".cabeca-numero") !== -1 && !/\.cabeca-(numero|conta|contas|rotulo)[^{]*\{[^}]*--accent/.test(css), "os números das contas no cabeçalho não podem usar teal");
quer(html.indexOf("Fez check-in no dia 7") !== -1, "falta o rótulo do dia 7");
["marco-7", "marco-3", "marco-30"].forEach(function (id) {
  var ini = html.indexOf('id="' + id + '"');
  var bloco = html.slice(ini, html.indexOf("</div>", ini + 20));
  var rotulo = bloco.search(/class="marco-rotulo"/);
  var fracao = bloco.search(/class="marco-fracao"/);
  quer(rotulo !== -1 && fracao !== -1 && rotulo < fracao, "o rótulo de " + id + " não vem antes do número no DOM");
});

quer(js.indexOf("nexus_v2_token") !== -1, "não lê o token do v2");
quer(js.indexOf("NexusApi.pulso") !== -1, "não usa NexusApi.pulso");
quer(/pulso:\s*function\s*\(/.test(api) && api.indexOf("/api/insights/overview") !== -1, "api.js não tem GET /api/insights/overview");
quer(api.indexOf('metodo: "GET"') !== -1 && /pulso:[\s\S]*auth:\s*true/.test(api), "o pedido do pulso precisa de GET com auth");
quer(abas.indexOf("pulso") === -1, "há um link para o pulso em abas.js");
quer(js.indexOf("nexus_v2_user") === -1, "o JS não pode decidir admin pelo localStorage da pessoa");
quer(js.indexOf("innerHTML") === -1, "pulso.js usa innerHTML");
quer(js.indexOf("TEXTO_SEM_ACESSO = \"Sem acesso. Entre com a conta de administrador.\"") !== -1, "falta a frase nova do 403");
quer(js.indexOf("Ainda não há hora de login gravada.") !== -1, "falta a nota calma sem last_login");
quer(js.indexOf("pessoas") === -1 && css.indexOf("pessoas") === -1, "a tela usa a palavra «pessoas»");
quer(!/#ff6a|#FF6A|#ff5c|#FF5C|laranja|--fire/i.test(css), "o CSS tem laranja");
quer(!/urso|bear/i.test(html + js + css), "a tela tem urso");
quer(!/grid-template-columns:\s*[^;]*1fr[^;]*1fr/.test(css), "o CSS tem grade de duas colunas");

/* Números de estatística no HTML inicial: frações, %, zeros soltos no painel. */
var painelHtml = html.slice(html.indexOf('id="painel"'), html.indexOf("</main>"));
quer(!/>0</.test(painelHtml) && !/>0%</.test(painelHtml) && !/0\/0/.test(painelHtml), "o HTML inicial já tem zeros de estatística");
quer((painelHtml.match(/\d+\/\d+/) || []).length === 0, "o HTML inicial já tem uma fração preenchida");

/* Nenhum link para pulso nas outras telas do v2. */
fs.readdirSync(raiz).forEach(function (nome) {
  if (!/\.(html|js|css)$/.test(nome)) return;
  if (nome === "pulso.html" || nome === "pulso.js" || nome === "pulso.css") return;
  var texto = ler(nome);
  if (/pulso\.html|href=["'][^"']*pulso/i.test(texto)) falhas.push(nome + " aponta para o pulso");
});
fs.readdirSync(path.join(raiz, "dev")).forEach(function (nome) {
  if (!/\.(html|js|css)$/.test(nome) || nome === "checar-pulso.js" || nome === "checar-molde.js") return; /* o molde percorre todas as telas */
  var texto = fs.readFileSync(path.join(raiz, "dev", nome), "utf8");
  if (/pulso\.html|href=["'][^"']*pulso/i.test(texto)) falhas.push("dev/" + nome + " aponta para o pulso");
});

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

var TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json"
};

function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    if (caminho === "/nexus-v2" || caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) {
    servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); });
  });
}

var DADOS_OK = {
  summary: {
    total_users: 18, new_users_7d: 5, total_participants: 14,
    waiting_missions: 2, active_missions: 9, completed_missions: 3,
    checked_today: 4, returned_next_day_rate: 40
  },
  funnel: {
    registered_no_mission: 4, waiting_match: 2,
    active_no_first_checkin: 3, inactive_in_cycle: 1
  },
  logins: { tracked: 6, not_continued: 2, tracking_started_at: "2026-12-01T10:00:00.000Z" },
  milestones: {
    day_3: { eligible: 15, reached: 11 },
    day_7: { eligible: 20, reached: 12 },
    day_30: { eligible: 8, reached: 3 }
  },
  username: "Leo Exemplo",
  email: "leo@exemplo.test",
  title: "Ler uma página por dia",
  blockers: { latest: [{ username: "Leo Exemplo", title: "Ler uma página por dia" }] }
};

var DADOS_SEM_LOGIN = {
  summary: DADOS_OK.summary,
  funnel: DADOS_OK.funnel,
  logins: { tracked: 0, not_continued: 0, tracking_started_at: null },
  milestones: DADOS_OK.milestones
};

var DADOS_SEM_CONTAS = {
  summary: {
    total_participants: 14,
    waiting_missions: 2, active_missions: 9, completed_missions: 3,
    checked_today: 4, returned_next_day_rate: 40
  },
  funnel: DADOS_OK.funnel,
  logins: DADOS_OK.logins,
  milestones: DADOS_OK.milestones
};

function ehPedidoPulso(url) {
  return /\/api\/insights\/overview/.test(String(url));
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
  var base = "http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/";

  async function abrir(cenario) {
    var contexto = await navegador.newContext({
      viewport: { width: 390, height: 844 },
      locale: "pt-BR",
      serviceWorkers: "block"
    });
    if (cenario.token) {
      await contexto.addInitScript(function (t) {
        try { localStorage.setItem("nexus_v2_token", t); } catch (e) {}
      }, cenario.token);
    }
    await contexto.route("**/*", function (rota) {
      var url = rota.request().url();
      if (!ehPedidoPulso(url)) return rota.continue();
      var modo = cenario.api;
      if (modo === "401") {
        return rota.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Acesso negado. Token não fornecido." }) });
      }
      if (modo === "403") {
        return rota.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "Esta area esta disponivel apenas para o admin." }) });
      }
      if (modo === "500") {
        return rota.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Erro ao carregar insights." }) });
      }
      if (modo === "ok") {
        return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DADOS_OK) });
      }
      if (modo === "sem-login") {
        return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DADOS_SEM_LOGIN) });
      }
      if (modo === "sem-contas") {
        return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DADOS_SEM_CONTAS) });
      }
      return rota.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    });
    var pagina = await contexto.newPage();
    await pagina.goto(base + "pulso.html?tema=escuro", { waitUntil: "networkidle" });
    return { contexto: contexto, pagina: pagina };
  }

  try {
    navegador = await chromium.launch(opcoes);

    /* Sem token: vai à entrada, sem dado do pulso. */
    var sem = await abrir({ token: "", api: "ok" });
    await sem.pagina.waitForURL(function (u) { return String(u).indexOf("pulso.html") === -1; }, { timeout: 4000 }).catch(function () {});
    var urlSem = sem.pagina.url();
    var textoSem = await sem.pagina.locator("body").innerText();
    quer(/\/nexus-v2\/($|index\.html|\?)/.test(urlSem) && urlSem.indexOf("pulso.html") === -1, "sem token não foi à entrada: " + urlSem);
    quer(textoSem.indexOf("12/20") === -1 && textoSem.indexOf("Leo Exemplo") === -1, "sem token ainda mostrou dado");
    await sem.contexto.close();

    /* 401 com token: vai à entrada, sem dado. */
    var n401 = await abrir({ token: "token-inventado", api: "401" });
    await n401.pagina.waitForURL(function (u) { return String(u).indexOf("pulso.html") === -1; }, { timeout: 4000 }).catch(function () {});
    var url401 = n401.pagina.url();
    var texto401 = await n401.pagina.locator("body").innerText();
    quer(url401.indexOf("pulso.html") === -1, "401 não foi à entrada: " + url401);
    quer(texto401.indexOf("12/20") === -1 && texto401.indexOf("Fez check-in no dia 7") === -1, "401 mostrou dado do pulso");
    await n401.contexto.close();

    /* 403: «Sem acesso.», painel escondido, sem números. */
    var n403 = await abrir({ token: "token-inventado", api: "403" });
    await n403.pagina.waitForTimeout(600);
    var texto403 = await n403.pagina.locator("body").innerText();
    var painel403 = await n403.pagina.locator("#painel").isHidden();
    quer(texto403.indexOf("Sem acesso. Entre com a conta de administrador.") !== -1, "403 não mostrou a frase nova");
    quer(painel403, "403 deixou o painel visível");
    quer(texto403.indexOf("12/20") === -1 && texto403.indexOf("Leo Exemplo") === -1, "403 mostrou números ou texto de pessoa");
    quer(texto403.indexOf("Contas no total") === -1 && texto403.indexOf("Novas contas em 7 dias") === -1, "403 mostrou as contas do cabeçalho");
    await n403.contexto.close();

    /* 200: só totais; ignora nome, e-mail e título que a API mandou. */
    var n200 = await abrir({ token: "token-inventado", api: "ok" });
    await n200.pagina.waitForSelector("#painel:not([hidden])");
    var texto200 = await n200.pagina.locator("body").innerText();
    quer(texto200.indexOf("12/20") !== -1 && texto200.indexOf("60%") !== -1, "200 não pintou a fração ou o % do dia 7");
    quer(texto200.indexOf("11/15") !== -1 && texto200.indexOf("3/8") !== -1, "200 não pintou o dia 3 ou o dia 30");
    quer(texto200.indexOf("Fez check-in no dia 7") !== -1, "200 não mostrou o rótulo do dia 7");
    quer(texto200.indexOf("Leo Exemplo") === -1 && texto200.indexOf("leo@exemplo.test") === -1 && texto200.indexOf("Ler uma página") === -1, "200 mostrou texto de pessoa ou título que a API mandou");
    quer(await n200.pagina.locator("#painel").isVisible(), "200 não abriu o painel");
    quer(texto200.indexOf("Contas no total") !== -1 && texto200.indexOf("Novas contas em 7 dias") !== -1, "200 não mostrou os rótulos das contas");
    var totalCabeca = (await n200.pagina.locator("#contas-total").innerText()).trim();
    var novasCabeca = (await n200.pagina.locator("#contas-novas").innerText()).trim();
    quer(totalCabeca === "18" && novasCabeca === "5", "200 não pintou total_users ou new_users_7d: " + totalCabeca + " / " + novasCabeca);
    var corCabeca = await n200.pagina.locator("#contas-total").evaluate(function (el) {
      return getComputedStyle(el).color;
    });
    var corTeal = await n200.pagina.locator(".marco-principal .marco-fracao").evaluate(function (el) {
      return getComputedStyle(el).color;
    });
    quer(corCabeca !== corTeal, "o número das contas no cabeçalho ficou com a cor teal: " + corCabeca);
    quer(texto200.indexOf("Check-ins hoje") !== -1, "200 não mostrou Check-ins hoje");
    quer(texto200.indexOf("Registros hoje") === -1, "200 ainda mostrou Registros hoje");
    await n200.contexto.close();

    /* last_login ausente: traço, nota, não quebra, o resto aparece. */
    var nSem = await abrir({ token: "token-inventado", api: "sem-login" });
    await nSem.pagina.waitForSelector("#painel:not([hidden])");
    var textoLogin = await nSem.pagina.locator("body").innerText();
    var nota = await nSem.pagina.locator("#login-nota").innerText();
    var numeroLogin = await nSem.pagina.locator("#login-numero").innerText();
    quer(numeroLogin.trim() === "—", "sem last_login não mostrou o traço: " + numeroLogin);
    quer(nota.indexOf("Ainda não há hora de login gravada.") !== -1, "sem last_login não mostrou a nota calma");
    quer(textoLogin.indexOf("12/20") !== -1, "sem last_login quebrou o resto do painel");
    await nSem.contexto.close();

    /* total_users ou new_users_7d ausentes: traço, o resto aparece. */
    var nContas = await abrir({ token: "token-inventado", api: "sem-contas" });
    await nContas.pagina.waitForSelector("#painel:not([hidden])");
    var totalAusente = (await nContas.pagina.locator("#contas-total").innerText()).trim();
    var novasAusente = (await nContas.pagina.locator("#contas-novas").innerText()).trim();
    var textoContas = await nContas.pagina.locator("body").innerText();
    quer(totalAusente === "—" && novasAusente === "—", "sem contas no summary não mostrou o traço: " + totalAusente + " / " + novasAusente);
    quer(textoContas.indexOf("12/20") !== -1 && textoContas.indexOf("Check-ins hoje") !== -1, "sem contas no summary quebrou o resto do painel");
    await nContas.contexto.close();
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

casosDoNavegador().then(function () {
  if (falhas.length) {
    console.error(falhas.join("\n"));
    process.exit(1);
  }
  console.log(navegadorRodou
    ? "ok: pulso escondido, noindex, HTML vazio, 401/403 sem dado, 200 só com totais"
    : "ok: pulso escondido, noindex e HTML vazio (navegador pulado)");
}).catch(function (erro) {
  console.error(String(erro && erro.stack || erro));
  process.exit(1);
});
