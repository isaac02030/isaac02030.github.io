/* B6: o dia da missão vem do servidor.
   Confere o cabeçalho X-Timezone, o uso de day e o fallback de 24 h.
   Rode na raiz do repositório: node nexus-v2/dev/checar-dia-servidor.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

function semComentarios(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function corpoDaFuncao(src, nome) {
  var marca = "function " + nome;
  var i = src.indexOf(marca);
  if (i === -1) return "";
  var abre = src.indexOf("{", i);
  if (abre === -1) return "";
  var nivel = 0;
  var j;
  for (j = abre; j < src.length; j++) {
    if (src[j] === "{") nivel += 1;
    else if (src[j] === "}") {
      nivel -= 1;
      if (nivel === 0) return src.slice(i, j + 1);
    }
  }
  return "";
}

function semFallback(src) {
  var limpo = semComentarios(src);
  var corpo = corpoDaFuncao(limpo, "diaPorBloco");
  if (!corpo) return limpo;
  return limpo.replace(corpo, "");
}

var TELAS = [
  "hoje.js",
  "checkin.js",
  "dia-dificil.js",
  "dia-30.js",
  "grande-irmao.js",
  "missao.js",
  "minhas-missoes.js",
  "comunidade-base.js",
  "dias-da-missao.js"
];

var api = ler("api.js");
var sw = ler("sw.js");
var mock = ler("dev/mock-api.js");

if (sw.indexOf('CACHE = "nexus-v2-v116"') === -1) falhas.push("o cache não está em nexus-v2-v116");

var fuso = corpoDaFuncao(api, "fusoDoAparelho");
if (!fuso) falhas.push("api.js não tem fusoDoAparelho");
if (fuso.indexOf("Intl.DateTimeFormat().resolvedOptions().timeZone") === -1) {
  falhas.push("o fuso não sai de Intl.DateTimeFormat().resolvedOptions().timeZone");
}
if (/localStorage|sessionStorage/.test(fuso)) falhas.push("o fuso do cabeçalho está sendo guardado");

var pedir = corpoDaFuncao(api, "nexusPedir");
if (pedir.indexOf('cabecalhos["X-Timezone"] = fuso') === -1) falhas.push("nexusPedir não manda X-Timezone");
if (pedir.indexOf("if (fuso)") === -1) falhas.push("X-Timezone sai mesmo quando o Intl falha");
if (/localStorage\.setItem|sessionStorage\.setItem/.test(pedir)) falhas.push("nexusPedir grava algo além do pedido");

var cabecalhosVistos = [];
semComentarios(api).replace(/cabecalhos(?:\["([^"]+)"\]|\.([A-Za-z]+))/g, function (_, a, b) {
  cabecalhosVistos.push(a || b);
  return _;
});
if (semComentarios(api).indexOf('"Accept": "application/json"') !== -1) cabecalhosVistos.push("Accept");
var permitidos = { Accept: true, "Content-Type": true, Authorization: true, "X-Timezone": true };
cabecalhosVistos.forEach(function (nome) {
  if (!permitidos[nome]) falhas.push("api.js manda um cabeçalho fora da lista do CORS: " + nome);
});
["Accept", "Content-Type", "Authorization", "X-Timezone"].forEach(function (nome) {
  if (cabecalhosVistos.indexOf(nome) === -1) falhas.push("api.js deixou de mandar " + nome);
});

fs.readdirSync(raiz).filter(function (nome) { return /\.js$/.test(nome) && nome !== "api.js"; }).forEach(function (nome) {
  var limpo = semComentarios(ler(nome));
  if (/cabecalhos\[|setRequestHeader|new Headers\(/.test(limpo)) {
    falhas.push(nome + " monta cabeçalho fora do nexusPedir");
  }
});

var padrao24h = /Math\.floor\([\s\S]{0,240}?\/\s*(?:MS_DIA|86400000|\(24 \* 60 \* 60 \* 1000\))\)/;
TELAS.forEach(function (nome) {
  var src = ler(nome);
  if (src.indexOf("function diaPorBloco") === -1) falhas.push(nome + " não tem o fallback diaPorBloco");
  if (padrao24h.test(semFallback(src))) falhas.push(nome + " calcula bloco de 24 h fora do fallback");
});
fs.readdirSync(raiz).filter(function (nome) { return /\.js$/.test(nome); }).forEach(function (nome) {
  if (TELAS.indexOf(nome) !== -1) return;
  if (padrao24h.test(semComentarios(ler(nome)))) falhas.push(nome + " calcula o dia em bloco de 24 h");
});
if (/numeroDoDia\([^)\n]*started_at/.test(semComentarios(TELAS.map(ler).join("\n")))) {
  falhas.push("ainda há numeroDoDia(….started_at): o day da missão não entra");
}

if (mock.indexOf("X-Timezone") === -1) falhas.push("o mock não libera o cabeçalho X-Timezone");
if (mock.indexOf("diaServidor: 3") === -1) falhas.push("o mock não tem o exemplo em que day é 3");
if (mock.indexOf("mission.day = diaServidor") === -1) falhas.push("o mock não põe day na missão");
if (mock.indexOf("local_date") === -1) falhas.push("o mock não manda local_date");

function avaliar(trecho) {
  return vm.runInNewContext(trecho, { Date: Date, Math: Math, Object: Object, isFinite: isFinite });
}

function casosDoNumero(numero) {
  var agora = Date.now();
  var ha49h = new Date(agora - 49 * 60 * 60 * 1000).toISOString();
  var agoraIso = new Date(agora).toISOString();
  if (numero({ day: 3, started_at: agoraIso }) !== 3) return "day 3 não venceu o bloco de 24 h";
  if (numero({ day: null, started_at: ha49h }) !== 1) return "day null não ficou como missão sem started_at";
  if (numero({ day: 0, started_at: ha49h }) !== 1) return "day 0 não foi tratado como vazio";
  if (numero({ started_at: ha49h }) !== 3) return "sem day, o fallback de 24 h não deu 3";
  if (numero({ started_at: "lixo" }) !== 1) return "started_at inválido sem day não deu 1";
  if (numero({ started_at: agoraIso, checkins: [{ day: 9 }] }) !== 1) return "checkins[].day foi usado como o hoje";
  return "";
}

var hojeSrc = ler("hoje.js");
var trechoHoje = "var MS_DIA = 24 * 60 * 60 * 1000;\n" +
  hojeSrc.slice(hojeSrc.indexOf("function diaInformado"), hojeSrc.indexOf("function duracaoDe"));
var numeroHoje = avaliar(trechoHoje + "\nnumeroDoDia");
var erroHoje = casosDoNumero(function (m) { return numeroHoje(m); });
if (erroHoje) falhas.push("hoje.js: " + erroHoje);

var mutante = trechoHoje.replace("if (informado === null) return 1;\n    return informado;", "if (informado === null) return 1;");
if (mutante === trechoHoje) falhas.push("caso negado não mudou nada (ajuste a checagem): hoje sem usar day");
else if (!casosDoNumero(avaliar(mutante + "\nnumeroDoDia"))) falhas.push("caso negado não reprovou: hoje sem usar day");

var missaoSrc = ler("missao.js");
var trechoMissao = "var MS_DIA = 24 * 60 * 60 * 1000;\n" +
  missaoSrc.slice(missaoSrc.indexOf("function diaInformado"), missaoSrc.indexOf("function campoTexto"));
var diaMissao = avaliar(trechoMissao + "\ndiaDaMissao");
var agoraIso = new Date().toISOString();
var comDia = diaMissao({ day: 3, started_at: agoraIso, duration_days: 30 });
if (!comDia || comDia.dia !== 3 || comDia.duracao !== 30) falhas.push("missão: day 3 não apareceu");
if (diaMissao({ day: 40, duration_days: 30 }) === null || diaMissao({ day: 40, duration_days: 30 }).dia !== 30) {
  falhas.push("missão: day acima da duração não parou na duração");
}
if (diaMissao({ day: null, started_at: agoraIso, duration_days: 30 }) !== null) falhas.push("missão: day null não escondeu a linha");
if (diaMissao({ duration_days: 30 }) !== null) falhas.push("missão: sem day e sem started_at mostrou linha");
var ha49 = new Date(Date.now() - 49 * 60 * 60 * 1000).toISOString();
var peloBloco = diaMissao({ started_at: ha49, duration_days: 30 });
if (!peloBloco || peloBloco.dia !== 3) falhas.push("missão: sem day, o fallback não deu 3");

var janela = {};
vm.runInNewContext(ler("comunidade-textos.js"), { window: janela });
vm.runInNewContext(ler("comunidade-base.js"), {
  window: janela,
  location: { hostname: "x", search: "" },
  navigator: {},
  URLSearchParams: URLSearchParams,
  document: {}
});
var base = janela.NexusComBase;
var fixo = new Date("2026-11-27T12:00:00Z");
if (base.diaDaMissao({ started_at: "2026-11-16T10:00:00Z" }, fixo) !== 12) falhas.push("comunidade: fallback do dia 12 quebrou");
if (base.diaDaMissao({ day: 3, started_at: "2026-11-27T11:00:00Z" }, fixo) !== 3) falhas.push("comunidade: day 3 não venceu o bloco");
if (base.diaDaMissao({ day: null, started_at: "2026-11-16T10:00:00Z" }, fixo) !== 0) falhas.push("comunidade: day null não ficou em 0");
if (base.diaDaMissao({ day: 40, started_at: "2026-11-16T10:00:00Z" }, fixo) !== 30) falhas.push("comunidade: day não ficou entre 1 e 30");

vm.runInNewContext(ler("dias-da-missao.js"), { window: janela });
var dias = janela.NexusDias;
var segunda = new Date(2026, 10, 16, 0, 0, 0);
var fraseVelha = dias.fraseDiaLivre(
  { started_at: segunda.toISOString(), duration_days: 30, mission_weekdays: [1, 3, 5] },
  null,
  segunda.getTime() + 25 * 60 * 60 * 1000
);
if (fraseVelha !== "Hoje é dia livre. Não precisa de check-in. O próximo dia da missão é quarta-feira.") {
  falhas.push("dia livre: o fallback mudou a frase: " + fraseVelha);
}
var fraseDia = dias.fraseDiaLivre(
  { day: 2, started_at: segunda.toISOString(), duration_days: 30, mission_weekdays: [1, 3, 5] },
  null,
  segunda.getTime()
);
if (fraseDia !== fraseVelha) falhas.push("dia livre: day 2 não deu a mesma próxima quarta");
var fraseNull = dias.fraseDiaLivre(
  { day: null, started_at: segunda.toISOString(), duration_days: 30, mission_weekdays: [1, 3, 5] },
  null,
  segunda.getTime() + 25 * 60 * 60 * 1000
);
if (fraseNull !== "Hoje é dia livre. Não precisa de check-in.") falhas.push("dia livre: day null ainda calculou o próximo dia");

if (falhas.length) {
  console.error(falhas.join("\n"));
  process.exit(1);
}

console.log("ok: dia do servidor, X-Timezone e fallback de 24 h");
