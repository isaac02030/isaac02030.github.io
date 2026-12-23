/* Frase do dia em que a pessoa «passou do limite» (Isaac, 23/12): nunca «Palavra
   cumprida». O Hoje e o check-in dizem «Dia registrado. O ciclo continua.», com um
   círculo com ponto e a cor do texto.
   Navegador (mock local): claro e escuro; várias missões, cada uma com o seu estado;
   dia comum, dia difícil, pendente e marca de outro dia não mudam; sem internet a tela
   não elogia e o aparelho não guarda a marca; a ajuda fica igual.
   Título novo: o Hoje só acompanha; a tela «Novo título» ainda abre no registro.
   Mutantes no arquivo servido têm de reprovar. Com --prints <pasta>, guarda prints.
   Rode na raiz: node nexus-v2/dev/checar-frase-limite.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA = argPrints !== -1 ? process.argv[argPrints + 1] : "";
var PORTA = 0, PORTA_SITE = 0, navegador = null, sessoes = {};
var COMUM = "semana-livre@exemplo.com";
var FEITAS = "hoje-todas-registradas@exemplo.com";
var FRASE = "Dia registrado. O ciclo continua.";
var FEITO = "Registro feito. Palavra cumprida hoje.";
var DIFICIL = "Dia difícil registrado. O mínimo de hoje era pequeno, e você o cumpriu.";
var PENDENTE = "Ainda não registrou o dia.";
var PONTO = "zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z";
var CHECK = "zM8 12.5l2.6 2.6L16.5 9";
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };

function portaLivre() {
  return new Promise(function (r) {
    var s = require("net").createServer();
    s.listen(0, "127.0.0.1", function () { var p = s.address().port; s.close(function () { r(p); }); });
  });
}
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) { res.writeHead(404); return res.end(); }
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (r) { servidor.listen(0, "127.0.0.1", function () { PORTA_SITE = servidor.address().port; r(servidor); }); });
}
async function entrar(email) {
  if (sessoes[email]) return sessoes[email];
  for (var n = 0; ; n++) {
    try {
      var r = await fetch("http://127.0.0.1:" + PORTA + "/api/users/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email, password: "senha123" }) });
      return (sessoes[email] = await r.json());
    } catch (erro) {
      if (n > 80) throw new Error("mock não subiu");
      await new Promise(function (ok) { setTimeout(ok, 100); });
    }
  }
}
function json(corpo, status) {
  return { status: status || 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(corpo) };
}

/* o: email, escuro, seq (função que muda o /streak), posta (resposta do registro),
   merito (título do servidor), local, sessao, mutante, largura, altura, escala. */
async function abrir(pagina, o) {
  var s = await entrar(o.email || COMUM);
  var ctx = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, deviceScaleFactor: o.escala || 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: o.escuro ? "dark" : "light" });
  await ctx.addInitScript(function (d) {
    if (sessionStorage.getItem("__ini")) return;
    localStorage.setItem("nexus_v2_token", d.token);
    localStorage.setItem("nexus_v2_user", JSON.stringify(d.user || {}));
    localStorage.setItem("nexus_v2_aviso_perguntado", "1");
    Object.keys(d.local).forEach(function (k) { localStorage.setItem(k, d.local[k]); });
    sessionStorage.setItem("__ini", "1");
  }, Object.assign({}, s, { local: o.local || {} }));
  /* A tela de sucesso sai sozinha: guarda o que ela mostrou. */
  await ctx.addInitScript(function () {
    window.addEventListener("DOMContentLoaded", function () {
      var caixa = document.getElementById("sucesso");
      if (caixa) new MutationObserver(function () {
        if (!caixa.textContent) return;
        var traco = caixa.querySelector("path");
        var sonda = document.createElement("i");
        sonda.style.color = "var(--text)";
        document.body.appendChild(sonda);
        sessionStorage.setItem("teste_sucesso", JSON.stringify({ texto: caixa.textContent, desenho: traco ? traco.getAttribute("d") : "", corNeutra: getComputedStyle(caixa).color === getComputedStyle(sonda).color, anima: !!caixa.querySelector(".sucesso-anima") }));
      }).observe(caixa, { childList: true });
    });
  });
  var m = o.mutante;
  if (m) await ctx.route(new RegExp("/nexus-v2/" + m.arquivo.replace(/\./g, "\\.") + "(\\?|$)"), async function (rota) {
    var texto = ler(m.arquivo);
    if (texto.indexOf(m.de) !== -1) m.usado = true;
    await rota.fulfill({ status: 200, contentType: TIPOS[path.extname(m.arquivo)], body: texto.replace(m.de, function () { return m.para; }) }).catch(function () {});
  });
  var t = { ctx: ctx, erros: [], envios: [] };
  await ctx.route("http://localhost:3000/**", async function (rota) {
    var url = rota.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    var metodo = rota.request().method();
    try {
      if (metodo === "POST") t.envios.push(url.replace(/^.*\/api/, "/api") + " " + (rota.request().postData() || ""));
      if (metodo === "POST" && /\/api\/checkins(\?|$)/.test(url) && o.posta) return await rota.fulfill(json(o.posta, 201));
      if (metodo === "POST" && /\/api\/assistant/.test(url)) return await rota.fulfill(json({ crisis: true, message: "Texto de ajuda.", source: "crisis" }));
      if (metodo === "GET" && /\/communities\/merit\/me/.test(url) && o.merito) return await rota.fulfill(json({ title: o.merito }));
      if (o.prende && /\/streak(\?|$)/.test(url)) return;
      var r = await rota.fetch({ url: url });
      if (metodo === "GET" && /\/streak(\?|$)/.test(url) && o.seq) {
        var seq = await r.json();
        o.seq(seq);
        return await rota.fulfill({ response: r, json: seq });
      }
      return await rota.fulfill({ response: r });
    } catch (erro) { return rota.abort().catch(function () {}); }
  });
  ctx.setDefaultTimeout(6000);
  t.p = await ctx.newPage();
  t.p.on("pageerror", function (e) { t.erros.push(e.message); });
  t.ir = async function (pg) {
    await t.p.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + pg + (pg.indexOf("?") === -1 ? "?" : "&") + "tema=" + (o.escuro ? "escuro" : "claro"), { waitUntil: "load" });
    if (!o.prende) await t.pronto();
  };
  t.pronto = async function () {
    await t.p.waitForFunction(function () { var c = document.getElementById("conteudo"); return !!c && c.getAttribute("aria-busy") !== "true" && !document.querySelector("#vista-carregando:not([hidden])"); });
    await t.p.waitForTimeout(250);
  };
  await t.ir(pagina);
  return t;
}
function ler(nome) { return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n"); }

function lerHoje() {
  function cor(valor) {
    var i = document.createElement("i");
    i.style.color = valor;
    document.body.appendChild(i);
    var c = getComputedStyle(i).color;
    i.remove();
    return c;
  }
  function bloco(el) {
    var svg = el && el.querySelector("svg");
    return { texto: el ? el.textContent : "", desenho: svg ? svg.querySelector("path").getAttribute("d") : "", cor: el ? getComputedStyle(el).color : "", corIcone: svg ? getComputedStyle(svg).color : "", mudo: !svg || svg.getAttribute("aria-hidden") === "true" };
  }
  return {
    vista: (document.querySelector(".vista:not([hidden])") || {}).id || "",
    estado: bloco(document.getElementById("estado")),
    linhas: Array.prototype.map.call(document.querySelectorAll(".linha-outra-estado"), bloco).filter(function (l) { return l.texto !== "Dia livre."; }),
    tudo: document.body.innerText + Array.prototype.map.call(document.querySelectorAll("[aria-label]"), function (x) { return x.getAttribute("aria-label"); }).join(" "),
    ajuda: [].map.call(document.querySelectorAll("#link-ajuda, .assistente.crise"), function (x) { return x.outerHTML; }).join(""),
    guarda: JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
    texto: cor("var(--text)"), sucesso: cor("var(--success)"), acento: cor("var(--accent)")
  };
}
async function comoEsta(t) { return t.p.evaluate(lerHoje); }

/* Confere um bloco do estado: tipo «neutro», «feito», «dificil» ou «pendente». */
function conferir(e, onde, s, tipo) {
  var certo = { neutro: [FRASE, PONTO, s.texto, s.texto], feito: [FEITO, CHECK, s.sucesso, s.sucesso], dificil: [DIFICIL, "M20 14.5A8.5", s.texto, s.acento], pendente: [PENDENTE, "0 0 18z", s.texto, ""] }[tipo];
  var b = s.estado;
  if (s.vista !== "vista-dia") e.push(onde + ": a tela não abriu (" + s.vista + ")");
  if (b.texto !== certo[0]) e.push(onde + ": a frase devia ser «" + certo[0] + "» (veio «" + b.texto + "»)");
  if (b.desenho.indexOf(certo[1]) === -1) e.push(onde + ": desenho errado (" + b.desenho + ")");
  if (b.cor !== certo[2] || (certo[3] && b.corIcone !== certo[3])) e.push(onde + ": cor errada (" + b.cor + ", " + b.corIcone + ")");
  if (!b.mudo) e.push(onde + ": o desenho é decorativo");
  if (tipo === "neutro" && (/palavra cumprida/i.test(s.tudo) || /passou? do limite/i.test(s.tudo))) e.push(onde + ": a tela elogia ou revela o motivo");
}
function dia(extra) { return function (s) { Object.assign(s, extra); }; }
var LIMITE = dia({ today_done: true, relapse_days: [10] });
var CASOS = {};

CASOS.hoje = async function (m) {
  var e = [];
  var casos = { "passei do limite": [LIMITE, "neutro"], "dia comum": [dia({ today_done: true }), "feito"], "dia difícil": [dia({ today_done: true, difficult_days: [10] }), "dificil"], "sem registro": [dia({}), "pendente"], "limite em outro dia": [dia({ today_done: true, relapse_days: [9] }), "feito"], "servidor sem a lista": [function (s) { s.today_done = true; delete s.relapse_days; }, "feito"] };
  await emLotes(Object.keys(casos), 3, async function (nome) {
    for (var escuro of [false, true]) {
      var t = await abrir("hoje.html", { seq: casos[nome][0], escuro: escuro, mutante: m });
      conferir(e, nome + (escuro ? ", escuro" : ", claro"), await comoEsta(t), casos[nome][1]);
      if (t.erros.length) e.push(nome + ": erro de script " + t.erros[0]);
      await t.ctx.close();
    }
  });
  return e;
};

/* Três missões feitas: a aberta está no dia 12. Cada uma com o seu estado. */
CASOS.varias = async function (m) {
  var e = [];
  var fora = await abrir("hoje.html", { email: FEITAS, seq: function (s) { s.relapse_days = s.day === 12 ? [] : [s.day]; }, mutante: m });
  var s = await comoEsta(fora);
  if (s.estado.texto !== FEITO) e.push("várias, limite em outra: a aberta, comum, não muda");
  if (!s.linhas.length || s.linhas.some(function (l) { return l.texto !== "Registrado." || l.desenho.indexOf(PONTO) === -1 || l.corIcone !== s.texto; })) e.push("várias, limite em outra: a linha dela, sem check e na cor do texto (" + JSON.stringify(s.linhas) + ")");
  await fora.ctx.close();
  var aberta = await abrir("hoje.html", { email: FEITAS, seq: function (q) { q.relapse_days = q.day === 12 ? [12] : []; }, mutante: m });
  s = await comoEsta(aberta);
  conferir(e, "várias, limite na aberta", s, "neutro");
  if (!s.linhas.length || s.linhas.some(function (l) { return l.desenho.indexOf(CHECK) === -1 || l.corIcone !== s.acento; })) e.push("várias, limite na aberta: as outras não mudam");
  await aberta.ctx.close();
  return e;
};

/* Sem internet: a cópia não sabe da marca, então nenhum dia feito é elogiado. */
CASOS.semRede = async function (m) {
  var e = [];
  var casos = { "limite": [COMUM, LIMITE, "neutro"], "difícil": [COMUM, dia({ today_done: true, difficult_days: [10] }), "dificil"], "sem registro": [COMUM, dia({}), "pendente"], "várias": [FEITAS, function (s) { s.relapse_days = [s.day]; }, "neutro"] };
  await emLotes(Object.keys(casos), 2, async function (nome) {
    var t = await abrir("hoje.html", { email: casos[nome][0], seq: casos[nome][1], mutante: m });
    await t.ir("hoje.html?rede=off");
    var s = await comoEsta(t);
    conferir(e, "sem internet, " + nome, s, casos[nome][2]);
    if (nome === "várias" && (!s.linhas.length || s.linhas.some(function (l) { return l.desenho.indexOf(PONTO) === -1; }))) e.push("sem internet, várias: as linhas também sem check");
    if (/relapse|recaida|limite/i.test(s.guarda)) e.push("sem internet, " + nome + ": a marca não pode ficar no aparelho");
    if (t.envios.length) e.push("sem internet, " + nome + ": o Hoje não envia nada (" + t.envios + ")");
    await t.ctx.close();
  });
  return e;
};

/* A frase de ajuda na conversa e o link do topo: iguais aos do dia comum. */
CASOS.ajuda = async function (m) {
  var e = [], vistos = [];
  for (var seq of [LIMITE, dia({ today_done: true })]) {
    var t = await abrir("hoje.html", { seq: seq, mutante: m });
    await t.p.evaluate(function () {
      document.getElementById("assistente-pergunta").value = "uma pergunta";
      document.getElementById("assistente-form").requestSubmit();
    });
    await t.p.waitForSelector(".assistente.crise");
    vistos.push((await comoEsta(t)).ajuda);
    await t.ctx.close();
  }
  if (vistos[0] !== vistos[1] || !/Texto de ajuda\./.test(vistos[0]) || !/link-ajuda/.test(vistos[0])) e.push("ajuda: a frase e o link têm de ser iguais aos do dia comum");
  return e;
};

/* O check-in que o servidor confirma como «passei do limite», o comum e o difícil. */
CASOS.checkin = async function (m) {
  var e = [];
  function posta(extra, feito) { return Object.assign({ checkin: Object.assign({ completed: true, difficult: false }, feito), day: 10, already_done: false, relapse: false, note_saved: false }, extra); }
  var casos = { "limite": [posta({ relapse: true }), true], "limite no registro": [posta({}, { relapse: true }), true], "comum": [posta({}), false] };
  await emLotes(Object.keys(casos), 3, async function (nome) {
    var t = await abrir("checkin.html", { posta: casos[nome][0], mutante: m });
    await t.p.fill("#nota", "Fiz a minha parte hoje com calma");
    await t.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
    await t.p.waitForURL(/hoje/);
    var s = JSON.parse(await t.p.evaluate(function () { return sessionStorage.getItem("teste_sucesso"); }) || "{}");
    var neutro = casos[nome][1];
    if (s.texto !== (neutro ? FRASE : FEITO)) e.push("check-in, " + nome + ": frase errada (" + s.texto + ")");
    if (String(s.desenho).indexOf(neutro ? PONTO : CHECK) === -1 || s.corNeutra !== neutro || s.anima === neutro) e.push("check-in, " + nome + ": desenho, cor ou gesto errado (" + JSON.stringify(s) + ")");
    await t.ctx.close();
  });
  return e;
};

/* Título novo: o Hoje não gasta a tela «Novo título». */
function titulo(nome, nivel) { return { name: nome, level: nivel, marks: 5 }; }
var VISTO = "nexus_v2_titulo_visto";
CASOS.titulo = async function (m) {
  var e = [];
  async function visto(t) { return t.p.evaluate(function (k) { return localStorage.getItem(k) || ""; }, VISTO); }
  var iniciante = {}; iniciante[VISTO] = JSON.stringify(titulo("Iniciante", 1));
  var praticante = {}; praticante[VISTO] = JSON.stringify(titulo("Praticante", 2));
  /* Sai da comunidade durante a espera, direto para o Hoje, e registra depois. */
  var o = { merito: titulo("Praticante", 2), local: iniciante, prende: true, mutante: m, posta: { checkin: { completed: true, difficult: false }, day: 10, already_done: false, relapse: false, note_saved: false } };
  var t = await abrir("comunidades.html", o);
  await t.p.evaluate(function (x) { NexusTituloNovo.verificar(x); }, titulo("Praticante", 2));
  await t.p.waitForTimeout(300);
  o.prende = false;
  await t.ir("hoje.html");
  if (!/hoje/.test(t.p.url()) || !/Iniciante/.test(await visto(t))) e.push("título: o Hoje não pode guardar como visto o título que a pessoa ainda não viu");
  await t.ir("checkin.html");
  await t.p.fill("#nota", "Fiz a minha parte hoje com calma");
  await t.p.evaluate(function () { document.getElementById("form-nota").requestSubmit(); });
  await t.p.waitForURL(/novo-titulo/).catch(function () { e.push("título: depois do Hoje, o registro tem de abrir a tela «Novo título»"); });
  await t.pronto();
  if (!/Praticante/.test(await visto(t))) e.push("título: depois da tela, conta como visto");
  await t.ctx.close();
  /* Sem nada guardado, igual ou menor: o Hoje só acompanha, como antes. */
  for (var caso of [["primeira vez", {}], ["igual", praticante], ["menor", (function () { var x = {}; x[VISTO] = JSON.stringify(titulo("Constante", 3)); return x; })()]]) {
    var h = await abrir("hoje.html", { merito: titulo("Praticante", 2), local: caso[1], mutante: m });
    if (!/hoje/.test(h.p.url()) || !/Praticante/.test(await visto(h))) e.push("título, " + caso[0] + ": o Hoje guarda o atual");
    await h.ctx.close();
  }
  return e;
};

var MUTANTES = [
  { nome: "a frase antiga no limite", caso: "hoje", arquivo: "hoje.js", de: "return modelo.recaidaHoje === true || (", para: "return (" },
  { nome: "todo dia feito fica neutro", caso: "hoje", arquivo: "hoje.js", de: "(!!semRede && !hojeEhDificil(modelo))", para: "!hojeEhDificil(modelo)" },
  { nome: "check no limite", caso: "hoje", arquivo: "hoje.js", de: "el.replaceChildren(icone(DESENHO_PONTO), texto);", para: "el.replaceChildren(icone(DESENHO_CHECK), texto);" },
  { nome: "cor de sucesso no limite", caso: "hoje", arquivo: "hoje.js", de: '"estado estado-neutro"', para: '"estado estado-feito"' },
  { nome: "check na linha da outra missão", caso: "varias", arquivo: "hoje.js", de: "icone(neutro ? DESENHO_PONTO : dificil", para: "icone(dificil" },
  { nome: "cor de acento na linha da outra missão", caso: "varias", arquivo: "hoje.css", de: ".estado-neutro,\n.linha-outra-estado.linha-outra-neutra .icone {", para: ".estado-neutro {" },
  { nome: "sem internet volta a elogiar", caso: "semRede", arquivo: "hoje.js", de: "(!!semRede && !hojeEhDificil(modelo))", para: "false" },
  { nome: "sem internet apaga o dia difícil", caso: "semRede", arquivo: "hoje.js", de: "(!!semRede && !hojeEhDificil(modelo))", para: "!!semRede" },
  { nome: "guarda a marca no aparelho", caso: "semRede", arquivo: "hoje.js", de: "      dificeis: modelo.dificeis,\n", para: "      dificeis: modelo.dificeis, recaidaHoje: modelo.recaidaHoje,\n" },
  { nome: "check-in elogia o limite", caso: "checkin", arquivo: "checkin.js", de: "neutro ? TEXTO_LIMITE : ", para: "" },
  { nome: "check-in com check no limite", caso: "checkin", arquivo: "checkin.js", de: "icone(neutro ? DESENHO_PONTO : ", para: "icone(false ? 0 : " },
  { nome: "check-in com cor de sucesso no limite", caso: "checkin", arquivo: "checkin.css", de: ".sucesso-neutro {\n  color: var(--text);", para: ".sucesso-neutro {" },
  { nome: "check-in comemora o limite", caso: "checkin", arquivo: "checkin.js", de: "desenho && !neutro && ", para: "desenho && " },
  { nome: "o Hoje gasta o título novo", caso: "titulo", arquivo: "titulo-novo.js", de: "    if (atual && visto && atual.level > visto.level) return;\n", para: "" },
  { nome: "o Hoje nunca guarda o título", caso: "titulo", arquivo: "titulo-novo.js", de: "    if (atual && visto && atual.level > visto.level) return;\n    registrar(titulo);", para: "" }
];

async function emLotes(lista, n, fazer) {
  var fila = lista.slice();
  await Promise.all(Array.from({ length: n }, async function () { while (fila.length) await fazer(fila.shift()); }));
}

async function tirarPrints() {
  fs.mkdirSync(PASTA, { recursive: true });
  var telas = {
    "limite": { seq: LIMITE }, "dia-comum": { seq: dia({ today_done: true }) }, "dia-dificil": { seq: dia({ today_done: true, difficult_days: [10] }) },
    "varias-limite-na-aberta": { email: FEITAS, seq: function (s) { s.relapse_days = s.day === 12 ? [12] : []; } },
    "varias-limite-em-outra": { email: FEITAS, seq: function (s) { s.relapse_days = s.day === 12 ? [] : [s.day]; }, linhas: true },
    "limite-sem-internet": { seq: LIMITE, off: true }, "limite-320": { seq: LIMITE, largura: 320, altura: 640 }, "limite-320-a-200": { seq: LIMITE, largura: 160, altura: 320, escala: 4, desce: true }
  };
  for (var nome of Object.keys(telas)) for (var escuro of [false, true]) {
    var t = await abrir("hoje.html", Object.assign({ escala: 2, escuro: escuro }, telas[nome]));
    if (telas[nome].off) await t.ir("hoje.html?rede=off");
    if (telas[nome].linhas || telas[nome].desce) await t.p.evaluate(function (sel) { document.querySelector(sel).scrollIntoView({ block: "center" }); }, telas[nome].linhas ? "#bloco-varias" : "#estado");
    await t.p.waitForTimeout(200);
    await t.p.screenshot({ path: path.join(PASTA, "hoje-" + nome + (escuro ? "-escuro" : "-claro") + ".png") });
    await t.ctx.close();
  }
}

(async function () {
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].forEach(function (x) { if (!chromium) try { chromium = require(x).chromium; } catch (erro) {} });
  if (!chromium) falhas.push("sem Playwright: a parte do navegador não rodou");
  else {
    PORTA = await portaLivre();
    var mock = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], { stdio: "ignore", env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }) });
    var site = await servirSite();
    try {
      await entrar(COMUM);
      await entrar(FEITAS);
      navegador = await chromium.launch();
      if (PASTA) await tirarPrints();
      await emLotes(Object.keys(CASOS), 3, async function (nome) {
        try { (await CASOS[nome]()).forEach(function (x) { falhas.push(x); }); } catch (erro) { falhas.push(nome + ": não rodou (" + erro.message.split("\n")[0] + ")"); }
      });
      if (!falhas.length) await emLotes(MUTANTES, 4, async function (m) {
        var r;
        try { r = await CASOS[m.caso](m); } catch (erro) { r = [erro.message]; }
        if (!m.usado) falhas.push("mutante «" + m.nome + "»: o trecho não existe mais no arquivo");
        else if (!r.length) falhas.push("mutante passou: " + m.nome);
      });
    } catch (erro) {
      falhas.push("navegador: " + erro.message);
    } finally {
      if (navegador) await navegador.close();
      site.close();
      mock.kill();
    }
  }
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: «passei do limite» sem elogio no Hoje e no check-in, por missão e sem internet; dia comum, difícil e ajuda iguais; título novo não se perde no Hoje; " + MUTANTES.length + " mutantes reprovados");
})();
