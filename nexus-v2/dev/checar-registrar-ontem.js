/* Parte 3 (17/12): registrar ontem no site.
   1. Cartão no Hoje com os dois botões, só até as 12h, e antes da recuperação.
   2. Check-in manda for_day=yesterday; título, sucesso e aviso do par certos.
   3. Trilha marca o dia registrado depois (sem hora).
   4. Cache subido; texto puro; some na crise.
   Rode na raiz do repositório: node nexus-v2/dev/checar-registrar-ontem.js */

var fs = require("fs");
var path = require("path");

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

var html = ler("hoje.html");
var hojeJs = ler("hoje.js");
var checkinJs = ler("checkin.js");
var api = ler("api.js");
var css = ler("hoje.css");
var trilha = ler("trilha.js");
var sw = ler("sw.js");

/* Cartão */
quer(/id="cartao-ontem"/.test(html), "falta o cartão de ontem no Hoje");
quer(html.indexOf("Ontem ficou sem registro. Você fez?") !== -1, "falta a frase do cartão");
quer(/id="btn-registrar-ontem"/.test(html) && /id="btn-nao-ontem"/.test(html), "faltam os botões do cartão");
quer(/function podeRegistrarOntem\(modelo\)/.test(hojeJs), "falta a regra do cartão");
["modelo.missedYesterday !== true", "modelo.hojeFeito === true", "modelo.diaLivre === true", "faltas > 1", "new Date().getHours() < 12"].forEach(function (trecho) {
  quer(hojeJs.indexOf(trecho) !== -1, "a regra não confere: " + trecho);
});
quer(/modelo.recuperacao && modelo.diaLivre !== true && !podeRegistrarOntem\(modelo\)/.test(hojeJs), "o cartão não toma o lugar da recuperação antes das 12h");
quer(/#vista-dia:has\(\.assistente\.crise\) \.cartao-ontem/.test(css), "o cartão não some na crise");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(checkinJs)) && !/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs)), "texto sempre por textContent");

/* Check-in */
quer(/registrarDia\(missaoAtual\.id, notaEscrita\(\), ontemPedido\(\) \? "yesterday" : ""\)/.test(checkinJs), "o check-in não manda for_day");
quer(/corpo\.for_day = "yesterday"/.test(api), "a api.js não manda for_day");
quer(checkinJs.indexOf('"Registro de ontem"') !== -1, "o título não diz ontem");
quer(checkinJs.indexOf('"Ontem registrado. Obrigado por voltar."') !== -1, "o sucesso não diz ontem");
quer(/\^\(parceiro\|duo\|rival\)\$/.test(checkinJs), "o aviso do par não é só Duo/Rival");

/* Trilha */
quer(/loggedLate: item\.logged_late === true/.test(ler("registro-dias.js")), "a trilha não lê a marca");
quer(/tardio/.test(trilha) && /Registrado depois/.test(trilha), "a trilha não mostra o registrado depois");

quer(sw.indexOf('CACHE = "nexus-v2-v114"') !== -1, "o cache não está em nexus-v2-v114");
quer(/function decidirMissao\(missao, todayDone, semRede\) \{\n  missaoAtual = missao;[\s\S]{0,120}pintarOntem\(\);/.test(checkinJs), "pintarOntem() não roda depois de missaoAtual");
quer(/TITULO_REGISTRO = "Registro de ontem"/.test(checkinJs), "o título de ontem não sobrevive à troca de vista");

/* No navegador, na ordem real (a leitura do código deixou passar dois defeitos):
   aviso só no Duo/Rival, nunca no Solo; título «Registro de ontem» no formulário
   e no sucesso. API simulada por page.route; nenhum servidor real. */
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
  var tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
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
  var ontem = new Date(Date.now() - 2 * 86400000).toISOString();

  async function abrir(modo) {
    var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", colorScheme: "light" });
    await contexto.addInitScript(function () {
      try { localStorage.setItem("nexus_v2_token", "t." + btoa(JSON.stringify({ userId: 1 })) + ".x"); } catch (e) {}
    });
    var missao = { id: 7, user_id: 1, status: "active", mode: modo, partner_id: modo === "solo" ? null : 8, category: "", proof_mode: "", daily_minimum: "Ler 5 páginas", why_it_matters: "Teste", started_at: ontem, duration_days: 30 };
    var pedidos = [];
    await contexto.route("http://localhost:3000/**", async function (route) {
      var req = route.request();
      var url = new URL(req.url());
      var corpo = {};
      if (url.pathname === "/api/missions") corpo = [missao];
      else if (url.pathname === "/api/missions/7") corpo = missao;
      else if (url.pathname === "/api/checkins/7/streak") corpo = { today_done: false, missed_yesterday: true, recovery_needed: false, current_streak: 1 };
      else if (url.pathname === "/api/users/me/note-consent") corpo = { note_consent: "no" };
      else if (url.pathname === "/api/checkins" && req.method() === "POST") {
        pedidos.push(req.postData() || "");
        corpo = { checkin: { id: 1 }, note_saved: false };
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
    });
    var pagina = await contexto.newPage();
    await pagina.goto("http://127.0.0.1:" + porta + "/nexus-v2/checkin.html?for_day=yesterday", { waitUntil: "networkidle" });
    await pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    return { contexto: contexto, pagina: pagina, pedidos: pedidos };
  }

  try {
    var modos = ["solo", "parceiro", "duo", "rival"];
    for (var i = 0; i < modos.length; i++) {
      var modo = modos[i];
      var t = await abrir(modo);
      var aviso = await t.pagina.isVisible("#ontem-parceiro");
      if (modo === "solo") quer(!aviso, "Solo: o aviso do parceiro/rival aparece sem par");
      else quer(aviso, modo + ": o aviso do parceiro/rival não aparece");
      quer((await t.pagina.textContent("#titulo")).trim() === "Registro de ontem", modo + ": o título do formulário não diz ontem");
      quer(await t.pagina.isVisible("#ontem-data"), modo + ": a data de ontem não aparece");
      quer(!(await t.pagina.isVisible("#link-dificil")), modo + ": o link «Hoje é dia difícil» aparece no modo ontem (o servidor recusa difficult com for_day)");
      if (modo === "solo" || modo === "parceiro") {
        await t.pagina.fill("#nota", "Li as cinco páginas.");
        await t.pagina.click("#btn-registrar");
        await t.pagina.waitForSelector("#vista-sucesso:not([hidden])", { timeout: 10000 });
        quer((await t.pagina.textContent("#titulo")).trim() === "Registro de ontem", modo + ": o título do sucesso volta a dizer hoje");
        quer(/Ontem registrado/.test(await t.pagina.textContent("#sucesso")), modo + ": o sucesso não diz ontem");
        quer(t.pedidos.length === 1 && /"for_day":"yesterday"/.test(t.pedidos[0]), modo + ": o envio não levou for_day=yesterday");
      }
      await t.contexto.close();
    }
    /* Caso negado: sem ?for_day, nada de ontem aparece. */
    var c = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    await c.addInitScript(function () { try { localStorage.setItem("nexus_v2_token", "t." + btoa(JSON.stringify({ userId: 1 })) + ".x"); } catch (e) {} });
    await c.route("http://localhost:3000/**", async function (route) {
      var u = new URL(route.request().url()).pathname;
      var m = { id: 7, user_id: 1, status: "active", mode: "rival", partner_id: 8, category: "", proof_mode: "", daily_minimum: "Ler", why_it_matters: "T", started_at: ontem, duration_days: 30 };
      var b = u === "/api/missions" ? [m] : u === "/api/missions/7" ? m : u === "/api/checkins/7/streak" ? { today_done: false } : { note_consent: "no" };
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
    });
    var p = await c.newPage();
    await p.goto("http://127.0.0.1:" + porta + "/nexus-v2/checkin.html", { waitUntil: "networkidle" });
    await p.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    quer(!(await p.isVisible("#linha-ontem")), "sem for_day: a linha de ontem aparece");
    quer((await p.textContent("#titulo")).trim() === "Registro de hoje", "sem for_day: o título deixou de dizer hoje");
    quer(await p.isVisible("#link-dificil"), "sem for_day: o link «Hoje é dia difícil» sumiu");
    await c.close();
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
  console.log("ok: registrar ontem no Hoje e no check-in (aviso só no Duo/Rival e título «ontem» no navegador), marca na trilha, some na crise e sem hora visível");
});
