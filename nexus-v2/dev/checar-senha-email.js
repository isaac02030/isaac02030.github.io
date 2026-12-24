/* Senha por e-mail ⚠️ (spec da Clara visual/spec-senha-por-email.md; contratos
   nos PRs 95 e 96 do servidor).
   1. Leitura: frases da spec num lugar só; as duas páginas novas leem o #t= no
      começo do <head> e apagam com replaceState; referrer no-referrer, noindex,
      nada de fora, sem abas, atalho de ajuda; o sw.js pré-guarda as duas e não
      grava a navegação até elas (conferido no node, com cache falso); o login
      e o 401 preservam só o token de confirmar; Privacidade com o Resend.
   2. Navegador (mock local):
      - Ajustes: e-mail e estado; «Confirmar e-mail» → «Enviando…» → «Enviamos…»
        e «Enviar de novo»; 429, 503, 404 e sem internet; servidor antigo ou /me
        com erro: só o endereço;
      - confirmar-email: sem sessão pede para entrar, o token atravessa o login e
        a página volta e espera um toque (nada sozinho); 200, 400 (vencido e de
        outra conta: o token sai da aba), 429, 503, 404, sem internet, sem token,
        token estragado, 401 de sessão vencida (o token fica para depois);
      - Entrar: «Esqueci a senha» pede o link; a mesma resposta para conta
        confirmada e para e-mail desconhecido; e-mail errado sem pedido; 429,
        503, 404, sem internet; «Usar a chave de recuperação» continua lá;
      - nova-senha: o token só na memória (nunca em storage, URL ou janela);
        senhas diferentes e curta sem pedido; senha igual; 200 apaga a sessão do
        aparelho; o mesmo link de novo não vale; sem token; 429, 503, 404, sem
        internet; depois entra com a senha nova.
   Mutantes no arquivo servido têm de reprovar.
   Com --prints <pasta>, guarda prints. Rode na raiz: node nexus-v2/dev/checar-senha-email.js */

var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;

var PORTA = 3611;
var PORTA_SITE = 3612;
var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Leitura ---------- */
global.window = {};
require(path.join(raiz, "senha-email-textos.js"));
var SE = global.window.NexusSenhaEmail;
var T = SE.TEXTOS;
var SPEC = {
  confirmado: "Confirmado", naoConfirmado: "Ainda não confirmado",
  porQueConfirmar: "Confirme para poder criar uma senha nova por e-mail, se esquecer a sua.",
  confirmarEmail: "Confirmar e-mail", enviando: "Enviando…",
  enviado: "Enviamos o link para o seu e-mail. Ele vale por 30 minutos. Olhe também o spam.",
  enviarDeNovo: "Enviar de novo",
  ajustes429: "Muitos pedidos de e-mail. Tente de novo mais tarde.",
  ajustes503: "Não deu para enviar o e-mail agora. Tente de novo mais tarde.",
  semRedeLink: "Sem internet. O link não foi enviado.",
  entrarParaConfirmar: "Entre na sua conta para confirmar o e-mail.", entrar: "Entrar",
  tituloConfirmar: "Confirmar seu e-mail", confirmando: "Confirmando…", emailConfirmado: "E-mail confirmado.",
  irParaHoje: "Ir para Hoje", linkVencidoConfirmar: "Este link venceu ou é de outra conta. Peça um novo em Ajustes.",
  abrirAjustes: "Abrir Ajustes", muitasTentativas: "Muitas tentativas. Espere um pouco.",
  confirmar503: "Não deu para confirmar agora. Tente de novo em instantes.", tentarDeNovo: "Tentar de novo",
  semRedeConfirmar: "Sem internet. Seu e-mail ainda não foi confirmado.",
  semTokenConfirmar: "Abra de novo o link que está no seu e-mail.",
  tituloPedir: "Nova senha", enviarLink: "Enviar link",
  avisoPedir: "O link só chega para e-mail já confirmado no Nexus. Se você não confirmou, use a chave de recuperação.",
  usarChaveLink: "Usar a chave de recuperação", tituloChave: "Usar a chave", voltar: "Voltar",
  pedidoEnviado: "Se esse e-mail já foi confirmado no Nexus, o link chega em alguns minutos. Olhe também o spam.",
  voltarParaEntrar: "Voltar para entrar", emailInvalido: "Digite um e-mail válido.",
  pedir429: "Muitos pedidos. Tente de novo mais tarde.",
  pedir503: "Não deu para enviar o e-mail agora. Tente de novo mais tarde ou use a chave de recuperação.",
  novaSenha: "Nova senha", confirmarNovaSenha: "Confirmar nova senha", mostrarSenha: "Mostrar senha",
  salvarNovaSenha: "Salvar nova senha", salvando: "Salvando…",
  senhaTrocada: "Senha trocada. Os outros aparelhos vão pedir a senha nova. Se você usava a chave de recuperação, baixe outra em Ajustes.",
  entrarComNova: "Entrar com a nova senha",
  senhaCurta: "A senha precisa ter pelo menos 6 caracteres.", senhaLonga: "A senha pode ter no máximo 200 caracteres.",
  senhaIgual: "Escolha uma senha diferente da atual.", senhasDiferentes: "As senhas não são iguais.",
  linkNaoVale: "Este link não vale mais. Peça um novo na tela de entrar.", pedirOutroLink: "Pedir outro link",
  trocar503: "Não foi possível trocar a senha agora. Tente de novo em instantes.",
  semRedeTrocar: "Sem internet. Sua senha não mudou."
};
Object.keys(SPEC).forEach(function (k) { quer(T[k] === SPEC[k], "frase da spec mudou: " + k + " (" + T[k] + ")"); });
var LINK = '<a class="btn btn-texto link-ajuda-topo" id="link-ajuda" href="crise.html">Precisa de ajuda agora?</a>';
["confirmar-email.html", "nova-senha.html"].forEach(function (nome) {
  var h = ler(nome);
  var head = h.slice(0, h.indexOf("</head>"));
  quer(h.split(LINK).length === 2, nome + ": atalho de ajuda");
  quer(/<meta name="referrer" content="no-referrer">/.test(head), nome + ": referrer no-referrer");
  quer(/<meta name="robots" content="noindex/.test(head), nome + ": noindex");
  /* O script do token é o primeiro do <head>, antes de qualquer arquivo. */
  var primeiro = head.indexOf("<script>");
  var link = head.indexOf("<link");
  quer(primeiro !== -1 && primeiro < link && head.slice(primeiro, head.indexOf("</script>", primeiro)).indexOf("history.replaceState") !== -1, nome + ": o #t= sai da barra no começo do <head>");
  quer(!/(src|href)="(https?:)?\/\//.test(h.replace(/<link rel="canonical"[^>]*>/, "")), nome + ": nada de fora");
  quer(h.indexOf('class="abas"') === -1 && h.indexOf("abas.js") === -1, nome + ": sem abas");
  quer(!/console\.|localStorage\.setItem/.test(head), nome + ": o token nunca vai para log nem localStorage");
});
quer(ler("nova-senha.html").indexOf("sessionStorage") === -1 || !/sessionStorage\.setItem/.test(ler("nova-senha.html")), "nova-senha: o token não vai para o sessionStorage");
["confirmar-email.js", "nova-senha.js", "senha-email-textos.js"].forEach(function (nome) {
  quer(!/console\.|localStorage\.setItem|location\.hash\s*=/.test(ler(nome)), nome + ": sem log, sem localStorage, sem pôr o token na barra");
});
var api = ler("api.js");
quer(/nexusLimparSessao\(\[NEXUS_CHAVE_CONFIRMAR_EMAIL\]\)/.test(api), "api.js: o 401 preserva o token de confirmar");
quer(/nexusLimparSessao\(\[CHAVE_CONVITE_PENDENTE, NEXUS_CHAVE_CONFIRMAR_EMAIL\]\)/.test(ler("login.js")), "login.js: o login preserva o token de confirmar");
quer(/esqueciSenha: function \(email\) \{\n\s*return nexusPedir\(caminhoComCenario\("\/api\/users\/forgot-password"\), \{ email: email \}\);/.test(api), "api.js: o esqueci vai sem o cartão da sessão");
quer(/novaSenhaPorEmail: function \(token, senha\) \{\n\s*return nexusPedir\(caminhoComCenario\("\/api\/users\/reset-password"\), \{ token: token, password: senha \}\);/.test(api), "api.js: a nova senha vai sem o cartão e o token só no corpo");
/* Push: depois de entrar de novo, o site reinscreve o aparelho em silêncio. */
quer(/guardarSessao\(resultado\.dados\)[\s\S]{0,400}await nexusGarantirAvisos\(\)/.test(ler("login.js")), "login.js: depois de entrar, reinscreve o push (nexusGarantirAvisos)");
quer(/\nif \(!NEXUS_SEM_SESSAO_AQUI\) nexusGarantirAvisos\(\);\n/.test(api) && /NEXUS_PAGINA_SEM_SESSAO = true/.test(ler("nova-senha.html")) && ler("confirmar-email.html").indexOf("NEXUS_PAGINA_SEM_SESSAO") === -1, "api.js: cada tela com sessão confere a inscrição do push (menos nova-senha.html)");
var sw = ler("sw.js");
quer(sw.indexOf('var CACHE = "nexus-v2-v124";') !== -1, "sw.js: cache v124");
["confirmar-email.html", "confirmar-email.js", "nova-senha.html", "nova-senha.js", "senha-email.css", "senha-email-textos.js"].forEach(function (f) {
  quer(sw.indexOf('"./' + f + '"') !== -1, "sw.js: pré-guarda " + f);
});
var priv = ler("privacidade.html");
quer(priv.indexOf("Resend (envio de e-mails)") !== -1 && priv.indexOf("não recebe apelido, missão, notas nem dados de saúde") !== -1 && priv.indexOf("guardados por 30 dias") !== -1 && priv.indexOf("Estados Unidos") !== -1, "Privacidade: Resend com 30 dias e Estados Unidos");
quer(priv.indexOf("somem do Resend até 30 dias depois do envio") !== -1, "Privacidade: os e-mails enviados não somem antes de 30 dias");
quer(priv.indexOf("Data em que você confirmou o e-mail") !== -1, "Privacidade: seção 2 com a data da confirmação");

/* sw.js no node: a navegação até as páginas do link nunca é gravada. */
async function conferirSw(codigo) {
  var ouvintes = {};
  var gravados = [];
  var ctx = {
    self: { addEventListener: function (n, f) { ouvintes[n] = f; }, location: { origin: "https://exemplo.test" }, registration: { scope: "https://exemplo.test/nexus-v2/" }, skipWaiting: function () {}, clients: { claim: function () {} } },
    caches: {
      open: function () { return Promise.resolve({ put: function (p) { gravados.push(p.url); return Promise.resolve(); }, addAll: function () { return Promise.resolve(); } }); },
      match: function (p) { return Promise.resolve(typeof p === "string" ? { guardado: p } : undefined); },
      keys: function () { return Promise.resolve([]); }, delete: function () { return Promise.resolve(true); }
    },
    fetch: function () { return Promise.resolve({ ok: true, clone: function () { return {}; } }); },
    URL: URL, Response: function () {}, Promise: Promise, console: console
  };
  vm.runInNewContext(codigo, ctx);
  var resultados = {};
  var urls = ["https://exemplo.test/nexus-v2/nova-senha.html", "https://exemplo.test/nexus-v2/confirmar-email.html?tema=claro", "https://exemplo.test/nexus-v2/hoje.html"];
  for (var i = 0; i < urls.length; i++) {
    var resposta = null;
    ouvintes.fetch({ request: { method: "GET", url: urls[i], mode: "navigate" }, respondWith: function (p) { resposta = p; } });
    await resposta;
    await new Promise(function (r) { setTimeout(r, 5); });
  }
  /* Sem internet: a página do link abre a cópia pré-guardada. */
  ctx.fetch = function () { return Promise.reject(new Error("off")); };
  var off = null;
  ouvintes.fetch({ request: { method: "GET", url: "https://exemplo.test/nexus-v2/nova-senha.html", mode: "navigate" }, respondWith: function (p) { off = p; } });
  resultados.off = await off;
  resultados.gravados = gravados;
  return resultados;
}

/* ---------- 2. Navegador ---------- */
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
var mutacao = null;
var mutacaoAplicada = false;
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
    if (caminho === "/nexus-v2/") caminho = "/nexus-v2/index.html";
    fs.readFile(path.join(raiz, "..", caminho), function (erro, dados) {
      if (erro) {
        res.writeHead(404);
        return res.end();
      }
      if (mutacao && caminho === "/nexus-v2/" + mutacao.arquivo) {
        var texto = dados.toString("utf8");
        if (texto.indexOf(mutacao.de) !== -1) mutacaoAplicada = true;
        dados = Buffer.from(texto.replace(mutacao.de, mutacao.para), "utf8");
      }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(dados);
    });
  });
  return new Promise(function (resolve) { servidor.listen(PORTA_SITE, "127.0.0.1", function () { resolve(servidor); }); });
}
function pedir(metodo, caminho, corpo, token) {
  return new Promise(function (resolve, reject) {
    var dados = corpo === undefined ? "" : (typeof corpo === "string" ? corpo : JSON.stringify(corpo));
    var cab = { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) };
    if (token) cab.Authorization = "Bearer " + token;
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: cab }, function (res) {
      var bruto = "";
      res.on("data", function (p) { bruto += p; });
      res.on("end", function () {
        var json = {};
        try { json = JSON.parse(bruto || "{}"); } catch (e) { json = {}; }
        resolve({ status: res.statusCode, json: json });
      });
    });
    req.on("error", reject);
    if (dados) req.write(dados);
    req.end();
  });
}
function esperarMock(n) {
  return pedir("GET", "/api/notifications/vapid-key").catch(function () {
    if (n <= 0) throw new Error("mock não subiu");
    return new Promise(function (r) { setTimeout(r, 100); }).then(function () { return esperarMock(n - 1); });
  });
}
var sessoes = {};
async function login(email) {
  if (sessoes[email]) return sessoes[email];
  var r = await pedir("POST", "/api/users/login", { email: email, password: "senha123" });
  if (!r.json.token) throw new Error("login de " + email + " sem token");
  sessoes[email] = r.json;
  return r.json;
}
function acharPlaywright() {
  var tentativas = ["playwright", "/opt/node22/lib/node_modules/playwright"];
  for (var i = 0; i < tentativas.length; i++) {
    try { return require(tentativas[i]).chromium; } catch (e) {}
  }
  return null;
}

var navegador = null;

/* opcoes: email, escuro, zoom, rotas (lista de [padrão, função]) */
async function abrir(pagina, opcoes) {
  opcoes = opcoes || {};
  var s = opcoes.email ? await login(opcoes.email) : null;
  var largura = opcoes.zoom ? 195 : 390;
  var contexto = await navegador.newContext({ viewport: { width: largura, height: opcoes.zoom ? 422 : 844 }, deviceScaleFactor: opcoes.zoom ? 2 : 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: opcoes.escuro ? "dark" : "light" });
  if (s) {
    await contexto.addInitScript(function (dados) {
      try {
        if (!sessionStorage.getItem("__ini")) {
          localStorage.setItem("nexus_v2_token", dados.token);
          localStorage.setItem("nexus_v2_user", JSON.stringify(dados.user || {}));
          Object.keys(dados.local || {}).forEach(function (k) { localStorage.setItem(k, dados.local[k]); });
          Object.keys(dados.sessao || {}).forEach(function (k) { sessionStorage.setItem(k, dados.sessao[k]); });
          sessionStorage.setItem("__ini", "1");
        }
      } catch (e) {}
    }, Object.assign({}, s, { local: opcoes.local || {}, sessao: opcoes.sessao || {} }));
  }
  if (opcoes.antes) await contexto.addInitScript(opcoes.antes);
  var pedidos = [];
  await contexto.route("http://localhost:3000/**", async function (route) {
    var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
    pedidos.push(route.request().method() + " " + url.replace(/^https?:\/\/[^/]+/, "").split("?")[0]);
    var regras = opcoes.rotas || [];
    for (var i = 0; i < regras.length; i++) {
      if (regras[i][0].test(url)) {
        try { return await regras[i][1](route, url); } catch (erroRegra) { return; }
      }
    }
    try {
      var resposta = await route.fetch({ url: url });
      await route.fulfill({ response: resposta });
    } catch (e) {
      await route.abort().catch(function () {});
    }
  });
  /* Um clique que não acha o botão falha em 5 s, não em 30 (mutantes). */
  contexto.setDefaultTimeout(5000);
  var aba = await contexto.newPage();
  var erros = [];
  aba.on("pageerror", function (e) { erros.push(e.message); });
  var tema = opcoes.escuro ? "escuro" : "claro";
  var partes = pagina.split("#");
  var sep = partes[0].indexOf("?") === -1 ? "?" : "&";
  await aba.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + partes[0] + sep + "tema=" + tema + (partes.length > 1 ? "#" + partes.slice(1).join("#") : ""), { waitUntil: "load" });
  await aba.waitForLoadState("networkidle", { timeout: 4000 }).catch(function () {});
  await aba.waitForTimeout(200);
  return { pagina: aba, contexto: contexto, erros: erros, pedidos: pedidos };
}
async function print(t, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.evaluate(function () { window.scrollTo(0, 0); });
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png"), fullPage: false });
}
function visivel(sel) {
  var el = document.querySelector(sel);
  return !!(el && !el.closest("[hidden]") && el.getClientRects().length);
}
function textoDe(sel) {
  var el = document.querySelector(sel);
  return el && !el.closest("[hidden]") ? el.textContent.trim() : "";
}

function b64url(texto) {
  return Buffer.from(texto, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/* Mesmos formatos falsos do mock (dev/mock-api.js): nenhum é token de verdade. */
function tokenConfirmar(email, marca) { return "conf." + b64url(email) + "." + (marca || "ok00000000"); }
function tokenNova(email, versao, marca) { return "nova." + b64url(email) + "." + (versao || 0) + "." + (marca || "ok00000000"); }
/* Senhas falsas montadas em partes (o gitleaks lê "password: '...'" como chave). */
function senhaDeTeste(n) { return ["caderno", "azul", String(n)].join("-"); }
var contaN = 0;
function contaNova(prefixo) {
  contaN += 1;
  return prefixo + "-" + contaN + "-" + Date.now().toString(36) + "@exemplo.com";
}
async function confirmarPelaApi(email) {
  var s = await login(email);
  var r = await pedir("POST", "/api/users/email/verify", { token: tokenConfirmar(email) }, s.token);
  if (r.status !== 200) throw new Error("não confirmou " + email + " (" + r.status + ")");
}
function comCenario(padrao, cenario) {
  return [padrao, async function (route, url) {
    var alvo = url + (url.indexOf("?") === -1 ? "?" : "&") + "cenario=" + cenario;
    var resposta = await route.fetch({ url: alvo });
    await route.fulfill({ response: resposta });
  }];
}
function devagar(padrao, ms) {
  return [padrao, async function (route, url) {
    await new Promise(function (r) { setTimeout(r, ms); });
    var resposta = await route.fetch({ url: url });
    await route.fulfill({ response: resposta });
  }];
}
function quantos(t, trecho) {
  return t.pedidos.filter(function (p) { return p.indexOf(trecho) !== -1; }).length;
}
/* O token não pode estar no endereço, no localStorage nem numa variável da janela. */
function tokenEscondido(tok) {
  function valores(st) { var v = []; for (var i = 0; i < st.length; i++) v.push(st.getItem(st.key(i)) || ""); return v; }
  return {
    url: location.href.indexOf(tok) !== -1 || location.hash !== "",
    local: valores(localStorage).some(function (v) { return v.indexOf(tok) !== -1; }),
    sessao: valores(sessionStorage).some(function (v) { return v.indexOf(tok) !== -1; }),
    janela: typeof window.nexusLerTokenNovaSenha !== "undefined"
  };
}
function chaveConfirmar() {
  return sessionStorage.getItem("nexus_v2_confirmar_email");
}
async function printBloco(t, sel, nome) {
  if (!PASTA_PRINTS) return;
  await t.pagina.evaluate(function (s) { var el = document.querySelector(s); if (el) el.scrollIntoView({ block: "center" }); }, sel);
  await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, nome + ".png") });
}

var CASOS = {};
var RAPIDO = false;

CASOS.ajustes = async function (escuro) {
  var e = [];
  var sufixo = escuro ? "-escuro" : "";
  var a = contaNova("ajustes");
  var t = await abrir("ajustes.html", { email: a, escuro: escuro, rotas: [devagar(/email\/verify-request/, 700)] });
  await t.pagina.waitForSelector("#email-estado:not([hidden])", { timeout: 6000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () {
    return { endereco: document.getElementById("email-endereco").textContent, estado: document.getElementById("email-estado").textContent, botao: !document.getElementById("email-confirmar").hidden, rotulo: document.querySelector("#btn-confirmar-email .btn-rotulo").textContent, alto: document.getElementById("btn-confirmar-email").getBoundingClientRect().height };
  });
  if (r.endereco !== a || r.estado !== SPEC.naoConfirmado || !r.botao || r.rotulo !== SPEC.confirmarEmail || r.alto < 44) e.push("Ajustes: e-mail «Ainda não confirmado» e «Confirmar e-mail» " + JSON.stringify(r));
  await printBloco(t, "#conta-email", "ajustes-email" + sufixo);
  await t.pagina.click("#btn-confirmar-email");
  await t.pagina.waitForTimeout(200);
  var durante = await t.pagina.evaluate(function () { var b = document.getElementById("btn-confirmar-email"); return { off: b.disabled, texto: b.textContent.trim(), busy: b.getAttribute("aria-busy") }; });
  if (!durante.off || durante.texto !== SPEC.enviando || durante.busy !== "true") e.push("Ajustes: «Enviando…» com o botão desligado " + JSON.stringify(durante));
  await t.pagina.waitForSelector("#email-ok:not([hidden])", { timeout: 4000 }).catch(function () {});
  var depois = await t.pagina.evaluate(function () { var ok = document.getElementById("email-ok"); return { ok: ok.hidden ? "" : ok.textContent, live: ok.getAttribute("aria-live"), botao: document.getElementById("btn-confirmar-email").textContent.trim() }; });
  if (depois.ok !== SPEC.enviado || depois.live !== "polite" || depois.botao !== SPEC.enviarDeNovo) e.push("Ajustes: «Enviamos o link…» e «Enviar de novo» " + JSON.stringify(depois));
  if (quantos(t, "POST /api/users/email/verify-request") !== 1) e.push("Ajustes: um toque, um pedido");
  await printBloco(t, "#conta-email", "ajustes-email-enviado" + sufixo);
  await t.contexto.close();
  var b = contaNova("ajustes-ok");
  await confirmarPelaApi(b);
  var c = await abrir("ajustes.html", { email: b, escuro: escuro });
  await c.pagina.waitForSelector("#email-estado:not([hidden])", { timeout: 6000 }).catch(function () {});
  var rc = await c.pagina.evaluate(function () { return { estado: document.getElementById("email-estado").textContent, botao: !document.getElementById("email-confirmar").hidden }; });
  if (rc.estado !== SPEC.confirmado || rc.botao) e.push("Ajustes: e-mail confirmado sem botão " + JSON.stringify(rc));
  await printBloco(c, "#conta-email", "ajustes-email-confirmado" + sufixo);
  await c.contexto.close();
  if (escuro) return e;
  /* Servidor antigo (sem email_verified) e /me com erro: só o endereço. */
  var velhos = [[/\/api\/users\/me(\?|$)/, async function (route, url) { var resp = await route.fetch({ url: url.split("?")[0] + "?cenario=email-antigo" }); await route.fulfill({ response: resp }); }],
    [/\/api\/users\/me(\?|$)/, function (route) { return route.fulfill({ status: 500, contentType: "application/json", body: "{}" }); }]];
  for (var i = 0; i < velhos.length; i++) {
    var v = await abrir("ajustes.html", { email: a, rotas: [velhos[i]] });
    await v.pagina.waitForTimeout(500);
    var rv = await v.pagina.evaluate(function () { return { bloco: !document.getElementById("conta-email").hidden, endereco: document.getElementById("email-endereco").textContent, estado: !document.getElementById("email-estado").hidden, botao: !document.getElementById("email-confirmar").hidden }; });
    if (!rv.bloco || rv.endereco !== a || rv.estado || rv.botao) e.push("Ajustes " + (i ? "/me com erro" : "servidor antigo") + ": só o endereço " + JSON.stringify(rv));
    await v.contexto.close();
  }
  if (RAPIDO) return e;
  var erros = [["email-429", SPEC.ajustes429], ["email-503", SPEC.ajustes503], ["email-sem-rota", SPEC.ajustes503]];
  for (var j = 0; j < erros.length; j++) {
    var x = await abrir("ajustes.html?cenario=" + erros[j][0], { email: contaNova("ajustes-erro") });
    await x.pagina.waitForSelector("#email-confirmar:not([hidden])", { timeout: 6000 }).catch(function () {});
    await x.pagina.click("#btn-confirmar-email");
    await x.pagina.waitForSelector("#email-erro:not([hidden])", { timeout: 4000 }).catch(function () {});
    var rx = await x.pagina.evaluate(function () { var el = document.getElementById("email-erro"); return { texto: el.hidden ? "" : el.textContent, role: el.getAttribute("role"), botao: document.getElementById("btn-confirmar-email").disabled }; });
    if (rx.texto !== erros[j][1] || rx.role !== "alert" || rx.botao) e.push("Ajustes " + erros[j][0] + ": «" + erros[j][1] + "» " + JSON.stringify(rx));
    if (j === 1) await printBloco(x, "#conta-email", "ajustes-email-erro");
    await x.contexto.close();
  }
  var off = await abrir("ajustes.html", { email: contaNova("ajustes-off") });
  await off.pagina.waitForSelector("#email-confirmar:not([hidden])", { timeout: 6000 }).catch(function () {});
  await off.contexto.setOffline(true);
  await off.pagina.click("#btn-confirmar-email");
  await off.pagina.waitForTimeout(200);
  var ro = await off.pagina.evaluate(textoDe, "#email-erro");
  if (ro !== SPEC.semRedeLink || quantos(off, "verify-request")) e.push("Ajustes sem internet: «" + SPEC.semRedeLink + "» e nada enviado (" + ro + ")");
  await printBloco(off, "#conta-email", "ajustes-email-sem-internet");
  await off.contexto.close();
  return e;
};

CASOS.confirmar = async function (escuro) {
  var e = [];
  var sufixo = escuro ? "-escuro" : "";
  /* Sem sessão: pede para entrar; o token atravessa o login; volta e espera um toque. */
  var c = contaNova("confirma");
  var tok = tokenConfirmar(c);
  var t = await abrir("confirmar-email.html#t=" + tok, { escuro: escuro });
  var esc = await t.pagina.evaluate(tokenEscondido, tok);
  if (esc.url || esc.local) e.push("confirmar: o token sai da barra e não vai para o localStorage " + JSON.stringify(esc));
  if ((await t.pagina.evaluate(chaveConfirmar)) !== tok) e.push("confirmar: o token fica só nesta aba (sessionStorage)");
  var ve = await t.pagina.evaluate(function () { return { vista: !document.getElementById("vista-entrar").hidden, texto: document.querySelector("#vista-entrar .texto-senha").textContent, foco: document.activeElement && document.activeElement.id }; });
  if (!ve.vista || ve.texto !== SPEC.entrarParaConfirmar || ve.foco !== "titulo") e.push("confirmar sem sessão: «" + SPEC.entrarParaConfirmar + "» com o foco no título " + JSON.stringify(ve));
  await print(t, "confirmar-entrar" + sufixo);
  await t.pagina.click("#link-entrar");
  await t.pagina.waitForSelector("#form-entrar", { timeout: 6000 }).catch(function () {});
  await t.pagina.fill("#entrar-email", c);
  await t.pagina.fill("#entrar-senha", "senha123");
  await t.pagina.click("#btn-entrar");
  await t.pagina.waitForURL(/confirmar-email\.html/, { timeout: 8000 }).catch(function () {});
  await t.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
  await t.pagina.waitForTimeout(300);
  var volta = await t.pagina.evaluate(function () { return { url: location.pathname, pronto: !document.getElementById("vista-pronto").hidden, chave: sessionStorage.getItem("nexus_v2_confirmar_email") }; });
  if (!/confirmar-email\.html$/.test(volta.url) || !volta.pronto || volta.chave !== tok) e.push("confirmar: depois do login volta com o token " + JSON.stringify(volta));
  if (quantos(t, "POST /api/users/email/verify") !== 0) e.push("confirmar: nada é enviado sem o toque");
  await print(t, "confirmar-pronto" + sufixo);
  await t.pagina.click("#btn-confirmar");
  await t.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 4000 }).catch(function () {});
  var feito = await t.pagina.evaluate(function () { return { texto: document.getElementById("aviso-feito").textContent, live: document.getElementById("aviso-feito").getAttribute("aria-live"), chave: sessionStorage.getItem("nexus_v2_confirmar_email"), hoje: document.getElementById("link-hoje").textContent }; });
  if (feito.texto !== SPEC.emailConfirmado || feito.live !== "polite" || feito.chave !== null || feito.hoje !== SPEC.irParaHoje) e.push("confirmar 200: «E-mail confirmado.», o token sai da aba " + JSON.stringify(feito));
  await print(t, "confirmar-feito" + sufixo);
  await t.contexto.close();
  var eu = await pedir("GET", "/api/users/me", undefined, (await login(c)).token);
  if (!eu.json.user || eu.json.user.email_verified !== true) e.push("confirmar: a conta ficou confirmada no mock");
  /* Com sessão, token de outra conta: 400, a tela troca e o token sai. */
  var d = contaNova("confirma-outra");
  var tokOutra = tokenConfirmar(contaNova("estranho"));
  var o = await abrir("confirmar-email.html#t=" + tokOutra, { email: d, escuro: escuro });
  await o.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
  await o.pagina.click("#btn-confirmar");
  await o.pagina.waitForSelector("#vista-vencido:not([hidden])", { timeout: 4000 }).catch(function () {});
  var vo = await o.pagina.evaluate(function () { return { texto: document.getElementById("alerta-vencido").textContent, role: document.getElementById("alerta-vencido").getAttribute("role"), chave: sessionStorage.getItem("nexus_v2_confirmar_email"), ajustes: document.getElementById("link-ajustes").textContent }; });
  if (vo.texto !== SPEC.linkVencidoConfirmar || vo.role !== "alert" || vo.chave !== null || vo.ajustes !== SPEC.abrirAjustes) e.push("confirmar com token de outra conta: 400, «" + SPEC.linkVencidoConfirmar + "» " + JSON.stringify(vo));
  await print(o, "confirmar-vencido" + sufixo);
  await o.contexto.close();
  if (escuro) return e;
  /* 401 de sessão vencida: vai para a entrada e o token fica nesta aba. */
  var tok401 = tokenConfirmar("sessao-encerrada@exemplo.com");
  var v = await abrir("confirmar-email.html#t=" + tok401, { email: "sessao-encerrada@exemplo.com" });
  await v.pagina.waitForTimeout(600);
  if (/confirmar-email\.html$/.test(new URL(v.pagina.url()).pathname) && await v.pagina.evaluate(visivel, "#btn-confirmar")) await v.pagina.click("#btn-confirmar").catch(function () {});
  await v.pagina.waitForURL(/index\.html/, { timeout: 6000 }).catch(function () {});
  await v.pagina.waitForTimeout(200);
  var r401 = await v.pagina.evaluate(function () { return { url: location.pathname, chave: sessionStorage.getItem("nexus_v2_confirmar_email"), token: localStorage.getItem("nexus_v2_token") }; });
  if (!/index\.html$/.test(r401.url) || r401.chave !== tok401 || r401.token) e.push("confirmar com sessão vencida: vai para entrar e o token fica nesta aba " + JSON.stringify(r401));
  await v.contexto.close();
  if (RAPIDO) return e;
  var erros = [["verify-503", SPEC.confirmar503, SPEC.tentarDeNovo], ["verify-429", SPEC.muitasTentativas, SPEC.confirmarEmail], ["verify-sem-rota", SPEC.confirmar503, SPEC.tentarDeNovo]];
  for (var i = 0; i < erros.length; i++) {
    var x = await abrir("confirmar-email.html?cenario=" + erros[i][0] + "#t=" + tokenConfirmar(d), { email: d });
    await x.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
    await x.pagina.click("#btn-confirmar");
    await x.pagina.waitForSelector("#alerta-confirmar:not([hidden])", { timeout: 4000 }).catch(function () {});
    var rx = await x.pagina.evaluate(function () { var a = document.getElementById("alerta-confirmar"); var b = document.getElementById("btn-confirmar"); return { texto: a.hidden ? "" : a.textContent, role: a.getAttribute("role"), botao: b.textContent.trim(), off: b.disabled, chave: !!sessionStorage.getItem("nexus_v2_confirmar_email") }; });
    if (rx.texto !== erros[i][1] || rx.role !== "alert" || rx.botao !== erros[i][2] || rx.off || !rx.chave) e.push("confirmar " + erros[i][0] + ": «" + erros[i][1] + "» e «" + erros[i][2] + "», o token fica " + JSON.stringify(rx));
    if (i === 0) await print(x, "confirmar-erro");
    await x.contexto.close();
  }
  var off = await abrir("confirmar-email.html#t=" + tokenConfirmar(d), { email: d });
  await off.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
  await off.contexto.setOffline(true);
  await off.pagina.click("#btn-confirmar");
  await off.pagina.waitForTimeout(200);
  var ro = await off.pagina.evaluate(textoDe, "#alerta-confirmar");
  if (ro !== SPEC.semRedeConfirmar || quantos(off, "/email/verify")) e.push("confirmar sem internet: «" + SPEC.semRedeConfirmar + "» e nada enviado (" + ro + ")");
  await print(off, "confirmar-sem-internet");
  await off.contexto.close();
  /* Marca de vencido: 400 também. */
  var venc = await abrir("confirmar-email.html#t=" + tokenConfirmar(d, "vencido"), { email: d });
  await venc.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
  await venc.pagina.click("#btn-confirmar");
  await venc.pagina.waitForSelector("#vista-vencido:not([hidden])", { timeout: 4000 }).catch(function () {});
  if (!(await venc.pagina.evaluate(visivel, "#vista-vencido"))) e.push("confirmar com link vencido: 400");
  await venc.contexto.close();
  /* Sem token e com token estragado. */
  var casos = ["confirmar-email.html", "confirmar-email.html#t=%3Cscript%3Ealert(1)%3C%2Fscript%3E"];
  for (var k = 0; k < casos.length; k++) {
    var s = await abrir(casos[k], { email: d });
    var rs = await s.pagina.evaluate(function () { return { texto: (document.getElementById("texto-sem-token") || {}).textContent, ve: !document.getElementById("vista-sem-token").hidden, hash: location.hash, chave: sessionStorage.getItem("nexus_v2_confirmar_email") }; });
    if (!rs.ve || rs.texto !== SPEC.semTokenConfirmar || rs.hash || rs.chave) e.push("confirmar " + (k ? "com token estragado" : "sem token") + ": «" + SPEC.semTokenConfirmar + "» " + JSON.stringify(rs));
    if (!k) await print(s, "confirmar-sem-token");
    await s.contexto.close();
  }
  return e;
};

CASOS.esqueci = async function (escuro) {
  var e = [];
  var sufixo = escuro ? "-escuro" : "";
  var t = await abrir("index.html#esqueci-a-senha", { escuro: escuro, rotas: [devagar(/forgot-password/, 600)] });
  await t.pagina.waitForSelector("#vista-pedir-link:not([hidden])", { timeout: 6000 }).catch(function () {});
  var r = await t.pagina.evaluate(function () {
    return { titulo: document.getElementById("titulo-pedir-link").textContent, aviso: document.getElementById("pedir-aviso").textContent, botao: document.querySelector("#btn-pedir-link .btn-rotulo").textContent, chave: document.getElementById("link-usar-chave").textContent, chaveVe: !!document.getElementById("link-usar-chave").getClientRects().length, entrar: !document.getElementById("vista-entrar").hidden };
  });
  if (r.titulo !== SPEC.tituloPedir || r.aviso !== SPEC.avisoPedir || r.botao !== SPEC.enviarLink || r.chave !== SPEC.usarChaveLink || !r.chaveVe || r.entrar) e.push("esqueci: «Nova senha», a frase igual para todos, «Enviar link» e «Usar a chave de recuperação» " + JSON.stringify(r));
  await print(t, "esqueci" + sufixo);
  await t.pagina.fill("#pedir-email", "abc");
  await t.pagina.click("#btn-pedir-link");
  await t.pagina.waitForTimeout(150);
  var inv = await t.pagina.evaluate(textoDe, "#pedir-email-erro");
  if (inv !== SPEC.emailInvalido || quantos(t, "forgot-password")) e.push("esqueci: e-mail errado «" + SPEC.emailInvalido + "» sem pedido (" + inv + ")");
  /* E-mail que não existe: a mesma resposta da conta confirmada. */
  await t.pagina.fill("#pedir-email", "ninguem-aqui@exemplo.com");
  await t.pagina.click("#btn-pedir-link");
  await t.pagina.waitForTimeout(200);
  var durante = await t.pagina.evaluate(function () { var b = document.getElementById("btn-pedir-link"); return { off: b.disabled, texto: b.textContent.trim() }; });
  if (!durante.off || durante.texto !== SPEC.enviando) e.push("esqueci: «Enviando…» com o botão desligado " + JSON.stringify(durante));
  await t.pagina.waitForSelector("#pedido-feito:not([hidden])", { timeout: 4000 }).catch(function () {});
  var um = await t.pagina.evaluate(function () { return { texto: document.getElementById("aviso-pedido").textContent, form: !document.getElementById("form-pedir-link").hidden, live: document.getElementById("aviso-pedido").getAttribute("aria-live"), campo: document.getElementById("pedir-email").value }; });
  if (um.texto !== SPEC.pedidoEnviado || um.form || um.live !== "polite" || um.campo) e.push("esqueci: a resposta troca a tela, igual para todos " + JSON.stringify(um));
  await print(t, "esqueci-enviado" + sufixo);
  await t.pagina.click("#pedido-voltar");
  await t.pagina.waitForTimeout(200);
  if (!(await t.pagina.evaluate(visivel, "#vista-entrar"))) e.push("esqueci: «Voltar para entrar» volta à entrada");
  var ok = contaNova("esqueci-ok");
  await confirmarPelaApi(ok);
  await t.pagina.evaluate(function () { location.hash = "#esqueci-a-senha"; });
  await t.pagina.waitForTimeout(200);
  if (!(await t.pagina.evaluate(visivel, "#form-pedir-link"))) e.push("esqueci: ao voltar, o campo aparece de novo");
  await t.pagina.fill("#pedir-email", ok);
  await t.pagina.click("#btn-pedir-link");
  await t.pagina.waitForSelector("#pedido-feito:not([hidden])", { timeout: 4000 }).catch(function () {});
  var dois = await t.pagina.evaluate(function () { return document.getElementById("aviso-pedido").textContent; });
  if (dois !== um.texto) e.push("esqueci: conta confirmada e e-mail desconhecido recebem a mesma frase");
  /* A chave de recuperação continua: «Usar a chave», com «Voltar». */
  await t.pagina.click("#pedido-voltar");
  await t.pagina.waitForTimeout(150);
  await t.pagina.evaluate(function () { location.hash = "#esqueci-a-senha"; });
  await t.pagina.waitForTimeout(150);
  await t.pagina.click("#link-usar-chave");
  await t.pagina.waitForTimeout(200);
  var ch = await t.pagina.evaluate(function () { return { ve: !document.getElementById("vista-esqueci").hidden, titulo: document.getElementById("titulo-esqueci").textContent, campo: !!document.getElementById("esqueci-chave").getClientRects().length, voltar: document.getElementById("chave-voltar").textContent, titulo2: document.title }; });
  if (!ch.ve || ch.titulo !== SPEC.tituloChave || !ch.campo || ch.voltar !== SPEC.voltar || ch.titulo2 !== "Usar a chave — Nexus") e.push("esqueci: «Usar a chave» com o campo da chave e «Voltar» " + JSON.stringify(ch));
  await print(t, "usar-chave" + sufixo);
  await t.pagina.click("#chave-voltar");
  await t.pagina.waitForTimeout(150);
  if (!(await t.pagina.evaluate(visivel, "#vista-pedir-link"))) e.push("esqueci: «Voltar» da chave volta ao pedido do link");
  await t.contexto.close();
  if (escuro) return e;
  /* A entrada continua com «Esqueci a senha». */
  var ent = await abrir("index.html#entrar", {});
  if (!(await ent.pagina.evaluate(function () { var a = document.querySelector('#vista-entrar a[href="#esqueci-a-senha"]'); return !!(a && a.getClientRects().length); }))) e.push("Entrar: o link «Esqueci a senha» continua");
  await ent.contexto.close();
  var erros = [["forgot-429", SPEC.pedir429], ["forgot-503", SPEC.pedir503], ["forgot-sem-rota", SPEC.pedir503]];
  for (var i = 0; i < erros.length; i++) {
    if (RAPIDO && i === 0) continue;
    var x = await abrir("index.html#esqueci-a-senha", { rotas: [comCenario(/forgot-password/, erros[i][0])] });
    await x.pagina.fill("#pedir-email", "alguem@exemplo.com");
    await x.pagina.click("#btn-pedir-link");
    await x.pagina.waitForSelector("#alerta-pedir-link:not([hidden])", { timeout: 4000 }).catch(function () {});
    var rx = await x.pagina.evaluate(function () { var a = document.getElementById("alerta-pedir-link"); return { texto: a.hidden ? "" : a.textContent.trim(), role: a.getAttribute("role"), form: !document.getElementById("form-pedir-link").hidden, off: document.getElementById("btn-pedir-link").disabled }; });
    if (rx.texto !== erros[i][1] || rx.role !== "alert" || !rx.form || rx.off) e.push("esqueci " + erros[i][0] + ": «" + erros[i][1] + "» " + JSON.stringify(rx));
    if (i === 1) await print(x, "esqueci-erro");
    await x.contexto.close();
  }
  if (RAPIDO) return e;
  var off = await abrir("index.html#esqueci-a-senha", {});
  await off.contexto.setOffline(true);
  await off.pagina.fill("#pedir-email", "alguem@exemplo.com");
  await off.pagina.click("#btn-pedir-link");
  await off.pagina.waitForTimeout(200);
  var ro = await off.pagina.evaluate(textoDe, "#alerta-pedir-link");
  if (ro !== SPEC.semRedeLink || quantos(off, "forgot-password")) e.push("esqueci sem internet: «" + SPEC.semRedeLink + "» e nada enviado (" + ro + ")");
  await print(off, "esqueci-sem-internet");
  await off.contexto.close();
  return e;
};

CASOS.novaSenha = async function (escuro) {
  var e = [];
  var sufixo = escuro ? "-escuro" : "";
  var f = contaNova("nova");
  await confirmarPelaApi(f);
  var tok = tokenNova(f, 0);
  /* Com uma sessão aberta neste aparelho, para ver que o 200 a apaga. */
  var t = await abrir("nova-senha.html#t=" + tok, { email: f, escuro: escuro });
  var esc = await t.pagina.evaluate(tokenEscondido, tok);
  if (esc.url || esc.local || esc.sessao || esc.janela) e.push("nova-senha: o token fica só na memória da página " + JSON.stringify(esc));
  var r = await t.pagina.evaluate(function () { return { form: !document.getElementById("vista-form").hidden, foco: document.activeElement && document.activeElement.id, rotulos: Array.prototype.map.call(document.querySelectorAll("#form-nova label"), function (l) { return l.textContent; }).join("|"), botao: document.querySelector("#btn-salvar .btn-rotulo").textContent, olho: document.getElementById("nova-olho").textContent }; });
  if (!r.form || r.foco !== "titulo" || r.rotulos !== SPEC.novaSenha + "|" + SPEC.confirmarNovaSenha || r.botao !== SPEC.salvarNovaSenha || r.olho !== SPEC.mostrarSenha) e.push("nova-senha: os campos da spec, foco no título " + JSON.stringify(r));
  await print(t, "nova-senha" + sufixo);
  async function tentar(a, b) {
    await t.pagina.fill("#nova-senha", a);
    await t.pagina.fill("#nova-confirma", b);
    await t.pagina.click("#btn-salvar");
    await t.pagina.waitForTimeout(250);
    return t.pagina.evaluate(function () { return { senha: (document.getElementById("nova-senha-erro").hidden ? "" : document.getElementById("nova-senha-erro").textContent), confirma: (document.getElementById("nova-confirma-erro").hidden ? "" : document.getElementById("nova-confirma-erro").textContent) }; });
  }
  var dif = await tentar(senhaDeTeste(1), senhaDeTeste(2));
  if (dif.confirma !== SPEC.senhasDiferentes) e.push("nova-senha: «" + SPEC.senhasDiferentes + "» (" + JSON.stringify(dif) + ")");
  var curta = await tentar("abc", "abc");
  if (curta.senha !== SPEC.senhaCurta) e.push("nova-senha: curta «" + SPEC.senhaCurta + "»");
  if (quantos(t, "reset-password")) e.push("nova-senha: diferentes e curta não mandam pedido");
  if (!escuro) await print(t, "nova-senha-erro-campo");
  var igual = await tentar("senha123", "senha123");
  if (igual.senha !== SPEC.senhaIgual) e.push("nova-senha: igual à atual «" + SPEC.senhaIgual + "» (" + JSON.stringify(igual) + ")");
  await t.pagina.fill("#nova-senha", senhaDeTeste(9));
  await t.pagina.fill("#nova-confirma", senhaDeTeste(9));
  await t.pagina.click("#btn-salvar");
  await t.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 4000 }).catch(function () {});
  var feito = await t.pagina.evaluate(function () { return { texto: document.getElementById("aviso-feito").textContent, live: document.getElementById("aviso-feito").getAttribute("aria-live"), sessao: localStorage.getItem("nexus_v2_token"), entrar: document.getElementById("link-entrar").textContent, campos: document.getElementById("nova-senha").value }; });
  if (feito.texto !== SPEC.senhaTrocada || feito.live !== "polite" || feito.sessao || feito.entrar !== SPEC.entrarComNova || feito.campos) e.push("nova-senha 200: «Senha trocada…», a sessão do aparelho sai " + JSON.stringify(feito));
  await print(t, "nova-senha-feito" + sufixo);
  await t.pagina.click("#link-entrar");
  await t.pagina.waitForTimeout(400);
  if (!(await t.pagina.evaluate(visivel, "#form-entrar"))) e.push("nova-senha: «Entrar com a nova senha» abre a entrada");
  await t.contexto.close();
  /* O mesmo link de novo não vale. */
  var de = await abrir("nova-senha.html#t=" + tok, { escuro: escuro });
  await de.pagina.fill("#nova-senha", senhaDeTeste(8));
  await de.pagina.fill("#nova-confirma", senhaDeTeste(8));
  await de.pagina.click("#btn-salvar");
  await de.pagina.waitForSelector("#vista-link:not([hidden])", { timeout: 4000 }).catch(function () {});
  var rl = await de.pagina.evaluate(function () { return { texto: document.getElementById("alerta-link").textContent, role: document.getElementById("alerta-link").getAttribute("role"), pedir: document.getElementById("link-pedir").textContent, href: document.getElementById("link-pedir").getAttribute("href") }; });
  if (rl.texto !== SPEC.linkNaoVale || rl.role !== "alert" || rl.pedir !== SPEC.pedirOutroLink || !/index\.html(\?[^#]*)?#esqueci-a-senha$/.test(rl.href)) e.push("nova-senha: link usado «" + SPEC.linkNaoVale + "» e «Pedir outro link» " + JSON.stringify(rl));
  await print(de, "nova-senha-link" + sufixo);
  await de.contexto.close();
  if (escuro || RAPIDO) return e;
  var sem = await abrir("nova-senha.html", {});
  if (!(await sem.pagina.evaluate(visivel, "#vista-link"))) e.push("nova-senha sem token: «" + SPEC.linkNaoVale + "»");
  await sem.contexto.close();
  var g = contaNova("nova-erro");
  await confirmarPelaApi(g);
  var erros = [["reset-429", SPEC.muitasTentativas], ["reset-503", SPEC.trocar503], ["reset-sem-rota", SPEC.trocar503]];
  for (var i = 0; i < erros.length; i++) {
    var x = await abrir("nova-senha.html?cenario=" + erros[i][0] + "#t=" + tokenNova(g, 0), {});
    await x.pagina.fill("#nova-senha", senhaDeTeste(7));
    await x.pagina.fill("#nova-confirma", senhaDeTeste(7));
    await x.pagina.click("#btn-salvar");
    await x.pagina.waitForSelector("#alerta-nova:not([hidden])", { timeout: 4000 }).catch(function () {});
    var rx = await x.pagina.evaluate(function () { var a = document.getElementById("alerta-nova"); return { texto: a.hidden ? "" : a.textContent, role: a.getAttribute("role"), off: document.getElementById("btn-salvar").disabled, form: !document.getElementById("vista-form").hidden }; });
    if (rx.texto !== erros[i][1] || rx.role !== "alert" || rx.off || !rx.form) e.push("nova-senha " + erros[i][0] + ": «" + erros[i][1] + "» " + JSON.stringify(rx));
    if (i === 1) await print(x, "nova-senha-erro");
    await x.contexto.close();
  }
  var off = await abrir("nova-senha.html#t=" + tokenNova(g, 0), {});
  await off.contexto.setOffline(true);
  await off.pagina.fill("#nova-senha", senhaDeTeste(7));
  await off.pagina.fill("#nova-confirma", senhaDeTeste(7));
  await off.pagina.click("#btn-salvar");
  await off.pagina.waitForTimeout(200);
  var ro = await off.pagina.evaluate(textoDe, "#alerta-nova");
  if (ro !== SPEC.semRedeTrocar || quantos(off, "reset-password")) e.push("nova-senha sem internet: «" + SPEC.semRedeTrocar + "» e nada enviado (" + ro + ")");
  await print(off, "nova-senha-sem-internet");
  await off.contexto.close();
  return e;
};

CASOS.zoom = async function (escuro) {
  var e = [];
  var sufixo = escuro ? "-escuro" : "";
  var d = contaNova("zoom");
  await confirmarPelaApi(d);
  var telas = [
    ["confirmar-email.html#t=" + tokenConfirmar(contaNova("zoom-c")), { email: contaNova("zoom-s") }, "#vista-pronto", "confirmar-200"],
    ["nova-senha.html#t=" + tokenNova(d, 0), {}, "#vista-form", "nova-senha-200"],
    ["index.html#esqueci-a-senha", {}, "#vista-pedir-link", "esqueci-200"]
  ];
  for (var i = 0; i < telas.length; i++) {
    var t = await abrir(telas[i][0], Object.assign({ zoom: true, escuro: escuro }, telas[i][1]));
    await t.pagina.waitForSelector(telas[i][2] + ":not([hidden])", { timeout: 6000 }).catch(function () {});
    var r = await t.pagina.evaluate(function (sel) {
      var vista = document.querySelector(sel);
      var botoes = Array.prototype.filter.call(document.querySelectorAll(sel + " .btn, #link-ajuda"), function (b) { return b.getClientRects().length; });
      return {
        ve: !!(vista && !vista.hidden),
        sai: document.documentElement.scrollWidth > window.innerWidth + 1,
        baixos: botoes.filter(function (b) { return b.getBoundingClientRect().height < 43.5; }).map(function (b) { return b.id || b.textContent.trim(); }),
        cortados: botoes.filter(function (b) { return b.scrollWidth > b.clientWidth + 1; }).map(function (b) { return b.id || b.textContent.trim(); })
      };
    }, telas[i][2]);
    if (!r.ve || r.sai || r.baixos.length || r.cortados.length) e.push(telas[i][3] + ": a 200% cabe, botões de 44 px " + JSON.stringify(r));
    await print(t, telas[i][3] + sufixo);
    await t.contexto.close();
  }
  return e;
};

/* Revisão do Argos e da Clara no #115 (cada item falhava no código anterior). */
var PUSH_FALSO = function (opcoes) {
  /* Um aparelho com aviso inscrito (o Chromium sem tela não tem push). */
  window.__unsub = 0;
  var inscricao = { endpoint: "https://push.exemplo.test/aparelho-1", unsubscribe: function () { window.__unsub += 1; return Promise.resolve(true); }, toJSON: function () { return { endpoint: this.endpoint }; } };
  var registro = { pushManager: { getSubscription: function () { return Promise.resolve(inscricao); } } };
  try {
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: function () { return Promise.resolve(registro); }, register: function () { return Promise.resolve(registro); } } });
  } catch (e) {}
};
var SO_PARTE = "";
function parteDaRevisao(nome) { return !SO_PARTE || SO_PARTE === nome; }
CASOS.revisao = async function () {
  var e = [];
  if (parteDaRevisao("avisos")) {
    /* 1. Link da conta A com a conta B entrada: a troca cancela os avisos de B. */
    var a = contaNova("rev-a");
    await confirmarPelaApi(a);
    var b = contaNova("rev-b");
    var t = await abrir("nova-senha.html#t=" + tokenNova(a, 0), { email: b, antes: PUSH_FALSO });
    await t.pagina.fill("#nova-senha", senhaDeTeste(5));
    await t.pagina.fill("#nova-confirma", senhaDeTeste(5));
    await t.pagina.click("#btn-salvar");
    await t.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 6000 }).catch(function () {});
    var r1 = await t.pagina.evaluate(function () { return { feito: !document.getElementById("vista-feito").hidden, unsub: window.__unsub, token: localStorage.getItem("nexus_v2_token") }; });
    if (!r1.feito || r1.unsub !== 1 || r1.token || quantos(t, "DELETE /api/notifications/subscribe") !== 1) e.push("nova-senha com outra conta entrada: cancela os avisos dela (servidor e aparelho) antes de apagar a sessão " + JSON.stringify(r1));
    await t.contexto.close();
    /* 1b. Se cancelar os avisos travar, a troca já valeu e a tela diz a verdade. */
    var a2 = contaNova("rev-a2");
    await confirmarPelaApi(a2);
    var trava = [/\/api\/notifications\/subscribe/, function () { return new Promise(function () {}); }];
    var t2 = await abrir("nova-senha.html#t=" + tokenNova(a2, 0), { email: contaNova("rev-b2"), antes: PUSH_FALSO, rotas: [trava] });
    await t2.pagina.fill("#nova-senha", senhaDeTeste(5));
    await t2.pagina.fill("#nova-confirma", senhaDeTeste(5));
    await t2.pagina.click("#btn-salvar");
    await t2.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 9000 }).catch(function () {});
    var r1b = await t2.pagina.evaluate(function () { return { feito: !document.getElementById("vista-feito").hidden, texto: document.getElementById("aviso-feito").textContent, token: localStorage.getItem("nexus_v2_token") }; });
    if (!r1b.feito || r1b.texto !== SPEC.senhaTrocada || r1b.token) e.push("nova-senha com o cancelamento travado: a troca aparece como feita e a sessão sai " + JSON.stringify(r1b));
    await t2.contexto.close();
  }
  if (parteDaRevisao("sessao")) {
    /* 2. Sessão vencida ou aceite pendente no aparelho: a página não confere a sessão. */
    var contas = ["sessao-encerrada@exemplo.com", "reaceitar@exemplo.com"];
    for (var i = 0; i < contas.length; i++) {
      var a3 = contaNova("rev-a3");
      await confirmarPelaApi(a3);
      var t3 = await abrir("nova-senha.html#t=" + tokenNova(a3, 0), { email: contas[i] });
      await t3.pagina.waitForTimeout(1200);
      var r2 = await t3.pagina.evaluate(function () { return { url: location.pathname + location.hash, form: !!document.getElementById("vista-form") && !document.getElementById("vista-form").hidden }; });
      if (!/nova-senha\.html$/.test(r2.url) || !r2.form) e.push("nova-senha com " + contas[i] + " no aparelho: fica na página e não perde o link " + JSON.stringify(r2));
      else {
        await t3.pagina.fill("#nova-senha", senhaDeTeste(6));
        await t3.pagina.fill("#nova-confirma", senhaDeTeste(6));
        await t3.pagina.click("#btn-salvar");
        await t3.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 6000 }).catch(function () {});
        if (!(await t3.pagina.evaluate(visivel, "#vista-feito"))) e.push("nova-senha com " + contas[i] + " no aparelho: a troca funciona");
      }
      if (quantos(t3, "/api/users/me")) e.push("nova-senha não confere a sessão (" + contas[i] + ")");
      await t3.contexto.close();
    }
  }
  if (parteDaRevisao("saida")) {
    /* 3. Saída da confirmação: «Ir para Hoje» apaga o token pendente; o app não prende. */
    var c = contaNova("rev-c");
    var tc = await abrir("confirmar-email.html#t=" + tokenConfirmar(c), { email: c });
    await tc.pagina.waitForSelector("#vista-pronto:not([hidden])", { timeout: 6000 }).catch(function () {});
    var saida = await tc.pagina.evaluate(function () { var l = document.querySelector("#vista-pronto #link-sair-hoje"); return l && l.getClientRects().length ? { texto: l.textContent.trim(), alto: l.getBoundingClientRect().height } : null; });
    if (!saida || saida.texto !== SPEC.irParaHoje || saida.alto < 44) e.push("confirmar: «Ir para Hoje» como saída " + JSON.stringify(saida));
    else {
      await tc.pagina.click("#vista-pronto #link-sair-hoje");
      await tc.pagina.waitForURL(/hoje\.html|onboarding\.html/, { timeout: 6000 }).catch(function () {});
      var r3 = await tc.pagina.evaluate(function () { return { url: location.pathname, chave: sessionStorage.getItem("nexus_v2_confirmar_email") }; });
      if (!/hoje\.html|onboarding\.html/.test(r3.url) || r3.chave) e.push("confirmar: «Ir para Hoje» apaga o token pendente " + JSON.stringify(r3));
    }
    await tc.contexto.close();
    var semTok = await abrir("confirmar-email.html", { email: c });
    var st = await semTok.pagina.evaluate(function () { var l = document.querySelector("#vista-sem-token .btn"); return l && l.getClientRects().length ? l.textContent.trim() : ""; });
    if (st !== SPEC.irParaHoje) e.push("confirmar sem token: «Ir para Hoje» (" + st + ")");
    await semTok.contexto.close();
    var semSess = await abrir("confirmar-email.html", {});
    var ss = await semSess.pagina.evaluate(function () { var l = document.querySelector("#vista-sem-token .btn"); return l && l.getClientRects().length ? l.textContent.trim() : ""; });
    if (ss !== SPEC.entrar) e.push("confirmar sem token e sem sessão: «Entrar» (" + ss + ")");
    await semSess.contexto.close();
    /* Já voltou uma vez: abrir o app segue para Hoje e o token pendente sai. */
    var vol = await abrir("index.html", { email: c, sessao: { nexus_v2_confirmar_email: tokenConfirmar(c), nexus_v2_confirmar_voltou: "1" } });
    await vol.pagina.waitForURL(/hoje\.html|onboarding\.html/, { timeout: 6000 }).catch(function () {});
    var rv = await vol.pagina.evaluate(function () { return { url: location.pathname, chave: sessionStorage.getItem("nexus_v2_confirmar_email") }; });
    if (!/hoje\.html|onboarding\.html/.test(rv.url) || rv.chave) e.push("abrir o app depois de já voltar à confirmação: segue e o token sai " + JSON.stringify(rv));
    await vol.contexto.close();
  }
  if (parteDaRevisao("mesmaAba")) {
    /* 4. Link aberto na mesma aba, já nessa página (só muda o #). */
    var c4 = contaNova("rev-c4");
    var h = await abrir("confirmar-email.html", { email: c4 });
    var tokH = tokenConfirmar(c4, "mesma0000");
    await h.pagina.evaluate(function (x) { location.hash = "#t=" + x; }, tokH);
    await h.pagina.waitForTimeout(300);
    var rh = await h.pagina.evaluate(function (x) { return { hash: location.hash, url: location.href.indexOf(x) !== -1, chave: sessionStorage.getItem("nexus_v2_confirmar_email") === x, pronto: !document.getElementById("vista-pronto").hidden }; }, tokH);
    if (rh.hash || rh.url || !rh.chave || !rh.pronto) e.push("confirmar com o link na mesma aba: o token sai da barra e a tela fica pronta " + JSON.stringify(rh));
    await h.contexto.close();
    var a4 = contaNova("rev-a4");
    await confirmarPelaApi(a4);
    var tokN = tokenNova(a4, 0);
    var n = await abrir("nova-senha.html", {});
    await n.pagina.evaluate(function (x) { location.hash = "#t=" + x; }, tokN);
    await n.pagina.waitForTimeout(300);
    var rn = await n.pagina.evaluate(tokenEscondido, tokN);
    var formN = await n.pagina.evaluate(visivel, "#vista-form");
    if (rn.url || rn.local || rn.sessao || rn.janela || !formN) e.push("nova-senha com o link na mesma aba: o token sai da barra e o formulário abre " + JSON.stringify(rn) + " " + formN);
    else {
      await n.pagina.fill("#nova-senha", senhaDeTeste(4));
      await n.pagina.fill("#nova-confirma", senhaDeTeste(4));
      await n.pagina.click("#btn-salvar");
      await n.pagina.waitForSelector("#vista-feito:not([hidden])", { timeout: 6000 }).catch(function () {});
      if (!(await n.pagina.evaluate(visivel, "#vista-feito"))) e.push("nova-senha com o link na mesma aba: a troca funciona");
    }
    await n.contexto.close();
  }
  if (parteDaRevisao("enviado")) {
    /* Clara 1: depois de «Enviar link», a chave aparece e «Lembrou da senha?» sai. */
    var q = await abrir("index.html#esqueci-a-senha", {});
    await q.pagina.fill("#pedir-email", "alguem@exemplo.com");
    await q.pagina.click("#btn-pedir-link");
    await q.pagina.waitForSelector("#pedido-feito:not([hidden])", { timeout: 4000 }).catch(function () {});
    var rq = await q.pagina.evaluate(function () {
      var chave = document.querySelector('#pedido-feito a[href="#usar-chave"]');
      var troca = document.querySelector("#vista-pedir-link .troca");
      return { chave: chave && chave.getClientRects().length ? chave.textContent.trim() : "", lembrou: !!(troca && troca.getClientRects().length) };
    });
    if (rq.chave !== SPEC.usarChaveLink || rq.lembrou) e.push("esqueci enviado: «Usar a chave de recuperação» e sem «Lembrou da senha?» " + JSON.stringify(rq));
    await q.contexto.close();
  }
  if (parteDaRevisao("ajustesLinha")) {
    /* Clara 3: Ajustes com «E-mail» numa linha e o endereço embaixo. */
    var aj = await abrir("ajustes.html", { email: contaNova("ajustes-linha-com-endereco-comprido") });
    await aj.pagina.waitForSelector("#conta-email:not([hidden])", { timeout: 6000 }).catch(function () {});
    var ra = await aj.pagina.evaluate(function () { var r = document.querySelector(".conta-email-rotulo").getBoundingClientRect(); var en = document.getElementById("email-endereco").getBoundingClientRect(); return { rotuloBaixo: Math.round(r.bottom), enderecoTopo: Math.round(en.top) }; });
    if (ra.enderecoTopo < ra.rotuloBaixo) e.push("Ajustes: o endereço fica na linha de baixo " + JSON.stringify(ra));
    await aj.contexto.close();
  }
  return e;
};

CASOS.negados = async function () {
  var e = [];
  var a = contaNova("neg-a");
  var b = contaNova("neg-b");
  var sa = await login(a);
  var semSessao = await pedir("POST", "/api/users/email/verify", { token: tokenConfirmar(a) });
  if (semSessao.status !== 401 || semSessao.json.code !== "login_to_verify") e.push("mock: confirmar sem sessão é 401 login_to_verify");
  var outra = await pedir("POST", "/api/users/email/verify", { token: tokenConfirmar(b) }, sa.token);
  if (outra.status !== 400 || outra.json.code !== "invalid_token") e.push("mock: token de outra pessoa é 400");
  var lixo = await pedir("POST", "/api/users/reset-password", { token: "x", password: senhaDeTeste(1) });
  if (lixo.status !== 400) e.push("mock: troca com token estragado é 400");
  var naoConf = await pedir("POST", "/api/users/reset-password", { token: tokenNova(a, 0), password: senhaDeTeste(1) });
  if (naoConf.status !== 400) e.push("mock: e-mail não confirmado não troca a senha");
  var x = await pedir("POST", "/api/users/forgot-password", { email: "ninguem@exemplo.com" });
  var y = await pedir("POST", "/api/users/forgot-password", { email: a });
  if (x.status !== 200 || JSON.stringify(x.json) !== JSON.stringify(y.json)) e.push("mock: o esqueci responde igual para quem existe e quem não existe");
  var inv = await pedir("POST", "/api/users/forgot-password", { email: "abc" });
  if (inv.status !== 400 || inv.json.code !== "invalid_email") e.push("mock: e-mail inválido é 400");
  var sw = await conferirSw(ler("sw.js"));
  if (sw.gravados.some(function (u) { return /nova-senha|confirmar-email/.test(u); })) e.push("sw.js: gravou a navegação da página do link " + JSON.stringify(sw.gravados));
  if (!sw.gravados.some(function (u) { return /hoje\.html/.test(u); })) e.push("sw.js: as outras telas continuam guardadas");
  if (!sw.off || sw.off.guardado !== "./nova-senha.html") e.push("sw.js: sem internet, a página do link abre a cópia pré-guardada " + JSON.stringify(sw.off));
  return e;
};

var MUTANTES = [
  { nome: "nova senha apaga a sessão sem cancelar os avisos", arquivo: "nova-senha.js", de: "          await nexusComLimite(nexusSairDaConta(), LIMITE_SAIR_MS);", para: "", casos: ["revisao"], parte: "avisos" },
  { nome: "nova senha confere o aceite", arquivo: "api.js", de: "if (!NEXUS_SEM_SESSAO_AQUI) nexusConferirAceite();", para: "nexusConferirAceite();", casos: ["revisao"], parte: "sessao" },
  { nome: "o app volta sempre à confirmação", arquivo: "login.js", de: "    if (!jaVoltou) {", para: "    if (true) {", casos: ["revisao"], parte: "saida" },
  { nome: "«Ir para Hoje» deixa o token", arquivo: "confirmar-email.js", de: '    document.getElementById("link-sair-hoje").addEventListener("click", apagarToken);', para: "", casos: ["revisao"], parte: "saida" },
  { nome: "confirmar sem tratar o link na mesma aba", arquivo: "confirmar-email.html", de: '      window.addEventListener("hashchange", function () {\n        if (ler())', para: '      window.addEventListener("nada", function () {\n        if (ler())', casos: ["revisao"], parte: "mesmaAba" },
  { nome: "nova senha sem tratar o link na mesma aba", arquivo: "nova-senha.html", de: '      window.addEventListener("hashchange", function () {\n        if (!ler()) return;', para: '      window.addEventListener("nada", function () {\n        if (!ler()) return;', casos: ["revisao"], parte: "mesmaAba" },
  { nome: "enviado sem o caminho da chave", arquivo: "index.html", de: '<a href="#usar-chave" id="pedido-usar-chave"', para: '<a hidden href="#usar-chave" id="pedido-usar-chave"', casos: ["revisao"], parte: "enviado" },
  { nome: "o token fica na barra", arquivo: "confirmar-email.html", de: 'try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}\n        if (m) { try { sessionStorage', para: 'if (m) { try { sessionStorage', casos: ["confirmar"] },
  { nome: "o token vai para o localStorage", arquivo: "confirmar-email.html", de: 'if (m) { try { sessionStorage.setItem("nexus_v2_confirmar_email", m[1]);', para: 'if (m) { try { localStorage.setItem("nexus_v2_confirmar_email", m[1]); sessionStorage.setItem("nexus_v2_confirmar_email", m[1]);', casos: ["confirmar"] },
  { nome: "confirma sozinho ao abrir", arquivo: "confirmar-email.js", de: '      mostrarVista("pronto");\n    }', para: '      mostrarVista("pronto");\n      confirmar();\n    }', casos: ["confirmar"] },
  { nome: "o login apaga o token de confirmar", arquivo: "login.js", de: "nexusLimparSessao([CHAVE_CONVITE_PENDENTE, NEXUS_CHAVE_CONFIRMAR_EMAIL]);", para: "nexusLimparSessao([CHAVE_CONVITE_PENDENTE]);", casos: ["confirmar"] },
  { nome: "o 401 apaga o token de confirmar", arquivo: "api.js", de: "nexusLimparSessao([NEXUS_CHAVE_CONFIRMAR_EMAIL]);", para: "nexusLimparSessao();", casos: ["confirmar"] },
  { nome: "o 400 deixa o token na aba", arquivo: "confirmar-email.js", de: "    if (r.status === 400) {\n      apagarToken();", para: "    if (r.status === 400) {", casos: ["confirmar"] },
  { nome: "nova senha guarda o token na aba", arquivo: "nova-senha.html", de: "        if (m) token = m[1];", para: '        if (m) { token = m[1]; try { sessionStorage.setItem("nexus_v2_nova", m[1]); } catch (e) {} }', casos: ["novaSenha"] },
  { nome: "nova senha deixa a função na janela", arquivo: "nova-senha.html", de: "        try { delete window.nexusLerTokenNovaSenha; } catch (e) { window.nexusLerTokenNovaSenha = undefined; }", para: "", casos: ["novaSenha"] },
  { nome: "nova senha sem conferir se são iguais", arquivo: "nova-senha.js", de: "    if (confirma.value !== senha.value) {", para: "    if (false) {", casos: ["novaSenha"] },
  { nome: "nova senha não apaga a sessão do aparelho", arquivo: "nova-senha.js", de: "      if (temSessao()) {\n        try {\n          await nexusComLimite(nexusSairDaConta(), LIMITE_SAIR_MS);\n        } catch (erroSair) {}\n      }\n      nexusLimparSessao();\n", para: "", casos: ["novaSenha"] },
  { nome: "esqueci manda e-mail errado", arquivo: "login.js", de: "  if (problemaDoEmail(email.value)) {\n    definirErro(email, erroEmail, T.emailInvalido);", para: "  if (false) {\n    definirErro(email, erroEmail, T.emailInvalido);", casos: ["esqueci"] },
  { nome: "esqueci com 404 sem lembrar a chave", arquivo: "login.js", de: "  return { tipo: \"neutro\", texto: T.pedir503 };", para: "  return { tipo: \"neutro\", texto: T.ajustes503 };", casos: ["esqueci"] },
  { nome: "esqueci sem o caminho da chave", arquivo: "index.html", de: '<a href="#usar-chave" id="link-usar-chave"', para: '<a hidden href="#usar-chave" id="link-usar-chave"', casos: ["esqueci"] },
  { nome: "Ajustes com servidor antigo mostra o botão", arquivo: "ajustes.js", de: "  if (verificado !== true && verificado !== false) {", para: "  if (verificado === null) {", casos: ["ajustes"] },
  { nome: "Ajustes sem «Enviar de novo»", arquivo: "ajustes.js", de: "    rotulo.textContent = T.enviarDeNovo;", para: "", casos: ["ajustes"] }
];

async function rodarCasos(nomes, escuro) {
  var erros = [];
  for (var i = 0; i < nomes.length; i++) {
    try {
      var t0 = Date.now();
      erros = erros.concat(await CASOS[nomes[i]](escuro));
      if (process.env.NEXUS_TEMPO) console.log((mutacao ? mutacao.nome + " / " : "") + nomes[i], Date.now() - t0, "ms");
    } catch (erro) {
      erros.push(nomes[i] + ": " + erro.message.split("\n")[0]);
    }
  }
  return erros;
}

var reprovados = 0;
async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    falhas.push("Playwright não encontrado: a parte do navegador não rodou");
    return;
  }
  var servidor = await servirSite();
  var opcoesNav = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoesNav.executablePath = process.env.NEXUS_CHROME;
  navegador = await chromium.launch(opcoesNav);
  try {
    var so = process.env.NEXUS_CASOS ? process.env.NEXUS_CASOS.split(",") : null;
    if (so) {
      falhas = falhas.concat(await rodarCasos(so, false));
      return;
    }
    falhas = falhas.concat(await rodarCasos(Object.keys(CASOS), false));
    falhas = falhas.concat(await rodarCasos(["ajustes", "confirmar", "esqueci", "novaSenha", "zoom"], true));
    if (falhas.length) return;
    var guarda = PASTA_PRINTS;
    PASTA_PRINTS = "";
    for (var m = 0; m < MUTANTES.length; m++) {
      mutacao = MUTANTES[m];
      mutacaoAplicada = false;
      RAPIDO = true;
      SO_PARTE = mutacao.parte || "";
      var erros = await rodarCasos(mutacao.casos, false);
      SO_PARTE = "";
      RAPIDO = false;
      if (!mutacaoAplicada) falhas.push("mutante «" + mutacao.nome + "»: trecho não achado em " + mutacao.arquivo);
      else if (!erros.length) falhas.push("mutante «" + mutacao.nome + "» passou");
      else reprovados += 1;
    }
    mutacao = null;
    PASTA_PRINTS = guarda;
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
if (PASTA_PRINTS) fs.mkdirSync(PASTA_PRINTS, { recursive: true });
var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
  stdio: "ignore"
});
esperarMock(50).then(function () { return casosDoNavegador(); }).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: senha por e-mail (token fora da barra, só na aba ou na memória; confirmar com sessão e um toque, atravessa o login e o 401; esqueci igual para todos e a chave continua; nova senha apaga a sessão e o link usado não vale; Ajustes com servidor antigo só o endereço; 404/503/429/sem internet; sw sem gravar a navegação do link; negados), " + reprovados + " mutantes reprovados, claro e escuro");
});
