/* Parte 8 (13/12): a área de feedback do site.
   1. O aviso fica acima do campo, com as frases aprovadas como propostas.
   2. O texto é puro (textContent), até 1000; o tipo é opcional.
   3. A lista do admin no Pulso: sem e-mail, id curto, data, tipo e texto.
   4. Nada daqui vai à IA.
   Rode na raiz do repositório: node nexus-v2/dev/checar-feedback.js */

var fs = require("fs");
var path = require("path");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(condicao, mensagem) {
  if (!condicao) falhas.push(mensagem);
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

var html = ler("feedback.html");
var js = ler("feedback.js");

var pulsoJs = ler("pulso.js");
var api = ler("api.js");
var ajustes = ler("ajustes.html");
var sw = ler("sw.js");

var posAviso = html.indexOf('id="aviso-feedback"');
var posCampo = html.indexOf('id="texto"');
quer(posAviso !== -1 && posCampo !== -1 && posAviso < posCampo, "o aviso fica acima do campo");
quer(html.indexOf("Só a equipe do Nexus lê. Não vai para a IA. Fica guardado 180 dias. Não escreva dados de saúde nem nomes de outras pessoas.") !== -1, "falta o aviso proposto");
quer(/id="texto"[^>]*maxlength="1000"/.test(html), "o campo precisa do limite de 1000");
["sugestao", "problema", "elogio"].forEach(function (kind) {
  quer(html.indexOf('data-kind="' + kind + '"') !== -1, "falta o tipo " + kind);
});
quer(/aria-pressed="false"/.test(html), "o tipo começa sem escolha");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js)), "feedback.js: texto só por textContent");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(pulsoJs)), "pulso.js: texto só por textContent");
quer(js.indexOf("NexusApi.enviarFeedback") !== -1, "o formulário não envia");
quer(/texto\.textContent = typeof item\.texto === "string"/.test(pulsoJs), "a lista não escreve o texto com textContent");
quer(pulsoJs.indexOf("email") === -1 && pulsoJs.indexOf("user_id") === -1, "a lista do admin não pode mostrar e-mail nem id de pessoa");
quer(pulsoJs.indexOf("String(item.id).slice(0, 6)") !== -1, "o id da lista é curto");
quer(pulsoJs.indexOf('sugestao: "Sugestão"') !== -1, "o tipo não aparece legível no Pulso");
quer(pulsoJs.indexOf('"Confirmar?"') !== -1, "o «Apagar» do Pulso não pede confirmação");
quer(pulsoJs.indexOf('"Não foi possível apagar agora. Tente de novo."') !== -1, "o «Apagar» do Pulso não mostra erro ao falhar");
quer(ler("feedback.js").indexOf('document.getElementById("form-feedback").hidden = true') !== -1, "depois de enviar o formulário não some");
var cssFeedback = ler("feedback.css");
quer(/\.aviso-feedback\s*\{[^}]*\}/.test(cssFeedback) && !/\.aviso-feedback\s*\{[^}]*border/.test(cssFeedback), "o aviso não pode parecer um campo (sem borda/caixa)");
quer(/#texto\s*\{[^}]*font: inherit/.test(cssFeedback), "o campo não herda a fonte da página");
quer(ler("feedback.js").indexOf('addEventListener("change", atualizarContador)') !== -1, "o contador não se atualiza fora do input");
quer(/#texto\s*\{[^}]*background: var\(--surface\)/.test(cssFeedback), "o campo não usa o fundo do tema no escuro");
quer(ajustes.indexOf('href="feedback.html"') !== -1 && ajustes.indexOf("Mandar uma opinião") !== -1, "Ajustes não tem «Mandar uma opinião»");
quer(/enviarFeedback: function/.test(api) && /feedbackAdmin: function/.test(api) && /apagarFeedback: function/.test(api), "faltam as chamadas na api.js");
quer(!/anthropic|assistant|grande-irmao/i.test(semComentarios(js) + semComentarios(pulsoJs)), "a área de feedback não fala com a IA");
quer(sw.indexOf('"./feedback.js"') !== -1 && sw.indexOf('"./feedback.html"') !== -1 && sw.indexOf('"./feedback.css"') !== -1, "o cache não guarda a área de feedback");
quer(sw.indexOf('CACHE = "nexus-v2-v112"') !== -1, "o cache não está em nexus-v2-v112");
quer(/PROPOSTA/.test(html), "o aviso tem de estar marcado como proposta");

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: feedback curto, aviso acima do campo, lista do admin sem e-mail e nada para a IA");
