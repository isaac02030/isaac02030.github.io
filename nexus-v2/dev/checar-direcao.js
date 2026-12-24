/* Parte 4 (18/12): direção da missão e área sugerida no onboarding.
   1. Regras de direcao.js (no aparelho, sem IA): frase → área e «parar».
   2. Passo 1 sem a Área e com a direção; Área no passo 2, sempre marcada.
   3. No navegador (API simulada por page.route, nenhum servidor real):
      a direção acompanha a frase até a pessoa tocar; a área vem da frase,
      Rotina sem pista, e a troca manual vale; a missão sempre leva area e,
      desde a Parte 5, direction; a cópia local só fica depois de criar.
   Também: o aviso para leitor de tela fala só quando a frase troca a
   direção sozinha (uma vez, nunca depois do toque); a marcada tem ✓, peso
   700 e, no escuro, preenchimento próprio.
   Casos negados: valor de direção fora da lista, id vazio, crise no contrato
   e erro do servidor não guardam direção; «pelo menos» não é «parar».
   Rode na raiz do repositório: node nexus-v2/dev/checar-direcao.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(condicao, mensagem) {
  if (!condicao) falhas.push(mensagem);
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/* ---------- 1. Regras ---------- */
function carregar() {
  var guardado = {};
  var caixa = {
    window: {},
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(guardado, k) ? guardado[k] : null; },
      setItem: function (k, v) { guardado[k] = String(v); }
    }
  };
  vm.runInNewContext(ler("direcao.js"), caixa);
  return { D: caixa.window.NexusDirecao, guardado: guardado };
}

var r = carregar();
var D = r.D;
quer(D && typeof D.sugerirArea === "function" && typeof D.pareceParar === "function", "direcao.js não expõe NexusDirecao");
if (D) {
  [
    ["Praticar inglês todos os dias", "mente", false],
    ["Treinar cinco vezes por semana", "corpo", false],
    ["Parar de ver vídeos curtos", "rotina", true],
    ["Ler antes de dormir", "mente", false],
    ["Dormir sem celular", "rotina", false],
    ["Meditar dez minutos por dia", "mente", false],
    ["Não fumar depois do almoço", "corpo", true],
    ["Gastar menos com delivery", "rotina", true],
    ["Reduzir o açúcar", "corpo", true],
    ["Deixar de rolar o Instagram", "rotina", true],
    ["Ler pelo menos 10 páginas", "mente", false],
    ["Estudar ao menos meia hora", "mente", false],
    ["Lançar meu app", "rotina", false],
    ["", "rotina", false]
  ].forEach(function (c) {
    quer(D.sugerirArea(c[0]) === c[1], "«" + c[0] + "» devia sugerir " + c[1] + " (veio " + D.sugerirArea(c[0]) + ")");
    quer(D.pareceParar(c[0]) === c[2], "«" + c[0] + "» parar devia ser " + c[2]);
  });
  quer(D.pistaDeArea("Lançar meu app") === "", "sem palavra conhecida, a pista é vazia (a tela diz «fica Rotina»)");
  quer(D.pistaDeArea(null) === "" && D.pareceParar(undefined) === false, "valor que não é texto não quebra");

  /* Guardar: só "mais"/"menos" e só com id. */
  quer(D.guardar(5, "talvez") === false, "direção fora da lista não pode ser guardada");
  quer(D.guardar("", "menos") === false && D.guardar(null, "menos") === false, "sem id da missão nada é guardado");
  quer(!r.guardado.nexus_v2_direcao, "um pedido negado gravou algo no aparelho");
  quer(D.guardar(5, "menos") === true, "guardar a direção da missão 5 devia dar certo");
  quer(D.daMissao({ id: 5 }) === "menos", "a direção guardada devia voltar");
  quer(D.daMissao({ id: 6 }) === "", "outra missão não pode herdar a direção");
  quer(D.daMissao({ id: 5, direction: "mais" }) === "mais", "a direção do servidor vale mais do que a cópia local");
  quer(D.daMissao({ id: 5, direction: "parar" }) === "menos", "direção inválida do servidor é ignorada");
  quer(D.daMissao(null) === "", "sem missão, sem direção");
}

/* ---------- 2. Estrutura ---------- */
var html = ler("onboarding.html");
var js = semComentarios(ler("onboarding.js"));
var sw = ler("sw.js");
var passo1 = html.slice(html.indexOf('id="passo-1"'), html.indexOf('id="passo-2"'));
var passo2 = html.slice(html.indexOf('id="passo-2"'), html.indexOf('id="passo-3"'));
var passo3 = html.slice(html.indexOf('id="passo-3"'), html.indexOf('id="passo-4"'));
quer((passo1 + passo2).indexOf('data-area="') === -1, "a Área está antes do contrato");
quer(!/<input(?! type="radio" name="categoria")|<textarea|data-direcao/.test(passo1), "o passo 1 tem só os três cartões");
quer(passo2.indexOf('id="grupo-direcao"') !== -1, "falta a direção no passo 2");
quer(/<legend class="direcoes-legenda">A missão é para<\/legend>/.test(passo2), "falta a legenda da direção");
quer(passo2.indexOf('data-direcao="mais" aria-pressed="true">Começar ou fazer mais</button>') !== -1, "falta «Começar ou fazer mais» marcado por padrão");
quer(passo2.indexOf('data-direcao="menos" aria-pressed="false">Parar ou fazer menos</button>') !== -1, "falta «Parar ou fazer menos»");
quer(passo3.indexOf('id="grupo-area"') !== -1, "a Área devia estar no contrato");
quer(passo3.indexOf('data-area="rotina" aria-pressed="true">Rotina</button>') !== -1, "Rotina devia vir marcada por padrão");
quer(html.indexOf('<script src="direcao.js"></script>\n  <script src="parar.js"></script>\n  <script src="onboarding.js"></script>') !== -1, "direcao.js precisa carregar antes do onboarding.js");
quer(/pedido\.direction = /.test(js), "Parte 5: a direção vai ao servidor junto com a missão");
quer(!/fetch\(|XMLHttpRequest|sendBeacon/.test(semComentarios(ler("direcao.js"))), "direcao.js não pode mandar nada para fora");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(js), "texto sempre por textContent");
quer(sw.indexOf('CACHE = "nexus-v2-v124"') !== -1, "o cache não está em nexus-v2-v124");
quer(sw.indexOf('"./direcao.js",') !== -1, "direcao.js precisa estar no cache do service worker");

/* ---------- 3. No navegador ---------- */
async function noNavegador() {
  var http = require("http");
  var chromium;
  try {
    chromium = require("playwright").chromium;
  } catch (erro) {
    falhas.push("playwright não encontrado: a parte no navegador não rodou");
    return;
  }
  var repo = path.join(raiz, "..");
  var tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent(req.url.split("?")[0]);
    var arquivo = path.normalize(path.join(repo, caminho));
    if (arquivo.indexOf(repo) !== 0 || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": tipos[path.extname(arquivo)] || "application/octet-stream" });
    fs.createReadStream(arquivo).pipe(res);
  });
  await new Promise(function (ok) { servidor.listen(0, "127.0.0.1", ok); });
  var porta = servidor.address().port;
  var navegador = await chromium.launch();

  /* resposta: "ok" (201 com missão 42), "crise" (200 crisis) ou "erro" (500). */
  async function abrir(resposta, tema) {
    var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    await contexto.addInitScript(function () {
      try { localStorage.setItem("nexus_v2_token", "token-de-teste"); } catch (e) {}
    });
    var pedidos = [];
    await contexto.route("http://localhost:3000/**", async function (route) {
      var req = route.request();
      var url = new URL(req.url());
      if (url.pathname === "/api/missions" && req.method() === "POST") {
        pedidos.push(JSON.parse(req.postData() || "{}"));
        if (resposta === "crise") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ saved: false, crisis: true, crisis_level: "alto", message: "x" }) });
        if (resposta === "erro") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "falha" }) });
        return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ mission: { id: 42, status: "active" } }) });
      }
      var corpo = url.pathname === "/api/missions" ? [] : {};
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
    });
    var pagina = await contexto.newPage();
    await pagina.goto("http://127.0.0.1:" + porta + "/nexus-v2/onboarding.html" + (tema ? "?tema=" + tema : ""), { waitUntil: "networkidle" });
    await pagina.waitForSelector("#passo-1:not([hidden])", { timeout: 10000 });
    return { contexto: contexto, pagina: pagina, pedidos: pedidos };
  }

  async function marcada(pagina, seletor) {
    return pagina.$eval(seletor + '[aria-pressed="true"]', function (b) { return b.getAttribute("data-direcao") || b.getAttribute("data-area"); }).catch(function () { return ""; });
  }

  async function ateFrase(pagina, caminho) {
    await pagina.click('label.carta:has(input[value="' + caminho + '"])');
    await pagina.click("#form-1 button[type=submit]");
    await pagina.waitForSelector("#passo-2:not([hidden])");
  }

  async function ate5(pagina) {
    await pagina.fill("#porque", "Quero mais tempo");
    await pagina.fill("#minimo", "Cinco minutos");
    await pagina.click("#form-3 button[type=submit]");
    await pagina.waitForSelector("#passo-4:not([hidden])");
    await pagina.click("#form-4 button[type=submit]");
    await pagina.waitForSelector("#passo-5:not([hidden])");
  }

  try {
    /* A: frase de parar, nada tocado → menos; área com pista → rotina sugerida. */
    var a = await abrir("ok");
    await ateFrase(a.pagina, "outro");
    quer((await a.pagina.textContent("#direcao-aviso")) === "", "A: ao abrir, o aviso da direção fica calado");
    quer((await a.pagina.getAttribute("#direcao-aviso", "aria-live")) === "polite", "A: o aviso da direção precisa de aria-live=polite");
    /* Conta quantas vezes o aviso muda enquanto a pessoa digita letra a letra. */
    await a.pagina.evaluate(function () {
      window.__falas = [];
      new MutationObserver(function () { window.__falas.push(document.getElementById("direcao-aviso").textContent); })
        .observe(document.getElementById("direcao-aviso"), { childList: true, characterData: true, subtree: true });
    });
    await a.pagina.click("#objetivo");
    await a.pagina.keyboard.type("Parar de ver vídeos curtos");
    quer((await marcada(a.pagina, ".direcao")) === "menos", "A: frase de parar devia marcar «Parar ou fazer menos»");
    var falasA = await a.pagina.evaluate(function () { return window.__falas; });
    quer(falasA.length === 1 && falasA[0] === "Marcado: Parar ou fazer menos", "A: o leitor de tela devia ouvir «Marcado: Parar ou fazer menos» uma vez só (ouviu " + JSON.stringify(falasA) + ")");
    /* Estado selecionado: um só aria-pressed=true por grupo, ✓ e peso 700. */
    var sel = await a.pagina.evaluate(function () {
      var marcadas = document.querySelectorAll('.direcao[aria-pressed="true"]');
      var b = marcadas[0];
      var outro = document.querySelector('.direcao[aria-pressed="false"]');
      return {
        n: marcadas.length,
        antes: getComputedStyle(b, "::before").content,
        peso: getComputedStyle(b).fontWeight,
        antesOutro: getComputedStyle(outro, "::before").content,
        pesoOutro: getComputedStyle(outro).fontWeight
      };
    });
    quer(sel.n === 1, "A: só uma direção pode estar marcada");
    quer(sel.antes.indexOf("✓") !== -1 && sel.peso === "700", "A: a direção marcada precisa de ✓ e peso 700 (veio " + sel.antes + ", " + sel.peso + ")");
    quer(sel.antesOutro.indexOf("✓") === -1 && sel.pesoOutro !== "700", "A: a direção não marcada não pode ter ✓ nem peso 700");
    await a.pagina.click("#form-2 button[type=submit]");
    await a.pagina.waitForSelector("#passo-3:not([hidden])");
    quer((await marcada(a.pagina, ".area")) === "rotina", "A: área sugerida devia ser Rotina");
    quer((await a.pagina.textContent("#area-dica")).trim() === "Sugerida pela sua frase. Toque em outra para trocar.", "A: a dica devia dizer que veio da frase");
    await ate5(a.pagina);
    await a.pagina.click("#btn-comecar");
    await a.pagina.waitForURL(/hoje\.html/, { timeout: 10000 });
    quer(a.pedidos.length === 1 && a.pedidos[0].area === "rotina", "A: a missão devia levar area rotina");
    /* Parte 5 (18/12): a direção agora vai ao servidor (campo direction). */
    quer(a.pedidos.length === 1 && a.pedidos[0].direction === "menos" && !("direcao" in a.pedidos[0]), "A: a missão devia levar direction «menos» (e nunca o nome local «direcao»)");
    quer(a.pedidos.length === 1 && !("urge_plan" in a.pedidos[0]), "A: sem o sim da 5-C, o «quando der vontade» não vai");
    var guardadoA = await a.pagina.evaluate(function () { return localStorage.getItem("nexus_v2_direcao"); });
    quer(guardadoA === '{"42":"menos"}', "A: a direção «menos» devia ficar no aparelho para a missão 42 (veio " + guardadoA + ")");
    await a.contexto.close();

    /* B: pessoa toca na direção e na área; a frase depois não desfaz a escolha. */
    var b = await abrir("ok");
    await ateFrase(b.pagina, "fitness");
    await b.pagina.fill("#objetivo", "Parar de treinar tarde");
    quer((await b.pagina.textContent("#direcao-aviso")) === "Marcado: Parar ou fazer menos", "B: a troca sozinha devia avisar");
    await b.pagina.click('.direcao[data-direcao="menos"]');
    await b.pagina.fill("#objetivo", "Treinar cinco vezes por semana");
    quer((await marcada(b.pagina, ".direcao")) === "menos", "B: a direção tocada não pode voltar sozinha");
    quer((await b.pagina.textContent("#direcao-aviso")) === "", "B: depois do toque o aviso da direção fica calado");
    await b.pagina.fill("#objetivo", "Parar de treinar tarde");
    await b.pagina.fill("#objetivo", "Treinar cedo");
    quer((await b.pagina.textContent("#direcao-aviso")) === "", "B: depois do toque, mudar a frase não pode falar");
    await b.pagina.click("#form-2 button[type=submit]");
    await b.pagina.waitForSelector("#passo-3:not([hidden])");
    quer((await marcada(b.pagina, ".area")) === "corpo", "B: «Treinar» devia sugerir Corpo");
    await b.pagina.click('.area[data-area="mente"]');
    await b.pagina.click('.area[data-area="mente"]');
    quer((await marcada(b.pagina, ".area")) === "mente", "B: tocar de novo na área marcada não pode desmarcar");
    quer((await b.pagina.textContent("#area-dica")).trim() === "Toque em outra para trocar.", "B: depois do toque a dica não diz mais «sugerida»");
    await b.pagina.click('#voltar-passo[data-voltar="2"]');
    await b.pagina.fill("#objetivo", "Dormir antes da meia-noite");
    await b.pagina.click("#form-2 button[type=submit]");
    await b.pagina.waitForSelector("#passo-3:not([hidden])");
    quer((await marcada(b.pagina, ".area")) === "mente", "B: a área trocada à mão não pode ser desfeita pela frase");
    await ate5(b.pagina);
    await b.pagina.click("#btn-comecar");
    await b.pagina.waitForURL(/hoje\.html/, { timeout: 10000 });
    quer(b.pedidos.length === 1 && b.pedidos[0].area === "mente", "B: a missão devia levar a área escolhida (mente)");
    quer(b.pedidos.length === 1 && b.pedidos[0].direction === "menos", "B: a direção tocada (menos) devia ir ao servidor");
    await b.contexto.close();

    /* C: sem pista → Rotina com a dica do padrão. Negado: crise não guarda direção. */
    var c = await abrir("crise");
    await ateFrase(c.pagina, "outro");
    await c.pagina.fill("#objetivo", "Lançar meu app");
    quer((await marcada(c.pagina, ".direcao")) === "mais", "C: frase neutra fica em «Começar ou fazer mais»");
    await c.pagina.click("#form-2 button[type=submit]");
    await c.pagina.waitForSelector("#passo-3:not([hidden])");
    quer((await marcada(c.pagina, ".area")) === "rotina", "C: sem pista, Rotina");
    quer((await c.pagina.textContent("#area-dica")).trim() === "Sem pista na frase, fica Rotina. Toque em outra para trocar.", "C: falta a dica do padrão");
    await ate5(c.pagina);
    await c.pagina.click("#btn-comecar");
    await c.pagina.waitForURL(/crise\.html/, { timeout: 10000 });
    var guardadoC = await c.pagina.evaluate(function () { return localStorage.getItem("nexus_v2_direcao"); });
    quer(guardadoC === null, "C: crise no contrato não pode guardar direção");
    await c.contexto.close();

    /* E: no escuro, a marcada tem preenchimento próprio (não só a borda) e ✓. */
    var e = await abrir("ok", "escuro");
    await ateFrase(e.pagina, "outro");
    await e.pagina.fill("#objetivo", "Ler antes de dormir");
    await e.pagina.click("#form-2 button[type=submit]");
    await e.pagina.waitForSelector("#passo-3:not([hidden])");
    await e.pagina.waitForTimeout(300);
    var escuro = await e.pagina.evaluate(function () {
      function info(sel) {
        var el = document.querySelector(sel);
        var cs = getComputedStyle(el);
        return { fundo: cs.backgroundColor, antes: getComputedStyle(el, "::before").content, peso: cs.fontWeight };
      }
      var sonda = document.createElement("div");
      sonda.style.background = "var(--surface)";
      document.body.appendChild(sonda);
      var superficie = getComputedStyle(sonda).backgroundColor;
      sonda.remove();
      return {
        superficie: superficie,
        tema: document.documentElement.getAttribute("data-theme"),
        area: info('.area[aria-pressed="true"]'), areaOutra: info('.area[aria-pressed="false"]'),
        n: document.querySelectorAll('.area[aria-pressed="true"]').length
      };
    });
    quer(escuro.tema === "dark", "E: a página não abriu no escuro");
    quer(escuro.n === 1, "E: só uma área pode estar marcada");
    quer(escuro.area.fundo !== escuro.superficie, "E: no escuro a área marcada não pode ficar só com a cor da superfície (só a borda muda)");
    quer(escuro.area.fundo !== escuro.areaOutra.fundo, "E: no escuro a área marcada precisa de preenchimento diferente da não marcada (as duas " + escuro.area.fundo + ")");
    quer(escuro.area.antes.indexOf("✓") !== -1 && escuro.area.peso === "700", "E: a área marcada precisa de ✓ e peso 700 no escuro");
    quer(escuro.areaOutra.antes.indexOf("✓") === -1, "E: a área não marcada não pode ter ✓");
    await e.pagina.click('#voltar-passo[data-voltar="2"]');
    var dirEscuro = await e.pagina.evaluate(function () {
      var sonda = document.createElement("div");
      sonda.style.background = "var(--surface)";
      document.body.appendChild(sonda);
      var superficie = getComputedStyle(sonda).backgroundColor;
      sonda.remove();
      return [getComputedStyle(document.querySelector('.direcao[aria-pressed="true"]')).backgroundColor,
        getComputedStyle(document.querySelector('.direcao[aria-pressed="false"]')).backgroundColor, superficie];
    });
    quer(dirEscuro[0] !== dirEscuro[1] && dirEscuro[0] !== dirEscuro[2], "E: no escuro a direção marcada precisa de preenchimento próprio");
    await e.contexto.close();

    /* D: negado, erro do servidor não guarda direção e a tela fica. */
    var d = await abrir("erro");
    await ateFrase(d.pagina, "outro");
    await d.pagina.fill("#objetivo", "Parar de roer unha");
    await d.pagina.click("#form-2 button[type=submit]");
    await d.pagina.waitForSelector("#passo-3:not([hidden])");
    await ate5(d.pagina);
    await d.pagina.click("#btn-comecar");
    await d.pagina.waitForSelector("#alerta-5:not([hidden])", { timeout: 10000 });
    var guardadoD = await d.pagina.evaluate(function () { return localStorage.getItem("nexus_v2_direcao"); });
    quer(guardadoD === null, "D: erro do servidor não pode guardar direção");
    await d.contexto.close();
  } finally {
    await navegador.close();
    servidor.close();
  }
}

noNavegador().catch(function (erro) {
  falhas.push("navegador: " + (erro && erro.message ? erro.message.split("\n")[0] : erro));
}).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: direção e área sugerida no aparelho (sem IA), área sempre enviada, direção só guardada depois de criar a missão");
});
