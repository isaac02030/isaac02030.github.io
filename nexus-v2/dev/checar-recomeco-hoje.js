/* Parte 6 (13/12): o lembrete de recomeço no Hoje.
   1. Estrutura: a faixa existe com role=status, calma, sem push e sem servidor.
   2. A decisão: só com dias sem registro, e nunca quando a missão já terminou,
      o dia foi registrado, é dia livre, foi dia difícil, há recuperação em curso
      (a tela de falha já existe) ou a API falhou.
   3. Frases PROPOSTAS, sem culpa.
   4. Casos negados por mutantes: cada regra removida tem de reprovar.
   Rode na raiz do repositório: node nexus-v2/dev/checar-recomeco-hoje.js */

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
var html = ler("hoje.html");
var js = ler("recomeco-hoje.js");
var hojeJs = ler("hoje.js");
var css = ler("hoje.css");
var sw = ler("sw.js");

if (!/id="recomeco"[^>]*role="status"/.test(html)) falhas.push("falta a faixa do recomeço com role=status");
if (!/id="recomeco-titulo"/.test(html) || !/id="recomeco-texto"/.test(html)) falhas.push("faltam os textos da faixa");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js))) falhas.push("recomeco-hoje.js: texto só por textContent");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs))) falhas.push("hoje.js: texto só por textContent");
if (/--danger/.test(css.slice(css.indexOf(".recomeco")))) falhas.push("o recomeço não pode usar a cor de erro");
if (html.indexOf('<script src="recomeco-hoje.js"></script>') === -1) falhas.push("hoje.html não carrega recomeco-hoje.js");
if (sw.indexOf('"./recomeco-hoje.js"') === -1) falhas.push("o cache não guarda recomeco-hoje.js");
if (sw.indexOf('CACHE = "nexus-v2-v123"') === -1) falhas.push("o cache não está em nexus-v2-v123");
if (js.indexOf("PROPOSTAS") === -1) falhas.push("as frases têm de estar marcadas como propostas");
["Recomeçar também conta.", "Um dia sem registro não apaga o que você já fez."].forEach(function (frase) {
  if (js.indexOf('"' + frase + '"') === -1) falhas.push("falta a frase proposta: " + frase);
});
if (js.indexOf("falhou") !== -1 && /push|notification/i.test(js)) falhas.push("nada de push aqui");
if (!/pintarRecomeco\(modelo\);/.test(hojeJs)) falhas.push("o Hoje não chama o recomeço");
if (hojeJs.indexOf('faixaDupla && !faixaDupla.hidden') === -1) falhas.push("sem prioridade: a faixa da dupla tem de ficar sozinha");

/* ---------- Casos ---------- */
function casos(fonte) {
  var erros = [];
  var ctx = { isFinite: isFinite, String: String, Number: Number, Object: Object };
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  var R = ctx.NexusRecomeco;
  if (!R) return ["o módulo não definiu NexusRecomeco"];

  if (!R.deveMostrar({ missedBefore: 1 })) erros.push("mostra com 1 dia sem registro");
  if (!R.deveMostrar({ missedBefore: 5 })) erros.push("mostra com 5 dias sem registro");
  if (R.deveMostrar({ missedBefore: 0 })) erros.push("esconde sem faltas");
  if (R.deveMostrar({})) erros.push("esconde sem o campo");
  if (R.deveMostrar({ missedBefore: "2" })) erros.push("esconde com o campo em texto");
  if (R.deveMostrar(null)) erros.push("esconde sem missão");
  if (R.deveMostrar({ missedBefore: 2, hojeFeito: true })) erros.push("esconde quando já registrou");
  if (R.deveMostrar({ missedBefore: 2, diaLivre: true })) erros.push("esconde em dia livre");
  if (R.deveMostrar({ missedBefore: 2, cicloEncerrado: true })) erros.push("esconde no fim da missão");
  if (R.deveMostrar({ missedBefore: 2, diaDificil: true })) erros.push("esconde no dia difícil");
  if (R.deveMostrar({ missedBefore: 2, recuperacao: true })) erros.push("esconde quando a tela de recuperação já aparece");

  var frases = R.TEXTOS.titulo + " " + R.TEXTOS.texto;
  if (/falh|culpa|devia|atras|pregui/i.test(frases)) erros.push("frase com culpa: " + frases);
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["mostra quando já registrou", js.replace("    if (modelo.hojeFeito === true) return false;\n", "")],
  ["mostra em dia livre", js.replace("    if (modelo.diaLivre === true) return false;\n", "")],
  ["mostra no fim da missão", js.replace("    if (modelo.cicloEncerrado === true) return false;\n", "")],
  ["mostra no dia difícil", js.replace("    if (modelo.diaDificil === true) return false;\n", "")],
  ["mostra junto da recuperação", js.replace("    if (modelo.recuperacao === true) return false;\n", "")],
  ["mostra sem faltas", js.replace("    return faltas >= 1;", "    return true;")],
  ["aceita faltas em texto", js.replace('typeof modelo.missedBefore === "number" && isFinite(modelo.missedBefore)', 'true')]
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
console.log("ok: recomeço calmo no Hoje, só com faltas, uma vez por abertura, com casos negados e mutantes");
