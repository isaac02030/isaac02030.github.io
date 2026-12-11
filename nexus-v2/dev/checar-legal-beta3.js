/* Textos legais beta-3 (decisão de 01/12, «Sim nas três»): a Anthropic
   (Claude) no lugar da OpenAI, processamento nos EUA, nome único «Grande
   Irmão», contexto da missão com prazo e como apagar, e novo aceite.
   - termos.html e privacidade.html são gerados pelo gerador do conselho
     (nunca editados à mão) a partir de legal-textos.js (versão e data);
   - o site manda beta-3 no cadastro e na reaceitação;
   - a tela chama o assistente só de «Grande Irmão» e avisa no campo do
     contexto que ele vai à Anthropic.
   Casos negados: versão antiga, OpenAI de volta, «assistente Nexus».
   Rode na raiz do repositório: node nexus-v2/dev/checar-legal-beta3.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];
function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8");
}
function semMarcas(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
}

function conferirVersao(fonte) {
  var janela = {};
  vm.runInNewContext(fonte, { window: janela, document: { querySelectorAll: function () { return []; } } });
  var L = janela.NexusLegal || {};
  var erros = [];
  if (L.VERSAO_TERMOS !== "beta-3" || L.VERSAO_PRIVACIDADE !== "beta-3") erros.push("legal-textos.js: as versões são beta-3 (novo aceite)");
  if (L.DATA_VERSAO !== "01/12/2026") erros.push("legal-textos.js: vale a partir de 01/12/2026");
  return erros;
}
var legal = ler("legal-textos.js");
falhas = falhas.concat(conferirVersao(legal));
if (!conferirVersao(legal.replace('var VERSAO_TERMOS = "beta-3";', 'var VERSAO_TERMOS = "beta-2";')).length) falhas.push("caso negado não reprovou: versão antiga");

function conferirPaginas(termos, privacidade) {
  var erros = [];
  var t = semMarcas(termos);
  var p = semMarcas(privacidade);
  /* Os Termos continuam de 01/12; a Privacidade tem o ajuste menor de 11/12 (frase da 022), na mesma beta-3. */
  [["termos.html", t, "01/12/2026"], ["privacidade.html", p, "11/12/2026"]].forEach(function (par) {
    if (/OpenAI/i.test(par[1])) erros.push(par[0] + ": a OpenAI saiu");
    if (/assistente [“"]?Nexus/.test(par[1])) erros.push(par[0] + ": o assistente se chama só Grande Irmão");
    if (!/Anthropic/.test(par[1])) erros.push(par[0] + ": nomeia a Anthropic");
    if (!/Grande Irmão/.test(par[1])) erros.push(par[0] + ": nomeia o Grande Irmão");
    if (par[1].indexOf("beta-3") === -1 || par[1].indexOf("em vigor desde " + par[2]) === -1) erros.push(par[0] + ": versão beta-3 e data " + par[2] + " na página");
    if (/\[(CONFERIR|DESCONHECIDO|DECIDIR|LACUNA)/i.test(par[1])) erros.push(par[0] + ": marcador interno no texto público");
    /* Revisão do Argos (PR 69): nenhuma versão antiga no texto público (o
       consentimento da nota, «nota-beta-2», é outro texto e fica de fora). */
    if (/(^|[^-\w])beta-[0-2]\b/.test(par[1].replace(/nota-beta-2/g, ""))) erros.push(par[0] + ": sobrou uma versão antiga («beta-2») no texto público");
  });
  [
    "pedimos que o processamento fique nos EUA",
    "não usa o que enviamos para treinar modelos",
    "as perguntas que o assistente faz para pedir a descrição da sua missão não contam nesse limite",
    "as notas dos seus registros do dia nessa missão",
    "Na descrição da missão, não escreva diagnóstico, remédio ou doença",
    "Descrição da missão (até 280 caracteres)",
    "Apagado quando a missão termina ou em até 30 dias depois, ou antes, se você apagar o texto ou a conta",
    "para apagar a descrição da missão, abra a missão, esvazie o campo e guarde"
  ].forEach(function (trecho) {
    if (p.indexOf(trecho) === -1) erros.push("privacidade.html: falta «" + trecho + "»");
  });
  if (t.indexOf("o servidor envia à Anthropic (empresa dos EUA)") === -1) erros.push("termos.html: o envio à Anthropic");
  return erros;
}
var termos = ler("termos.html");
var privacidade = ler("privacidade.html");
falhas = falhas.concat(conferirPaginas(termos, privacidade));
if (!conferirPaginas(termos, privacidade.replace("Anthropic (assistente", "OpenAI (assistente")).length) falhas.push("caso negado não reprovou: OpenAI de volta");
if (!conferirPaginas(termos.replace("Política de Privacidade (beta-3)", "Política de Privacidade (beta-2)"), privacidade).length) falhas.push("caso negado não reprovou: «beta-2» nos Termos");
if (!conferirPaginas(termos, privacidade.replace("No beta não enviamos", "No beta-2 não enviamos")).length) falhas.push("caso negado não reprovou: «No beta-2» na Privacidade");
if (conferirPaginas(termos.replace("</main>", "<p>nota-beta-2</p></main>"), privacidade).length) falhas.push("o consentimento nota-beta-2 não pode reprovar");
if (!conferirPaginas(termos.replace("Grande Irmão", "Nexus"), privacidade.replace(/assistente “Grande Irmão”/g, "assistente “Nexus”")).length) falhas.push("caso negado não reprovou: assistente Nexus");

/* A tela: nome único e aviso no campo do contexto. */
var AVISO = "Não escreva diagnóstico, remédio ou doença aqui. O texto vai para a Anthropic, a empresa da IA, para o Grande Irmão responder.";
var ctx = {};
vm.runInNewContext(ler("contexto.js"), { window: ctx, navigator: {}, location: {}, URLSearchParams: URLSearchParams });
if (!ctx.NexusContexto || ctx.NexusContexto.TEXTOS.avisoSaude !== AVISO) falhas.push("contexto.js: o aviso de saúde aprovado");
if (/Nexus responde|assistente Nexus/.test(ler("contexto.js") + ler("dados-textos.js"))) falhas.push("os textos chamam o assistente de Grande Irmão");
if (ler("hoje.html").indexOf('id="assistente-titulo">Grande Irmão</h2>') === -1) falhas.push("Hoje: a conversa se chama Grande Irmão");
[["onboarding.html", "contexto-aviso-saude"], ["hoje.html", "assistente-contexto-aviso-saude"], ["missao.html", "contexto-aviso-saude"]].forEach(function (par) {
  var h = ler(par[0]);
  if (h.indexOf('id="' + par[1] + '"') === -1 || !/data-texto-contexto="avisoSaude"/.test(h)) falhas.push(par[0] + ": o aviso de saúde no campo do contexto");
  if (!new RegExp('aria-describedby="[^"]*' + par[1]).test(h)) falhas.push(par[0] + ": o campo aponta o aviso (aria-describedby)");
  if (h.indexOf(AVISO) !== -1) falhas.push(par[0] + ": o aviso fica num lugar só (contexto.js)");
  /* Revisão da Clara: acima do campo, com a mesma classe nas 3 telas. */
  var iAviso = h.indexOf('id="' + par[1] + '"');
  var iCampo = h.indexOf("<textarea", h.lastIndexOf("<", iAviso));
  var tagAviso = h.slice(h.lastIndexOf("<", iAviso), h.indexOf(">", iAviso));
  if (iCampo === -1 || iCampo < iAviso) falhas.push(par[0] + ": o aviso de saúde vem acima do campo");
  if (!/class="aviso-saude"/.test(tagAviso)) falhas.push(par[0] + ": o aviso usa a classe comum .aviso-saude");
});
var blocoAviso = (ler("base.css").match(/\.aviso-saude \{[^}]*\}/) || [""])[0];
if (!/font: var\(--text-body\);/.test(blocoAviso) || !/color: var\(--text\);/.test(blocoAviso) || /muted|danger/.test(blocoAviso)) falhas.push("base.css: o aviso de saúde em cor de texto e tamanho do corpo");
if (/contexto da missão|o contexto da sua missão|check-ins como contexto/.test(semMarcas(ler("privacidade.html")) + semMarcas(ler("termos.html")))) falhas.push("textos legais: «descrição» no lugar de «contexto» (decisão de 01/12)");
/* Revisão da Clara (2.ª rodada): sem «contexto» nem «salve» no que a pessoa lê
   (legais e textos das notas), o e-mail do rodapé com o ponto colado, o
   ícone de «Enviando…» parado com movimento reduzido e o risco de até 2 anos. */
var publico = semMarcas(ler("privacidade.html")) + " " + semMarcas(ler("termos.html"));
if (/contexto/i.test(publico)) falhas.push("textos legais: sobrou «contexto»");
if (/esvazie o campo e salve/.test(publico) || publico.indexOf("esvazie o campo e guarde") === -1) falhas.push("textos legais: «guarde», como o botão");
if (publico.indexOf("Se a segurança da Anthropic marcar uma mensagem como risco, ela pode guardar essa mensagem por até 2 anos.") === -1) falhas.push("privacidade: a frase aprovada dos 2 anos");
var dadosTextos = ler("dados-textos.js");
if (/como contexto/.test(dadosTextos)) falhas.push("dados-textos.js: as notas sem «contexto»");
["termos.html", "privacidade.html"].forEach(function (n) {
  if (!/<span class="linha-email"><a href="mailto:[^"]+">[^<]+<\/a>\.<\/span>/.test(ler(n))) falhas.push(n + ": e-mail do rodapé e ponto na mesma linha própria");
});
if (!/\.rodape-legal \.linha-email a \{[^}]*display: inline;/.test(ler("legal.css"))) falhas.push("legal.css: o link do e-mail do rodapé é inline");
if (!/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.spinner \{\s*animation: none;/.test(ler("base.css"))) falhas.push("base.css: o ícone de «Enviando…» para com movimento reduzido");
if (ler("sw.js").indexOf('CACHE = "nexus-v2-v82"') === -1) falhas.push("o cache não está em nexus-v2-v82");

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: textos legais beta-3 (Anthropic, EUA, Grande Irmão, contexto da missão), novo aceite e aviso no campo, com casos negados");
