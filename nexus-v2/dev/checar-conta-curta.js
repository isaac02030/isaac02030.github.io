/* Conta curta ⚠️ (spec «Arrumar a casa», PR 2, 23/12).
   Só o caminho no navegador; o texto do aceite é do checar-aceite-legal.js e a
   data de nascimento é do checar-comunidade.js. Sem mock e sem porta: site e API
   por rota simulada.
   - a tela: sete campos, sem «Confirmar senha», sem a frase de abertura e sem a
     linha da versão; a dica nova do nome; a caixa desmarcada e, logo abaixo dela,
     os dois links; ficam a frase dos 18 anos e a do aceite, iguais;
   - quem cria a conta manda uma vez só: nome, e-mail, a senha como foi escrita,
     a data e as duas versões do aceite; nada além disso;
   - negados: sem marcar a caixa, sem data, senha curta ou nome vazio não saem do
     aparelho; menor de 18 (403) vai para a tela dele, sem sessão e com os campos
     limpos; o servidor que não recebeu o aceite devolve para a caixa;
   - quem errou a senha a vê com «Mostrar senha», antes e depois de um erro;
   - a versão e a data do aceite continuam visíveis em Meus dados;
   - 320 px e 200%: sem rolagem de lado e alvos de 44 px.
   Mutantes no arquivo servido têm de reprovar.
   Rode na raiz: node nexus-v2/dev/checar-conta-curta.js */

var fs = require("fs");
var path = require("path");
var Aba = require("async_hooks").AsyncLocalStorage;

var raiz = path.join(__dirname, "..");
var falhas = [];
var SITE = "http://localhost:8099/nexus-v2/";
var SENHA = ["caderno", "azul"].join("-");
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
var mutanteAtual = new Aba();
var navegador = null;

function servir(route, m) {
  var nome = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/nexus-v2\//, "") || "index.html";
  var dados;
  try { dados = fs.readFileSync(path.join(raiz, nome)); } catch (erro) { return route.fulfill({ status: 404, body: "" }); }
  if (m && m.arquivo === nome) {
    var texto = dados.toString("utf8");
    if (texto.indexOf(m.de) !== -1) m.aplicado = true;
    dados = Buffer.from(texto.replace(m.de, function () { return m.para; }), "utf8");
  }
  return route.fulfill({ status: 200, contentType: TIPOS[path.extname(nome)] || "application/octet-stream", body: dados }).catch(function () {});
}

/* o: resposta ({ status, corpo }) do cadastro, token, largura */
async function abrir(pagina, o) {
  o = o || {};
  var m = mutanteAtual.getStore();
  var enviados = [];
  var contexto = await navegador.newContext({ viewport: { width: o.largura || 390, height: 844 }, serviceWorkers: "block", locale: "pt-BR" });
  contexto.setDefaultTimeout(6000);
  contexto.setDefaultNavigationTimeout(30000);
  await contexto.route("**/*", function (route) {
    var req = route.request();
    if (req.url().indexOf(SITE) === 0) return servir(route, m);
    if (req.url().indexOf("http://localhost:3000/") !== 0) return route.abort();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    var caminho = new URL(req.url()).pathname;
    var status = 200;
    var corpo = {};
    if (/\/users\/register$/.test(caminho)) {
      enviados.push(JSON.parse(req.postData() || "{}"));
      status = o.resposta ? o.resposta.status : 201;
      corpo = o.resposta ? o.resposta.corpo : { token: "cartao-falso", user: { username: "Teste", email: "a@exemplo.com" } };
    } else if (/\/users\/me$/.test(caminho)) {
      corpo = { user: { username: "Teste", email: "a@exemplo.com", legal: { needs_acceptance: false, terms_version: "beta-4", privacy_version: "beta-4", terms_accepted_at: "2026-12-23T10:00:00Z", privacy_accepted_at: "2026-12-23T10:00:00Z" } } };
    } else if (/\/missions$/.test(caminho)) corpo = [];
    return route.fulfill({ status: status, headers: CORS, contentType: "application/json", body: JSON.stringify(corpo) }).catch(function () {});
  });
  if (o.token) await contexto.addInitScript(function () { localStorage.setItem("nexus_v2_token", "cartao-falso"); });
  var p = await contexto.newPage();
  var erros = [];
  p.on("pageerror", function (e) { erros.push(e.message); });
  await p.goto(SITE + pagina, { waitUntil: "load" });
  await p.waitForTimeout(150);
  return { p: p, contexto: contexto, erros: erros, enviados: enviados };
}
var CAMPOS = { "cadastro-nome": "Teste", "cadastro-email": "a@exemplo.com", "cadastro-senha": SENHA, "cadastro-dia": "07", "cadastro-mes": "03", "cadastro-ano": "1995" };
async function preencher(t, troca, semCaixa) {
  var v = Object.assign({}, CAMPOS, troca);
  for (var id in v) await t.p.fill("#" + id, v[id]);
  if (!semCaixa) await t.p.check("#cadastro-aceite-caixa", { force: true });
}
async function criar(t) {
  await t.p.click("#btn-criar");
  await t.p.waitForTimeout(250);
}
function estado() {
  var vista = Array.prototype.filter.call(document.querySelectorAll("section[id^=vista-]"), function (s) { return s.getClientRects().length; }).map(function (s) { return s.id; }).join();
  function v(id) { var el = document.getElementById(id); return el ? el.value : null; }
  return {
    vista: vista, foco: document.activeElement ? document.activeElement.id : "", token: localStorage.getItem("nexus_v2_token"),
    erros: Array.prototype.filter.call(document.querySelectorAll("#form-cadastro .erro-campo, #alerta-cadastro"), function (x) { return x.getClientRects().length; }).map(function (x) { return x.id + ":" + x.textContent.trim(); }).join("|"),
    valores: [v("cadastro-nome"), v("cadastro-email"), v("cadastro-senha"), v("cadastro-dia"), v("cadastro-mes"), v("cadastro-ano")].join(""),
    senha: v("cadastro-senha"), tipo: (document.getElementById("cadastro-senha") || {}).type
  };
}

var CASOS = {};

CASOS.tela = async function () {
  var e = [];
  var t = await abrir("#criar-conta");
  var r = await t.p.evaluate(function () {
    var v = document.getElementById("vista-cadastro");
    var caixa = document.getElementById("cadastro-aceite-caixa");
    var links = Array.prototype.slice.call(document.querySelectorAll("#cadastro-aceite .links-legais a"));
    var alturaCaixa = caixa.closest(".caixa-aceite").getBoundingClientRect();
    return {
      campos: Array.prototype.map.call(v.querySelectorAll("input"), function (i) { return i.id; }).join(),
      texto: v.innerText,
      dica: document.getElementById("cadastro-nome-dica").textContent,
      data: document.getElementById("cadastro-data-ajuda").textContent,
      caixa: caixa.checked,
      aceite: document.querySelector('label[for="cadastro-aceite-caixa"]').textContent,
      links: links.map(function (a) { return a.textContent + ">" + a.getAttribute("href"); }).join("|"),
      logoAbaixo: links[0].getBoundingClientRect().top - alturaCaixa.bottom,
      descritos: Array.prototype.every.call(v.querySelectorAll("[aria-describedby]"), function (i) { return i.getAttribute("aria-describedby").split(" ").every(function (id) { return !!document.getElementById(id); }); })
    };
  });
  if (r.campos !== "cadastro-nome,cadastro-email,cadastro-senha,cadastro-dia,cadastro-mes,cadastro-ano,cadastro-aceite-caixa") e.push("os campos do cadastro: " + r.campos);
  ["Confirmar senha", "Leva um minuto", "Guardamos a versão", "beta-"].forEach(function (velho) { if (r.texto.indexOf(velho) !== -1) e.push("«" + velho + "» saiu do cadastro"); });
  if (r.dica !== "É o nome que outras pessoas veem. Não pode repetir.") e.push("dica do nome: " + r.dica);
  if (r.data !== "O Nexus é para maiores de 18 anos. A data serve só para conferir isso e não fica guardada.") e.push("a frase dos 18 anos mudou: " + r.data);
  if (r.caixa || r.aceite !== "Li e aceito os Termos de uso e a Política de privacidade.") e.push("a caixa começa desmarcada, com a mesma frase " + JSON.stringify(r));
  if (r.links !== "Ler os Termos de uso>termos.html|Ler a Política de privacidade>privacidade.html" || r.logoAbaixo < 0 || r.logoAbaixo > 24) e.push("os links ficam logo abaixo da caixa " + JSON.stringify([r.links, r.logoAbaixo]));
  if (!r.descritos || t.erros.length) e.push("aria-describedby aponta para algo que não existe, ou erro na página " + t.erros.join());
  await t.contexto.close();
  return e;
};

CASOS.cria = async function () {
  var e = [];
  var t = await abrir("#criar-conta");
  await preencher(t);
  await t.p.click("#btn-criar");
  await t.p.waitForURL(/onboarding\.html/).catch(function () {});
  var certo = JSON.stringify({ birth_date: "1995-03-07", email: "a@exemplo.com", password: SENHA, privacy_version: "beta-4", terms_version: "beta-4", username: "Teste" });
  var veio = t.enviados.map(function (c) { return JSON.stringify(Object.keys(c).sort().reduce(function (o, k) { o[k] = c[k]; return o; }, {})); });
  if (veio.length !== 1 || veio[0] !== certo || !/onboarding\.html/.test(t.p.url())) e.push("criar conta: um pedido, com a data e as duas versões " + JSON.stringify([veio, t.p.url()]));
  await t.contexto.close();
  return e;
};

CASOS.negados = async function () {
  var e = [];
  var lista = {
    "sem marcar a caixa": { semCaixa: true, erro: /^cadastro-aceite-erro:Para criar a conta, marque/, foco: "cadastro-aceite-caixa" },
    "sem a data": { troca: { "cadastro-dia": "", "cadastro-mes": "", "cadastro-ano": "" }, erro: /^cadastro-data-erro:/, foco: "cadastro-dia" },
    "senha curta": { troca: { "cadastro-senha": "abc" }, erro: /^cadastro-senha-erro:A senha precisa ter pelo menos 6/, foco: "cadastro-senha" },
    "sem nome": { troca: { "cadastro-nome": " " }, erro: /^cadastro-nome-erro:/, foco: "cadastro-nome" }
  };
  await Promise.all(Object.keys(lista).map(async function (nome) {
    var n = lista[nome];
    var t = await abrir("#criar-conta");
    await preencher(t, n.troca, n.semCaixa);
    await criar(t);
    var s = await t.p.evaluate(estado);
    if (t.enviados.length || s.token || s.vista !== "vista-cadastro" || !n.erro.test(s.erros) || s.erros.indexOf("|") !== -1 || s.foco !== n.foco) e.push(nome + ": não sai do aparelho " + JSON.stringify([t.enviados.length, s]));
    await t.contexto.close();
  }));
  return e;
};

CASOS.servidor = async function () {
  var e = [];
  /* Menor de 18: quem barra é o servidor; a tela troca por inteiro. */
  var t = await abrir("#criar-conta", { resposta: { status: 403, corpo: { error: "x", under_age: true } } });
  await preencher(t, { "cadastro-ano": "2015" });
  await criar(t);
  var s = await t.p.evaluate(estado);
  if (t.enviados.length !== 1 || t.enviados[0].birth_date !== "2015-03-07" || s.vista !== "vista-menor" || s.token || s.valores !== "") e.push("menor de 18: tela própria, sem sessão, campos limpos " + JSON.stringify(s));
  await t.contexto.close();
  /* O servidor não aceitou o aceite: volta para a caixa. */
  t = await abrir("#criar-conta", { resposta: { status: 400, corpo: { error: "x", code: "legal_acceptance_required" } } });
  await preencher(t);
  await criar(t);
  s = await t.p.evaluate(estado);
  if (s.vista !== "vista-cadastro" || s.token || !/^cadastro-aceite-erro:/.test(s.erros) || s.foco !== "cadastro-aceite-caixa") e.push("aceite recusado pelo servidor: volta para a caixa " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

CASOS.senha = async function () {
  var e = [];
  var t = await abrir("#criar-conta", { resposta: { status: 400, corpo: { error: "Email ou username já está em uso." } } });
  await preencher(t);
  await t.p.click("#cadastro-olho");
  var s = await t.p.evaluate(estado);
  var botao = await t.p.locator("#cadastro-olho").evaluate(function (b) { return b.textContent + ":" + b.getAttribute("aria-pressed"); });
  if (s.tipo !== "text" || s.senha !== SENHA || botao !== "Ocultar senha:true") e.push("«Mostrar senha» mostra o que foi escrito " + JSON.stringify([s, botao]));
  await t.p.click("#cadastro-olho");
  if ((await t.p.evaluate(estado)).tipo !== "password") e.push("«Ocultar senha» esconde de novo");
  await criar(t);
  await t.p.click("#cadastro-olho");
  s = await t.p.evaluate(estado);
  if (!/já está em uso/.test(s.erros) || s.tipo !== "text" || s.senha !== SENHA) e.push("depois de um erro, a senha ainda está lá e pode ser vista " + JSON.stringify(s));
  await t.contexto.close();
  return e;
};

CASOS.meusDados = async function () {
  var e = [];
  var t = await abrir("meus-dados.html", { token: true });
  await t.p.waitForFunction(function () { return !!(document.getElementById("aceite-termos") || {}).textContent; }).catch(function () {});
  var r = await t.p.evaluate(function () { return ["aceite-termos", "aceite-privacidade"].map(function (id) { var x = document.getElementById(id); return x.getClientRects().length ? x.textContent : ""; }); });
  if (!r.every(function (x) { return /versão beta-4, aceita em 23\/12\/2026/.test(x); })) e.push("Meus dados mostra a versão e a data do aceite " + JSON.stringify(r));
  await t.contexto.close();
  return e;
};

CASOS.estreito = async function () {
  var e = [];
  await Promise.all([390, 320, 195, 160].map(async function (largura) {
    var t = await abrir("#criar-conta", { largura: largura });
    var r = await t.p.evaluate(function () {
      return {
        lado: document.documentElement.scrollWidth > window.innerWidth,
        baixos: Array.prototype.filter.call(document.querySelectorAll("#vista-cadastro input, #vista-cadastro button, #vista-cadastro a"), function (x) { return x.getBoundingClientRect().height < 44; }).map(function (x) { return x.id || x.textContent; })
      };
    });
    if (r.lado || r.baixos.length) e.push(largura + " px: cabe, com alvos de 44 px " + JSON.stringify(r));
    await t.contexto.close();
  }));
  return e;
};

var MUTANTES = [
  { nome: "deixa criar sem o aceite", caso: "negados", arquivo: "login.js", de: 'caixaAceite.checked ? "" : TEXTOS_LEGAIS().TEXTOS.erroCadastro', para: '""' },
  { nome: "deixa criar sem a data", caso: "negados", arquivo: "login.js", de: 'var textoData = nascimento ? "" : TEXTOS_IDADE().TEXTOS.dataErro;', para: 'var textoData = "";' },
  { nome: "deixa criar com senha curta", caso: "negados", arquivo: "login.js", de: "else if (senha.value.length < 6) textoSenha", para: "else if (false) textoSenha" },
  { nome: "não manda a versão dos Termos", caso: "cria", arquivo: "login.js", de: "      terms_version: versoesAceitas().terms_version,\n", para: "" },
  { nome: "não manda a versão da Privacidade", caso: "cria", arquivo: "login.js", de: "      privacy_version: versoesAceitas().privacy_version\n    });\n    if (!resultado.ok) {\n      /* 403", para: "    });\n    if (!resultado.ok) {\n      /* 403" },
  { nome: "não manda a data", caso: "cria", arquivo: "login.js", de: "      birth_date: nascimento,\n", para: "" },
  { nome: "menor de 18 fica no formulário", caso: "servidor", arquivo: "login.js", de: "if (resultado.status === 403) {", para: "if (false) {" },
  { nome: "os dados do menor ficam na tela", caso: "servidor", arquivo: "login.js", de: '        limparCadastro(form);\n        mostrarVista("menor"', para: '        mostrarVista("menor"' },
  { nome: "caixa já marcada", caso: "tela", arquivo: "index.html", de: 'id="cadastro-aceite-caixa" name="aceite"', para: 'id="cadastro-aceite-caixa" checked name="aceite"' },
  { nome: "«Mostrar senha» não mostra", caso: "senha", arquivo: "login.js", de: '  ligarOlho(document.getElementById("cadastro-olho"), document.getElementById("cadastro-senha"));\n', para: "" },
  { nome: "um erro apaga a senha", caso: "senha", arquivo: "login.js", de: '      var aviso = mensagemDaApi("cadastro", resultado);\n', para: '      var aviso = mensagemDaApi("cadastro", resultado);\n      limparSenhas(form);\n' },
  { nome: "links somem", caso: "tela", arquivo: "index.html", de: '              <a href="termos.html" data-legal-link="cadastro" data-texto-legal="lerTermos"></a>\n', para: "" },
  { nome: "links acima da caixa", caso: "tela", arquivo: "login.css", de: ".links-legais {\n  display: flex;", para: ".links-legais {\n  order: -1;\n  display: flex;" },
  { nome: "a frase dos 18 anos some", caso: "tela", arquivo: "index.html", de: 'class="dica" data-texto-comunidade="dataAjuda"', para: 'class="dica"' },
  { nome: "Meus dados sem a versão", caso: "meusDados", arquivo: "dados-textos.js", de: "versão {versao}, aceita em {data}", para: "aceita em {data}" }
];

async function rodar(nome) {
  try { return await CASOS[nome](); } catch (erro) { return [nome + ": " + erro.message.split("\n")[0]]; }
}
async function rodarMutantes() {
  var fila = MUTANTES.slice();
  async function braco() {
    while (fila.length) {
      var m = fila.shift();
      var erros = await mutanteAtual.run(m, function () { return rodar(m.caso); });
      if (!m.aplicado) falhas.push("mutante «" + m.nome + "»: trecho não achado em " + m.arquivo);
      else if (!erros.length) falhas.push("mutante «" + m.nome + "» passou");
      else if (process.env.NEXUS_DETALHE) console.log(m.nome + " -> " + erros[0].slice(0, 200));
    }
  }
  await Promise.all([1, 2, 3, 4, 5].map(braco));
}

(async function () {
  var chromium = null;
  ["playwright", "/opt/node22/lib/node_modules/playwright"].some(function (n) { try { chromium = require(n).chromium; return true; } catch (e) { return false; } });
  if (!chromium) throw new Error("Playwright não encontrado");
  navegador = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    (await Promise.all(Object.keys(CASOS).map(rodar))).forEach(function (l) { falhas = falhas.concat(l); });
    if (!falhas.length) await rodarMutantes();
  } finally {
    await navegador.close();
  }
})().catch(function (erro) { falhas.push("navegador: " + erro.message); }).then(function () {
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: conta curta (sem confirmar senha; menor de 18 e sem aceite barrados; versões mandadas e visíveis em Meus dados; a senha pode ser vista); " + MUTANTES.length + " mutantes reprovados");
});
