/* Parte 4 (13/12): a força do hábito (brio) no Hoje.
   1. Estrutura: a barra existe no Hoje com role=img, sem % e sem vermelho; a
      barra não anima; o texto é por textContent.
   2. Níveis: 4 faixas em palavra (0–24, 25–49, 50–74, 75–100), sem número na
      tela nem no aria; nenhuma palavra de perda ou bronca.
   3. Só a partir do 7.º registro da própria pessoa; sem saber, não mostra.
      Esconde: brio ausente/nulo/em texto, dia difícil, recuperação, crise.
   4. Casos negados por mutantes: cada regra removida tem de reprovar.
   Rode na raiz do repositório: node nexus-v2/dev/checar-brio-hoje.js */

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
var js = ler("brio-hoje.js");
var hojeJs = ler("hoje.js");
var css = ler("hoje.css");
var sw = ler("sw.js");

if (!/sequencia && typeof sequencia\.brio === "number"/.test(hojeJs)) falhas.push("o Hoje não lê o brio do /streak");
if (/progresso\s*&&\s*typeof progresso\.brio/.test(hojeJs)) falhas.push("o brio não pode vir do /checkins/:id (só o /streak devolve brio)");
if (hojeJs.indexOf('B.TEXTOS.rotulo + ": " + palavra') === -1) falhas.push("o aria-label leva o rótulo e a palavra do nível");
if (!/id="brio-hoje"/.test(html)) falhas.push("falta a caixa do brio no Hoje");
if (!/id="brio-barra"[^>]*role="img"/.test(html)) falhas.push("a barra precisa de role=img");
if (!/id="brio-nivel"/.test(html)) falhas.push("falta a palavra do nível");
if (/[0-9]+%/.test(html.slice(html.indexOf('id="brio-hoje"'), html.indexOf('id="brio-hoje"') + 500))) falhas.push("nada de porcentagem na tela");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js))) falhas.push("brio-hoje.js: texto só por textContent");
if (/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs))) falhas.push("hoje.js: texto só por textContent");
var cssBrio = css.slice(css.indexOf(".brio-hoje"));
if (/--danger/.test(cssBrio)) falhas.push("o brio não pode usar a cor de erro");
if (/transition|animation/.test(cssBrio.slice(0, cssBrio.indexOf(".brio-hoje +") === -1 ? cssBrio.length : cssBrio.indexOf(".brio-hoje +")))) falhas.push("a barra não anima");
if (!/:has\(\.assistente\.crise\)/.test(css)) falhas.push("a barra tem de sumir na crise");
if (html.indexOf('<script src="brio-hoje.js"></script>') === -1) falhas.push("hoje.html não carrega brio-hoje.js");
if (sw.indexOf('"./brio-hoje.js"') === -1) falhas.push("o cache não guarda brio-hoje.js");
if (sw.indexOf('CACHE = "nexus-v2-v123"') === -1) falhas.push("o cache não está em nexus-v2-v123");
if (js.indexOf("PROPOSTOS") === -1) falhas.push("as frases têm de estar marcadas como propostas");
["Sua força no hábito", "Cresce com os seus registros.", "Começando", "Pegando o ritmo", "Firme", "Sólido"].forEach(function (frase) {
  if (js.indexOf('"' + frase + '"') === -1) falhas.push("falta a frase proposta: " + frase);
});

/* ---------- Casos ---------- */
function casos(fonte) {
  var erros = [];
  var ctx = { JSON: JSON, Object: Object, Array: Array, String: String, Number: Number, Math: Math, isFinite: isFinite };
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  var B = ctx.NexusBrio;
  if (!B) return ["o módulo não definiu NexusBrio"];

  var esperado = [[0, "Começando"], [24, "Começando"], [25, "Pegando o ritmo"], [49, "Pegando o ritmo"], [50, "Firme"], [74, "Firme"], [75, "Sólido"], [100, "Sólido"], [120, "Sólido"], [-5, "Começando"]];
  esperado.forEach(function (par) {
    if (B.nivel(par[0]) !== par[1]) erros.push("nível " + par[0] + " devia ser «" + par[1] + "» e veio «" + B.nivel(par[0]) + "»");
  });
  [null, undefined, "30", NaN, {}].forEach(function (valor) {
    if (B.nivel(valor) !== "") erros.push("sem número não há nível (" + String(valor) + ")");
  });

  var niveis = B.TEXTOS.niveis.join(" ");
  if (/perd|falh|atras|culpa|bronca/i.test(niveis)) erros.push("nome de nível com som de bronca: " + niveis);

  if (!B.deveMostrar({ brio: 0, registros: 7 })) erros.push("mostra com brio 0 (é válido)");
  if (!B.deveMostrar({ brio: 55, registros: 30 })) erros.push("mostra com brio normal");
  if (B.deveMostrar({ brio: null, registros: 9 })) erros.push("esconde sem brio");
  if (B.deveMostrar({ brio: "30", registros: 9 })) erros.push("esconde com brio em texto");
  if (B.deveMostrar({ brio: 30, registros: 9, diaDificil: true })) erros.push("esconde no dia difícil");
  if (B.deveMostrar({ brio: 30, registros: 9, recuperacao: true })) erros.push("esconde na recuperação");
  if (B.deveMostrar({ brio: 30, registros: 9, crise: true })) erros.push("esconde na crise");
  [0, 6, null, undefined, "7", NaN].forEach(function (n) {
    if (B.deveMostrar({ brio: 55, registros: n })) erros.push("esconde antes do 7.º registro, ou sem saber quantos são (" + String(n) + ")");
  });
  if (B.deveMostrar(null)) erros.push("esconde sem missão");
  if (B.limitar(150) !== 100 || B.limitar(-2) !== 0) erros.push("o valor fica entre 0 e 100");
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["faixa 25 some", js.replace("if (n < 25) return TEXTOS.niveis[0];\n", "")],
  ["faixa 50 some", js.replace("if (n < 50) return TEXTOS.niveis[1];\n", "")],
  ["faixa 75 some", js.replace("if (n < 75) return TEXTOS.niveis[2];\n", "")],
  ["mostra no dia difícil", js.replace("  if (modelo.diaDificil === true) return false;\n", "")],
  ["mostra na recuperação", js.replace("  if (modelo.recuperacao === true) return false;\n", "")],
  ["mostra na crise", js.replace("  if (modelo.crise === true) return false;\n", "")],
  ["sem a conta dos 7", js.replace(/  if \(typeof modelo\.registros[^\n]*\n/, "")],
  ["a partir do 6.º", js.replace("MINIMO_DE_REGISTROS = 7", "MINIMO_DE_REGISTROS = 6")],
  ["a partir do 8.º", js.replace("MINIMO_DE_REGISTROS = 7", "MINIMO_DE_REGISTROS = 8")],
  ["sem saber quantos são, mostra", js.replace('typeof modelo.registros !== "number" || !(modelo.registros >= MINIMO_DE_REGISTROS)', 'modelo.registros < MINIMO_DE_REGISTROS')],
  ["aceita brio em texto", js.replace("typeof modelo.brio !== \"number\"", "typeof modelo.brio !== \"string\"")],
  ["sem limite de 100", js.replace("Math.max(0, Math.min(100, Math.round(n)))", "Math.round(n)")]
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
console.log("ok: força do hábito calma, 4 níveis em palavra, escondida no dia difícil/recuperação/crise, com casos negados e mutantes");
