/* Frase da migração 022 na Privacidade (decisão do Isaac de 07/12, «Sim, nos
   blocos A e B», bloco B). Entrou como ajuste menor da beta-3 e continua na
   beta-4 (11/12/2026, novo aceite de todos), agora em negrito e no topo da
   tabela da seção 2; na seção 8, o rótulo é «Data e hora do último acesso».
   1. legal-textos.js: versões beta-4, DATA_VERSAO 11/12/2026 e DATA_PRIVACIDADE 22/12/2026 (ajuste menor do N1).
   2. privacidade.html (gerada pelo gerador do conselho): a frase aprovada uma
      vez, na tabela da seção 2; uma linha na seção 8 com o prazo; data no
      topo e no rodapé. termos.html sem a frase.
   3. Mutantes: palavra trocada na frase, frase fora da seção 2, linha da seção 8
      faltando, data velha, versão nova (novo aceite) têm de reprovar.
   4. No navegador (opcional, Playwright): a página abre sem login, 390 px e
      200% sem rolagem lateral, claro e escuro. Com --prints <pasta>, guarda os
      prints e provas.json.
   Rode na raiz do repositório: node nexus-v2/dev/checar-privacidade-022.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var PORTA_SITE = 3192;
var raiz = path.join(__dirname, "..");
var falhas = [];
var FRASE = "Guardamos a data e a hora do seu último acesso, só para a equipe ver quantos usaram o app; isso não aparece para ninguém e some quando você apaga a conta.";
/* N1 (22/12, Argos): o último acesso também diminui os lembretes; a frase aprovada fica igual e ganha esta, logo depois. */
var FRASE_AVISOS = " Ele também diminui os lembretes de quem passa dias sem usar o app (seção 6).";
var ROTULO = "Data e hora do seu último acesso";
var ROTULO_8 = "Data e hora do último acesso";
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1 e 2. Fonte e páginas ---------- */
function versoes(fonte) {
  var janela = {};
  vm.runInNewContext(fonte, { window: janela, document: { querySelectorAll: function () { return []; } } });
  return janela.NexusLegal || {};
}
/* Seção pelo número do título («8. …»): na beta-4 a 5-B entra no meio e os
   ids (secao-N, em ordem) andam uma casa. */
function secao(html, n) {
  var m = new RegExp('<h2 id="secao-\\d+">' + n + '\\. ').exec(html);
  if (!m) return "";
  var i = m.index;
  var f = html.indexOf('<h2 id="secao-', i + 1);
  return f === -1 ? "" : html.slice(i, f);
}
function linhas(trecho) {
  return (trecho.match(/<li><p class="linha-titulo">[\s\S]*?<\/li>/g) || []).map(function (li) {
    var titulo = ((li.match(/<p class="linha-titulo">([\s\S]*?)<\/p>/) || [])[1] || "").replace(/<[^>]+>/g, "");
    var dd = (li.match(/<dd>[\s\S]*?<\/dd>/g) || []).map(function (d) { return d.replace(/<[^>]+>/g, ""); });
    return { titulo: titulo, dd: dd };
  });
}
function casos(legal, priv, termos) {
  var erros = [];
  var L = versoes(legal);
  if (L.VERSAO_TERMOS !== "beta-4" || L.VERSAO_PRIVACIDADE !== "beta-4") erros.push("a versão não é a beta-4: " + L.VERSAO_TERMOS + "/" + L.VERSAO_PRIVACIDADE);
  if (L.DATA_VERSAO !== "11/12/2026") erros.push("a data da versão (aceite) não é 11/12/2026: " + L.DATA_VERSAO);
  if (L.DATA_PRIVACIDADE !== "22/12/2026") erros.push("a data da Privacidade não é 22/12/2026 (ajuste menor do N1): " + L.DATA_PRIVACIDADE);
  if (priv.split(FRASE).length - 1 !== 1) erros.push("a frase aprovada não aparece exatamente uma vez na Privacidade");
  /* Seção 2 (o que guardamos): uma linha da tabela com a frase. */
  var s2 = linhas(secao(priv, 2)).filter(function (l) { return l.titulo === ROTULO; });
  if (s2.length !== 1 || s2[0].dd[0] !== "O servidor" || s2[0].dd[1] !== FRASE + FRASE_AVISOS) erros.push("seção 2: falta a linha «" + ROTULO + "» com a frase aprovada " + JSON.stringify(s2));
  /* Seção 8 (prazos): uma linha com o prazo de sempre da conta. */
  if (!/^<h2 id="secao-\d+">8\. Por quanto tempo guardamos/.test(secao(priv, 8))) erros.push("a seção 8 não é a dos prazos");
  var s8 = linhas(secao(priv, 8)).filter(function (l) { return l.titulo === ROTULO_8; });
  if (s8.length !== 1 || s8[0].dd[0] !== "Enquanto a conta existir" || s8[0].dd[1] !== "Sai com a conta") erros.push("seção 8: falta a linha «" + ROTULO_8 + "» com o prazo " + JSON.stringify(s8));
  /* Em nenhum outro lugar. */
  var fora = priv.split(ROTULO).length - 1;
  if (fora !== 1) erros.push("«" + ROTULO + "» aparece " + fora + " vezes (esperado: seção 2)");
  if (priv.indexOf('<p class="versao">Versão beta-4 \u00B7 em vigor desde 22/12/2026.</p>') === -1) erros.push("Privacidade: topo sem «em vigor desde 22/12/2026»");
  if (priv.indexOf("<p>Atualizado em 22/12/2026.</p>") === -1) erros.push("Privacidade: rodapé sem «Atualizado em 22/12/2026»");
  if (/01\/12\/2026/.test(priv)) erros.push("Privacidade: sobrou a data antiga");
  /* Termos: não mudam. */
  if (termos.indexOf("último acesso") !== -1) erros.push("Termos: a frase entrou nos Termos");
  if (termos.indexOf('<p class="versao">Versão beta-4 \u00B7 em vigor desde 11/12/2026.</p>') === -1 || termos.indexOf("<p>Atualizado em 11/12/2026.</p>") === -1) erros.push("Termos: sem a data da beta-4");
  if (/beta-3/.test(legal.replace(/\/\*[\s\S]*?\*\//g, "") + priv + termos)) erros.push("sobrou beta-3");
  return erros;
}
var legal = ler("legal-textos.js");
var priv = ler("privacidade.html");
var termos = ler("termos.html");
casos(legal, priv, termos).forEach(function (e) { falhas.push(e); });
quer(/<!-- Gerado a partir do texto final beta-4 dos textos legais\. Não edite à mão:/.test(priv), "privacidade.html não veio do gerador");

var MUTANTES = [
  ["palavra trocada na frase", "priv", "só para a equipe ver quantos usaram o app", "só para a equipe ver quem usou o app"],
  ["frase fora da seção 2", "priv", "<dt>Para quê</dt><dd>" + FRASE + FRASE_AVISOS + "</dd>", "<dt>Para quê</dt><dd>Saber quantos usaram o app</dd>"],
  ["linha da seção 8 faltando", "priv", '<li><p class="linha-titulo"><strong>' + ROTULO_8 + "</strong></p><dl><dt>Prazo</dt><dd>Enquanto a conta existir</dd><dt>Como acaba</dt><dd>Sai com a conta</dd></dl></li>\n", ""],
  ["data velha no topo", "priv", "em vigor desde 22/12/2026", "em vigor desde 11/12/2026"],
  ["data da Privacidade velha na fonte", "legal", 'var DATA_PRIVACIDADE = "22/12/2026";', 'var DATA_PRIVACIDADE = "11/12/2026";'],
  ["versão velha", "legal", 'var VERSAO_PRIVACIDADE = "beta-4";', 'var VERSAO_PRIVACIDADE = "beta-3";'],
  ["data do aceite velha", "legal", 'var DATA_VERSAO = "11/12/2026";', 'var DATA_VERSAO = "01/12/2026";'],
  ["frase também nos Termos", "termos", "</main>", "<p>" + FRASE + "</p></main>"]
];
MUTANTES.forEach(function (m) {
  var alvo = { legal: legal, priv: priv, termos: termos };
  var mudado = alvo[m[1]].replace(m[2], m[3]);
  if (mudado === alvo[m[1]]) return falhas.push("mutante não aplicado: " + m[0]);
  alvo[m[1]] = mudado;
  var erros;
  try { erros = casos(alvo.legal, alvo.priv, alvo.termos); } catch (e) { erros = [e.message]; }
  if (!erros.length) falhas.push("o teste não reprovou o mutante: " + m[0]);
});

/* ---------- 4. No navegador ---------- */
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
function lerPagina(rotulo) {
  var itens = Array.prototype.filter.call(document.querySelectorAll(".tabela-legal .linha-titulo"), function (p) { return rotulo.indexOf(p.textContent) !== -1; });
  return {
    url: location.pathname,
    versao: document.querySelector(".versao").textContent,
    linhas: itens.map(function (p) { return p.closest("li").innerText.replace(/\s+/g, " ").trim(); }),
    rodape: Array.prototype.map.call(document.querySelectorAll(".rodape-legal p"), function (p) { return p.textContent; }).join(" | "),
    scrollWidth: document.documentElement.scrollWidth,
    tema: document.documentElement.getAttribute("data-theme")
  };
}
var navegadorRodou = false;
var provas = { decisao: "memoria/decisoes/2026-12-07-frases-duo-e-022.md (bloco B)", frase: FRASE, prints: [] };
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
    async function abrir(largura, escuro) {
      var contexto = await navegador.newContext({ viewport: { width: largura, height: largura === 195 ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: escuro ? "dark" : "light" });
      var pagina = await contexto.newPage();
      var erros = [];
      pagina.on("pageerror", function (e) { erros.push(e.message); });
      /* Sem login: a Política é pública (abre antes do cadastro). */
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/privacidade.html?tema=" + (escuro ? "escuro" : "claro"), { waitUntil: "networkidle" });
      return { contexto: contexto, pagina: pagina, erros: erros };
    }
    for (var largura of [390, 195]) {
      for (var escuro of [false, true]) {
        var t = await abrir(largura, escuro);
        var lido = await t.pagina.evaluate(lerPagina, [ROTULO, ROTULO_8]);
        var nome = (largura === 390 ? "390" : "200pct") + "-" + (escuro ? "escuro" : "claro");
        quer(!t.erros.length, nome + ": erro de script " + t.erros.join("; "));
        quer(lido.url === "/nexus-v2/privacidade.html", nome + ": a Política não abriu sem login (" + lido.url + ")");
        quer(lido.versao === "Versão beta-4 \u00B7 em vigor desde 22/12/2026.", nome + ": topo «" + lido.versao + "»");
        quer(lido.linhas.length === 2 && lido.linhas[0].indexOf(FRASE) !== -1 && /Enquanto a conta existir/.test(lido.linhas[1]), nome + ": as duas linhas não aparecem " + JSON.stringify(lido.linhas));
        quer(lido.scrollWidth <= largura, nome + ": rolagem lateral (" + lido.scrollWidth + ")");
        quer(lido.tema === (escuro ? "dark" : "light"), nome + ": tema " + lido.tema);
        provas[nome] = lido;
        if (PASTA_PRINTS) {
          fs.mkdirSync(PASTA_PRINTS, { recursive: true });
          var alvos = [["topo", "#topo"], ["secao-2", null, 0], ["secao-8", null, 1]];
          for (var a of alvos) {
            await t.pagina.evaluate(function (dados) {
              var el = dados[0] ? document.querySelector(dados[0]) : Array.prototype.filter.call(document.querySelectorAll(".tabela-legal .linha-titulo"), function (p) { return dados[2].indexOf(p.textContent) !== -1; })[dados[1]].closest("li");
              el.scrollIntoView({ block: dados[0] ? "start" : "center" });
              if (dados[0]) window.scrollTo(0, 0);
            }, [a[1], a[2], [ROTULO, ROTULO_8]]);
            await t.pagina.waitForTimeout(150);
            var arquivo = "privacidade-022-" + a[0] + "-" + nome + ".png";
            await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, arquivo) });
            provas.prints.push({ arquivo: arquivo, largura: largura === 390 ? "390 px" : "200% (195 px CSS)", tema: escuro ? "escuro" : "claro", scrollWidth: lido.scrollWidth, temaAplicado: lido.tema });
          }
        }
        await t.contexto.close();
      }
    }
    if (PASTA_PRINTS) fs.writeFileSync(path.join(PASTA_PRINTS, "provas.json"), JSON.stringify(provas, null, 2) + "\n");
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

casosDoNavegador().catch(function (erro) {
  falhas.push("navegador: " + erro.message);
}).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: Privacidade beta-4 com a frase da 022 (seção 2 e linha na seção 8), em vigor desde 22/12/2026, Termos sem a frase, " + MUTANTES.length + " mutantes reprovados" +
    (navegadorRodou ? ", navegador a 390 px e 200%, claro e escuro, sem login" : ""));
});
