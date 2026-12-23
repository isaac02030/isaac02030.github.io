/* Parte 9 (13/12): movimento curto no check-in feito e no fim da missão.
   1. Check-in: só fade + escala suave no visto (sem urso, pela regra das telas
      de dados), uma vez, e a tela espera o gesto.
   2. Dia 30: o urso anima uma vez por missão de verdade; no claro (urso
      escondido) a vez não é gasta.
   3. prefers-reduced-motion desliga nos dois.
   4. Caso negado de verdade: check-in com crise NÃO anima (roda a função).
   5. Nada de biblioteca nova, GIF ou vídeo; nada animado na crise/ajuda.
   Rode na raiz do repositório: node nexus-v2/dev/checar-urso-animado.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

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

quer(!/urso/i.test(checkinHtml), "checkin.html não leva urso (regra das telas de dados/consentimento)");
quer(/class="urso-dia30/.test(dia30Html), "falta o urso no Dia 30");

/* ---------- Check-in: fade + escala, uma vez ---------- */
quer(/@keyframes sucesso-entra/.test(checkinCss), "falta o fade do sucesso no check-in");
var animCheckin = checkinCss.match(/animation:\s*sucesso-entra\s+([0-9.]+)s[^;]*;/);
quer(animCheckin && Number(animCheckin[1]) <= 0.5, "o fade do check-in tem de ser curto (~400 ms)");
quer(animCheckin && / 1;/.test(animCheckin[0]), "o fade roda uma vez");
quer(!/urso-anima/.test(checkinCss + checkinJs), "o check-in não anima urso: a classe é do visto");
quer(/desenho\.classList\.add\("sucesso-anima"\)/.test(checkinJs), "o visto do sucesso não anima");
quer(/animou \|\| neutro \? 800 : ESPERA_SUCESSO_MS/.test(checkinJs), "a tela tem de esperar ~800 ms antes de voltar");
quer(/matchMedia\("\(prefers-reduced-motion: reduce\)"\)/.test(checkinJs), "checkin.js não respeita o reduced-motion");
quer(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.sucesso-anima\s*\{\s*animation: none;/.test(checkinCss), "o reduced-motion tem de desligar o fade");

/* ---------- Dia 30: urso, uma vez por missão, só se visível ---------- */
quer(/@keyframes urso-passo/.test(dia30Css), "falta o movimento do urso no Dia 30");
var animDia30 = dia30Css.match(/animation:\s*urso-passo\s+([0-9.]+)s[^;]*;/);
quer(animDia30 && Number(animDia30[1]) <= 1.2, "o movimento do Dia 30 tem de durar até 1,2 s");
quer(animDia30 && / 1;/.test(animDia30[0]), "o movimento do Dia 30 roda uma vez");
quer(!/infinite/.test(dia30Css), "nada de loop");
quer(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.urso-anima\s*\{\s*animation: none;/.test(dia30Css), "o reduced-motion tem de desligar no Dia 30");
quer(dia30Js.indexOf('"nexus_v2_urso_fim_" + modeloAtual.id') !== -1, "a chave do Dia 30 tem de usar o id real da missão");
quer(dia30Js.indexOf("NEXUS_MISSAO_ID") === -1, "NEXUS_MISSAO_ID não existe");
quer(dia30Js.indexOf('getComputedStyle(urso).display === "none"') !== -1, "no claro o urso está escondido: não pode gastar a vez");
quer(/pintarFim\(modelo\) \{\n  modeloAtual = modelo;\n  animarUrsoDoFim\(\);/.test(dia30Js), "a animação tem de correr depois do modelo carregado");

/* ---------- Crise ---------- */
quer(!/urso-anima|sucesso-anima/.test(criseHtml), "a crise não pode ter urso animado");
quer(!/urso-anima|sucesso-anima/.test(ler("crise.css")), "a ajuda da crise não pode ter urso animado");

/* ---------- Sem biblioteca nova, GIF ou vídeo ---------- */
["checkin.html", "dia-30.html", "checkin.js", "dia-30.js"].forEach(function (nome) {
  var texto = ler(nome);
  quer(!/\.(gif|mp4|webm|mov)\b/i.test(texto), nome + ": nada de GIF ou vídeo");
  quer(!/lottie|gsap|animate\.css|rive/i.test(texto), nome + ": nada de biblioteca de animação");
});

/* ---------- Caso negado de verdade: crise não anima ---------- */
function extrairFuncao(fonte, nome) {
  var ini = fonte.indexOf("async function " + nome + "(");
  if (ini === -1) return "";
  var i = fonte.indexOf("{", ini);
  var fundo = 0;
  for (var j = i; j < fonte.length; j++) {
    if (fonte[j] === "{") fundo++;
    else if (fonte[j] === "}") {
      fundo--;
      if (fundo === 0) return fonte.slice(ini, j + 1);
    }
  }
  return "";
}

(async function () {
  try {
    var corpo = extrairFuncao(checkinJs, "tratarResposta");
    if (!corpo) {
      falhas.push("não achei tratarResposta");
    } else {
      var chamadas = [];
      var ctx = {
        document: { getElementById: function () { return {}; } },
        mostrarAviso: function () { chamadas.push("aviso"); },
        irParaCrise: function () { chamadas.push("crise"); },
        mostrarSucesso: function () { chamadas.push("sucesso"); },
        nexusEsquecerNotasLocais: function () {},
        irParaHoje: function () { chamadas.push("hoje"); },
        limparOrigemRecuperacao: function () {},
        NexusTituloNovo: null,
        window: {},
        respostaIndicaCrise: (dados) => !!(dados && dados.crisis === true)
      };
      vm.createContext(ctx);
      vm.runInContext(corpo + "\nthis.tratar = tratarResposta;", ctx);
      await ctx.tratar({ ok: true, dados: { crisis: true } });
      if (chamadas.join(",") !== "crise") falhas.push("check-in com crise animou/navegou errado: " + chamadas.join(","));
      chamadas.length = 0;
      await ctx.tratar({ ok: true, dados: {} });
      if (chamadas.join(",") !== "sucesso") falhas.push("check-in normal não mostra o sucesso: " + chamadas.join(","));
    }
  } catch (e) {
    falhas.push("caso negado da crise não rodou: " + e.message);
  }

  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: movimento curto e único, urso só no Dia 30 visível, crise não anima (rodado)");
})();
