/* Confere o pacote 2 da auditoria de 30/11 (telas, itens 1 a 13).
   1. Textos aprovados pelo Isaac em 01/12 (e as frases velhas fora da tela).
   2. No navegador, a 200% (195 px de CSS): sem rolagem lateral na Maratona,
      no Meus dados, no cadastro e nas outras telas mexidas; palavras inteiras;
      números de crise numa linha; abas e campos com 44 px ou mais.
   3. Casos negados: sem login não abre Minhas missões; o compartilhar sem
      cópia possível ainda avisa o erro; mutantes de CSS reprovam.
   O navegador é opcional (Playwright). Sem ele, só a parte 1 roda.
   Rode na raiz do repositório: node nexus-v2/dev/checar-auditoria-telas-2.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;
var PORTA = 3121;
var PORTA_SITE = 3122;
var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'\\])\/\/.*$/gm, "$1");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Textos e estrutura ---------- */
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v101"') !== -1, "o cache não está em nexus-v2-v101");

var hoje = ler("hoje.html");
var assistente = semComentarios(ler("assistente.js"));
quer(/<h2 class="assistente-titulo" id="assistente-titulo">Grande Irmão<\/h2>/.test(hoje), "item 1: o título da conversa não é «Grande Irmão»");
quer(hoje.indexOf('placeholder="Pergunte sobre a sua missão de hoje."') !== -1, "item 1: falta o placeholder aprovado");
quer(hoje.indexOf(">Restam 4 respostas hoje.</p>") !== -1 && assistente.indexOf('"Restam 4 respostas hoje."') !== -1, "item 1: falta «Restam 4 respostas hoje.»");
quer(hoje.indexOf("Você tem 4 respostas hoje.") === -1 && assistente.indexOf("Você tem 4 respostas hoje.") === -1, "item 1: a frase velha «Você tem 4 respostas hoje.» voltou");
var iForm = hoje.indexOf('id="assistente-form"');
var iFimForm = hoje.indexOf("</form>", iForm);
var iLimite = hoje.indexOf('id="assistente-limite"');
quer(iForm !== -1 && iLimite > iFimForm, "item 1: o contador não está abaixo do campo");
quer(/class="btn btn-secundario assistente-enviar" id="assistente-enviar"/.test(hoje), "item 9: «Enviar» do assistente deixou de ser contorno");

var merito = ler("merito.html") + ler("comunidade-textos.js");
quer(assistente.indexOf('restaUma: "Resta 1 resposta hoje."') !== -1 && assistente.indexOf('restam: "Restam {n} respostas hoje."') !== -1, "item 1: o contador não usa «Resta 1» e «Restam {n}» (aprovados em 01/12)");
quer(assistente.indexOf("Você tem 1 resposta hoje.") === -1, "item 1: a frase velha «Você tem 1 resposta hoje.» voltou");
quer(ler("index.html").indexOf('<p id="cadastro-senha-dica" class="dica">Pelo menos 6 letras ou números.</p>') !== -1, "item 11: a dica do cadastro não diz «Pelo menos 6 letras ou números.»");
quer(semComentarios(ler("comunidade-textos.js")).indexOf('nomeFalta: "Dê um nome à comunidade, com até 40 letras."') !== -1, "item 11: o nome da comunidade ainda fala em «caracteres»");
quer(semComentarios(ler("criar-comunidade.js")).indexOf('resultado.erro.replace("40 caracteres", "40 letras")') !== -1, "item 11: o erro do servidor no nome da comunidade mostra «caracteres»");
/* Privacidade e Termos não mudam neste pacote (decisão de 01/12). */
quer(ler("privacidade.html").indexOf("até 280 caracteres") !== -1, "Privacidade mudou: não era para mexer");
quer(merito.indexOf("Pontos de esforço e moedas") === -1 && merito.indexOf("pontosEMoedas") === -1, "item 4: a linha «Pontos de esforço e moedas» voltou");

var crise = ler("crise.html");
var criseCss = ler("crise.css");
quer(/\.btn-ligar span \{[^}]*white-space: nowrap;/.test(criseCss), "item 6: o número de crise pode partir (falta white-space: nowrap)");
/* Item 6 é só visual: os contatos continuam os mesmos. */
["tel:112", "tel:1411", "tel:+351808242424", "tel:+351213544545", "tel:+351912802669", "tel:+351963524660", "tel:192", "tel:188"].forEach(function (tel) {
  quer(crise.indexOf('href="' + tel + '"') !== -1, "item 6: o contato " + tel + " sumiu da tela de crise");
});

var dia30 = ler("dia-30.html");
quer(/<a class="btn btn-secundario" id="link-comunidades" href="comunidades.html">Ver as comunidades<\/a>/.test(dia30), "item 8: falta «Ver as comunidades» no Dia 30");
quer(/<a class="btn btn-secundario" id="link-outra-missao" href="onboarding.html">Começar outra missão<\/a>/.test(dia30), "item 8: falta «Começar outra missão» no Dia 30");

var comunidades = semComentarios(ler("comunidades.js"));
quer(comunidades.indexOf("comunidade.icon") === -1 && comunidades.indexOf("comunidade-icone") === -1, "item 10: a lista ainda desenha o emoji do servidor");

var missao = semComentarios(ler("missao.js"));
quer(missao.indexOf('partes.join(", ")') !== -1 && missao.indexOf('partes.join(" · ")') === -1, "item 11: a contagem da Missão ainda usa «·»");
var login = semComentarios(ler("login.js"));
quer((login.match(/"A senha precisa ter pelo menos 6 letras ou números\."/g) || []).length === 4, "item 11: a frase da senha não está nos 4 lugares");
quer(login.indexOf("A senha precisa ter pelo menos 6 caracteres.") === -1, "item 11: a frase velha da senha voltou");
/* «280 letras» em tudo o que se lê; «caracteres» só na frase do servidor (para reconhecer). */
["checkin.js", "dia-dificil.js", "nota-limite.js", "chat-textos.js", "contexto.js", "comunidade.js"].forEach(function (nome) {
  var t = semComentarios(ler(nome));
  var visiveis = t.split("\n").filter(function (l) {
    return /280 caracteres/.test(l) && !/MSG_SERVIDOR =|replace\("280 caracteres"/.test(l) && !/^\s*"A mensagem passou de 280 caracteres\. Encurte/.test(l);
  });
  quer(visiveis.length === 0, "item 11: " + nome + " ainda mostra «280 caracteres»: " + visiveis.join(" | ").trim().slice(0, 120));
});
quer(semComentarios(ler("nota-limite.js")).indexOf('"Chegou ao limite de 280 letras."') !== -1, "item 11: o aviso do leitor de tela não diz «280 letras»");
quer(semComentarios(ler("comunidade.js")).indexOf("NexusNota.MSG_SERVIDOR)") === -1, "item 11: a comunidade mostra a frase do servidor com «caracteres»");

var minhas = ler("minhas-missoes.html");
var minhasJs = semComentarios(ler("minhas-missoes.js"));
quer(minhas.indexOf('<nav class="abas" id="abas"') !== -1 && minhas.indexOf('href="abas.css"') !== -1 && minhasJs.indexOf('NexusAbas.montar("missao")') !== -1, "item 12: Minhas missões sem barra de abas");
quer(minhasJs.indexOf("seta()") !== -1, "item 12: as linhas de Minhas missões sem seta");

var comunidadeJs = semComentarios(ler("comunidade.js"));
quer(ler("comunidade-textos.js").indexOf('linkCopiado: "Link copiado."') !== -1, "item 13: falta «Link copiado.»");

/* Só textContent nos arquivos mexidos. */
["assistente.js", "dia-30.js", "comunidades.js", "minhas-missoes.js", "missao.js", "comunidade.js", "chat-textos.js", "contexto.js", "nota-limite.js"].forEach(function (nome) {
  quer(!/\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=/.test(semComentarios(ler(nome))), nome + ": usa innerHTML");
});

/* ---------- 2 e 3. No navegador ---------- */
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
    var arquivo = path.join(raiz, "..", caminho);
    fs.readFile(arquivo, function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(arquivo)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) {
    servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); });
  });
}

function pedir(metodo, caminho, corpo) {
  return new Promise(function (resolve, reject) {
    var dados = corpo ? JSON.stringify(corpo) : "";
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) } }, function (res) {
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

/* Medidas que valem em qualquer tela. */
function medirTela() {
  var d = document.documentElement;
  return { scrollWidth: d.scrollWidth, clientWidth: d.clientWidth };
}

var navegadorRodou = false;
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

    async function abrir(caminho, email, largura, extra) {
      var token = null;
      if (email) {
        var login = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
        token = login.json.token;
        if (!token) throw new Error("login de " + email + " não deu token");
      }
      var contexto = await navegador.newContext({ viewport: { width: largura, height: largura === 195 ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block" });
      await contexto.addInitScript(function (dados) {
        try {
          if (dados.semShare) Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true });
          if (dados.token && !sessionStorage.getItem("__ini")) {
            localStorage.setItem("nexus_v2_token", dados.token);
            /* Comunidade fora do beta (abas.js): esta checagem testa as telas da comunidade, que continuam no código; a chave de localhost liga de novo. */
            localStorage.setItem("nexus_v2_dev_comunidade", "1");
            sessionStorage.setItem("__ini", "1");
          }
        } catch (e) {}
      }, { token: token, semShare: !!(extra && extra.semShare) });
      await contexto.route("http://localhost:3000/**", async function (route) {
        var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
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
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho, { waitUntil: "networkidle" });
      await pagina.waitForTimeout(400);
      return { pagina: pagina, contexto: contexto, erros: erros };
    }

    async function semRolagem(nome, caminho, email, mutante) {
      var t = await abrir(caminho, email, 195);
      var m = await t.pagina.evaluate(medirTela);
      quer(m.scrollWidth <= 195, nome + " a 200%: rolagem lateral (" + m.scrollWidth + " px em 195)");
      quer(!t.erros.length, nome + ": erro de script " + t.erros.join("; "));
      if (mutante) {
        await t.pagina.addStyleTag({ content: mutante });
        await t.pagina.waitForTimeout(50);
        var mm = await t.pagina.evaluate(medirTela);
        quer(mm.scrollWidth > 195, nome + ": o teste não reprovou o mutante sem a regra estreita");
      }
      await t.contexto.close();
    }

    /* Item 3: Maratona, criar. Mutante: os dois campos e os botões lado a lado de novo. */
    await semRolagem("Maratona criar", "maratona.html?c=estudos&criar=1", "solo@exemplo.com",
      ".formulario-maratona .dupla{grid-template-columns:repeat(2,minmax(min-content,1fr))!important}.formulario-maratona .botoes{flex-direction:row!important}.formulario-maratona .botoes .btn{flex:0 0 auto!important;width:auto!important;min-width:max-content!important}");
    /* Telas mexidas: nenhuma rolagem lateral a 200%. */
    await semRolagem("Meus dados", "meus-dados.html", "solo@exemplo.com");
    await semRolagem("Cadastro", "index.html#criar-conta", null);
    await semRolagem("Crise", "crise.html", null);
    await semRolagem("Hoje com o Grande Irmão", "hoje.html?cenario=assistente", "nao-registrado@exemplo.com");
    await semRolagem("Dia 30", "dia-30.html", "fim-30@exemplo.com");
    await semRolagem("Minhas missões", "minhas-missoes.html?cenario=missoes-varias", "com-missao@exemplo.com");
    await semRolagem("Comunidades", "comunidades.html", "solo@exemplo.com");
    await semRolagem("Mérito", "merito.html?c=estudos", "solo@exemplo.com");

    /* Item 2: Meus dados, nenhuma palavra do rótulo mais larga que o rótulo. */
    var palavrasCabem = function () {
      return Array.from(document.querySelectorAll(".interruptor-rotulo")).map(function (rotulo) {
        var largura = rotulo.getBoundingClientRect().width;
        var cs = getComputedStyle(rotulo);
        var maior = 0;
        rotulo.textContent.split(/\s+/).forEach(function (palavra) {
          var s = document.createElement("span");
          s.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:" + cs.font;
          s.textContent = palavra;
          document.body.appendChild(s);
          maior = Math.max(maior, s.getBoundingClientRect().width);
          s.remove();
        });
        return { texto: rotulo.textContent, cabe: maior <= largura + 0.5 };
      });
    };
    var md = await abrir("meus-dados.html", "solo@exemplo.com", 195);
    var rotulos = await md.pagina.evaluate(palavrasCabem);
    quer(rotulos.length === 3, "item 2: Meus dados não mostrou os 3 interruptores (" + rotulos.length + ")");
    rotulos.forEach(function (r) { quer(r.cabe, "item 2: «" + r.texto + "» parte palavra no meio a 200%"); });
    await md.pagina.addStyleTag({ content: ".interruptor{flex-direction:row!important}.interruptor-textos{width:auto!important;flex:0 0 65px!important}" });
    var rotulosMut = await md.pagina.evaluate(palavrasCabem);
    quer(rotulosMut.some(function (r) { return !r.cabe; }), "item 2: o teste não reprovou o mutante com o trilho ao lado do rótulo");
    await md.contexto.close();

    /* Item 6: crise, cada número numa linha e dentro do botão (a 200% e a 390). */
    for (var largura of [195, 390]) {
      var cr = await abrir("crise.html", null, largura);
      var numeros = await cr.pagina.evaluate(function () {
        return Array.from(document.querySelectorAll(".btn-ligar span")).map(function (s) {
          var r = s.getBoundingClientRect();
          var b = s.closest(".btn-ligar").getBoundingClientRect();
          var lh = parseFloat(getComputedStyle(s).lineHeight) || r.height;
          return { texto: s.textContent, linhas: Math.round(r.height / lh), dentro: r.right <= b.right + 0.5 && b.right <= document.documentElement.clientWidth + 0.5 };
        });
      });
      quer(numeros.length >= 8, "item 6: faltam números na tela de crise (" + numeros.length + ")");
      numeros.forEach(function (n) {
        quer(n.linhas === 1, "item 6 (" + largura + " px): «" + n.texto + "» partiu em " + n.linhas + " linhas");
        quer(n.dentro, "item 6 (" + largura + " px): «" + n.texto + "» passa da borda do botão");
      });
      if (largura === 195) {
        await cr.pagina.addStyleTag({ content: ".btn-ligar span{white-space:normal!important}" });
        var mut = await cr.pagina.evaluate(function () {
          return Array.from(document.querySelectorAll(".btn-ligar span")).some(function (s) {
            return s.getBoundingClientRect().height > (parseFloat(getComputedStyle(s).lineHeight) || 99) * 1.5;
          });
        });
        quer(mut, "item 6: o teste não reprovou o mutante sem nowrap");
      }
      await cr.contexto.close();
    }

    /* Item 7: cadastro, campos da data com 44 px e rótulos inteiros. */
    var cad = await abrir("index.html#criar-conta", null, 195);
    var data = await cad.pagina.evaluate(function () {
      return Array.from(document.querySelectorAll(".data-parte")).map(function (p) {
        var l = p.querySelector("label");
        var i = p.querySelector("input");
        return { rotulo: l.textContent, rotuloAlto: l.getBoundingClientRect().height, linha: parseFloat(getComputedStyle(l).lineHeight), campo: i.getBoundingClientRect().width };
      });
    });
    quer(data.length === 3, "item 7: a data não tem 3 campos");
    data.forEach(function (d) {
      quer(d.campo >= 44, "item 7: o campo «" + d.rotulo + "» tem " + Math.round(d.campo) + " px (menos de 44)");
      quer(d.rotuloAlto <= d.linha * 1.5, "item 7: o rótulo «" + d.rotulo + "» partiu");
    });
    await cad.contexto.close();

    /* Item 5: abas a 200% com 44 px ou mais e nome para o leitor de tela; a 390 o rótulo aparece. */
    var lerAbas = function () {
      return Array.from(document.querySelectorAll("#abas .aba")).map(function (a) {
        var s = a.querySelector("span");
        return { largura: a.getBoundingClientRect().width, nome: s ? s.textContent : "", rotuloVisivel: s ? s.getBoundingClientRect().width > 2 : false, atual: a.getAttribute("aria-current") === "page", traco: getComputedStyle(a, "::after").content !== "none", luzEmCima: getComputedStyle(a, "::before").display !== "none" && getComputedStyle(a, "::before").content !== "none" };
      });
    };
    var ab = await abrir("hoje.html?tema=escuro", "registrado@exemplo.com", 195);
    var abas = await ab.pagina.evaluate(lerAbas);
    quer(abas.length === 4, "item 5: a barra não tem 4 abas");
    abas.forEach(function (a) {
      quer(a.largura >= 44, "item 5: a aba «" + a.nome + "» tem " + Math.round(a.largura) + " px a 200%");
      quer(!!a.nome, "item 5: aba sem nome para o leitor de tela");
      if (a.atual) quer(a.traco, "item 5: a aba ativa só muda de cor a 200%");
      if (a.atual) quer(!a.luzEmCima, "item 5: no escuro a 200% a aba ativa tem dois sinais (barra de luz em cima e traço)");
    });
    await ab.pagina.addStyleTag({ content: ".aba{flex:1 1 auto!important;min-width:0!important}.aba span{position:static!important;width:auto!important;height:auto!important;clip:auto!important;clip-path:none!important;margin:0!important}" });
    var abasMut = await ab.pagina.evaluate(lerAbas);
    quer(abasMut.some(function (a) { return a.largura < 44; }), "item 5: o teste não reprovou o mutante com rótulos a 200%");
    await ab.contexto.close();
    var ab390 = await abrir("hoje.html?tema=escuro", "registrado@exemplo.com", 390);
    (await ab390.pagina.evaluate(lerAbas)).forEach(function (a) {
      quer(a.rotuloVisivel, "item 5: a 390 px o rótulo «" + a.nome + "» sumiu");
      if (a.atual) quer(a.luzEmCima && !a.traco, "item 5: a 390 px a aba ativa mudou (fica só a barra de luz de cima)");
    });
    await ab390.contexto.close();

    /* Item 1: placeholder visível, contador abaixo do campo. */
    var gi = await abrir("hoje.html?cenario=assistente", "nao-registrado@exemplo.com", 390);
    var conv = await gi.pagina.evaluate(function () {
      var f = document.getElementById("assistente-form").getBoundingClientRect();
      var l = document.getElementById("assistente-limite");
      return { visivel: !document.getElementById("assistente").hidden, contador: l.textContent, abaixo: l.getBoundingClientRect().top >= f.bottom - 0.5, ph: document.getElementById("assistente-pergunta").placeholder };
    });
    quer(conv.visivel, "item 1: a conversa não abriu no cenário assistente");
    quer(conv.contador === "Restam 4 respostas hoje." && conv.abaixo, "item 1: o contador não está abaixo do campo com o texto aprovado");
    quer(conv.ph === "Pergunte sobre a sua missão de hoje.", "item 1: placeholder diferente");
    await gi.contexto.close();

    /* Item 8: Dia 30 com os dois caminhos. */
    var d30 = await abrir("dia-30.html?tema=escuro", "fim-30@exemplo.com", 390);
    var links = await d30.pagina.evaluate(function () {
      return Array.from(document.querySelectorAll(".acoes a")).map(function (a) { return a.textContent + " " + a.getAttribute("href"); });
    });
    quer(links.join("|") === "Ver as comunidades comunidades.html?tema=escuro|Começar outra missão onboarding.html?tema=escuro", "item 8: links do Dia 30: " + links.join(" | "));
    await d30.contexto.close();
    /* Item 8: os três alvos do Dia 30 com 44 px de altura ou mais, a 390 e a 200%. */
    for (var l30 of [390, 195]) {
      var a30 = await abrir("dia-30.html", "fim-30@exemplo.com", l30);
      var alturas = await a30.pagina.evaluate(function () {
        return Array.from(document.querySelectorAll(".acoes a, .acoes button")).filter(function (e) { return !e.hidden; }).map(function (e) {
          var r = e.getBoundingClientRect();
          return { texto: e.textContent, altura: r.height, largura: r.width };
        });
      });
      quer(alturas.length === 3, "item 8: o Dia 30 não tem 3 ações (" + alturas.length + ")");
      alturas.forEach(function (a) {
        quer(a.altura >= 44 && a.largura >= 44, "item 8 (" + l30 + " px): «" + a.texto + "» tem " + Math.round(a.largura) + "x" + Math.round(a.altura) + " px");
      });
      await a30.contexto.close();
    }
    /* Item 8, fluxo inteiro: Dia 30 → «Começar outra missão» → contrato → Hoje da
       missão nova, com a velha ainda ativa (o mock lista a mais nova primeiro,
       como o servidor). Caso negado: antes de criar, o Hoje volta ao Dia 30. */
    var fl = await abrir("hoje.html", "fim-30@exemplo.com", 390);
    await fl.pagina.waitForURL(/dia-30\.html/, { timeout: 8000 }).catch(function () {});
    quer(/dia-30\.html/.test(fl.pagina.url()), "caso negado: com só a missão no dia 31, o Hoje não foi ao Dia 30 (" + fl.pagina.url() + ")");
    await fl.pagina.waitForSelector("#link-outra-missao", { timeout: 8000 });
    await Promise.all([fl.pagina.waitForURL(/onboarding\.html/, { timeout: 8000 }), fl.pagina.click("#link-outra-missao")]);
    await fl.pagina.waitForLoadState("networkidle");
    await fl.pagina.check('input[name=categoria][value=aprendizagem]', { force: true });
    await fl.pagina.fill("#objetivo", "Ler dez páginas");
    await fl.pagina.click("#passo-1 button[type=submit]");
    await fl.pagina.waitForSelector("#passo-2:not([hidden])", { timeout: 5000 });
    await fl.pagina.fill("#porque", "Quero terminar o livro");
    await fl.pagina.fill("#minimo", "Ler uma página");
    await fl.pagina.click("#passo-2 button[type=submit]");
    await fl.pagina.waitForSelector("#passo-3:not([hidden])", { timeout: 5000 });
    await fl.pagina.click("#passo-3 button[type=submit]");
    await fl.pagina.waitForSelector("#passo-4:not([hidden])", { timeout: 5000 });
    await Promise.all([fl.pagina.waitForURL(/hoje\.html/, { timeout: 10000 }), fl.pagina.click("#btn-comecar")]);
    await fl.pagina.waitForLoadState("networkidle");
    await fl.pagina.waitForTimeout(800);
    var depois = await fl.pagina.evaluate(function () { return { url: location.pathname, texto: (document.querySelector("main") || document.body).innerText }; });
    quer(/hoje\.html$/.test(depois.url), "item 8: depois do contrato a tela foi para " + depois.url + " (esperado o Hoje)");
    quer(depois.texto.indexOf("Ler dez páginas") !== -1 && depois.texto.indexOf("Dia 1 de 30") !== -1, "item 8: o Hoje não abriu a missão nova no Dia 1");
    quer(!fl.erros.length, "item 8: erro de script no fluxo: " + fl.erros.join("; "));
    var listaFluxo = await fl.pagina.evaluate(async function () { var r = await NexusApi.listarMissoes(); return r && r.ok ? r.dados.map(function (m) { return m.title + "|" + m.status; }) : []; });
    quer(listaFluxo.length === 2 && listaFluxo[0] === "Ler dez páginas|active" && /\|active$/.test(listaFluxo[1]), "item 8: as duas missões não estão ativas, a nova primeiro: " + listaFluxo.join(", "));
    await fl.contexto.close();

    /* Item 10: nenhum emoji na lista de comunidades (o mock manda «🗣️»). */
    var co = await abrir("comunidades.html", "solo@exemplo.com", 390);
    var lista = await co.pagina.evaluate(function () { return (document.querySelector("main") || document.body).innerText; });
    quer(lista.indexOf("Inglês todo dia") !== -1, "item 10: a lista não carregou a comunidade com ícone");
    quer(!/\p{Extended_Pictographic}/u.test(lista), "item 10: a lista de comunidades mostra emoji");
    await co.contexto.close();

    /* Item 12: Minhas missões com abas e seta; sem login, não mostra lista (caso negado). */
    var mm = await abrir("minhas-missoes.html?cenario=missoes-varias", "com-missao@exemplo.com", 390);
    var mmInfo = await mm.pagina.evaluate(function () {
      return { abas: document.querySelectorAll("#abas .aba").length, atual: (document.querySelector('#abas [aria-current="page"]') || {}).textContent || "", linhas: document.querySelectorAll(".linha-missao").length, setas: document.querySelectorAll(".linha-missao svg[aria-hidden=\"true\"]").length };
    });
    quer(mmInfo.abas === 4 && mmInfo.atual === "Missões", "item 12: Minhas missões sem a barra de abas (aba ativa «" + mmInfo.atual + "»)");
    quer(mmInfo.linhas >= 2 && mmInfo.setas === mmInfo.linhas, "item 12: linhas " + mmInfo.linhas + ", setas " + mmInfo.setas);
    await mm.contexto.close();
    var semLogin = await abrir("minhas-missoes.html?cenario=missoes-varias", null, 390);
    await semLogin.pagina.waitForTimeout(600);
    var semLoginInfo = await semLogin.pagina.evaluate(function () { return { url: location.pathname, linhas: document.querySelectorAll(".linha-missao").length }; });
    quer(semLoginInfo.linhas === 0, "caso negado: sem login, Minhas missões mostrou " + semLoginInfo.linhas + " missões");
    await semLogin.contexto.close();

    /* Item 4: Mérito sem a linha do que não existe. */
    var me = await abrir("merito.html?c=estudos", "solo@exemplo.com", 390);
    var meTexto = await me.pagina.evaluate(function () { return document.body.innerText; });
    quer(meTexto.indexOf("Pontos de esforço") === -1 && meTexto.indexOf("Ainda não disponível") === -1, "item 4: o Mérito ainda mostra a linha de pontos");
    await me.contexto.close();

    /* Item 13: Web Share que recusa (computador) copia o link; fechar a folha não avisa nada;
       sem Web Share e sem cópia possível, o erro ainda aparece (caso negado). */
    async function compartilhar(preparo) {
      var t = await abrir("comunidade.html?c=estudos", "solo@exemplo.com", 390);
      await t.pagina.evaluate(preparo);
      await t.pagina.click(".btn-compartilhar");
      await t.pagina.waitForTimeout(300);
      var r = await t.pagina.evaluate(function () {
        var a = document.getElementById("aviso-compartilhar");
        return { aviso: a && !a.hidden ? a.textContent : "", copiado: window.__copiado || "" };
      });
      await t.contexto.close();
      return r;
    }
    var recusa = await compartilhar(function () {
      navigator.share = function () { return Promise.reject(new DOMException("recusado", "NotAllowedError")); };
      Object.defineProperty(navigator, "clipboard", { value: { writeText: function (t) { window.__copiado = t; return Promise.resolve(); } }, configurable: true });
    });
    quer(recusa.aviso === "Link copiado." && /comunidade\.html\?c=estudos/.test(recusa.copiado), "item 13: Web Share recusado não copiou o link (aviso «" + recusa.aviso + "»)");
    var fechou = await compartilhar(function () {
      navigator.share = function () { return Promise.reject(new DOMException("fechou", "AbortError")); };
      Object.defineProperty(navigator, "clipboard", { value: { writeText: function (t) { window.__copiado = t; return Promise.resolve(); } }, configurable: true });
    });
    quer(fechou.aviso === "" && fechou.copiado === "", "item 13: fechar a folha do aparelho não pode copiar nem avisar");
    var copiaFalhou = await compartilhar(function () {
      navigator.share = function () { return Promise.reject(new DOMException("recusado", "NotAllowedError")); };
      Object.defineProperty(navigator, "clipboard", { value: { writeText: function () { return Promise.reject(new DOMException("sem permissão", "NotAllowedError")); } }, configurable: true });
    });
    quer(copiaFalhou.aviso === "Não foi possível compartilhar agora.", "item 13: a cópia falhou e a tela disse «" + copiaFalhou.aviso + "» (só pode dizer «Link copiado.» se copiou)");
    var nada = await compartilhar(function () {
      navigator.share = undefined;
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      document.execCommand = function () { return false; };
    });
    quer(nada.aviso === "Não foi possível compartilhar agora.", "caso negado: sem Web Share e sem cópia, o erro não apareceu («" + nada.aviso + "»)");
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
  console.log("ok: pacote 2 da auditoria (itens 1 a 13): textos aprovados, «letras» no lugar de «caracteres», contatos de crise iguais" +
    (navegadorRodou ? "; a 200% sem rolagem lateral, palavras e números inteiros, alvos de 44 px, mutantes e casos negados reprovados" : ""));
});
