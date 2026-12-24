/* Auditoria de 30/11 (Argos), parte do SITE do Pacote 1:
   1. App antigo fora do ar: tudo em nexus/ só leva ao nexus-v2 (sem innerHTML,
      sem fetch, sem localStorage) e o service worker antigo se desliga.
   2. Sair cancela os avisos: DELETE /api/notifications/subscribe com o
      endpoint (404/405 e demora não travam) e unsubscribe() no aparelho.
   3. Login e cadastro limpam a sessão anterior antes do token novo (o convite
      aberto nesta aba atravessa).
   4. 401 session_ended em qualquer tela: toda chamada com login passa pelo
      nexusPedir, que limpa o aparelho e volta à entrada; o 403 de token
      inválido continua igual (comunidade e equipe tratam à parte).
   Roda o código de verdade num aparelho falso, com casos negados e mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-auditoria-sessao.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var antigo = path.join(raiz, "..", "nexus");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'\\])\/\/.*$/gm, "$1");
}
function funcao(fonte, nome) {
  var m = new RegExp("(async )?function " + nome + "\\(").exec(fonte);
  if (!m) return "";
  var abre = fonte.indexOf("{", m.index);
  var nivel = 0;
  for (var i = abre; i < fonte.length; i++) {
    if (fonte[i] === "{") nivel++;
    else if (fonte[i] === "}") {
      nivel--;
      if (nivel === 0) return fonte.slice(m.index, i + 1);
    }
  }
  return "";
}
var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

/* ---------- 1. App antigo ---------- */
function conferirPagina(nome, html) {
  var erros = [];
  var limpo = semComentarios(html);
  if (!/<meta http-equiv="refresh" content="0; url=\.\.\/nexus-v2\/">/.test(html)) erros.push(nome + ": falta o meta refresh para ../nexus-v2/");
  if (!/location\.replace\("\.\.\/nexus-v2\/"\)/.test(limpo)) erros.push(nome + ": falta o location.replace");
  if (!/<html lang="pt-BR">/.test(html)) erros.push(nome + ": sem lang=pt-BR");
  if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write|fetch\(|XMLHttpRequest|localStorage|sessionStorage|<script[^>]+src=/i.test(limpo)) erros.push(nome + ": a página antiga não pode ter código além do redirecionamento");
  return erros;
}
function conferirSwAntigo(sw) {
  var erros = [];
  var limpo = semComentarios(sw);
  if (/addEventListener\(\s*["'](fetch|push|notificationclick|sync)["']/.test(limpo)) erros.push("nexus/sw.js: o service worker antigo não responde a pedidos nem a avisos");
  if (!/self\.registration\.unregister\(\)/.test(limpo)) erros.push("nexus/sw.js: precisa se desligar (unregister)");
  if (!/skipWaiting\(\)/.test(limpo)) erros.push("nexus/sw.js: precisa assumir na hora (skipWaiting)");
  var filtro = /\/\^nexus-\(static\|pages\|api\)-\//.exec(limpo);
  if (!filtro) erros.push("nexus/sw.js: só apaga os caches antigos (nexus-static, nexus-pages, nexus-api)");
  else if (/^nexus-(static|pages|api)-/.test("nexus-v2-v118")) erros.push("nexus/sw.js: o filtro pegaria o cache do app novo");
  if (/caches\.open|cache\.put|addAll/.test(limpo)) erros.push("nexus/sw.js: não guarda nada");
  return erros;
}
if (!fs.existsSync(antigo)) {
  falhas.push("a pasta nexus/ sumiu (ela vira redirecionamento, não é apagada)");
} else {
  var paginas = fs.readdirSync(antigo).filter(function (n) { return /\.html$/.test(n); });
  ["index.html", "nexus-auth.html", "nexus-dashboard.html", "nexus-communities.html", "nexus-profile.html", "nexus-insights.html", "offline.html"].forEach(function (n) {
    if (paginas.indexOf(n) === -1) falhas.push("nexus/" + n + " precisa existir e redirecionar (links antigos)");
  });
  paginas.forEach(function (n) {
    falhas = falhas.concat(conferirPagina("nexus/" + n, fs.readFileSync(path.join(antigo, n), "utf8")));
  });
  fs.readdirSync(antigo).filter(function (n) { return /\.js$/.test(n) && n !== "sw.js"; }).forEach(function (n) {
    falhas.push("nexus/" + n + ": nenhum JS antigo fica no ar");
  });
  var swAntigo = fs.readFileSync(path.join(antigo, "sw.js"), "utf8");
  falhas = falhas.concat(conferirSwAntigo(swAntigo));
  /* Casos negados. */
  var modelo = fs.readFileSync(path.join(antigo, "index.html"), "utf8");
  if (!conferirPagina("negado", modelo.replace("</body>", '<div id="x"></div><script>document.getElementById("x").innerHTML = "a";</script></body>')).length) falhas.push("caso negado não reprovou: innerHTML na página antiga");
  if (!conferirPagina("negado", modelo.replace('url=../nexus-v2/"', 'url=./nexus-dashboard.html"')).length) falhas.push("caso negado não reprovou: refresh para outra página antiga");
  if (!conferirSwAntigo(swAntigo + '\nself.addEventListener("fetch", function () {});').length) falhas.push("caso negado não reprovou: service worker antigo respondendo pedidos");
  if (!conferirSwAntigo(swAntigo.replace("/^nexus-(static|pages|api)-/", "/^nexus-/")).length) falhas.push("caso negado não reprovou: apagar o cache do app novo");
}
/* Nada fora de nexus/ sumiu. */
["../index.html", "index.html", "sw.js", "crise.html"].forEach(function (n) {
  if (!fs.existsSync(path.join(raiz, n))) falhas.push(n + " sumiu");
});

/* ---------- Aparelho falso para rodar api.js ---------- */
function area(inicial) {
  var dados = Object.assign({}, inicial || {});
  return {
    dados: dados,
    get length() { return Object.keys(dados).length; },
    key: function (i) { return Object.keys(dados)[i]; },
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(dados, k) ? dados[k] : null; },
    setItem: function (k, v) { dados[k] = String(v); },
    removeItem: function (k) { delete dados[k]; }
  };
}
function aparelho(opcoes) {
  opcoes = opcoes || {};
  var registro = { idas: [], unsub: 0, unsubAoSair: [] };
  /* O unsubscribe() de verdade é assíncrono (fala com o navegador). Aqui ele
     termina depois de alguns ms, ou nunca (opcoes.unsubPreso). */
  var inscricao = opcoes.semInscricao ? null : {
    endpoint: "https://push.exemplo.test/aparelho-1",
    unsubscribe: function () {
      if (opcoes.unsubPreso) return new Promise(function () {});
      return new Promise(function (r) { setTimeout(function () { registro.unsub++; r(true); }, 5); });
    }
  };
  var ctx = {
    console: console, setTimeout: setTimeout, clearTimeout: clearTimeout, Promise: Promise, URLSearchParams: URLSearchParams,
    localStorage: area(Object.assign({ nexus_v2_token: "antigo", nexus_v2_user: '{"username":"conta_a"}', nexus_v2_hoje: '{"titulo":"missão da conta A","porque":"segredo","nota":"nota"}', nexus_v2_tema: "escuro" }, opcoes.local || {})),
    sessionStorage: area(Object.assign({ nexus_v2_convite_pendente: "convite-da-aba", nexus_v2_aviso_hoje: "x" }, opcoes.sessao || {})),
    location: { search: "?tema=escuro", pathname: "/nexus-v2/ajustes.html", hostname: "nexusnew.lol", replace: function (u) { registro.idas.push(u); registro.unsubAoSair.push(registro.unsub); } },
    navigator: opcoes.semSw ? { onLine: true } : {
      onLine: true,
      serviceWorker: {
        getRegistration: function () {
          return Promise.resolve({ pushManager: { getSubscription: function () { return Promise.resolve(inscricao); } } });
        },
        register: function () { return Promise.reject(new Error("não")); }
      }
    },
    fetch: opcoes.fetch || function () { return Promise.reject(new Error("sem rede no teste")); }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(ler("api.js"), ctx);
  vm.runInContext("NEXUS_LIMITE_CANCELAR_AVISOS_MS = 60; NEXUS_LIMITE_SESSAO_ENCERRADA_MS = 80;", ctx);
  if (opcoes.fonteSessao) vm.runInContext(opcoes.fonteSessao, ctx);
  ctx.chamadas = [];
  if (opcoes.cancelar) {
    vm.runInContext("NexusApi.cancelarInscricao = function (e) { chamadas.push(e); return __cancelar(e); };", Object.assign(ctx, { __cancelar: opcoes.cancelar }));
  }
  return { ctx: ctx, registro: registro };
}

/* ---------- 2. Sair cancela os avisos ---------- */
var ajustes = ler("ajustes.js");
function rodarSair(fonteAjustes, opcoes) {
  var a = aparelho(opcoes);
  a.ctx.document = { getElementById: function () { return { disabled: false, setAttribute: function () {} }; } };
  vm.runInContext(funcao(fonteAjustes, "buscaTema") + "\n" + funcao(fonteAjustes, "limparSessao") + "\n" + funcao(fonteAjustes, "sairDaConta"), a.ctx);
  return vm.runInContext("sairDaConta()", a.ctx).then(function () { return a; });
}
async function casosDeSair(fonteAjustes) {
  var erros = [];
  var rotulos = { 404: "rota ainda não no ar (404)", 405: "método não aceito (405)", 200: "rota no ar (200)" };
  for (var status of [404, 405, 200]) {
    var a = await rodarSair(fonteAjustes, { cancelar: function () { return Promise.resolve({ ok: status === 200, status: status }); } });
    if (a.ctx.chamadas.join() !== "https://push.exemplo.test/aparelho-1") erros.push("Sair, " + rotulos[status] + ": não avisou o servidor com o endpoint");
    if (a.registro.unsub !== 1) erros.push("Sair, " + rotulos[status] + ": não cancelou a inscrição no aparelho");
    if (a.registro.idas.join() !== "./?tema=escuro") erros.push("Sair, " + rotulos[status] + ": não voltou à entrada");
    if (a.ctx.localStorage.getItem("nexus_v2_token") || a.ctx.localStorage.getItem("nexus_v2_hoje")) erros.push("Sair, " + rotulos[status] + ": sobrou a sessão no aparelho");
  }
  /* Servidor que não responde: a saída segue depois do limite. */
  var inicio = Date.now();
  var lento = await rodarSair(fonteAjustes, { cancelar: function () { return new Promise(function () {}); } });
  if (lento.registro.unsub !== 1 || lento.registro.idas.length !== 1 || Date.now() - inicio > 1500) erros.push("Sair: servidor sem resposta trava a saída");
  var falha = await rodarSair(fonteAjustes, { cancelar: function () { return Promise.reject(new Error("x")); } });
  if (falha.registro.unsub !== 1 || falha.registro.idas.length !== 1) erros.push("Sair: erro do servidor trava a saída");
  var semSw = await rodarSair(fonteAjustes, { semSw: true, cancelar: function () { return Promise.resolve({ ok: true }); } });
  if (semSw.registro.idas.length !== 1 || semSw.ctx.chamadas.length) erros.push("Sair sem service worker: sai sem pedir nada");
  var semInscricao = await rodarSair(fonteAjustes, { semInscricao: true, cancelar: function () { return Promise.resolve({ ok: true }); } });
  if (semInscricao.registro.idas.length !== 1 || semInscricao.ctx.chamadas.length) erros.push("Sair sem inscrição: sai sem pedir nada");
  return erros;
}

/* ---------- 3. Login limpa a sessão anterior ---------- */
var login = ler("login.js");
function rodarLogin(fonteLogin) {
  var a = aparelho({});
  var consts = (fonteLogin.match(/^var CHAVE_(TOKEN|USUARIO|CONVITE_PENDENTE) = [^\n]+/gm) || []).join("\n");
  vm.runInContext(consts + "\n" + funcao(fonteLogin, "guardarSessao") + "\nvar __ok = guardarSessao({ token: 'novo', user: { username: 'conta_b', email: 'b@exemplo.test' } });", a.ctx);
  return a.ctx;
}
function casosDeLogin(fonteLogin) {
  var erros = [];
  try {
    var c = rodarLogin(fonteLogin);
    if (c.__ok !== true || c.localStorage.getItem("nexus_v2_token") !== "novo") erros.push("login: o token novo não foi gravado");
    if (c.localStorage.getItem("nexus_v2_hoje")) erros.push("login: a cópia da missão da conta anterior continua no aparelho");
    if (!/conta_b/.test(c.localStorage.getItem("nexus_v2_user") || "")) erros.push("login: o usuário novo não foi gravado");
    if (c.sessionStorage.getItem("nexus_v2_aviso_hoje")) erros.push("login: sobrou chave da aba da conta anterior");
    if (c.sessionStorage.getItem("nexus_v2_convite_pendente") !== "convite-da-aba") erros.push("login: o convite aberto nesta aba precisa atravessar o login");
    if (c.localStorage.getItem("nexus_v2_tema") !== "escuro") erros.push("login: o tema fica");
  } catch (e) {
    erros.push("não deu para rodar guardarSessao: " + e.message);
  }
  return erros;
}
falhas = falhas.concat(casosDeLogin(login));
var loginSemLimpar = login.replace("  nexusLimparSessao([CHAVE_CONVITE_PENDENTE, NEXUS_CHAVE_CONFIRMAR_EMAIL]);\n", "");
if (loginSemLimpar === login) falhas.push("caso negado não mudou nada (ajuste a checagem): login sem limpar");
else if (!casosDeLogin(loginSemLimpar).length) falhas.push("caso negado não reprovou: login sem limpar a sessão anterior");
/* O cadastro usa o mesmo guardarSessao. */
if ((semComentarios(login).match(/guardarSessao\(resultado\.dados\)/g) || []).length < 2) falhas.push("login e cadastro gravam a sessão pelo mesmo guardarSessao");
if (!/async function sairDaReaceite\(\) \{\s*await nexusSairDaConta\(\);/.test(login)) falhas.push("sair na reaceitação também cancela os avisos");
if (!/await nexusCancelarAvisos\(false\);\s*limparAparelho\(\);/.test(ler("meus-dados.js"))) falhas.push("excluir a conta cancela os avisos no aparelho");

/* ---------- 4. 401 session_ended em todas as telas ---------- */
var api = ler("api.js");
/* Senha por e-mail (PR 96): o esqueci e a troca pelo link são sem sessão por desenho. */
var PUBLICAS = ["/api/users/login", "/api/users/recover", "/api/users/register", "/api/notifications/vapid-key", "/api/users/forgot-password", "/api/users/reset-password"];
function chamadasSemLogin(fonte) {
  var ruins = [];
  var i = 0;
  while ((i = fonte.indexOf("nexusPedir(", i + 1)) !== -1) {
    if (/function\s*$/.test(fonte.slice(i - 20, i))) continue;
    var nivel = 0, j = i + 10;
    for (; j < fonte.length; j++) {
      if (fonte[j] === "(") nivel++;
      if (fonte[j] === ")") { nivel--; if (nivel === 0) break; }
    }
    var chamada = fonte.slice(i, j + 1);
    var rota = (chamada.match(/"(\/api\/[^"]*)"/) || [])[1] || "";
    if (!/auth: true/.test(chamada) && PUBLICAS.indexOf(rota) === -1) ruins.push(rota || chamada.slice(0, 60));
  }
  return ruins;
}
var semLogin = chamadasSemLogin(api);
if (semLogin.length) falhas.push("chamadas sem login (o 401 não seria tratado): " + semLogin.join(", "));
if (!chamadasSemLogin(api.replace('"/api/users/me/blocks"), null, { metodo: "GET", auth: true }', '"/api/users/me/blocks"), null, { metodo: "GET" }')).length) falhas.push("caso negado não reprovou: chamada de tela sem login");
fs.readdirSync(raiz).filter(function (n) { return /\.(js|html)$/.test(n) && n !== "api.js" && n !== "sw.js"; }).forEach(function (n) {
  if (/\bfetch\(|XMLHttpRequest/.test(semComentarios(ler(n)))) falhas.push(n + ": pedido fora do nexusPedir (o 401 não seria tratado)");
});
/* Comunidade e equipe continuam tratando o 403 de token inválido à parte. */
["comunidade.js", "equipe.js"].forEach(function (n) {
  if (!/resultado\.status === 403 && resultado\.erro === C\.DO_SERVIDOR\.tokenInvalido/.test(ler(n)) && !/B\.sessaoVencida\(/.test(ler(n))) falhas.push(n + ": o 403 de token inválido continua tratado");
});

function respostaFalsa(status, corpo) {
  return function () {
    return Promise.resolve({ ok: status >= 200 && status < 300, status: status, headers: { get: function () { return "application/json"; } }, json: function () { return Promise.resolve(corpo); }, text: function () { return Promise.resolve(JSON.stringify(corpo)); } });
  };
}

async function casosDePedido() {
  var erros = [];
  /* 401 session_ended numa tela qualquer: limpa e volta à entrada. */
  var a = aparelho({ fetch: respostaFalsa(401, { error: "Sessão encerrada.", code: "session_ended" }) });
  var r = await vm.runInContext("NexusApi.listarMissoes()", a.ctx);
  if (r.sessaoEncerrada !== true) erros.push("401 session_ended: a tela não soube que a sessão acabou");
  if (a.ctx.localStorage.getItem("nexus_v2_token") || a.ctx.localStorage.getItem("nexus_v2_hoje")) erros.push("401 session_ended: sobrou a sessão no aparelho");
  if (a.ctx.sessionStorage.getItem("nexus_v2_aviso_login") !== "sessao_encerrada") erros.push("401 session_ended: falta o aviso na entrada");
  await espera(40);
  if (a.registro.idas.join() !== "./index.html?tema=escuro") erros.push("401 session_ended: não voltou à entrada (com o tema)");
  if (a.registro.unsub !== 1) erros.push("401 session_ended: os avisos deste aparelho não foram cancelados");
  erros = erros.concat(await casosDaSaidaDaSessao());
  /* O 403 do token inválido não muda (as telas que tratam continuam tratando). */
  var b = aparelho({ fetch: respostaFalsa(403, { error: "Token inválido ou expirado." }) });
  r = await vm.runInContext("NexusApi.listarMissoes()", b.ctx);
  if (r.status !== 403 || r.erro !== "Token inválido ou expirado." || b.registro.idas.length) erros.push("403 de token inválido mudou de comportamento");
  /* Cancelar a inscrição: DELETE com o endpoint, sem o aviso de sessão. */
  var pedidos = [];
  var c = aparelho({ fetch: function (url, pedido) { pedidos.push([url, pedido]); return respostaFalsa(401, { code: "session_ended" })(); } });
  r = await vm.runInContext('NexusApi.cancelarInscricao("https://push.exemplo.test/aparelho-1")', c.ctx);
  var p = pedidos[0] || [];
  if (!/\/api\/notifications\/subscribe$/.test(p[0] || "") || (p[1] || {}).method !== "DELETE") erros.push("cancelar: DELETE /api/notifications/subscribe");
  if ((p[1] || {}).body !== '{"endpoint":"https://push.exemplo.test/aparelho-1"}') erros.push("cancelar: o corpo é só { endpoint }");
  if (!/^Bearer /.test(((p[1] || {}).headers || {}).Authorization || "")) erros.push("cancelar: vai com o login");
  if (c.registro.idas.length || c.ctx.sessionStorage.getItem("nexus_v2_aviso_login")) erros.push("cancelar: um 401 aqui não mostra «Sessão encerrada» na saída pedida");
  return erros;
}

/* B4 (01/12): a troca de página só depois do unsubscribe() (senão ela o
   corta e a conta que saiu continua recebendo lembretes), com limite de
   tempo e uma saída só para vários 401 juntos. */
async function casosDaSaidaDaSessao(fonteSessao) {
  var erros = [];
  var a = aparelho({ fonteSessao: fonteSessao, fetch: respostaFalsa(401, { error: "Sessão encerrada.", code: "session_ended" }) });
  await vm.runInContext("NexusApi.listarMissoes()", a.ctx);
  if (a.ctx.localStorage.getItem("nexus_v2_token")) erros.push("401 session_ended: o token tem de sair na hora, antes de esperar o aparelho");
  await espera(40);
  if (a.registro.idas.length !== 1) erros.push("401 session_ended: não voltou à entrada");
  if (a.registro.unsubAoSair[0] !== 1) erros.push("401 session_ended: trocou de página antes de cancelar os avisos do aparelho");
  /* Dois 401 ao mesmo tempo: uma saída só. */
  var b = aparelho({ fonteSessao: fonteSessao, fetch: respostaFalsa(401, { error: "Sessão encerrada.", code: "session_ended" }) });
  await vm.runInContext("Promise.all([NexusApi.listarMissoes(), NexusApi.listarMissoes()])", b.ctx);
  await espera(40);
  if (b.registro.idas.length !== 1) erros.push("401 session_ended duas vezes: mais de uma troca de página (" + b.registro.idas.length + ")");
  /* Aparelho que não responde: a pessoa não fica presa, segue após o limite. */
  var c = aparelho({ fonteSessao: fonteSessao, unsubPreso: true, fetch: respostaFalsa(401, { error: "Sessão encerrada.", code: "session_ended" }) });
  await vm.runInContext("NexusApi.listarMissoes()", c.ctx);
  await espera(20);
  if (c.registro.idas.length !== 0) erros.push("401 session_ended: não esperou o cancelamento");
  await espera(120);
  if (c.registro.idas.length !== 1) erros.push("401 session_ended com aparelho preso: não seguiu para a entrada depois do limite");
  /* Sem service worker (navegador sem suporte): segue na hora. */
  var d = aparelho({ fonteSessao: fonteSessao, semSw: true, fetch: respostaFalsa(401, { error: "Sessão encerrada.", code: "session_ended" }) });
  await vm.runInContext("NexusApi.listarMissoes()", d.ctx);
  await espera(10);
  if (d.registro.idas.length !== 1) erros.push("401 session_ended sem service worker: não voltou à entrada");
  return erros;
}

(async function () {
  try {
    /* Caso negado: a versão de antes (cancelar sem esperar) tem de reprovar. */
    var antiga = "nexusSessaoEncerrada = function () { nexusCancelarAvisos(false); nexusLimparSessao(); try { sessionStorage.setItem(NEXUS_CHAVE_AVISO_LOGIN, \"sessao_encerrada\"); } catch (e) {} location.replace(\"./index.html\" + nexusBuscaTema()); };";
    if (!(await casosDaSaidaDaSessao(antiga)).some(function (e) { return /antes de cancelar/.test(e); })) falhas.push("caso negado não reprovou: trocar de página sem esperar o cancelamento (B4)");
    falhas = falhas.concat(await casosDeSair(ajustes));
    var mutante = ajustes.replace("  await nexusCancelarAvisos(true);\n", "");
    if (mutante === ajustes) falhas.push("caso negado não mudou nada (ajuste a checagem): Sair sem cancelar");
    else if (!(await casosDeSair(mutante)).length) falhas.push("caso negado não reprovou: Sair sem cancelar os avisos");
    falhas = falhas.concat(await casosDePedido());
  } catch (e) {
    falhas.push("não deu para rodar: " + e.message);
  }
  var sw = ler("sw.js");
  if (sw.indexOf('CACHE = "nexus-v2-v118"') === -1) falhas.push("o cache não está em nexus-v2-v118");
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: app antigo só redireciona (e o sw antigo se desliga), Sair cancela os avisos (404/405/demora não travam), login limpa a sessão anterior e 401 session_ended em todas as telas (só troca de página depois de cancelar os avisos), com casos negados");
})();
