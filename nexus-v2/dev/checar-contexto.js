/* Contexto da missão (decisão de 01/12; PR 63 do servidor):
   1. Contrato: campo opcional de até 280, mandado como context só com texto;
      servidor sem a 021 (503 context_unavailable) cria sem ele; crise apaga.
   2. Hoje: needs_context troca o campo pela pergunta do Nexus e «Guardar
      contexto»; guardar não gasta respostas; «Perguntar de novo» reenvia a
      pergunta; crise limpa e abre a ajuda; 404 (servidor antigo) é aviso calmo.
   3. Missão: ver e editar (PATCH; vazio apaga), com os mesmos casos.
   Roda o código real (api.js, contexto.js, assistente.js) num aparelho falso,
   com casos negados e mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-contexto.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];
function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}
function secao(html, id) {
  var i = html.indexOf('id="' + id + '"');
  if (i === -1) return "";
  var abre = html.lastIndexOf("<", i);
  var tag = html.slice(abre + 1, html.indexOf(" ", abre));
  return html.slice(abre, html.indexOf("</" + tag + ">", i));
}

/* ---------- Estrutura ---------- */
var onbHtml = ler("onboarding.html");
var onbJs = ler("onboarding.js");
var hojeHtml = ler("hoje.html");
var missaoHtml = ler("missao.html");
var ctxJs = ler("contexto.js");
var assJs = ler("assistente.js");
var ROTULO = "Conte em duas linhas o que é e o que você já fez (opcional)";
/* 24/12: a descrição saiu do começo. O campo fica na Missão e no Grande Irmão. */
if (/id="contexto|name="context"|data-texto-contexto|contexto\.js/.test(onbHtml)) falhas.push("começo: o campo da descrição não fica mais aqui");
if (ctxJs.indexOf('rotulo: "' + ROTULO + '"') === -1) falhas.push("contexto.js: o rótulo novo do campo");
[["missao.html", "campo-contexto"], ["hoje.html", "assistente-contexto-campo"]].forEach(function (par) {
  if (!new RegExp('<label[^>]*for="' + par[1] + '" data-texto-contexto="rotulo"></label>\\s*<p class="aviso-saude"[^>]*data-texto-contexto="avisoSaude"></p>\\s*<textarea[^>]*id="' + par[1] + '"').test(ler(par[0]))) falhas.push(par[0] + ": rótulo, aviso e campo da descrição ficam colados");
});
if (!/var contexto = estado\.context\.replace\(\/\\s\+\/g, " "\)\.trim\(\);\s*if \(contexto\) pedido\.context = contexto;/.test(onbJs)) falhas.push("contrato: o contexto só vai com texto");
if (!/resultado\.dados\.code === "context_unavailable"\) \{\s*delete pedido\.context;\s*resultado = await NexusApi\.criarMissao\(pedido\);/.test(onbJs)) falhas.push("contrato: sem a 021, cria a missão sem o contexto");
var iCrise = onbJs.indexOf("resultado.dados.crisis === true");
var iRetry = onbJs.indexOf('code === "context_unavailable"');
if (iCrise === -1 || iRetry === -1 || iRetry > iCrise) falhas.push("contrato: a nova tentativa vem antes do ramo da crise (que vale para as duas respostas)");
var apagar = onbJs.slice(onbJs.indexOf("function apagarContratoDoAparelho"), onbJs.indexOf("function abrirAjudaDoContrato"));
if (!/estado\.context = "";/.test(apagar)) falhas.push("contrato: a crise apaga também o contexto");
if (secao(hojeHtml, "assistente-contexto").indexOf("btn-luz") !== -1 || /btn-primario|btn-luz/.test(semComentarios(secao(missaoHtml, "contexto-missao")))) falhas.push("uma luz por tela: os botões do contexto são secundários");
[["contexto.js", ctxJs], ["assistente.js", assJs]].forEach(function (par) {
  if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(par[1]))) falhas.push(par[0] + ": texto só por textContent");
  if (/(local|session)Storage\.setItem\([^)]*(context|pendente|campo)/i.test(par[1])) falhas.push(par[0] + ": o contexto não é guardado no aparelho");
});
/* A Privacidade diz de onde a descrição vem hoje (o contrato não pede mais). */
var linhaPriv = (ler("privacidade.html").match(/<li><p class="linha-titulo">Descrição da missão \(até[^\n]*/) || [""])[0];
if (linhaPriv.indexOf("<dd>Você, na Missão ou quando o Grande Irmão pede; é opcional e dá para editar depois</dd>") === -1 || linhaPriv.indexOf("Contar em duas linhas o que é a missão e o que você já fez, para o Grande Irmão responder sem chutar. Seu parceiro não a vê. Vai ao Grande Irmão só na missão Solo, em cada resposta; no Duo não vai, porque os dois leem a resposta") === -1) falhas.push("Privacidade: a linha da descrição não diz de onde ela vem");
/* Revisão da Clara (01/12): o campo cresce com o texto; o erro não parece
   botão; a barra de abas não se sobrepõe com o texto grande. */
[["onboarding.css", /\.campo textarea \{[^}]*field-sizing: content;[^}]*min-height: 4\.5em;/], ["missao.css", /\.contexto-form textarea \{[^}]*field-sizing: content;[^}]*min-height: 4\.5em;/], ["assistente.css", /\.assistente-contexto-campo \{[^}]*field-sizing: content;[^}]*min-height: 4\.5em;/]].forEach(function (par) {
  if (!par[1].test(ler(par[0]))) falhas.push(par[0] + ": o campo do contexto cresce com o texto (field-sizing e mínimo em em)");
});
[["hoje.html", "assistente-contexto-alerta"], ["missao.html", "contexto-alerta"]].forEach(function (par) {
  if (ler(par[0]).indexOf('<p class="contexto-erro" id="' + par[1] + '" role="alert" hidden></p>') === -1) falhas.push(par[0] + ": o erro do contexto é uma frase (sem caixa de alerta)");
});
["assistente.css", "missao.css"].forEach(function (n) {
  var bloco = (ler(n).match(/\.contexto-erro \{[^}]*\}/) || [""])[0];
  if (!/border: 0;/.test(bloco) || !/background: none;/.test(bloco) || !/color: var\(--text\);/.test(bloco) || /danger/.test(bloco)) falhas.push(n + ": .contexto-erro sem borda, sem fundo e sem vermelho");
});
if (!/\.aba span \{[^}]*font-size: min\(1em, 14px\);/.test(ler("abas.css"))) falhas.push("abas.css: o rótulo da aba para em 14 px com o texto grande");
/* O simulador aceita PATCH no CORS (sem isso o navegador nem manda o pedido). */
if (!/"Access-Control-Allow-Methods": "[^"]*PATCH/.test(ler("dev/mock-api.js"))) falhas.push("mock: o CORS precisa aceitar PATCH");
var sw = ler("sw.js");
if (sw.indexOf('CACHE = "nexus-v2-v121"') === -1) falhas.push("o cache não está em nexus-v2-v121");
if (sw.indexOf('"./contexto.js"') === -1) falhas.push("sw.js sem contexto.js");
["hoje.html", "missao.html"].forEach(function (n) {
  var h = ler(n);
  if (h.indexOf('<script src="contexto.js"></script>') === -1 || h.indexOf('<script src="nota-limite.js"></script>') === -1) falhas.push(n + ": carrega contexto.js e o contador");
});

/* ---------- Aparelho falso ---------- */
function elemento(id, extra) {
  var e = Object.assign({ id: id, hidden: false, textContent: "", value: "", disabled: false, readOnly: false, attrs: {}, ouvintes: {} }, extra || {});
  e.setAttribute = function (k, v) { e.attrs[k] = String(v); };
  e.getAttribute = function (k) { return Object.prototype.hasOwnProperty.call(e.attrs, k) ? e.attrs[k] : null; };
  e.addEventListener = function (t, f) { e.ouvintes[t] = f; };
  e.focus = function () { e.focado = true; };
  e.classList = { add: function () {}, remove: function () {}, toggle: function () {} };
  e.querySelectorAll = function () { return []; };
  return e;
}
function contexto(ids, respostaPatch, opcoes) {
  opcoes = opcoes || {};
  var els = {};
  ids.forEach(function (id) { els[id] = elemento(id); });
  var idas = [];
  var guardado = {};
  var pedidos = [];
  var ctx = {
    console: console, Promise: Promise, URLSearchParams: URLSearchParams, Date: Date, Math: Math, JSON: JSON, setTimeout: setTimeout,
    document: { getElementById: function (id) { return els[id] || null; }, querySelectorAll: function () { return []; } },
    location: { search: "?tema=escuro", hostname: "nexusnew.lol", pathname: "/nexus-v2/hoje.html", assign: function (u) { idas.push(u); }, replace: function (u) { idas.push(u); } },
    navigator: { onLine: opcoes.offline ? false : true },
    localStorage: { getItem: function (k) { return guardado[k] || null; }, setItem: function (k, v) { guardado[k] = String(v); }, removeItem: function (k) { delete guardado[k]; }, get length() { return Object.keys(guardado).length; }, key: function (i) { return Object.keys(guardado)[i]; } },
    sessionStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {}, length: 0, key: function () { return null; } },
    fetch: function (url, pedido) {
      pedidos.push([url, pedido]);
      var r = typeof respostaPatch === "function" ? respostaPatch(url, pedido) : respostaPatch;
      return Promise.resolve({ ok: r.status >= 200 && r.status < 300, status: r.status, headers: { get: function () { return "application/json"; } }, json: function () { return Promise.resolve(r.corpo || {}); }, text: function () { return Promise.resolve(JSON.stringify(r.corpo || {})); } });
    }
  };
  ctx.window = ctx;
  localStorageToken(ctx);
  vm.createContext(ctx);
  vm.runInContext(ler("api.js"), ctx);
  vm.runInContext(ler("nota-limite.js"), ctx);
  vm.runInContext(opcoes.ctxJs || ctxJs, ctx);
  /* A pessoa é a 5 (o NexusAbas de verdade é conferido em checar-descricao-do-dono.js). */
  ctx.NexusAbas = { souDono: function (m) { return m.user_id === 5; } };
  return { ctx: ctx, els: els, idas: idas, guardado: guardado, pedidos: pedidos };
}
function localStorageToken(ctx) {
  ctx.localStorage.setItem("nexus_v2_token", "t");
}

/* ---------- 1. Pedido e interpretação ---------- */
async function casosDoPedido() {
  var erros = [];
  var a = contexto([], { status: 200, corpo: { saved: true, context: "É o app. Já tenho a tela de entrar.", message: "Contexto guardado." } });
  var r = await vm.runInContext('NexusContexto.guardar(7, "  É o app.\\n Já tenho a tela de entrar.  ")', a.ctx);
  function doContexto(lista) { return lista.filter(function (x) { return /\/context$/.test(x[0]); }); }
  function dasMissoes(lista) { return lista.filter(function (x) { return /\/api\/missions$/.test(x[0]); }); }
  var p = doContexto(a.pedidos)[0] || [];
  if (!/\/api\/missions\/7\/context$/.test(p[0] || "") || (p[1] || {}).method !== "PATCH") erros.push("guardar: PATCH /api/missions/:id/context");
  if ((p[1] || {}).body !== '{"context":"É o app. Já tenho a tela de entrar."}') erros.push("guardar: o corpo é { context } limpo");
  if (r.tipo !== "ok" || r.texto !== "Descrição guardada.") erros.push("guardar: 200 saved é ok, com a frase do site");
  var b = contexto([], { status: 200, corpo: { saved: true, context: null } });
  await vm.runInContext('NexusContexto.guardar(7, "   ")', b.ctx);
  if (((doContexto(b.pedidos)[0] || [])[1] || {}).body !== '{"context":""}') erros.push("guardar vazio: vai vazio (apaga)");
  var casos = [
    [{ status: 200, corpo: { saved: false, crisis: true } }, "crise"],
    [{ status: 404, corpo: { error: "Não encontrado." } }, "indisponivel"],
    [{ status: 405, corpo: {} }, "indisponivel"],
    [{ status: 503, corpo: { code: "context_unavailable" } }, "indisponivel"],
    [{ status: 400, corpo: { error: "O contexto passou de 280 caracteres. Encurte um pouco e envie de novo." } }, "erro"],
    [{ status: 500, corpo: {} }, "erro"]
  ];
  for (var c of casos) {
    var d = contexto([], c[0]);
    var res = await vm.runInContext('NexusContexto.guardar(7, "x")', d.ctx);
    if (res.tipo !== c[1]) erros.push("guardar " + c[0].status + ": esperado " + c[1] + ", veio " + res.tipo);
    if (c[1] === "indisponivel" && res.texto !== "Ainda não dá para guardar a descrição. Tente de novo mais tarde.") erros.push("servidor antigo: aviso calmo");
    if (c[0].status === 400 && res.texto !== "O contexto passou de 280 letras. Encurte um pouco e envie de novo.") erros.push("400: a frase do servidor, com «letras» no lugar de «caracteres»");
    if (d.idas.length) erros.push("guardar " + c[0].status + ": não troca de tela sozinho");
  }
  var off = contexto([], { status: 200, corpo: {} }, { offline: true });
  var ro = await vm.runInContext('NexusContexto.guardar(7, "x")', off.ctx);
  if (ro.tipo !== "semRede" || doContexto(off.pedidos).length) erros.push("sem internet: nada é enviado");
  /* Criar missão: context só com texto. */
  var e = contexto([], { status: 201, corpo: { mission: { id: 1 } } });
  await vm.runInContext('NexusApi.criarMissao({ title: "t", category: "outro", daily_minimum: "m", why_it_matters: "p", proof_mode: "text_note", context: "  " })', e.ctx);
  await vm.runInContext('NexusApi.criarMissao({ title: "t", category: "outro", daily_minimum: "m", why_it_matters: "p", proof_mode: "text_note", context: " É o app. " })', e.ctx);
  var criados = dasMissoes(e.pedidos);
  if (criados.length !== 2 || /"context"/.test(criados[0][1].body) || JSON.parse(criados[1][1].body).context !== "É o app.") erros.push("criar: context só com texto, limpo");
  return erros;
}

/* ---------- 2. Hoje: needs_context ---------- */
var IDS_HOJE = ["assistente", "assistente-resposta", "assistente-limite", "assistente-form", "assistente-pergunta", "assistente-enviar", "assistente-aviso", "assistente-ajuda", "assistente-troca", "assistente-feita", "urso-hoje",
  "assistente-contexto", "assistente-contexto-pergunta", "assistente-contexto-campo", "assistente-contexto-contador", "assistente-contexto-limite", "assistente-contexto-alerta", "assistente-contexto-guardar", "assistente-contexto-ok", "assistente-de-novo"];
var PEDIDO_CTX = { answer: "Antes, me conte em duas linhas: o que é «Projeto» e onde você está?", context_question: "Antes, me conte em duas linhas: o que é «Projeto» e onde você está?", source: "needs_context", needs_context: true };
async function rodarHoje(fonteAss, respostaPatch, perguntaResposta) {
  var a = contexto(IDS_HOJE, respostaPatch);
  var perguntas = [];
  var respostas = perguntaResposta.slice();
  a.ctx.NexusAbas = { emDev: function () { return false; }, assistenteAtivo: function () { return true; } };
  vm.runInContext(fonteAss, a.ctx);
  a.ctx.NexusApi.perguntarAssistente = function (id, texto) { perguntas.push(texto); return Promise.resolve({ ok: true, dados: respostas.shift() }); };
  a.ctx.NexusAssistente.preparar({ modo: "solo", id: 7, souDono: true }, false);
  a.els["assistente-pergunta"].value = "o que eu pesquiso para estudar melhor?";
  await a.els["assistente-form"].ouvintes.submit({ preventDefault: function () {} });
  a.perguntas = perguntas;
  return a;
}
async function casosDoHoje(fonteAss) {
  var erros = [];
  var a = await rodarHoje(fonteAss, { status: 200, corpo: { saved: true, context: "É o app que estou criando." } }, [PEDIDO_CTX, { answer: "resposta", source: "openai" }]);
  if (!a.els["assistente-form"].hidden || a.els["assistente-contexto"].hidden) erros.push("needs_context: o quadrinho fica no lugar do campo");
  if (a.els["assistente-contexto-pergunta"].textContent !== PEDIDO_CTX.context_question) erros.push("needs_context: a pergunta do Nexus aparece (textContent)");
  if (a.els["assistente-resposta"].textContent) erros.push("needs_context: a pergunta não vira resposta");
  if (a.els["assistente-limite"].textContent !== "Restam 4 respostas hoje.") erros.push("needs_context: não gasta resposta");
  if (!a.els["assistente-contexto-campo"].focado) erros.push("needs_context: o foco vai ao campo");
  a.els["assistente-contexto-campo"].value = "É o app que estou criando.";
  await a.els["assistente-contexto"].ouvintes.submit({ preventDefault: function () {} });
  var p = a.pedidos.filter(function (x) { return /\/context$/.test(x[0]); })[0];
  if (!p || p[1].body !== '{"context":"É o app que estou criando."}') erros.push("guardar: PATCH com o texto");
  if (!a.els["assistente-contexto"].hidden || a.els["assistente-form"].hidden) erros.push("guardado: volta o campo de pergunta");
  if (a.els["assistente-contexto-ok"].textContent !== "Descrição guardada." || a.els["assistente-contexto-ok"].hidden) erros.push("guardado: o aviso calmo");
  if (a.els["assistente-de-novo"].textContent !== "Perguntar de novo: “o que eu pesquiso para estudar melhor?”") erros.push("«Perguntar de novo» mostra qual pergunta volta");
  if (a.els["assistente-de-novo"].hidden || !a.els["assistente-de-novo"].focado) erros.push("guardado: «Perguntar de novo» aparece com o foco");
  await a.ctx.NexusAssistente.perguntarDeNovo();
  if (a.perguntas.join("|") !== "o que eu pesquiso para estudar melhor?|o que eu pesquiso para estudar melhor?") erros.push("«Perguntar de novo» reenvia a mesma pergunta");
  if (a.els["assistente-resposta"].textContent !== "resposta" || !a.els["assistente-de-novo"].hidden) erros.push("depois de perguntar de novo, a resposta aparece");
  if (a.els["assistente-limite"].textContent !== "Restam 3 respostas hoje.") erros.push("só a resposta da IA gasta (4 → 3)");
  Object.keys(a.guardado).forEach(function (k) {
    if (/estudar melhor|app que estou/.test(a.guardado[k])) erros.push("nada da conversa nem do contexto fica no aparelho");
  });

  /* Missão terminada (409 mission_ended do PR 64): frase calma, sem gastar, campo continua. */
  var t = contexto(IDS_HOJE, { status: 200, corpo: {} });
  t.ctx.NexusAbas = { emDev: function () { return false; }, assistenteAtivo: function () { return true; } };
  vm.runInContext(fonteAss, t.ctx);
  t.ctx.NexusApi.perguntarAssistente = function () { return Promise.resolve({ ok: false, status: 409, erro: "Esta missão já terminou, então o Grande Irmão não responde mais sobre ela. Para ele te acompanhar, comece uma missão nova.", dados: { code: "mission_ended", source: "mission_ended" } }); };
  t.ctx.NexusAssistente.preparar({ modo: "solo", id: 7, souDono: true }, false);
  t.els["assistente-pergunta"].value = "e agora?";
  await t.els["assistente-form"].ouvintes.submit({ preventDefault: function () {} });
  if (t.els["assistente-resposta"].textContent !== "Esta missão já terminou, então o Grande Irmão não responde mais sobre ela. Para ele te acompanhar, comece uma missão nova.") erros.push("missão terminada: a frase do servidor aparece");
  if (t.els["assistente-limite"].textContent !== "Restam 4 respostas hoje." || t.els["assistente-form"].hidden || t.els["assistente-enviar"].disabled) erros.push("missão terminada: não gasta resposta e o campo continua");
  var c = await rodarHoje(fonteAss, { status: 200, corpo: { saved: false, crisis: true } }, [PEDIDO_CTX]);
  c.els["assistente-contexto-campo"].value = "texto de teste";
  await c.els["assistente-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (c.els["assistente-contexto-campo"].value || c.idas.join() !== "crise.html?tema=escuro") erros.push("crise no contexto: limpa o campo e abre a ajuda");
  if (c.els["assistente-feita"].textContent) erros.push("crise no contexto: a pergunta esperando sai da tela");

  var v = await rodarHoje(fonteAss, { status: 404, corpo: {} }, [PEDIDO_CTX]);
  v.els["assistente-contexto-campo"].value = "É o app.";
  await v.els["assistente-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (v.els["assistente-contexto-alerta"].hidden || v.els["assistente-contexto-alerta"].textContent !== "Ainda não dá para guardar a descrição. Tente de novo mais tarde.") erros.push("servidor antigo (404): aviso calmo no quadrinho");
  if (v.els["assistente-contexto"].hidden || v.els["assistente-contexto-campo"].value !== "É o app.") erros.push("servidor antigo: o texto fica no campo");
  return erros;
}

/* ---------- 3. Missão ---------- */
var IDS_MISSAO = ["contexto-missao", "contexto-titulo", "contexto-texto", "btn-editar-contexto", "form-contexto", "campo-contexto", "contexto-contador", "contexto-limite", "contexto-alerta", "btn-guardar-contexto", "btn-cancelar-contexto", "contexto-ok"];
async function casosDaMissao(fonte) {
  var erros = [];
  var a = contexto(IDS_MISSAO, { status: 200, corpo: { saved: true, context: "Já tenho a tela de entrar." } }, { ctxJs: fonte });
  a.ctx.NexusContexto.pintarNaMissao({ user_id: 5, id: 7 });
  if (a.els["contexto-missao"].hidden || a.els["contexto-texto"].textContent !== "Sem descrição ainda. Com ela, o Grande Irmão responde melhor." || a.els["btn-editar-contexto"].textContent !== "Escrever a descrição") erros.push("Missão sem contexto: diz que falta e oferece escrever");
  a.els["btn-editar-contexto"].ouvintes.click();
  if (a.els["form-contexto"].hidden || !a.els["campo-contexto"].focado) erros.push("Missão: editar abre o campo com foco");
  a.els["campo-contexto"].value = "Já tenho a tela de entrar.";
  await a.els["form-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (a.els["contexto-texto"].textContent !== "Já tenho a tela de entrar." || !a.els["form-contexto"].hidden || a.els["btn-editar-contexto"].textContent !== "Editar a descrição") erros.push("Missão: guardado mostra o texto novo");
  var b = contexto(IDS_MISSAO, { status: 200, corpo: { saved: false, crisis: true } }, { ctxJs: fonte });
  b.ctx.NexusContexto.pintarNaMissao({ user_id: 5, id: 7, context: "antes" });
  b.els["btn-editar-contexto"].ouvintes.click();
  if (b.els["campo-contexto"].value !== "antes") erros.push("Missão: editar começa com o contexto atual");
  b.els["campo-contexto"].value = "texto de teste";
  await b.els["form-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (b.els["campo-contexto"].value || b.idas.join() !== "crise.html?tema=escuro") erros.push("Missão, crise: limpa e abre a ajuda");
  /* Esvaziar e guardar: apaga, sem «guardado» em cima de «Sem contexto ainda». */
  var v = contexto(IDS_MISSAO, { status: 200, corpo: { saved: true, context: null, message: "Contexto guardado." } }, { ctxJs: fonte });
  v.ctx.NexusContexto.pintarNaMissao({ user_id: 5, id: 7, context: "antes" });
  v.els["btn-editar-contexto"].ouvintes.click();
  v.els["campo-contexto"].value = "   ";
  v.els["btn-editar-contexto"].focado = false;
  await v.els["form-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (v.els["contexto-ok"].hidden || v.els["contexto-ok"].textContent !== "Descrição apagada." || v.els["contexto-texto"].textContent !== "Sem descrição ainda. Com ela, o Grande Irmão responde melhor.") erros.push("Missão, esvaziar: «Descrição apagada.», nunca «guardada»");
  /* Missão encerrada (409 mission_ended): a frase aprovada, nada muda. */
  var f = contexto(IDS_MISSAO, { status: 409, corpo: { error: "x", code: "mission_ended" } }, { ctxJs: fonte });
  f.ctx.NexusContexto.pintarNaMissao({ user_id: 5, id: 7 });
  f.els["btn-editar-contexto"].ouvintes.click();
  f.els["campo-contexto"].value = "texto";
  await f.els["form-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (f.els["contexto-alerta"].hidden || f.els["contexto-alerta"].textContent !== "Esta missão já terminou, então a descrição não é guardada. Para o Grande Irmão te acompanhar, comece uma missão nova.") erros.push("Missão encerrada (409): a frase aprovada");
  var c = contexto(IDS_MISSAO, { status: 404, corpo: {} }, { ctxJs: fonte });
  c.ctx.NexusContexto.pintarNaMissao({ user_id: 5, id: 7 });
  c.els["btn-editar-contexto"].ouvintes.click();
  c.els["campo-contexto"].value = "x";
  await c.els["form-contexto"].ouvintes.submit({ preventDefault: function () {} });
  if (c.els["contexto-alerta"].hidden || c.els["contexto-texto"].textContent !== "Sem descrição ainda. Com ela, o Grande Irmão responde melhor.") erros.push("Missão, servidor antigo: aviso calmo e nada muda");
  return erros;
}

(async function () {
  try {
    falhas = falhas.concat(await casosDoPedido());
    falhas = falhas.concat(await casosDoHoje(assJs));
    falhas = falhas.concat(await casosDaMissao(ctxJs));
    var mutantes = [
      ["Hoje", "missão terminada vira erro genérico", assJs.replace('if (pedido && pedido.status === 409 && pedido.dados && pedido.dados.code === "mission_ended") {', 'if (false) {')],
      ["Hoje", "needs_context gasta resposta", assJs.replace('    if (dados.source === "needs_context" || dados.needs_context === true) return usoAntes;\n', "")],
      ["Hoje", "«Perguntar de novo» esquece a pergunta", assJs.replace("    campo.value = pendente;\n", "")],
      ["Hoje", "crise no contexto não limpa o campo", assJs.replace('      /* Nada foi gravado: o campo e a pergunta esperando saem, e a ajuda abre. */\n      if (campo) campo.value = "";\n', "")],
      ["Missão", "esvaziar mostra «guardada» (contradição)", ctxJs.replace("texto: guardado ? TEXTOS.guardado : TEXTOS.apagada", "texto: TEXTOS.guardado")],
      ["Missão", "crise na Missão não abre a ajuda", ctxJs.replace("      contadorNaMissao();\n      abrirAjuda();\n", "      contadorNaMissao();\n")]
    ];
    for (var m of mutantes) {
      var original = m[0] === "Hoje" ? assJs : ctxJs;
      if (m[2] === original) { falhas.push("caso negado não mudou nada (ajuste a checagem): " + m[1]); continue; }
      var erros = m[0] === "Hoje" ? await casosDoHoje(m[2]) : await casosDaMissao(m[2]);
      if (!erros.length) falhas.push("caso negado não reprovou: " + m[1]);
    }
  } catch (e) {
    falhas.push("não deu para rodar: " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e));
  }
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: descrição fora do começo, no Hoje (needs_context sem gastar, perguntar de novo, crise, servidor antigo) e na Missão, com casos negados");
})();
