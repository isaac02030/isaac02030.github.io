/* «Começou em 1 de dez.» no cartão do Hoje e no cabeçalho da missão.
   A data sai de started_at, no fuso do aparelho, com Intl pt-BR.
   Sem data, data vazia ou inválida, a linha some. Nada de «Invalid Date».
   Rode na raiz do repositório: node nexus-v2/dev/checar-data-inicio.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

var diasSrc = ler("dias-da-missao.js");
var janela = {};
vm.runInNewContext(diasSrc, { window: janela });
var D = janela.NexusDias;

var PREFIXO = "Começou em ";
var ESPERADO = {
  "2026-12-01T23:30:00Z|America/Sao_Paulo": "1 de dez.",
  "2026-12-01T23:30:00Z|Europe/Lisbon": "1 de dez.",
  "2026-12-02T01:00:00Z|America/Sao_Paulo": "1 de dez.",
  "2026-12-02T01:00:00Z|Europe/Lisbon": "2 de dez."
};

Object.keys(ESPERADO).forEach(function (chave) {
  var partes = chave.split("|");
  var data = partes[0];
  var fuso = partes[1];
  var texto = D.textoComecouEm(data, fuso);
  quer(texto === PREFIXO + ESPERADO[chave], fuso + " " + data + " deu «" + texto + "»");
});

/* O fuso do aparelho entra quando a tela não manda um fuso. */
var noAparelho = D.textoComecouEm("2026-12-01T15:00:00Z");
quer(noAparelho.indexOf(PREFIXO) === 0 && noAparelho !== PREFIXO, "sem fuso fixo a frase não saiu");
quer(noAparelho.indexOf("Invalid Date") === -1, "sem fuso fixo apareceu Invalid Date");

[null, undefined, "", "   ", "lixo", "Invalid Date", {}, [], true].forEach(function (valor) {
  var texto = D.textoComecouEm(valor);
  quer(texto === "", "com " + JSON.stringify(valor) + " a linha não sumiu: «" + texto + "»");
});

var elVazio = { textContent: "sobrou", hidden: false };
D.pintarComecouEm(elVazio, null);
quer(elVazio.textContent === "" && elVazio.hidden === true, "sem started_at a linha não foi escondida");

var elData = { textContent: "", hidden: true };
D.pintarComecouEm(elData, "2026-12-01T15:00:00Z");
quer(elData.hidden === false && elData.textContent.indexOf(PREFIXO) === 0, "com started_at a linha não apareceu");

/* Caso negado: se a linha vazia não for escondida, a checagem tem de reprovar. */
var mutante = diasSrc.replace("elemento.hidden = !texto;", "elemento.hidden = false;");
if (mutante === diasSrc) falhas.push("caso negado não mudou nada (ajuste a checagem)");
else {
  var janelaRuim = {};
  vm.runInNewContext(mutante, { window: janelaRuim });
  var elRuim = { textContent: "sobrou", hidden: true };
  janelaRuim.NexusDias.pintarComecouEm(elRuim, null);
  quer(elRuim.hidden === false, "caso negado não reprovou: linha sem data continuou escondida");
  quer(elVazio.hidden === true && elVazio.textContent === "", "a função de verdade mostrou a linha sem data");
}

quer(diasSrc.indexOf('new Intl.DateTimeFormat("pt-BR", opcoes)') !== -1, "falta Intl pt-BR");
quer(diasSrc.indexOf('day: "numeric", month: "short"') !== -1, "falta day numeric e month short");
quer(diasSrc.indexOf('return "Começou em " + texto;') !== -1, "o texto não é exatamente «Começou em » + data");
quer(/opcoes\.timeZone = fuso/.test(diasSrc), "a checagem não consegue fixar o fuso");

var hojeHtml = ler("hoje.html");
var hojeJs = ler("hoje.js");
var hojeCss = ler("hoje.css");
var missaoHtml = ler("missao.html");
var missaoJs = ler("missao.js");
var missaoCss = ler("missao.css");

quer(/<p class="inicio-missao" id="inicio-missao" hidden><\/p>/.test(hojeHtml), "Hoje: falta a linha escondida no cartão");
quer(hojeHtml.indexOf('class="cartao-missao"') !== -1 && hojeHtml.indexOf('class="cartao-missao"') < hojeHtml.indexOf('id="inicio-missao"'), "Hoje: a data não está no cartão");
quer(hojeHtml.indexOf('id="inicio-missao"') < hojeHtml.indexOf("O mínimo de hoje:"), "Hoje: a data ficou depois do mínimo");
quer(hojeJs.indexOf('NexusDias.pintarComecouEm(document.getElementById("inicio-missao"), modelo.inicio)') !== -1, "Hoje: não pinta a data do aparelho");
quer(hojeJs.indexOf('inicio: typeof missao.started_at === "string" ? missao.started_at : ""') !== -1, "Hoje: não lê started_at");

quer(/<p class="inicio-missao" id="inicio-missao" hidden><\/p>/.test(missaoHtml), "Missão: falta a linha escondida no cabeçalho");
quer(missaoHtml.indexOf('class="cabeca"') < missaoHtml.indexOf('id="inicio-missao"'), "Missão: a data não está no cabeçalho");
quer(missaoJs.indexOf('NexusDias.textoComecouEm(modelo.inicio)') !== -1, "Missão: não pinta a data do aparelho");
quer(missaoJs.indexOf('inicio: typeof missao.started_at === "string" ? missao.started_at : ""') !== -1, "Missão: não lê started_at");
quer(missaoJs.indexOf("mostrarLinha(\"inicio-missao\"") !== -1, "Missão: a linha vazia não some");

function regra(css, seletor) {
  var i = css.indexOf(seletor);
  if (i === -1) return "";
  return css.slice(i, css.indexOf("}", i));
}

[".inicio-missao", ".cabeca-missao"].forEach(function (seletor) {
  var bloco = seletor === ".cabeca-missao" ? regra(hojeCss, seletor) : regra(hojeCss, ".inicio-missao");
  if (seletor === ".cabeca-missao") {
    quer(bloco.indexOf("flex-direction: column") !== -1, "Hoje: o título e a data não empilham");
  }
});
var blocoHoje = regra(hojeCss, ".inicio-missao");
var blocoMissao = regra(missaoCss, ".missao .inicio-missao");
[blocoHoje, blocoMissao].forEach(function (bloco, i) {
  var nome = i === 0 ? "Hoje" : "Missão";
  quer(bloco.indexOf("var(--text-small)") !== -1, nome + ": a data não usa o texto pequeno");
  quer(bloco.indexOf("var(--text-muted)") !== -1, nome + ": a data não usa a cor secundária");
  quer(!/#[0-9A-Fa-f]{3,8}/.test(bloco), nome + ": a data ganhou cor nova");
  quer(bloco.indexOf("overflow-wrap: anywhere") !== -1, nome + ": a data não quebra em tela estreita");
});

["crise.html", "crise.css", "dia-dificil.html", "dia-dificil.js", "dia-dificil.css"].forEach(function (nome) {
  quer(ler(nome).indexOf("Começou em ") === -1, nome + " foi alterado com a data de início");
});

quer(ler("sw.js").indexOf('CACHE = "nexus-v2-v106"') !== -1, "o cache não está em nexus-v2-v106");

if (falhas.length) {
  console.error(falhas.join("\n"));
  process.exit(1);
}

console.log("ok: Começou em, no fuso do aparelho, e a linha some sem data");
