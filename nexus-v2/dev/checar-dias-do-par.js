/* ⚠️ Os dias do par nunca aparecem como se fossem da pessoa (Hoje e Missão), nem a
   missão do outro num Rival antigo.
   O caso: Duo por convite; o convidado que ainda não registrou não vem no progresso
   do servidor, e a regra antiga ficava com «o que sobrou», os dias do par. O mesmo
   quando o par sai e a missão fica Solo, porque os registros dele continuam nela.
   A pessoa entra pela tela de login de verdade, contra o mock-api.js, que responde
   no formato do servidor. A resposta do mock é conferida antes de tudo.
   Também o contrário: quem tem registros nunca os vê sumir (Solo, Duo dos dois
   lados, ex-par, cópia antiga no aparelho, sem internet).
   Mutantes no arquivo servido têm de reprovar. Site e mock saem em portas livres.
   Rode na raiz do repositório: node nexus-v2/dev/checar-dias-do-par.js [--prints pasta] */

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

/* O que a tela mostra como «meus dias»: o modelo pintado na trilha e as cópias. */
async function ver(conta, tela, opcoes) {
  opcoes = opcoes || {};
  var c = await abrirContexto({ mutante: opcoes.mutante, semRede: opcoes.semRede, local: Object.assign({}, await entrar(conta), opcoes.local || {}) });
  try {
    await c.addInitScript(function () {
      var t = null;
      window.__trilhas = [];
      Object.defineProperty(window, "NexusTrilha", { configurable: true, get: function () { return t; }, set: function (v) {
        var pintar = v.pintar;
        t = Object.assign({}, v, { pintar: function (caixa, d) { window.__trilhas.push({ feitos: d.feitos, dificeis: d.dificeis }); return pintar.apply(this, arguments); } });
      } });
    });
    var p = await c.newPage();
    await p.goto(SITE + tela + ".html" + (opcoes.busca || ""));
    var pronto = tela === "hoje" ? "#vista-dia:not([hidden]), #vista-recuperacao:not([hidden])" : "#vista-missao:not([hidden])";
    await p.waitForSelector(pronto);
    await p.waitForTimeout(150);
    if (opcoes.mais) await opcoes.mais(p, c);
    if (PASTA && !opcoes.mutante && opcoes.print) await p.screenshot({ path: path.join(PASTA, opcoes.print + ".png"), fullPage: true });
    return await p.evaluate(function () {
      function j(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
      var ultima = window.__trilhas[window.__trilhas.length - 1] || {};
      return { feitos: ultima.feitos, dificeis: ultima.dificeis, texto: document.getElementById("conteudo").innerText, hoje: j("nexus_v2_hoje"), missao: j("nexus_v2_missao"), varias: j("nexus_v2_hoje_varias") };
    });
  } finally {
    await c.close();
  }
}
/* FIM-DO-APOIO */

var DELE = [1, 2, 3, 5];
var MEUS = [2, 4];

/* Cópias como a versão anterior guardava, sem a marca «proprios». */
function copiaDoHoje(campos) {
  return JSON.stringify(Object.assign({ versao: 1, id: 7, titulo: "Ler uma página por dia", minimo: "Uma página", inicio: new Date(Date.now() - 4 * 864e5).toISOString(), recuperacao: false, missedYesterday: false, missedDays: 1, missedBefore: 0, diaLivre: false, diasSemana: null, semanaDia1: 1, dia: 5, diaMostrado: 5, cicloEncerrado: false, duracao: 30, hojeFeito: false, nota: "", feitos: MEUS, tardios: [], dificeis: [4], restantes: 3, parNome: "", modo: "parceiro", parId: 1, status: "active", apelidoPar: "" }, campos));
}
function copiaDaMissao(campos) {
  return JSON.stringify(Object.assign({ versao: 2, id: 7, titulo: "Ler uma página por dia", modo: "parceiro", status: "active", meuNome: "eu", nomePar: "Ana", tituloModo: "Duo com Ana", temPar: true, dia: 5, duracao: 30, minimo: "Uma página", feitos: MEUS, dificeis: [4], hojeFeito: false, mostrarConvite: false, linhas: null, link: "" }, campos));
}
var SUJA = { feitos: DELE, dificeis: [2, 5], tardios: [3], missedBefore: 4, missedDays: 5, missedYesterday: true };

async function api(conta, rota) {
  return (await fetch(API + rota, { headers: { Authorization: "Bearer " + (await entrar(conta)).nexus_v2_token } })).json();
}
function dias(v, feitos, dificeis, onde, e) {
  if (json(v.feitos) !== json(feitos)) e.push(onde + ": dias " + json(v.feitos) + ", esperado " + json(feitos));
  if (json(v.dificeis) !== json(dificeis)) e.push(onde + ": dias difíceis " + json(v.dificeis) + ", esperado " + json(dificeis));
}

var CASOS = {
  /* O molde é routes/checkins.js e routes/missions.js do servidor. */
  mockComoOServidor: async function (m, e) {
    var eu = (await api("convidado-zero", "/api/users/me")).user.id;
    var missao = await api("convidado-zero", "/api/missions/7");
    var g = (await api("convidado-zero", "/api/checkins/7")).progress;
    if (missao.partner_id !== eu || missao.user_id === eu || missao.mode !== "parceiro") e.push("mock: a missão não é do par com a pessoa como convidada");
    if (Object.keys(g).join() !== String(missao.user_id)) e.push("mock: quem não registrou não pode vir no progresso: " + Object.keys(g));
    if (g[missao.user_id].checkins.some(function (c) { return "note" in c || "relapse" in c || typeof c.difficult !== "boolean" || c.logged_late !== false; })) e.push("mock: formato do registro do par");
    var ex = await api("ex-par-zero", "/api/missions/7");
    if (ex.mode !== "solo" || ex.partner_id !== null || Object.keys((await api("ex-par-zero", "/api/checkins/7")).progress).length !== 1) e.push("mock: missão que o par deixou");
  },
  convidadoSemRegistro: async function (m, e) {
    var contas = ["convidado-zero", "ex-par-zero"];
    for (var i = 0; i < contas.length; i++) {
      var h = await ver(contas[i], "hoje", { mutante: m, print: "hoje-" + contas[i] });
      dias(h, [], [], contas[i] + " no Hoje", e);
      if (!h.hoje || json(h.hoje.feitos) !== "[]" || json(h.hoje.dificeis) !== "[]" || h.hoje.proprios !== true) e.push(contas[i] + ": a cópia do Hoje guardou os dias do par");
      var mi = await ver(contas[i], "missao", { mutante: m, print: "missao-" + contas[i] });
      dias(mi, [], [], contas[i] + " na Missão", e);
      if (!mi.missao || json(mi.missao.feitos) !== "[]" || mi.missao.proprios !== true) e.push(contas[i] + ": a cópia da Missão guardou os dias do par");
      if (i === 0 && mi.texto.indexOf("Duo com Ana") === -1) e.push("a Missão perdeu o par");
    }
  },
  quemTemRegistros: async function (m, e) {
    var contas = ["solo-com-dias", "dona-do-duo", "convidado-com-dias", "ex-par-com-dias"];
    for (var i = 0; i < contas.length; i++) {
      dias(await ver(contas[i], "hoje", { mutante: m }), MEUS, [4], contas[i] + " no Hoje", e);
      dias(await ver(contas[i], "missao", { mutante: m }), MEUS, [4], contas[i] + " na Missão", e);
    }
  },
  /* A dona do Duo continua lendo que o par registrou hoje. */
  parContinuaVisivel: async function (m, e) {
    var h = await ver("dona-do-duo", "hoje", { mutante: m });
    if (h.texto.indexOf("Ana já registrou o dia de hoje.") === -1) e.push("sumiu a frase do par no Hoje");
  },
  /* Nome trocado em outro lugar: o nome guardado neste aparelho ficou velho. */
  nomeVelhoNoAparelho: async function (m, e) {
    var velho = { nexus_v2_user: '{"username":"nome_velho","email":"x@exemplo.com"}' };
    dias(await ver("convidado-com-dias", "hoje", { mutante: m, local: velho }), MEUS, [4], "nome velho no Hoje", e);
    dias(await ver("convidado-com-dias", "missao", { mutante: m, local: velho }), MEUS, [4], "nome velho na Missão", e);
  },
  /* Duas missões: a linha do Duo não leva o dia difícil do par. */
  cartoes: async function (m, e) {
    var h = await ver("convidado-zero", "hoje", { mutante: m, mais: async function (p, c) {
      var eu = (await api("convidado-zero", "/api/users/me")).user.id;
      var duo = await api("convidado-zero", "/api/missions/7");
      var seq = await api("convidado-zero", "/api/checkins/7/streak");
      var solo = Object.assign({}, duo, { id: 8, title: "Caminhar", mode: "solo", user_id: eu, partner_id: null, partner_name: null });
      await c.route(/localhost:3000\/api\/missions(\/8)?(\?.*)?$/, function (r) { return r.fulfill({ json: /\/8/.test(r.request().url()) ? solo : [solo, duo], headers: { "access-control-allow-origin": "*" } }); });
      await c.route(/localhost:3000\/api\/checkins\/8/, function (r) { return r.fulfill({ json: /streak/.test(r.request().url()) ? seq : { progress: {}, day: 5 }, headers: { "access-control-allow-origin": "*" } }); });
      await p.reload();
      await p.waitForSelector(".linha-outra", { state: "attached" });
    } });
    var linha = ((h.varias || {}).linhas || []).filter(function (l) { return l.id === 7; })[0];
    if (!linha || json(linha.dificeis) !== "[]") e.push("cartão do Duo com o dia difícil do par: " + json(linha));
  },
  /* Sem internet, com a cópia suja da versão anterior. */
  copiaSuja: async function (m, e) {
    var suja = { nexus_v2_hoje: copiaDoHoje(SUJA), nexus_v2_missao: copiaDaMissao({ feitos: DELE, dificeis: [2, 5] }), nexus_v2_hoje_varias: JSON.stringify({ versao: 1, aberta: 8, linhas: [{ id: 7, titulo: "Duo", hojeFeito: false, dia: 5, dificeis: [2, 5] }, { id: 9, titulo: "Minha", hojeFeito: true, dia: 5, dificeis: [5] }] }) };
    var h = await ver("convidado-zero", "hoje", { mutante: m, semRede: true, local: suja });
    dias(h, [], [], "cópia suja do Hoje", e);
    if (json(h.hoje.tardios) !== "[]") e.push("cópia suja: registro tardio do par");
    if (json(h.varias.linhas.map(function (l) { return l.dificeis; })) !== "[[2],[5]]") e.push("cópia suja das linhas: " + json(h.varias.linhas));
    dias(await ver("convidado-zero", "missao", { mutante: m, semRede: true, local: suja }), [], [], "cópia suja da Missão", e);
    var so = await ver("convidado-zero", "missao", { mutante: m, semRede: true, local: { nexus_v2_missao: suja.nexus_v2_missao }, print: "missao-copia-sem-prova" });
    if (so.feitos || so.texto.indexOf("Os dias aparecem quando a conexão voltar.") === -1) e.push("cópia da Missão sem prova, com par: tinha de esperar a internet");
    /* No primeiro dia só o par registrou; com dia livre no meio, idem. */
    dias(await ver("convidado-zero", "hoje", { mutante: m, semRede: true, local: { nexus_v2_hoje: copiaDoHoje({ dia: 1, diaMostrado: 1, feitos: [1], dificeis: [1], missedBefore: 0, missedDays: 1 }) } }), [], [], "cópia suja do dia 1", e);
    dias(await ver("convidado-zero", "hoje", { mutante: m, semRede: true, local: { nexus_v2_hoje: copiaDoHoje(Object.assign({}, SUJA, { feitos: [1, 2], dificeis: [], diasSemana: [1, 2, 3, 5], missedBefore: 3 })) } }), [], [], "cópia suja com dia livre", e);
  },
  /* O contrário: a cópia antiga de quem tem registros fica inteira. */
  copiaDeQuemTemRegistros: async function (m, e) {
    var casos = [
      ["Solo", copiaDoHoje({ modo: "solo", parId: 0 }), MEUS, [4]],
      ["Duo", copiaDoHoje({}), MEUS, [4]],
      ["só um registro, antigo", copiaDoHoje({ feitos: [1], dificeis: [], missedBefore: 3 }), [1], []],
      ["registro de hoje no dia 1", copiaDoHoje({ dia: 1, feitos: [1], dificeis: [1], missedBefore: 0, hojeFeito: true }), [1], [1]],
      ["sem a conta de faltas", copiaDoHoje({ feitos: DELE, dificeis: [], missedBefore: null }), DELE, []],
      ["registro num dia livre", copiaDoHoje({ feitos: [4], dificeis: [], diasSemana: [1, 2, 3, 5], missedBefore: 3, recuperacao: false }), [4], []]
    ];
    for (var i = 0; i < casos.length; i++) dias(await ver("solo-com-dias", "hoje", { mutante: m, semRede: true, local: { nexus_v2_hoje: casos[i][1] } }), casos[i][2], casos[i][3], "cópia antiga, " + casos[i][0], e);
    var daMissao = [
      ["Solo, sem o Hoje", { nexus_v2_missao: copiaDaMissao({ modo: "solo", temPar: false }) }],
      ["Duo, com o Hoje", { nexus_v2_missao: copiaDaMissao({}), nexus_v2_hoje: copiaDoHoje({}) }],
      ["Duo, com o Hoje mais novo", { nexus_v2_missao: copiaDaMissao({}), nexus_v2_hoje: copiaDoHoje({ dia: 6, feitos: [2, 4, 5] }) }]
    ];
    for (i = 0; i < daMissao.length; i++) dias(await ver("dona-do-duo", "missao", { mutante: m, semRede: true, local: daMissao[i][1] }), MEUS, [4], "cópia antiga da Missão, " + daMissao[i][0], e);
    dias(await ver("dona-do-duo", "missao", { mutante: m, semRede: true, local: { nexus_v2_missao: copiaDaMissao({ feitos: [2, 4, 5], hojeFeito: true }), nexus_v2_hoje: copiaDoHoje({}) } }), [2, 4, 5], [4], "cópia da Missão com o registro de hoje", e);
  },
  /* Abre com internet, perde a internet e abre de novo: os mesmos dias. */
  depoisSemInternet: async function (m, e) {
    for (var t of ["hoje", "missao"]) {
      for (var c of [["dona-do-duo", MEUS, [4]], ["convidado-zero", [], []]]) {
        var v = await ver(c[0], t, { mutante: m, mais: async function (p, ctx) { ctx.offline = true; await p.reload(); await p.waitForSelector("#vista-carregando", { state: "hidden" }); await p.waitForTimeout(150); } });
        dias(v, c[1], c[2], c[0] + " sem internet, " + t, e);
      }
    }
  },
  /* Rival antigo: a lista traz a missão do outro, em que a pessoa é só o par. Ela
     não aparece em nenhuma tela, e o registro nunca vai para ela. A missão de quem
     é dono (Rival, Solo, Duo dos dois lados) continua aparecendo. */
  rivalAntigo: async function (m, e) {
    var eu = (await api("solo-com-dias", "/api/users/me")).user.id;
    var base = await api("solo-com-dias", "/api/missions/7");
    var seq = await api("solo-com-dias", "/api/checkins/7/streak");
    var dele = Object.assign({}, base, { id: 88, title: "Segredo do outro", user_id: 99, user_name: "Ana", partner_id: eu, partner_name: base.user_name, mode: "rival" });
    var minha = Object.assign({}, base, { id: 7, title: "Minha caminhada", mode: "rival", partner_id: 99, partner_name: "Ana" });
    var fimDele = Object.assign({}, dele, { status: "completed", day: 31 });
    var fimMinha = Object.assign({}, minha, { status: "completed", day: 31 });
    async function abrir(tela, lista, opcoes) {
      opcoes = opcoes || {};
      var c = await abrirContexto({ mutante: m, local: Object.assign({}, await entrar("solo-com-dias"), opcoes.local || {}) });
      var r = { pedidos: [], paginas: [] };
      try {
        await c.route(/localhost:3000\/api\/(missions|checkins)/, function (rota) {
          if (c.offline) return rota.abort();
          var u = new URL(rota.request().url()).pathname;
          r.pedidos.push(rota.request().method() + " " + u);
          var id = Number((u.match(/\/(\d+)/) || [])[1]);
          var da = lista.filter(function (x) { return x.id === id; })[0];
          var corpo = u === "/api/missions" ? lista : /missions/.test(u) ? da : /streak/.test(u) ? seq : /score/.test(u) ? { points: {}, scores: {} } : { progress: {}, day: da && da.day };
          return rota.fulfill({ json: corpo, headers: { "access-control-allow-origin": "*" } });
        });
        var p = await c.newPage();
        p.on("framenavigated", function (f) { if (f === p.mainFrame()) r.paginas.push(f.url().split("/").pop().split("?")[0]); });
        await p.goto(SITE + tela);
        for (var vez = 0; vez < 2; vez++) { await p.waitForLoadState("networkidle"); await p.waitForTimeout(500); }
        r.texto = await p.evaluate(function () { return document.body.innerText; });
        if (opcoes.semRedeDepois) {
          c.offline = true;
          await p.reload();
          await p.waitForTimeout(600);
          r.semRede = await p.evaluate(function () { return document.body.innerText; });
        }
        r.url = p.url().split("/").pop();
        r.guardado = await p.evaluate(function () { return JSON.stringify(Object.assign({}, localStorage)); });
      } finally { await c.close(); }
      return r;
    }
    function limpo(r, onde) {
      if (/Segredo do outro/.test(r.texto + (r.semRede || "") + r.guardado)) e.push(onde + ": a missão do outro apareceu");
      if (r.pedidos.some(function (p) { return /\/88/.test(p); })) e.push(onde + ": pediu a missão do outro: " + r.pedidos.join(" "));
      if (r.paginas.length > 4) e.push(onde + ": as telas ficaram se chamando: " + r.paginas.join(" "));
    }
    /* A do outro vem primeiro: a regra antiga ficava com ela. */
    for (var tela of ["hoje.html", "missao.html", "missao.html?missao=88", "checkin.html", "checkin.html?missao=88", "dia-dificil.html", "dia-dificil.html?missao=88", "minhas-missoes.html"]) {
      var r = await abrir(tela, [dele, minha]);
      limpo(r, tela);
      var pediuMinha = r.pedidos.indexOf("GET /api/missions/7") !== -1;
      /* Registro pedido para a missão do outro: a tela para, e não cai em outra (PR 4 da casa). */
      if (/(checkin|dificil)\.html\?missao=88/.test(tela)) {
        if (pediuMinha || !/Esta missão não está ativa\./.test(r.texto)) e.push(tela + ": o registro caiu em outra missão");
        continue;
      }
      if (/minhas|hoje|missao\.html/.test(tela) ? !/Minha caminhada/.test(r.texto) : !pediuMinha) e.push(tela + ": sumiu a missão de quem é dono");
    }
    var suja = { nexus_v2_hoje: copiaDoHoje({ id: 88, titulo: "Segredo do outro", modo: "rival" }), nexus_v2_missao: copiaDaMissao({ id: 88, titulo: "Segredo do outro", modo: "rival" }) };
    var so = await abrir("hoje.html", [dele], { local: suja, semRedeDepois: true });
    limpo(so, "só a do outro, com cópia antiga");
    /* Vai e vem com o Dia 30, sem laço. */
    var a = await abrir("hoje.html", [fimDele]);
    limpo(a, "a do outro terminou");
    if (a.paginas.join() !== "hoje.html") e.push("a do outro terminou: o Hoje saiu do lugar: " + a.paginas);
    var b = await abrir("hoje.html", [fimDele, fimMinha]);
    limpo(b, "as duas terminaram");
    if (b.paginas.join() !== "hoje.html,dia-30.html" || !/Os 30 dias chegaram ao fim/.test(b.texto)) e.push("a minha terminou: não abriu o Dia 30: " + b.paginas);
    var d = await abrir("dia-30.html", [fimDele]);
    limpo(d, "Dia 30 só com a do outro");
    if (d.paginas.join() !== "dia-30.html,hoje.html") e.push("Dia 30 só com a do outro: " + d.paginas);
    var f = await abrir("dia-30.html?missao=88", [fimDele, minha]);
    limpo(f, "Dia 30 pedindo a do outro");
    if (f.paginas.join() !== "dia-30.html,hoje.html" || !/Minha caminhada/.test(f.texto)) e.push("Dia 30 pedindo a do outro: " + f.paginas);
    var passou = Object.assign({}, minha, { day: 31, started_at: new Date(Date.now() - 30 * 864e5).toISOString() });
    var g = await abrir("hoje.html", [Object.assign({}, dele, { day: 31 }), passou]);
    limpo(g, "a minha passou do último dia");
    if (g.paginas.join() !== "hoje.html,dia-30.html") e.push("a minha passou do último dia: " + g.paginas);
  },
  /* A tela do Grande Irmão não mudou. Ela só abre depois de a pessoa registrar, e
     então o registro dela já vem no progresso: o dia difícil do par não entra.
     Fica por último: grava o dia na conta de teste. */
  grandeIrmao: async function (m, e) {
    var c = await abrirContexto({ mutante: m, local: await entrar("convidado-dia1") });
    try {
      var enviados = [];
      c.on("request", function (r) { if (/assistant/.test(r.url()) && r.method() === "POST") enviados.push(r.url()); });
      var p = await c.newPage();
      await p.goto(SITE + "grande-irmao.html?ia=1");
      await p.waitForURL(/hoje\.html/);
      await p.goto(SITE + "checkin.html?ia=1");
      await p.waitForSelector("form textarea");
      await p.waitForTimeout(500);
      await p.fill("form textarea", "Li a página combinada com calma.");
      var lido = p.waitForResponse(function (r) { return /\/api\/checkins\/7$/.test(r.url().split("?")[0]) && r.request().method() === "GET" && /grande-irmao/.test(r.frame().url()); });
      await p.click("form button[type=submit]");
      await p.waitForURL(/grande-irmao/);
      await lido;
      await p.waitForTimeout(300);
      var frase = await p.textContent("#texto");
      if (frase !== "Registro feito. O mínimo de hoje estava escrito, e você cumpriu.") e.push("Grande Irmão falou do dia do par: " + frase);
      if (enviados.length) e.push("a tela do Grande Irmão mandou algo à IA");
    } finally { await c.close(); }
  }
};

var ID = "? todos[eu] : null;";
var MUTANTES = [
  { nome: "o que sobrou vira meu (regra antiga)", casos: ["convidadoSemRegistro"], arquivo: "abas.js", de: ID, para: "? todos[eu] : (todos || {})[Object.keys(todos || {})[0]];" },
  { nome: "sempre o primeiro grupo", casos: ["nomeVelhoNoAparelho", "quemTemRegistros"], arquivo: "abas.js", de: "todos, eu) ? todos[eu]", para: "todos, eu) ? todos[Object.keys(todos)[Object.keys(todos).length - 1]]" },
  { nome: "nunca acha os meus", casos: ["quemTemRegistros"], arquivo: "abas.js", de: ID, para: "? null : null;" },
  { nome: "procura pelo nome guardado", casos: ["nomeVelhoNoAparelho"], arquivo: "abas.js", de: ID, para: '? Object.values(todos).filter(function (g) { return g.username === JSON.parse(localStorage.getItem("nexus_v2_user")).username; })[0] : null;' },
  { nome: "linha do Duo com o que sobrou", casos: ["cartoes"], arquivo: "abas.js", de: ID, para: "? todos[eu] : (todos || {})[Object.keys(todos || {})[0]];" },
  { nome: "Rival antigo no Hoje", casos: ["rivalAntigo"], arquivo: "hoje.js", de: "var minhas = NexusAbas.missoesMinhas(lista.dados);", para: "var minhas = lista.dados;" },
  { nome: "Rival antigo como cartão no Hoje", casos: ["rivalAntigo"], arquivo: "hoje.js", de: "ativasDe(minhas)", para: "ativasDe(lista.dados)" },
  { nome: "a do outro leva ao Dia 30 (e as telas se chamam sem parar)", casos: ["rivalAntigo"], telaSome: true, arquivo: "hoje.js", de: "primeiraConcluida(minhas)", para: "primeiraConcluida(lista.dados)" },
  { nome: "Rival antigo na Missão", casos: ["rivalAntigo"], arquivo: "missao.js", de: "NexusAbas.missoesMinhas(lista.dados)", para: "lista.dados" },
  { nome: "registro na missão do outro", casos: ["rivalAntigo"], arquivo: "checkin.js", de: "NexusAbas.missoesMinhas(lista.dados)", para: "lista.dados" },
  { nome: "dia difícil na missão do outro", casos: ["rivalAntigo"], arquivo: "dia-dificil.js", de: "NexusAbas.missoesMinhas(lista.dados)", para: "lista.dados" },
  { nome: "Rival antigo em Minhas missões", casos: ["rivalAntigo"], arquivo: "minhas-missoes.js", de: "NexusAbas.missoesMinhas(ativas)", para: "ativas" },
  { nome: "cópia da missão do outro fica", casos: ["rivalAntigo"], arquivo: "registro-dias.js", de: "try { localStorage.removeItem(chave); } catch (erro) {}", para: "" },
  { nome: "esconde o Rival de quem é dono", casos: ["rivalAntigo"], arquivo: "abas.js", de: "lista.filter(missaoMinha)", para: 'lista.filter(function (x) { return x.mode !== "rival"; })' },
  { nome: "esconde o Duo do convidado", casos: ["convidadoSemRegistro"], telaSome: true, arquivo: "abas.js", de: "lista.filter(missaoMinha)", para: "lista.filter(function (x) { return String(x.user_id) === meuId(); })" },
  { nome: "o par sai da frase do Hoje", casos: ["parContinuaVisivel"], arquivo: "hoje.js", de: "parFezHoje(progresso, outra.id, dia)", para: "parFezHoje(progresso, NexusAbas.meuId(), dia)" },
  { nome: "cópia antiga sem conferência", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "  conferirCopias();\n\n  window", para: "\n  window" },
  { nome: "Hoje sujo fica", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "if (semNenhumRegistro(hoje)) {", para: "if (false) {" },
  { nome: "dia 1 do par fica", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "(ultimo >= dia || c.missedBefore > depois)", para: "(c.missedBefore > depois)" },
  { nome: "só o dia de hoje denuncia", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "(ultimo >= dia || c.missedBefore > depois)", para: "(ultimo >= dia)" },
  { nome: "conta de faltas ignora dia livre", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "if (!daMissao(n)) continue;", para: "" },
  { nome: "tardios do par ficam", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "hoje.tardios = [];", para: "" },
  { nome: "difíceis do par ficam", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "if (Array.isArray(hoje.dificeis)) hoje.dificeis = [];", para: "" },
  { nome: "linhas antigas ficam", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "return Number(d) !== Number(l.dia);", para: "return true;" },
  { nome: "linhas: apaga o difícil de quem registrou", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "!l || l.hojeFeito === true || ", para: "!l || " },
  { nome: "Missão suja fica", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "return hoje.feitos.indexOf(d) === -1;", para: "return false;" },
  { nome: "Missão com par e sem prova fica", casos: ["copiaSuja"], arquivo: "registro-dias.js", de: "} else if (missao.temPar === true) {", para: "} else if (false) {" },
  { nome: "toda cópia sem marca é apagada", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "if (semNenhumRegistro(hoje)) {", para: "if (true) {" },
  { nome: "apaga mesmo com o registro de hoje", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "if (c.hojeFeito === true || ", para: "if (" },
  { nome: "sem a conta de faltas, apaga", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: 'if (c.hojeFeito === true || typeof c.missedBefore !== "number" || ', para: 'if (c.missedBefore === null) return true;\n    if (c.hojeFeito === true || ' },
  { nome: "apaga quem registrou num dia livre", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: " && (ultimo >= dia || c.missedBefore > depois)", para: "" },
  { nome: "conta o dia livre como registro da missão", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "return n >= dia || daMissao(n);", para: "return true;" },
  { nome: "Missão Solo sem o Hoje some", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "} else if (missao.temPar === true) {", para: "} else {" },
  { nome: "Missão trocada pelo Hoje sem precisar", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "return hoje.feitos.indexOf(d) === -1;", para: "return true;" },
  { nome: "Missão com o registro de hoje perde o dia", casos: ["copiaDeQuemTemRegistros"], arquivo: "registro-dias.js", de: "if (Array.isArray(missao.feitos) && missao.hojeFeito !== true) {", para: "if (Array.isArray(missao.feitos)) {" },
  { nome: "Hoje não guarda os dias", casos: ["depoisSemInternet"], arquivo: "hoje.js", de: "      feitos: modelo.feitos,\n", para: "      feitos: [],\n" }
];

async function rodar(nome, mutante) {
  var e = [];
  try { await CASOS[nome](mutante, e); } catch (erro) { e.push((mutante ? "" : nome + ": ") + "a tela não respondeu: " + String(erro.message || erro).split("\n")[0]); }
  return e;
}

async function principal() {
  var falhas = [];
  if (ler("sw.js").indexOf('CACHE = "nexus-v2-v125"') === -1) falhas.push("o cache não está em nexus-v2-v125");
  if (/partner_name|user_name|username/.test(ler("registro-dias.js").replace(/\/\*[\s\S]*?\*\//g, ""))) falhas.push("registro-dias.js: o dono do registro não se decide pelo nome");
  if (/hasOwnProperty\.call\(todos/.test(ler("dia-30.js") + ler("registro-dias.js"))) falhas.push("a regra de quem é o registro tem de ficar só em abas.js");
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
  console.log("ok: os dias do par nunca aparecem como da pessoa, e quem tem registros não os perde; " + Object.keys(CASOS).length + " casos e " + MUTANTES.length + " mutantes reprovados");
  process.exit(0);
}

principal().catch(function (erro) { console.error("FALHOU: " + (erro && erro.stack || erro)); process.exit(1); });
