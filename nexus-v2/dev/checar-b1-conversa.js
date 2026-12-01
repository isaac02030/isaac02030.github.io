/* Bug B1 (30/11): a conversa «Nexus» no Hoje.
   1. A pergunta enviada aparece acima da resposta (textContent), e nada dela
      fica no aparelho.
   2. Campo com dica curta e uma linha dizendo para que serve; o aviso de IA
      aprovado continua.
   3. O contador muda com o servidor: «uses_left» se vier; senão só a resposta
      da IA conta; resposta reserva (source: "fallback") não diminui.
   4. Crise: a pergunta some da tela, o campo fica vazio e a ajuda aparece.
   5. Uma luz só no Hoje: «Enviar» é secundário; a luz é o «Registrar o dia».
   Roda o assistente.js de verdade num DOM falso, com casos negados e mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-b1-conversa.js */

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

/* ---------- Estrutura ---------- */
var html = ler("hoje.html");
var secao = html.slice(html.indexOf('<section class="assistente"'), html.indexOf("</section>", html.indexOf('<section class="assistente"')));
if (!/<button class="btn btn-secundario assistente-enviar" id="assistente-enviar" type="submit" aria-busy="false">Enviar<\/button>/.test(secao)) falhas.push("«Enviar» é secundário (a luz do Hoje é o «Registrar o dia»)");
if (/btn-primario|btn-luz/.test(semComentarios(secao))) falhas.push("a conversa não pode ter botão principal nem luz");
if ((semComentarios(ler("hoje.js")).match(/btn-luz/g) || []).length !== 1) falhas.push("o Hoje continua com uma luz só («Registrar o dia»)");
if (!/placeholder="Sua pergunta sobre a missão"/.test(secao)) falhas.push("falta a dica curta no campo");
if (secao.indexOf('id="assistente-explica">Pergunte o que travou na missão. A resposta parte do seu contrato.</p>') === -1) falhas.push("falta a linha de para que serve");
if (!/aria-describedby="assistente-explica"/.test(secao)) falhas.push("o campo aponta a linha de para que serve");
if (secao.indexOf("Isso é uma IA. Ela acompanha a missão, não substitui gente de verdade.") === -1) falhas.push("o aviso de IA aprovado continua na conversa");
var ordem = ["assistente-troca", "assistente-resposta", "assistente-form"].map(function (id) { return secao.indexOf('id="' + id + '"'); });
if (ordem.some(function (i) { return i === -1; }) || !(ordem[0] < ordem[1] && ordem[1] < ordem[2])) falhas.push("a pergunta vem acima da resposta, e o campo depois");
var js = ler("assistente.js");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js))) falhas.push("assistente.js: texto só por textContent");
if (ler("sw.js").indexOf('CACHE = "nexus-v2-v69"') === -1) falhas.push("o cache não está em nexus-v2-v69");

/* ---------- DOM falso ---------- */
function montar(fonte, resposta, opcoes) {
  opcoes = opcoes || {};
  var els = {};
  function el(id, extra) {
    els[id] = Object.assign({ id: id, hidden: false, textContent: "", value: "", disabled: false, readOnly: false, attrs: {},
      classes: {}, setAttribute: function (k, v) { this.attrs[k] = String(v); }, getAttribute: function (k) { return this.attrs[k] || null; },
      focus: function () { focado = id; }, addEventListener: function (t, f) { this["on" + t] = f; } }, extra || {});
    els[id].classList = { add: function (c) { els[id].classes[c] = true; }, remove: function (c) { delete els[id].classes[c]; } };
    return els[id];
  }
  var focado = "";
  ["assistente", "assistente-resposta", "assistente-limite", "assistente-form", "assistente-pergunta", "assistente-enviar", "assistente-aviso", "assistente-ajuda", "assistente-troca", "assistente-feita", "urso-hoje"].forEach(function (id) { el(id); });
  els["assistente-troca"].hidden = true;
  var guardado = {};
  var ctx = {
    console: console, Promise: Promise, URLSearchParams: URLSearchParams, Date: Date, Math: Math, JSON: JSON,
    document: { getElementById: function (id) { return els[id] || null; } },
    location: { search: "" },
    navigator: { onLine: opcoes.offline ? false : true },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(guardado, k) ? guardado[k] : null; },
      setItem: function (k, v) { guardado[k] = String(v); }
    },
    NexusAbas: { emDev: function () { return false; }, assistenteAtivo: function () { return true; } },
    NexusApi: { perguntarAssistente: function () { return resposta; } }
  };
  ctx.window = ctx;
  if (opcoes.usoInicial != null) guardado.nexus_v2_assistente_uso = JSON.stringify({ dia: new Date().toISOString().slice(0, 10), n: opcoes.usoInicial });
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  ctx.NexusAssistente.preparar({ modo: "solo", id: 7 }, false);
  return { els: els, guardado: guardado, foco: function () { return focado; }, ctx: ctx };
}
async function perguntar(fonte, dados, opcoes) {
  var pronto;
  var promessa = new Promise(function (r) { pronto = r; });
  var a = montar(fonte, promessa, opcoes);
  a.els["assistente-pergunta"].value = "como encaixo o mínimo hoje?";
  var envio = a.els["assistente-form"].onsubmit({ preventDefault: function () {} });
  a.durante = {
    botao: a.els["assistente-enviar"].disabled, ocupado: a.els["assistente-enviar"].attrs["aria-busy"],
    feita: a.els["assistente-feita"].textContent, troca: a.els["assistente-troca"].hidden, campo: a.els["assistente-pergunta"].value
  };
  pronto(dados);
  await envio;
  return a;
}
var PERGUNTA = "como encaixo o mínimo hoje?";
function nadaGuardado(a, nome, erros) {
  Object.keys(a.guardado).forEach(function (k) {
    if (a.guardado[k].indexOf("encaixo") !== -1 || a.guardado[k].indexOf("resposta da IA") !== -1) erros.push(nome + ": a conversa foi guardada no aparelho");
  });
}
async function casos(fonte) {
  var erros = [];
  var a = await perguntar(fonte, { ok: true, dados: { answer: "resposta da IA", source: "openai" } });
  if (a.durante.botao !== true || a.durante.ocupado !== "true") erros.push("durante o envio, «Enviar» fica desligado");
  if (a.durante.feita !== PERGUNTA || a.durante.troca !== false || a.durante.campo !== "") erros.push("ao enviar, a pergunta aparece e o campo esvazia");
  if (a.els["assistente-feita"].textContent !== PERGUNTA || a.els["assistente-troca"].hidden) erros.push("IA: a pergunta fica acima da resposta");
  if (a.els["assistente-resposta"].textContent !== "resposta da IA") erros.push("IA: a resposta aparece");
  if (a.els["assistente-limite"].textContent !== "Você tem 3 respostas hoje.") erros.push("IA: o contador desce para 3 (veio «" + a.els["assistente-limite"].textContent + "»)");
  if (a.els["assistente-enviar"].disabled) erros.push("depois da resposta, «Enviar» volta");
  nadaGuardado(a, "IA", erros);

  a = await perguntar(fonte, { ok: true, dados: { answer: "texto reserva", source: "fallback", fallback_reason: "openai_unavailable" } });
  if (a.els["assistente-limite"].textContent !== "Você tem 4 respostas hoje.") erros.push("reserva: o contador não diminui");
  if (a.els["assistente-resposta"].textContent !== "texto reserva" || a.els["assistente-feita"].textContent !== PERGUNTA) erros.push("reserva: pergunta e resposta aparecem");

  a = await perguntar(fonte, { ok: true, dados: { answer: "ok", source: "openai", uses_left: 1 } });
  if (a.els["assistente-limite"].textContent !== "Você tem 1 resposta hoje.") erros.push("o número do servidor (uses_left) manda no contador");
  /* Reserva com uses_left: o servidor manda (não cai no contador local). */
  a = await perguntar(fonte, { ok: true, dados: { answer: "Agora não consigo responder perguntas. O que vale para hoje: texto", source: "fallback", fallback_reason: "openai_unavailable", uses_left: 2 } }, { usoInicial: 1 });
  if (a.els["assistente-limite"].textContent !== "Você tem 2 respostas hoje.") erros.push("reserva com uses_left: vale o número do servidor");
  if (a.els["assistente-feita"].textContent !== PERGUNTA || a.els["assistente-resposta"].textContent.indexOf("Agora não consigo") !== 0) erros.push("reserva: a pergunta aparece acima da resposta reserva, normal");
  /* uses_left 0 fecha o campo. */
  a = await perguntar(fonte, { ok: true, dados: { answer: "ok", source: "openai", uses_left: 0 } });
  if (!a.els["assistente-form"].hidden) erros.push("uses_left 0 fecha o campo");

  a = await perguntar(fonte, { ok: true, dados: { answer: "ok", source: "openai" } }, { usoInicial: 3 });
  if (!a.els["assistente-form"].hidden || a.els["assistente-aviso"].textContent !== "As 4 respostas de hoje acabaram. Amanhã tem mais.") erros.push("na 4.ª resposta, o campo some e o aviso diz que acabou");

  a = await perguntar(fonte, { ok: true, dados: { answer: "", source: "fallback", fallback_reason: "daily_limit" } });
  if (!a.els["assistente-form"].hidden || a.els["assistente-feita"].textContent) erros.push("limite do servidor: campo some e a pergunta não fica");

  a = await perguntar(fonte, { ok: true, dados: { crisis: true, source: "crisis", answer: "x" } });
  if (a.els["assistente-feita"].textContent || !a.els["assistente-troca"].hidden) erros.push("crise: a pergunta some da tela");
  if (a.els["assistente-pergunta"].value) erros.push("crise: o campo fica vazio");
  if (a.els["assistente-ajuda"].hidden || a.foco() !== "assistente-ajuda") erros.push("crise: a ajuda aparece e recebe o foco");
  if (!a.els["urso-hoje"].hidden || !a.els["assistente-form"].hidden) erros.push("crise: sem urso e sem campo");
  if (a.els["assistente-limite"].textContent !== "Você tem 4 respostas hoje.") erros.push("crise: o contador não muda");
  nadaGuardado(a, "crise", erros);

  a = await perguntar(fonte, { ok: false, status: 500, dados: {} });
  if (a.els["assistente-resposta"].textContent !== "Não foi possível responder agora. Tente de novo.") erros.push("erro: frase calma, sem detalhe técnico");
  if (a.els["assistente-limite"].textContent !== "Você tem 4 respostas hoje.") erros.push("erro: o contador não muda");

  a = await perguntar(fonte, { ok: true, dados: { answer: "texto fixo", source: "fallback", fallback_reason: "missing_api_key" } });
  if (a.els["assistente-resposta"].textContent !== "Não foi possível responder agora. Tente de novo.") erros.push("sem chave: o texto fixo não vira resposta da IA");

  var off = montar(fonte, Promise.resolve({ ok: true, dados: { answer: "x", source: "openai" } }), { offline: true });
  off.els["assistente-pergunta"].value = PERGUNTA;
  await off.els["assistente-form"].onsubmit({ preventDefault: function () {} });
  if (off.els["assistente-pergunta"].value !== PERGUNTA || off.els["assistente-aviso"].textContent !== "Sem internet. A pergunta não foi enviada.") erros.push("sem internet: a pergunta fica no campo e o aviso explica");
  return erros;
}

(async function () {
  try {
    falhas = falhas.concat(await casos(js));
    var mutantes = [
      ["reserva conta como resposta", js.replace('dados.source === "fallback" || ', "")],
      ["ignora o uses_left do servidor", js.replace("    if (restam !== null) return LIMITE - restam;\n", "")],
      ["crise deixa a pergunta na tela", js.replace('    /* A pergunta que disparou a crise não fica na tela. */\n    mostrarPergunta("");\n', "")],
      ["a pergunta não aparece", js.replace("    mostrarPergunta(texto);\n", "")],
      ["botão livre durante o envio", js.replace("      botao.disabled = ligar;\n", "")]
    ];
    for (var m of mutantes) {
      if (m[1] === js) falhas.push("caso negado não mudou nada (ajuste a checagem): " + m[0]);
      else if (!(await casos(m[1])).length) falhas.push("caso negado não reprovou: " + m[0]);
    }
  } catch (e) {
    falhas.push("não deu para rodar a conversa: " + e.message);
  }
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: conversa do Nexus mostra a pergunta, contador pelo servidor (reserva não conta), crise limpa e uma luz só, com casos negados");
})();
