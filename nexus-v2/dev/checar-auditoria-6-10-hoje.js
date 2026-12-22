/* Auditoria de 06/12 (itens 6 e 10) e a tarefa do Hoje (Clara, depois do PR 82).
   1. Item 6: dia-30 usa duration_days no título e na aba («Os 7 dias chegaram
      ao fim»), sem frase nova; cache antigo sem duração fica em 30.
   2. Item 10: Ajustes > Aparência mostra a opção ligada com borda cheia e ✓
      (desenho aria-hidden); a outra fica com contorno fino e sem ✓.
   3. Hoje: com 2+ missões, abre primeiro a que tem dia hoje e ainda não foi
      registrada; sem pendente, a que tem dia hoje (já registrada); a de dia
      livre nunca fica aberta no lugar de uma com dia hoje. O Grande Irmão
      (regra do PR 82) não muda.
   Casos negados: sem login, missão de 7 dias no meio, cache sem duração,
   todas em dia livre. Mutantes (função e no navegador, servindo o arquivo
   mudado) têm de reprovar, incluindo a escolha antiga da main.
   Com --prints <pasta>, guarda os prints (390 px e 200%, claro e escuro) e
   provas.json nessa pasta.
   Rode na raiz do repositório: node nexus-v2/dev/checar-auditoria-6-10-hoje.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3181;
var PORTA_SITE = 3182;
var raiz = path.join(__dirname, "..");
var falhas = [];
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
function trecho(fonte, de, ate) {
  var i = fonte.indexOf(de);
  var f = fonte.indexOf(ate, i + 1);
  if (i === -1 || f === -1) throw new Error("trecho não achado: " + de);
  return fonte.slice(i, f);
}

/* ---------- 0. Estrutura ---------- */
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v100"') !== -1, "o cache não está em nexus-v2-v100");
var dia30Js = ler("dia-30.js");
var dia30Html = ler("dia-30.html");
var ajustesHtml = ler("ajustes.html");
var ajustesCss = ler("ajustes.css");
var hojeJs = ler("hoje.js");
/* Nenhuma frase nova: o título é o mesmo, só o número muda. */
quer((semComentarios(dia30Js).match(/chegaram ao fim/g) || []).length === 1, "dia-30.js: «chegaram ao fim» deve aparecer uma vez (no título montado)");
quer(/"Os " \+ diasDoTitulo\(duracao\) \+ " dias chegaram ao fim"/.test(dia30Js), "dia-30.js: o título não usa a duração");
quer(/"Os " \+ diasDoTitulo\(duracao\) \+ " dias — Nexus"/.test(dia30Js), "dia-30.js: a aba não usa a duração");
quer(dia30Html.indexOf(">Os 30 dias chegaram ao fim</h1>") !== -1, "dia-30.html: o título de reserva mudou (não era para ter frase nova)");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(dia30Js)) && !/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs)), "texto só por textContent");
/* Ajustes: os dois botões com o ✓ escondido do leitor de tela e o mesmo rótulo de antes. */
var botoes = ajustesHtml.match(/<button[^>]*id="btn-tema-(escuro|claro)"[^>]*>[\s\S]*?<\/button>/g) || [];
quer(botoes.length === 2, "Ajustes: os dois botões de tema");
botoes.forEach(function (b) {
  quer(/class="[^"]*\bbtn-tema\b/.test(b), "Ajustes: botão sem a classe btn-tema");
  quer(/<svg class="tema-marca"[^>]*aria-hidden="true"/.test(b), "Ajustes: o ✓ não é desenho aria-hidden");
  quer(/<span>(Escuro|Claro)<\/span>/.test(b), "Ajustes: o rótulo mudou");
});
quer(/\.btn-tema\[aria-pressed="true"\]\s*\{[^}]*border-color:\s*var\(--accent\)/.test(ajustesCss), "Ajustes: a ligada sem borda na cor de destaque");
quer(/\.btn-tema\[aria-pressed="true"\] \.tema-marca\s*\{[^}]*display:\s*block/.test(ajustesCss), "Ajustes: o ✓ não aparece na ligada");
quer(/\.tema-marca\s*\{[^}]*display:\s*none/.test(ajustesCss), "Ajustes: o ✓ aparece também na desligada");

/* ---------- 1. Funções (vm) e mutantes ---------- */
function casosDoTitulo(fonte) {
  var erros = [];
  var caixa = {};
  vm.runInNewContext(trecho(fonte, "function diasDoTitulo(", "function textoDoFato("), caixa);
  [[7, "Os 7 dias chegaram ao fim", "Os 7 dias — Nexus"], [14, "Os 14 dias chegaram ao fim", "Os 14 dias — Nexus"],
    [30, "Os 30 dias chegaram ao fim", "Os 30 dias — Nexus"], [66, "Os 66 dias chegaram ao fim", "Os 66 dias — Nexus"],
    /* Caso negado: cache antigo sem duração (ou lixo) fica no padrão de 30, nunca «undefined». */
    [undefined, "Os 30 dias chegaram ao fim", "Os 30 dias — Nexus"], ["x", "Os 30 dias chegaram ao fim", "Os 30 dias — Nexus"], [0, "Os 30 dias chegaram ao fim", "Os 30 dias — Nexus"]
  ].forEach(function (c) {
    var t = caixa.textoDoTitulo(c[0]);
    var a = caixa.textoDaAba(c[0]);
    if (t !== c[1]) erros.push("título com " + c[0] + ": «" + t + "»");
    if (a !== c[2]) erros.push("aba com " + c[0] + ": «" + a + "»");
  });
  return erros;
}
try { casosDoTitulo(dia30Js).forEach(function (e) { falhas.push("dia-30: " + e); }); } catch (e) { falhas.push("dia-30: " + e.message); }
[
  ["título fixo em 30", 'return "Os " + diasDoTitulo(duracao) + " dias chegaram ao fim";', 'return "Os 30 dias chegaram ao fim";'],
  ["sem o padrão para cache velho", 'return isFinite(n) && n >= 1 ? String(Math.floor(n)) : "30";', "return String(duracao);"]
].forEach(function (m) {
  var mutado = dia30Js.replace(m[1], m[2]);
  if (mutado === dia30Js) return falhas.push("mutante não aplicado: " + m[0]);
  var erros;
  try { erros = casosDoTitulo(mutado); } catch (e) { erros = [e.message]; }
  if (!erros.length) falhas.push("o teste não reprovou o mutante: " + m[0]);
});

function m(id, titulo, extra) {
  return Object.assign({ id: id, titulo: titulo, diaLivre: false, hojeFeito: false }, extra || {});
}
var LIVRE = m(1, "Livre", { diaLivre: true });
var PENDENTE = m(2, "Pendente");
var PENDENTE_2 = m(3, "Pendente 2");
var FEITA = m(4, "Feita", { hojeFeito: true });
var FEITA_2 = m(5, "Feita 2", { hojeFeito: true });
var LIVRE_2 = m(6, "Livre 2", { diaLivre: true });
var LIVRE_REGISTRADA = m(7, "Livre registrada", { diaLivre: true, hojeFeito: true });
function casosDoHoje(fonte) {
  var erros = [];
  var caixa = {};
  vm.runInNewContext(trecho(fonte, "function pendente(", "function textoDaContagem("), caixa);
  function confere(nome, lista, esperado) {
    var r = caixa.escolherAberta(lista);
    if (!r || r.titulo !== esperado) erros.push(nome + ": abriu «" + (r && r.titulo) + "», esperado «" + esperado + "»");
  }
  confere("livre + pendente", [LIVRE, PENDENTE], "Pendente");
  confere("pendente + livre", [PENDENTE, LIVRE], "Pendente");
  confere("2 pendentes (fica a 1.ª)", [PENDENTE, PENDENTE_2], "Pendente");
  confere("feita + pendente", [FEITA, PENDENTE], "Pendente");
  confere("livre + feita + feita (todas registradas)", [LIVRE, FEITA, FEITA_2], "Feita");
  confere("livre + feita", [LIVRE, FEITA], "Feita");
  confere("livre + livre registrada", [LIVRE, LIVRE_REGISTRADA], "Livre registrada");
  /* Casos negados: todas livres, fica a 1.ª; uma missão só, ela mesma. */
  confere("todas livres", [LIVRE, LIVRE_2], "Livre");
  confere("uma só livre", [LIVRE], "Livre");
  confere("uma só feita", [FEITA], "Feita");
  return erros;
}
try { casosDoHoje(hojeJs).forEach(function (e) { falhas.push("Hoje: " + e); }); } catch (e) { falhas.push("Hoje: " + e.message); }
var ESCOLHA_DA_MAIN = "  return modelos.filter(pendente)[0] || modelos[0];";
var MUTANTES_HOJE = [
  ["escolha da main (pendente ou a 1.ª)", "  return modelos.filter(pendente)[0] || modelos.filter(temDiaHoje)[0] || modelos[0];", ESCOLHA_DA_MAIN],
  ["registrada antes da pendente", "  return modelos.filter(pendente)[0] || modelos.filter(temDiaHoje)[0] || modelos[0];", "  return modelos.filter(temDiaHoje)[0] || modelos[0];"],
  ["livre registrada conta como livre", "  return modelo.diaLivre !== true || modelo.hojeFeito === true;", "  return modelo.diaLivre !== true;"]
];
MUTANTES_HOJE.forEach(function (mt) {
  var mutado = hojeJs.replace(mt[1], mt[2]);
  if (mutado === hojeJs) return falhas.push("mutante não aplicado: " + mt[0]);
  var erros;
  try { erros = casosDoHoje(mutado); } catch (e) { erros = [e.message]; }
  if (!erros.length) falhas.push("o teste não reprovou o mutante: " + mt[0]);
});
quer(hojeJs.indexOf("  var aberta = escolherAberta(doDia);") !== -1, "Hoje: carregar() não usa escolherAberta");

/* ---------- 2. No navegador ---------- */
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
/* Mutante no navegador: o servidor de teste troca um trecho do arquivo servido. */
var mutacao = null;
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    if (caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      if (mutacao && caminho === "/nexus-v2/" + mutacao.arquivo) {
        var texto = dados.toString("utf8");
        var novo = texto.replace(mutacao.de, mutacao.para);
        if (novo === texto) falhas.push("mutante do navegador não aplicado: " + mutacao.nome);
        dados = Buffer.from(novo, "utf8");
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

function lerDia30() {
  var h = document.getElementById("titulo");
  var vista = document.getElementById("vista-fim");
  return {
    url: location.pathname,
    titulo: vista && !vista.hidden ? h.textContent : "",
    aba: document.title,
    fato: document.getElementById("fato") ? document.getElementById("fato").textContent : "",
    scrollWidth: document.documentElement.scrollWidth
  };
}
function lerAjustes() {
  function lum(cor) {
    var p = (cor.match(/[\d.]+/g) || []).slice(0, 3).map(function (v) {
      var c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  }
  function contraste(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  var amostra = document.createElement("span");
  amostra.style.color = "var(--accent)";
  document.body.appendChild(amostra);
  var destaque = getComputedStyle(amostra).color;
  amostra.remove();
  function botao(id) {
    var b = document.getElementById(id);
    var s = getComputedStyle(b);
    var marca = b.querySelector(".tema-marca");
    var r = marca ? marca.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      pressionado: b.getAttribute("aria-pressed"),
      rotulo: b.innerText.trim(),
      marca: !!marca && getComputedStyle(marca).display !== "none" && r.width > 0 && r.height > 0,
      marcaEscondidaDoLeitor: !!marca && marca.getAttribute("aria-hidden") === "true",
      bordaNoDestaque: s.borderTopColor === destaque,
      bordaCheia: s.borderTopColor === destaque && s.boxShadow.indexOf(destaque) !== -1,
      sombra: s.boxShadow,
      contrasteTexto: Math.round(contraste(s.color, s.backgroundColor) * 100) / 100,
      altura: Math.round(b.getBoundingClientRect().height),
      /* O ✓ e o rótulo ficam dentro da borda (a 200% o ✓ chegou a sair). */
      dentro: (function () {
        var caixa = b.getBoundingClientRect();
        var texto = b.querySelector("span") ? b.querySelector("span").getBoundingClientRect() : caixa;
        var partes = [texto].concat(marca && r.width > 0 ? [r] : []);
        return partes.every(function (q) { return q.left >= caixa.left && q.right <= caixa.right && q.top >= caixa.top && q.bottom <= caixa.bottom; });
      })()
    };
  }
  return {
    url: location.pathname,
    tema: document.documentElement.getAttribute("data-theme"),
    escuro: botao("btn-tema-escuro"),
    claro: botao("btn-tema-claro"),
    scrollWidth: document.documentElement.scrollWidth
  };
}
function lerHoje() {
  var linhas = Array.prototype.map.call(document.querySelectorAll("#outras-missoes .linha-outra"), function (li) {
    var nome = li.querySelector(".linha-outra-nome");
    var estado = li.querySelector(".linha-outra-estado");
    return { nome: nome ? nome.textContent : "", estado: estado ? estado.textContent : "", botao: !!li.querySelector(".btn-registrar-linha") };
  });
  var sobre = document.getElementById("assistente-sobre");
  var so = document.getElementById("assistente-so-solo");
  return {
    url: location.pathname,
    aberta: document.getElementById("titulo-missao").textContent,
    linhas: linhas,
    contagem: document.getElementById("contagem-missoes").hidden ? "" : document.getElementById("contagem-missoes").textContent,
    sobre: sobre && !sobre.hidden ? sobre.textContent : "",
    frase: !!so && !so.hidden && so.getBoundingClientRect().height > 0,
    scrollWidth: document.documentElement.scrollWidth
  };
}

var navegadorRodou = false;
var provas = { tarefa: "auditoria 06/12 itens 6 e 10 + Hoje (Clara, visual/prints-b7/clara.md)", dia30: {}, ajustes: {}, hoje: {}, negados: {}, mutantesNavegador: {}, prints: [] };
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
    async function abrir(caminho, email, largura, escuro, contextoAntigo) {
      var tk = email ? await token(email) : null;
      var estreito = largura === 195;
      var contexto = contextoAntigo || await navegador.newContext({ viewport: { width: largura || 390, height: estreito ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: escuro ? "dark" : "light" });
      if (!contextoAntigo) {
        await contexto.addInitScript(function (t) {
          try {
            if (t && !sessionStorage.getItem("__ini")) {
              localStorage.setItem("nexus_v2_token", t);
              /* Comunidade fora do beta (abas.js): esta checagem testa as telas da comunidade, que continuam no código; a chave de localhost liga de novo. */
              localStorage.setItem("nexus_v2_dev_comunidade", "1");
              sessionStorage.setItem("__ini", "1");
            }
          } catch (e) {}
        }, tk);
        await contexto.route("http://localhost:3000/**", async function (route) {
          var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
          try {
            var resposta = await route.fetch({ url: url });
            await route.fulfill({ response: resposta });
          } catch (e) {
            await route.abort();
          }
        });
      }
      var pagina = await contexto.newPage();
      var erros = [];
      pagina.on("pageerror", function (e) { erros.push(e.message); });
      var tema = escuro ? "escuro" : "claro";
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
      await pagina.waitForTimeout(300);
      return { pagina: pagina, contexto: contexto, erros: erros };
    }

    /* --- Item 6: dia-30 --- */
    var FIM = [
      { conta: "fim-7@exemplo.com", titulo: "Os 7 dias chegaram ao fim", aba: "Os 7 dias — Nexus", fato: "Você registrou 6 de 7 dias." },
      { conta: "fim-14@exemplo.com", titulo: "Os 14 dias chegaram ao fim", aba: "Os 14 dias — Nexus", fato: "Você registrou 14 de 14 dias." },
      { conta: "fim-30@exemplo.com", titulo: "Os 30 dias chegaram ao fim", aba: "Os 30 dias — Nexus", fato: "Você registrou 30 de 30 dias." }
    ];
    for (var f of FIM) {
      var d = await abrir("dia-30.html", f.conta, 390, false);
      var dt = await d.pagina.evaluate(lerDia30);
      quer(!d.erros.length, f.conta + ": erro de script " + d.erros.join("; "));
      quer(dt.titulo === f.titulo, f.conta + ": título «" + dt.titulo + "»");
      quer(dt.aba === f.aba, f.conta + ": aba «" + dt.aba + "»");
      quer(dt.fato === f.fato, f.conta + ": fato «" + dt.fato + "»");
      provas.dia30[f.conta] = dt;
      if (f.conta === "fim-7@exemplo.com") {
        /* Sem internet, pelo cache desta visita: continua 7. */
        var off = await abrir("dia-30.html?rede=off", null, 390, false, d.contexto);
        var ot = await off.pagina.evaluate(lerDia30);
        quer(ot.titulo === f.titulo && ot.aba === f.aba, "sem internet: título do cache «" + ot.titulo + "» / «" + ot.aba + "»");
        provas.dia30.semInternet = ot;
      }
      await d.contexto.close();
    }
    /* Caso negado: missão de 7 dias no meio não abre o fim. */
    var meio = await abrir("dia-30.html", "meio-7@exemplo.com", 390, false);
    await meio.pagina.waitForURL(/hoje\.html/, { timeout: 8000 }).catch(function () {});
    quer(/hoje\.html/.test(meio.pagina.url()), "caso negado: missão de 7 dias no Dia 5 abriu o fim (" + meio.pagina.url() + ")");
    provas.negados.meio7 = meio.pagina.url().replace(/^https?:\/\/[^/]+/, "");
    await meio.contexto.close();
    /* Mutante no navegador: sem a linha que põe o título, a de 7 dias diria 30. */
    mutacao = { nome: "dia-30 sem pôr o título", arquivo: "dia-30.js", de: '  document.getElementById("titulo").textContent = textoDoTitulo(modelo.duracao);\n', para: "" };
    var dm = await abrir("dia-30.html", "fim-7@exemplo.com", 390, false);
    var dmt = await dm.pagina.evaluate(lerDia30);
    quer(dmt.titulo !== "Os 7 dias chegaram ao fim", "o teste não reprovou o mutante (navegador): " + mutacao.nome);
    provas.mutantesNavegador.dia30 = dmt.titulo;
    mutacao = null;
    await dm.contexto.close();

    /* --- Item 10: Ajustes > Aparência --- */
    function errosDeAjustes(nome, a, ligado) {
      var erros = [];
      function q(ok, msg) { if (!ok) erros.push(msg); }
      var desligado = ligado === "escuro" ? "claro" : "escuro";
      q(a[ligado].pressionado === "true" && a[desligado].pressionado === "false", nome + ": aria-pressed errado " + JSON.stringify([a.escuro.pressionado, a.claro.pressionado]));
      q(a[ligado].marca && !a[desligado].marca, nome + ": o ✓ não está só na ligada");
      q(a[ligado].bordaCheia && !a[desligado].bordaNoDestaque && a[desligado].sombra === "none", nome + ": a borda cheia não está só na ligada");
      q(a.escuro.rotulo === "Escuro" && a.claro.rotulo === "Claro", nome + ": rótulos «" + a.escuro.rotulo + "» / «" + a.claro.rotulo + "»");
      q(a.escuro.marcaEscondidaDoLeitor && a.claro.marcaEscondidaDoLeitor, nome + ": o ✓ não está escondido do leitor de tela");
      q(a[ligado].contrasteTexto >= 4.5 && a[desligado].contrasteTexto >= 4.5, nome + ": contraste do texto abaixo de 4.5 (" + a[ligado].contrasteTexto + " / " + a[desligado].contrasteTexto + ")");
      q(a.escuro.altura === a.claro.altura, nome + ": os botões mudaram de altura (" + a.escuro.altura + " x " + a.claro.altura + ")");
      q(a.escuro.dentro && a.claro.dentro, nome + ": o ✓ ou o rótulo sai da borda do botão");
      return erros;
    }
    function confereAjustes(nome, a, ligado) {
      errosDeAjustes(nome, a, ligado).forEach(function (e) { falhas.push(e); });
    }
    var aj = await abrir("ajustes.html", "com-missao@exemplo.com", 390, false);
    var ajc = await aj.pagina.evaluate(lerAjustes);
    quer(!aj.erros.length, "Ajustes: erro de script " + aj.erros.join("; "));
    confereAjustes("Ajustes claro", ajc, "claro");
    provas.ajustes.claro = ajc;
    /* Tocar em «Escuro»: a página recarrega e a ligada passa a ser Escuro. */
    await Promise.all([aj.pagina.waitForNavigation({ waitUntil: "networkidle" }), aj.pagina.click("#btn-tema-escuro")]);
    await aj.pagina.waitForTimeout(200);
    var aje = await aj.pagina.evaluate(lerAjustes);
    quer(aje.tema === "dark", "Ajustes: tocar em Escuro não ligou o escuro");
    confereAjustes("Ajustes depois de tocar em Escuro", aje, "escuro");
    provas.ajustes.depoisDeTocarEscuro = aje;
    await aj.contexto.close();
    /* Mutantes no navegador: sem o ✓ e sem a borda cheia têm de reprovar. */
    for (var mt of [
      { nome: "ligada sem ✓", de: '.btn-tema[aria-pressed="true"] .tema-marca {\n  display: block;\n}', para: "" },
      { nome: "ligada sem borda cheia", de: "  border-color: var(--accent);\n  box-shadow: inset 0 0 0 1px var(--accent);\n", para: "" }
    ]) {
      mutacao = { nome: mt.nome, arquivo: "ajustes.css", de: mt.de, para: mt.para };
      var am = await abrir("ajustes.html", "com-missao@exemplo.com", 390, true);
      var amt = await am.pagina.evaluate(lerAjustes);
      quer(errosDeAjustes("mutante", amt, "escuro").length > 0, "o teste não reprovou o mutante (navegador): " + mt.nome);
      provas.mutantesNavegador[mt.nome] = "reprovado";
      mutacao = null;
      await am.contexto.close();
    }

    /* --- Hoje com 2+ missões --- */
    var HOJE = [
      { nome: "livre-mais-pendente", conta: "hoje-livre-pendente@exemplo.com", aberta: "Ler dez páginas", linhas: [["Escrever o projeto", "Dia livre."]] },
      { nome: "duas-pendentes", conta: "duas@exemplo.com", aberta: "Ler dez páginas", linhas: [["Caminhar depois do almoço", ""]] },
      { nome: "todas-registradas", conta: "hoje-todas-registradas@exemplo.com", aberta: "Ler dez páginas", linhas: [["Escrever o projeto", "Dia livre."], ["Caminhar depois do almoço", "Registrado."]], contagem: "Tudo registrado hoje." },
      { nome: "todas-livres", conta: "hoje-todas-livres@exemplo.com", aberta: "Escrever o projeto", linhas: [["Arrumar a mesa", "Dia livre."]] },
      /* PR 82: a regra do Grande Irmão continua a mesma. Grande Irmão do Duo
         (bloco A, 07/12): com a aberta em Duo com par ativo, a frase Solo sai
         (entra a linha da dupla, conferida em checar-gi-duo.js). */
      { nome: "b7-duas-solo", conta: "b7-duas-solo@exemplo.com", aberta: "Ler dez páginas", sobre: "Falando sobre: Ler dez páginas", frase: false },
      { nome: "b7-livre-duo", conta: "b7-livre-duo@exemplo.com", aberta: "Ler vinte páginas", sobre: "Falando sobre: Escrever o projeto", frase: false },
      { nome: "b7-duo-livre", conta: "b7-duo-livre@exemplo.com", aberta: "Ler vinte páginas", sobre: "Falando sobre: Escrever o projeto", frase: false }
    ];
    for (var h of HOJE) {
      var hp = await abrir("hoje.html", h.conta, 390, false);
      var ht = await hp.pagina.evaluate(lerHoje);
      quer(!hp.erros.length, h.nome + ": erro de script " + hp.erros.join("; "));
      quer(ht.aberta === h.aberta, h.nome + ": aberta «" + ht.aberta + "», esperado «" + h.aberta + "»");
      if (h.linhas) {
        var achadas = ht.linhas.map(function (l) { return [l.nome, l.estado]; });
        quer(JSON.stringify(achadas) === JSON.stringify(h.linhas), h.nome + ": linhas " + JSON.stringify(achadas));
      }
      if (h.contagem) quer(ht.contagem === h.contagem, h.nome + ": contagem «" + ht.contagem + "»");
      if (h.sobre !== undefined) {
        quer(ht.sobre === h.sobre, h.nome + ": «Falando sobre» = «" + ht.sobre + "»");
        quer(ht.frase === h.frase, h.nome + ": frase do Solo = " + ht.frase);
      }
      provas.hoje[h.nome] = ht;
      if (h.nome === "todas-registradas") {
        /* Sem internet: abre a mesma, pelo cache. */
        var hoff = await abrir("hoje.html?rede=off", null, 390, false, hp.contexto);
        var hot = await hoff.pagina.evaluate(lerHoje);
        quer(hot.aberta === h.aberta, "sem internet: aberta «" + hot.aberta + "»");
        provas.hoje.semInternet = hot;
      }
      await hp.contexto.close();
    }
    /* Mutante no navegador: a escolha da main abre a de dia livre. */
    mutacao = { nome: "Hoje com a escolha da main", arquivo: "hoje.js", de: "  return modelos.filter(pendente)[0] || modelos.filter(temDiaHoje)[0] || modelos[0];", para: ESCOLHA_DA_MAIN };
    var hm = await abrir("hoje.html", "hoje-todas-registradas@exemplo.com", 390, false);
    var hmt = await hm.pagina.evaluate(lerHoje);
    quer(hmt.aberta !== "Ler dez páginas", "o teste não reprovou o mutante (navegador): " + mutacao.nome);
    provas.mutantesNavegador.hoje = hmt.aberta;
    mutacao = null;
    await hm.contexto.close();

    /* --- Casos negados: sem login, nenhuma das três telas abre. --- */
    for (var tela of ["dia-30.html", "ajustes.html", "hoje.html"]) {
      var sl = await abrir(tela, null, 390, false);
      var url = sl.pagina.url().replace(/^https?:\/\/[^/]+/, "");
      quer(url.indexOf(tela) === -1, "sem login: " + tela + " abriu (" + url + ")");
      provas.negados["semLogin-" + tela] = url;
      await sl.contexto.close();
    }

    /* --- 200%: sem rolagem lateral, claro e escuro. --- */
    for (var esc of [false, true]) {
      for (var alvo of [["dia-30.html", "fim-7@exemplo.com"], ["ajustes.html", "com-missao@exemplo.com"], ["hoje.html", "hoje-todas-registradas@exemplo.com"]]) {
        var z = await abrir(alvo[0], alvo[1], 195, esc);
        var sw = await z.pagina.evaluate(function () { return document.documentElement.scrollWidth; });
        quer(sw <= 195, "200% " + alvo[0] + (esc ? " escuro" : " claro") + ": rolagem lateral (" + sw + ")");
        if (alvo[0] === "ajustes.html") {
          confereAjustes("Ajustes 200%" + (esc ? " escuro" : " claro"), await z.pagina.evaluate(lerAjustes), esc ? "escuro" : "claro");
          if (!esc) {
            /* Mutante: sem o fit-content, o ✓ sai da borda a 200%. */
            await z.pagina.addStyleTag({ content: ".tema-botoes .btn-tema{min-width:var(--target)!important}" });
            await z.pagina.evaluate(function () { document.getElementById("btn-tema-claro").setAttribute("aria-pressed", "true"); });
            var zm = await z.pagina.evaluate(lerAjustes);
            quer(!zm.claro.dentro, "o teste não reprovou o mutante (200%): ✓ fora da borda sem o fit-content");
          }
        }
        await z.contexto.close();
      }
    }

    /* --- Prints (390 e 200%, claro e escuro), só com --prints. --- */
    if (PASTA_PRINTS) {
      fs.mkdirSync(PASTA_PRINTS, { recursive: true });
      var PRINTS = [
        { nome: "dia30-7-dias", tela: "dia-30.html", conta: "fim-7@exemplo.com", alvo: "#titulo", ler: lerDia30 },
        { nome: "dia30-14-dias", tela: "dia-30.html", conta: "fim-14@exemplo.com", alvo: "#titulo", ler: lerDia30 },
        { nome: "ajustes-aparencia", tela: "ajustes.html", conta: "com-missao@exemplo.com", alvo: "#titulo-tema", ler: lerAjustes },
        { nome: "hoje-livre-mais-pendente", tela: "hoje.html", conta: "hoje-livre-pendente@exemplo.com", alvo: "#titulo-missao", ler: lerHoje },
        { nome: "hoje-duas-pendentes", tela: "hoje.html", conta: "duas@exemplo.com", alvo: "#titulo-missao", ler: lerHoje },
        { nome: "hoje-todas-registradas", tela: "hoje.html", conta: "hoje-todas-registradas@exemplo.com", alvo: "#titulo-missao", ler: lerHoje },
        { nome: "hoje-b7-duas-solo", tela: "hoje.html", conta: "b7-duas-solo@exemplo.com", alvo: "#titulo-missao", ler: lerHoje }
      ];
      for (var pc of PRINTS) {
        for (var largura of [390, 195]) {
          for (var e of [false, true]) {
            var p = await abrir(pc.tela, pc.conta, largura, e);
            await p.pagina.evaluate(function (sel) { var el = document.querySelector(sel); if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -16); } }, pc.alvo);
            await p.pagina.waitForTimeout(150);
            var arquivo = pc.nome + "-" + (largura === 390 ? "390" : "200pct") + "-" + (e ? "escuro" : "claro") + ".png";
            await p.pagina.screenshot({ path: path.join(PASTA_PRINTS, arquivo) });
            var prova = await p.pagina.evaluate(pc.ler);
            prova.arquivo = arquivo;
            prova.conta = pc.conta;
            prova.tema = e ? "escuro" : "claro";
            prova.largura = largura === 390 ? "390 px" : "200% (195 px CSS)";
            prova.temaAplicado = await p.pagina.evaluate(function () { return document.documentElement.getAttribute("data-theme"); });
            quer(prova.scrollWidth <= largura, arquivo + ": rolagem lateral (" + prova.scrollWidth + ")");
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
  console.log("ok: auditoria 06/12 item 6 (título com a duração: 7, 14, 30, sem internet, cache velho), item 10 (Aparência com borda cheia e ✓ só na ligada) e Hoje (abre a missão com dia hoje e pendente; nunca a de dia livre no lugar de uma com dia), casos negados e mutantes reprovados" +
    (navegadorRodou ? ", navegador a 390 px e 200%, claro e escuro" : ""));
});
