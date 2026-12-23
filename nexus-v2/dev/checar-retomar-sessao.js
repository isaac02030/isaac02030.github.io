/* Abrir o app de outra vez não pode pedir a senha de novo.
   Confere que a retomada espera um cartão válido, não pisca a entrada,
   aceita #entrar, deixa os atalhos em paz e não pula o aceite.
   Sem rota nova, sem migração e sem texto novo. */
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
var login = ler("login.js");
var html = ler("index.html");
var css = ler("login.css");
var falhas = [];

function extrairFuncao(fonte, nome) {
  var found = new RegExp("(?:async function |function )" + nome + "\\(").exec(fonte);
  if (!found) return "";
  var inicio = found.index;
  var abre = fonte.indexOf("{", inicio);
  var nivel = 0;
  for (var i = abre; i < fonte.length; i++) {
    if (fonte[i] === "{") nivel++;
    else if (fonte[i] === "}") {
      nivel--;
      if (nivel === 0) return fonte.slice(inicio, i + 1);
    }
  }
  return "";
}

var retomar = extrairFuncao(login, "retomarSessaoSeHouver");
var seguir = extrairFuncao(login, "seguirDepoisDaSessao");
var temAtiva = extrairFuncao(login, "temMissaoAtiva");
var precisa = extrairFuncao(login, "precisaReaceitar");
var abrir = extrairFuncao(login, "abrirReaceite");
var liberar = extrairFuncao(login, "liberarTelaDeEntrar");
if (!retomar || !seguir || !temAtiva || !precisa || !abrir || !liberar) {
  falhas.push("login.js não tem a retomada da sessão");
}
if (retomar && (retomar.indexOf("NexusApi.eu()") === -1 || retomar.indexOf("seguirDepoisDaSessao(") === -1)) {
  falhas.push("a retomada não confere o cartão antes de seguir");
}
if (retomar && (retomar.indexOf("vistaDoEndereco()") === -1 || retomar.indexOf("temSessao()") === -1)) {
  falhas.push("a retomada não respeita a vista e o cartão");
}
if (retomar && retomar.indexOf('"#entrar"') === -1) {
  falhas.push("a retomada não aceita #entrar como entrada");
}
if (retomar && retomar.indexOf("precisaReaceitar(") === -1) {
  falhas.push("a retomada pode pular o aceite");
}
if (login.indexOf("retomarSessaoSeHouver();") === -1) {
  falhas.push("a retomada não é chamada ao abrir o app");
}
if (login.indexOf("liberarTelaDeEntrar();") === -1) {
  falhas.push("a tela não volta quando a retomada para");
}
if (html.indexOf('classList.add("retomando-sessao")') === -1 || html.indexOf("nexus_v2_token") === -1) {
  falhas.push("a entrada não é escondida antes da primeira pintura quando há cartão");
}
if (html.indexOf("setTimeout(function ()") === -1) {
  falhas.push("a entrada escondida não tem saída de emergência");
}
if (css.indexOf("html.retomando-sessao #conteudo") === -1 || css.indexOf("visibility: hidden") === -1) {
  falhas.push("a entrada escondida não tem regra de css");
}
if (/innerHTML/.test(retomar + seguir + abrir)) {
  falhas.push("a retomada usa innerHTML");
}
if (/api\/cms|api\/notifications/.test(retomar)) {
  falhas.push("a retomada criou uma rota nova");
}

async function simular(opcoes) {
  var chamadas = [];
  var liberou = 0;
  var contexto = {
    Promise: Promise, JSON: JSON, console: console,
    location: { hash: opcoes.hash || "", search: "", href: "", pathname: "/nexus-v2/index.html" },
    history: { replaceState: function () {} },
    navigator: { onLine: opcoes.onLine !== false },
    window: { NexusConvite: { pendente: function () { return false; } } },
    document: {
      getElementById: function () { return {}; },
      documentElement: {
        classList: { remove: function () { liberou += 1; } }
      }
    },
    vistaDoEndereco: function () { return opcoes.vista || "entrar"; },
    temSessao: function () { return !!opcoes.token; },
    temConfirmacaoPendente: function () { return !!opcoes.confirmar; },
    mostrarAviso: function () { chamadas.push("aviso"); },
    mostrarVista: function (qual) { chamadas.push("vista:" + qual); },
    limparErros: function () {},
    NexusApi: {
      eu: function () {
        chamadas.push("eu");
        return Promise.resolve(opcoes.eu || { ok: true });
      },
      listarMissoes: function () {
        chamadas.push("listar");
        return Promise.resolve(opcoes.missoes || { ok: true, dados: [{ status: "active" }] });
      }
    }
  };
  vm.createContext(contexto);
  vm.runInContext(temAtiva + "\n" + seguir + "\n" + precisa + "\n" + abrir + "\n" + liberar + "\n" + retomar, contexto);
  await contexto.retomarSessaoSeHouver();
  return { chamadas: chamadas, href: contexto.location.href, liberou: liberou };
}

(async function () {
  /* Senha por e-mail: com o link de confirmar aberto nesta aba, volta para ele. */
  var confirmar = await simular({ token: "cartao", confirmar: true });
  if (confirmar.href !== "confirmar-email.html") falhas.push("com o link de confirmar pendente, a entrada volta para ele: " + confirmar.href);
  var normal = await simular({ token: "cartao" });
  if (normal.chamadas.join(",") !== "eu,listar" || normal.href !== "hoje.html") {
    falhas.push("cartão válido não voltou ao Hoje: " + normal.chamadas.join(",") + " " + normal.href);
  }
  var comEntrar = await simular({ token: "cartao", hash: "#entrar" });
  if (comEntrar.chamadas.join(",") !== "eu,listar" || comEntrar.href !== "hoje.html") {
    falhas.push("#entrar não retomou: " + comEntrar.chamadas.join(",") + " " + comEntrar.href);
  }
  var casosParados = [
    { nome: "sem cartão", opcoes: {} },
    { nome: "criar conta", opcoes: { token: "cartao", hash: "#criar-conta" } },
    { nome: "senha", opcoes: { token: "cartao", vista: "pedir", hash: "#esqueci-a-senha" } },
    { nome: "chave", opcoes: { token: "cartao", vista: "esqueci", hash: "#usar-chave" } },
    { nome: "aceite", opcoes: { token: "cartao", vista: "reaceite", hash: "#aceitar-termos" } },
    { nome: "sem internet", opcoes: { token: "cartao", onLine: false } }
  ];
  for (var i = 0; i < casosParados.length; i++) {
    var caso = casosParados[i];
    var r = await simular(caso.opcoes);
    if (r.chamadas.length || r.href || r.liberou !== 1) {
      falhas.push(caso.nome + " não ficou na tela de entrar");
    }
  }
  var ruim = await simular({ token: "cartao", eu: { ok: false } });
  if (ruim.chamadas.join(",") !== "eu" || ruim.href || ruim.liberou !== 1) {
    falhas.push("cartão recusado não podia seguir: " + ruim.chamadas.join(","));
  }
  var pendente = await simular({ token: "cartao", eu: { ok: true, dados: { user: { legal: { needs_acceptance: true } } } } });
  if (pendente.chamadas.join(",") !== "eu,vista:reaceite" || pendente.href || pendente.liberou !== 1) {
    falhas.push("aceite pendente foi pulado: " + pendente.chamadas.join(","));
  }

  if (falhas.length) {
    console.error("FALHOU (" + falhas.length + "):\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: cartão válido volta ao app sem piscar; #entrar retoma, atalhos, saída, aceite e falha ficam na entrada");
})().catch(function (erro) {
  console.error(erro && erro.message ? erro.message : erro);
  process.exit(1);
});
