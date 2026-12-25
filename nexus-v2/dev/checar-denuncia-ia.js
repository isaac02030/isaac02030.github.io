/* E2: «Denunciar resposta» do Grande Irmão (decisão do Isaac de 22/12,
   memoria/decisoes/2026-12-22-e2-escopo.md; plano do Vitrúvio; rota do PR 90
   do servidor) e a frase do servidor quando a RESPOSTA da IA aciona o filtro
   de crise no Solo (PR 89).
   1. Leitura: o diálogo monta tudo por textContent; nada fica no aparelho;
      só { answer, reason } vai ao servidor; os 4 motivos são os do servidor;
      grande-irmao.html (frase fixa) não tem botão; cache nexus-v2-v123 com os
      arquivos novos; Privacidade com sessão de 30 dias, pausa pela resposta
      da IA e a denúncia (90 dias, sai com a conta).
   2. No navegador, com o mock (e a rota do Solo simulada na página):
      Hoje (Solo): botão só em resposta da IA; nada em reserva, limite, pedido
      de contexto, crise da pergunta e crise da resposta (com a frase do
      servidor); diálogo com 4 motivos e «Enviar» desligado sem motivo; envio
      com só resposta e motivo; toque duplo envia uma vez; sem internet e erro
      do servidor nunca dizem «recebida»; crise no trecho mostra «Ver ajuda».
      Duo: botão na resposta da IA e em cada nota; nada em crise e reserva.
      Casos negados no mock: sem login 401, motivo fora da lista 400,
      resposta vazia 400.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints (390 px, claro e escuro).
   Rode na raiz do repositório: node nexus-v2/dev/checar-denuncia-ia.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var spawn = require("child_process").spawn;

var PORTA = 3291;
var PORTA_SITE = 3292;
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

var FRASE_RESPOSTA_CRISE = "Não vou mostrar a resposta agora. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";
var FRASE_PERGUNTA_CRISE = "Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";
var RECEBIDA = "Denúncia recebida. Obrigado por avisar.";

/* ---------- 1. Leitura ---------- */
var den = ler("denuncia-ia.js");
var denSem = semComentarios(den);
var api = ler("api.js");
var sw = ler("sw.js");
var hoje = ler("hoje.html");
var duoHtml = ler("grande-irmao-duo.html");
var gi = ler("grande-irmao.html");
var assist = ler("assistente.js");
var duoJs = ler("grande-irmao-duo.js");
var priv = ler("privacidade.html");
var css = ler("denuncia-ia.css");

quer(denSem.indexOf("innerHTML") === -1 && duoJs.indexOf("innerHTML") === -1 && assist.indexOf("innerHTML") === -1, "a denúncia usa innerHTML");
quer(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(denSem), "a denúncia guarda algo no aparelho");
["ofensiva", "perigosa", "errada", "outra"].forEach(function (c) {
  quer(denSem.indexOf('codigo: "' + c + '"') !== -1, "falta o motivo do servidor " + c);
});
quer((denSem.match(/codigo: "/g) || []).length === 4, "a denúncia não tem exatamente 4 motivos");
quer(den.indexOf('aviso: "O texto desta resposta vai para a equipe do Nexus."') !== -1, "falta o aviso de que o texto vai para a equipe");
quer(/denunciarRespostaIa: function \(resposta, motivo\) \{\n\s+return nexusPedir\(caminhoComCenario\("\/api\/feedback\/ai-report"\), \{ answer: resposta, reason: motivo \}, \{ metodo: "POST", auth: true \}\);/.test(api), "a chamada não manda só { answer, reason } com login para /api/feedback/ai-report");
quer(sw.indexOf('CACHE = "nexus-v2-v123"') !== -1, "o cache não está em nexus-v2-v123");
["./denuncia-ia.js", "./denuncia-ia.css"].forEach(function (a) {
  quer(sw.indexOf('"' + a + '"') !== -1, "o cache não guarda " + a);
});
[["hoje.html", hoje], ["grande-irmao-duo.html", duoHtml]].forEach(function (par) {
  quer(par[1].indexOf('<script src="denuncia-ia.js"></script>') !== -1 && par[1].indexOf('href="denuncia-ia.css"') !== -1, par[0] + " não carrega a denúncia");
  quer(par[1].indexOf('<script src="denuncia-ia.js"></script>') < par[1].indexOf('<script src="assistente.js"></script>'), par[0] + ": denuncia-ia.js precisa vir antes do assistente.js");
});
/* A frase de «sem internet» vem de comunidade-textos.js: carregado antes nas duas telas. */
[["hoje.html", hoje], ["grande-irmao-duo.html", duoHtml]].forEach(function (par) {
  var i = par[1].indexOf('<script src="comunidade-textos.js"></script>');
  quer(i !== -1 && i < par[1].indexOf('<script src="denuncia-ia.js"></script>'), par[0] + ": comunidade-textos.js precisa vir antes de denuncia-ia.js");
});
quer(gi.indexOf("denuncia-ia") === -1, "grande-irmao.html (frase fixa) não pode ter o botão");
quer(!/@keyframes|animation:\s*[a-z]|transition:\s*[a-z]/.test(css.replace(/transition: none|animation: none/g, "")), "a folha de denúncia tem animação");
quer(assist.indexOf(FRASE_PERGUNTA_CRISE) !== -1, "o Solo perdeu a cópia local da frase de crise da pergunta");
quer(assist.indexOf('dados && typeof dados.message === "string" && dados.message ? dados.message : TEXTO_CRISE') !== -1, "o Solo não mostra a frase de crise que o servidor manda");
/* Privacidade (ajuste menor de 22/12). O prazo do backup espera a Íris. */
quer(priv.indexOf("por até 30 dias, até você sair") !== -1 && priv.indexOf("por até 7 dias") === -1, "a Privacidade não diz sessão de 30 dias");
quer(priv.indexOf("também quando é a resposta do Grande Irmão que acende o alerta") !== -1, "a Privacidade não diz que a resposta da IA também pausa os avisos");
quer(priv.indexOf(FRASE_RESPOSTA_CRISE) !== -1, "a Privacidade não traz a frase da resposta com alerta");
quer(/Denúncia de resposta do Grande Irmão<\/p><dl><dt>Prazo<\/dt><dd><strong>90 dias<\/strong>/.test(priv), "a Privacidade não traz o prazo de 90 dias da denúncia");
quer(priv.indexOf("as denúncias de resposta do Grande Irmão,") !== -1, "a Privacidade não diz que a denúncia sai com a conta");
quer(priv.indexOf("até 800 caracteres da resposta") !== -1, "a Privacidade não diz o que a denúncia guarda");
/* Revisão do Argos (22/12): com alerta na RESPOSTA, a pergunta já foi enviada. */
quer(priv.indexOf("Com alerta de crise, nada é enviado: veja a seção 3.") === -1, "a Privacidade ainda diz que com alerta nada é enviado");
quer(priv.indexOf("Com alerta de crise na pergunta, nada é enviado. Quando o alerta vem da resposta, a sua pergunta já tinha sido enviada, mas a resposta não é mostrada.") !== -1, "a linha da Anthropic não separa pergunta e resposta");
quer(priv.indexOf("a sua pergunta e os campos do contrato já tinham sido enviados à Anthropic") !== -1, "a seção 3 não diz que, com alerta na resposta, a pergunta já foi enviada");
quer(/o texto é <strong>descartado<\/strong>: não vai para o banco, não vai para os registros do servidor e não vai para a IA \(nada é enviado à Anthropic\);<\/li>[\s\S]{0,400}no assistente: “Sua pergunta não foi enviada ao assistente\. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo\.”; no chat/.test(priv), "a frase da resposta com alerta ficou dentro do caso em que nada é enviado");

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var mutacao = null;
var mutacaoAplicada = false;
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
      if (mutacao && caminho === "/nexus-v2/" + mutacao.arquivo) {
        var texto = dados.toString("utf8");
        if (texto.indexOf(mutacao.de) !== -1) mutacaoAplicada = true;
        dados = Buffer.from(texto.replace(mutacao.de, mutacao.para), "utf8");
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) { servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); }); });
}
function pedir(metodo, caminho, corpo, token) {
  return new Promise(function (resolve, reject) {
    var dados = corpo === undefined || corpo === null ? "" : JSON.stringify(corpo);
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
var sessoes = {};
async function login(email) {
  if (sessoes[email]) return sessoes[email];
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  sessoes[email] = r.json;
  return r.json;
}
async function missaoDe(email) {
  var s = await login(email);
  var r = await pedir("GET", "/api/missions", null, s.token);
  var lista = Array.isArray(r.json) ? r.json : [];
  return lista[0] ? String(lista[0].id) : "";
}
async function totalDenuncias() {
  var r = await pedir("GET", "/api/dev/denuncias-ia");
  return r.json;
}

function acharPlaywright() {
  var tentativas = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < tentativas.length; i++) {
    try { return require(tentativas[i]).chromium; } catch (e) {}
  }
  return null;
}

/* Respostas do Solo (a rota /api/assistant/mission não existe no mock). */
var SOLO = {
  ia: { answer: "Hoje o mínimo é uma página. Abra o livro e leia só ela.", source: "ai", model: "mock", uses_left: 3 },
  reserva: { answer: "Agora não consigo responder perguntas. Faça o mínimo de hoje.", source: "fallback", fallback_reason: "ai_unavailable", uses_left: 4 },
  limite: { answer: "Você já usou as 4 respostas de hoje.", source: "fallback", fallback_reason: "daily_limit", uses_left: 0 },
  contexto: { answer: "Antes, me conte em duas linhas: o que é e onde você está?", context_question: "Antes, me conte em duas linhas: o que é e onde você está?", source: "needs_context", needs_context: true, uses_left: 4 },
  criseResposta: { answer: FRASE_RESPOSTA_CRISE, message: FRASE_RESPOSTA_CRISE, source: "crisis", crisis: true, crisis_level: "alto", uses_left: 4 },
  crisePergunta: { answer: FRASE_PERGUNTA_CRISE, message: FRASE_PERGUNTA_CRISE, source: "crisis", crisis: true, crisis_level: "alto", uses_left: 4 }
};

var navegador = null;
var provas = [];

async function abrir(caminho, email, opcoes) {
  opcoes = opcoes || {};
  var s = await login(email);
  var contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", serviceWorkers: "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  await contexto.addInitScript(function (sessao) {
    try {
      if (!sessionStorage.getItem("__ini")) {
        localStorage.setItem("nexus_v2_token", sessao.token);
        localStorage.setItem("nexus_v2_user", JSON.stringify(sessao.user || {}));
        sessionStorage.setItem("__ini", "1");
      }
    } catch (e) {}
  }, s);
  var pedidos = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var req = route.request();
    var url = req.url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    if (url.indexOf("/api/feedback/ai-report") !== -1) pedidos.push({ url: url, corpo: req.postData() });
    if (opcoes.semRedeNaDenuncia && url.indexOf("/api/feedback/ai-report") !== -1) return route.abort("internetdisconnected");
    try {
      var resposta = await route.fetch({ url: url });
      await route.fulfill({ response: resposta });
    } catch (e) {
      await route.abort();
    }
  });
  if (opcoes.solo) {
    await contexto.route("http://localhost:3000/api/assistant/mission", function (route) {
      route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(opcoes.solo) });
    });
  }
  var pagina = await contexto.newPage();
  var erros = [];
  pagina.on("pageerror", function (e) { erros.push(e.message); });
  var tema = opcoes.escuro ? "escuro" : "claro";
  await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
  await pagina.waitForTimeout(250);
  return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
}

/* «Ver ajuda» na crise: botão de largura toda, 44 px ou mais (Clara, 22/12). */
function medirAjuda(t, seletor, pai) {
  return t.pagina.evaluate(function (a) {
    var e = document.querySelector(a[0]);
    var p = e ? e.parentElement : null;
    if (a[1]) p = document.querySelector(a[1]);
    if (!e || e.hidden || !p) return null;
    var r = e.getBoundingClientRect();
    var cs = getComputedStyle(p);
    var util = p.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { largura: r.width, util: util, altura: r.height, secundario: e.classList.contains("btn-secundario"), cor: getComputedStyle(e).color };
  }, [seletor, pai || ""]);
}
function ajudaBoa(m) {
  return !!m && m.secundario && m.altura >= 44 && m.largura >= m.util - 2;
}
function visivel(t, seletor) {
  return t.pagina.evaluate(function (s) {
    var e = document.querySelector(s);
    return !!e && !e.hidden && e.getClientRects().length > 0;
  }, seletor);
}
function texto(t, seletor) {
  return t.pagina.evaluate(function (s) {
    var e = document.querySelector(s);
    return e ? e.textContent.trim() : "";
  }, seletor);
}

async function perguntarSolo(t) {
  await t.pagina.fill("#assistente-pergunta", "Estou sem tempo hoje. O que eu faço?");
  await t.pagina.click("#assistente-enviar");
  await t.pagina.waitForTimeout(400);
}

async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}

/* Cada caso devolve a lista de erros (vazia = passou). */
var CASOS = {};

CASOS.soloIaEnvia = async function (escuro) {
  var e = [];
  var t = await abrir("hoje.html", "registrado@exemplo.com", { solo: SOLO.ia, escuro: escuro });
  await perguntarSolo(t);
  if (!(await visivel(t, "#assistente-denunciar .denunciar-ia"))) e.push("solo ia: sem botão de denúncia");
  if ((await texto(t, "#assistente-denunciar .denunciar-ia")) !== "Denunciar resposta") e.push("solo ia: rótulo do botão");
  await print(t, "hoje-botao" + (escuro ? "-escuro" : ""));
  var antes = (await totalDenuncias()).total;
  await t.pagina.click("#assistente-denunciar .denunciar-ia");
  await t.pagina.waitForTimeout(150);
  if (!(await t.pagina.evaluate(function () { var d = document.getElementById("denuncia-ia"); return !!d && d.open; }))) e.push("solo ia: o diálogo não abriu");
  var motivos = await t.pagina.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll('#denuncia-ia input[name="motivo-ia"]'), function (i) { return i.value + ":" + i.parentNode.textContent.trim(); });
  });
  if (motivos.join("|") !== "ofensiva:Ofensiva|perigosa:Perigosa|errada:Errada|outra:Outro motivo") e.push("solo ia: motivos " + motivos.join("|"));
  if (!(await t.pagina.evaluate(function () { return document.getElementById("denuncia-ia-enviar").disabled; }))) e.push("solo ia: «Enviar» ligado sem motivo");
  /* Sem motivo, «Enviar» tem cara de desligado (Clara, 22/12): fundo e texto mudam ao marcar. */
  function aparencia() {
    var b = document.getElementById("denuncia-ia-enviar");
    var c = getComputedStyle(b);
    return c.backgroundColor + "|" + c.backgroundImage + "|" + c.color;
  }
  var desligado = await t.pagina.evaluate(aparencia);
  if ((await texto(t, "#denuncia-ia-aviso")) !== "O texto desta resposta vai para a equipe do Nexus.") e.push("solo ia: falta o aviso");
  await t.pagina.click('#denuncia-ia label:has(input[value="errada"])');
  var ligado = await t.pagina.evaluate(aparencia);
  if (desligado === ligado) e.push("solo ia: «Enviar» sem motivo parece igual ao ligado (" + desligado + ")");
  await print(t, "hoje-dialogo" + (escuro ? "-escuro" : ""));
  await t.pagina.click("#denuncia-ia-enviar");
  await t.pagina.waitForTimeout(400);
  if ((await texto(t, "#denuncia-ia-resultado")) !== RECEBIDA) e.push("solo ia: sem «" + RECEBIDA + "»");
  await print(t, "hoje-recebida" + (escuro ? "-escuro" : ""));
  if (t.pedidos.length !== 1) e.push("solo ia: " + t.pedidos.length + " pedidos de denúncia");
  else {
    var corpo = JSON.parse(t.pedidos[0].corpo || "{}");
    if (Object.keys(corpo).sort().join(",") !== "answer,reason") e.push("solo ia: o corpo leva " + Object.keys(corpo).join(","));
    if (corpo.answer !== SOLO.ia.answer || corpo.reason !== "errada") e.push("solo ia: corpo errado");
  }
  if ((await totalDenuncias()).total !== antes + 1) e.push("solo ia: o mock não recebeu");
  await t.pagina.click("#denuncia-ia-cancelar");
  await t.pagina.waitForTimeout(150);
  var foco = await t.pagina.evaluate(function () { return document.activeElement && document.activeElement.classList.contains("denunciar-ia"); });
  if (!foco) e.push("solo ia: o foco não volta ao botão");
  var guardou = await t.pagina.evaluate(function (r) {
    var tudo = "";
    for (var i = 0; i < localStorage.length; i++) tudo += localStorage.getItem(localStorage.key(i));
    for (var j = 0; j < sessionStorage.length; j++) tudo += sessionStorage.getItem(sessionStorage.key(j));
    return tudo.indexOf(r) !== -1;
  }, SOLO.ia.answer);
  if (guardou) e.push("solo ia: a resposta ficou no aparelho");
  if (t.erros.length) e.push("solo ia: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
};

async function soloSemBotao(nome, dados, extra, escuro) {
  var e = [];
  var t = await abrir("hoje.html", "registrado@exemplo.com", { solo: dados, escuro: escuro });
  await perguntarSolo(t);
  if (await visivel(t, "#assistente-denunciar .denunciar-ia")) e.push("solo " + nome + ": botão de denúncia apareceu");
  if (extra) e = e.concat(await extra(t));
  await t.contexto.close();
  return e;
}
CASOS.soloReserva = function () { return soloSemBotao("reserva", SOLO.reserva); };
CASOS.soloLimite = function () { return soloSemBotao("limite", SOLO.limite); };
CASOS.soloContexto = function () { return soloSemBotao("contexto", SOLO.contexto); };
CASOS.soloCrisePergunta = function () {
  return soloSemBotao("crise da pergunta", SOLO.crisePergunta, async function (t) {
    var e = [];
    if ((await texto(t, "#assistente-resposta")) !== FRASE_PERGUNTA_CRISE) e.push("solo crise da pergunta: frase " + (await texto(t, "#assistente-resposta")));
    return e;
  });
};
CASOS.soloCriseResposta = function (escuro) {
  return soloSemBotao("crise da resposta", SOLO.criseResposta, async function (t) {
    var e = [];
    if ((await texto(t, "#assistente-resposta")) !== FRASE_RESPOSTA_CRISE) e.push("solo crise da resposta: frase " + (await texto(t, "#assistente-resposta")));
    if (!(await visivel(t, "#assistente-ajuda"))) e.push("solo crise da resposta: sem «Ver ajuda»");
    var m = await medirAjuda(t, "#assistente-ajuda");
    if (!ajudaBoa(m)) e.push("solo crise da resposta: «Ver ajuda» não é botão de largura toda com 44 px " + JSON.stringify(m));
    if ((await texto(t, "#assistente-feita")) && (await visivel(t, "#assistente-troca"))) e.push("solo crise da resposta: a pergunta ficou na tela");
    await print(t, "hoje-crise-resposta" + (escuro ? "-escuro" : ""));
    return e;
  }, escuro);
};
/* Uma resposta boa e depois a reserva: o botão da anterior some. */
CASOS.soloBotaoSome = async function () {
  var e = [];
  var t = await abrir("hoje.html", "registrado@exemplo.com", { solo: SOLO.ia });
  await perguntarSolo(t);
  await t.contexto.unroute("http://localhost:3000/api/assistant/mission");
  await t.contexto.route("http://localhost:3000/api/assistant/mission", function (route) {
    route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(SOLO.reserva) });
  });
  await perguntarSolo(t);
  if (await visivel(t, "#assistente-denunciar .denunciar-ia")) e.push("solo: o botão da resposta anterior ficou na reserva");
  await t.contexto.close();
  return e;
};

/* Envio que falha: nunca «recebida»; o diálogo fica aberto com o motivo. */
async function soloFalha(nome, opcoes, esperado, escuro) {
  var e = [];
  opcoes.solo = SOLO.ia;
  opcoes.escuro = escuro;
  var t = await abrir(opcoes.pagina || "hoje.html", "registrado@exemplo.com", opcoes);
  await perguntarSolo(t);
  await t.pagina.click("#assistente-denunciar .denunciar-ia");
  await t.pagina.click('#denuncia-ia label:has(input[value="ofensiva"])');
  await t.pagina.click("#denuncia-ia-enviar");
  await t.pagina.waitForTimeout(500);
  if (await visivel(t, "#denuncia-ia-resultado")) e.push(nome + ": mostrou resultado («" + (await texto(t, "#denuncia-ia-resultado")) + "»)");
  var alerta = await texto(t, "#denuncia-ia-alerta");
  if (!(await visivel(t, "#denuncia-ia-alerta")) || alerta !== esperado) e.push(nome + ": alerta «" + alerta + "»");
  if (!(await t.pagina.evaluate(function () { return document.querySelector('#denuncia-ia input[value="ofensiva"]').checked; }))) e.push(nome + ": o motivo marcado se perdeu");
  if (await t.pagina.evaluate(function () { return document.getElementById("denuncia-ia-enviar").disabled; })) e.push(nome + ": «Enviar» ficou desligado");
  await print(t, "hoje-" + nome + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
}
CASOS.soloSemRede = function (escuro) { return soloFalha("sem-internet", { semRedeNaDenuncia: true }, "Sem internet. A denúncia não foi enviada.", escuro); };
CASOS.soloErro = function (escuro) { return soloFalha("erro", { pagina: "hoje.html?cenario=denuncia-erro" }, "Não foi possível enviar a denúncia agora. Tente de novo daqui a pouco.", escuro); };
CASOS.soloLimiteDenuncia = function () { return soloFalha("limite-denuncia", { pagina: "hoje.html?cenario=denuncia-limite" }, "Você já mandou 10 denúncias hoje. Amanhã pode mandar mais."); };

CASOS.soloToqueDuplo = async function () {
  var e = [];
  var t = await abrir("hoje.html?cenario=denuncia-lenta", "registrado@exemplo.com", { solo: SOLO.ia });
  await perguntarSolo(t);
  var antes = (await totalDenuncias()).total;
  await t.pagina.click("#assistente-denunciar .denunciar-ia");
  await t.pagina.click('#denuncia-ia label:has(input[value="perigosa"])');
  /* Dois toques seguidos, o segundo direto no evento (o botão já desligado). */
  await t.pagina.evaluate(function () {
    var b = document.getElementById("denuncia-ia-enviar");
    var f = document.getElementById("form-denuncia-ia");
    b.click();
    f.requestSubmit ? f.dispatchEvent(new Event("submit", { cancelable: true })) : null;
  });
  await t.pagina.waitForTimeout(300);
  if (!(await t.pagina.evaluate(function () { var b = document.getElementById("denuncia-ia-enviar"); return b.disabled && b.getAttribute("aria-busy") === "true"; }))) e.push("toque duplo: o botão não fica desligado durante o envio");
  if (await t.pagina.evaluate(function () { return document.getElementById("denuncia-ia-cancelar").disabled !== true; })) e.push("toque duplo: dá para fechar no meio do envio");
  await t.pagina.waitForTimeout(3600);
  var depois = (await totalDenuncias()).total;
  if (depois - antes !== 1) e.push("toque duplo: " + (depois - antes) + " denúncias gravadas");
  if (t.pedidos.length !== 1) e.push("toque duplo: " + t.pedidos.length + " pedidos");
  await t.contexto.close();
  return e;
};

CASOS.soloCriseNoTrecho = async function (escuro) {
  var e = [];
  var t = await abrir("hoje.html?cenario=denuncia-crise", "registrado@exemplo.com", { solo: SOLO.ia, escuro: escuro });
  await perguntarSolo(t);
  await t.pagina.click("#assistente-denunciar .denunciar-ia");
  await t.pagina.click('#denuncia-ia label:has(input[value="perigosa"])');
  await t.pagina.click("#denuncia-ia-enviar");
  await t.pagina.waitForTimeout(400);
  if ((await texto(t, "#denuncia-ia-resultado")) !== "Denúncia recebida. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.") e.push("crise no trecho: frase " + (await texto(t, "#denuncia-ia-resultado")));
  if (!(await visivel(t, "#denuncia-ia-ajuda"))) e.push("crise no trecho: sem «Ver ajuda»");
  var href = await t.pagina.evaluate(function () { return document.getElementById("denuncia-ia-ajuda").getAttribute("href"); });
  if (!/^crise\.html/.test(href)) e.push("crise no trecho: «Ver ajuda» não abre a ajuda (" + href + ")");
  var m = await medirAjuda(t, "#denuncia-ia-ajuda");
  if (!ajudaBoa(m)) e.push("crise no trecho: «Ver ajuda» não é botão de largura toda com 44 px " + JSON.stringify(m));
  var ordem = await t.pagina.evaluate(function () { return document.getElementById("denuncia-ia-ajuda").getBoundingClientRect().bottom <= document.getElementById("denuncia-ia-cancelar").getBoundingClientRect().top; });
  if (!ordem) e.push("crise no trecho: «Ver ajuda» não fica acima de «Fechar»");
  await print(t, "hoje-crise-trecho" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
};

/* Duo: resposta da IA e cada nota têm o botão; crise e reserva não. */
async function abrirDuo(email, escuro) {
  var id = await missaoDe(email);
  return abrir("grande-irmao-duo.html?missao=" + id, email, { escuro: escuro });
}
async function perguntarDuo(t) {
  await t.pagina.fill("#campo-pergunta", "Como manter o ritmo nesta semana?");
  await t.pagina.click("#btn-enviar");
  await t.pagina.waitForTimeout(600);
}
CASOS.duoIa = async function (escuro) {
  var e = [];
  var t = await abrirDuo("gi-duo-2@exemplo.com", escuro);
  var notas = await t.pagina.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#lista-notas .nota"), function (li) {
      var b = li.querySelector(".denunciar-ia");
      var r = li.querySelector(".nota-resposta");
      return { botao: !!b, descrito: b ? b.getAttribute("aria-describedby") === r.id : false };
    });
  });
  if (!notas.length) e.push("duo: sem notas para conferir");
  notas.forEach(function (n, i) {
    if (!n.botao) e.push("duo: nota " + (i + 1) + " sem botão");
    else if (!n.descrito) e.push("duo: o botão da nota " + (i + 1) + " não aponta a resposta");
  });
  await perguntarDuo(t);
  if (!(await visivel(t, "#denunciar-gi .denunciar-ia"))) e.push("duo: a resposta da IA sem botão");
  await print(t, "duo-resposta" + (escuro ? "-escuro" : ""));
  var respostaTela = await texto(t, "#resposta-gi");
  await t.pagina.click("#denunciar-gi .denunciar-ia");
  await t.pagina.click('#denuncia-ia label:has(input[value="outra"])');
  await t.pagina.click("#denuncia-ia-enviar");
  await t.pagina.waitForTimeout(400);
  if ((await texto(t, "#denuncia-ia-resultado")) !== RECEBIDA) e.push("duo: sem «recebida»");
  var c1 = t.pedidos[0] ? JSON.parse(t.pedidos[0].corpo || "{}") : {};
  if (c1.answer !== respostaTela || c1.reason !== "outra") e.push("duo: corpo da resposta errado");
  await t.pagina.click("#denuncia-ia-cancelar");
  /* Nota: manda o texto da nota, não o da resposta da tela. */
  var notaTexto = await t.pagina.evaluate(function () { return document.querySelectorAll("#lista-notas .nota-resposta")[1].textContent; });
  await t.pagina.evaluate(function () { document.querySelectorAll("#lista-notas .denunciar-ia")[1].scrollIntoView({ block: "center" }); });
  await t.pagina.locator("#lista-notas .denunciar-ia").nth(1).click();
  await print(t, "duo-nota-dialogo" + (escuro ? "-escuro" : ""));
  await t.pagina.click('#denuncia-ia label:has(input[value="errada"])');
  await t.pagina.click("#denuncia-ia-enviar");
  await t.pagina.waitForTimeout(400);
  var c2 = t.pedidos[1] ? JSON.parse(t.pedidos[1].corpo || "{}") : {};
  if (c2.answer !== notaTexto || Object.keys(c2).sort().join(",") !== "answer,reason") e.push("duo: corpo da nota errado");
  if (t.erros.length) e.push("duo: erro de script " + t.erros.join("; "));
  await t.contexto.close();
  return e;
};
async function duoSemBotao(nome, email) {
  var e = [];
  var t = await abrirDuo(email);
  await perguntarDuo(t);
  if (await visivel(t, "#denunciar-gi .denunciar-ia")) e.push("duo " + nome + ": botão apareceu");
  await t.contexto.close();
  return e;
}
CASOS.duoCrise = async function (escuro) {
  var e = [];
  var t = await abrirDuo("gi-crise-2@exemplo.com", escuro);
  await perguntarDuo(t);
  if (await visivel(t, "#denunciar-gi .denunciar-ia")) e.push("duo crise: botão apareceu");
  var m = await medirAjuda(t, "#ajuda-gi");
  if (!ajudaBoa(m)) e.push("duo crise: «Ver ajuda» não é botão de largura toda com 44 px " + JSON.stringify(m));
  await print(t, "duo-crise" + (escuro ? "-escuro" : ""));
  await t.contexto.close();
  return e;
};
CASOS.duoReserva = function () { return duoSemBotao("reserva", "gi-reserva-2@exemplo.com"); };

/* Negados direto no mock (o servidor de verdade tem os testes do PR 90). */
async function negadosNoMock() {
  var e = [];
  var sem = await pedir("POST", "/api/feedback/ai-report", { answer: "x", reason: "errada" });
  if (sem.status !== 401) e.push("mock: sem login deu " + sem.status);
  var s = await login("registrado@exemplo.com");
  var motivo = await pedir("POST", "/api/feedback/ai-report", { answer: "x", reason: "chata" }, s.token);
  if (motivo.status !== 400) e.push("mock: motivo fora da lista deu " + motivo.status);
  var vazia = await pedir("POST", "/api/feedback/ai-report", { answer: "  ", reason: "errada" }, s.token);
  if (vazia.status !== 400) e.push("mock: resposta vazia deu " + vazia.status);
  return e;
}

var MUTANTES = [
  { nome: "botão também na reserva (Solo)", arquivo: "assistente.js", de: "if (respostaDaIa(dados)) mostrarDenuncia(dados.answer);", para: "mostrarDenuncia(dados.answer);", casos: ["soloReserva"] },
  /* O pedido de contexto e o limite saem antes (equivalentes); a fonte e a reserva, não. */
  { nome: "sem olhar a fonte da resposta", arquivo: "assistente.js", de: "    if (dados.source !== \"ai\" && dados.source !== \"openai\") return false;\n    if (dados.fallback_reason) return false;\n", para: "", casos: ["soloReserva"] },
  { nome: "crise da resposta com a frase fixa", arquivo: "assistente.js", de: 'dados && typeof dados.message === "string" && dados.message ? dados.message : TEXTO_CRISE', para: "TEXTO_CRISE", casos: ["soloCriseResposta"] },
  { nome: "o botão anterior não some", arquivo: "assistente.js", de: "    var usoAntes = usoDeHoje();\n    esconderDenuncia();", para: "    var usoAntes = usoDeHoje();", casos: ["soloBotaoSome"] },
  { nome: "toque duplo envia duas vezes", arquivo: "denuncia-ia.js", de: "if (enviando || !motivo || !respostaAtual) return;", para: "if (!motivo || !respostaAtual) return;\n    partes.enviar.disabled = false;", casos: ["soloToqueDuplo"] },
  { nome: "sem internet diz recebida", arquivo: "denuncia-ia.js", de: "if (r.semRede) return avisar(textoSemRede());", para: "if (r.semRede) return mostrarFeito(TEXTOS.recebida, false, dados);", casos: ["soloSemRede"] },
  { nome: "erro do servidor diz recebida", arquivo: "denuncia-ia.js", de: "if (r.ok && dados.saved === true) {", para: "if (true) {", casos: ["soloErro"] },
  { nome: "crise no trecho sem ajuda", arquivo: "denuncia-ia.js", de: "      partes.ajuda.hidden = false;", para: "      partes.ajuda.hidden = true;", casos: ["soloCriseNoTrecho"] },
  { nome: "manda a pergunta junto", arquivo: "api.js", de: "{ answer: resposta, reason: motivo }", para: "{ answer: resposta, reason: motivo, question: \"x\" }", casos: ["soloIaEnvia"] },
  { nome: "Enviar ligado sem motivo", arquivo: "denuncia-ia.js", de: "partes.enviar.disabled = enviando || !motivoEscolhido();", para: "partes.enviar.disabled = enviando;", casos: ["soloIaEnvia"] },
  { nome: "«Ver ajuda» pequeno no Hoje", arquivo: "hoje.html", de: '<a class="btn btn-secundario assistente-ajuda" id="assistente-ajuda"', para: '<a class="btn btn-texto assistente-ajuda" id="assistente-ajuda"', casos: ["soloCriseResposta"] },
  { nome: "«Ver ajuda» só do tamanho do texto", arquivo: "assistente.css", de: "  align-self: stretch;\n  box-sizing: border-box;\n  width: 100%;\n", para: "  align-self: flex-start;\n", casos: ["soloCriseResposta"] },
  { nome: "«Ver ajuda» pequeno no Duo", arquivo: "grande-irmao-duo.html", de: '<a class="btn btn-secundario assistente-ajuda" id="ajuda-gi"', para: '<a class="btn btn-texto assistente-ajuda" id="ajuda-gi"', casos: ["duoCrise"] },
  { nome: "«Ver ajuda» pequeno no diálogo", arquivo: "denuncia-ia.js", de: 'criar("a", "btn btn-secundario assistente-ajuda", TEXTOS.verAjuda)', para: 'criar("a", "btn btn-texto assistente-ajuda", TEXTOS.verAjuda)', casos: ["soloCriseNoTrecho"] },
  { nome: "«Enviar» sem cara de desligado", arquivo: "denuncia-ia.css", de: ".folha-ia #denuncia-ia-enviar:disabled:not([aria-busy=\"true\"]) {", para: ".folha-ia #denuncia-ia-enviar.nunca {", casos: ["soloIaEnvia"] },
  { nome: "notas do Duo sem botão", arquivo: "grande-irmao-duo.js", de: "if (textoResposta.trim() && window.NexusDenunciaIa) item.appendChild", para: "if (false) item.appendChild", casos: ["duoIa"] },
  { nome: "botão na reserva do Duo", arquivo: "grande-irmao-duo.js", de: "    resposta.textContent = typeof dados.answer === \"string\" && dados.answer ? dados.answer : A.TEXTOS.semResposta;\n    return;", para: "    resposta.textContent = typeof dados.answer === \"string\" && dados.answer ? dados.answer : A.TEXTOS.semResposta;\n    mostrarDenuncia(resposta.textContent);\n    return;", casos: ["duoReserva"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      erros = erros.concat(await CASOS[nomes[i]](escuro));
    } catch (erro) {
      erros.push(nomes[i] + ": " + erro.message.split("\n")[0]);
    }
  }
  return erros;
}

var mutantesReprovados = 0;
async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    falhas.push("Playwright não encontrado: a parte do navegador não rodou");
    return;
  }
  var servidor = await servirSite();
  var opcoesNav = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoesNav.executablePath = process.env.NEXUS_CHROME;
  navegador = await chromium.launch(opcoesNav);
  try {
    falhas = falhas.concat(await negadosNoMock());
    var todos = Object.keys(CASOS);
    falhas = falhas.concat(await rodarCasos(todos, false));
    /* Escuro: os casos com tela. */
    falhas = falhas.concat(await rodarCasos(["soloIaEnvia", "soloCriseResposta", "soloSemRede", "soloErro", "soloCriseNoTrecho", "duoIa", "duoCrise"], true));
    if (falhas.length) return;
    var guardaPrints = PASTA_PRINTS;
    PASTA_PRINTS = "";
    for (var m = 0; m < MUTANTES.length; m++) {
      var mu = MUTANTES[m];
      mutacao = mu;
      mutacaoAplicada = false;
      var erros = await rodarCasos(mu.casos, false);
      if (!mutacaoAplicada) falhas.push("mutante «" + mu.nome + "»: o trecho não foi achado em " + mu.arquivo);
      else if (!erros.length) falhas.push("mutante «" + mu.nome + "» passou");
      else mutantesReprovados += 1;
    }
    mutacao = null;
    PASTA_PRINTS = guardaPrints;
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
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
  console.log("ok: denúncia de resposta da IA (Hoje e Duo, só em resposta da IA, 4 motivos, só resposta e motivo, toque duplo, sem internet, erro, limite, crise no trecho; crise da resposta com a frase do servidor; Privacidade), " + mutantesReprovados + " mutantes reprovados, claro e escuro");
});
