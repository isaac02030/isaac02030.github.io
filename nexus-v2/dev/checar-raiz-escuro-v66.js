/* Confere a raiz só do Nexus e o escuro como padrão (v66):
   - a raiz leva ao app (./nexus-v2/), sem Bar Zukka (apresentação do PR 78);
   - toda tela abre escura sem olhar o aparelho;
   - Ajustes permite escolher Claro e guarda a escolha;
   - o cache saiu de v65.
   Rode na raiz do repositório: node nexus-v2/dev/checar-raiz-escuro-v66.js */

var fs = require("fs");
var path = require("path");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(__dirname, "..", "..", nome), "utf8").replace(/\r\n/g, "\n");
}
function lerV2(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

/* ---------- Raiz ---------- */
var indexRaiz = ler("index.html");
/* Desde o PR 78 a raiz é a página de apresentação: leva ao app por links
   para ./nexus-v2/, sem redirecionar sozinha. */
if (!/href=["']?\.\/nexus-v2\//.test(indexRaiz)) falhas.push("a raiz não tem link para ./nexus-v2/");
if (/http-equiv=["']?refresh/i.test(indexRaiz) || /location\.replace\(/.test(indexRaiz)) falhas.push("a raiz voltou a redirecionar sozinha");
if (/bar\s*zukka/i.test(indexRaiz)) falhas.push("a raiz ainda fala de Bar Zukka");
if (indexRaiz.indexOf("<title>Nexus</title>") === -1) falhas.push("o título da raiz não é Nexus");
if (indexRaiz.indexOf('name="theme-color" content="#000000"') === -1) falhas.push("a raiz não abre com a barra preta");

/* ---------- Escuro por padrão em todas as telas ---------- */
var html = fs.readdirSync(raiz).filter(function (n) { return /\.html$/.test(n); });
html.forEach(function (nome) {
  var t = lerV2(nome);
  if (t.indexOf('localStorage.getItem("nexus_v2_tema") || "escuro"') === -1) falhas.push(nome + ": o padrão não é escuro");
  if (t.indexOf('var escuro = tema !== "claro";') === -1) falhas.push(nome + ": a cor não ignora o aparelho");
  if (t.indexOf('setAttribute("data-theme", "dark")') === -1) falhas.push(nome + ": não fixa o escuro antes da pintura");
  if (/prefers-color-scheme/.test(t)) falhas.push(nome + ": ainda olha o modo do aparelho");
});

/* ---------- Ajustes ---------- */
var ajustesHtml = lerV2("ajustes.html");
if (ajustesHtml.indexOf('id="btn-tema-escuro"') === -1) falhas.push("Ajustes: falta o botão Escuro");
if (ajustesHtml.indexOf('id="btn-tema-claro"') === -1) falhas.push("Ajustes: falta o botão Claro");
if (ajustesHtml.indexOf('id="titulo-tema"') === -1) falhas.push("Ajustes: falta o título Aparência");
var ajustesJs = lerV2("ajustes.js");
if (ajustesJs.indexOf('localStorage.setItem(CHAVE_TEMA, valor)') === -1) falhas.push("Ajustes: a escolha não fica salva");
if (ajustesJs.indexOf('atualizarBotoesTema();') === -1) falhas.push("Ajustes: os botões não mostram a escolha atual");
if (/prefers-color-scheme/.test(ajustesJs)) falhas.push("Ajustes: ainda acompanha o aparelho");

var js = fs.readdirSync(raiz).filter(function (n) { return /\.js$/.test(n); });
js.forEach(function (nome) {
  if (/prefers-color-scheme/.test(lerV2(nome))) falhas.push(nome + ": ainda usa o modo do aparelho");
});

/* ---------- Cache e manifesto ---------- */
var sw = lerV2("sw.js");
if (sw.indexOf('CACHE = "nexus-v2-v105"') === -1) falhas.push("o cache não está em nexus-v2-v105");
var manifesto = JSON.parse(lerV2("manifest.webmanifest"));
if (manifesto.theme_color !== "#0B5F52" || manifesto.background_color !== "#000000") falhas.push("o manifesto: fundo preto e theme_color da marca (#0B5F52)");

/* Nenhum v65 solto no que entra no build. */
function todos(diretorio) {
  return fs.readdirSync(diretorio, { withFileTypes: true }).reduce(function (lista, d) {
    var p = path.join(diretorio, d.name);
    if (d.isDirectory()) return d.name === ".git" ? lista : lista.concat(todos(p));
    lista.push(p);
    return lista;
  }, []);
}
var antigoCache = "nexus-v2-v" + "65";
var antigoTexto = "cache v" + "65";
var restante = new RegExp(antigoCache + "|" + antigoTexto);
todos(path.join(__dirname, "..", "..")).forEach(function (p) {
  if (restante.test(fs.readFileSync(p, "utf8"))) falhas.push(path.basename(p) + ": sobrou a versão antiga do cache");
});

if (falhas.length) {
  console.log("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: raiz só do Nexus, escuro por padrão em " + html.length + " telas, Ajustes com Claro e cache v66");
