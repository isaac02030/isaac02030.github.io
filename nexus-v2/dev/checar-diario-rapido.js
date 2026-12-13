/* Parte 7 (13/12): o diário rápido do check-in (chips de 1 toque).
   1. Estrutura: os chips só entram no DOM com o consentimento da nota; sem
      título novo; o cache subiu.
   2. A troca: tocar de novo tira o texto do chip; outro chip só acrescenta;
      nunca passa de 280.
   3. Casos negados por mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-diario-rapido.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/* ---------- Estrutura ---------- */
var html = ler("checkin.html");
var js = ler("chips-nota.js");
var checkinJs = ler("checkin.js");
var sw = ler("sw.js");

if (!/id="modelo-chips-nota"/.test(html)) falhas.push("faltam os chips no check-in");
if (!/id="chips-nota"/.test(html)) falhas.push("falta a caixa dos chips");
if (!/data-chip="Consegui começar"/.test(html)) falhas.push("falta o chip «Consegui começar»");
if (/<div class="chips-nota" id="chips-nota"[^>]*>[\s\S]*?chip-nota/.test(html.slice(html.indexOf('id="chips-nota"') - 100, html.indexOf('id="chips-nota"') + 300))) falhas.push("os chips não podem já estar no DOM: só entram com consentimento");
if (!/chips-nota\.hidden = true/.test(semComentarios(checkinJs)) && !/caixa\.hidden = true/.test(semComentarios(checkinJs))) falhas.push("sem consentimento a caixa fica escondida");
if (!/escolhaNota !== "yes"/.test(checkinJs)) falhas.push("os chips dependem do consentimento da nota");
if (sw.indexOf('"./chips-nota.js"') === -1) falhas.push("o cache não guarda chips-nota.js");
if (sw.indexOf('CACHE = "nexus-v2-v88"') === -1) falhas.push("o cache não está em nexus-v2-v88");
if (js.indexOf("PROPOSTAS") === -1) falhas.push("as frases têm de estar marcadas como propostas");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js))) falhas.push("chips-nota.js: nada de innerHTML");

/* ---------- Casos ---------- */
function casos(fonte) {
  var erros = [];
  var ctx = { String: String, Number: Number, Object: Object, Array: Array };
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  var C = ctx.NexusChipsNota;
  if (!C) return ["o módulo não definiu NexusChipsNota"];
  var a = C.CHIPS[0], b = C.CHIPS[1];

  if (C.alternar("", a) !== a) erros.push("acrescenta no vazio");
  if (C.alternar("escrevi algo", a) !== "escrevi algo " + a) erros.push("acrescenta depois do texto");
  if (C.alternar("escrevi algo " + a, a) !== "escrevi algo") erros.push("tocar de novo tira o chip");
  if (C.alternar(a, a) !== "") erros.push("tirar o único chip deixa vazio");
  if (C.alternar("inicio " + a + " fim", a) !== "inicio fim") erros.push("tirar do meio sem sobrar espaço duplo");
  if (C.alternar("texto " + a, b) !== "texto " + a + " " + b) erros.push("outro chip não apaga o que a pessoa escreveu");
  if (C.alternar("abc", "chip que não existe") !== "abc") erros.push("chip desconhecido não muda nada");
  if (C.alternar("x".repeat(275), a).length > 280) erros.push("nunca passa de 280");
  if (!C.contem(a + " texto", a) || C.contem("outro", a)) erros.push("contém certo");
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["tirar não funciona", js.replace("    var pos = atual.indexOf(chip);\n    if (pos === -1) {", "    var pos = atual.indexOf(chip);\n    if (true) {")],
  ["sempre acrescenta", js.replace("    if (pos === -1) {", "    if (true) {")],
  ["sem o limite de 280", js.replace("      return novo.length > LIMITE ? novo.slice(0, LIMITE) : novo;", "      return novo;")],
  ["não limpa os espaços ao tirar", js.replace("    var antes = atual.slice(0, pos).replace(/\\s+$/, \"\");\n    var depois = atual.slice(pos + chip.length).replace(/^\\s+/, \"\");", "    var antes = atual.slice(0, pos);\n    var depois = atual.slice(pos + chip.length);")],
  ["aceita chip desconhecido", js.replace("    if (CHIPS.indexOf(chip) === -1) return atual;\n", "")]
];
mutantes.forEach(function (m) {
  if (m[1] === js) falhas.push("caso negado não mudou nada (ajuste a checagem): " + m[0]);
  else {
    var r;
    try { r = casos(m[1]); } catch (e) { r = ["rebentou: " + e.message]; }
    if (!r.length) falhas.push("caso negado não reprovou: " + m[0]);
  }
});

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: chips do diário só com consentimento, 1 toque acrescenta e tira, sem passar de 280, com mutantes");
