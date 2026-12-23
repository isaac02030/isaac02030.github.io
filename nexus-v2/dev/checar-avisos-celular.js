/* Aviso no celular: o service worker mostra o push e o toque abre o app.
   A inscrição é refeita ao entrar, inclusive depois de entrar de novo.
   Sem rota nova, sem migração e sem mexer na escolha dos lembretes. */
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(__dirname, "..", nome), "utf8").replace(/\r\n/g, "\n");
}

var sw = ler("sw.js");
var api = ler("api.js");
var login = ler("login.js");

if (sw.indexOf('addEventListener("push"') === -1) falhas.push("o service worker não recebe o push");
if (sw.indexOf("showNotification(") === -1) falhas.push("o service worker não mostra a notificação");
if (sw.indexOf('addEventListener("notificationclick"') === -1) falhas.push("o toque na notificação não abre o app");
if (sw.indexOf("urlDoAviso(dados.url)") === -1) falhas.push("o destino da notificação não é conferido");
if (sw.indexOf("self.clients.openWindow(destino)") === -1) falhas.push("sem app aberto, a notificação não abre janela nova");
if (sw.indexOf('CACHE = "nexus-v2-v107"') === -1) falhas.push("o cache não está em nexus-v2-v107");

var garantir = (api.match(/async function nexusGarantirAvisos\(\) \{[\s\S]*?\n\}/) || [""])[0];
if (!garantir) falhas.push("api.js não tem a rotina que refaz a inscrição ao entrar");
if (garantir.indexOf("nexusInscreverAvisos()") === -1) falhas.push("a rotina não usa a inscrição existente");
if (garantir.indexOf("localStorage.getItem(\"nexus_v2_token\")") === -1) falhas.push("a rotina não espera sessão aberta");
if (garantir.indexOf("nexusEstadoDoAviso()") === -1) falhas.push("a rotina não respeita a permissão do aparelho");
if (garantir.indexOf("mudarLembretes") !== -1) falhas.push("a rotina não pode ligar lembretes por conta própria");
/* Senha por e-mail: só nova-senha.html (NEXUS_PAGINA_SEM_SESSAO) não confere a sessão. */
if (!/if \(!NEXUS_SEM_SESSAO_AQUI\) nexusConferirAceite\(\);\n\n\/\* A inscrição[\s\S]{0,160}\nif \(!NEXUS_SEM_SESSAO_AQUI\) nexusGarantirAvisos\(\);/.test(api) ||
    !/var NEXUS_SEM_SESSAO_AQUI = typeof window !== "undefined" && window\.NEXUS_PAGINA_SEM_SESSAO === true;/.test(api)) {
  falhas.push("a rotina não é chamada ao abrir uma tela logada");
}

if (!/limparSenhas\(form\);\n\s*\/\* Se o aparelho apagou[\s\S]{0,240}await nexusGarantirAvisos\(\);/.test(login)) {
  falhas.push("a rotina não é chamada depois de entrar");
}
if ((login.match(/nexusGarantirAvisos\(\)/g) || []).length !== 1) {
  falhas.push("a chamada depois de entrar deve existir uma vez só");
}

if (/innerHTML/.test(sw + garantir)) falhas.push("o código novo usa innerHTML");
if (/\/api\/notifications\/[a-z-]+/.test(garantir)) falhas.push("a rotina nova criou uma rota");

/* O endereço antigo do painel e qualquer site de fora não podem abrir pelo toque. */
var funcoesUrl = [
  (sw.match(/function baseDoApp\(\) \{[\s\S]*?\n\}/) || [""])[0],
  (sw.match(/function urlDoAviso\(valor\) \{[\s\S]*?\n\}/) || [""])[0]
].join("\n");
var contexto = {
  self: {
    registration: { scope: "https://nexusnew.lol/nexus-v2/" },
    location: { origin: "https://nexusnew.lol" }
  },
  URL: URL
};
var urlDoAviso = vm.runInNewContext(funcoesUrl + "\nurlDoAviso", contexto);
if (urlDoAviso("/nexus-v2/missao.html") !== "/nexus-v2/missao.html") falhas.push("endereço válido da missão foi recusado");
if (urlDoAviso("/nexus/nexus-dashboard.html") !== "./hoje.html") falhas.push("endereço antigo do painel não volta ao Hoje");
if (urlDoAviso("https://outro.test/nexus-v2/") !== "./hoje.html") falhas.push("endereço de outro site foi aceito");
if (urlDoAviso("") !== "./hoje.html") falhas.push("sem endereço, o toque não volta ao Hoje");

/* Simula o push que o servidor manda e confere o que aparece no aparelho. */
var ouvintes = {};
var mostrado = null;
var selfFalso = {
  addEventListener: function (nome, funcao) {
    ouvintes[nome] = funcao;
  },
  location: { origin: "https://nexusnew.lol" },
  registration: {
    scope: "https://nexusnew.lol/nexus-v2/",
    showNotification: function (titulo, opcoes) {
      mostrado = { titulo: titulo, opcoes: opcoes };
      return Promise.resolve();
    }
  },
  clients: {}
};
vm.runInNewContext(sw, {
  self: selfFalso, URL: URL, Promise: Promise, JSON: JSON,
  caches: {}, setTimeout: setTimeout, console: console
});
if (typeof ouvintes.push !== "function") falhas.push("o push não foi registrado no service worker");

var espera = null;
if (typeof ouvintes.push === "function") {
  ouvintes.push({
    data: {
      text: function () {
        return JSON.stringify({
          title: "Hora do teu lembrete.",
          body: "Falta o registo do dia 3.",
          url: "/nexus/nexus-dashboard.html"
        });
      }
    },
    waitUntil: function (promessa) {
      espera = promessa;
    }
  });
}

Promise.resolve(espera).then(function () {
  if (!mostrado) {
    falhas.push("o push simulado não mostrou notificação");
  } else {
    if (mostrado.titulo !== "Hora do teu lembrete.") falhas.push("o título da notificação está errado");
    if (mostrado.opcoes.body !== "Falta o registo do dia 3.") falhas.push("o texto da notificação está errado");
    if (mostrado.opcoes.data.url !== "./hoje.html") falhas.push("o toque não volta ao Hoje quando vem o endereço antigo");
  }
  if (falhas.length) {
    console.error("FALHOU (" + falhas.length + "):\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: push mostra aviso, toque abre o app e a inscrição é refeita ao entrar");
}).catch(function (erro) {
  console.error("FALHOU: " + erro.message);
  process.exit(1);
});
