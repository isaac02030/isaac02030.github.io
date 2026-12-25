/* N1 no site (PR 106, ajustes de 21/12): avisos sem horário.
   1. Leitura: onboarding e Ajustes sem horário; textos novos; cache v99 sem
      horario.js; nada de reminder_time no site (fora a rota antiga em api.js).
   2. Check-in no navegador (API e aparelho simulados, nenhum servidor real):
      - o pedido aparece depois do registro e a página espera a resposta;
      - «Permitir avisos» + permitido: inscreve o aparelho e liga a escolha
        (PUT reminders: true) e diz que ligou;
      - «Agora não»: não pede ao navegador, não inscreve, não liga e segue;
      - recusou no navegador: não inscreve nem liga; falha no servidor: diz;
      - casos negados: já perguntado (inclusive quem só ignorou), permissão
        já decidida (concedida ou bloqueada) → sem pedido, segue sozinho.
   3. Ajustes no navegador: o interruptor lê a escolha, só muda com o servidor
      confirmando, liga pedindo permissão e inscrevendo, desliga sem pedir,
      erro com role=alert, carregamento falho deixa o interruptor parado,
      bloqueado no navegador mostra a ajuda.
   Também: o fuso vai à conta (GET /api/users/me/reminder com X-Timezone)
   depois da inscrição, uma vez por conta, e nunca o horário (Argos, 22/12);
   «Permitir neste aparelho» e a pergunta que some depois de respondida (Clara).
   4. Mutantes (trocam um trecho do arquivo servido): cada um tem de reprovar.
   Rode na raiz do repositório: node nexus-v2/dev/checar-aviso-n1.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var execSync = require("child_process").execSync;

var raiz = path.join(__dirname, "..");
var repo = path.join(raiz, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(condicao, mensagem, lista) {
  if (!condicao) (lista || falhas).push(mensagem);
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/* ---------- 1. Leitura ---------- */
var ob = ler("onboarding.html");
var obJs = ler("onboarding.js");
var aj = ler("ajustes.html");
var ajJs = ler("ajustes.js");
var ck = ler("checkin.html");
var ckJs = ler("checkin.js");
var sw = ler("sw.js");
var dados = ler("dados-textos.js");

quer(sw.indexOf('CACHE = "nexus-v2-v123"') !== -1, "o cache não está em nexus-v2-v123");
quer(sw.indexOf("horario.js") === -1 && !fs.existsSync(path.join(raiz, "horario.js")), "horario.js saiu do site e do cache");
quer(!/horario\.js|id="horario|reminder_time/.test(ob + aj), "sobrou campo ou script de horário no onboarding ou em Ajustes");
quer(!/reminder_time|saveReminderTime|NexusHorario|nexus_v2_lembrete|HORA_PADRAO/.test(obJs + ajJs), "sobrou código morto do horário (reminder_time) em onboarding.js ou ajustes.js");
quer(ob.indexOf(">Quer receber avisos?</h1>") !== -1 && obJs.indexOf('"Quer receber avisos? — Nexus"') !== -1, "o passo dos avisos não pergunta «Quer receber avisos?»");
quer(ob.indexOf("Um toque no horário") === -1 && ob.indexOf("Quando lembramos você?") === -1, "o passo dos avisos ainda fala de horário");
quer(ob.indexOf("Até 3 por dia, nunca de noite. Você não precisa escolher horário") !== -1, "o passo dos avisos não diz «até 3 por dia, nunca de noite»");
quer(ob.indexOf("O aparelho só pede a permissão depois do seu primeiro registro.") !== -1, "o passo dos avisos não diz quando a permissão é pedida");
quer(!/requestPermission/.test(semComentarios(obJs)), "o onboarding não pede permissão (N1: só depois do 1.º registro)");
quer(ck.indexOf(">Agora não</button>") !== -1 && ck.indexOf('<span class="btn-rotulo">Permitir avisos</span>') !== -1, "o pedido do check-in precisa de «Permitir avisos» e «Agora não»");
quer(ck.indexOf("Até 3 por dia, nunca de noite. Dá para desligar em Ajustes.") !== -1, "o pedido não diz «até 3 por dia» nem que dá para desligar");
/* Servidor PR 87 (codex 2d8831f): no modo da regra nada sai para quem já
   registrou o dia de hoje, e os dias livres da missão são pulados. */
quer(ck.indexOf("Lembretes nos dias da missão, se você ainda não tiver registrado.") !== -1, "o pedido não diz que só avisa nos dias da missão e sem registro feito");
var privN1 = ler("privacidade.html");
quer(privN1.indexOf("Só nos dias da missão e só se você ainda não registrou aquele dia.") !== -1, "a Privacidade não diz que só avisa nos dias da missão e sem registro feito");
/* Argos, 22/12 (codex 2d8831f): frases que o servidor desmentia. */
quer(privN1.indexOf("Não guardamos nem o fato de que houve alerta") === -1 && privN1.indexOf("A única coisa que fica é uma data: até quando os seus avisos ficam parados") !== -1, "seção 3: a pausa da crise grava uma data; a Privacidade precisa dizer isso");
quer(privN1.indexOf("nem para outra coisa além de contar quantos usaram o app") === -1, "seção 2: o último acesso também diminui os lembretes");
quer(privN1.indexOf("No dia difícil de uma missão, não mandamos lembrete dessa missão.") !== -1 && privN1.indexOf("Em dia difícil não mandamos nenhum") === -1, "seção 6: o dia difícil corta só a missão dele");
quer(privN1.indexOf("sem registrar o dia nem entrar na conta com e-mail e senha") !== -1 && !/dias sem abrir o app/.test(privN1), "seção 6: o que conta é registrar ou entrar com senha, não abrir o app");
quer(privN1.indexOf("na mesma missão, pelo menos 2 horas entre um e outro") !== -1 && privN1.indexOf("Um dos avisos do dia segue a hora do seu último registro") !== -1 && privN1.indexOf("O primeiro aviso do dia segue") === -1, "seção 6: a folga de 2 h é por missão e a hora do registro guia um dos avisos (Argos, 2df5d9a)");
quer(!/desligue a chave|pela chave “Lembretes/.test(privN1), "seção 6: «interruptor», não «chave» (em Ajustes, a chave é a de recuperação)");
quer(!/continua recebendo o lembrete nesse horário/.test(ler("privacidade.html")), "a Privacidade ainda diz que o horário antigo continua valendo (PR 87 mudou)");
quer(ck.indexOf("No máximo 3 vezes") === -1 && ckJs.indexOf("No máximo 3 vezes") === -1, "sobrou o texto ambíguo «No máximo 3 vezes»");
quer(/if \(sucessoRecaida\) return false;/.test(ckJs), "o pedido não pode aparecer depois de uma recaída");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(ckJs + ajJs)), "texto sempre por textContent");
quer(dados.indexOf("no horário que você escolheu") === -1, "Meus dados ainda fala de horário escolhido");
quer(/id="aviso-avisos" class="alerta" role="status"/.test(aj), "falta o aviso do interruptor em Ajustes");

/* ---------- 2 a 4. Navegador ---------- */
var CHAVE_VAPID = "AQIDBAUGBwg"; /* falsa: só precisa decodificar (base64url) */

function servirCom(mutante) {
  var tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
  return http.createServer(function (req, res) {
    var caminho = decodeURIComponent(req.url.split("?")[0]);
    var arquivo = path.normalize(path.join(repo, caminho));
    if (arquivo.indexOf(repo) !== 0 || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": tipos[path.extname(arquivo)] || "application/octet-stream" });
    var nome = path.basename(arquivo);
    if (mutante && mutante.arquivo === nome) {
      res.end(mutante.trocar(fs.readFileSync(arquivo, "utf8")));
      return;
    }
    fs.createReadStream(arquivo).pipe(res);
  });
}

/* Aparelho simulado: Notification e o service worker com pushManager. */
function aparelhoFalso(cfg) {
  /* A resposta do navegador vale para o aparelho: sobrevive à troca de página. */
  var permGuardada = null;
  try { permGuardada = localStorage.getItem("__perm_teste"); } catch (e) {}
  var estado = { perm: permGuardada || cfg.perm, pedidos: 0, inscricoes: 0 };
  window.__aparelho = estado;
  try {
    if (cfg.marca) localStorage.setItem("nexus_v2_aviso_perguntado", "1");
    localStorage.setItem("nexus_v2_token", "t." + btoa(JSON.stringify({ userId: 1 })) + ".x");
  } catch (e) {}
  function N() {}
  Object.defineProperty(N, "permission", { get: function () { return estado.perm; } });
  N.requestPermission = function () {
    estado.pedidos += 1;
    /* Conta também no aparelho: sobrevive à troca de página. */
    try { localStorage.setItem("__pedidos_teste", String(Number(localStorage.getItem("__pedidos_teste") || 0) + 1)); } catch (e) {}
    estado.perm = cfg.resposta;
    try { localStorage.setItem("__perm_teste", cfg.resposta); } catch (e) {}
    return new Promise(function (ok) { setTimeout(function () { ok(cfg.resposta); }, 20); });
  };
  Object.defineProperty(window, "Notification", { value: N, configurable: true, writable: true });
  var inscricao = null;
  var pushManager = {
    getSubscription: function () { return Promise.resolve(inscricao); },
    subscribe: function () {
      estado.inscricoes += 1;
      inscricao = { endpoint: "https://push.exemplo.invalid/1", toJSON: function () { return { endpoint: "https://push.exemplo.invalid/1", keys: { p256dh: "x", auth: "y" } }; }, unsubscribe: function () { return Promise.resolve(true); } };
      return new Promise(function (ok) { setTimeout(function () { ok(inscricao); }, 20); });
    }
  };
  var registro = { pushManager: pushManager };
  var swFalso = {
    register: function () { return Promise.resolve(registro); },
    getRegistration: function () { return Promise.resolve(registro); },
    ready: Promise.resolve(registro),
    addEventListener: function () {},
    controller: null
  };
  Object.defineProperty(navigator, "serviceWorker", { value: swFalso, configurable: true });
}

async function rodar(chromium, mutante) {
  var lista = [];
  var servidor = servirCom(mutante);
  await new Promise(function (ok) { servidor.listen(0, "127.0.0.1", ok); });
  var porta = servidor.address().port;
  var base = "http://127.0.0.1:" + porta + "/nexus-v2/";
  var navegador = await chromium.launch();
  var antes = new Date(Date.now() - 2 * 86400000).toISOString();

  async function contexto(cfg) {
    var ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", colorScheme: "light" });
    await ctx.addInitScript(aparelhoFalso, { perm: cfg.perm, resposta: cfg.resposta || "granted", marca: !!cfg.marca });
    var api = { subscribe: [], put: [], fuso: [], horario: [], escolha: cfg.escolha || null };
    var missao = { id: 7, user_id: 1, status: "active", mode: "solo", partner_id: null, category: "", proof_mode: "", daily_minimum: "Ler 5 páginas", why_it_matters: "Teste", started_at: antes, duration_days: 30 };
    await ctx.route("http://localhost:3000/**", async function (route) {
      var req = route.request();
      var url = new URL(req.url());
      var status = 200;
      var corpo = {};
      if (url.pathname === "/api/missions") corpo = [missao];
      else if (url.pathname === "/api/missions/7") corpo = missao;
      else if (url.pathname === "/api/checkins/7/streak") corpo = { today_done: false, missed_yesterday: false, recovery_needed: false, current_streak: 1 };
      else if (url.pathname === "/api/users/me/note-consent") corpo = { note_consent: "no" };
      else if (url.pathname === "/api/checkins" && req.method() === "POST") corpo = { checkin: { id: 1 }, note_saved: false };
      else if (url.pathname === "/api/notifications/vapid-key") corpo = { publicKey: CHAVE_VAPID };
      else if (url.pathname === "/api/notifications/subscribe" && req.method() === "POST") {
        api.subscribe.push(req.postData() || "");
        if (cfg.subFalha) { status = 500; corpo = { error: "falha" }; }
        else corpo = { saved: true };
      } else if (url.pathname === "/api/users/me/reminder" && req.method() === "GET") {
        /* O servidor grava o fuso do X-Timezone quando a conta não tem nenhum. */
        var fusoAparelho = req.headers()["x-timezone"] || "";
        api.fuso.push(fusoAparelho);
        corpo = { reminder_time: null, timezone: fusoAparelho || null };
      } else if (url.pathname === "/api/users/me/reminder") {
        api.horario.push(req.method());
        corpo = { reminder_time: "20:00", timezone: "Europe/Lisbon" };
      } else if (url.pathname === "/api/users/me/notification-preferences" && req.method() === "GET") {
        if (cfg.getFalha) { status = 500; corpo = { error: "falha" }; }
        else corpo = { reminders: { choice: api.escolha, decided_at: null }, news: null, messages: null };
      } else if (url.pathname === "/api/users/me/notification-preferences" && req.method() === "PUT") {
        var pedido = JSON.parse(req.postData() || "{}");
        api.put.push(pedido);
        if (cfg.putFalha) { status = 500; corpo = { error: "falha" }; }
        else {
          api.escolha = pedido.reminders === true ? "yes" : "no";
          corpo = { reminders: { choice: api.escolha, decided_at: new Date().toISOString() } };
        }
      } else if (url.pathname === "/api/users/me") corpo = { user: { id: 1, adult_confirmed: true } };
      await route.fulfill({ status: status, contentType: "application/json", body: JSON.stringify(corpo) });
    });
    return { ctx: ctx, api: api };
  }

  async function registrar(t) {
    var pagina = await t.ctx.newPage();
    await pagina.goto(base + "checkin.html", { waitUntil: "networkidle" });
    await pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    await pagina.fill("#nota", "Li as cinco páginas.");
    await pagina.click("#btn-registrar");
    try {
      await pagina.waitForSelector("#vista-sucesso:not([hidden])", { timeout: 10000 });
    } catch (erro) {
      throw new Error("o registro não terminou (infraestrutura do teste): " + ((await pagina.textContent("#alerta").catch(function () { return ""; })) || "").trim());
    }
    return pagina;
  }
  function aparelho(pagina) {
    return pagina.evaluate(function () { return Object.assign({}, window.__aparelho, { pedidos: Number(localStorage.getItem("__pedidos_teste") || 0), marca: localStorage.getItem("nexus_v2_aviso_perguntado") }); });
  }
  async function foiParaHoje(pagina) {
    try {
      await pagina.waitForURL(/hoje\.html/, { timeout: 4000 });
      return true;
    } catch (e) {
      return false;
    }
  }

  try {
    /* 2a. Permitir + permitido. */
    var t = await contexto({ perm: "default", resposta: "granted" });
    var p = await registrar(t);
    quer(await p.isVisible("#pedido-aviso"), "check-in: o pedido não aparece depois do 1.º registro", lista);
    quer((await p.evaluate(function () { return document.activeElement && document.activeElement.id; })) === "pedido-aviso-titulo", "check-in: o foco não vai à pergunta (leitor de tela)", lista);
    quer(/sucesso/.test((await p.getAttribute("#pedido-aviso-titulo", "aria-describedby")) || ""), "check-in: a pergunta não descreve o «Registro feito»", lista);
    quer((await aparelho(p)).marca === "1", "check-in: a marca «já perguntado» não é gravada quando o pedido aparece", lista);
    await p.waitForTimeout(1500);
    quer(/checkin\.html/.test(p.url()), "check-in: a página saiu sozinha com o pedido na tela", lista);
    if (await p.isVisible("#btn-aviso-sim")) {
      await p.click("#btn-aviso-sim");
      try { await p.waitForSelector("#btn-aviso-seguir:not([hidden])", { timeout: 6000 }); } catch (e) {}
      var a = await aparelho(p);
      quer(a.pedidos === 1, "check-in: «Permitir» não pediu ao navegador uma vez", lista);
      quer(a.inscricoes === 1 && t.api.subscribe.length === 1, "check-in: depois do «Permitir» o aparelho não foi inscrito no servidor", lista);
      quer(t.api.put.length === 1 && t.api.put[0].reminders === true, "check-in: depois do «Permitir» a escolha não foi ligada (PUT reminders: true)", lista);
      quer(/Os avisos estão ligados/.test(await p.textContent("#pedido-aviso-resultado")), "check-in: a tela não confirma que os avisos ligaram", lista);
      quer(await p.isVisible("#btn-aviso-seguir"), "check-in: falta «Continuar» depois da resposta", lista);
      quer(!(await p.isVisible("#pedido-aviso-titulo")) && !(await p.isVisible("#pedido-aviso-texto")), "check-in: a pergunta continua na tela depois de respondida", lista);
      quer(t.api.fuso.length === 1 && t.api.fuso[0].length > 0, "check-in: depois do «Permitir» o fuso não foi gravado (GET /api/users/me/reminder com X-Timezone)", lista);
      if (await p.isVisible("#btn-aviso-seguir")) {
        await p.click("#btn-aviso-seguir");
        quer(await foiParaHoje(p), "check-in: «Continuar» não leva ao Hoje", lista);
      }
    }
    /* Negado: no mesmo aparelho, o 2.º registro não pergunta de novo. */
    var p2 = await registrar(t);
    quer(!(await p2.isVisible("#pedido-aviso")), "check-in: perguntou de novo no 2.º registro", lista);
    quer(t.api.fuso.length === 1, "check-in: o fuso é pedido de novo a cada página (devia ser uma vez por conta)", lista);
    quer(t.api.horario.length === 0, "check-in: o site voltou a mexer no horário (PUT /api/users/me/reminder)", lista);
    await t.ctx.close();

    /* 2b. Agora não. */
    t = await contexto({ perm: "default", resposta: "granted" });
    p = await registrar(t);
    if (await p.isVisible("#btn-aviso-nao")) {
      await p.click("#btn-aviso-nao");
      quer(await foiParaHoje(p), "check-in: «Agora não» não segue para o Hoje", lista);
      var b = await aparelho(p);
      quer(b.pedidos === 0, "check-in: «Agora não» pediu permissão ao navegador", lista);
      quer(b.inscricoes === 0 && t.api.subscribe.length === 0 && t.api.put.length === 0, "check-in: «Agora não» inscreveu ou ligou os avisos", lista);
      quer(b.marca === "1", "check-in: «Agora não» não grava a marca", lista);
      quer(t.api.fuso.length === 0, "check-in: «Agora não» mexeu no fuso da conta", lista);
    } else quer(false, "check-in: falta o botão «Agora não»", lista);
    await t.ctx.close();

    /* 2c. Quem ignorou: o pedido apareceu e a pessoa saiu sem responder. */
    t = await contexto({ perm: "default", resposta: "granted" });
    p = await registrar(t);
    await p.close();
    p = await registrar(t);
    quer(!(await p.isVisible("#pedido-aviso")), "check-in: quem ignorou o pedido é perguntado de novo", lista);
    quer(await foiParaHoje(p), "check-in: sem pedido, a página não segue sozinha", lista);
    await t.ctx.close();

    /* 2d. Recusou no navegador. */
    t = await contexto({ perm: "default", resposta: "denied" });
    p = await registrar(t);
    if (await p.isVisible("#btn-aviso-sim")) {
      await p.click("#btn-aviso-sim");
      try { await p.waitForSelector("#btn-aviso-seguir:not([hidden])", { timeout: 6000 }); } catch (e) {}
      quer(t.api.subscribe.length === 0 && t.api.put.length === 0 && t.api.fuso.length === 0, "check-in: recusou no navegador e mesmo assim inscreveu, ligou ou gravou o fuso", lista);
      quer(/sem avisos/.test(await p.textContent("#pedido-aviso-resultado")), "check-in: a recusa não tem resposta calma", lista);
    }
    await t.ctx.close();

    /* 2e. Permitido, mas o servidor falhou ao ligar. */
    t = await contexto({ perm: "default", resposta: "granted", putFalha: true });
    p = await registrar(t);
    if (await p.isVisible("#btn-aviso-sim")) {
      await p.click("#btn-aviso-sim");
      try { await p.waitForSelector("#btn-aviso-seguir:not([hidden])", { timeout: 6000 }); } catch (e) {}
      quer(/não deu para ligar os avisos agora/.test(await p.textContent("#pedido-aviso-resultado")), "check-in: falha ao ligar no servidor aparece como ligado", lista);
    }
    await t.ctx.close();

    /* 2f. Negados: já perguntado; permissão já decidida. */
    var negados = [{ perm: "default", marca: true, nome: "já perguntado" }, { perm: "granted", nome: "já permitido" }, { perm: "denied", nome: "bloqueado" }];
    for (var i = 0; i < negados.length; i++) {
      t = await contexto(negados[i]);
      p = await registrar(t);
      quer(!(await p.isVisible("#pedido-aviso")), "check-in (" + negados[i].nome + "): o pedido aparece", lista);
      quer(await foiParaHoje(p), "check-in (" + negados[i].nome + "): a página não segue sozinha para o Hoje", lista);
      quer((await aparelho(p)).pedidos === 0, "check-in (" + negados[i].nome + "): pediu permissão", lista);
      await t.ctx.close();
    }

    /* 3. Ajustes. */
    async function ajustes(cfg, sufixo) {
      var x = await contexto(cfg);
      var pg = await x.ctx.newPage();
      await pg.goto(base + "ajustes.html" + (sufixo || ""), { waitUntil: "networkidle" });
      await pg.waitForTimeout(300);
      return { t: x, p: pg };
    }
    function estadoSw(pg) {
      return pg.evaluate(function () {
        var b = document.getElementById("sw-avisos");
        var aviso = document.getElementById("aviso-avisos");
        return { checado: b.getAttribute("aria-checked"), desabilitado: b.disabled, estado: document.getElementById("avisos-estado").textContent, aviso: aviso.hidden ? "" : aviso.textContent, papel: aviso.getAttribute("role"), bloqueado: !document.getElementById("avisos-bloqueados").hidden, ajuda: document.getElementById("avisos-bloqueados").textContent, permitir: !document.getElementById("btn-permitir-aparelho").hidden };
      });
    }
    /* 3a. Desligado → ligar pede permissão, inscreve e grava. */
    var j = await ajustes({ perm: "default", resposta: "granted", escolha: "no" });
    var e1 = await estadoSw(j.p);
    quer(e1.checado === "false" && !e1.desabilitado && e1.estado === "Desligado", "Ajustes: o interruptor não lê «desligado» do servidor", lista);
    await j.p.click("#sw-avisos");
    await j.p.waitForTimeout(600);
    var e2 = await estadoSw(j.p);
    var ap = await aparelho(j.p);
    quer(e2.checado === "true" && e2.estado === "Ligado", "Ajustes: ligar não ficou ligado", lista);
    quer(j.t.api.put.length === 1 && j.t.api.put[0].reminders === true, "Ajustes: ligar não mandou reminders: true", lista);
    quer(ap.pedidos === 1 && j.t.api.subscribe.length === 1, "Ajustes: ligar não pediu permissão nem inscreveu o aparelho", lista);
    quer(ap.marca === "1", "Ajustes: mexer no interruptor não conta como «já perguntado»", lista);
    quer(j.t.api.fuso.length === 1 && j.t.api.horario.length === 0, "Ajustes: ligar não gravou o fuso (ou mexeu no horário)", lista);
    quer(!e2.permitir, "Ajustes: «Permitir neste aparelho» aparece com o aparelho já inscrito", lista);
    quer(/ligados/.test(e2.aviso) && e2.papel === "status", "Ajustes: falta a confirmação calma depois de ligar", lista);
    await j.t.ctx.close();
    /* 3b. Ligado → desligar não pede permissão. */
    j = await ajustes({ perm: "granted", escolha: "yes" });
    quer((await estadoSw(j.p)).checado === "true", "Ajustes: o interruptor não lê «ligado» do servidor", lista);
    await j.p.click("#sw-avisos");
    await j.p.waitForTimeout(500);
    quer((await estadoSw(j.p)).checado === "false" && j.t.api.put.length === 1 && j.t.api.put[0].reminders === false, "Ajustes: desligar não mandou reminders: false", lista);
    quer((await aparelho(j.p)).pedidos === 0, "Ajustes: desligar pediu permissão", lista);
    await j.t.ctx.close();
    /* 3c. Negado: o servidor recusa → o interruptor não muda e o erro é alerta. */
    j = await ajustes({ perm: "granted", escolha: "no", putFalha: true });
    await j.p.click("#sw-avisos");
    await j.p.waitForTimeout(500);
    var e3 = await estadoSw(j.p);
    quer(e3.checado === "false", "Ajustes: o interruptor mudou sem o servidor confirmar", lista);
    quer(e3.papel === "alert" && /Não foi possível salvar agora/.test(e3.aviso), "Ajustes: o erro de salvar não aparece com role=alert", lista);
    await j.t.ctx.close();
    /* 3d. Negado: sem ler a escolha, o interruptor fica parado. */
    j = await ajustes({ perm: "granted", escolha: "yes", getFalha: true });
    var e4 = await estadoSw(j.p);
    quer(e4.desabilitado && /Não foi possível carregar suas escolhas de avisos/.test(e4.aviso) && e4.papel === "alert", "Ajustes: falha ao ler a escolha deixa o interruptor usável ou sem aviso", lista);
    await j.t.ctx.close();
    /* 3e. Sem internet ao abrir. */
    j = await ajustes({ perm: "granted", escolha: "yes" }, "?rede=off");
    quer((await estadoSw(j.p)).desabilitado, "Ajustes sem internet: o interruptor fica usável sem saber o estado", lista);
    await j.t.ctx.close();
    /* 3f. Bloqueado no navegador: estado e ajuda. */
    j = await ajustes({ perm: "denied", escolha: "yes" });
    var e5 = await estadoSw(j.p);
    quer(e5.estado === "Ligado, mas bloqueado neste aparelho" && e5.bloqueado && /libere os avisos do Nexus/.test(e5.ajuda), "Ajustes: bloqueado no navegador não mostra o estado e a ajuda", lista);
    quer(!/bloque/.test(e5.ajuda), "Ajustes bloqueado: a ajuda repete a frase do estado", lista);
    quer(!e5.permitir, "Ajustes bloqueado: «Permitir neste aparelho» não serve (o navegador não pergunta de novo)", lista);
    await j.t.ctx.close();
    /* 3g. Negado (Argos): a escolha salva, mas a inscrição falhou → nunca «ligados neste aparelho». */
    j = await ajustes({ perm: "default", resposta: "granted", escolha: "no", subFalha: true });
    await j.p.click("#sw-avisos");
    await j.p.waitForTimeout(600);
    var e6 = await estadoSw(j.p);
    quer(!/ligados neste aparelho/.test(e6.aviso) && /não deu para ligar os avisos neste aparelho/.test(e6.aviso) && e6.papel === "alert", "Ajustes: diz «ligados» com a inscrição falhando", lista);
    quer(e6.permitir, "Ajustes: depois da inscrição falhar, falta «Permitir neste aparelho» para tentar de novo", lista);
    await j.t.ctx.close();
    /* 3h. Clara: ligado e sem permissão → «Permitir neste aparelho» sem mexer na escolha. */
    j = await ajustes({ perm: "default", resposta: "granted", escolha: "yes" });
    var e7 = await estadoSw(j.p);
    quer(e7.permitir && e7.checado === "true", "Ajustes: ligado sem permissão não mostra «Permitir neste aparelho»", lista);
    if (e7.permitir) {
      await j.p.click("#btn-permitir-aparelho");
      await j.p.waitForTimeout(600);
      var e8 = await estadoSw(j.p);
      var ap8 = await aparelho(j.p);
      quer(ap8.pedidos === 1 && j.t.api.subscribe.length === 1 && j.t.api.fuso.length === 1, "Ajustes: «Permitir neste aparelho» não pediu, não inscreveu ou não gravou o fuso", lista);
      quer(j.t.api.put.length === 0 && e8.checado === "true", "Ajustes: «Permitir neste aparelho» mexeu na escolha", lista);
      quer(!e8.permitir && e8.estado === "Ligado", "Ajustes: depois de permitir, o botão não some", lista);
    }
    await j.t.ctx.close();
  } finally {
    await navegador.close();
    servidor.close();
  }
  return lista;
}

var MUTANTES = [
  { nome: "a marca só no «Permitir» (versão antiga)", arquivo: "checkin.js", trocar: function (s) { return s.replace("  marcarAvisoPerguntado();\n  var sim", "  var sim"); } },
  { nome: "a página sai sozinha com o pedido na tela", arquivo: "checkin.js", trocar: function (s) { return s.replace("if (esperandoAviso) return;", ""); } },
  { nome: "«Permitir» sem inscrever o aparelho", arquivo: "checkin.js", trocar: function (s) { return s.replace("var inscrito = await nexusComLimite(nexusInscreverAvisos(), LIMITE_LIGAR_AVISO_MS);", "var inscrito = true;"); } },
  { nome: "«Agora não» também pede ao navegador", arquivo: "checkin.js", trocar: function (s) { return s.replace("    nao.disabled = true;\n    seguir();", "    nao.disabled = true;\n    Notification.requestPermission();\n    seguir();"); } },
  { nome: "o interruptor muda sem confirmação", arquivo: "ajustes.js", trocar: function (s) { return s.replace("  if (!confirmou) {\n    pintarAvisos();", "  if (false) {\n    pintarAvisos();"); } },
  { nome: "o interruptor usável antes de ler a escolha", arquivo: "ajustes.js", trocar: function (s) { return s.replace("botao.disabled = !avisos.lido;", "botao.disabled = false;"); } },
  { nome: "sem gravar o fuso depois da inscrição", arquivo: "api.js", trocar: function (s) { return s.replace("  if (!resultado.ok) return false;\n  await nexusGravarFuso();", "  if (!resultado.ok) return false;"); } },
  { nome: "fuso pedido em toda página (sem a marca)", arquivo: "api.js", trocar: function (s) { return s.replace("if (localStorage.getItem(NEXUS_CHAVE_FUSO) === fuso) return true;", "if (false) return true;"); } },
  { nome: "Ajustes diz «ligados» mesmo com a inscrição falhando", arquivo: "ajustes.js", trocar: function (s) { return s.replace('if (queroLigar && aparelho === "falhou") {', "if (false) {"); } },
  { nome: "a pergunta fica na tela depois de respondida", arquivo: "checkin.js", trocar: function (s) { return s.replace('  document.getElementById("pedido-aviso-titulo").hidden = true;\n', ""); } },
  { nome: "sem foco na pergunta", arquivo: "checkin.js", trocar: function (s) { return s.replace('  NexusAbas.focar(document.getElementById("pedido-aviso-titulo"));\n', ""); } },
  { nome: "checkin.js do head antigo do PR (5314e2f)", arquivo: "checkin.js", trocar: function (s) {
    try { return execSync("git show 5314e2f:nexus-v2/checkin.js", { cwd: repo, encoding: "utf8" }); } catch (e) { return s.replace("function talvezPedirAviso(seguir) {", "function talvezPedirAviso(seguir) { return false;"); }
  } }
];

(async function () {
  var chromium;
  try {
    chromium = require("playwright").chromium;
  } catch (erro) {
    falhas.push("playwright não encontrado: a parte no navegador não rodou");
  }
  if (chromium) {
    var doNavegador = await rodar(chromium, null);
    falhas = falhas.concat(doNavegador);
    if (!doNavegador.length) {
      /* Em lotes de 4 em paralelo (cada um com o seu navegador e a sua porta),
         para a checagem caber em menos de 300 s. */
      var validos = MUTANTES.filter(function (m) {
        var original = ler(m.arquivo);
        if (m.trocar(original) === original) {
          falhas.push("mutante sem efeito (o trecho mudou): " + m.nome);
          return false;
        }
        return true;
      });
      for (var i = 0; i < validos.length; i += 4) {
        var lote = validos.slice(i, i + 4);
        var resultados = await Promise.all(lote.map(function (m) { return rodar(chromium, m); }));
        resultados.forEach(function (resultado, k) {
          if (!resultado.length) falhas.push("mutante passou (a checagem não pega): " + lote[k].nome);
        });
      }
    }
  }
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: N1 no site — passo dos avisos e Ajustes sem horário, pedido de aviso uma vez só depois do registro (com «Agora não»), inscrição e escolha ligadas, interruptor em Ajustes, casos negados e " + MUTANTES.length + " mutantes reprovados");
})().catch(function (erro) {
  console.error(erro && erro.stack ? erro.stack : erro);
  process.exit(1);
});
