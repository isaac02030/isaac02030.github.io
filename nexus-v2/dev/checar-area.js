/* Confere a área e o assunto na criação da missão.
   Parte 4 (18/12): a Área saiu do passo 1 e vai para o passo 2, sempre com
   uma marcada (sugerida pela frase, padrão Rotina), e sempre vai no pedido.
   O servidor continua aceitando missão sem área (missões antigas).
   O assunto é opcional. area só vai com mente, corpo ou rotina.
   subject só vai quando sobra texto depois do trim, no máximo 60.
   Rode na raiz do repositório: node nexus-v2/dev/checar-area.js

   Casos negados: outro valor de área dá 400 invalid_area e não cria missão;
   assunto com mais de 60 dá 400 invalid_subject e não cria;
   com o título "sem-area" e área ou assunto, o mock responde 503
   area_unavailable e também não cria. */

var fs = require("fs");
var path = require("path");
var http = require("http");
var spawn = require("child_process").spawn;

var raiz = path.join(__dirname, "..");
var PORTA = 3104;
var falhas = [];
var AREAS = ["mente", "corpo", "rotina"];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

function semComentarios(texto) {
  return texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, "");
}

var html = ler("onboarding.html");
var js = semComentarios(ler("onboarding.js"));
var css = ler("onboarding.css");
var api = semComentarios(ler("api.js"));

var objetivo = html.match(/<input id="objetivo"[^>]*>/);
if (!objetivo || objetivo[0] !== '<input id="objetivo" name="title" type="text" maxlength="255" autocomplete="off" aria-required="true" aria-describedby="objetivo-dica erro-objetivo">') {
  falhas.push("o campo do objetivo mudou");
}

var grupo = html.slice(html.indexOf('id="grupo-area"'), html.indexOf("</fieldset>", html.indexOf('id="grupo-area"')));
if (grupo.indexOf('id="grupo-area"') === -1) falhas.push("falta o grupo da área");
if (!/<legend class="areas-legenda">Área da missão<\/legend>/.test(grupo)) falhas.push("falta a legenda «Área da missão»");
AREAS.forEach(function (valor, i) {
  var rotulo = ["Mente", "Corpo", "Rotina"][i];
  var marcado = valor === "rotina" ? "true" : "false";
  var botao = '<button type="button" class="area" data-area="' + valor + '" aria-pressed="' + marcado + '">' + rotulo + "</button>";
  if (grupo.indexOf(botao) === -1) falhas.push("falta o botão " + rotulo + " com aria-pressed=" + marcado);
});
if ((grupo.match(/data-area="/g) || []).length !== 3) falhas.push("a área só pode ter os 3 valores");
if ((grupo.match(/aria-pressed="true"/g) || []).length !== 1) falhas.push("só Rotina vem marcada (padrão)");
if (/<input[^>]*name="area"/.test(html)) falhas.push("a área não pode ir num campo escondido");

var iAreaHtml = html.indexOf('id="grupo-area"');
var iAssunto = html.indexOf('id="assunto"');
var iPasso3 = html.indexOf('id="passo-3"');
var iPasso4 = html.indexOf('id="passo-4"');
if (!(iAssunto > iAreaHtml && iAssunto < iPasso4)) falhas.push("o assunto fica no contrato, junto da área");
if (!(iAreaHtml > iPasso3 && iAreaHtml < iPasso4)) falhas.push("a área fica no contrato (passo 3)");
if (html.indexOf('<label for="assunto">Assunto <span class="opcional">(opcional)</span></label>') === -1) falhas.push("falta o rótulo Assunto");
if (html.indexOf('<p id="assunto-dica" class="dica">Ex.: filosofia</p>') === -1) falhas.push("falta a dica Ex.: filosofia");
if (!/<input id="assunto" name="subject" type="text" maxlength="60" autocomplete="off" aria-describedby="assunto-dica assunto-contador">/.test(html)) {
  falhas.push("o assunto precisa de maxlength 60 e não pode ser obrigatório");
}
if (html.indexOf('<p id="assunto-contador" class="contador">0 de 60</p>') === -1) falhas.push("falta o contador 0 de 60");
if (/id="assunto-contador"[^>]*aria-live|id="assunto-contador"[^>]*role=/.test(html)) falhas.push("o contador do assunto não pode falar a cada tecla");

var criar = js.slice(js.indexOf("async function criarAMissao"), js.indexOf("function limparErroAoDigitar"));
if (criar.indexOf("pedido.area = areaValida(estado.area) || NexusDirecao.AREA_PADRAO;") === -1) {
  falhas.push("a área sempre vai: a escolhida, se for válida, senão Rotina");
}
if (!/function areaValida\(valor\) \{\n  return AREAS\.indexOf\(valor\) === -1 \? "" : valor;/.test(js)) falhas.push("areaValida só aceita mente, corpo ou rotina");
var pedido = criar.slice(criar.indexOf("var pedido = {"), criar.indexOf("};", criar.indexOf("var pedido = {")));
if (/area\s*:/.test(pedido) || /subject\s*:/.test(pedido)) falhas.push("o pedido não pode trazer area nem subject já no objeto");
if (!/var assunto = estado\.subject\.trim\(\);\s*if \(assunto\) pedido\.subject = assunto;/.test(criar)) {
  falhas.push("subject só vai quando sobra texto depois do trim");
}
if (criar.indexOf("innerHTML") !== -1) falhas.push("o assunto não pode usar innerHTML");
var iArea = criar.indexOf("pedido.area = areaValida(estado.area)");
var iEnvio = criar.indexOf("NexusApi.criarMissao(");
if (!(iArea !== -1 && iEnvio !== -1 && iArea < iEnvio)) falhas.push("a área entra no pedido antes do envio");
var blocoSemDias = criar.slice(criar.indexOf("if (opcoes && opcoes.semDias)"), criar.indexOf("var conferido = NexusDias.pedido"));
if (/area/.test(blocoSemDias)) falhas.push("repetir sem os dias não pode mexer na área");
var iCodigo = criar.indexOf('codigo === "area_unavailable"');
var i503Dias = criar.indexOf("resultado.status === 503 && conferido.campo");
if (iCodigo === -1 || i503Dias === -1 || iCodigo > i503Dias) falhas.push("o 503 da área precisa ser tratado antes do 503 dos dias, sem reenviar sem a área");
if (criar.indexOf('mostrarAviso(alerta, "neutro", TEXTO_FALHA_MISSAO)') === -1) falhas.push("400 e 503 da área usam a frase que já existe, no aviso neutro");
if (js.indexOf('aplicarArea(botao.getAttribute("data-area"));') === -1 || /aria-pressed"\) === "true" \? ""/.test(js)) {
  falhas.push("tocar na área marca aquela; tocar de novo não desmarca (sempre uma marcada)");
}

if (!/if \(dados\.area === "mente" \|\| dados\.area === "corpo" \|\| dados\.area === "rotina"\) corpo\.area = dados\.area;/.test(api)) {
  falhas.push("api.js só pode mandar area com um dos 3 valores");
}
if (!/if \(typeof dados\.subject === "string" && dados\.subject\.trim\(\)\) corpo\.subject = dados\.subject\.trim\(\);/.test(api)) {
  falhas.push("api.js só pode mandar subject quando sobra texto depois do trim");
}
var corpoApi = api.slice(api.indexOf("criarMissao: function"), api.indexOf("chaveVapid:"));
if (/corpo\.area\s*=/.test(corpoApi.replace('if (dados.area === "mente" || dados.area === "corpo" || dados.area === "rotina") corpo.area = dados.area;', ""))) {
  falhas.push("api.js não pode mandar area fora da conferência dos 3 valores");
}

if (!/\.area \{[^}]*min-height:\s*48px/.test(css)) falhas.push("cada área precisa de alvo de 48px");
if (!/\.area\[aria-pressed="true"\] \{[^}]*border-color:\s*var\(--accent\);[^}]*background:\s*var\(--sel-fundo\);[^}]*color:\s*var\(--sel-texto\)/.test(css)) {
  falhas.push("a área escolhida usa o mesmo recorte dos dias (--sel-*)");
}
if (/outline:\s*none/.test(css.slice(css.indexOf(".areas {"), css.indexOf(".previa {")))) falhas.push("o foco da área não pode sumir");
if (/#2DF2D0|#3DD8FF|var\(--glow-|var\(--grad\)/.test(css.slice(css.indexOf(".areas {"), css.indexOf(".previa {")))) {
  falhas.push("a área não ganha luz própria");
}

if (ler("sw.js").indexOf('CACHE = "nexus-v2-v123"') === -1) falhas.push("o cache não está em nexus-v2-v123");

function pedir(metodo, caminho, corpo, cabecalhos) {
  return new Promise(function (resolve, reject) {
    var dados = corpo == null ? null : JSON.stringify(corpo);
    var headers = { Accept: "application/json" };
    if (dados) headers["Content-Type"] = "application/json";
    Object.keys(cabecalhos || {}).forEach(function (chave) { headers[chave] = cabecalhos[chave]; });
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: headers }, function (res) {
      var bruto = "";
      res.on("data", function (parte) { bruto += parte; });
      res.on("end", function () {
        var json = {};
        try { json = JSON.parse(bruto || "{}"); } catch (erro) { json = {}; }
        resolve({ status: res.statusCode, json: json });
      });
    });
    req.on("error", reject);
    if (dados) req.write(dados);
    req.end();
  });
}

function esperarServidor(filho) {
  return new Promise(function (resolve, reject) {
    var tentativas = 0;
    var timer = setInterval(function () {
      tentativas += 1;
      var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: "/api/notifications/vapid-key", method: "GET" }, function (res) {
        res.resume();
        clearInterval(timer);
        resolve();
      });
      req.on("error", function () {
        if (tentativas > 40) {
          clearInterval(timer);
          reject(new Error("o mock não subiu"));
        }
      });
      req.end();
    }, 50);
    filho.on("exit", function (codigo) {
      if (codigo) reject(new Error("mock encerrou com " + codigo));
    });
  });
}

var base = { title: "Ler", category: "aprendizagem", daily_minimum: "Uma página", why_it_matters: "Quero", mode: "solo", duration_days: 30, proof_mode: "study_note" };

async function provarMock() {
  var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
    env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
    stdio: "ignore"
  });
  try {
    await esperarServidor(filho);
    var login = await pedir("POST", "/api/users/login", { email: "area-checar@exemplo.com", password: "senha123" });
    var auth = { Authorization: "Bearer " + (login.json && login.json.token) };
    /* No máximo 3 missões ativas (decisão de 01/12): cada missão criada aqui
       é abandonada logo depois, para o limite não atrapalhar os casos de área. */
    async function criarMissaoTeste(corpo) {
      var r = await pedir("POST", "/api/missions", corpo, auth);
      if (r.status === 201 && r.json && r.json.mission) await pedir("POST", "/api/missions/" + r.json.mission.id + "/abandon", {}, auth);
      return r;
    }

    var sem = await criarMissaoTeste(base);
    if (sem.status !== 201 || sem.json.mission.area !== null || sem.json.mission.subject !== null) {
      falhas.push("sem area, a missão cria com area e subject null");
    }
    if (Object.prototype.hasOwnProperty.call(base, "area")) falhas.push("o pedido de teste sem escolha não pode levar area");

    for (var i = 0; i < AREAS.length; i++) {
      var criada = await criarMissaoTeste(Object.assign({}, base, { title: "Ler " + AREAS[i], area: AREAS[i] }));
      if (criada.status !== 201 || criada.json.mission.area !== AREAS[i]) falhas.push("area " + AREAS[i] + " devia voltar na missão criada");
    }

    var antes = await pedir("GET", "/api/missions", null, auth);
    var quantas = Array.isArray(antes.json) ? antes.json.length : -1;
    var negados = ["saude", "Mente", "estudo", ""];
    for (var n = 0; n < negados.length; n++) {
      var ruim = await criarMissaoTeste(Object.assign({}, base, { title: "Negada", area: negados[n] }));
      if (ruim.status !== 400 || !ruim.json || ruim.json.code !== "invalid_area") {
        falhas.push("area " + JSON.stringify(negados[n]) + " devia dar 400 invalid_area");
      }
    }
    var fora = await criarMissaoTeste(Object.assign({}, base, { title: "sem-area", area: "mente" }));
    if (fora.status !== 503 || !fora.json || fora.json.code !== "area_unavailable") {
      falhas.push("sem a migração, com area, devia dar 503 area_unavailable");
    }
    var depois = await pedir("GET", "/api/missions", null, auth);
    if (!Array.isArray(depois.json) || depois.json.length !== quantas) falhas.push("um pedido negado de área criou missão");

    var livre = await criarMissaoTeste(Object.assign({}, base, { title: "sem-area" }));
    if (livre.status !== 201 || livre.json.mission.area !== null) falhas.push("sem area, mesmo com o título de teste, a missão cria");

    var comAssunto = await criarMissaoTeste(Object.assign({}, base, { title: "Com assunto", subject: "filosofia" }));
    if (comAssunto.status !== 201 || !comAssunto.json.mission || comAssunto.json.mission.subject !== "filosofia") {
      falhas.push("subject filosofia devia voltar na missão criada");
    }
    var espacos = await criarMissaoTeste(Object.assign({}, base, { title: "So espaco", subject: "   " }));
    if (espacos.status !== 201 || !espacos.json.mission || espacos.json.mission.subject !== null) {
      falhas.push("subject só com espaço vira null e a missão cria");
    }
    var sessenta = await criarMissaoTeste(Object.assign({}, base, { title: "Sessenta", subject: new Array(61).join("a") }));
    if (sessenta.status !== 201 || !sessenta.json.mission || sessenta.json.mission.subject !== new Array(61).join("a")) {
      falhas.push("subject com 60 caracteres devia criar");
    }
    var antesAssunto = await pedir("GET", "/api/missions", null, auth);
    var quantasAssunto = Array.isArray(antesAssunto.json) ? antesAssunto.json.length : -1;
    var longo = await criarMissaoTeste(Object.assign({}, base, { title: "Longo", subject: new Array(62).join("a") }));
    if (longo.status !== 400 || !longo.json || longo.json.code !== "invalid_subject") {
      falhas.push("subject com 61 caracteres devia dar 400 invalid_subject");
    }
    var tipo = await criarMissaoTeste(Object.assign({}, base, { title: "Tipo", subject: 12 }));
    if (tipo.status !== 400 || !tipo.json || tipo.json.code !== "invalid_subject") {
      falhas.push("subject que não é texto devia dar 400 invalid_subject");
    }
    var semAssunto = await pedir("POST", "/api/missions", Object.assign({}, base, { title: "sem-area", subject: "filosofia" }), auth);
    if (semAssunto.status !== 503 || !semAssunto.json || semAssunto.json.code !== "area_unavailable") {
      falhas.push("sem a migração, com subject, devia dar 503 area_unavailable");
    }
    var depoisAssunto = await pedir("GET", "/api/missions", null, auth);
    if (!Array.isArray(depoisAssunto.json) || depoisAssunto.json.length !== quantasAssunto) {
      falhas.push("um pedido negado de assunto criou missão");
    }
  } finally {
    filho.kill();
  }
}

provarMock().then(function () {
  if (falhas.length) {
    console.error(falhas.join("\n"));
    process.exit(1);
  }
  console.log("ok: área e assunto no contrato, área sempre enviada pelo site (o servidor aceita sem); subject só até 60 e só quando preenchido");
}).catch(function (erro) {
  console.error(erro && erro.message ? erro.message : erro);
  process.exit(1);
});
