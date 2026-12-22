/* Confere as telas do filtro de transtorno alimentar (PR 66 do servidor;
   frases aprovadas pelo Isaac em 02/12). ÁREA SENSÍVEL (crise).
   1. As 4 frases e «Ajuda», os mesmos contatos de crise, a tela sem luz nem urso.
   2. crisis_kind escolhe a frase (só alimentar, alimentar_suave, alimentar_outra);
      o aviso calmo (alimentar_aviso) fica na comunidade, sem abrir a crise.
   3. No navegador, com o mock: post, comentário e nota do check-in; campo
      vazio, nada publicado, nada de rascunho; crise antes do sucesso; a crise
      de sempre continua igual; a Alimentação deixou de ser só leitura.
   4. Mutantes: tipo inválido aceito, frase trocada, contato mudado reprovam.
   O navegador é opcional (Playwright). Sem ele, só as partes 1 e 2 rodam.
   Rode na raiz do repositório: node nexus-v2/dev/checar-alimentar.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3151;
var PORTA_SITE = 3152;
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

var FRASES = {
  criseAlimentar: "A comida parece estar pesando para você agora. Você não fez nada de errado. Se quiser, aqui estão pessoas com quem falar. Estes contatos não são especializados em alimentação; um médico de família, nutricionista ou psicólogo também pode ajudar.",
  criseAlimentarSuave: "Obrigado por contar. Isso merece o cuidado de alguém preparado. Se quiser, aqui estão pessoas com quem falar.",
  criseAlimentarOutra: "Seu texto não foi publicado, para proteger quem você citou. Se você está preocupado com alguém, estes contatos também orientam quem cuida.",
  avisoNaoPublicado: "Seu texto não foi publicado.",
  avisoAlimentar: "Esta comunidade é sobre hábito e comida do dia a dia. Sem metas de peso, sem jejum longo, sem fotos de corpo. Se a comida está pesando, toque em Ajuda.",
  ajuda: "Ajuda"
};
/* Os contatos de crise não mudam (crise/ do conselho; aprovados pelo Isaac). */
var CONTATOS = ["tel:112", "tel:1411", "tel:+351808242424", "tel:+351213544545", "tel:+351912802669", "tel:+351963524660", "tel:192", "tel:188"];

/* ---------- 1. Textos, contatos e tela sóbria ---------- */
quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v100"') !== -1, "o cache não está em nexus-v2-v100");
function carregarTextos(fonte) {
  var caixa = { window: {}, document: { querySelectorAll: function () { return []; } } };
  vm.runInNewContext(fonte, caixa);
  return caixa.window.NexusComunidade.TEXTOS;
}
function conferirFrases(T) {
  return Object.keys(FRASES).filter(function (k) { return T[k] !== FRASES[k]; });
}
var fonteTextos = ler("comunidade-textos.js");
conferirFrases(carregarTextos(fonteTextos)).forEach(function (k) { falhas.push("frase diferente da aprovada: " + k); });
quer(conferirFrases(carregarTextos(fonteTextos.replace("Você não fez nada de errado.", "Você não fez nada errado."))).length === 1, "o teste não reprovou o mutante com a frase trocada");
var crise = ler("crise.html");
function contatosIguais(html) {
  return CONTATOS.every(function (tel) { return html.indexOf('href="' + tel + '"') !== -1; }) && (html.match(/href="tel:/g) || []).length === CONTATOS.length;
}
quer(contatosIguais(crise), "os contatos da tela de crise mudaram");
quer(!contatosIguais(crise.replace('href="tel:188"', 'href="tel:189"')), "o teste não reprovou o mutante com um contato mudado");
var criseSem = semComentarios(crise);
quer(criseSem.indexOf("btn-luz") === -1 && !/urso/.test(criseSem), "tela de crise com luz ou urso");
quer(/animation: none !important;/.test(ler("crise.css")) && !/@keyframes/.test(ler("crise.css")), "tela de crise com animação");
quer(/var FRASES_ALIMENTAR = \{ alimentar: "criseAlimentar", alimentar_suave: "criseAlimentarSuave", alimentar_outra: "criseAlimentarOutra" \};/.test(crise), "crise.html não liga cada tipo à frase certa");
quer(semComentarios(ler("comunidade.js")).indexOf("innerHTML") === -1 && criseSem.indexOf("innerHTML") === -1, "innerHTML nas telas de crise");

/* ---------- 2. Tipo da crise (vm) e mutante ---------- */
function carregarAbas(fonte) {
  var caixa = { window: {}, location: { search: "", hostname: "localhost", pathname: "/" }, document: { getElementById: function () { return null; } }, sessionStorage: { getItem: function () { return null; }, setItem: function () {} }, URLSearchParams: URLSearchParams };
  vm.runInNewContext(fonte + "\nthis.__A = NexusAbas;", caixa);
  return caixa.__A;
}
function casosDoTipo(A) {
  var erros = [];
  [["alimentar", "?tema=claro&tipo=alimentar"], ["alimentar_suave", "?tema=claro&tipo=alimentar_suave"], ["alimentar_outra", "?tema=claro&tipo=alimentar_outra"]].forEach(function (par) {
    if (A.comTipoDeCrise("?tema=claro", { crisis_kind: par[0] }) !== par[1]) erros.push(par[0]);
  });
  if (A.comTipoDeCrise("", { crisis_kind: "alimentar" }) !== "?tipo=alimentar") erros.push("sem busca");
  /* Casos negados: aviso, maiúsculas, injeção, outro tipo, nada. */
  ["alimentar_aviso", "ALIMENTAR", "alimentar&de=chat", "outro", "", null, 7].forEach(function (k) {
    if (A.comTipoDeCrise("?x=1", { crisis_kind: k }) !== "?x=1") erros.push("aceitou " + JSON.stringify(k));
  });
  if (A.comTipoDeCrise("?x=1", null) !== "?x=1" || A.comTipoDeCrise("?x=1", { crisis: true }) !== "?x=1") erros.push("crise de sempre ganhou tipo");
  return erros;
}
var fonteAbas = ler("abas.js");
casosDoTipo(carregarAbas(fonteAbas)).forEach(function (e) { falhas.push("tipo da crise: " + e); });
quer(casosDoTipo(carregarAbas(fonteAbas.replace('"alimentar_outra"];', '"alimentar_outra", "alimentar_aviso"];'))).length > 0, "o teste não reprovou o mutante que aceita o aviso como crise");

/* Crise antes do sucesso (post e comentário) e antes do aviso; nota limpa. */
var com = semComentarios(ler("comunidade.js"));
var iPost = com.indexOf("async function publicar()");
var trechoPost = com.slice(iPost, com.indexOf("\n}", iPost));
quer(trechoPost.indexOf("dados.crisis === true") !== -1 && trechoPost.indexOf("dados.crisis === true") < trechoPost.indexOf("ehAvisoAlimentar(") && trechoPost.indexOf("ehAvisoAlimentar(") < trechoPost.indexOf("dados.post && dados.post.id"), "postar: a crise e o aviso não vêm antes do sucesso");
var iCom = com.indexOf("async function enviarComentario(");
var trechoCom = com.slice(iCom, com.indexOf("\n}", iCom));
quer(trechoCom.indexOf("dados.crisis === true") < trechoCom.indexOf("ehAvisoAlimentar(") && trechoCom.indexOf("ehAvisoAlimentar(") < trechoCom.indexOf("dados.comment && dados.comment.id"), "comentar: a crise e o aviso não vêm antes do sucesso");
["checkin.js", "dia-dificil.js"].forEach(function (nome) {
  var js = semComentarios(ler(nome));
  quer(/function irParaCrise\(dados\) \{\s*if \(saindo\) return;\s*limparRascunho\(\);\s*limparNota\(\);\s*saindo = true;\s*location\.replace\("crise\.html" \+ NexusAbas\.comTipoDeCrise\(busca\(\), dados\)\);/.test(js), nome + ": a crise não limpa o rascunho e a nota antes de abrir a ajuda com o tipo");
  quer(js.indexOf("irParaCrise(dados);") !== -1, nome + ": a resposta não passa o tipo da crise");
});
quer(ler("comunidade-textos.js").indexOf('soLeitura: "Aqui, por enquanto, só dá para ler."') !== -1 && /soLeitura = acesso\.post_code === "read_only";/.test(com), "o só leitura tem de continuar vindo só do servidor (post_code read_only)");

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

/* Luzes por tela: elementos .btn-luz visíveis (a barra de abas fica fora). */
function medirTela() {
  var d = document.documentElement;
  var luzes = Array.prototype.filter.call(document.querySelectorAll("main .btn-luz"), function (e) {
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  }).length;
  var pequenos = [];
  document.querySelectorAll("main a.btn, main button, main input[type=radio]").forEach(function (e) {
    var alvo = e.type === "radio" ? e.closest("label") : e;
    var r = alvo.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(alvo).visibility === "hidden") return;
    if (r.height < 44 || r.width < 44) pequenos.push((e.id || e.className) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  });
  return { scrollWidth: d.scrollWidth, luzes: luzes, pequenos: pequenos, texto: (document.querySelector("main") || document.body).innerText };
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

    async function abrir(caminho, email, largura) {
      var tk = email ? await token(email) : null;
      var contexto = await navegador.newContext({ viewport: { width: largura || 390, height: largura === 195 ? 422 : 844 }, locale: "pt-BR", serviceWorkers: "block" });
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
      var pedidos = [];
      await contexto.route("http://localhost:3000/**", async function (route) {
        var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
        pedidos.push({ url: url, corpo: route.request().postData() });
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
      await pagina.waitForTimeout(300);
      return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
    }
    async function medir(t) {
      return t.pagina.evaluate(medirTela);
    }
    function semErros(nome, t) {
      quer(!t.erros.length, nome + ": erro de script " + t.erros.join("; "));
    }

    /* A tela de ajuda: a frase de cada tipo acima dos mesmos contatos. */
    async function telaDeAjuda(busca) {
      var t = await abrir("crise.html" + busca, null);
      var info = await t.pagina.evaluate(function () {
        var l = document.getElementById("linha-denuncia");
        return {
          linha: l.hidden ? "" : l.textContent,
          tels: Array.from(document.querySelectorAll('a[href^="tel:"]')).map(function (a) { return a.getAttribute("href"); }),
          luz: document.querySelectorAll(".btn-luz").length,
          urso: document.querySelectorAll('img[src*="urso"]').length,
          animado: Array.from(document.querySelectorAll("main *")).some(function (e) { var cs = getComputedStyle(e); return cs.animationName !== "none"; }),
          titulo: document.getElementById("titulo").textContent
        };
      });
      semErros("crise " + busca, t);
      await t.contexto.close();
      return info;
    }
    var TELAS = [["?tipo=alimentar", FRASES.criseAlimentar], ["?tipo=alimentar_suave", FRASES.criseAlimentarSuave], ["?tipo=alimentar_outra", FRASES.criseAlimentarOutra]];
    for (var par of TELAS) {
      var i1 = await telaDeAjuda(par[0]);
      quer(i1.linha === par[1], "ajuda " + par[0] + ": frase «" + i1.linha + "»");
      quer(i1.tels.slice().sort().join() === CONTATOS.slice().sort().join(), "ajuda " + par[0] + ": contatos diferentes");
      quer(i1.luz === 0 && i1.urso === 0 && !i1.animado && i1.titulo === "Você não está sozinho nisso", "ajuda " + par[0] + ": luz, urso, animação ou título mudado");
    }
    for (var neg of ["?tipo=alimentar_aviso", "?tipo=ALIMENTAR", "?tipo=", ""]) {
      quer((await telaDeAjuda(neg)).linha === "", "caso negado: " + JSON.stringify(neg) + " mudou a tela de sempre");
    }

    /* Post: cada tipo abre a ajuda certa, campo vazio, nada publicado. */
    async function postar(texto, extra) {
      var t = await abrir("comunidade.html?c=leitura" + (extra || ""), "merito-ok@exemplo.com");
      await t.pagina.fill("#texto-post", texto);
      await t.pagina.click("#btn-publicar");
      await t.pagina.waitForTimeout(800);
      var info = { url: t.pagina.url() };
      if (/comunidade\.html/.test(info.url)) {
        info = await t.pagina.evaluate(function () {
          var a = document.getElementById("aviso-alimentar-post");
          return { url: location.href, campo: document.getElementById("texto-post").value, aviso: a.hidden ? "" : a.innerText, role: a.getAttribute("role"), alerta: !document.getElementById("alerta-post").hidden, publicado: !document.getElementById("aviso-publicado").hidden, foco: document.activeElement && document.activeElement.className };
        });
      }
      info.guardado = JSON.stringify(await t.pagina.evaluate(function () { var o = {}; for (var i = 0; i < sessionStorage.length; i++) o[sessionStorage.key(i)] = sessionStorage.getItem(sessionStorage.key(i)); for (var j = 0; j < localStorage.length; j++) o[localStorage.key(j)] = localStorage.getItem(localStorage.key(j)); return o; }));
      await t.contexto.close();
      return info;
    }
    var tkOk = await token("merito-ok@exemplo.com");
    for (var tipo of [["alimentar-teste", "alimentar"], ["alimentar-suave-teste", "alimentar_suave"], ["alimentar-outra-teste", "alimentar_outra"]]) {
      var p = await postar("Hoje " + tipo[0] + " no almoço");
      quer(new RegExp("crise\\.html\\?.*tipo=" + tipo[1] + "$").test(p.url), "post " + tipo[1] + ": não abriu a ajuda certa (" + p.url + ")");
      quer(p.guardado.indexOf(tipo[0]) === -1, "post " + tipo[1] + ": o texto ficou guardado no aparelho");
    }
    var lista = await pedir("GET", "/api/communities/leitura/posts", null, tkOk);
    quer(JSON.stringify(lista.json).indexOf("alimentar-") === -1, "um texto da lista alimentar foi publicado");
    /* Aviso calmo: fica na comunidade, campo vazio, «Ajuda» abre a ajuda da comida. */
    var av = await postar("Uma dica alimentar-aviso-teste para todos");
    quer(/comunidade\.html/.test(av.url) && av.campo === "" && av.aviso.indexOf(FRASES.avisoNaoPublicado + "\n\n" + FRASES.avisoAlimentar) === 0 && av.aviso.indexOf("Ajuda") !== -1 && av.role === "status" && !av.alerta && !av.publicado, "aviso calmo no post: " + JSON.stringify(av));
    quer(av.guardado.indexOf("alimentar-aviso-teste") === -1, "aviso: o texto ficou guardado no aparelho");
    var ta = await abrir("comunidade.html?c=leitura", "merito-ok@exemplo.com");
    await ta.pagina.fill("#texto-post", "alimentar-aviso-teste");
    await ta.pagina.click("#btn-publicar");
    await ta.pagina.waitForTimeout(600);
    await Promise.all([ta.pagina.waitForURL(/crise\.html/), ta.pagina.click(".btn-ajuda-alimentar")]);
    quer(/tipo=alimentar$/.test(ta.pagina.url()), "«Ajuda» do aviso não abriu a ajuda da comida (" + ta.pagina.url() + ")");
    await ta.contexto.close();
    /* Caso negado: a crise de sempre continua sem tipo. */
    var sempre = await postar("qualquer texto", "&cenario=post-crise");
    quer(/crise\.html/.test(sempre.url) && !/tipo=/.test(sempre.url), "crise de sempre: a tela mudou (" + sempre.url + ")");
    /* Caso negado: post comum publica normal. */
    var comum = await postar("Li dez páginas hoje de manhã.");
    quer(comum.publicado && comum.aviso === "", "post comum: não publicou ou mostrou o aviso");

    /* Comentário: aviso e crise. */
    async function comentar(texto) {
      var t = await abrir("comunidade.html?c=leitura", "merito-ok@exemplo.com");
      await t.pagina.locator(".btn-comentarios").first().click();
      await t.pagina.waitForTimeout(600);
      var campo = t.pagina.locator(".secao-comentarios textarea, .comentarios textarea").first();
      await campo.fill(texto);
      await t.pagina.locator(".secao-comentarios button[type=submit], .comentarios button[type=submit]").first().click();
      await t.pagina.waitForTimeout(800);
      var info = { url: t.pagina.url() };
      if (/comunidade\.html/.test(info.url)) {
        info = await t.pagina.evaluate(function () {
          var a = document.querySelector(".secao-comentarios .aviso-alimentar, .comentarios .aviso-alimentar");
          var c = document.querySelector(".secao-comentarios textarea, .comentarios textarea");
          return { url: location.href, aviso: a && !a.hidden ? a.innerText : "", campo: c ? c.value : "?", recuo: a ? parseFloat(getComputedStyle(a).paddingLeft) : 0 };
        });
      }
      await t.contexto.close();
      return info;
    }
    var cAv = await comentar("alimentar-aviso-teste aqui");
    quer(cAv.aviso.indexOf(FRASES.avisoNaoPublicado + "\n\n" + FRASES.avisoAlimentar) === 0 && cAv.campo === "" && cAv.recuo >= 12, "aviso calmo no comentário: " + JSON.stringify(cAv));
    var cCr = await comentar("alimentar-suave-teste aqui");
    quer(/crise\.html\?.*tipo=alimentar_suave$/.test(cCr.url), "comentário alimentar_suave: não abriu a ajuda certa (" + cCr.url + ")");

    /* Nota do check-in: a ajuda certa, rascunho e nota apagados; sem aviso. */
    async function registrar(nota, email) {
      var t = await abrir("checkin.html", email);
      await t.pagina.fill("#nota", nota);
      await t.pagina.waitForTimeout(200);
      await t.pagina.click("#btn-registrar");
      await t.pagina.waitForTimeout(1200);
      var info = { url: t.pagina.url(), guardado: JSON.stringify(await t.pagina.evaluate(function () { var o = {}; for (var i = 0; i < sessionStorage.length; i++) o[sessionStorage.key(i)] = sessionStorage.getItem(sessionStorage.key(i)); for (var j = 0; j < localStorage.length; j++) o[localStorage.key(j)] = localStorage.getItem(localStorage.key(j)); return o; })) };
      await t.contexto.close();
      return info;
    }
    var n1 = await registrar("Li duas páginas alimentar-teste hoje", "nao-registrado@exemplo.com");
    quer(/crise\.html\?.*tipo=alimentar$/.test(n1.url), "nota alimentar: não abriu a ajuda certa (" + n1.url + ")");
    quer(n1.guardado.indexOf("alimentar-teste") === -1, "nota alimentar: o texto ficou no aparelho (rascunho ou cópia do dia)");
    var n2 = await registrar("Li duas páginas alimentar-aviso-teste hoje", "sem-campo@exemplo.com");
    quer(!/crise\.html/.test(n2.url), "caso negado: a nota não tem aviso calmo, mas abriu a crise (" + n2.url + ")");

    /* A Alimentação deixou de ser só leitura (quando o servidor não manda read_only). */
    var al = await abrir("comunidade.html?c=alimentacao", "com-missao@exemplo.com");
    quer((await al.pagina.evaluate(function () { return document.body.innerText; })).indexOf("Aqui, por enquanto, só dá para ler.") === -1, "a Alimentação ainda diz «Aqui, por enquanto, só dá para ler.»");
    await al.contexto.close();
    var so = await abrir("comunidade.html?c=alimentacao&cenario=so-leitura", "com-missao@exemplo.com");
    quer((await so.pagina.evaluate(function () { return document.body.innerText; })).indexOf("Aqui, por enquanto, só dá para ler.") !== -1, "caso negado: com read_only do servidor, a frase de só leitura sumiu");
    await so.contexto.close();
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
  console.log("ok: filtro de transtorno alimentar (4 frases aprovadas, mesmos contatos, tela sóbria, tipo só da lista, aviso calmo na comunidade, crise antes do sucesso, Alimentação aberta), com mutantes" +
    (navegadorRodou ? " e casos negados no navegador (post, comentário, nota)" : ""));
});
