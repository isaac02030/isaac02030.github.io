/* Hoje e registro mais claros (arrumar a casa, parte 4).
   ⚠️ O principal: o dia nunca é registrado na missão errada. O nome no botão, o nome
   na tela do registro e o mission_id que sai no envio são sempre da mesma missão: com
   1, 2 e 3 missões, com uma já registrada, depois de registrar, ao trocar a missão da
   conversa, na volta depois da falta, sem internet e com cópia antiga no aparelho.
   Também: cartão antes do dia e da trilha, ajuda sem rolar, um urso só, a frase neutra
   do «passei do limite», a missão de parar igual, a força só a partir do 7.º registro
   da própria pessoa, o nome do par (e não o próprio) e as frases dos convites.
   A pessoa entra pela tela de login, contra o mock-api.js; as missões de cada caso são
   respondidas aqui, no formato do mock, para os casos não mexerem uns nos outros.
   Mutantes no arquivo servido têm de reprovar. Site e mock saem em portas livres.
   Rode na raiz do repositório: node nexus-v2/dev/checar-hoje-claro.js [--prints pasta] */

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
var sessao = null;
var EU = 0;
var MODELO = null;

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

/* ---------- Missões de cada caso ---------- */
function ate(n) { var l = []; for (var i = 1; i <= n; i++) l.push(i); return l; }

/* c: { id, titulo, dia, feitos, par (dias do par), hoje, seq, mais } */
function missao(c) {
  var dia = c.dia || 10;
  var feitos = c.feitos || ate(dia - 1);
  var m = Object.assign({}, MODELO.missao, {
    id: c.id, title: c.titulo, daily_minimum: c.minimo || "Uma página", day: dia, status: "active", mode: "solo", user_id: EU, user_name: "eu_mesma",
    partner_id: null, partner_name: null, match_preference: null, started_at: new Date(Date.now() - (dia - 1) * 864e5).toISOString()
  }, c.mais || {});
  return { m: m, dia: dia, feitos: feitos, par: c.par || null, parId: c.parId || 0, seq: Object.assign({ brio: 60 }, c.seq || {}), semMim: c.semMim === true };
}
function progresso(x) {
  var g = {};
  if (x.feitos.length && !x.semMim) g[EU] = { username: "eu_mesma", checkins: x.feitos.map(function (d) { return { day: d, completed: true, note: null, difficult: false }; }) };
  if (x.par) g[x.parId] = { username: "Ana", checkins: x.par.map(function (d) { return { day: d, completed: true, difficult: false, logged_late: false }; }) };
  return { progress: g, day: x.dia };
}
function sequencia(x) {
  return Object.assign({}, MODELO.seq, { day: x.dia, today_done: x.feitos.indexOf(x.dia) !== -1, recovery_needed: false, missed_yesterday: false, missed_days: 0, missed_days_before_today: 0, difficult_days: [], relapse_days: [], today_is_mission_day: true }, x.seq);
}

/* o: { lista, mutante, local, largura, altura, tema } */
async function abrir(tela, o) {
  var c = await navegador.newContext({ viewport: { width: o.largura || 390, height: o.altura || 844 }, locale: "pt-BR", timezoneId: "Europe/Lisbon", serviceWorkers: "block", reducedMotion: "reduce" });
  c.setDefaultTimeout(15000);
  var t = { c: c, posts: [], pedidos: [], fora: false, erros: [], lista: o.lista };
  var cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await c.route("http://localhost:3000/**", async function (route) {
    if (t.fora) return route.abort();
    var req = route.request();
    var u = new URL(req.url()).pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    t.pedidos.push(req.method() + " " + u);
    if (u === "/api/checkins" && req.method() === "POST") {
      var corpo = JSON.parse(req.postData() || "{}");
      t.posts.push(corpo);
      var alvo = t.lista.filter(function (x) { return x.m.id === corpo.mission_id; })[0];
      if (!alvo) return route.fulfill({ status: 404, json: { error: "x" }, headers: cors });
      alvo.feitos = alvo.feitos.concat([alvo.dia]);
      if (alvo.seq.recovery_needed) alvo.seq = Object.assign({}, alvo.seq, { recovery_needed: false });
      if (corpo.relapse) alvo.seq.relapse_days = [alvo.dia];
      return route.fulfill({ status: 201, json: { checkin: { completed: true, difficult: corpo.difficult === true, relapse: corpo.relapse === true, mission_id: corpo.mission_id }, day: alvo.dia, already_done: false, relapse: corpo.relapse === true }, headers: cors });
    }
    if (u === "/api/users/me/note-consent") return route.fulfill({ json: { note_consent: "no" }, headers: cors });
    if (u === "/api/users/me/health-consent") return route.fulfill({ json: MODELO.saude, headers: cors });
    var id = Number((u.match(/^\/api\/(?:missions|checkins)\/(\d+)/) || [])[1]);
    if (u === "/api/missions" || (id && /^\/api\/(missions|checkins)\/\d+(\/streak)?$/.test(u))) {
      var da = t.lista.filter(function (x) { return x.m.id === id; })[0];
      if (u !== "/api/missions" && !da) return route.fulfill({ status: 404, json: { error: "x" }, headers: cors });
      return route.fulfill({ json: u === "/api/missions" ? t.lista.map(function (x) { return x.m; }) : /streak/.test(u) ? sequencia(da) : /missions/.test(u) ? da.m : progresso(da), headers: cors });
    }
    try { await route.fulfill({ response: await route.fetch({ url: req.url().replace("http://localhost:3000", API) }) }); } catch (e) { await route.abort().catch(function () {}); }
  });
  if (o.mutante) {
    await c.route("**/nexus-v2/" + o.mutante.arquivo, function (route) {
      return route.fulfill({ contentType: TIPOS[path.extname(o.mutante.arquivo)], body: ler(o.mutante.arquivo).replace(o.mutante.de, function () { return o.mutante.para; }) });
    });
  }
  await c.addInitScript(function (d) {
    if (sessionStorage.getItem("__ini")) return;
    sessionStorage.setItem("__ini", "1");
    Object.keys(d).forEach(function (k) { localStorage.setItem(k, d[k]); });
  }, Object.assign({}, sessao, { nexus_v2_tema: o.tema || "escuro" }, o.local || {}));
  t.p = await c.newPage();
  t.p.on("pageerror", function (e) { t.erros.push(e.message); });
  await t.p.goto(SITE + tela);
  await assentar(t);
  return t;
}
async function assentar(t) {
  await t.p.waitForLoadState("networkidle");
  await t.p.waitForFunction(function () { var v = document.getElementById("vista-carregando"); return !v || v.hidden; });
  await t.p.waitForTimeout(200);
}
function noHoje(t) {
  return t.p.evaluate(function () {
    function v(id) { var e = document.getElementById(id); return e && e.checkVisibility() ? e : null; }
    function topo(id) { var e = v(id); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; }
    var b = v("btn-registrar");
    var nome = b && b.querySelector(".btn-registrar-nome");
    var ajuda = document.getElementById("link-ajuda").getBoundingClientRect();
    return {
      texto: document.getElementById("conteudo").innerText,
      titulo: v("titulo-missao") ? v("titulo-missao").textContent : "",
      botao: b ? b.textContent : null, nome: nome ? nome.textContent : "", rotulo: b ? b.getAttribute("aria-label") : null, href: b ? b.getAttribute("href") : null,
      altura: b ? Math.round(b.getBoundingClientRect().height) : 0,
      linhasDoNome: nome ? Math.round(nome.getBoundingClientRect().height / parseFloat(getComputedStyle(nome).lineHeight)) : 0,
      cortado: nome ? nome.scrollWidth > nome.clientWidth : false,
      topos: [topo("titulo-missao"), topo("estado"), topo("dia-numero"), topo("regua")],
      estado: v("estado") ? v("estado").textContent : "", classeEstado: document.getElementById("estado").className,
      brio: !!v("brio-hoje"), ajuda: ajuda.height > 0 && ajuda.top >= 0 && ajuda.bottom <= innerHeight,
      ursos: Array.from(document.querySelectorAll("#urso-hoje, #urso-livre, #urso-acena")).filter(function (e) { return e.checkVisibility() && e.getBoundingClientRect().height > 0; }).length,
      largura: document.documentElement.scrollWidth, tela: document.documentElement.clientWidth
    };
  });
}
function noRegistro(t) {
  return t.p.evaluate(function () {
    function v(id) { var e = document.getElementById(id); return e && e.checkVisibility() ? e.textContent.trim() : null; }
    var ajuda = document.getElementById("link-ajuda").getBoundingClientRect();
    return { form: !document.getElementById("vista-form").hidden, nome: v("nome-missao"), minimo: v("minimo-valor"), frase: v("pergunta"), registrar: v("btn-registrar"), recaida: v("btn-recaida"), dificil: v("link-dificil"),
      ligado: document.getElementById("titulo").getAttribute("aria-describedby"), texto: document.getElementById("conteudo").innerText, ajuda: ajuda.height > 0 && ajuda.top >= 0 && ajuda.bottom <= innerHeight,
      largura: document.documentElement.scrollWidth, tela: document.documentElement.clientWidth };
  });
}
/* a termina antes de b começar, na tela. */
function antes(t, a, b) {
  return t.p.evaluate(function (x) { return document.getElementById(x[0]).getBoundingClientRect().bottom <= document.getElementById(x[1]).getBoundingClientRect().top; }, [a, b]);
}
async function registrar(t) {
  await t.p.fill("#nota", "Fiz o combinado de hoje com calma.");
  await t.p.click("#btn-registrar");
  await t.p.waitForURL(/hoje\.html/);
  await assentar(t);
}
/* FIM-DO-APOIO */

var LONGO = "Escrever o capítulo do livro que eu comecei no verão e nunca terminei de revisar com calma";
function ler10(x) { return missao(Object.assign({ id: 71, titulo: "Ler dez páginas", minimo: "Ler uma página", dia: 12 }, x)); }
function andar(x) { return missao(Object.assign({ id: 72, titulo: "Caminhar depois do almoço", minimo: "Dez minutos a pé", dia: 5 }, x)); }
function mesa(x) { return missao(Object.assign({ id: 73, titulo: "Arrumar a mesa", minimo: "Guardar três coisas", dia: 3 }, x)); }
function duo(x) { return missao(Object.assign({ id: 74, titulo: "Ler juntos", dia: 5, parId: 900, mais: { mode: "parceiro", user_id: 900, user_name: "Ana", partner_id: EU, partner_name: "eu_mesma" } }, x)); }
var FALTOU = { recovery_needed: true, missed_yesterday: true, missed_days: 3, missed_days_before_today: 2 };

/* O botão mostra e leva a missão x, e só ela. */
function botaoDe(v, x, onde, e) {
  if (v.nome !== x.m.title || v.rotulo !== "Registrar o dia: " + x.m.title) e.push(onde + ": o botão diz «" + v.nome + "» / «" + v.rotulo + "», a missão é «" + x.m.title + "»");
  if (v.href !== null && (v.href || "").indexOf("missao=" + x.m.id) === -1) e.push(onde + ": o botão leva a outra missão: " + v.href);
}

var CASOS = {
  /* Com uma missão, o botão de sempre; o cartão e o estado antes do dia e da trilha. */
  /* ⚠️ Hoje aberto com uma missão; outra é criada noutra aba. O botão antigo, o
     dia difícil e «Voltar» continuam na missão que a pessoa estava vendo. */
  duasAbas: async function (m, e) {
    for (var volta of [false, true]) {
      var t = await abrir("hoje.html", { lista: [ler10(volta ? { seq: FALTOU, feitos: ate(9) } : {})], mutante: m });
      try {
        t.lista = [andar({ dia: 1 }), ler10(volta ? { seq: FALTOU, feitos: ate(9) } : {})];
        var outra = await t.c.newPage();
        await outra.goto(SITE + "minhas-missoes.html");
        await t.p.bringToFront();
        if (volta) {
          var direto = await t.p.getAttribute("#link-dificil", "href");
          if (!/[?&]missao=71(&|$)/.test(direto || "")) e.push("duas abas: na volta, o dia difícil vai sem a missão: " + direto);
        }
        await t.p.click("#btn-registrar");
        await t.p.waitForURL(/checkin\.html/);
        await assentar(t);
        if ((await noRegistro(t)).nome !== "Ler dez páginas") { e.push("⚠️ duas abas: o botão antigo abriu " + (await noRegistro(t)).nome); return; }
        await t.p.click("#link-dificil");
        await t.p.waitForURL(/dia-dificil\.html/);
        await assentar(t);
        if (await t.p.innerText("#nome-missao") !== "Ler dez páginas") { e.push("⚠️ duas abas: o dia difícil abriu " + await t.p.innerText("#nome-missao")); return; }
        await t.p.click("#btn-registrar");
        await t.p.waitForURL(/hoje\.html/);
        if (t.posts.map(function (x) { return x.mission_id; }).join() !== "71") e.push("⚠️ duas abas: o dia foi para " + JSON.stringify(t.posts));
      } finally { await t.c.close(); }
    }
    /* Registro aberto sem ?missao= (aviso, favorito): o dia difícil leva a que está na tela. */
    var s = await abrir("checkin.html", { lista: [ler10()], mutante: m });
    try {
      s.lista = [andar({ dia: 1 }), ler10()];
      await s.p.click("#link-dificil");
      await s.p.waitForURL(/dia-dificil\.html/);
      await assentar(s);
      if (await s.p.innerText("#nome-missao") !== "Ler dez páginas") e.push("⚠️ registro sem ?missao=: o dia difícil abriu " + await s.p.innerText("#nome-missao"));
      if (!/missao=71/.test(await s.p.getAttribute("#voltar", "href"))) e.push("dia difícil: «Voltar» sem a missão");
    } finally { await s.c.close(); }
  },
  /* A ordem do teclado é a da tela, e o botão aparece sem rolar: estreita, deitada e em pé. */
  focoEDobra: async function (m, e) {
    for (var tam of [[160, 420], [844, 390], [390, 844]]) {
      var t = await abrir("hoje.html", { lista: [ler10()], mutante: m, largura: tam[0], altura: tam[1] });
      try {
        var r = await t.p.evaluate(function () {
          window.scrollTo(0, 0);
          var b = document.getElementById("btn-registrar").getBoundingClientRect();
          var abas = document.getElementById("abas").getBoundingClientRect();
          var preso = getComputedStyle(document.getElementById("acoes")).position === "fixed";
          var ajuda = document.getElementById("link-ajuda").getBoundingClientRect();
          var ids = [].filter.call(document.querySelectorAll("main a[href], main button, main input, main textarea"), function (x) { return x.checkVisibility(); });
          var tops = ids.map(function (x) { return x.getBoundingClientRect().top; });
          var i = ids.findIndex(function (x) { return x.id === "btn-registrar"; });
          return { preso: preso, visto: b.top >= ajuda.bottom && b.bottom <= abas.top + 1, ultimo: i === ids.length - 1, sobe: tops.every(function (y, k) { return !k || y >= tops[k - 1] - 1; }), y: Math.round(b.top), tela: innerHeight };
        });
        var onde = "foco " + tam.join("x") + ": ";
        if (r.preso ? !r.ultimo : !r.sobe) e.push(onde + "o teclado não segue a tela " + JSON.stringify(r));
        if (!r.preso && !(await antes(t, "btn-registrar", "dia-numero"))) e.push(onde + "o botão solto não vem logo depois do estado");
        if (tam[0] > 240 && !r.visto) e.push(onde + "o botão fica abaixo da dobra " + JSON.stringify(r));
        /* Virar o celular com o botão em foco não perde o foco. */
        await t.p.focus("#btn-registrar");
        await t.p.setViewportSize({ width: tam[1], height: tam[0] });
        await t.p.waitForTimeout(150);
        if (await t.p.evaluate(function () { return document.activeElement.id; }) !== "btn-registrar") e.push(onde + "virar a tela perdeu o foco");
      } finally { await t.c.close(); }
    }
  },
  umaMissao: async function (m, e) {
    for (var larg of [390, 320, 160]) {
      var t = await abrir("hoje.html", { lista: [ler10()], mutante: m, largura: larg, altura: larg === 160 ? 422 : 844 });
      try {
        var v = await noHoje(t);
        if (v.botao !== "Registrar o dia" || v.rotulo !== null || v.altura < 44) e.push("uma missão: o botão mudou: " + json([v.botao, v.rotulo, v.altura]));
        if (v.topos.some(function (n) { return n === null; }) || !v.topos.every(function (n, i) { return !i || n > v.topos[i - 1]; })) e.push("a ordem não é cartão, estado, dia, trilha: " + v.topos);
        if (!v.ajuda) e.push(larg + ": «Precisa de ajuda agora?» não está à vista sem rolar");
        if (v.ursos > 1) e.push("mais de um urso na tela");
        if (v.largura > v.tela) e.push(larg + ": rolagem lateral no Hoje");
        await Promise.all([t.p.waitForURL(/checkin\.html/), t.p.click("#btn-registrar")]);
        await assentar(t);
        var r = await noRegistro(t);
        if (r.nome !== "Ler dez páginas" || r.ligado !== "nome-missao") e.push("registro sem o nome da missão: " + r.nome);
        if (r.frase !== "Registre depois de fazer o mínimo." || r.registrar !== "Registrar o dia" || !r.dificil || /cumpriu\?/.test(r.texto)) e.push("registro: frase ou botões: " + json([r.frase, r.registrar, r.dificil]));
        if (!r.ajuda || r.largura > r.tela) e.push(larg + ": registro sem a ajuda à vista, ou com rolagem lateral");
        if (t.erros.length) e.push("erro de script: " + t.erros[0]);
      } finally { await t.c.close(); }
    }
  },
  /* ⚠️ Nome no botão, nome no registro e missão enviada: sempre a mesma. */
  missaoCerta: async function (m, e) {
    var listas = {
      "duas": [[ler10(), andar()], [71, 72]],
      "três": [[ler10(), andar(), mesa()], [71, 72, 73]],
      "a primeira já registrada": [[ler10({ feitos: ate(12) }), andar(), mesa()], [72, 73]],
      "a primeira em dia livre": [[ler10({ seq: { today_is_mission_day: false } }), andar()], [72]],
      "nomes parecidos": [[ler10({ titulo: "Ler" }), andar({ titulo: "Ler $& mais" })], [71, 72]]
    };
    for (var nome of Object.keys(listas)) {
      var lista = listas[nome][0];
      var t = await abrir("hoje.html", { lista: lista, mutante: m });
      try {
        for (var id of listas[nome][1]) {
          var x = lista.filter(function (y) { return y.m.id === id; })[0];
          var v = await noHoje(t);
          botaoDe(v, x, nome, e);
          if (v.titulo !== x.m.title) e.push(nome + ": o cartão é de outra missão: " + v.titulo);
          if (e.length) return;
          await Promise.all([t.p.waitForURL(/checkin\.html/), t.p.click("#btn-registrar")]);
          await assentar(t);
          var r = await noRegistro(t);
          if (r.nome !== x.m.title || r.minimo !== x.m.daily_minimum) e.push(nome + ": o registro mostra outra missão: " + r.nome + " / " + r.minimo);
          await registrar(t);
          if (t.posts[t.posts.length - 1].mission_id !== id) e.push(nome + ": ⚠️ o dia foi para a missão " + t.posts[t.posts.length - 1].mission_id + ", o botão era da " + id);
          if (e.length) return;
        }
        var fim = await noHoje(t);
        if (fim.botao !== null) e.push(nome + ": tudo registrado e ainda há botão: " + fim.botao);
        if (t.posts.length !== listas[nome][1].length) e.push(nome + ": registros a mais ou a menos");
      } finally { await t.c.close(); }
    }
  },
  /* «Registrar» da linha e a troca da conversa: o botão grande não muda de missão. */
  trocarMissao: async function (m, e) {
    var t = await abrir("hoje.html", { lista: [ler10(), andar(), mesa()], mutante: m });
    try {
      await t.p.click("#assistente-trocar");
      await t.p.locator("input[name=assistente-missao]").nth(1).check();
      var v = await noHoje(t);
      if (!/Falando sobre: Caminhar/.test(v.texto)) e.push("a conversa não trocou de missão");
      botaoDe(v, t.lista[0], "trocou a missão da conversa", e);
      await Promise.all([t.p.waitForURL(/checkin\.html/), t.p.locator(".btn-registrar-linha").nth(1).click()]);
      await assentar(t);
      var r = await noRegistro(t);
      if (r.nome !== "Arrumar a mesa") e.push("a linha abriu o registro de outra missão: " + r.nome);
      await registrar(t);
      if (t.posts[0].mission_id !== 73) e.push("⚠️ a linha registrou a missão " + t.posts[0].mission_id);
    } finally { await t.c.close(); }
  },
  /* A missão pedida acabou em outro aparelho: a tela para, nunca cai em outra. */
  pedidaAcabou: async function (m, e) {
    for (var tela of ["checkin.html", "dia-dificil.html"]) {
      for (var lista of [[andar()], [andar(), ler10({ mais: { status: "abandoned" } })]]) {
        var t = await abrir(tela + "?missao=71", { lista: lista, mutante: m });
        try {
          var texto = await t.p.evaluate(function () { return document.getElementById("conteudo").innerText; });
          if (!/Esta missão não está ativa\./.test(texto) || t.pedidos.some(function (p) { return /\/72/.test(p); }) || await t.p.isVisible("textarea")) e.push(tela + ": ⚠️ a missão pedida acabou e abriu outra");
        } finally { await t.c.close(); }
      }
    }
  },
  /* Sem internet: a cópia é só da missão aberta. */
  semInternet: async function (m, e) {
    var t = await abrir("hoje.html", { lista: [ler10(), andar()], mutante: m });
    try {
      t.fora = true;
      await t.p.reload();
      await assentar(t);
      var v = await noHoje(t);
      botaoDe(v, t.lista[0], "sem internet", e);
      if (v.href !== null || v.brio) e.push("sem internet: o botão abre o registro, ou a força aparece sem conferir");
      await t.p.click("#btn-registrar");
      await t.p.waitForSelector("#alerta-registro:not([hidden])");
      if (t.posts.length) e.push("sem internet: algo foi enviado");
      /* Cópia antiga, sem os campos novos. */
      await t.p.evaluate(function () {
        var h = JSON.parse(localStorage.getItem("nexus_v2_hoje"));
        delete h.parConferido;
        h.parNome = "eu_mesma";
        localStorage.setItem("nexus_v2_hoje", JSON.stringify(h));
      });
      await t.p.reload();
      await assentar(t);
      v = await noHoje(t);
      botaoDe(v, t.lista[0], "cópia antiga", e);
      if (/já registrou o dia/.test(v.texto)) e.push("cópia antiga: o próprio nome no lugar do par");
      /* O toque foi na outra missão e a internet caiu no caminho. */
      for (var tela of ["checkin.html", "dia-dificil.html"]) {
        t.fora = true;
        await t.p.goto(SITE + tela + "?missao=72");
        await assentar(t);
        if (await t.p.isVisible("textarea") || !/Sem internet\./.test(await t.p.innerText("#conteudo"))) { e.push(tela + ": ⚠️ sem internet, abriu a missão da cópia no lugar da pedida"); return; }
        t.fora = false;
        await t.p.click("#btn-tentar");
        await assentar(t);
        if (tela === "checkin.html" && (await noRegistro(t)).nome !== "Caminhar depois do almoço") e.push("a internet voltou e o registro é de outra missão");
      }
      /* Na missão da cópia, o texto continua podendo ser escrito e vai para ela. */
      t.fora = true;
      await t.p.goto(SITE + "checkin.html?missao=71");
      await assentar(t);
      var r = await noRegistro(t);
      if (!r.form || r.nome !== "Ler dez páginas" || r.frase !== null) e.push("sem internet, na mesma missão: " + json([r.form, r.nome, r.frase]));
      t.fora = false;
      await registrar(t);
      if (t.posts.length !== 1 || t.posts[0].mission_id !== 71) e.push("⚠️ a internet voltou e o dia foi para " + json(t.posts));
      /* A da cópia já registrada não vira «já registrado» na outra. */
      t.fora = true;
      await t.p.evaluate(function () { var h = JSON.parse(localStorage.getItem("nexus_v2_hoje")); h.id = 71; h.hojeFeito = true; localStorage.setItem("nexus_v2_hoje", JSON.stringify(h)); });
      await t.p.goto(SITE + "checkin.html?missao=72");
      await t.p.waitForTimeout(500);
      if (!/checkin\.html/.test(t.p.url())) e.push("a missão pedida foi dada como registrada por causa da outra");
    } finally { await t.c.close(); }
  },
  /* Volta depois da falta: o nome da missão, o dia difícil e a ajuda à vista. */
  volta: async function (m, e) {
    for (var lista of [[ler10({ seq: FALTOU, feitos: ate(9) })], [ler10({ seq: FALTOU, feitos: ate(9) }), andar()]]) {
      var t = await abrir("hoje.html", { lista: lista, mutante: m });
      try {
        var v = await noHoje(t);
        if (v.texto.replace(/\s+/g, " ").indexOf("Acontece. O ciclo não acabou. Em “Ler dez páginas”, o mínimo de hoje: Ler uma página") === -1) e.push("a volta não diz de qual missão é o mínimo");
        if (!(await antes(t, "calor", "dia-numero-recuperacao")) || !(await antes(t, "btn-registrar", "regua-recuperacao"))) e.push("na volta, a trilha vem antes do nome da missão");
        if (lista.length > 1) botaoDe(v, lista[0], "na volta", e);
        else if (v.botao !== "Registrar o dia" || v.rotulo !== null) e.push("na volta, com uma missão, o botão mudou");
        if (!v.ajuda || v.ursos > 1 || v.largura > v.tela) e.push("na volta: ajuda, urso ou rolagem");
        var dificil = await t.p.getAttribute("#link-dificil", "href");
        if (!dificil || (lista.length > 1 && dificil.indexOf("missao=71") === -1)) e.push("na volta: sem o dia difícil da missão certa: " + dificil);
        await Promise.all([t.p.waitForURL(/checkin\.html/), t.p.click("#btn-registrar")]);
        await assentar(t);
        await registrar(t);
        if (t.posts[0].mission_id !== 71) e.push("⚠️ na volta, o dia foi para " + t.posts[0].mission_id);
        if (!/Você voltou\. O ciclo continua\./.test((await noHoje(t)).texto)) e.push("sumiu o «Você voltou.»");
      } finally { await t.c.close(); }
    }
  },
  /* Missão de parar igual; a frase neutra não denuncia o motivo. */
  parar: async function (m, e) {
    var parar = { titulo: "Fumar menos", minimo: "Dois cigarros", mais: { direction: "menos" } };
    var t = await abrir("checkin.html", { lista: [ler10(parar)], mutante: m });
    try {
      var r = await noRegistro(t);
      if (r.frase !== "Ficou no limite?" || r.registrar !== "Fiquei no limite" || r.recaida !== "Passei do limite hoje" || r.nome !== "Fumar menos" || !/O seu limite de hoje:/.test(r.texto) || /fazer o mínimo/.test(r.texto)) e.push("missão de parar mudou no registro: " + json([r.frase, r.registrar, r.recaida, r.nome]));
      await t.p.click("#btn-recaida");
      await t.p.waitForURL(/hoje\.html/);
      await assentar(t);
      var v = await noHoje(t);
      if (v.estado !== "Dia registrado. O ciclo continua." || !/estado-neutro/.test(v.classeEstado) || /[Pp]assei|[Pp]assou|cumprida/.test(v.texto)) e.push("a tela denuncia o «passei do limite»: " + v.estado);
      if (v.topos[1] > v.topos[2]) e.push("a frase neutra ficou depois do dia");
      if (t.posts[0].relapse !== true) e.push("o «passei do limite» não foi enviado");
      /* Sem internet não se sabe se é de parar: sem a instrução de fazer. */
      t.lista[0].feitos = ate(11);
      t.lista[0].seq = {};
      await t.p.reload();
      await assentar(t);
      t.fora = true;
      await t.p.goto(SITE + "checkin.html");
      await assentar(t);
      if (/depois de fazer o mínimo/.test((await noRegistro(t)).texto)) e.push("sem internet, a missão de parar recebe a frase de fazer");
    } finally { await t.c.close(); }
    var ontem = await abrir("checkin.html?missao=71&for_day=yesterday", { lista: [ler10({ feitos: ate(10) })], mutante: m });
    try {
      var o = await noRegistro(ontem);
      if (o.nome !== "Ler dez páginas" || o.frase !== null) e.push("registrar ontem: " + json([o.nome, o.frase]));
    } finally { await ontem.c.close(); }
  },
  /* A força só com 7 registros da própria pessoa nesta missão. */
  forca: async function (m, e) {
    var casos = [
      ["6 registros", ler10({ feitos: [1, 2, 3, 9, 10, 11] }), false],
      ["7 registros", ler10({ feitos: [1, 2, 3, 8, 9, 10, 11] }), true],
      ["o 7.º foi hoje", ler10({ feitos: [1, 2, 3, 9, 10, 11, 12] }), true],
      ["convidada sem registro, par com 10", duo({ dia: 12, feitos: [], par: ate(10) }), false],
      ["convidada com 3, par com 10", duo({ dia: 12, feitos: [9, 10, 11], par: ate(10) }), false],
      ["o servidor não manda os meus", duo({ dia: 12, feitos: ate(11), par: ate(11), semMim: true }), false],
      ["sem o número da força", ler10({ seq: { brio: null } }), false]
    ];
    for (var c of casos) {
      var t = await abrir("hoje.html", { lista: [c[1]], mutante: m });
      try {
        var v = await noHoje(t);
        if (v.brio !== c[2]) e.push("força, " + c[0] + ": " + (v.brio ? "apareceu" : "não apareceu"));
        if (v.brio && v.texto.indexOf("Cresce com os seus registros.") === -1) e.push("força sem a explicação");
      } finally { await t.c.close(); }
    }
    /* Os registros de outra missão não contam. */
    var d = await abrir("hoje.html", { lista: [andar(), ler10()], mutante: m });
    try { if ((await noHoje(d)).brio) e.push("força: contou os registros de outra missão"); } finally { await d.c.close(); }
  },
  /* «Ana já registrou», nunca o próprio nome. */
  nomeDoPar: async function (m, e) {
    var dona = { mode: "parceiro", partner_id: 900, partner_name: "Ana" };
    var casos = [
      ["convidada, par registrou", duo({ feitos: [4], par: [1, 5] }), true],
      ["convidada registrou, par não", duo({ feitos: [4, 5], par: [1, 4] }), false],
      ["dona, par registrou", ler10({ dia: 5, feitos: [4], par: [5], parId: 900, mais: dona }), true],
      ["dona registrou, par não", ler10({ dia: 5, feitos: [4, 5], par: [4], parId: 900, mais: dona }), false],
      ["os dois registraram", duo({ feitos: [4, 5], par: [5] }), true]
    ];
    for (var c of casos) {
      var t = await abrir("hoje.html", { lista: [c[1]], mutante: m });
      try {
        var texto = (await noHoje(t)).texto;
        if (/eu_mesma já registrou/.test(texto)) e.push(c[0] + ": o Hoje usa o próprio nome");
        if (/Ana já registrou o dia de hoje\./.test(texto) !== c[2]) e.push(c[0] + ": frase do par " + (c[2] ? "sumiu" : "apareceu"));
        if (c[2] && !m) {
          t.fora = true;
          await t.p.reload();
          await assentar(t);
          if (!/Ana já registrou o dia de hoje\./.test((await noHoje(t)).texto)) e.push(c[0] + ": a frase do par sumiu sem internet");
        }
      } finally { await t.c.close(); }
    }
  },
  /* Nome comprido: uma linha com reticências; o leitor ouve inteiro; nada fica coberto. */
  nomeComprido: async function (m, e) {
    for (var larg of [390, 320, 160]) {
      for (var seq of [{}, FALTOU]) {
        var t = await abrir("hoje.html", { lista: [ler10({ titulo: LONGO, seq: seq, feitos: ate(9) }), andar()], mutante: m, largura: larg, altura: larg === 160 ? 422 : 844 });
        try {
          var v = await noHoje(t);
          botaoDe(v, t.lista[0], "nome comprido", e);
          if (larg === 160) {
            if (v.cortado || v.linhasDoNome < 2) e.push("160: o nome cortou no botão (" + v.linhasDoNome + ")");
            if (await t.p.evaluate(function () { return getComputedStyle(document.querySelector(".acao-fixa")).position; }) !== "static") e.push("160: o botão continua fixo");
            if (!seq.recovery_needed && !(await antes(t, "btn-registrar", "dia-numero") && await antes(t, "estado", "btn-registrar"))) e.push("160: o botão solto não ficou logo depois do estado");
          } else if (v.linhasDoNome !== 1 || !v.cortado) e.push(larg + ": o nome não ficou numa linha com reticências (" + v.linhasDoNome + ")");
          if (v.largura > v.tela) e.push(larg + ": rolagem lateral com nome comprido");
          if (!v.ajuda || v.altura < 44) e.push(larg + ": ajuda fora da vista, ou botão pequeno");
          var coberto = await t.p.evaluate(function () {
            window.scrollTo(0, document.documentElement.scrollHeight);
            var fixa = document.querySelector(".acao-fixa");
            if (getComputedStyle(fixa).position !== "fixed" || !fixa.checkVisibility() || !fixa.childElementCount) return false;
            var fim = document.getElementById("assistente").getBoundingClientRect().bottom;
            return fim > fixa.getBoundingClientRect().top;
          });
          if (coberto) e.push(larg + ": o botão cobre o fim da página");
          t.fora = true;
          await t.p.reload();
          await assentar(t);
          if (!(await t.p.evaluate(function () {
            window.scrollTo(0, 0);
            var r = document.getElementById("link-ajuda").getBoundingClientRect();
            var ali = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return r.bottom <= innerHeight && !!ali && ali.id === "link-ajuda";
          }))) e.push(larg + ": ⚠️ sem internet, a faixa tapa «Precisa de ajuda agora?»");
        } finally { await t.c.close(); }
      }
      var r = await abrir("checkin.html?missao=71", { lista: [ler10({ titulo: LONGO }), andar()], mutante: m, largura: larg });
      try {
        var x = await noRegistro(r);
        if (x.nome !== LONGO || x.largura > x.tela) e.push(larg + ": nome comprido no registro");
      } finally { await r.c.close(); }
    }
  },
  /* Missão: o que é Duo e Rival, sob os convites. */
  convites: async function (m, e) {
    for (var deParar of [false, true]) {
      var t = await abrir("missao.html", { lista: [ler10(deParar ? { mais: { direction: "menos" } } : {})], mutante: m });
      try {
        var v = await t.p.evaluate(function () {
          function x(id) { var el = document.getElementById(id); return el.checkVisibility() ? el.textContent : null; }
          return { duo: x("apoio-duo"), rival: x("apoio-rival"), btnRival: x("btn-rival"), liga: document.getElementById("btn-duo").getAttribute("aria-describedby") + document.getElementById("btn-rival").getAttribute("aria-describedby") };
        });
        if (v.duo !== "Duo: cada um vê se o outro cumpriu o dia." || v.liga !== "apoio-duoapoio-rival") e.push("frase do Duo: " + v.duo);
        if (v.rival !== (deParar ? null : "Rival: igual, com pontos.") || (v.btnRival === null) !== deParar) e.push("frase do Rival, " + (deParar ? "de parar" : "comum") + ": " + v.rival);
      } finally { await t.c.close(); }
    }
  }
};

var MUTANTES = [
  { nome: "o botão sem o nome", casos: ["missaoCerta"], arquivo: "hoje.js", de: "modelo && modelo.varias === true &&", para: "false &&" },
  { nome: "o nome aparece com uma missão só", casos: ["umaMissao"], arquivo: "hoje.js", de: "modelo && modelo.varias === true &&", para: "modelo &&" },
  { nome: "o nome é o da primeira da lista", casos: ["missaoCerta"], arquivo: "hoje.js", de: "modelo.titulo.trim() : \"\";\n  if (!nome) {\n    botao", para: "(missoesDoDia || [modelo])[0].titulo.trim() : \"\";\n  if (!nome) {\n    botao" },
  { nome: "o link sem a missão", casos: ["missaoCerta"], arquivo: "hoje.js", de: "if (!modelo || modelo.id == null) return busca;", para: "return busca;" },
  { nome: "o link só leva a missão quando há várias", casos: ["duasAbas"], arquivo: "hoje.js", de: "if (!modelo || modelo.id == null) return busca;", para: "if (!modelo || !modelo.varias || modelo.id == null) return busca;" },
  { nome: "o dia difícil sem a missão da tela", casos: ["duasAbas"], arquivo: "checkin.js", de: '"dia-dificil.html" + NexusAbas.comMissao(busca(), missao.id)', para: '"dia-dificil.html" + busca()' },
  { nome: "deitado, o botão cai abaixo da dobra", casos: ["focoEDobra"], arquivo: "hoje.css", de: "(max-height: 420px) and (max-width: 480px) {", para: "(max-height: 420px) {" },
  { nome: "o leitor de tela sem o nome", casos: ["missaoCerta"], arquivo: "hoje.js", de: "  botao.setAttribute(\"aria-label\", TEXTO_REGISTRAR_DE", para: "  if (false) botao.setAttribute(\"aria-label\", TEXTO_REGISTRAR_DE" },
  { nome: "o registro ignora a missão pedida", casos: ["missaoCerta"], arquivo: "checkin.js", de: "if (pedida) return pedida;", para: "" },
  { nome: "o registro cai na primeira missão", casos: ["trocarMissao"], arquivo: "checkin.js", de: "  if (pedida) return pedida;\n  /* A pedida acabou ou não é da pessoa: nunca registrar o dia em outra. */\n  if (NexusAbas.missaoPedida()) return null;\n", para: "" },
  { nome: "registro: a pedida acabou e cai em outra", casos: ["pedidaAcabou"], arquivo: "checkin.js", de: "if (NexusAbas.missaoPedida()) return null;", para: "" },
  { nome: "dia difícil: a pedida acabou e cai em outra", casos: ["pedidaAcabou"], arquivo: "dia-dificil.js", de: "if (NexusAbas.missaoPedida()) return null;", para: "" },
  { nome: "registro sem internet usa a cópia da outra", casos: ["semInternet"], arquivo: "checkin.js", de: "if (cache && pedida && String(cache.id) !== pedida) cache = null;", para: "" },
  { nome: "dia difícil sem internet usa a cópia da outra", casos: ["semInternet"], arquivo: "dia-dificil.js", de: "if (cache && pedida && String(cache.id) !== pedida) cache = null;", para: "" },
  { nome: "sem internet, o botão sem o nome", casos: ["semInternet"], arquivo: "hoje.js", de: "botaoRegistrarSemRede(\"alerta-registro\", modelo)", para: "botaoRegistrarSemRede(\"alerta-registro\")" },
  { nome: "a cópia antiga com o próprio nome fica", casos: ["semInternet"], arquivo: "hoje.js", de: "if (dados.parConferido !== true) dados.parNome = \"\";", para: "" },
  { nome: "o registro não mostra o nome", casos: ["umaMissao"], arquivo: "checkin.js", de: "linha.hidden = !linha.textContent;", para: "linha.hidden = true;" },
  { nome: "sem internet, o registro perde o nome", casos: ["semInternet"], arquivo: "checkin.js", de: "    title: typeof cache.titulo === \"string\" ? cache.titulo : \"\",\n", para: "" },
  { nome: "a volta sem o nome da missão", casos: ["volta"], arquivo: "hoje.js", de: "(nome ? \"Em “\" + nome + \"”, o\" : \"O\")", para: "\"O\"" },
  { nome: "a volta com o botão sem nome", casos: ["volta"], arquivo: "hoje.js", de: "      rotularRegistrar(link, modelo);\n", para: "      link.textContent = \"Registrar o dia\";\n" },
  { nome: "o elogio no «passei do limite»", casos: ["parar"], arquivo: "hoje.js", de: "return modelo.recaidaHoje === true || (", para: "return (" },
  { nome: "a frase de fazer na missão de parar", casos: ["parar"], arquivo: "checkin.js", de: "document.getElementById(\"pergunta\").textContent = P.TEXTOS.perguntaParar;", para: "" },
  { nome: "sem internet, a frase de fazer", casos: ["parar"], arquivo: "checkin.js", de: "(semRede === true || ontemPedido())", para: "ontemPedido()" },
  { nome: "ontem com a frase de fazer", casos: ["parar"], arquivo: "checkin.js", de: "(semRede === true || ontemPedido())", para: "(semRede === true)" },
  { nome: "a força antes do 7.º", casos: ["forca"], arquivo: "brio-hoje.js", de: "MINIMO_DE_REGISTROS = 7", para: "MINIMO_DE_REGISTROS = 6" },
  { nome: "a força só no 8.º", casos: ["forca"], arquivo: "brio-hoje.js", de: "MINIMO_DE_REGISTROS = 7", para: "MINIMO_DE_REGISTROS = 8" },
  { nome: "a força conta os dias do par", casos: ["forca"], arquivo: "hoje.js", de: "registros: contarRegistros(meus),", para: "registros: Object.values(progresso.progress).reduce(function (n, g) { return n + g.checkins.length; }, 0)," },
  { nome: "a força conta o dia da missão", casos: ["forca"], arquivo: "hoje.js", de: "registros: contarRegistros(meus),", para: "registros: dia," },
  { nome: "o próprio nome no lugar do par", casos: ["nomeDoPar"], arquivo: "hoje.js", de: "souDono ? missao.partner_name : missao.user_name", para: "missao.partner_name" },
  { nome: "o registro da própria pessoa vale como o do par", casos: ["nomeDoPar"], arquivo: "hoje.js", de: "parFezHoje(progresso, outra.id, dia)", para: "parFezHoje(progresso, NexusAbas.meuId(), dia)" },
  { nome: "a frase do par sem conferir", casos: ["nomeDoPar"], arquivo: "hoje.js", de: "parFezHoje(progresso, outra.id, dia);", para: "true;" },
  { nome: "o nome quebra em várias linhas", casos: ["nomeComprido"], arquivo: "hoje.css", de: "  text-overflow: ellipsis;\n  white-space: nowrap;", para: "" },
  { nome: "a 200%, o botão continua fixo", casos: ["nomeComprido"], arquivo: "hoje.css", de: "    position: static;\n    padding: 0;", para: "" },
  { nome: "a 200%, o nome corta", casos: ["nomeComprido"], arquivo: "hoje.css", de: "    white-space: normal;\n", para: "" },
  { nome: "o botão solto vai para o fim da página", casos: ["focoEDobra", "nomeComprido"], arquivo: "hoje.js", de: "var antesDe = solto ?", para: "var antesDe = false ?" },
  { nome: "a volta com a trilha primeiro", casos: ["volta"], arquivo: "hoje.css", de: "#titulo-recuperacao {", para: "#dia-numero-recuperacao, #regua-recuperacao { order: -1; }\n  #titulo-recuperacao {" },
  { nome: "sem internet, a faixa tapa a ajuda a 200%", casos: ["nomeComprido"], arquivo: "hoje.css", de: "@media (max-width: 240px) {\n  .faixa-rede {\n    position: static;", para: "@media (max-width: 240px) {\n  .faixa-rede {" },
  { nome: "o botão alto cobre o fim", casos: ["nomeComprido"], arquivo: "hoje.css", de: "--altura-botao: max(56px, calc(18px + 3rem));", para: "--altura-botao: 0px;" },
  { nome: "a frase do Rival na missão de parar", casos: ["convites"], arquivo: "missao.js", de: "  document.getElementById(\"apoio-rival\").hidden = document.getElementById(\"btn-rival\").hidden;\n", para: "" }
];

async function rodar(nome, mutante) {
  var e = [];
  try { await CASOS[nome](mutante, e); } catch (erro) { e.push(nome + ": a tela não respondeu: " + String(erro.message || erro).split("\n")[0]); }
  return e;
}

async function prints() {
  fs.mkdirSync(PASTA, { recursive: true });
  var FEITA = { feitos: ate(12) };
  var telas = {
    "hoje-1-missao": ["hoje.html", function () { return [ler10()]; }],
    "hoje-1-missao-comeco-sem-forca": ["hoje.html", function () { return [andar()]; }],
    "hoje-3-missoes": ["hoje.html", function () { return [ler10(), andar(), mesa()]; }],
    "hoje-3-missoes-nome-comprido": ["hoje.html", function () { return [ler10({ titulo: LONGO }), andar(), mesa()]; }],
    "hoje-3-missoes-uma-feita": ["hoje.html", function () { return [ler10(FEITA), andar(), mesa()]; }],
    "hoje-3-missoes-sem-internet": ["hoje.html", function () { return [ler10(), andar(), mesa()]; }, true],
    "hoje-neutro": ["hoje.html", function () { return [ler10({ feitos: ate(12), seq: { relapse_days: [12] } })]; }],
    "hoje-convidada-do-duo": ["hoje.html", function () { return [duo({ feitos: [1, 4], par: [1, 5] })]; }],
    "volta-1-missao": ["hoje.html", function () { return [ler10({ seq: FALTOU, feitos: ate(9) })]; }],
    "volta-3-missoes": ["hoje.html", function () { return [ler10({ seq: FALTOU, feitos: ate(9) }), andar(), mesa()]; }],
    "registro-1-missao": ["checkin.html", function () { return [ler10()]; }],
    "registro-3-missoes": ["checkin.html?missao=72", function () { return [ler10(), andar(), mesa()]; }],
    "registro-parar": ["checkin.html", function () { return [ler10({ titulo: "Fumar menos", minimo: "Dois cigarros", mais: { direction: "menos" } })]; }],
    "missao-convites": ["missao.html", function () { return [ler10()]; }]
  };
  var fila = [];
  Object.keys(telas).forEach(function (n) { ["claro", "escuro"].forEach(function (tema) { [["390", 390, 844, 2], ["320", 320, 640, 2], ["320-a-200", 160, 320, 4]].forEach(function (l) { fila.push([n, tema, l]); }); }); });
  for (var f of fila) {
    var d = telas[f[0]];
    var t = await abrir(d[0], { lista: d[1](), tema: f[1], largura: f[2][1], altura: f[2][2] });
    if (d[2]) { t.fora = true; await t.p.reload(); await assentar(t); }
    var nome = path.join(PASTA, f[0] + "-" + f[1] + "-" + f[2][0]);
    await t.p.screenshot({ path: nome + ".png", fullPage: f[2][0] !== "390" || !/^hoje/.test(f[0]) });
    await t.c.close();
  }
  console.log("prints: " + fila.length + " em " + PASTA);
}

async function principal() {
  var falhas = [];
  if (ler("sw.js").indexOf('CACHE = "nexus-v2-v124"') === -1) falhas.push("o cache não está em nexus-v2-v124");
  if (ler("moedas-textos.js").indexOf('"A forma muda os quadradinhos dos dias que você cumpriu."') === -1) falhas.push("Moedas: falta a frase da forma");
  MUTANTES.forEach(function (m) { if (ler(m.arquivo).split(m.de).length !== 2) falhas.push("mutante sem alvo único: " + m.nome); });
  if (falhas.length) throw new Error(falhas.join("; "));
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].forEach(function (t) { if (!chromium) try { chromium = require(t).chromium; } catch (e) {} });
  if (!chromium) throw new Error("sem Playwright, as telas não foram conferidas");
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
    /* Entra pela tela de verdade; o formato da missão e da sequência vem do mock. */
    var c = await navegador.newContext({ serviceWorkers: "block" });
    await c.route("http://localhost:3000/**", async function (route) { await route.fulfill({ response: await route.fetch({ url: route.request().url().replace("http://localhost:3000", API) }) }).catch(function () {}); });
    var p = await c.newPage();
    await p.goto(SITE + "index.html#entrar");
    await p.fill("#entrar-email", "solo-com-dias@exemplo.com");
    await p.fill("#entrar-senha", "senha123");
    await p.click("#btn-entrar");
    await p.waitForURL(/hoje\.html/);
    sessao = await p.evaluate(function () { return { nexus_v2_token: localStorage.getItem("nexus_v2_token"), nexus_v2_user: localStorage.getItem("nexus_v2_user") }; });
    await c.close();
    async function api(rota) { return (await fetch(API + rota, { headers: { Authorization: "Bearer " + sessao.nexus_v2_token } })).json(); }
    EU = (await api("/api/users/me")).user.id;
    MODELO = { missao: await api("/api/missions/7"), seq: await api("/api/checkins/7/streak"), saude: Object.assign({}, await api("/api/users/me/health-consent"), { health_consent: "yes" }) };
    if (!EU || MODELO.missao.user_id !== EU || typeof MODELO.seq.brio !== "number") throw new Error("o mock mudou de formato");
    if (PASTA) return await prints();
    var so = process.argv.indexOf("--caso") !== -1 ? [process.argv[process.argv.indexOf("--caso") + 1]] : Object.keys(CASOS);
    async function emParalelo(fila, n, fazer) {
      fila = fila.slice();
      await Promise.all(Array(n).fill(0).map(async function () { while (fila.length) await fazer(fila.shift()); }));
    }
    await emParalelo(so, 3, async function (nome) { var achou = await rodar(nome, null); achou.forEach(function (x) { falhas.push(nome + ": " + x); }); });
    if (!falhas.length) {
      await emParalelo(MUTANTES.filter(function (m) { return so.indexOf(m.casos[0]) !== -1; }), 3, async function (m) {
        var pego = await rodar(m.casos[0], m);
        if (!pego.length) falhas.push("mutante passou: " + m.nome);
        else if (/a tela não respondeu/.test(pego[0])) falhas.push("mutante reprovado só porque a tela não abriu: " + m.nome + " (" + pego[0] + ")");
        else if (process.argv.indexOf("--ver") !== -1) console.log(m.nome + " -> " + pego[0]);
      });
    }
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
    mock.kill();
  }
  if (falhas.length) { console.error("FALHOU:\n- " + falhas.join("\n- ")); process.exit(1); }
  console.log("ok: Hoje e registro claros, o dia sempre na missão do botão; " + so.length + " casos e " + MUTANTES.length + " mutantes");
  process.exit(0);
}

principal().catch(function (erro) { console.error("FALHOU: " + (erro && erro.stack || erro)); process.exit(1); });
