/* Parte 3 (17/12): registrar ontem no site.
   1. Cartão no Hoje com os dois botões, só até as 12h, e antes da recuperação.
   2. Check-in manda for_day=yesterday; título, sucesso e aviso do par certos.
   3. Trilha marca o dia registrado depois (sem hora).
   4. Cache subido; texto puro; some na crise.
   Rode na raiz do repositório: node nexus-v2/dev/checar-registrar-ontem.js */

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

var html = ler("hoje.html");
var hojeJs = ler("hoje.js");
var checkinJs = ler("checkin.js");
var api = ler("api.js");
var css = ler("hoje.css");
var trilha = ler("trilha.js");
var sw = ler("sw.js");

/* Cartão */
quer(/id="cartao-ontem"/.test(html), "falta o cartão de ontem no Hoje");
quer(html.indexOf("Ontem ficou sem registro. Você fez?") !== -1, "falta a frase do cartão");
quer(/id="btn-registrar-ontem"/.test(html) && /id="btn-nao-ontem"/.test(html), "faltam os botões do cartão");
quer(/function podeRegistrarOntem\(modelo\)/.test(hojeJs), "falta a regra do cartão");
["modelo.missedYesterday !== true", "modelo.hojeFeito === true", "modelo.diaLivre === true", "faltas > 1", "new Date().getHours() < 12"].forEach(function (trecho) {
  quer(hojeJs.indexOf(trecho) !== -1, "a regra não confere: " + trecho);
});
quer(/modelo.recuperacao && modelo.diaLivre !== true && !podeRegistrarOntem\(modelo\)/.test(hojeJs), "o cartão não toma o lugar da recuperação antes das 12h");
quer(/#vista-dia:has\(\.assistente\.crise\) \.cartao-ontem/.test(css), "o cartão não some na crise");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(checkinJs)) && !/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs)), "texto sempre por textContent");

/* Check-in */
quer(/registrarDia\(missaoAtual\.id, notaEscrita\(\), ontemPedido\(\) \? "yesterday" : ""\)/.test(checkinJs), "o check-in não manda for_day");
quer(/corpo\.for_day = "yesterday"/.test(api), "a api.js não manda for_day");
quer(checkinJs.indexOf('"Registro de ontem"') !== -1, "o título não diz ontem");
quer(checkinJs.indexOf('"Ontem registrado. Obrigado por voltar."') !== -1, "o sucesso não diz ontem");
quer(/\^\(parceiro\|duo\|rival\)\$/.test(checkinJs), "o aviso do par não é só Duo/Rival");

/* Trilha */
quer(/loggedLate: item\.logged_late === true/.test(ler("registro-dias.js")), "a trilha não lê a marca");
quer(/tardio/.test(trilha) && /Registrado depois/.test(trilha), "a trilha não mostra o registrado depois");

quer(sw.indexOf('CACHE = "nexus-v2-v93"') !== -1, "o cache não está em nexus-v2-v93");

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: registrar ontem no Hoje e no check-in, marca na trilha, some na crise e sem hora visível");
