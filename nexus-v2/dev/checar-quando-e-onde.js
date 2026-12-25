/* Parte 5 (13/12): «quando e onde» no contrato.
   1. O campo é opcional no contrato e editável na Missão; o Hoje mostra a
      linha só quando existe.
   2. Nunca GPS: nenhum arquivo do site chama geolocation.
   3. Sem innerHTML no caminho novo; o texto vem do servidor por textContent.
   4. Cache nexus-v2-vNN subido.
   Rode na raiz do repositório: node nexus-v2/dev/checar-quando-e-onde.js */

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

var onboardingHtml = ler("onboarding.html");
var missaoHtml = ler("missao.html");
var hojeHtml = ler("hoje.html");
var onboardingJs = ler("onboarding.js");
var missaoJs = ler("missao.js");
var hojeJs = ler("hoje.js");
var api = ler("api.js");
var sw = ler("sw.js");

/* ---------- Contrato ---------- */
var campo = onboardingHtml.slice(onboardingHtml.indexOf('id="janela"') - 200, onboardingHtml.indexOf('id="janela"') + 400);
quer(campo.indexOf('name="commitment_window"') !== -1, "o contrato não tem o campo commitment_window");
quer(/maxlength="120"/.test(campo), "o campo do contrato precisa do limite de 120");
quer(/<textarea id="janela"[^>]*rows="2"/.test(campo), "o campo do contrato é textarea de 2 linhas");
quer(!/aria-required="true"/.test(campo), "o campo é opcional (sem aria-required)");
quer(campo.indexOf("Quando e onde, se quiser") !== -1, "falta o rótulo «Quando e onde, se quiser»");
quer(campo.indexOf("Terças às 20h, na biblioteca") !== -1, "falta o exemplo aprovado");
quer(onboardingJs.indexOf("pedido.commitment_window = janela") !== -1, "o onboarding não envia o campo");
quer(onboardingJs.indexOf("textoLimpo(dados.commitment_window, 120)") !== -1, "o rascunho não guarda o campo com o limite");
quer(onboardingJs.indexOf("localStorage.removeItem(CHAVE_RASCUNHO)") !== -1, "o rascunho não é apagado do aparelho ao criar a missão");

/* ---------- Missão ---------- */
quer(/id="janela-missao"/.test(missaoHtml), "falta o bloco na Missão");
quer(/id="form-janela"/.test(missaoHtml) && /id="campo-janela"[^>]*maxlength="120"/.test(missaoHtml), "falta o formulário de edição com 120");
quer(missaoJs.indexOf("NexusApi.guardarJanela") !== -1, "a Missão não guarda pelo PATCH");
quer(missaoJs.indexOf('escrito ? "Editar" : "Adicionar"') !== -1, "o link da Missão não alterna Editar/Adicionar");
quer(/contador\.hidden = n < 100/.test(missaoJs), "o contador da Missão não fica só perto do limite");
/* No servidor: no Solo a janela vai ao Grande Irmão; no da dupla, não (routes/assistant-duo.js). */
[["contrato", onboardingHtml], ["Missão", missaoHtml]].forEach(function (par) {
  quer(par[1].indexOf('class="dica"') !== -1 && par[1].indexOf("Ex.: Terças às 20h, na biblioteca. Seu par não vê. Na missão Solo, o Grande Irmão pode ler.</p>") !== -1 && par[1].indexOf("Só você vê.") === -1, "a dica do " + par[0] + " diz quem lê o «quando e onde»");
});
quer(missaoJs.indexOf("modelo.souParceiro") !== -1, "a Missão não esconde o bloco do parceiro");

/* ---------- Hoje ---------- */
quer(/id="combinado"/.test(hojeHtml), "falta a linha no Hoje");
quer(hojeJs.indexOf('"Quando e onde: " + onde') !== -1, "o Hoje não escreve a linha do combinado");

/* ---------- API ---------- */
quer(/corpo\.commitment_window = dados\.commitment_window\.trim\(\);/.test(api), "api.js não manda o «quando e onde» ao criar a missão (o caminho todo é do checar-comeco.js)");
quer(/guardarJanela: function/.test(api) && /\/commitment-window/.test(api), "falta o PATCH na api.js");

/* ---------- Nunca GPS ---------- */
var gps = [];
function varrer(pasta) {
  fs.readdirSync(pasta).forEach(function (nome) {
    var completo = path.join(pasta, nome);
    var st = fs.statSync(completo);
    if (st.isDirectory()) {
      if (nome === "dev" || nome === "node_modules" || nome === "og" || nome === "prints" || nome === "fonts" || nome === "icons" || nome === "imagens") return;
      varrer(completo);
      return;
    }
    if (!/\.(html|js|css)$/.test(nome)) return;
    var texto = fs.readFileSync(completo, "utf8");
    if (/geolocation|getCurrentPosition|watchPosition/i.test(texto)) gps.push(path.relative(raiz, completo));
  });
}
varrer(raiz);
quer(gps.length === 0, "pedido de GPS em: " + gps.join(", "));

/* ---------- Texto e cache ---------- */
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(missaoJs.slice(missaoJs.indexOf("function pintarJanela"), missaoJs.indexOf("function iniciar"))), "o bloco da janela usa innerHTML");
quer(ler("ajustes.js").indexOf('sessionStorage.removeItem("nexus_v2_onboarding")') !== -1, "o logout não apaga o rascunho do onboarding");
quer(sw.indexOf('CACHE = "nexus-v2-v122"') !== -1, "o cache não está em nexus-v2-v122");

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: quando e onde opcional no contrato e na Missão, linha no Hoje, sem GPS e com o cache subido");
