/* Parte 9 (13/12): o urso animado no check-in feito e no fim da missão.
   1. O urso existe nas duas telas e anima uma vez por check-in (não repete ao
      voltar ou recarregar no mesmo dia).
   2. Movimento curto (≤1,2 s), uma vez, sem loop; prefers-reduced-motion
      desliga.
   3. Nada de biblioteca nova, GIF ou vídeo; nada animado na crise nem na ajuda.
   Rode na raiz do repositório: node nexus-v2/dev/checar-urso-animado.js */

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

var checkinHtml = ler("checkin.html");
var dia30Html = ler("dia-30.html");
var checkinJs = ler("checkin.js");
var dia30Js = ler("dia-30.js");
var checkinCss = ler("checkin.css");
var dia30Css = ler("dia-30.css");
var criseHtml = ler("crise.html");

quer(!/urso/i.test(checkinHtml), "checkin.html não leva urso (regra das telas de dados/consentimento): anima o desenho do sucesso");
quer(/desenho\.classList\.add\("urso-anima"\)/.test(checkinJs), "o check-in não anima o desenho do sucesso");
quer(/class="urso-dia30/.test(dia30Html), "falta o urso no Dia 30");

[checkinCss, dia30Css].forEach(function (css, i) {
  var nome = i === 0 ? "checkin.css" : "dia-30.css";
  quer(/@keyframes urso-passo/.test(css), nome + ": falta o movimento do urso");
  var anim = css.match(/animation:\s*urso-passo\s+([0-9.]+)s[^;]*;/);
  quer(anim && Number(anim[1]) <= 1.2, nome + ": o movimento tem de durar até 1,2 s");
  quer(anim && / 1;/.test(anim[0]), nome + ": o movimento roda uma vez");
  quer(!/infinite/.test(css), nome + ": nada de loop");
  quer(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.urso-anima\s*\{\s*animation: none;/.test(css), nome + ": o reduced-motion tem de desligar");
});

quer(checkinJs.indexOf("matchMedia(\"(prefers-reduced-motion: reduce)\")") !== -1, "checkin.js não respeita o reduced-motion");
quer(/function podeAnimarUrsoDoCheckin\(\)/.test(checkinJs), "falta a regra de uma vez por check-in");
quer(checkinJs.indexOf('"nexus_v2_urso_" + id + "_" + new Date().toDateString()') !== -1, "a chave não é por missão e dia");
quer(/if \(localStorage\.getItem\(chave\)\) return false;/.test(checkinJs), "não confere se já animou");
quer(checkinJs.indexOf('urso.classList.add("urso-anima")') === -1, "o check-in não pode animar urso (só o desenho)");
quer(dia30Js.indexOf('urso.classList.add("urso-anima")') !== -1, "o Dia 30 não anima");
quer(!/urso-anima/.test(criseHtml), "a crise não pode ter urso animado");
quer(!/urso-anima/.test(ler("crise.css")), "a ajuda da crise não pode ter urso animado");

/* Sem biblioteca nova, GIF ou vídeo. */
["checkin.html", "dia-30.html", "checkin.js", "dia-30.js"].forEach(function (nome) {
  var texto = ler(nome);
  quer(!/\.(gif|mp4|webm|mov)\b/i.test(texto), nome + ": nada de GIF ou vídeo");
  quer(!/lottie|gsap|animate\.css|rive/i.test(texto), nome + ": nada de biblioteca de animação");
});

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: urso anima uma vez, curto, sem loop, com reduced-motion desligando e sem urso na crise");
