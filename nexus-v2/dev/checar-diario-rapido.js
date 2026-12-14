/* Parte 7 (13/12): o diário rápido do check-in (chips de 1 toque).
   1. Estrutura: os chips só entram no DOM com o consentimento da nota; sem
      título novo; sem foco forçado; o cache subiu.
   2. Comportamento: cada chip é uma LINHA da nota; tocar de novo tira; outro
      chip só acrescenta; passar de 280 recusa inteiro (não corta); texto
      escrito à mão que só contém o chip não conta como chip.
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
if (!/caixa\.hidden = true/.test(semComentarios(checkinJs))) falhas.push("sem consentimento a caixa fica escondida");
if (!/escolhaNota !== "yes"/.test(checkinJs)) falhas.push("os chips dependem do consentimento da nota");
if (!/botao\.setAttribute\("aria-pressed", C\.contem\(document\.getElementById\("nota"\)\.value, chip\)/.test(checkinJs)) falhas.push("ao repintar, quem já está na nota não fica marcado");
if (/campo\.focus\(\);\s*\n\}\s*\n\s*function mostrarPergunta/.test(checkinJs)) falhas.push("o chip não pode abrir o teclado (focus)");
if (sw.indexOf('"./chips-nota.js"') === -1) falhas.push("o cache não guarda chips-nota.js");
if (sw.indexOf('CACHE = "nexus-v2-v90"') === -1) falhas.push("o cache não está em nexus-v2-v90");
if (js.indexOf("PROPOSTAS") === -1) falhas.push("as frases têm de estar marcadas como propostas");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js))) falhas.push("chips-nota.js: nada de innerHTML");
var cssChips = ler("checkin.css");
if (cssChips.indexOf('content: " ✓"') === -1) falhas.push("falta o ✓ do chip ativo no CSS");
if (cssChips.indexOf("¹3") !== -1) falhas.push("o CSS do chip ativo voltou a ficar corrompido");
if (!/id="chip-aviso"[^>]*aria-live="polite"/.test(html)) falhas.push("falta o aviso calmo com aria-live=polite");
if (checkinJs.indexOf('aviso.textContent = "Não cabe na nota."') === -1) falhas.push("a recusa não avisa «Não cabe na nota.»");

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
  if (C.alternar("escrevi algo", a) !== "escrevi algo\n" + a) erros.push("acrescenta numa linha nova");
  if (C.alternar("escrevi algo\n" + a, a) !== "escrevi algo") erros.push("tocar de novo tira a linha do chip");
  if (C.alternar(a, a) !== "") erros.push("tirar o único chip deixa vazio");
  if (C.alternar("inicio\n" + a + "\nfim", a) !== "inicio\nfim") erros.push("tirar do meio sem deixar linha vazia");
  if (C.alternar("texto\n" + a, b) !== "texto\n" + a + "\n" + b) erros.push("outro chip não apaga o que a pessoa escreveu");
  if (C.alternar("abc", "chip que não existe") !== "abc") erros.push("chip desconhecido não muda nada");
  var cheio = "x".repeat(C.LIMITE - 2);
  var recusado = C.alternar(cheio, a);
  if (recusado !== cheio) erros.push("passaria de 280: recusa inteiro, sem cortar");
  if (C.alternar("x".repeat(100), a).length > C.LIMITE) erros.push("nunca passa de 280");
  if (!C.contem(a + "\ntexto", a)) erros.push("contém a linha exata");
  if (C.contem("Consegui começar a leitura", a)) erros.push("substring escrita à mão não é chip");
  if (C.alternar("Consegui começar a leitura", a).indexOf("Consegui começar a leitura") !== 0) erros.push("texto à mão não é apagado pelo chip");
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["tirar não funciona", js.replace("    if (pos !== -1) {", "    if (false) {")],
  ["sempre acrescenta", js.replace("      if (todas[i].trim() === chip) { pos = i; break; }", "      if (false) { pos = i; break; }")],
  ["corta no limite em vez de recusar", js.replace("    if (novo.length > LIMITE) return atual;\n    return novo;", "    return novo.slice(0, LIMITE);")],
  ["conta substring como chip", js.replace('return linhas(texto).some(function (linha) { return linha.trim() === chip; });', 'return String(texto || "").indexOf(chip) !== -1;')],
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
console.log("ok: chips do diário só com consentimento, linha inteira, recusa acima de 280, com mutantes");
