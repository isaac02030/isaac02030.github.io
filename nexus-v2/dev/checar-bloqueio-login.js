/* Confere a frase do bloqueio de login (PR #54 do servidor):
   - o 429 do login mostra «Muitas tentativas seguidas. Espere 15 minutos...»
     no topo, com aviso calmo, e não cai na frase genérica;
   - 401 continua com a frase de e-mail ou senha que não conferem;
   - o aviso é escrito com textContent, nunca innerHTML.
   Rode na raiz do repositório: node nexus-v2/dev/checar-bloqueio-login.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var raiz = path.join(__dirname, "..");
var falhas = [];
var TEXTO_BLOQUEIO = "Muitas tentativas seguidas. Espere 15 minutos e tente de novo.";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

var login = ler("login.js");
var api = ler("api.js");
var inicio = login.indexOf("function mensagemDaApi");
var fim = login.indexOf("function mostrarVista");
if (inicio < 0 || fim < 0) {
  falhas.push("login.js não tem mensagemDaApi ou mostrarVista");
} else {
  var funcao = login.slice(inicio, fim);
  var ctx = {
    TEXTO_SEM_REDE: "Sem internet.",
    TEXTOS_IDADE: function () {
      return { DO_SERVIDOR: { dataFalta: "", dataInvalida: "" }, TEXTOS: { dataErro: "", cadastroIndisponivel: "" } };
    },
    TEXTOS_LEGAIS: function () {
      return { DO_SERVIDOR: { aceiteFaltando: "", versaoAntiga: "" }, TEXTOS: { erroCadastro: "", versaoMudou: "" } };
    },
    resultado: null
  };
  function chamar(modo, resultado) {
    ctx.resultado = null;
    vm.runInNewContext(funcao + "\nresultado = mensagemDaApi(" + JSON.stringify(modo) + ", " + JSON.stringify(resultado) + ");", ctx);
    return ctx.resultado;
  }
  var bloqueio = chamar("entrar", { ok: false, semRede: false, status: 429, erro: "Muitas tentativas.", dados: { code: "too_many_attempts" } });
  if (bloqueio.texto !== TEXTO_BLOQUEIO) falhas.push("o 429 não mostra a frase do bloqueio: " + bloqueio.texto);
  if (bloqueio.onde !== "topo") falhas.push("o 429 não aparece no topo");
  if (bloqueio.tipo !== "neutro") falhas.push("o 429 não usa o aviso calmo");
  var errado = chamar("entrar", { ok: false, semRede: false, status: 401, erro: "Credenciais inválidas.", dados: {} });
  if (errado.texto !== "E-mail ou senha não conferem. Tente de novo.") falhas.push("o 401 mudou de frase");
  var generico = chamar("entrar", { ok: false, semRede: false, status: 500, erro: "Falha", dados: {} });
  if (generico.texto === TEXTO_BLOQUEIO) falhas.push("a frase do bloqueio vazou para outros erros");
  if (/[·•]/.test(TEXTO_BLOQUEIO)) falhas.push("a frase do bloqueio tem ponto médio");

  var aviso = login.slice(login.indexOf("function mostrarAviso"), login.indexOf("function mensagemDaApi"));
  if (!/textContent/.test(aviso)) falhas.push("mostrarAviso não usa textContent");
  if (/innerHTML/.test(aviso)) falhas.push("mostrarAviso usa innerHTML");
}

if (!/return \{ ok: false, semRede: false, status: resposta\.status, erro: erro, dados: dados \};/.test(api)) {
  falhas.push("api.js deixou de devolver o status e os dados da resposta");
}

var cssLogin = ler("login.css");
if (!/@media \(max-width: 230px\)[\s\S]*?height: 32px/.test(cssLogin)) {
  falhas.push("a logo não foi ajustada para 200% sem corte");
}
if (/innerHTML/.test(ler("login.js"))) {
  falhas.push("login.js voltou a usar innerHTML");
}

if (falhas.length) {
  console.error("checar-bloqueio-login: " + falhas.length + " falha(s)");
  for (var i = 0; i < falhas.length; i += 1) console.error("- " + falhas[i]);
  process.exit(1);
}
console.log("checar-bloqueio-login: ok (429 calmo, 401 intacto, textContent)");
