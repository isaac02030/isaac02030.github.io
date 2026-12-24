/* Pedido do Isaac (28/11, 23:20): fora do localhost a tela do beta
   tem de falar com o servidor de produção, não com a máquina de quem abre.
   Neste computador o mock continua em http://localhost:3000. */
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(__dirname, "..", nome), "utf8").replace(/\r\n/g, "\n");
}

var api = ler("api.js");
var sw = ler("sw.js");
var leia = ler("LEIA-ME.md");
var mock = ler("dev/mock-api.js");

var PRODUCAO = "https://nexus-backend-production-3f61.up.railway.app";
var LOCAL = "http://localhost:3000";

var funcao = (api.match(/function nexusPaginaLocal\(\) \{[\s\S]*?\n\}/) || [""])[0];
if (!funcao) falhas.push("api.js não tem a função que escolhe o host da página");
if (!/host\.charAt\(0\) === "\["/.test(funcao)) falhas.push("a função não remove os colchetes do IPv6");
if (!/host === "localhost"/.test(funcao) || !/host === "127\.0\.0\.1"/.test(funcao) || !/host === "::1"/.test(funcao)) {
  falhas.push("a função não reconhece os três endereços locais");
}

var escolha = (api.match(/var NEXUS_API_URL = nexusPaginaLocal\(\)[\s\S]*?;/) || [""])[0];
if (!escolha) falhas.push("a escolha da URL da API não usa o host da página");
if (escolha.indexOf(LOCAL) === -1 || escolha.indexOf(PRODUCAO) === -1) falhas.push("a escolha não tem os dois endereços");
if (/var NEXUS_API_URL = "http:\/\/localhost:3000";/.test(api)) falhas.push("a URL local ainda está fixa sem condição");

function avaliar(hostname) {
  var contexto = { location: hostname === null ? undefined : { hostname: hostname } };
  return vm.runInNewContext(funcao + "\n" + escolha + "\nNEXUS_API_URL", contexto);
}

[["localhost", LOCAL], ["127.0.0.1", LOCAL], ["::1", LOCAL], ["[::1]", LOCAL]].forEach(function (par) {
  if (avaliar(par[0]) !== par[1]) falhas.push("host " + par[0] + " não aponta para o mock");
});
if (avaliar(null) !== PRODUCAO) falhas.push("sem host local a API não aponta para o servidor de produção");
["nexusnew.lol", "www.nexusnew.lol", "isaac02030.github.io"].forEach(function (host) {
  if (avaliar(host) !== PRODUCAO) falhas.push(host + " não aponta para o servidor de produção");
});
if (api.indexOf('return base + caminho') === -1 || api.indexOf('replace(/\\/+$/, "")') === -1) {
  falhas.push("a montagem da URL não retira a barra no fim");
}
if (sw.indexOf('CACHE = "nexus-v2-v115"') === -1) falhas.push("o cache não está em nexus-v2-v115");
if (leia.indexOf(PRODUCAO) === -1 || leia.indexOf("127.0.0.1") === -1) falhas.push("o LEIA-ME não explica os dois endereços");
if (mock.indexOf("servidor de produção") === -1) falhas.push("o mock não avisa sobre o servidor de produção");

if (falhas.length) {
  console.error("FALHOU (" + falhas.length + "):\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: localhost usa o mock, qualquer outro host fala com o servidor de produção e cache v66");
