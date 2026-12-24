/* Parte 5 (18/12): missão de parar, consentimento 5-C e troca única.
   1. Regras de parar.js e direcao.js (no aparelho): quem pode trocar, quem
      vê o convite, quem vê «Passei do limite hoje», frases de saúde.
   2. Arquivos: parar.js no cache v96, carregado nas telas, sem innerHTML.
   3. No navegador (API simulada por page.route, nenhum servidor real):
      - onboarding: limite no lugar do mínimo; bloco 5-C só na missão de
        parar, caixa desmarcada; sem a caixa, vai direction sem urge_plan e
        sem pedir consentimento; com a caixa, o sim vai ANTES da missão;
        503 direction_unavailable reenvia sem direção nem plano;
      - check-in: «Fiquei no limite»; «Passei do limite hoje» só com o sim e
        fora do Rival (também Rival esperando par); 403 do servidor esconde o
        botão e mostra a frase calma;
      - Missão: troca só para o dono, nunca no Rival; aviso do Duo antes;
        segunda troca (409) mostra a frase do servidor;
      - Hoje: convite só no Solo com frase de parar; cartão do Duo uma vez;
      - Meus dados: retirar chama DELETE; autorizar sem a caixa não envia.
   Casos negados: sem consentimento, Rival, segunda troca, parceiro.
   Rode na raiz do repositório: node nexus-v2/dev/checar-missao-parar.js */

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
    },
    document: { querySelectorAll: function () { return []; } }
  };
  vm.runInNewContext(ler("direcao.js"), caixa);
  vm.runInNewContext(ler("parar.js"), caixa);
  return caixa.window;
}

var w = carregar();
var D = w.NexusDirecao;
var P = w.NexusParar;
quer(P && typeof P.podeTrocar === "function", "parar.js não expõe NexusParar");
if (D && P) {
  [["Parar de fumar", true], ["Beber menos cerveja", true], ["Largar o vape", true], ["Apostar menos nas bets", true],
    ["Parar de ver vídeos curtos", false], ["Ler 10 páginas", false], ["Correr 5 km", false], [null, false]
  ].forEach(function (c) {
    quer(D.pareceSaude(c[0]) === c[1], "pareceSaude(«" + c[0] + "») devia ser " + c[1]);
  });
  var base = { id: 7, user_id: 1, status: "active", mode: "solo", partner_id: null, title: "Parar de ver vídeos curtos" };
  function m(extra) { return Object.assign({}, base, extra || {}); }
  quer(P.podeTrocar(m()) === true, "dono de missão Solo ativa pode trocar");
  quer(P.podeTrocar(m({ mode: "rival", partner_id: 2 })) === false, "Rival não pode trocar");
  quer(P.podeTrocar(m({ match_preference: "rival" })) === false, "Rival esperando par não pode trocar");
  quer(P.podeTrocar(m({ direction_switched_at: "2026-12-18T10:00:00Z", direction: "menos" })) === false, "segunda troca negada");
  quer(P.podeTrocar(m({ direction_switched_at: "2026-12-18T10:00:00Z", direction: "mais" })) === false, "com a marca da troca, nunca de novo");
  quer(P.podeTrocar(m({ direction: "menos" })) === false, "missão que já é de parar não troca");
  quer(P.podeTrocar(m({ status: "completed" })) === false, "missão terminada não troca");
  quer(P.podeTrocar(m({ mode: "parceiro", partner_id: 2 }), true) === false, "parceiro do Duo não troca (só o dono)");
  quer(P.podeTrocar(m({ mode: "parceiro", partner_id: 2 }), false) === true, "dono do Duo pode trocar");
  quer(P.podeConvidar(m()) === true, "convite: Solo com frase de parar");
  quer(P.podeConvidar(m({ title: "Ler 10 páginas" })) === false, "convite: frase que não parece de parar não convida (fica só no menu)");
  quer(P.podeConvidar(m({ mode: "parceiro", partner_id: 2 })) === false, "convite: no Duo fica só no menu da Missão");
  quer(P.podeConvidar(m({ mode: "rival", partner_id: 2 })) === false, "convite: nunca no Rival");
  var parar = m({ direction: "menos" });
  quer(P.podeMarcarRecaida(parar, "yes") === true, "recaída: missão de parar com o sim");
  quer(P.podeMarcarRecaida(parar, "no") === false, "recaída: sem o sim, o botão não aparece");
  quer(P.podeMarcarRecaida(parar, "desconhecida") === false && P.podeMarcarRecaida(parar, "indisponivel") === false, "recaída: escolha desconhecida ou antes da 026, sem botão");
  quer(P.podeMarcarRecaida(m({ direction: "menos", mode: "rival", partner_id: 2 }), "yes") === false, "recaída: nunca no Rival");
  quer(P.podeMarcarRecaida(m({ direction: "menos", match_preference: "rival" }), "yes") === false, "recaída: nunca no Rival esperando par");
  quer(P.podeMarcarRecaida(m(), "yes") === false, "recaída: só na missão de parar");
  quer(P.lerEscolha({ ok: true, dados: { health_consent: "yes", available: true } }) === "yes", "lerEscolha yes");
  quer(P.lerEscolha({ ok: true, dados: { health_consent: null, available: false } }) === "indisponivel", "lerEscolha antes da 026");
  quer(P.lerEscolha({ ok: false }) === "desconhecida", "lerEscolha falha");
  var duo = m({ mode: "parceiro", partner_id: 2, direction: "menos", direction_switched_at: "2026-12-18T10:00:00Z" });
  quer(P.deveAvisarDuo(duo) === true, "cartão do Duo aparece na primeira vez");
  P.marcarTrocaVista(duo);
  quer(P.deveAvisarDuo(duo) === false, "cartão do Duo some depois de visto");
  quer(P.deveAvisarDuo(m({ direction: "menos", direction_switched_at: "x" })) === false, "cartão do Duo não aparece no Solo");
}

/* ---------- 2. Arquivos ---------- */
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v123"') !== -1, "o cache não está em nexus-v2-v123");
quer(sw.indexOf('"./parar.js",') !== -1, "parar.js precisa estar no cache do service worker");
var pararJs = semComentarios(ler("parar.js"));
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(pararJs), "parar.js: texto sempre por textContent");
quer(!/fetch\(|XMLHttpRequest|sendBeacon/.test(pararJs), "parar.js não fala com a rede");
["onboarding.html", "checkin.html", "hoje.html", "missao.html", "meus-dados.html"].forEach(function (nome) {
  quer(/<script src="parar\.js"><\/script>/.test(ler(nome)), nome + " não carrega parar.js");
});
var onb = ler("onboarding.html");
quer(/<input id="saude-caixa"[^>]*type="checkbox"/.test(onb) && !/id="saude-caixa"[^>]*checked/.test(onb), "a caixa da 5-C precisa vir desmarcada");
quer(onb.indexOf('id="bloco-parar"') < onb.indexOf('id="vontade"'), "o consentimento vem antes do «quando der vontade»");
var onbJs = ler("onboarding.js");
var priv = ler("privacidade.html");
quer(/retirar qualquer consentimento<\/strong> \(o da nota, o das notas da dupla, o do plano e da marca de limite da missão de parar, o dos avisos\)/.test(priv), "Privacidade: o consentimento do plano e da marca precisa estar entre os que dá para retirar");
/* Ajuste menor do N1 em 22/12/2026: a data «em vigor» mudou; a versão continua beta-4. */
quer(/Versão beta-4 · em vigor desde 22\/12\/2026/.test(priv), "Privacidade publicada continua beta-4 (a 4.1 espera o Isaac)");
quer(!/vontade[^\n]*guardarRascunho|rascunho[^\n]*urge_plan/.test(onbJs), "o «quando der vontade» não vai para o rascunho do aparelho");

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
  var inicio = new Date(Date.now() - 3 * 86400000).toISOString();

  /* cen: { missao, saude ("yes"|null), criar: "ok"|"503"|"403", checkin: "ok"|"403", troca: "ok"|"409" } */
  async function abrir(pagina, cen, extraUrl) {
    var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", colorScheme: "light" });
    await contexto.addInitScript(function () {
      try { localStorage.setItem("nexus_v2_token", "t." + btoa(JSON.stringify({ userId: 1 })) + ".x"); } catch (e) {}
    });
    var log = [];
    var missao = Object.assign({ id: 7, user_id: 1, status: "active", mode: "solo", partner_id: null, title: "Parar de ver vídeos curtos", category: "outro", proof_mode: "text_note", daily_minimum: "0 vídeos", why_it_matters: "Dormir melhor", started_at: inicio, duration_days: 30, user_name: "ana" }, cen.missao || {});
    var criacoes = 0;
    await contexto.route("http://localhost:3000/**", async function (route) {
      var req = route.request();
      var url = new URL(req.url());
      var corpoPedido = req.postData() ? JSON.parse(req.postData()) : null;
      log.push({ metodo: req.method(), caminho: url.pathname, corpo: corpoPedido });
      var status = 200;
      var corpo = {};
      var p = url.pathname;
      if (p === "/api/missions" && req.method() === "GET") corpo = [missao];
      else if (p === "/api/missions" && req.method() === "POST") {
        criacoes += 1;
        if (cen.criar === "503" && criacoes === 1) { status = 503; corpo = { error: "A missão de parar ainda não está disponível.", code: "direction_unavailable" }; }
        else if (cen.criar === "403" && corpoPedido && corpoPedido.urge_plan) { status = 403; corpo = { error: "x", code: "health_consent_required" }; }
        else { status = 201; corpo = { mission: { id: 42, status: "active" } }; }
      } else if (p === "/api/missions/7" && req.method() === "GET") corpo = missao;
      else if (p === "/api/missions/7/direction") {
        if (cen.troca === "409") { status = 409; corpo = { error: "Esta missão já foi trocada uma vez.", code: "already_switched" }; }
        else { corpo = { saved: true, mission: Object.assign({}, missao, { direction: "menos", direction_switched_at: "2026-12-18T10:00:00Z", daily_minimum: (corpoPedido && corpoPedido.daily_minimum) || missao.daily_minimum }), message: "Pronto." }; }
      } else if (p === "/api/checkins/7/streak") corpo = { today_done: false, today_is_mission_day: true, recovery_needed: false };
      else if (p === "/api/checkins/7") corpo = { progress: {} };
      else if (p === "/api/checkins" && req.method() === "POST") {
        if (cen.checkin === "403") { status = 403; corpo = { error: "A marca «passei do limite» só é guardada com a sua autorização. Você pode registrar o dia normalmente.", code: "health_consent_required" }; }
        else { status = 201; corpo = { checkin: { id: 1, completed: true }, day: 4, relapse: !!(corpoPedido && corpoPedido.relapse), note_saved: false }; }
      } else if (p === "/api/users/me/note-consent") corpo = { note_consent: "yes" };
      else if (p === "/api/users/me/health-consent") {
        if (req.method() === "GET") corpo = { health_consent: cen.saude === "yes" ? "yes" : null, decided_at: cen.saude === "yes" ? "2026-12-18T09:00:00Z" : null, version: null, available: cen.disponivel !== false };
        else if (req.method() === "POST" && cen.consentFalha) { status = 500; corpo = { error: "falhou" }; }
        else if (req.method() === "POST") { cen.saude = "yes"; corpo = { health_consent: "yes", decided_at: "2026-12-18T09:00:00Z" }; }
        else { cen.saude = null; corpo = { health_consent: null, plans_deleted: 1, relapse_marks_deleted: 2 }; }
      } else if (p === "/api/users/me") corpo = { user: { id: 1, username: "ana", legal: {} } };
      else if (p === "/api/users/me/notification-preferences") corpo = { reminders: { choice: null }, news: { choice: null }, messages: { choice: null } };
      await route.fulfill({ status: status, contentType: "application/json", body: JSON.stringify(corpo) });
    });
    var pag = await contexto.newPage();
    await pag.goto("http://127.0.0.1:" + porta + "/nexus-v2/" + pagina + (extraUrl || ""), { waitUntil: "networkidle" });
    return { contexto: contexto, pagina: pag, log: log };
  }

  function pedidos(log, metodo, caminho) {
    return log.filter(function (x) { return x.metodo === metodo && x.caminho === caminho; });
  }

  async function ateContrato(t, frase, direcao) {
    await t.pagina.waitForSelector("#passo-1:not([hidden])", { timeout: 10000 });
    await t.pagina.click('label.carta:has(input[value="outro"])');
    await t.pagina.click("#form-1 button[type=submit]");
    await t.pagina.waitForSelector("#passo-2:not([hidden])");
    await t.pagina.fill("#objetivo", frase);
    if (direcao) await t.pagina.click('.direcao[data-direcao="' + direcao + '"]');
    await t.pagina.click("#form-2 button[type=submit]");
    await t.pagina.waitForSelector("#passo-3:not([hidden])");
    await t.pagina.waitForTimeout(150);
  }

  async function ateCriar(t) {
    await t.pagina.fill("#porque", "Quero dormir melhor");
    await t.pagina.fill("#minimo", "0");
    await t.pagina.click("#form-3 button[type=submit]");
    await t.pagina.waitForSelector("#passo-4:not([hidden])");
    await t.pagina.click("#form-4 button[type=submit]");
    await t.pagina.waitForSelector("#passo-5:not([hidden])");
    await t.pagina.click("#btn-comecar");
    await t.pagina.waitForURL(/hoje\.html/, { timeout: 10000 });
  }

  try {
    /* O1: parar SEM consentimento. */
    var o1 = await abrir("onboarding.html", { saude: null });
    await ateContrato(o1, "Parar de fumar");
    quer((await o1.pagina.textContent("#minimo-rotulo")).trim() === "Qual é o seu limite por dia?", "O1: a pergunta do mínimo devia virar a do limite");
    quer((await o1.pagina.textContent("#minimo-dica")).trim() === "Pode ser zero. Ex.: 0 cigarros.", "O1: a dica do limite está errada");
    quer(await o1.pagina.isVisible("#aviso-tratamento"), "O1: «Parar de fumar» devia mostrar o aviso «não é um tratamento»");
    quer(await o1.pagina.isVisible("#bloco-parar"), "O1: o bloco da 5-C devia aparecer na missão de parar");
    quer(!(await o1.pagina.isChecked("#saude-caixa")), "O1: a caixa da 5-C precisa vir desmarcada");
    var cartao1 = await o1.pagina.evaluate(function () {
      var c = document.getElementById("cartao-consent");
      if (!c) return null;
      var st = getComputedStyle(c);
      return { dentro: !!c.closest("#bloco-parar"), borda: parseFloat(st.borderTopWidth) || 0, caixa: !!c.querySelector("#saude-caixa"), vontadeFora: !c.querySelector("#vontade") };
    });
    quer(cartao1 && cartao1.dentro && cartao1.borda > 0 && cartao1.caixa, "O1: o 5-C precisa estar num cartão com borda, com a caixa dentro");
    quer(cartao1 && cartao1.vontadeFora, "O1: o «quando der vontade» fica fora do cartão do consentimento");
    quer(!(await o1.pagina.isVisible("#vontade")), "O1: sem a caixa, o «quando der vontade» não aparece");
    quer(await o1.pagina.isVisible("#aviso-duo-tipo"), "O1: falta o aviso de que o parceiro do Duo vê o tipo da missão");
    /* marcou, escreveu e desmarcou: o texto não pode ir. */
    await o1.pagina.click('label[for="saude-caixa"]');
    await o1.pagina.fill("#vontade", "texto que não pode ir");
    await o1.pagina.click('label[for="saude-caixa"]');
    quer(!(await o1.pagina.isVisible("#vontade")), "O1: desmarcar esconde o «quando der vontade»");
    await ateCriar(o1);
    var c1 = pedidos(o1.log, "POST", "/api/missions");
    quer(c1.length === 1 && c1[0].corpo.direction === "menos", "O1: a missão devia levar direction «menos»");
    quer(c1.length === 1 && !("urge_plan" in c1[0].corpo), "O1 (negado): sem consentimento, nada de urge_plan");
    quer(c1.length === 1 && c1[0].corpo.daily_minimum === "0", "O1: o limite zero devia ir como «0»");
    quer(pedidos(o1.log, "POST", "/api/users/me/health-consent").length === 0, "O1 (negado): sem a caixa, nenhum consentimento enviado");
    await o1.contexto.close();

    /* O2: parar COM consentimento: o sim vai antes da missão, com o plano. */
    var o2 = await abrir("onboarding.html", { saude: null });
    await ateContrato(o2, "Largar o vape");
    await o2.pagina.click('label[for="saude-caixa"]');
    quer(await o2.pagina.isVisible("#vontade"), "O2: com a caixa, o «quando der vontade» aparece");
    await o2.pagina.fill("#vontade", "  bebo água   e saio 5 minutos ");
    await ateCriar(o2);
    var idxSim = o2.log.findIndex(function (x) { return x.metodo === "POST" && x.caminho === "/api/users/me/health-consent"; });
    var idxMissao = o2.log.findIndex(function (x) { return x.metodo === "POST" && x.caminho === "/api/missions"; });
    quer(idxSim !== -1 && idxSim < idxMissao, "O2: o consentimento precisa ir antes da missão");
    quer(idxSim !== -1 && o2.log[idxSim].corpo && o2.log[idxSim].corpo.consent === true, "O2: o consentimento manda consent: true");
    quer(idxMissao !== -1 && o2.log[idxMissao].corpo.urge_plan === "bebo água e saio 5 minutos", "O2: o plano devia ir aparado");
    var rascunho = await o2.pagina.evaluate(function () { return JSON.stringify(sessionStorage) + JSON.stringify(localStorage); });
    quer(rascunho.indexOf("bebo água") === -1, "O2: o plano não pode ficar guardado no aparelho");
    await o2.contexto.close();

    /* O2b: o sim falhou no servidor: a missão nasce sem o plano, com aviso. */
    var o2b = await abrir("onboarding.html", { saude: null, consentFalha: true });
    await ateContrato(o2b, "Largar o vape");
    await o2b.pagina.click('label[for="saude-caixa"]');
    await o2b.pagina.fill("#vontade", "bebo água");
    await ateCriar(o2b);
    var c2b = pedidos(o2b.log, "POST", "/api/missions");
    quer(pedidos(o2b.log, "POST", "/api/users/me/health-consent").length === 1, "O2b: o sim foi tentado");
    quer(c2b.length === 1 && !("urge_plan" in c2b[0].corpo) && c2b[0].corpo.direction === "menos", "O2b (negado): sim que falhou não leva o plano");
    var aviso2b = await o2b.pagina.waitForSelector("#aviso-parar:not([hidden])", { timeout: 10000 }).then(function () { return true; }, function () { return false; });
    quer(aviso2b, "O2b: o Hoje precisa avisar que o plano não foi guardado");
    if (aviso2b) quer((await o2b.pagina.getAttribute("#aviso-parar", "role")) === "status" || (await o2b.pagina.getAttribute("#aviso-parar", "role")) === "alert", "O2b: o aviso do Hoje precisa ser lido pelo leitor de tela");
    await o2b.contexto.close();

    /* O3: servidor antes da 026 (503): reenvia sem direção nem plano. */
    var o3 = await abrir("onboarding.html", { saude: "yes", criar: "503" });
    await ateContrato(o3, "Parar de fumar");
    quer(await o3.pagina.isVisible("#consent-ja") && !(await o3.pagina.isVisible("#saude-caixa")), "O3: com o sim já dado, a caixa some e a frase diz como retirar");
    await o3.pagina.fill("#vontade", "caminho um pouco");
    await ateCriar(o3);
    var c3 = pedidos(o3.log, "POST", "/api/missions");
    quer(c3.length === 2 && c3[0].corpo.direction === "menos" && !("direction" in c3[1].corpo) && !("urge_plan" in c3[1].corpo), "O3: no 503 direction_unavailable, reenvia sem direction e sem urge_plan");
    var local3 = await o3.pagina.evaluate(function () { return localStorage.getItem("nexus_v2_direcao"); });
    quer(local3 === '{"42":"menos"}', "O3: a direção fica no aparelho quando o servidor ainda não guarda");
    await o3.contexto.close();

    /* O4: missão de fazer mais: nada muda. */
    var o4 = await abrir("onboarding.html", { saude: null });
    await ateContrato(o4, "Ler 10 páginas");
    quer((await o4.pagina.textContent("#minimo-rotulo")).trim() === "Qual é o mínimo de cada dia?", "O4: missão de fazer mais mantém a pergunta do mínimo");
    quer(!(await o4.pagina.isVisible("#bloco-parar")), "O4 (negado): o bloco da 5-C não aparece fora da missão de parar");
    quer(!(await o4.pagina.isVisible("#aviso-tratamento")), "O4: sem palavra de saúde, sem o aviso");
    quer(pedidos(o4.log, "GET", "/api/users/me/health-consent").length === 0, "O4: fora da missão de parar, nem lê o consentimento");
    await o4.contexto.close();

    /* C1: check-in de parar sem o sim: sem o botão da recaída. */
    var c1t = await abrir("checkin.html", { saude: null, missao: { direction: "menos" } });
    await c1t.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    quer((await c1t.pagina.textContent("#btn-registrar")).trim() === "Fiquei no limite", "C1: o botão principal devia dizer «Fiquei no limite»");
    quer((await c1t.pagina.textContent(".rotulo-minimo")).trim() === "O seu limite de hoje:", "C1: o rótulo devia dizer limite");
    quer(!(await c1t.pagina.isVisible("#btn-recaida")), "C1 (negado): sem consentimento, não há «Passei do limite hoje»");
    await c1t.contexto.close();

    /* C2: com o sim: a recaída vai com relapse: true e a frase certa. */
    var c2t = await abrir("checkin.html", { saude: "yes", missao: { direction: "menos" } });
    await c2t.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    quer(await c2t.pagina.isVisible("#btn-recaida"), "C2: com o sim, aparece «Passei do limite hoje»");
    var chips2 = await c2t.pagina.$$eval(".chip-nota", function (bs) { return bs.map(function (b) { return b.textContent.trim(); }); });
    quer(JSON.stringify(chips2) === JSON.stringify(["Segurei a vontade", "Pedi ajuda", "Foi difícil, mas fiquei no limite"]), "C2: na missão de parar, os chips são os da Clara (veio " + JSON.stringify(chips2) + ")");
    await c2t.pagina.click("#btn-recaida");
    await c2t.pagina.waitForSelector("#vista-sucesso:not([hidden])", { timeout: 10000 });
    var env2 = pedidos(c2t.log, "POST", "/api/checkins");
    quer(env2.length === 1 && env2[0].corpo.relapse === true && !("difficult" in env2[0].corpo), "C2: a recaída devia ir com relapse: true");
    quer(/Passar do limite não zera seus dias/.test(await c2t.pagina.textContent("#sucesso")), "C2: a frase de sucesso («Passar do limite não zera seus dias») não apareceu");
    /* Sem elogio (Isaac, 23/12): nem «Palavra cumprida», nem check, nem cor de sucesso. */
    var ok2 = await c2t.pagina.$eval("#sucesso", function (c) { return { texto: c.textContent, neutro: c.classList.contains("sucesso-neutro"), desenho: c.querySelector("path").getAttribute("d") }; });
    quer(!/Palavra cumprida/.test(ok2.texto) && ok2.neutro && ok2.desenho.indexOf("M12 13a1 1") !== -1, "C2: a recaída usa o círculo com ponto e a cor do texto (" + JSON.stringify(ok2) + ")");
    await c2t.contexto.close();

    /* C2b: missão de fazer mais: chips de sempre, sem recaída (caso negado). */
    var c2m = await abrir("checkin.html", { saude: "yes", missao: { direction: "mais", title: "Ler 10 páginas" } });
    await c2m.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    var chipsM = await c2m.pagina.$$eval(".chip-nota", function (bs) { return bs.map(function (b) { return b.textContent.trim(); }); });
    quer(JSON.stringify(chipsM) === JSON.stringify(["Consegui começar", "Pedi ajuda", "Foi difícil, mas fiz"]), "C2b: na missão de fazer mais, ficam os chips de sempre");
    quer(!(await c2m.pagina.isVisible("#btn-recaida")), "C2b (negado): fora da missão de parar, sem «Passei do limite hoje»");
    await c2m.contexto.close();

    /* C3: Rival (em par e esperando par): sem o botão, mesmo com o sim. */
    var rivais = [{ mode: "rival", partner_id: 8, partner_name: "bia" }, { mode: "solo", match_preference: "rival" }];
    for (var r = 0; r < rivais.length; r++) {
      var c3t = await abrir("checkin.html", { saude: "yes", missao: Object.assign({ direction: "menos" }, rivais[r]) });
      await c3t.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
      quer(!(await c3t.pagina.isVisible("#btn-recaida")), "C3 (negado): no Rival (" + JSON.stringify(rivais[r]) + ") não há recaída");
      await c3t.contexto.close();
    }

    /* C4: o servidor nega (403): o botão some e a frase calma aparece. */
    var c4t = await abrir("checkin.html", { saude: "yes", checkin: "403", missao: { direction: "menos" } });
    await c4t.pagina.waitForSelector("#vista-form:not([hidden])", { timeout: 10000 });
    await c4t.pagina.click("#btn-recaida");
    await c4t.pagina.waitForSelector("#alerta:not([hidden])", { timeout: 10000 });
    quer(/só é guardada com a sua autorização/.test(await c4t.pagina.textContent("#alerta")), "C4: a frase do 403 não apareceu");
    quer(!(await c4t.pagina.isVisible("#btn-recaida")), "C4: depois do 403, o botão da recaída some");
    quer((await c4t.pagina.getAttribute("#alerta", "role")) === "alert", "C4: o aviso precisa de role=alert");
    await c4t.contexto.close();

    /* M1: Missão Solo: troca pelo convite (?trocar=parar), sem aviso de Duo. */
    var m1 = await abrir("missao.html", { saude: null }, "?missao=7&trocar=parar");
    await m1.pagina.waitForSelector("#form-troca:not([hidden])", { timeout: 10000 });
    quer(!(await m1.pagina.isVisible("#troca-duo")), "M1: no Solo não há aviso do parceiro");
    quer(!(await m1.pagina.isVisible("#btn-abrir-troca")), "M1: com o formulário aberto, o link «Transformar» some");
    quer(!/mínimo de antes/.test(await m1.pagina.textContent("#form-troca")), "M1: «fica o mínimo de antes» não pode aparecer");
    /* Limite vazio: nada é enviado, o erro aparece e o campo ganha o foco. */
    await m1.pagina.click("#btn-trocar");
    await m1.pagina.waitForTimeout(200);
    quer(pedidos(m1.log, "POST", "/api/missions/7/direction").length === 0, "M1 (negado): limite vazio não envia a troca");
    quer(await m1.pagina.isVisible("#erro-limite") && (await m1.pagina.getAttribute("#erro-limite", "role")) === "alert", "M1: limite vazio mostra o erro com role=alert");
    quer((await m1.pagina.evaluate(function () { return document.activeElement && document.activeElement.id; })) === "campo-limite", "M1: limite vazio leva o foco ao campo");
    /* Cancelar devolve o link; abrir de novo. */
    await m1.pagina.click("#btn-cancelar-troca");
    quer(await m1.pagina.isVisible("#btn-abrir-troca") && !(await m1.pagina.isVisible("#erro-limite")), "M1: cancelar devolve o link e limpa o erro");
    await m1.pagina.click("#btn-abrir-troca");
    await m1.pagina.fill("#campo-limite", "0 vídeos por dia");
    await m1.pagina.click("#btn-trocar");
    await m1.pagina.waitForSelector("#troca-ok:not([hidden])", { timeout: 10000 });
    var t1 = pedidos(m1.log, "POST", "/api/missions/7/direction");
    quer(t1.length === 1 && t1[0].corpo.direction === "menos" && t1[0].corpo.daily_minimum === "0 vídeos por dia", "M1: a troca devia mandar direction menos e o limite");
    quer(!("urge_plan" in (t1[0] ? t1[0].corpo : {})), "M1: a troca não manda o plano");
    quer((await m1.pagina.textContent("#troca-ok")).trim() === "Pronto. Agora é uma missão de parar, e seus dias continuam.", "M1: frase do sucesso da troca");
    quer(!(await m1.pagina.isVisible("#btn-abrir-troca")), "M1: depois de trocar, o botão da troca some (uma vez só)");
    quer(!(await m1.pagina.isVisible("#btn-rival")), "M1 (negado): depois de virar missão de parar, sem «Convidar para Rival»");
    await m1.contexto.close();

    /* M1b: missão de fazer mais mostra «Convidar para Rival» (controle). */
    var m1b = await abrir("missao.html", { saude: null, missao: { title: "Ler 10 páginas", direction: "mais" } }, "?missao=7");
    await m1b.pagina.waitForSelector("#vista-missao:not([hidden])", { timeout: 10000 });
    await m1b.pagina.waitForTimeout(200);
    var rivalMais = await m1b.pagina.evaluate(function () { var b = document.getElementById("btn-rival"); return !!b && !b.hidden; });
    quer(rivalMais, "M1b: na missão de fazer mais, o convite Rival continua");
    await m1b.contexto.close();

    /* M2: Duo (dono): avisa antes; segunda troca (409) mostra a frase do servidor. */
    var m2 = await abrir("missao.html", { saude: null, troca: "409", missao: { mode: "parceiro", partner_id: 8, partner_name: "bia" } }, "?missao=7");
    await m2.pagina.waitForSelector("#btn-abrir-troca:not([hidden])", { timeout: 10000 });
    await m2.pagina.click("#btn-abrir-troca");
    quer(await m2.pagina.isVisible("#troca-duo"), "M2: no Duo, avisar antes que o parceiro vê a troca");
    quer(pedidos(m2.log, "POST", "/api/missions/7/direction").length === 0, "M2: o aviso do Duo aparece ANTES de qualquer envio");
    var ordemDuo = await m2.pagina.evaluate(function () {
      var aviso = document.getElementById("troca-duo"), botao = document.getElementById("btn-trocar");
      return !!(aviso.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    quer(ordemDuo, "M2: o aviso do Duo vem antes do botão «Transformar»");
    await m2.pagina.fill("#campo-limite", "0");
    await m2.pagina.click("#btn-trocar");
    await m2.pagina.waitForSelector("#alerta-troca:not([hidden])", { timeout: 10000 });
    quer(/já foi trocada uma vez/.test(await m2.pagina.textContent("#alerta-troca")), "M2 (negado): a segunda troca devia mostrar a frase do servidor");
    quer(!(await m2.pagina.isVisible("#btn-trocar")), "M2: depois do 409, não oferece trocar de novo");
    await m2.contexto.close();

    /* M3: Rival e parceiro (não dono): sem troca. */
    var m3 = await abrir("missao.html", { saude: null, missao: { mode: "rival", partner_id: 8, partner_name: "bia" } }, "?missao=7&trocar=parar");
    await m3.pagina.waitForSelector("#vista-missao:not([hidden])", { timeout: 10000 });
    await m3.pagina.waitForTimeout(300);
    quer(!(await m3.pagina.isVisible("#troca-missao")), "M3 (negado): no Rival não há troca, nem pelo convite");
    await m3.contexto.close();
    var m4 = await abrir("missao.html", { saude: null, missao: { mode: "parceiro", partner_id: 1, partner_name: "ana", user_name: "bia" } }, "?missao=7");
    await m4.pagina.evaluate(function () { try { localStorage.setItem("nexus_v2_user", JSON.stringify({ username: "ana" })); } catch (e) {} });
    await m4.pagina.reload({ waitUntil: "networkidle" });
    await m4.pagina.waitForTimeout(300);
    quer(await m4.pagina.isVisible("#vista-missao"), "M4: a Missão do parceiro devia abrir");
    quer(!(await m4.pagina.isVisible("#btn-abrir-troca")), "M4 (negado): o parceiro (não dono) não vê a troca");
    await m4.contexto.close();

    /* H1: Hoje Solo com frase de parar: convite; «Agora não» guarda. */
    var h1 = await abrir("hoje.html", { saude: null });
    await h1.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(await h1.pagina.isVisible("#cartao-troca"), "H1: o convite da troca devia aparecer (Solo, frase de parar)");
    quer(/trocar=parar/.test(await h1.pagina.getAttribute("#btn-ver-troca", "href")), "H1: o convite leva à Missão com trocar=parar");
    await h1.pagina.click("#btn-fechar-troca");
    await h1.pagina.reload({ waitUntil: "networkidle" });
    await h1.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(!(await h1.pagina.isVisible("#cartao-troca")), "H1: «Agora não» esconde o convite desta missão");
    await h1.contexto.close();

    /* H2: frase neutra e Rival: sem convite. Duo trocado: cartão uma vez. */
    var h2 = await abrir("hoje.html", { saude: null, missao: { title: "Ler 10 páginas" } });
    await h2.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(!(await h2.pagina.isVisible("#cartao-troca")), "H2 (negado): frase que não parece de parar não convida no Hoje");
    await h2.contexto.close();
    var h3 = await abrir("hoje.html", { saude: null, missao: { mode: "rival", partner_id: 8, partner_name: "bia" } });
    await h3.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(!(await h3.pagina.isVisible("#cartao-troca")), "H3 (negado): sem convite no Rival");
    await h3.contexto.close();
    var h4 = await abrir("hoje.html", { saude: null, missao: { mode: "parceiro", partner_id: 8, partner_name: "bia", direction: "menos", direction_switched_at: "2026-12-18T10:00:00Z" } });
    await h4.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(await h4.pagina.isVisible("#cartao-duo-troca"), "H4: o cartão do Duo devia aparecer");
    quer((await h4.pagina.textContent("#rotulo-minimo")).trim() === "O seu limite de hoje:", "H4: no Hoje, o rótulo da missão de parar diz limite");
    await h4.pagina.click("#btn-entendi-troca");
    await h4.pagina.reload({ waitUntil: "networkidle" });
    await h4.pagina.waitForSelector("#vista-dia:not([hidden])", { timeout: 10000 });
    quer(!(await h4.pagina.isVisible("#cartao-duo-troca")), "H4: depois de «Entendi», o cartão do Duo não volta");
    await h4.contexto.close();

    /* D1: Meus dados com o sim: desligar chama DELETE e muda o texto. */
    var d1 = await abrir("meus-dados.html", { saude: "yes" });
    await d1.pagina.waitForSelector("#secao-parar:not([hidden])", { timeout: 10000 });
    await d1.pagina.click("#btn-desligar-parar");
    quer(await d1.pagina.isVisible("#dialogo-desligar-parar"), "D1: «Desligar e apagar» pede confirmação");
    quer((await d1.pagina.evaluate(function () { return document.activeElement && document.activeElement.id; })) === "btn-cancelar-desligar-parar", "D1: o foco começa em «Cancelar»");
    await d1.pagina.click("#btn-cancelar-desligar-parar");
    await d1.pagina.waitForTimeout(150);
    quer(pedidos(d1.log, "DELETE", "/api/users/me/health-consent").length === 0, "D1 (negado): cancelar não apaga nada");
    await d1.pagina.click("#btn-desligar-parar");
    await d1.pagina.click("#btn-confirmar-desligar-parar");
    await d1.pagina.waitForSelector("#aviso-parar:not([hidden])", { timeout: 10000 });
    quer(pedidos(d1.log, "DELETE", "/api/users/me/health-consent").length === 1, "D1: desligar devia chamar DELETE");
    quer(/não autorizou/.test(await d1.pagina.textContent("#parar-estado")), "D1: depois de desligar, o estado diz que não autorizou");
    await d1.contexto.close();

    /* D2: sem o sim: autorizar sem a caixa não envia; com a caixa, envia. */
    var d2 = await abrir("meus-dados.html", { saude: null });
    await d2.pagina.waitForSelector("#secao-parar:not([hidden])", { timeout: 10000 });
    quer((await d2.pagina.getAttribute("#btn-autorizar-parar", "aria-disabled")) === "true", "D2: sem a caixa, «Guardar escolha» fica desabilitado");
    await d2.pagina.click("#btn-autorizar-parar", { force: true });
    await d2.pagina.waitForTimeout(200);
    quer(pedidos(d2.log, "POST", "/api/users/me/health-consent").length === 0, "D2 (negado): sem a caixa, nada é enviado");
    await d2.pagina.click('label[for="parar-caixa"]');
    await d2.pagina.click("#btn-autorizar-parar");
    await d2.pagina.waitForSelector("#parar-sim:not([hidden])", { timeout: 10000 });
    quer(pedidos(d2.log, "POST", "/api/users/me/health-consent").length === 1, "D2: com a caixa, o sim é enviado");
    await d2.contexto.close();

    /* D3: antes da 026: a seção não aparece. */
    var d3 = await abrir("meus-dados.html", { saude: null, disponivel: false });
    await d3.pagina.waitForSelector("#vista-dados:not([hidden])", { timeout: 10000 });
    await d3.pagina.waitForTimeout(200);
    quer(!(await d3.pagina.isVisible("#secao-parar")), "D3: antes da migração 026 a seção não aparece");
    await d3.contexto.close();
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
  console.log("ok: missão de parar (limite, 5-C antes do plano, recaída só com o sim e fora do Rival, troca única só do dono, convite só no Solo, cartão do Duo, retirar em Meus dados)");
});
