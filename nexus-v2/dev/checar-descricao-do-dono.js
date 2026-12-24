/* ⚠️ A descrição da missão é só do dono (PRs 101 e 102 do servidor).
   Na Missão, o par do Duo não vê o bloco nem o botão de escrever, com o servidor
   de antes (que ainda manda o texto a ele) e com o novo. O dono no Duo, quem está
   em Solo e cada pessoa do Rival continuam vendo a sua. Sem saber quem é o dono,
   nada aparece. O Grande Irmão não pede a descrição a quem não pode escrevê-la.
   A pessoa entra pela tela de login, contra o mock-api.js, no formato do servidor.
   Mutantes no arquivo servido têm de reprovar. Portas livres.
   Rode na raiz do repositório: node nexus-v2/dev/checar-descricao-do-dono.js [--prints pasta] */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;
var raiz = path.join(__dirname, "..");
var argPrints = process.argv.indexOf("--prints");
var PASTA = argPrints !== -1 ? process.argv[argPrints + 1] : "";
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var SITE = "";
var API = "";
var navegador = null;
var sessoes = {};

function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }
function json(v) { return JSON.stringify(v === undefined ? null : v); }

function escutar(servidor) {
  return new Promise(function (pronto) { servidor.listen(0, "127.0.0.1", function () { pronto(servidor.address().port); }); });
}
function site() {
  return http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro || caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
}

/* opcoes: { mutante, semRede, local, sessao } */
async function abrirContexto(opcoes) {
  var c = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", timezoneId: "Europe/Lisbon", serviceWorkers: "block" });
  c.setDefaultTimeout(20000);
  c.offline = opcoes.semRede === true;
  await c.route("http://localhost:3000/**", async function (route) {
    if (c.offline) return route.abort();
    try { await route.fulfill({ response: await route.fetch({ url: route.request().url().replace("http://localhost:3000", API) }) }); } catch (e) { await route.abort().catch(function () {}); }
  });
  if (opcoes.mutante) {
    await c.route("**/nexus-v2/" + opcoes.mutante.arquivo, function (route) {
      return route.fulfill({ contentType: "application/javascript; charset=utf-8", body: ler(opcoes.mutante.arquivo).replace(opcoes.mutante.de, function () { return opcoes.mutante.para; }) });
    });
  }
  if (opcoes.local) {
    await c.addInitScript(function (d) {
      if (sessionStorage.getItem("__ini")) return;
      sessionStorage.setItem("__ini", "1");
      Object.keys(d).forEach(function (k) { localStorage.setItem(k, d[k]); });
    }, opcoes.local);
  }
  return c;
}

/* Pela tela de login, uma vez por conta; os casos usam só o que ela guardou. */
async function entrar(conta) {
  if (sessoes[conta]) return sessoes[conta];
  var c = await abrirContexto({});
  var p = await c.newPage();
  await p.goto(SITE + "index.html#entrar");
  await p.fill("#entrar-email", conta + "@exemplo.com");
  await p.fill("#entrar-senha", "senha123");
  await p.click("#btn-entrar");
  await p.waitForURL(/hoje\.html/, { timeout: 30000 });
  await p.waitForSelector("#vista-carregando", { state: "hidden" }).catch(function () {});
  var s = await p.evaluate(function () { return { nexus_v2_token: localStorage.getItem("nexus_v2_token"), nexus_v2_user: localStorage.getItem("nexus_v2_user") }; });
  if (Object.keys(JSON.parse(s.nexus_v2_user)).sort().join() !== "email,username") throw new Error("o login guardou outra coisa");
  await c.close();
  sessoes[conta] = s;
  return s;
}

var CORS = { "access-control-allow-origin": "*" };
var DA_DONA = "Texto da dona da missão.";
var PEDIDO = "Antes, me conte em duas linhas: o que é “Projeto” e onde você está?";
var SEM_RESPOSTA = "Não foi possível responder agora. Tente de novo.";
var AVISO = "Não escreva diagnóstico, remédio ou doença aqui. Na missão Solo, o texto vai para a Anthropic, a empresa da IA, para o Grande Irmão responder.";
var DICA = "Ex.: Terças às 20h, na biblioteca. Seu par não vê. Na missão Solo, o Grande Irmão pode ler.";

async function pedir(conta, metodo, rota, corpo) {
  var r = await fetch(API + rota, { method: metodo, headers: { Authorization: "Bearer " + (await entrar(conta)).nexus_v2_token, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, dados: await r.json() };
}

/* Abre a tela já com a sessão que o login guardou. fazer(p, c, r) roda com ela pronta. */
async function abrir(conta, pagina, pronto, m, opcoes, fazer) {
  opcoes = opcoes || {};
  var c = await abrirContexto({ mutante: m, local: await entrar(conta) });
  var r = { gravou: [] };
  try {
    if (opcoes.rotas) await opcoes.rotas(c);
    c.on("request", function (q) { if (/\/context$/.test(q.url().split("?")[0]) && q.method() === "PATCH") r.gravou.push(q.postData()); });
    var p = await c.newPage();
    await p.goto(SITE + pagina);
    await p.waitForSelector(pronto);
    await p.waitForTimeout(200);
    if (fazer) await fazer(p, c, r);
    if (PASTA && !m && opcoes.print) await p.screenshot({ path: path.join(PASTA, opcoes.print + ".png"), fullPage: true });
    Object.assign(r, await p.evaluate(function () {
      function visto(id) { var x = document.getElementById(id); return !!x && x.checkVisibility(); }
      return {
        bloco: visto("contexto-missao"), botao: visto("btn-editar-contexto"),
        texto: (document.getElementById("contexto-texto") || {}).textContent || "",
        tela: document.body.innerText, tudo: document.documentElement.textContent + Array.prototype.map.call(document.querySelectorAll("textarea, input"), function (x) { return x.value; }).join(" "),
        guardado: JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage))
      };
    }));
  } finally { await c.close(); }
  return r;
}
function missao(conta, m, opcoes, fazer) { return abrir(conta, "missao.html", "#vista-missao:not([hidden])", m, opcoes, fazer); }
function escondida(r, onde, e) {
  if (r.bloco || r.botao || /Descrição da missão|Escrever a descrição|Editar a descrição/.test(r.tela)) e.push(onde + ": a descrição apareceu para quem não é o dono");
  if (r.tudo.indexOf(DA_DONA) !== -1 || r.guardado.indexOf(DA_DONA) !== -1) e.push(onde + ": o texto da dona ficou na página ou no aparelho");
  if (r.gravou.length) e.push(onde + ": tentou gravar a descrição");
}
function trocarMissao(campos) {
  return function (c) {
    return c.route(/localhost:3000\/api\/missions(\/7)?(\?.*)?$/, async function (rota) {
      var x = await (await rota.fetch({ url: rota.request().url().replace("http://localhost:3000", API) })).json();
      var troca = function (y) { return Object.assign({}, y, campos); };
      return rota.fulfill({ json: Array.isArray(x) ? x.map(troca) : troca(x), headers: CORS });
    });
  };
}

var CASOS = {
  /* O molde é lib/mission-public.js e PATCH /:id/context de routes/missions.js. */
  mockComoOServidor: async function (m, e) {
    var par = await pedir("descricao-par", "GET", "/api/missions/7");
    var lista = await pedir("descricao-par", "GET", "/api/missions");
    [par.dados, lista.dados[0]].forEach(function (x) { if ("context" in x || "description" in x || "commitment_window" in x || "urge_plan" in x) e.push("mock novo: o par recebeu campo só do dono"); });
    var velho = await pedir("descricao-par-antigo", "GET", "/api/missions/7");
    if (velho.dados.context !== DA_DONA || "commitment_window" in velho.dados) e.push("mock de antes: o par recebia a descrição, e nunca o «quando e onde»");
    var nega = await pedir("descricao-par", "PATCH", "/api/missions/7/context", { context: "x" });
    if (nega.status !== 404) e.push("mock novo: o par escreveu a descrição (" + nega.status + ")");
    if ((await pedir("descricao-par-antigo", "PATCH", "/api/missions/7/context", { context: DA_DONA })).status !== 200) e.push("mock de antes: o par podia escrever");
    if ((await pedir("descricao-dona", "GET", "/api/missions/7")).dados.context !== DA_DONA) e.push("mock: a dona perdeu a descrição");
  },
  parNaoVe: async function (m, e) {
    for (var conta of ["descricao-par", "descricao-par-antigo"]) {
      var r = await missao(conta, m, { print: "missao-" + conta });
      escondida(r, conta, e);
      if (r.tela.indexOf("Duo com Ana") === -1) e.push(conta + ": a Missão não abriu inteira");
      if (r.tela.indexOf("Seu par não vê.") !== -1) e.push(conta + ": o «quando e onde» apareceu ao par");
    }
  },
  /* Nome igual não prova nada: quem decide é o id do cartão de entrada. */
  nomeNaoDecide: async function (m, e) {
    var nome = JSON.parse((await entrar("descricao-par-antigo")).nexus_v2_user).username;
    escondida(await missao("descricao-par-antigo", m, { rotas: trocarMissao({ user_name: nome }) }), "par com o nome da dona", e);
  },
  donoVe: async function (m, e) {
    var contas = [["descricao-dona", DA_DONA], ["descricao-dona-antigo", DA_DONA], ["descricao-solo", "Texto de quem está em Solo."], ["descricao-rival", "Texto de quem está em Rival."]];
    for (var c of contas) {
      var r = await missao(c[0], m, { print: "missao-" + c[0] });
      if (!r.bloco || !r.botao || r.texto !== c[1]) e.push(c[0] + ": o dono não vê a própria descrição (" + r.texto + ")");
    }
  },
  donoEscreve: async function (m, e) {
    var r = await missao("descricao-dona", m, {}, async function (p, c, r) {
      await p.click("#btn-editar-contexto", { timeout: 4000 });
      r.aviso = await p.innerText("#contexto-aviso-saude");
      await p.fill("#campo-contexto", "Texto novo.");
      await p.click("#btn-guardar-contexto");
      await p.waitForSelector("#contexto-ok:not([hidden])");
      await p.reload();
      await p.waitForSelector("#contexto-missao:not([hidden])");
    });
    await pedir("descricao-dona", "PATCH", "/api/missions/7/context", { context: DA_DONA });
    if (r.gravou.join() !== '{"context":"Texto novo."}' || r.texto !== "Texto novo.") e.push("a dona não conseguiu guardar: " + r.texto);
    if (r.aviso !== AVISO) e.push("aviso do campo: " + r.aviso);
  },
  /* No Duo a descrição não vai à IA: a tela não promete resposta melhor. */
  vazia: async function (m, e) {
    var duo = await missao("descricao-dona-vazia", m, { print: "missao-dona-vazia" });
    var solo = await missao("descricao-solo-vazia", m, {});
    if (duo.texto !== "Sem descrição ainda.") e.push("Duo sem descrição: " + duo.texto);
    if (solo.texto !== "Sem descrição ainda. Com ela, o Grande Irmão responde melhor.") e.push("Solo sem descrição: " + solo.texto);
  },
  /* Sem dono na resposta, ou a missão muda de mãos com a tela aberta. */
  semSaberQuem: async function (m, e) {
    var eu = (await pedir("descricao-par-antigo", "GET", "/api/users/me")).dados.user.id;
    for (var dono of [null, "", undefined, 0]) escondida(await missao("descricao-par-antigo", m, { rotas: trocarMissao({ user_id: dono, partner_id: eu }) }), "dono " + dono, e);
    var r = await missao("descricao-dona", m, {}, async function (p, c, r) {
      r.semCartao = await p.evaluate(function () {
        var secao = document.getElementById("contexto-missao");
        var token = localStorage.getItem("nexus_v2_token");
        var eu = Number(NexusAbas.meuId());
        var vistos = [];
        [["ilegivel", eu], [token, eu + 1]].forEach(function (x) {
          localStorage.setItem("nexus_v2_token", token);
          NexusContexto.pintarNaMissao({ id: 7, user_id: eu, context: "a" });
          vistos.push(!secao.hidden);
          localStorage.setItem("nexus_v2_token", x[0]);
          NexusContexto.pintarNaMissao({ id: 7, user_id: x[1], context: "a" });
          vistos.push(!secao.hidden);
          document.getElementById("campo-contexto").value = "b";
          document.getElementById("form-contexto").dispatchEvent(new Event("submit", { cancelable: true }));
        });
        localStorage.setItem("nexus_v2_token", token);
        return vistos;
      });
      await p.waitForTimeout(300);
    });
    if (r.semCartao.join() !== "true,false,true,false") e.push("cartão ilegível ou missão de outra pessoa: " + r.semCartao);
    if (r.gravou.length) e.push("gravou depois de a pessoa deixar de ser a dona");
  },
  /* No Hoje, o pedido «me conte em duas linhas» só vira campo para o dono. */
  hoje: async function (m, e) {
    async function perguntar(conta, dono) {
      return abrir(conta, "hoje.html", "#vista-dia:not([hidden]), #vista-recuperacao:not([hidden])", m, { print: "hoje-" + dono, rotas: function (c) {
        return c.route(/localhost:3000\/api\/assistant\/mission/, function (r) { return r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ json: { answer: PEDIDO, source: "needs_context", needs_context: true, context_question: PEDIDO, model: null, fallback_reason: null, uses_left: 4 }, headers: CORS }); });
      } }, async function (p, c, r) {
        if (dono === "nao") await p.evaluate(function () { NexusAssistente.preparar({ id: 7, modo: "solo", titulo: "Projeto", souDono: false }, false); });
        await p.fill("#assistente-pergunta", "Por onde começo?", { timeout: 4000 });
        await p.click("#assistente-enviar");
        await p.waitForFunction(function () { return !document.getElementById("assistente-contexto").hidden || !/^(Respondendo…)?$/.test(document.getElementById("assistente-resposta").textContent); });
        r.campo = await p.isVisible("#assistente-contexto");
        r.resposta = await p.textContent("#assistente-resposta");
      });
    }
    var sim = await perguntar("descricao-solo-vazia", "sim");
    if (!sim.campo || sim.tela.indexOf(PEDIDO) === -1 || sim.tela.indexOf(AVISO) === -1) e.push("Hoje, dono em Solo: o pedido da descrição não apareceu");
    var nao = await perguntar("descricao-solo-vazia", "nao");
    if (nao.campo || nao.tudo.indexOf(PEDIDO) !== -1 || nao.resposta !== SEM_RESPOSTA || nao.tela.indexOf("Restam 4 respostas hoje.") === -1) e.push("Hoje, quem não é o dono recebeu o pedido da descrição: " + nao.resposta);
    var par = await abrir("descricao-par-antigo", "hoje.html", "#vista-dia:not([hidden]), #vista-recuperacao:not([hidden])", m);
    if (/Escrever a descrição|Guardar a descrição|me conte em duas linhas/.test(par.tela) || par.guardado.indexOf(DA_DONA) !== -1) e.push("Hoje do par: pedido ou texto da descrição");
  },
  /* No Grande Irmão da dupla, ninguém é levado a escrever a descrição. */
  dupla: async function (m, e) {
    for (var conta of ["descricao-par", "descricao-dona"]) {
      var r = await abrir(conta, "grande-irmao-duo.html?missao=7", "#campo-pergunta", m, { rotas: function (c) {
        return c.route(/localhost:3000\/api\/assistant\/duo\/7/, function (r) {
          var u = r.request().url().split("?")[0];
          if (r.request().method() === "OPTIONS") return r.fallback();
          if (/ask$/.test(u)) return r.fulfill({ json: { answer: PEDIDO, source: "needs_context", needs_context: true, context_question: PEDIDO, uses_left: 4 }, headers: CORS });
          if (/notes$/.test(u)) return r.fulfill({ json: { notes: [], next_before: null }, headers: CORS });
          return r.fulfill({ json: { consent: { choice: "yes" }, consent_version: "v", uses_left: 4, daily_limit: 4 }, headers: CORS });
        });
      } }, async function (p) {
        await p.fill("#campo-pergunta", "Por onde começo?");
        await p.click("#btn-enviar");
        await p.waitForFunction(function () { return document.getElementById("btn-enviar").getAttribute("aria-busy") === "false" && document.getElementById("resposta-gi").textContent !== "Respondendo…"; });
      });
      if (r.tudo.indexOf(PEDIDO) !== -1 || /descrição/i.test(r.tela)) e.push(conta + ": a tela da dupla pediu a descrição");
      if (r.tela.indexOf(SEM_RESPOSTA) === -1) e.push(conta + ": faltou a frase calma na tela da dupla");
    }
  },
  /* A dica do «quando e onde» na Missão (o começo da missão é de outro PR). */
  dica: async function (m, e) {
    for (var conta of ["descricao-solo", "descricao-dona"]) {
      var r = await missao(conta, m, { print: "dica-" + conta }, async function (p) { await p.click("#btn-editar-janela"); });
      if (r.tela.indexOf(DICA) === -1 || r.tela.indexOf("Só você vê.") !== -1) e.push(conta + ": dica do «quando e onde»");
    }
  }
};

var DONO = "String(missao.user_id) === eu;\n}\n\n/* A missão é da pessoa";
var TRAVA = "missao.id == null || !souDono(missao)";
var MUTANTES = [
  { nome: "todos veem o bloco (regra antiga)", casos: ["parNaoVe"], arquivo: "contexto.js", de: TRAVA, para: "missao.id == null" },
  { nome: "esconde só quando o texto não vem", casos: ["parNaoVe"], arquivo: "contexto.js", de: TRAVA, para: 'missao.id == null || !("context" in missao)' },
  { nome: "decide pelo nome", casos: ["nomeNaoDecide"], arquivo: "contexto.js", de: TRAVA, para: 'missao.id == null || missao.user_name !== JSON.parse(localStorage.getItem("nexus_v2_user")).username' },
  { nome: "o par conta como dono", casos: ["parNaoVe"], arquivo: "abas.js", de: DONO, para: "(String(missao.user_id) === eu || String(missao.partner_id) === eu);\n}\n\n/* A missão é da pessoa" },
  { nome: "sem dono na resposta, mostra", casos: ["semSaberQuem"], arquivo: "contexto.js", de: TRAVA, para: "missao.id == null || (missao.user_id && !souDono(missao))" },
  { nome: "cartão ilegível, mostra", casos: ["semSaberQuem"], arquivo: "contexto.js", de: TRAVA, para: "missao.id == null || (NexusAbas.meuId() && !souDono(missao))" },
  { nome: "o bloco fica quando a missão muda de mãos", casos: ["semSaberQuem"], arquivo: "contexto.js", de: "      missaoDaTela = null;\n      secao.hidden = true;\n", para: "      missaoDaTela = null;\n" },
  { nome: "grava depois de deixar de ser a dona", casos: ["semSaberQuem"], arquivo: "contexto.js", de: "      missaoDaTela = null;\n", para: "" },
  { nome: "esconde de todo Duo", casos: ["donoVe"], arquivo: "contexto.js", de: TRAVA, para: 'missao.id == null || missao.mode === "parceiro"' },
  { nome: "esconde do Rival", casos: ["donoVe"], arquivo: "contexto.js", de: TRAVA, para: 'missao.id == null || missao.mode === "rival"' },
  { nome: "esconde de todos", casos: ["donoVe"], arquivo: "contexto.js", de: TRAVA, para: "true" },
  { nome: "promete resposta melhor no Duo", casos: ["vazia"], arquivo: "contexto.js", de: "missaoDaTela && missaoDaTela.solo ?", para: "true ?" },
  { nome: "tira o convite do Solo", casos: ["vazia"], arquivo: "contexto.js", de: "missaoDaTela && missaoDaTela.solo ?", para: "false ?" },
  { nome: "aviso do campo sem «Não escreva»", casos: ["donoEscreve"], arquivo: "contexto.js", de: "Não escreva diagnóstico, remédio ou doença aqui. ", para: "" },
  { nome: "Hoje pede a quem não é o dono", casos: ["hoje"], arquivo: "assistente.js", de: "dados.needs_context === true && !podeDescrever", para: "false" },
  { nome: "Hoje não pede ao dono", casos: ["hoje"], arquivo: "assistente.js", de: "dados.needs_context === true && !podeDescrever", para: "dados.needs_context === true" },
  { nome: "o Hoje não diz quem é o dono", casos: ["hoje"], arquivo: "hoje.js", de: "souDono: NexusAbas.souDono(missao),", para: "" },
  { nome: "a dupla mostra o pedido", casos: ["dupla"], arquivo: "grande-irmao-duo.js", de: "  if (dados.needs_context === true) return falhou(A.TEXTOS.semResposta);\n", para: "" }
];

async function rodar(nome, mutante) {
  var e = [];
  try { await CASOS[nome](mutante, e); } catch (erro) { e.push((mutante ? "" : nome + ": ") + "a tela não respondeu: " + String(erro.message || erro).split("\n")[0]); }
  return e;
}

async function principal() {
  var falhas = [];
  if (ler("sw.js").indexOf('CACHE = "nexus-v2-v122"') === -1) falhas.push("o cache não está em nexus-v2-v122");
  MUTANTES.forEach(function (m) { if (ler(m.arquivo).split(m.de).length !== 2) falhas.push("mutante sem alvo único: " + m.nome); });
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].forEach(function (t) { if (!chromium) try { chromium = require(t).chromium; } catch (e) {} });
  if (!chromium) throw new Error("sem Playwright, as telas não foram conferidas");
  if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
  var s = http.createServer();
  var porta = await escutar(s);
  await new Promise(function (r) { s.close(r); });
  API = "http://127.0.0.1:" + porta;
  var mock = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(porta) }), stdio: "ignore" });
  var servidor = site();
  try {
    SITE = "http://127.0.0.1:" + (await escutar(servidor)) + "/nexus-v2/";
    for (var n = 0; n < 200; n++) {
      if (await fetch(API + "/api/notifications/vapid-key").then(function () { return true; }, function () { return false; })) break;
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    navegador = await chromium.launch();
    for (var nome of Object.keys(CASOS)) falhas = falhas.concat(await rodar(nome, null));
    if (!falhas.length) {
      var fila = MUTANTES.slice();
      await Promise.all([1, 2, 3].map(async function () {
        while (fila.length) {
          var m = fila.shift();
          var pego = [];
          for (var c of m.casos) if (!pego.length) pego = await rodar(c, m);
          if (!pego.length) falhas.push("mutante passou: " + m.nome);
          else if (!m.telaSome && /a tela não respondeu/.test(pego[0])) falhas.push("mutante reprovado só porque a tela não abriu: " + m.nome + " (" + pego[0] + ")");
        }
      }));
    }
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
    mock.kill();
  }
  if (falhas.length) { console.error("FALHOU:\n- " + falhas.join("\n- ")); process.exit(1); }
  console.log("ok: a descrição da missão é só do dono, na Missão e no Grande Irmão, com o servidor de antes e o novo; " + Object.keys(CASOS).length + " casos e " + MUTANTES.length + " mutantes reprovados");
  process.exit(0);
}

principal().catch(function (erro) { console.error("FALHOU: " + (erro && erro.stack || erro)); process.exit(1); });
