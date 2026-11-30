/* Abrir o app de outra vez não pode pedir a senha de novo.
   Confere que a retomada espera um cartão válido e deixa os atalhos em paz.
   Sem rota nova, sem migração e sem texto novo. */
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var login = fs.readFileSync(path.join(raiz, "login.js"), "utf8").replace(/\r\n/g, "\n");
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
if (!retomar || !seguir || !temAtiva) falhas.push("login.js não tem a retomada da sessão");
if (retomar && (retomar.indexOf("NexusApi.eu()") === -1 || retomar.indexOf("seguirDepoisDaSessao(") === -1)) {
  falhas.push("a retomada não confere o cartão antes de seguir");
}
if (retomar && (retomar.indexOf("vistaDoEndereco()") === -1 || retomar.indexOf("temSessao()") === -1)) {
  falhas.push("a retomada não respeita a vista e o cartão");
}
if (login.indexOf("retomarSessaoSeHouver();") === -1) falhas.push("a retomada não é chamada ao abrir o app");
if (/innerHTML/.test(retomar + seguir)) falhas.push("a retomada usa innerHTML");
if (/api\/cms|api\/notifications/.test(retomar)) falhas.push("a retomada criou uma rota nova");

async function simular(opcoes) {
  var chamadas = [];
  var contexto = {
    Promise: Promise, JSON: JSON, console: console,
    location: { hash: opcoes.hash || "", search: "", href: "" },
    navigator: { onLine: opcoes.onLine !== false },
    window: { NexusConvite: { pendente: function () { return false; } } },
    document: { getElementById: function () { return {}; } },
    vistaDoEndereco: function () { return opcoes.vista || "entrar"; },
    temSessao: function () { return !!opcoes.token; },
    mostrarAviso: function () { chamadas.push("aviso"); },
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
  vm.runInContext(temAtiva + "\n" + seguir + "\n" + retomar, contexto);
  await contexto.retomarSessaoSeHouver();
  return { chamadas: chamadas, href: contexto.location.href };
}

(async function () {
  var normal = await simular({ token: "cartao" });
  if (normal.chamadas.join(",") !== "eu,listar" || normal.href !== "hoje.html") {
    falhas.push("cartão válido não voltou ao Hoje: " + normal.chamadas.join(",") + " " + normal.href);
  }
  var casosParados = [
    { nome: "sem cartão", opcoes: {} },
    { nome: "criar conta", opcoes: { token: "cartao", hash: "#criar-conta" } },
    { nome: "senha", opcoes: { token: "cartao", vista: "esqueci", hash: "#esqueci-a-senha" } },
    { nome: "aceite", opcoes: { token: "cartao", vista: "reaceite", hash: "#aceitar-termos" } },
    { nome: "sem internet", opcoes: { token: "cartao", onLine: false } }
  ];
  for (var i = 0; i < casosParados.length; i++) {
    var caso = casosParados[i];
    var r = await simular(caso.opcoes);
    if (r.chamadas.length || r.href) falhas.push(caso.nome + " não ficou na tela de entrar");
  }
  var ruim = await simular({ token: "cartao", eu: { ok: false } });
  if (ruim.chamadas.join(",") !== "eu" || ruim.href) {
    falhas.push("cartão recusado não podia seguir: " + ruim.chamadas.join(","));
  }

  if (falhas.length) {
    console.error("FALHOU (" + falhas.length + "):\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: cartão válido volta ao app; saída, atalhos e falha ficam na entrada");
})().catch(function (erro) {
  console.error(erro && erro.message ? erro.message : erro);
  process.exit(1);
});
