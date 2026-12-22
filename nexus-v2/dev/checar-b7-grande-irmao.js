/* Bug B7 (06/12): o Grande Irmão falava da missão errada.
   Decisão do Isaac (06/12): o Grande Irmão continua só no Solo; nunca escolhe
   sozinho uma Solo em dia livre quando outra Solo tem dia hoje; quando a
   missão aberta no Hoje é Duo/Rival, ou nenhuma Solo tem dia hoje, a tela
   mostra «O Grande Irmão acompanha as suas missões Solo.».
   1. Estrutura: a frase aprovada uma vez, logo depois de «Falando sobre»,
      escondida por padrão; cache nexus-v2-v100; sem innerHTML.
   2. O assistente.js de verdade num DOM falso: 1 Solo livre + 1 Duo com dia;
      2 Solo (uma livre); só Duo; 1 Solo normal; mais casos negados. Mutantes
      (a escolha antiga, frase sempre escondida, frase sempre à vista, sem a
      registrada por último, sem aria-describedby) têm de reprovar.
   3. No navegador, com o mock: as mesmas contas, o mission_id enviado, sem
      login, 390 px e 200% (sem rolagem lateral), claro e escuro.
   Com --prints <pasta>, guarda os prints (390 e 200%, claro e escuro) e
   provas.json nessa pasta.
   Rode na raiz do repositório: node nexus-v2/dev/checar-b7-grande-irmao.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3171;
var PORTA_SITE = 3172;
var raiz = path.join(__dirname, "..");
var falhas = [];
var FRASE = "O Grande Irmão acompanha as suas missões Solo.";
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
var html = ler("hoje.html");
var htmlLimpo = semComentarios(html);
var fonte = ler("assistente.js");
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v100"') !== -1, "o cache não está em nexus-v2-v100");
quer((htmlLimpo.split(FRASE).length - 1) === 1, "a frase aprovada não aparece uma vez no hoje.html");
quer(/<p class="assistente-so-solo" id="assistente-so-solo" hidden>O Grande Irmão acompanha as suas missões Solo\.<\/p>/.test(htmlLimpo), "a frase não está escondida por padrão no #assistente-so-solo");
var iSobre = htmlLimpo.indexOf('id="assistente-sobre"');
var iSo = htmlLimpo.indexOf('id="assistente-so-solo"');
var iTrocar = htmlLimpo.indexOf('id="assistente-trocar"');
quer(iSobre !== -1 && iSobre < iSo && iSo < iTrocar, "a frase não fica logo depois de «Falando sobre»");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(fonte)), "assistente.js: texto só por textContent");
quer(/\.assistente-so-solo\s*\{[^}]*color:\s*var\(--text\)/.test(ler("assistente.css")), "a frase não está na cor do texto (fica apagada)");
/* Nenhuma frase nova além da aprovada: ela não está no JS (fica só no HTML). */
quer(fonte.indexOf(FRASE) === -1 && ler("hoje.js").indexOf(FRASE) === -1, "a frase aprovada foi copiada para o JS");

/* ---------- 2. DOM falso ---------- */
function solo(id, titulo, extra) {
  return Object.assign({ id: id, modo: "solo", titulo: titulo, dia: 9, duracao: 30, diaLivre: false, hojeFeito: false, feitos: [1, 2, 3, 4, 5, 6, 7, 8] }, extra || {});
}
function duo(id, titulo, extra) {
  return Object.assign(solo(id, titulo, extra), { modo: "parceiro" }, extra || {});
}
function montar(codigo) {
  var els = {};
  function novo(tag) {
    var e = {
      tagName: tag, hidden: false, textContent: "", value: "", checked: false, attrs: {}, filhos: [], classes: {},
      setAttribute: function (k, v) { this.attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      removeAttribute: function (k) { delete this.attrs[k]; },
      appendChild: function (f) { this.filhos.push(f); return f; }, replaceChildren: function () { this.filhos = []; },
      addEventListener: function (t, f) { this["on" + t] = f; }, focus: function () {},
      querySelector: function () { return null; }
    };
    e.classList = { add: function (c) { e.classes[c] = true; }, remove: function (c) { delete e.classes[c]; } };
    return e;
  }
  ["assistente", "assistente-sobre", "assistente-so-solo", "assistente-trocar", "assistente-escolha", "assistente-opcoes", "assistente-resposta",
    "assistente-limite", "assistente-form", "assistente-pergunta", "assistente-enviar", "assistente-aviso", "assistente-ajuda", "assistente-troca",
    "assistente-feita", "urso-hoje"].forEach(function (id) { els[id] = novo("x"); els[id].id = id; });
  ["assistente", "assistente-sobre", "assistente-so-solo", "assistente-trocar", "assistente-escolha"].forEach(function (id) { els[id].hidden = true; });
  els["assistente-pergunta"].attrs["aria-describedby"] = "assistente-explica";
  var ctx = {
    console: console, Promise: Promise, URLSearchParams: URLSearchParams, Date: Date, Math: Math, JSON: JSON,
    document: { getElementById: function (id) { return els[id] || null; }, createElement: novo },
    location: { search: "" }, navigator: { onLine: true },
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    NexusAbas: { emDev: function () { return false; }, assistenteAtivo: function () { return true; } },
    NexusApi: { perguntarAssistente: function () { return Promise.resolve({ ok: false, status: 500, dados: {} }); } }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  return { els: els, ctx: ctx };
}
function rodar(codigo, modelo, varias) {
  var a = montar(codigo);
  a.ctx.NexusAssistente.preparar(modelo, false, varias || undefined);
  var e = a.els;
  return {
    aberto: !e.assistente.hidden,
    sobre: e["assistente-sobre"].hidden ? "" : e["assistente-sobre"].textContent,
    frase: !e["assistente-so-solo"].hidden,
    trocar: !e["assistente-trocar"].hidden,
    descrito: e["assistente-pergunta"].attrs["aria-describedby"],
    a: a
  };
}
var SOLO_LIVRE = solo(1, "Escrever o projeto", { diaLivre: true });
var DUO_FEITA = duo(2, "Ler vinte páginas", { hojeFeito: true, feitos: [1, 2, 3, 4, 5] });
var SOLO_FEITA = solo(3, "Ler dez páginas", { hojeFeito: true });
var SOLO_PENDENTE = solo(4, "Caminhar", { feitos: [1, 2, 3, 4, 5, 6] });
var SOLO_LIVRE_2 = solo(5, "Arrumar a mesa", { diaLivre: true });
function casos(codigo) {
  var erros = [];
  function confere(nome, r, esperado) {
    Object.keys(esperado).forEach(function (k) {
      if (r[k] !== esperado[k]) erros.push(nome + ": " + k + " = " + JSON.stringify(r[k]) + ", esperado " + JSON.stringify(esperado[k]));
    });
  }
  var DESC_FRASE = "assistente-so-solo assistente-explica";
  /* Caso do Isaac: 1 Solo livre + 1 Duo com registro, nas duas ordens. */
  confere("Solo livre aberta + Duo", rodar(codigo, SOLO_LIVRE, [SOLO_LIVRE, DUO_FEITA]), { aberto: true, sobre: "Falando sobre: Escrever o projeto", frase: true, trocar: false, descrito: DESC_FRASE });
  confere("Duo aberta + Solo livre", rodar(codigo, DUO_FEITA, [DUO_FEITA, SOLO_LIVRE]), { aberto: true, sobre: "Falando sobre: Escrever o projeto", frase: true, trocar: false, descrito: DESC_FRASE });
  /* 2 Solo, uma livre: nunca a livre; sem a frase (a aberta é Solo e há Solo com dia). */
  confere("2 Solo, aberta livre", rodar(codigo, SOLO_LIVRE, [SOLO_LIVRE, SOLO_FEITA]), { aberto: true, sobre: "Falando sobre: Ler dez páginas", frase: false, trocar: true, descrito: "assistente-explica" });
  confere("2 Solo, aberta com dia", rodar(codigo, SOLO_PENDENTE, [SOLO_PENDENTE, SOLO_LIVRE]), { sobre: "Falando sobre: Caminhar", frase: false, trocar: true });
  /* Duo aberta + Solo livre + Solo com dia: a com dia; frase porque a aberta é Duo. */
  confere("Duo + Solo livre + Solo com dia", rodar(codigo, DUO_FEITA, [DUO_FEITA, SOLO_LIVRE, SOLO_PENDENTE]), { sobre: "Falando sobre: Caminhar", frase: true, trocar: true });
  /* Registrada por último: das Solo com dia, a registrada hoje. */
  confere("registrada por último", rodar(codigo, DUO_FEITA, [DUO_FEITA, SOLO_PENDENTE, SOLO_FEITA]), { sobre: "Falando sobre: Ler dez páginas", frase: true });
  confere("registrada por último (dias)", rodar(codigo, DUO_FEITA, [DUO_FEITA, solo(6, "Antiga", { feitos: [1, 2] }), solo(7, "Recente", { feitos: [1, 2, 3, 4, 5, 6, 7, 8] })]), { sobre: "Falando sobre: Recente" });
  /* Todas as Solo livres: fica a aberta (se Solo); frase porque nenhuma tem dia. */
  confere("2 Solo livres", rodar(codigo, SOLO_LIVRE_2, [SOLO_LIVRE, SOLO_LIVRE_2]), { sobre: "Falando sobre: Arrumar a mesa", frase: true, trocar: true });
  /* Dia livre já registrado conta como dia de hoje (como no Hoje). */
  confere("livre registrada", rodar(codigo, SOLO_LIVRE, [SOLO_LIVRE, solo(8, "Registrada no livre", { diaLivre: true, hojeFeito: true }), DUO_FEITA]), { sobre: "Falando sobre: Registrada no livre", frase: false });
  /* Só Duo: o Grande Irmão não abre (caso negado), sem frase. */
  confere("só Duo", rodar(codigo, duo(9, "Só Duo"), null), { aberto: false, frase: false });
  confere("Duo + Rival", rodar(codigo, DUO_FEITA, [DUO_FEITA, Object.assign(duo(10, "Rival"), { modo: "rival" })]), { aberto: false, frase: false });
  /* 1 Solo normal: como antes, sem «Falando sobre» e sem frase. */
  confere("1 Solo normal", rodar(codigo, SOLO_PENDENTE, null), { aberto: true, sobre: "", frase: false, trocar: false, descrito: "assistente-explica" });
  /* Caso negado: 1 Solo só, em dia livre: sem frase (não há outra missão para confundir). */
  confere("1 Solo livre só", rodar(codigo, SOLO_LIVRE, null), { aberto: true, sobre: "", frase: false });
  /* Caso negado: a escolha da pessoa (Trocar missão) vale, mesmo para a livre. */
  var t = rodar(codigo, SOLO_PENDENTE, [SOLO_PENDENTE, SOLO_LIVRE]);
  var opcoes = t.a.els["assistente-opcoes"].filhos;
  var radioLivre = opcoes[1] && opcoes[1].filhos[0];
  if (!radioLivre || radioLivre.value !== "1") erros.push("Trocar missão: a lista não tem as 2 Solo");
  else {
    radioLivre.checked = true;
    radioLivre.onchange();
    if (t.a.els["assistente-sobre"].textContent !== "Falando sobre: Escrever o projeto") erros.push("Trocar missão: a escolha da pessoa não valeu");
    t.a.ctx.NexusAssistente.preparar(SOLO_PENDENTE, false, [SOLO_PENDENTE, SOLO_LIVRE]);
    if (t.a.els["assistente-sobre"].textContent !== "Falando sobre: Escrever o projeto") erros.push("Trocar missão: a escolha da pessoa sumiu ao repintar");
  }
  /* Sem internet: fecha, sem frase. */
  var off = montar(codigo);
  off.ctx.NexusAssistente.preparar(DUO_FEITA, true, [DUO_FEITA, SOLO_LIVRE]);
  if (!off.els.assistente.hidden) erros.push("sem internet: o Grande Irmão abriu");
  return erros;
}
casos(fonte).forEach(function (e) { falhas.push(e); });

var MUTANTES = [
  ["escolha antiga (aberta Solo mesmo livre)", "    if (!solosDoDia.length) return ehSolo(modelo) ? modelo : null;", "    if (ehSolo(modelo)) return modelo;\n    if (!solosDoDia.length) return null;"],
  ["frase sempre escondida", "    return comVarias && (!ehSolo(modelo) || !solosDoDia.some(temDiaHoje));", "    return false;"],
  ["frase sempre à vista com várias", "    return comVarias && (!ehSolo(modelo) || !solosDoDia.some(temDiaHoje));", "    return comVarias;"],
  ["frase também com 1 missão", "    return comVarias && (!ehSolo(modelo) || !solosDoDia.some(temDiaHoje));", "    return !ehSolo(modelo) || !solosDoDia.some(temDiaHoje);"],
  ["sem a registrada por último", "    return registradaPorUltimo(grupo);", "    return grupo[0];"],
  ["livre registrada conta como livre", "    return !!m && (m.diaLivre !== true || m.hojeFeito === true);", "    return !!m && m.diaLivre !== true;"],
  ["sem aria-describedby", "avisar && soSolo ? \"assistente-so-solo assistente-explica\" : \"assistente-explica\"", "\"assistente-explica\""]
];
MUTANTES.forEach(function (m) {
  var mutado = fonte.replace(m[1], m[2]);
  if (mutado === fonte) return falhas.push("mutante não aplicado: " + m[0]);
  var erros;
  try { erros = casos(mutado); } catch (e) { erros = [e.message]; }
  if (!erros.length) falhas.push("o teste não reprovou o mutante: " + m[0]);
});

/* ---------- 3. No navegador ---------- */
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
async function token(email) {
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  return r.json.token;
}
function lerTela() {
  var so = document.getElementById("so") || document.getElementById("assistente-so-solo");
  var secao = document.getElementById("assistente");
  var r = so.getBoundingClientRect();
  var sobre = document.getElementById("assistente-sobre");
  return {
    aberta: document.getElementById("titulo-missao").textContent,
    gi: !secao.hidden && secao.getBoundingClientRect().height > 0,
    sobre: sobre.hidden ? "" : sobre.textContent,
    frase: !so.hidden && r.height > 0 ? so.innerText : "",
    trocar: !document.getElementById("assistente-trocar").hidden,
    cor: getComputedStyle(so).color,
    corTexto: getComputedStyle(document.body).color,
    scrollWidth: document.documentElement.scrollWidth,
    larguraJanela: window.innerWidth
  };
}

var navegadorRodou = false;
var provas = { bug: "B7", decisao: "memoria/decisoes/2026-12-06-frase-grande-irmao-solo.md", frase: FRASE, prints: [] };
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
  try {
    navegador = await chromium.launch(opcoes);
    async function abrir(caminho, email, largura, escuro) {
      var tk = email ? await token(email) : null;
      var estreito = largura === 195;
      var contexto = await navegador.newContext({ viewport: { width: largura || 390, height: estreito ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: escuro ? "dark" : "light" });
      await contexto.addInitScript(function (t) {
        try {
          if (t && !sessionStorage.getItem("__ini")) {
            localStorage.setItem("nexus_v2_token", t);
            sessionStorage.setItem("__ini", "1");
          }
        } catch (e) {}
      }, tk);
      var pedidos = [];
      await contexto.route("http://localhost:3000/**", async function (route) {
        var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
        pedidos.push({ url: url, corpo: route.request().postData() });
        if (/\/api\/assistant\/mission$/.test(url)) {
          return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer: "Resposta de exemplo.", source: "openai", uses_left: 3 }) });
        }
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
      var tema = escuro ? "escuro" : "claro";
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
      await pagina.waitForTimeout(300);
      return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
    }
    async function idDe(email, titulo) {
      var r = await pedir("GET", "/api/missions", null, await token(email));
      var lista = Array.isArray(r.json) ? r.json : (r.json.missions || []);
      var m = lista.filter(function (x) { return x.title === titulo; })[0];
      return m ? String(m.id) : "";
    }

    var CASOS = [
      /* Grande Irmão do Duo (bloco A, 07/12): a aberta é Duo com par ativo,
         então a frase Solo sai e entra a linha da dupla (checar-gi-duo.js). */
      { nome: "solo-livre-mais-duo", email: "b7-livre-duo@exemplo.com", sobre: "Falando sobre: Escrever o projeto", frase: false, trocar: false, pergunta: "Escrever o projeto" },
      { nome: "duo-mais-solo-livre", email: "b7-duo-livre@exemplo.com", sobre: "Falando sobre: Escrever o projeto", frase: false, trocar: false, pergunta: "Escrever o projeto" },
      { nome: "duas-solo-uma-livre", email: "b7-duas-solo@exemplo.com", sobre: "Falando sobre: Ler dez páginas", frase: false, trocar: true, pergunta: "Ler dez páginas" },
      { nome: "duas-solo-livres", email: "hoje-todas-livres@exemplo.com", sobre: "Falando sobre: Escrever o projeto", frase: true, trocar: true, pergunta: "Escrever o projeto" },
      { nome: "so-duo", email: "b7-so-duo@exemplo.com", gi: "dupla", frase: false },
      { nome: "uma-solo-normal", email: "b7-solo@exemplo.com", sobre: "", frase: false, trocar: false, pergunta: "Ler dez páginas" }
    ];
    for (var c of CASOS) {
      var t = await abrir("hoje.html", c.email, 390, false);
      var tela = await t.pagina.evaluate(lerTela);
      quer(!t.erros.length, c.nome + ": erro de script " + t.erros.join("; "));
      if (c.gi === false) {
        quer(!tela.gi && !tela.frase, c.nome + ": o Grande Irmão ou a frase apareceu " + JSON.stringify(tela));
      } else if (c.gi === "dupla") {
        /* Só a Duo com par: o bloco abre só com a linha da dupla, sem campo. */
        var soDupla = await t.pagina.evaluate(function () {
          return { dupla: !document.getElementById("assistente-dupla").hidden, campo: !document.getElementById("assistente-form").hidden };
        });
        quer(tela.gi && !tela.frase && soDupla.dupla && !soDupla.campo, c.nome + ": esperado só a linha da dupla " + JSON.stringify([tela, soDupla]));
      } else {
        quer(tela.gi, c.nome + ": o Grande Irmão sumiu");
        quer(tela.sobre === c.sobre, c.nome + ": «Falando sobre» = " + JSON.stringify(tela.sobre));
        quer(tela.frase === (c.frase ? FRASE : ""), c.nome + ": frase = " + JSON.stringify(tela.frase));
        quer(tela.trocar === c.trocar, c.nome + ": «Trocar missão» = " + tela.trocar);
        if (c.frase) quer(tela.cor === tela.corTexto, c.nome + ": a frase não está na cor do texto (" + tela.cor + " x " + tela.corTexto + ")");
        /* O pedido vai com a missão que aparece em «Falando sobre». */
        await t.pagina.fill("#assistente-pergunta", "Como começo hoje?");
        await t.pagina.click("#assistente-enviar");
        await t.pagina.waitForTimeout(600);
        var pedido = t.pedidos.filter(function (p) { return /\/api\/assistant\/mission$/.test(p.url); }).pop();
        var corpo = pedido ? JSON.parse(pedido.corpo || "{}") : {};
        var esperado = await idDe(c.email, c.pergunta);
        quer(esperado && String(corpo.mission_id) === esperado, c.nome + ": perguntou com mission_id " + corpo.mission_id + ", esperado " + esperado + " (" + c.pergunta + ")");
      }
      provas[c.nome] = tela;
      await t.contexto.close();
    }

    /* Caso negado: sem login, nada do Grande Irmão. */
    var sl = await abrir("hoje.html", null, 390, false);
    var slTela = await sl.pagina.evaluate(function () {
      var s = document.getElementById("assistente-so-solo");
      return { url: location.pathname, frase: !!s && !s.hidden && s.getBoundingClientRect().height > 0 };
    });
    quer(!slTela.frase, "sem login: a frase apareceu");
    quer(!sl.pedidos.some(function (p) { return /\/api\/assistant\//.test(p.url); }), "sem login: pediu ao assistente");
    provas.semLogin = slTela;
    await sl.contexto.close();

    /* 200%: sem rolagem lateral; mutante sem quebra de linha tem de reprovar. */
    for (var escuro of [false, true]) {
      var e2 = await abrir("hoje.html", "hoje-todas-livres@exemplo.com", 195, escuro);
      var m2 = await e2.pagina.evaluate(lerTela);
      quer(m2.scrollWidth <= 195, "200%" + (escuro ? " escuro" : "") + ": rolagem lateral (" + m2.scrollWidth + ")");
      quer(m2.frase === FRASE, "200%" + (escuro ? " escuro" : "") + ": a frase sumiu");
      if (!escuro) {
        await e2.pagina.addStyleTag({ content: ".assistente-so-solo{white-space:nowrap!important;overflow-wrap:normal!important}" });
        quer((await e2.pagina.evaluate(lerTela)).scrollWidth > 195, "o teste não reprovou o mutante com a frase sem quebra a 200%");
      }
      await e2.contexto.close();
    }

    /* Prints (390 e 200%, claro e escuro), só com --prints. */
    if (PASTA_PRINTS) {
      fs.mkdirSync(PASTA_PRINTS, { recursive: true });
      for (var pc of CASOS) {
        for (var largura of [390, 195]) {
          for (var esc of [false, true]) {
            if (pc.nome === "duas-solo-livres") continue;
            var p = await abrir("hoje.html", pc.email, largura, esc);
            var alvo = pc.gi === false ? "#titulo-hoje" : "#assistente";
            await p.pagina.locator(alvo).scrollIntoViewIfNeeded();
            await p.pagina.evaluate(function (sel) { document.querySelector(sel).scrollIntoView({ block: "start" }); window.scrollBy(0, -12); }, alvo);
            await p.pagina.waitForTimeout(150);
            var nome = "b7-" + pc.nome + "-" + (largura === 390 ? "390" : "200pct") + "-" + (esc ? "escuro" : "claro") + ".png";
            await p.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome) });
            var prova = await p.pagina.evaluate(lerTela);
            prova.arquivo = nome;
            prova.conta = pc.email;
            prova.tema = esc ? "escuro" : "claro";
            prova.largura = largura === 390 ? "390 px" : "200% (195 px CSS)";
            prova.temaAplicado = await p.pagina.evaluate(function () { return document.documentElement.getAttribute("data-theme"); });
            provas.prints.push(prova);
            await p.contexto.close();
          }
        }
      }
      fs.writeFileSync(path.join(PASTA_PRINTS, "provas.json"), JSON.stringify(provas, null, 2) + "\n");
    }
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
  stdio: "ignore"
});
esperarMock(50).then(casosDoNavegador).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: B7 (Grande Irmão nunca escolhe a Solo em dia livre se outra tem dia; frase aprovada com Duo/Rival aberta ou sem Solo com dia; só Duo; 1 Solo normal; sem login), " + MUTANTES.length + " mutantes reprovados" +
    (navegadorRodou ? ", navegador a 390 px e 200%, claro e escuro" : ""));
});
