/* Grande Irmão do Duo, as telas (spec da Clara, visual/spec-grande-irmao-duo.md;
   frases do bloco A aprovadas pelo Isaac em 07/12; rotas do PR 75 do servidor).
   1. Estrutura: as frases aprovadas, exatas e num lugar só; nenhuma das frases
      de erro novas do servidor escrita no site; uma luz só («Enviar para os
      dois»); aceite sem luz e com a caixa desmarcada; aviso acima do campo;
      sem innerHTML; nada da pergunta guardado no aparelho; ?cenario= e
      ?rede=off só em localhost; cache nexus-v2-v105 com os arquivos novos.
   2. O assistente.js de verdade num DOM falso (Hoje): Duo com par, Duo à
      espera, Duo + Solo, Rival, Solo, sem internet, interruptor desligado.
      Mutantes têm de reprovar.
   3. No navegador, com o mock: aceite (caixa desmarcada não envia), pergunta,
      contador do servidor, crise (campo vazio, nada nas notas, ajuda só para
      quem perguntou), reserva e erro fora das notas, sem internet, limite,
      21 notas, 403/409/503, Rival, sem par, Hoje, Missão e a saída do Duo.
      Casos negados: sem login, missão de outra pessoa, ex-participante.
      Mutantes no arquivo servido têm de reprovar. 390 px e 200%, claro e escuro.
   Com --prints <pasta>, guarda os prints de todos os estados da seção 8 da
   spec (390 e 200%, claro e escuro) e provas.json nessa pasta.
   Rode na raiz do repositório: node nexus-v2/dev/checar-gi-duo.js */
var fs = require("fs");
var http = require("http");
var path = require("path");
var vm = require("vm");
var spawn = require("child_process").spawn;
var PORTA = 3191;
var PORTA_SITE = 3192;
var raiz = path.join(__dirname, "..");
var falhas = [];
var argPrints = process.argv.indexOf("--prints");
var PASTA_PRINTS = argPrints !== -1 ? process.argv[argPrints + 1] : "";

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}
function quer(ok, msg) {
  if (!ok) falhas.push(msg);
}

/* ---------- 1. Estrutura ---------- */
/* Bloco A, exatamente como em memoria/decisoes/2026-12-07-frases-duo-e-022.md. */
var APROVADAS = {
  titulo: "Grande Irmão da dupla",
  /* A última frase entrou na beta-4 (memoria/decisoes/2026-12-11-beta-4-frases-botao.md, item 2). */
  aceiteTexto: "Suas perguntas ao Grande Irmão e as respostas ficam nas notas da dupla. {Nome} também vê. O filtro de crise pode errar: se uma frase difícil passar, {Nome} vai ver. Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois.",
  aceiteCaixa: "Entendi e aceito que {Nome} veja as minhas perguntas e as respostas.",
  continuar: "Continuar",
  perguntar: "Perguntar ao Grande Irmão",
  aviso: "Sua pergunta e a resposta ficam nas notas da dupla. {Nome} também vê.",
  enviar: "Enviar para os dois",
  notas: "Notas da dupla",
  elePerguntou: "{Nome} perguntou",
  verMais: "Ver mais antigas",
  vazio: "Ainda não há notas. As perguntas que vocês fizerem aparecem aqui.",
  hojeDuo: "Esta missão é Duo. As perguntas ficam para os dois.",
  abrir: "Abrir o Grande Irmão da dupla",
  rival: "O Grande Irmão ainda não acompanha o Rival.",
  semPar: "O Grande Irmão da dupla só funciona enquanto o Duo estiver ativo.",
  sairNotas: "As notas da dupla serão apagadas para os dois. O que {Nome} já leu não se desfaz.",
  /* Aprovada em 11/12 (memoria/decisoes/2026-12-11-pr86-pr74-frase.md). */
  naoGravou: "A resposta ficou só com você. Não foi para as notas da dupla.",
  /* Parar de usar (beta-4), aprovadas em 11/12 (memoria/decisoes/2026-12-11-beta-4-frases-botao.md, item 1).
     A checagem do botão é nexus-v2/dev/checar-gi-duo-parar.js. */
  desistir: "Parar de usar o Grande Irmão da dupla",
  desistirTitulo: "Parar de usar o Grande Irmão da dupla?",
  desistirTexto: "Vamos apagar as suas perguntas e as respostas a elas das notas da dupla. O que {Nome} já leu não se desfaz. As perguntas de {Nome} continuam. Você pode aceitar de novo quando quiser.",
  manter: "Manter como está",
  apagar: "Apagar e parar",
  desistiuOk: "Pronto. Suas perguntas foram apagadas.",
  desistirErro: "Não deu certo agora. Nada foi apagado. Tente de novo."
};
/* As frases de erro novas do PR 75 esperam o sim do Isaac: só o servidor as escreve. */
var DO_SERVIDOR = [
  "Antes da primeira pergunta, aceite",
  "Marque a caixa para aceitar",
  "O Grande Irmão da dupla ainda não está disponível",
  "Não foi possível carregar as notas da dupla",
  "Não foi possível salvar. Tente de novo."
];
var textosFonte = ler("grande-irmao-duo-textos.js");
var ctxTextos = { window: {} };
vm.createContext(ctxTextos);
vm.runInContext(textosFonte, ctxTextos);
var G = ctxTextos.window.NexusGiDuo;
quer(!!G && !!G.TEXTOS, "grande-irmao-duo-textos.js não expõe NexusGiDuo.TEXTOS");
if (G && G.TEXTOS) {
  Object.keys(APROVADAS).forEach(function (k) {
    quer(G.TEXTOS[k] === APROVADAS[k], "frase «" + k + "» diferente da aprovada: " + JSON.stringify(G.TEXTOS[k]));
  });
  quer(G.TEXTOS.vocePerguntou === "Você perguntou", "«Você perguntou» mudou");
  var extras = Object.keys(G.TEXTOS).filter(function (k) { return !Object.prototype.hasOwnProperty.call(APROVADAS, k) && k !== "vocePerguntou"; });
  quer(!extras.length, "frase nova sem aprovação em grande-irmao-duo-textos.js: " + extras.join(", "));
  quer(G.comNome("{Nome} perguntou", "<b>Ana</b>") === "<b>Ana</b> perguntou", "{Nome} não vira o nome como texto");
}
/* As páginas legais (geradas) citam as frases da tela de propósito (beta-4). */
var siteArquivos = fs.readdirSync(raiz).filter(function (n) { return /\.(js|html)$/.test(n) && n !== "grande-irmao-duo-textos.js" && n !== "privacidade.html" && n !== "termos.html"; });
Object.keys(APROVADAS).forEach(function (k) {
  var frase = APROVADAS[k];
  if (frase.length < 24) return;
  var pedaco = frase.split("{Nome}")[0];
  siteArquivos.forEach(function (nome) {
    if (semComentarios(ler(nome)).indexOf(pedaco) !== -1) falhas.push("«" + pedaco + "» repetida em " + nome + " (fica só em grande-irmao-duo-textos.js)");
  });
});
["grande-irmao-duo.js", "grande-irmao-duo-textos.js", "grande-irmao-duo.html", "hoje.html", "missao.html", "missao.js", "assistente.js"].forEach(function (nome) {
  var t = semComentarios(ler(nome));
  DO_SERVIDOR.forEach(function (f) { quer(t.indexOf(f) === -1, nome + ": a frase do servidor «" + f + "…» foi escrita no site (espera o sim do Isaac)"); });
});

var html = semComentarios(ler("grande-irmao-duo.html"));
var js = semComentarios(ler("grande-irmao-duo.js"));
quer((html.match(/btn-luz/g) || []).length === 1, "grande-irmao-duo.html: uma luz só");
quer(/id="btn-enviar"[^>]*>|class="[^"]*btn-luz[^"]*"[^>]*id="btn-enviar"/.test(html) && /class="btn btn-primario btn-luz btn-enviar-gi" id="btn-enviar"/.test(html), "a luz não está no «Enviar para os dois»");
var formAceite = html.slice(html.indexOf('id="form-aceite"'), html.indexOf("</form>", html.indexOf('id="form-aceite"')));
quer(formAceite && !/btn-luz|urso/.test(formAceite), "o aceite é sóbrio (sem luz)");
quer(/<input id="aceite-caixa" name="aceite" type="checkbox"/.test(html) && !/aceite-caixa"[^>]*checked/.test(html), "a caixa do aceite nasce desmarcada");
quer(/id="btn-continuar" aria-disabled="true"/.test(html), "«Continuar» nasce sem valer");
quer(html.indexOf('id="aviso-dupla"') !== -1 && html.indexOf('id="aviso-dupla"') < html.indexOf('id="campo-pergunta"'), "o aviso dos dois não fica acima do campo");
quer(/id="campo-pergunta"[^>]*aria-describedby="aviso-dupla limite-gi"/.test(html), "o campo não aponta para o aviso dos dois");
quer(/id="campo-pergunta"[^>]*maxlength="500"/.test(html), "o campo não tem o teto de 500 do servidor");
/* «Ver ajuda» virou botão secundário de largura toda (Clara, 22/12). */
quer(/<a class="btn btn-secundario assistente-ajuda" id="ajuda-gi" href="crise.html" hidden>Ver ajuda<\/a>/.test(html), "falta «Ver ajuda» (crise.html) escondido");
quer(!/urso/i.test(html), "sem urso na tela da dupla");
quer(/role="alert"/.test(html) && /id="alerta-pergunta" class="alerta alerta-neutro" role="alert"/.test(html), "o erro do envio não tem role=alert");
quer(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js + semComentarios(textosFonte)), "texto só por textContent");
quer(!/localStorage|sessionStorage|indexedDB|caches\./.test(js), "grande-irmao-duo.js não guarda nada no aparelho");
quer(/window\.NEXUS_CENARIO = hostDeDesenvolvimento\(\) \? parametro\("cenario"\) : "";/.test(js), "?cenario= vale fora de localhost");
quer(/var rede = hostDeDesenvolvimento\(\) \? parametro\("rede"\) : "";/.test(js), "?rede=off vale fora de localhost");
var sw = ler("sw.js");
quer(sw.indexOf('CACHE = "nexus-v2-v105"') !== -1, "o cache não está em nexus-v2-v105");
["grande-irmao-duo.html", "grande-irmao-duo.css", "grande-irmao-duo.js", "grande-irmao-duo-textos.js"].forEach(function (n) {
  quer(sw.indexOf('"./' + n + '"') !== -1, "sw.js não guarda " + n);
});
["hoje.html", "missao.html", "grande-irmao-duo.html"].forEach(function (n) {
  var h = ler(n);
  quer(h.indexOf('<script src="grande-irmao-duo-textos.js"></script>') !== -1, n + " não carrega grande-irmao-duo-textos.js");
});
quer(ler("hoje.html").indexOf("grande-irmao-duo-textos.js") < ler("hoje.html").indexOf('<script src="assistente.js">'), "hoje.html: os textos da dupla vêm depois do assistente.js");
quer(/id="link-gi-duo" href="grande-irmao-duo.html" hidden/.test(ler("missao.html")), "missao.html: falta o link escondido «Perguntar ao Grande Irmão»");
quer(/id="texto-abandono-notas" hidden/.test(ler("missao.html")), "missao.html: falta a linha das notas na saída");
var hojeHtml = semComentarios(ler("hoje.html"));
quer(hojeHtml.indexOf('id="assistente-dupla"') !== -1 && hojeHtml.indexOf('id="assistente-dupla"') < hojeHtml.indexOf('id="assistente-sobre"'), "hoje.html: o bloco da dupla não vem antes do «Falando sobre»");
quer(/<input id="aceite-caixa"[^>]*autocomplete="off"/.test(html), "a caixa do aceite sem autocomplete=\"off\"");
quer(html.indexOf('id="notas-aviso"') > html.indexOf('id="notas-titulo"') && html.indexOf('id="notas-aviso"') < html.indexOf('id="lista-notas"'), "falta o aviso dos dois logo abaixo de «Notas da dupla»");
var mock = ler("dev/mock-api.js");
quer(/servidor\.listen\(PORTA, "127\.0\.0\.1"/.test(mock), "o mock não fica só em 127.0.0.1");

/* ---------- 2. DOM falso (Hoje) ---------- */
var fonteAssist = ler("assistente.js");
function novoEl(tag) {
  var e = {
    tagName: tag, hidden: false, textContent: "", value: "", checked: false, attrs: {}, filhos: [], classes: {},
    setAttribute: function (k, v) { this.attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    removeAttribute: function (k) { delete this.attrs[k]; },
    appendChild: function (f) { this.filhos.push(f); return f; }, replaceChildren: function () { this.filhos = []; },
    addEventListener: function (t, f) { this["on" + t] = f; }, focus: function () {},
    querySelector: function () { return null; }
  };
  e.classList = { add: function (c) { e.classes[c] = true; }, remove: function (c) { delete e.classes[c]; } };
  return e;
}
var IDS_HOJE = ["assistente", "assistente-sobre", "assistente-so-solo", "assistente-dupla", "assistente-dupla-missao", "assistente-dupla-texto", "assistente-dupla-link", "assistente-rival",
  "assistente-trocar", "assistente-escolha", "assistente-opcoes", "assistente-explica", "assistente-ia", "assistente-resposta", "assistente-limite",
  "assistente-form", "assistente-pergunta", "assistente-enviar", "assistente-aviso", "assistente-ajuda", "assistente-troca", "assistente-feita", "urso-hoje"];
function montarHoje(codigo, opcoes) {
  var els = {};
  IDS_HOJE.forEach(function (id) { els[id] = novoEl("x"); els[id].id = id; });
  ["assistente", "assistente-sobre", "assistente-so-solo", "assistente-dupla", "assistente-rival", "assistente-trocar", "assistente-escolha"].forEach(function (id) { els[id].hidden = true; });
  var ctx = {
    console: console, Promise: Promise, URLSearchParams: URLSearchParams, Date: Date, Math: Math, JSON: JSON,
    document: { getElementById: function (id) { return els[id] || null; }, createElement: novoEl },
    location: { search: "" }, navigator: { onLine: true },
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    NexusAbas: { emDev: function () { return false; }, assistenteAtivo: function () { return !(opcoes && opcoes.desligado); }, busca: function () { return "?tema=claro"; } },
    NexusApi: { perguntarAssistente: function () { return Promise.resolve({ ok: false, status: 500, dados: {} }); } }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(textosFonte, ctx);
  vm.runInContext(codigo, ctx);
  return { els: els, ctx: ctx };
}
function m(id, modo, extra) {
  return Object.assign({ id: id, modo: modo, titulo: "Missão " + id, dia: 5, duracao: 30, diaLivre: false, hojeFeito: false, feitos: [1, 2, 3, 4], parAtivo: modo !== "solo" }, extra || {});
}
function hoje(codigo, modelo, varias, semRede, opcoes) {
  var a = montarHoje(codigo, opcoes);
  a.ctx.NexusAssistente.preparar(modelo, !!semRede, varias || undefined);
  var e = a.els;
  return {
    aberto: !e.assistente.hidden,
    dupla: !e["assistente-dupla"].hidden && !e["assistente-dupla-texto"].hidden ? e["assistente-dupla-texto"].textContent : "",
    link: !e["assistente-dupla"].hidden && !e["assistente-dupla-link"].hidden ? e["assistente-dupla-link"].textContent + " → " + e["assistente-dupla-link"].getAttribute("href") : "",
    rival: !e["assistente-dupla"].hidden && !e["assistente-rival"].hidden ? e["assistente-rival"].textContent : "",
    missao: !e["assistente-dupla"].hidden ? e["assistente-dupla-missao"].textContent : "",
    separado: !!e["assistente-dupla"].classes["com-solo"],
    solo: !e["assistente-so-solo"].hidden,
    campo: !e["assistente-form"].hidden,
    explica: !e["assistente-explica"].hidden
  };
}
function casosHoje(codigo) {
  var erros = [];
  function confere(nome, r, esperado) {
    Object.keys(esperado).forEach(function (k) {
      if (r[k] !== esperado[k]) erros.push(nome + ": " + k + " = " + JSON.stringify(r[k]) + ", esperado " + JSON.stringify(esperado[k]));
    });
  }
  var LINK = "Abrir o Grande Irmão da dupla → grande-irmao-duo.html?tema=claro&missao=2";
  var DUO = m(2, "parceiro");
  var SOLO = m(3, "solo");
  var SOLO2 = m(4, "solo");
  var RIVAL = m(5, "rival");
  confere("só Duo com par", hoje(codigo, DUO, null), { missao: "Missão 2", separado: false, aberto: true, dupla: APROVADAS.hojeDuo, link: LINK, rival: "", solo: false, campo: false, explica: false });
  confere("Duo à espera do par (negado)", hoje(codigo, m(2, "parceiro", { parAtivo: false }), null), { aberto: false, dupla: "", rival: "" });
  confere("Duo + Solo", hoje(codigo, DUO, [DUO, SOLO]), { missao: "Missão 2", separado: true, aberto: true, dupla: APROVADAS.hojeDuo, link: LINK, solo: false, campo: true, explica: true });
  confere("Duo + 2 Solo", hoje(codigo, DUO, [DUO, SOLO, SOLO2]), { dupla: APROVADAS.hojeDuo, solo: false, campo: true });
  confere("Rival com par", hoje(codigo, RIVAL, null), { aberto: true, dupla: "", rival: APROVADAS.rival, solo: false, campo: false });
  confere("Rival + Solo", hoje(codigo, RIVAL, [RIVAL, SOLO]), { missao: "Missão 5", separado: true, aberto: true, dupla: "", rival: APROVADAS.rival, solo: false, campo: true });
  confere("Rival à espera (negado)", hoje(codigo, m(5, "rival", { parAtivo: false }), null), { aberto: false, rival: "" });
  confere("Solo aberta + Duo (Solo com dia)", hoje(codigo, SOLO, [SOLO, DUO]), { aberto: true, dupla: "", rival: "", solo: false, campo: true });
  confere("1 Solo", hoje(codigo, SOLO, null), { missao: "", separado: false, aberto: true, dupla: "", rival: "", solo: false, campo: true, explica: true });
  confere("sem internet (negado)", hoje(codigo, DUO, [DUO, SOLO], true), { aberto: false });
  confere("interruptor desligado (negado)", hoje(codigo, DUO, null, false, { desligado: true }), { aberto: false });
  /* Repintar: de só Duo para Solo, o campo e a explicação voltam. */
  var a = montarHoje(codigo);
  a.ctx.NexusAssistente.preparar(DUO, false);
  a.ctx.NexusAssistente.preparar(SOLO, false);
  if (a.els["assistente-explica"].hidden || a.els["assistente-form"].hidden || !a.els["assistente-dupla"].hidden) erros.push("repintar: a Solo não voltou depois da Duo");
  return erros;
}
casosHoje(fonteAssist).forEach(function (e) { falhas.push(e); });
var MUTANTES_HOJE = [
  ["frase Solo também com Duo", "    if (duoAberta(modelo) || rivalAberta(modelo)) return false;\n", ""],
  ["Duo à espera conta como par", "    return !!modelo && modelo.parAtivo === true && (modelo.modo === \"parceiro\" || modelo.modo === \"duo\");", "    return !!modelo && (modelo.modo === \"parceiro\" || modelo.modo === \"duo\");"],
  ["Rival ganha a linha da dupla", "    var duo = mostrar && !!G && duoAberta(modelo);", "    var duo = mostrar && !!G && (duoAberta(modelo) || rivalAberta(modelo));"],
  ["só Duo abre o campo", "      if (aberto) esconderPartesSolo(true);", "      if (false) esconderPartesSolo(true);"],
  ["dupla sem o fio do Solo", "      if (escolhida && comDupla) blocoDupla.classList.add(\"com-solo\");", "      if (false) blocoDupla.classList.add(\"com-solo\");"],
  ["dupla sem o nome da missão", "(duo || rival) && modelo && typeof modelo.titulo === \"string\" ? modelo.titulo : \"\"", "\"\""],
  ["sem internet abre", "    var ligadoAqui = !semRede && NexusAbas.assistenteAtivo();", "    var ligadoAqui = NexusAbas.assistenteAtivo();"]
];
MUTANTES_HOJE.forEach(function (mu) {
  var mutado = fonteAssist.replace(mu[1], mu[2]);
  if (mutado === fonteAssist) return falhas.push("mutante não aplicado: " + mu[0]);
  var erros;
  try { erros = casosHoje(mutado); } catch (e) { erros = [e.message]; }
  if (!erros.length) falhas.push("o teste não reprovou o mutante: " + mu[0]);
});

/* ---------- 3. No navegador ---------- */
function acharPlaywright() {
  var nomes = ["playwright", "playwright-core"];
  for (var i = 0; i < nomes.length; i++) {
    try {
      return require(nomes[i]).chromium;
    } catch (erro) {
      if (erro.code !== "MODULE_NOT_FOUND") throw erro;
    }
  }
  return null;
}
var TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
/* Mutante no arquivo servido: { arquivo, de, para }. */
var mutacao = null;
var mutacaoAplicada = false;
function servirSite() {
  var servidor = http.createServer(function (req, res) {
    var caminho = decodeURIComponent((req.url || "/").split("?")[0]);
    if (caminho.indexOf("/nexus-v2/") !== 0 || caminho.indexOf("..") !== -1) {
      res.writeHead(404);
      return res.end();
    }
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
    var dados = corpo ? JSON.stringify(corpo) : "";
    var headers = { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(dados) };
    if (token) headers.Authorization = "Bearer " + token;
    var req = http.request({ hostname: "127.0.0.1", port: PORTA, path: caminho, method: metodo, headers: headers }, function (res) {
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
async function missaoDe(email) {
  var s = await login(email);
  var r = await pedir("GET", "/api/missions", null, s.token);
  var lista = Array.isArray(r.json) ? r.json : [];
  return lista[0] ? String(lista[0].id) : "";
}

function lerGi() {
  function vis(id) {
    var e = document.getElementById(id);
    return !!e && !e.hidden && e.getClientRects().length > 0;
  }
  function txt(id) {
    var e = document.getElementById(id);
    return e && vis(id) ? e.textContent.trim() : "";
  }
  var luzes = Array.prototype.filter.call(document.querySelectorAll("main .btn-luz"), function (e) { return e.getClientRects().length > 0; });
  var notas = Array.prototype.map.call(document.querySelectorAll("#lista-notas .nota"), function (li) {
    return { quem: li.querySelector(".nota-quem").textContent, pergunta: li.querySelector(".nota-pergunta").textContent, html: li.querySelector(".nota-pergunta").innerHTML };
  });
  var aviso = document.getElementById("aviso-dupla");
  var campo = document.getElementById("campo-pergunta");
  return {
    url: location.pathname,
    titulo: document.getElementById("titulo") ? document.getElementById("titulo").textContent : "",
    vista: ["carregando", "erro", "sem-par", "gi"].filter(function (v) { var e = document.getElementById("vista-" + v); return e && !e.hidden; }).join(","),
    aceite: vis("form-aceite"),
    caixa: document.getElementById("aceite-caixa") ? document.getElementById("aceite-caixa").checked : null,
    continuar: document.getElementById("btn-continuar") ? document.getElementById("btn-continuar").getAttribute("aria-disabled") : null,
    aceiteTexto: txt("aceite-texto"),
    aceiteRotulo: txt("aceite-rotulo"),
    alertaAceite: txt("alerta-aceite"),
    perguntar: vis("perguntar"),
    form: vis("form-pergunta"),
    aviso: txt("aviso-dupla"),
    avisoIa: txt("aviso-ia"),
    notasAviso: txt("notas-aviso"),
    fundoContinuar: document.getElementById("btn-continuar") ? getComputedStyle(document.getElementById("btn-continuar")).backgroundColor : "",
    avisoAcimaDoCampo: !!aviso && !!campo && vis("form-pergunta") ? aviso.getBoundingClientRect().bottom <= campo.getBoundingClientRect().top : null,
    corAviso: aviso ? getComputedStyle(aviso).color : "",
    corTexto: getComputedStyle(document.body).color,
    botao: txt("btn-enviar"),
    campo: campo ? campo.value : "",
    limite: txt("limite-gi"),
    avisoGi: txt("aviso-gi"),
    naoGravou: txt("nao-gravou-gi"),
    naoGravouAbaixo: (function () {
      var r = document.getElementById("resposta-gi"), n = document.getElementById("nao-gravou-gi");
      return !!r && !!n && !n.hidden && n.getClientRects().length > 0 ? r.getBoundingClientRect().bottom <= n.getBoundingClientRect().top : null;
    })(),
    alerta: txt("alerta-pergunta"),
    feita: vis("troca-gi") ? document.getElementById("feita-gi").textContent : "",
    resposta: txt("resposta-gi"),
    ajuda: vis("ajuda-gi") ? document.getElementById("ajuda-gi").getAttribute("href") : "",
    foco: document.activeElement ? document.activeElement.id : "",
    semPar: txt("texto-sem-par"),
    erroAbrir: txt("alerta-abrir"),
    notas: notas,
    vazio: txt("notas-vazio"),
    alertaNotas: txt("alerta-notas"),
    mais: vis("btn-mais"),
    luzes: luzes.map(function (e) { return e.id; }),
    scrollWidth: document.documentElement.scrollWidth
  };
}
function lerHoje() {
  function vis(id) {
    var e = document.getElementById(id);
    return !!e && !e.hidden && e.getClientRects().length > 0;
  }
  var link = document.getElementById("assistente-dupla-link");
  var bloco = document.getElementById("assistente-dupla");
  var sobre = document.getElementById("assistente-sobre");
  return {
    gi: vis("assistente"),
    dupla: vis("assistente-dupla-texto") ? document.getElementById("assistente-dupla-texto").textContent : "",
    link: vis("assistente-dupla-link") ? link.textContent + " → " + link.getAttribute("href") : "",
    missao: vis("assistente-dupla") ? document.getElementById("assistente-dupla-missao").textContent : "",
    duplaAntesDoSolo: vis("assistente-dupla") && vis("assistente-sobre") ? bloco.getBoundingClientRect().bottom <= sobre.getBoundingClientRect().top : null,
    rival: vis("assistente-rival") ? document.getElementById("assistente-rival").textContent : "",
    solo: vis("assistente-so-solo"),
    campo: vis("assistente-form"),
    scrollWidth: document.documentElement.scrollWidth
  };
}
function lerMissao() {
  function vis(id) {
    var e = document.getElementById(id);
    return !!e && !e.hidden && e.getClientRects().length > 0;
  }
  var link = document.getElementById("link-gi-duo");
  return {
    conversa: vis("bloco-conversa"),
    link: vis("link-gi-duo") ? link.textContent + " → " + link.getAttribute("href") : "",
    saida: vis("texto-abandono") ? document.getElementById("texto-abandono").textContent : "",
    saidaNotas: vis("texto-abandono-notas") ? document.getElementById("texto-abandono-notas").textContent : "",
    rotulo: document.getElementById("confirma").getAttribute("aria-labelledby"),
    scrollWidth: document.documentElement.scrollWidth
  };
}

var navegadorRodou = false;
var provas = { tarefa: "Grande Irmão do Duo, telas (spec da Clara, seção 8)", decisao: "memoria/decisoes/2026-12-07-frases-duo-e-022.md", servidor: "nexus-backend PR 75", estados: {}, prints: [] };

async function casosDoNavegador() {
  var chromium = acharPlaywright();
  if (!chromium) {
    console.warn("aviso: checagem do navegador pulada: Playwright não encontrado");
    return;
  }
  navegadorRodou = true;
  var servidor = await servirSite();
  var navegador = null;
  var opcoesNav = { headless: true, args: ["--no-sandbox"] };
  if (process.env.NEXUS_CHROME) opcoesNav.executablePath = process.env.NEXUS_CHROME;
  try {
    navegador = await chromium.launch(opcoesNav);
    async function abrir(caminho, email, largura, escuro) {
      var s = email ? await login(email) : null;
      var estreito = largura === 195;
      var contexto = await navegador.newContext({ viewport: { width: largura || 390, height: estreito ? 422 : 844 }, deviceScaleFactor: estreito ? 2 : 1, locale: "pt-BR", serviceWorkers: "block", colorScheme: escuro ? "dark" : "light" });
      await contexto.addInitScript(function (sessao) {
        try {
          if (sessao && !sessionStorage.getItem("__ini")) {
            localStorage.setItem("nexus_v2_token", sessao.token);
            localStorage.setItem("nexus_v2_user", JSON.stringify(sessao.user || {}));
            sessionStorage.setItem("__ini", "1");
          }
        } catch (e) {}
      }, s);
      var pedidos = [];
      await contexto.route("http://localhost:3000/**", async function (route) {
        var url = route.request().url().replace("http://localhost:3000", "http://127.0.0.1:" + PORTA);
        pedidos.push({ url: url, metodo: route.request().method(), corpo: route.request().postData() });
        try {
          var resposta = await route.fetch({ url: url });
          await route.fulfill({ response: resposta });
        } catch (e) {
          await route.abort();
        }
      });
      var pagina = await contexto.newPage();
      var erros = [];
      pagina.on("pageerror", function (e) { erros.push(e.message); });
      var tema = escuro ? "escuro" : "claro";
      await pagina.goto("http://127.0.0.1:" + PORTA_SITE + "/nexus-v2/" + caminho + (caminho.indexOf("?") === -1 ? "?" : "&") + "tema=" + tema, { waitUntil: "networkidle" });
      await pagina.waitForTimeout(250);
      return { pagina: pagina, contexto: contexto, erros: erros, pedidos: pedidos };
    }
    async function abrirGi(email, largura, escuro, extra) {
      var id = await missaoDe(email);
      return abrir("grande-irmao-duo.html?missao=" + id + (extra || ""), email, largura, escuro);
    }
    async function perguntar(t, texto) {
      await t.pagina.fill("#campo-pergunta", texto);
      await t.pagina.click("#btn-enviar");
      await t.pagina.waitForTimeout(500);
    }
    async function guardado(t, texto) {
      return t.pagina.evaluate(function (x) {
        var tudo = "";
        for (var i = 0; i < localStorage.length; i++) tudo += localStorage.key(i) + "=" + localStorage.getItem(localStorage.key(i)) + "\n";
        for (var j = 0; j < sessionStorage.length; j++) tudo += sessionStorage.key(j) + "=" + sessionStorage.getItem(sessionStorage.key(j)) + "\n";
        return tudo.indexOf(x) !== -1;
      }, texto);
    }
    function pediuGi(t, re) {
      return t.pedidos.filter(function (p) { return /\/api\/assistant\/duo\//.test(p.url) && (!re || re.test(p.url)); });
    }

    /* Cada teste devolve a lista de erros (para os mutantes). */
    var TESTES = {
      abrir: async function () {
        var e = [];
        var t = await abrirGi("gi-duo@exemplo.com", 390, false);
        var g = await t.pagina.evaluate(lerGi);
        if (t.erros.length) e.push("abrir: erro de script " + t.erros.join("; "));
        if (g.titulo !== APROVADAS.titulo) e.push("abrir: título " + g.titulo);
        if (g.aceite || !g.perguntar) e.push("abrir: com aceite feito, a tela de aceite apareceu");
        if (g.aviso !== "Sua pergunta e a resposta ficam nas notas da dupla. Ana também vê.") e.push("abrir: aviso " + g.aviso);
        if (g.avisoAcimaDoCampo !== true) e.push("abrir: o aviso não fica acima do campo");
        if (g.corAviso !== g.corTexto) e.push("abrir: o aviso não está na cor do texto (" + g.corAviso + ")");
        if (g.botao !== APROVADAS.enviar) e.push("abrir: botão " + g.botao);
        if (JSON.stringify(g.luzes) !== '["btn-enviar"]') e.push("abrir: luzes " + JSON.stringify(g.luzes));
        if (g.limite !== "Restam 4 respostas hoje.") e.push("abrir: contador " + g.limite);
        if (g.notasAviso !== "Sua pergunta e a resposta ficam nas notas da dupla. Ana também vê.") e.push("abrir: falta o aviso abaixo de «Notas da dupla» " + g.notasAviso);
        var quem = g.notas.map(function (n) { return n.quem; });
        if (JSON.stringify(quem) !== JSON.stringify(["Ana perguntou", "Você perguntou", "Ana perguntou"])) e.push("abrir: notas " + JSON.stringify(quem));
        provas.estados.abrir = g;
        await t.contexto.close();
        return e;
      },
      aceite: async function () {
        var e = [];
        var t = await abrirGi("gi-aceite@exemplo.com", 390, false);
        var g = await t.pagina.evaluate(lerGi);
        if (!g.aceite || g.perguntar) e.push("aceite: a tela de aceite não apareceu na primeira vez");
        if (g.caixa !== false || g.continuar !== "true") e.push("aceite: caixa marcada ou «Continuar» valendo de início");
        if (g.aceiteTexto !== "Suas perguntas ao Grande Irmão e as respostas ficam nas notas da dupla. Ana também vê. O filtro de crise pode errar: se uma frase difícil passar, Ana vai ver. Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois.") e.push("aceite: texto " + g.aceiteTexto);
        if (g.aceiteRotulo !== "Entendi e aceito que Ana veja as minhas perguntas e as respostas.") e.push("aceite: caixa " + g.aceiteRotulo);
        if (g.luzes.length) e.push("aceite: tela de aceite com luz");
        if (g.fundoContinuar !== "rgba(0, 0, 0, 0)") e.push("aceite: «Continuar» desabilitado ainda parece cheio (" + g.fundoContinuar + ")");
        /* Negado: sem a caixa, «Continuar» não envia nada. */
        await t.pagina.click("#btn-continuar", { force: true });
        await t.pagina.waitForTimeout(300);
        if (pediuGi(t, /\/consent$/).length) e.push("aceite: enviou o aceite sem a caixa marcada");
        await t.pagina.click("#aceite-rotulo");
        if ((await t.pagina.getAttribute("#btn-continuar", "aria-disabled")) !== "false") e.push("aceite: «Continuar» não vale com a caixa marcada");
        await t.pagina.click("#btn-continuar");
        await t.pagina.waitForTimeout(400);
        var envio = pediuGi(t, /\/consent$/);
        if (envio.length !== 1 || envio[0].metodo !== "POST" || envio[0].corpo !== '{"consent":true}') e.push("aceite: pedido " + JSON.stringify(envio));
        var g2 = await t.pagina.evaluate(lerGi);
        if (g2.aceite || !g2.form) e.push("aceite: depois de aceitar, o campo não apareceu");
        /* Só na primeira vez: ao abrir de novo, direto no campo. */
        await t.pagina.reload({ waitUntil: "networkidle" });
        await t.pagina.waitForTimeout(250);
        var g3 = await t.pagina.evaluate(lerGi);
        if (g3.aceite || !g3.form) e.push("aceite: pediu de novo depois de aceito");
        provas.estados.aceite = { antes: g, depois: g3 };
        await t.contexto.close();
        return e;
      },
      perguntar: async function () {
        var e = [];
        var t = await abrirGi("gi-duo-2@exemplo.com", 390, false);
        var PERGUNTA = "<b>Como</b> começo hoje?";
        await perguntar(t, PERGUNTA);
        var g = await t.pagina.evaluate(lerGi);
        var envio = pediuGi(t, /\/ask$/);
        if (envio.length !== 1 || JSON.parse(envio[0].corpo || "{}").question !== PERGUNTA) e.push("perguntar: pedido " + JSON.stringify(envio));
        if (g.feita !== PERGUNTA || !g.resposta) e.push("perguntar: pergunta/resposta na tela " + JSON.stringify([g.feita, g.resposta]));
        if (g.campo !== "") e.push("perguntar: o campo não esvaziou");
        if (g.limite !== "Restam 3 respostas hoje.") e.push("perguntar: contador do servidor " + g.limite);
        if (g.notas.length !== 4 || g.notas[0].quem !== "Você perguntou" || g.notas[0].pergunta !== PERGUNTA) e.push("perguntar: a nota nova não entrou no topo " + JSON.stringify(g.notas[0]));
        if (g.notas[0] && g.notas[0].html.indexOf("<b>") !== -1) e.push("perguntar: a nota virou HTML (sem textContent)");
        if (await guardado(t, "começo hoje")) e.push("perguntar: a pergunta ficou guardada no aparelho");
        provas.estados.resposta = g;
        await t.contexto.close();
        return e;
      },
      crise: async function () {
        var e = [];
        var t = await abrirGi("gi-crise@exemplo.com", 390, false);
        var antes = (await t.pagina.evaluate(lerGi)).notas.length;
        await perguntar(t, "Pergunta de teste para o filtro");
        var g = await t.pagina.evaluate(lerGi);
        if (g.campo !== "") e.push("crise: o campo não esvaziou");
        if (g.feita) e.push("crise: a pergunta ficou na tela");
        if (g.notas.length !== antes) e.push("crise: algo entrou nas notas");
        if (g.resposta !== "Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.") e.push("crise: texto " + g.resposta);
        if (!/^crise\.html/.test(g.ajuda) || g.foco !== "ajuda-gi") e.push("crise: «Ver ajuda» " + JSON.stringify([g.ajuda, g.foco]));
        if (g.form) e.push("crise: o campo continuou aberto");
        if (g.aviso || g.avisoIa) e.push("crise: o aviso dos dois ou a linha de IA ficou na tela " + JSON.stringify([g.aviso, g.avisoIa]));
        if (await guardado(t, "filtro")) e.push("crise: o texto ficou no aparelho");
        provas.estados.crise = g;
        await t.contexto.close();
        return e;
      },
      reservaErro: async function () {
        var e = [];
        var r = await abrirGi("gi-reserva@exemplo.com", 390, false);
        var n0 = (await r.pagina.evaluate(lerGi)).notas.length;
        await perguntar(r, "Como começo hoje?");
        var g = await r.pagina.evaluate(lerGi);
        if (g.notas.length !== n0) e.push("reserva: a resposta reserva entrou nas notas");
        if (!/^Agora não consigo responder perguntas/.test(g.resposta)) e.push("reserva: resposta " + g.resposta);
        provas.estados.reserva = g;
        await r.contexto.close();
        var x = await abrirGi("gi-erro@exemplo.com", 390, false);
        var n1 = (await x.pagina.evaluate(lerGi)).notas.length;
        await perguntar(x, "Como começo hoje?");
        var g2 = await x.pagina.evaluate(lerGi);
        if (g2.alerta !== "Não foi possível gerar uma resposta agora. Tente de novo daqui a pouco.") e.push("erro: alerta " + g2.alerta);
        if (g2.campo !== "Como começo hoje?") e.push("erro: a pergunta não voltou ao campo");
        if (g2.notas.length !== n1 || g2.resposta) e.push("erro: algo entrou nas notas ou na resposta");
        if (g2.limite !== "Restam 4 respostas hoje.") e.push("erro: gastou resposta " + g2.limite);
        provas.estados.erro = g2;
        await x.contexto.close();
        return e;
      },
      semInternet: async function () {
        var e = [];
        var t = await abrirGi("gi-duo-3@exemplo.com", 390, false);
        await t.contexto.setOffline(true);
        await perguntar(t, "Como começo hoje?");
        var g = await t.pagina.evaluate(lerGi);
        if (g.alerta !== "Sem internet. A pergunta não foi enviada.") e.push("sem internet: alerta " + g.alerta);
        if (pediuGi(t, /\/ask$/).length) e.push("sem internet: tentou enviar");
        if (g.campo !== "Como começo hoje?") e.push("sem internet: a pergunta saiu do campo");
        provas.estados.semInternetEnvio = g;
        await t.contexto.close();
        var o = await abrirGi("gi-duo@exemplo.com", 390, false, "&rede=off");
        var g2 = await o.pagina.evaluate(lerGi);
        if (g2.erroAbrir !== "Sem internet. Assim que a conexão voltar, tente de novo." || pediuGi(o).length) e.push("sem internet ao abrir: " + JSON.stringify([g2.erroAbrir, pediuGi(o).length]));
        provas.estados.semInternetAbrir = g2;
        await o.contexto.close();
        return e;
      },
      limites: async function () {
        var e = [];
        var r1 = await abrirGi("gi-resta1@exemplo.com", 390, false);
        var g1 = await r1.pagina.evaluate(lerGi);
        if (g1.limite !== "Resta 1 resposta hoje.") e.push("resta 1: " + g1.limite);
        await perguntar(r1, "Como começo hoje?");
        var g1b = await r1.pagina.evaluate(lerGi);
        if (g1b.form || g1b.avisoGi !== "As 4 respostas de hoje acabaram. Amanhã tem mais.") e.push("resta 1 → 0: " + JSON.stringify([g1b.form, g1b.avisoGi]));
        await r1.contexto.close();
        var r0 = await abrirGi("gi-limite@exemplo.com", 390, false);
        var g0 = await r0.pagina.evaluate(lerGi);
        if (g0.form || g0.avisoGi !== "As 4 respostas de hoje acabaram. Amanhã tem mais.") e.push("limite: " + JSON.stringify([g0.form, g0.avisoGi]));
        provas.estados.resta1 = g1;
        provas.estados.limite = g0;
        await r0.contexto.close();
        return e;
      },
      notas21: async function () {
        var e = [];
        var t = await abrirGi("gi-21@exemplo.com", 390, false);
        var g = await t.pagina.evaluate(lerGi);
        if (g.notas.length !== 20 || !g.mais) e.push("21 notas: primeira página " + g.notas.length + " " + g.mais);
        await t.pagina.click("#btn-mais");
        await t.pagina.waitForTimeout(400);
        var g2 = await t.pagina.evaluate(lerGi);
        if (g2.notas.length !== 21 || g2.mais) e.push("21 notas: depois de «Ver mais antigas» " + g2.notas.length + " " + g2.mais);
        if (!pediuGi(t, /\/notes\?before=\d+/).length) e.push("21 notas: «Ver mais antigas» sem before=");
        provas.estados.notas21 = { primeira: g.notas.length, depois: g2.notas.length };
        await t.contexto.close();
        var v = await abrirGi("gi-vazio@exemplo.com", 390, false);
        var gv = await v.pagina.evaluate(lerGi);
        if (gv.vazio !== APROVADAS.vazio || gv.notas.length) e.push("notas vazias: " + gv.vazio);
        provas.estados.vazio = gv;
        await v.contexto.close();
        var l = await abrirGi("gi-longo@exemplo.com", 195, false);
        var gl = await l.pagina.evaluate(lerGi);
        if (gl.notas[0].quem !== "Ana Carolina de Albuquerque Montenegro Vasconcelos perguntou") e.push("nome longo: " + gl.notas[0].quem);
        if (gl.scrollWidth > 195) e.push("nome longo a 200%: rolagem lateral " + gl.scrollWidth);
        await l.pagina.addStyleTag({ content: ".nota-quem,.aviso-dupla{white-space:nowrap!important;overflow-wrap:normal!important}" });
        if ((await l.pagina.evaluate(lerGi)).scrollWidth <= 195) e.push("o teste não reprovou o mutante do nome longo sem quebra a 200%");
        provas.estados.nomeLongo = gl;
        await l.contexto.close();
        var ne = await abrirGi("gi-notas-erro@exemplo.com", 390, false);
        var gne = await ne.pagina.evaluate(lerGi);
        if (gne.alertaNotas !== "Não foi possível carregar as notas da dupla. Tente de novo." || !gne.form) e.push("notas com erro: " + JSON.stringify([gne.alertaNotas, gne.form]));
        await ne.contexto.close();
        return e;
      },
      servidor: async function () {
        var e = [];
        var f = await abrirGi("gi-fora-de-ordem@exemplo.com", 390, false);
        await perguntar(f, "Como começo hoje?");
        var gf = await f.pagina.evaluate(lerGi);
        if (!gf.aceite || gf.alertaAceite !== "Antes da primeira pergunta, aceite que a sua dupla veja as suas perguntas e as respostas.") e.push("403: " + JSON.stringify([gf.aceite, gf.alertaAceite]));
        if (gf.caixa !== false) e.push("403: a caixa veio marcada");
        provas.estados.foraDeOrdem = gf;
        await f.contexto.close();
        var c = await abrirGi("gi-409@exemplo.com", 390, false);
        await perguntar(c, "Como começo hoje?");
        var gc = await c.pagina.evaluate(lerGi);
        if (gc.vista !== "sem-par" || gc.semPar !== APROVADAS.semPar) e.push("409: " + JSON.stringify([gc.vista, gc.semPar]));
        await c.contexto.close();
        var s = await abrirGi("gi-saiu-no-meio@exemplo.com", 390, false);
        var n0 = (await s.pagina.evaluate(lerGi)).notas.length;
        await perguntar(s, "Como começo hoje?");
        var gs = await s.pagina.evaluate(lerGi);
        if (gs.notas.length !== n0 || gs.form || gs.avisoGi !== APROVADAS.semPar) e.push("saiu no meio: " + JSON.stringify([gs.notas.length, gs.form, gs.avisoGi]));
        await s.contexto.close();
        var ng = await abrirGi("gi-nao-gravou@exemplo.com", 390, false);
        var nn0 = (await ng.pagina.evaluate(lerGi)).notas.length;
        await perguntar(ng, "Como começo hoje?");
        var gng = await ng.pagina.evaluate(lerGi);
        if (gng.notas.length !== nn0 || !gng.resposta || !gng.form || gng.naoGravou !== APROVADAS.naoGravou || gng.naoGravouAbaixo !== true || gng.avisoGi || gng.alerta) e.push("nota não gravada: " + JSON.stringify([gng.notas.length, gng.resposta, gng.form, gng.naoGravou, gng.naoGravouAbaixo, gng.avisoGi, gng.alerta]));
        /* Ao perguntar de novo, a frase sai junto com a resposta anterior. */
        await perguntar(ng, "Outra pergunta");
        var gng2 = await ng.pagina.evaluate(lerGi);
        if (gng2.feita !== "Outra pergunta" || gng2.naoGravou !== APROVADAS.naoGravou) e.push("nota não gravada, 2.ª pergunta: " + JSON.stringify([gng2.feita, gng2.naoGravou]));
        provas.estados.notaNaoGravada = gng;
        await ng.contexto.close();
        var tm = await abrirGi("gi-terminada@exemplo.com", 390, false);
        var gtm = await tm.pagina.evaluate(lerGi);
        if (gtm.vista !== "sem-par" || gtm.semPar !== APROVADAS.semPar) e.push("missão no fim (ends_at): " + JSON.stringify([gtm.vista, gtm.semPar]));
        await tm.contexto.close();
        var d = await abrirGi("gi-503@exemplo.com", 390, false);
        var gd = await d.pagina.evaluate(lerGi);
        if (gd.vista !== "erro" || gd.erroAbrir !== "O Grande Irmão da dupla ainda não está disponível. Tente de novo mais tarde.") e.push("503: " + JSON.stringify([gd.vista, gd.erroAbrir]));
        provas.estados.indisponivel = gd;
        await d.contexto.close();
        var r = await abrirGi("gi-rival@exemplo.com", 390, false);
        var gr = await r.pagina.evaluate(lerGi);
        if (gr.vista !== "sem-par" || gr.semPar !== APROVADAS.rival || pediuGi(r).length) e.push("Rival: " + JSON.stringify([gr.vista, gr.semPar, pediuGi(r).length]));
        await r.contexto.close();
        var sp = await abrirGi("gi-sem-par@exemplo.com", 390, false);
        var gsp = await sp.pagina.evaluate(lerGi);
        if (gsp.vista !== "sem-par" || gsp.semPar !== APROVADAS.semPar || pediuGi(sp).length) e.push("sem par: " + JSON.stringify([gsp.vista, gsp.semPar]));
        provas.estados.semPar = gsp;
        await sp.contexto.close();
        return e;
      },
      negados: async function () {
        var e = [];
        /* Sem login: volta ao começo, sem pedir nada à dupla. */
        var t = await abrir("grande-irmao-duo.html?missao=" + (await missaoDe("gi-duo@exemplo.com")), null, 390, false);
        if (/grande-irmao-duo/.test(t.pagina.url()) || pediuGi(t).length) e.push("sem login: a tela abriu ou pediu à dupla");
        await t.contexto.close();
        /* Outra pessoa: a missão de gi-vazio aberta por gi-duo. */
        var outra = await missaoDe("gi-vazio@exemplo.com");
        var o = await abrir("grande-irmao-duo.html?missao=" + outra, "gi-duo@exemplo.com", 390, false);
        var go = await o.pagina.evaluate(lerGi);
        if (go.vista !== "sem-par" || go.notas.length) e.push("outra pessoa: " + JSON.stringify([go.vista, go.notas.length]));
        await o.contexto.close();
        var eu = await login("gi-duo@exemplo.com");
        var api = await pedir("GET", "/api/assistant/duo/" + outra + "/notes", null, eu.token);
        if (api.status !== 404) e.push("outra pessoa (API do mock): " + api.status);
        var sem = await pedir("GET", "/api/assistant/duo/" + outra, null, null);
        if (sem.status !== 401) e.push("sem login (API do mock): " + sem.status);
        var caixa = await pedir("POST", "/api/assistant/duo/" + (await missaoDe("gi-aceite-4@exemplo.com")) + "/consent", { consent: "true" }, (await login("gi-aceite-4@exemplo.com")).token);
        if (caixa.status !== 400) e.push("aceite sem true (API do mock): " + caixa.status);
        /* Ex-participante: saiu do Duo; a tela não abre e as notas somem. */
        var ex = await login("gi-duo-4@exemplo.com");
        var exId = await missaoDe("gi-duo-4@exemplo.com");
        var saida = await pedir("POST", "/api/missions/" + exId + "/abandon", {}, ex.token);
        if (saida.status !== 200) e.push("ex-participante: a saída falhou " + saida.status);
        var depois = await pedir("GET", "/api/assistant/duo/" + exId + "/notes", null, ex.token);
        if (depois.status !== 404) e.push("ex-participante (API do mock): notas " + depois.status);
        var x = await abrir("grande-irmao-duo.html?missao=" + exId, "gi-duo-4@exemplo.com", 390, false);
        var gx = await x.pagina.evaluate(lerGi);
        if (gx.vista !== "sem-par" || gx.notas.length) e.push("ex-participante: " + JSON.stringify([gx.vista, gx.notas.length]));
        await x.contexto.close();
        return e;
      },
      hojeMissao: async function () {
        var e = [];
        var CASOS = [
          { conta: "gi-duo@exemplo.com", dupla: APROVADAS.hojeDuo, rival: "", solo: false, campo: false },
          { conta: "duo-solo@exemplo.com", dupla: APROVADAS.hojeDuo, rival: "", solo: false, campo: true, missao: "Caminhar depois do almoço", duplaAntesDoSolo: true },
          { conta: "gi-rival@exemplo.com", dupla: "", rival: APROVADAS.rival, solo: false, campo: false },
          { conta: "rival-solo@exemplo.com", dupla: "", rival: APROVADAS.rival, solo: false, campo: true, missao: "Caminhar depois do almoço", duplaAntesDoSolo: true },
          { conta: "duo-esperando@exemplo.com", dupla: "", rival: "" }
        ];
        for (var c of CASOS) {
          var t = await abrir("hoje.html", c.conta, 390, false);
          var h = await t.pagina.evaluate(lerHoje);
          if (t.erros.length) e.push("Hoje " + c.conta + ": erro de script " + t.erros.join("; "));
          ["dupla", "rival", "solo", "campo", "missao", "duplaAntesDoSolo"].forEach(function (k) {
            if (Object.prototype.hasOwnProperty.call(c, k) && h[k] !== c[k]) e.push("Hoje " + c.conta + ": " + k + " = " + JSON.stringify(h[k]));
          });
          if (c.dupla) {
            var id = await missaoDe(c.conta);
            if (h.link !== APROVADAS.abrir + " → grande-irmao-duo.html?tema=claro&missao=" + id) e.push("Hoje " + c.conta + ": link " + h.link);
          }
          if (pediuGi(t).length) e.push("Hoje " + c.conta + ": o Hoje pediu à dupla (nada se envia daqui)");
          provas.estados["hoje-" + c.conta] = h;
          await t.contexto.close();
        }
        var md = await abrir("missao.html?missao=" + (await missaoDe("gi-duo@exemplo.com")), "gi-duo@exemplo.com", 390, false);
        var mm = await md.pagina.evaluate(lerMissao);
        if (!/^Perguntar ao Grande Irmão → grande-irmao-duo\.html\?tema=claro&missao=\d+$/.test(mm.link)) e.push("Missão Duo: link " + mm.link);
        await md.pagina.click("#btn-abandonar");
        var mm2 = await md.pagina.evaluate(lerMissao);
        if (mm2.saidaNotas !== "As notas da dupla serão apagadas para os dois. O que Ana já leu não se desfaz.") e.push("saída do Duo: " + mm2.saidaNotas);
        if (mm2.rotulo !== "texto-abandono texto-abandono-notas") e.push("saída do Duo: aria-labelledby " + mm2.rotulo);
        provas.estados.missaoDuo = mm;
        provas.estados.saidaDuo = mm2;
        await md.contexto.close();
        var mr = await abrir("missao.html?missao=" + (await missaoDe("gi-rival@exemplo.com")), "gi-rival@exemplo.com", 390, false);
        var r1 = await mr.pagina.evaluate(lerMissao);
        await mr.pagina.click("#btn-abandonar");
        var r2 = await mr.pagina.evaluate(lerMissao);
        if (r1.link || r2.saidaNotas || !r1.conversa) e.push("Missão Rival: link ou linha das notas apareceu " + JSON.stringify([r1, r2]));
        await mr.contexto.close();
        return e;
      },
      largura: async function () {
        var e = [];
        for (var escuro of [false, true]) {
          for (var conta of ["gi-duo@exemplo.com", "gi-aceite@exemplo.com", "gi-longo@exemplo.com"]) {
            var t = await abrirGi(conta, 195, escuro);
            var g = await t.pagina.evaluate(lerGi);
            if (g.scrollWidth > 195) e.push("200% " + conta + (escuro ? " escuro" : "") + ": rolagem lateral " + g.scrollWidth);
            var tema = await t.pagina.evaluate(function () { return document.documentElement.getAttribute("data-theme"); });
            if (tema !== (escuro ? "dark" : "light")) e.push("200%: tema " + tema);
            await t.contexto.close();
          }
          var hj = await abrir("hoje.html", "duo-solo@exemplo.com", 195, escuro);
          var hh = await hj.pagina.evaluate(lerHoje);
          if (hh.scrollWidth > 195 || !hh.dupla) e.push("200% Hoje: " + JSON.stringify(hh));
          await hj.contexto.close();
        }
        return e;
      }
    };

    for (var nome of Object.keys(TESTES)) {
      var erros = await TESTES[nome]();
      erros.forEach(function (x) { falhas.push(x); });
    }

    /* Mutantes no arquivo servido: o teste correspondente tem de reprovar. */
    var MUTANTES_TELA = [
      ["crise não esvazia o campo", "grande-irmao-duo.js", "function mostrarCrise(dados) {\n  var campo = el(\"campo-pergunta\");\n  campo.value = \"\";", "function mostrarCrise(dados) {\n  var campo = el(\"campo-pergunta\");", "crise"],
      ["crise deixa a pergunta na tela", "grande-irmao-duo.js", "  campo.value = \"\";\n  mostrarTroca(\"\");\n  avisar(\"alerta-pergunta\", \"\");", "  campo.value = \"\";\n  avisar(\"alerta-pergunta\", \"\");", "crise"],
      ["crise deixa o aviso dos dois", "grande-irmao-duo.js", "  el(\"aviso-dupla\").hidden = true;\n  el(\"aviso-ia\").hidden = true;", "", "crise"],
      ["sem o aviso nas notas", "grande-irmao-duo.js", "  el(\"notas-aviso\").textContent = G.comNome(T.aviso, nomePar);", "", "abrir"],
      ["«Continuar» desabilitado cheio", "grande-irmao-duo.css", ".btn-continuar-gi[aria-disabled=\"true\"],\n.btn-continuar-gi[aria-disabled=\"true\"]:hover {\n  background: transparent;", ".btn-continuar-gi[aria-disabled=\"true\"],\n.btn-continuar-gi[aria-disabled=\"true\"]:hover {", "aceite"],
      ["aceite sem a caixa", "grande-irmao-duo.js", "if (aceitando || !caixa.checked) {", "if (aceitando) {", "aceite"],
      ["nota por innerHTML", "grande-irmao-duo.js", "pergunta.textContent = typeof nota.question", "pergunta.innerHTML = typeof nota.question", "perguntar"],
      ["contador local, não do servidor", "grande-irmao-duo.js", "  pintarContador(dados.uses_left);\n  if (dados.source === \"fallback\") {", "  if (dados.source === \"fallback\") {", "perguntar"],
      ["reserva entra nas notas", "grande-irmao-duo.js", "    resposta.textContent = typeof dados.answer === \"string\" && dados.answer ? dados.answer : A.TEXTOS.semResposta;\n    return;", "    resposta.textContent = dados.answer;\n    acrescentarNoTopo({ id: \"999\", mine: true, question: texto, answer: dados.answer });\n    return;", "reservaErro"],
      ["sem internet apaga a pergunta", "grande-irmao-duo.js", "  if (semRedeAgora()) {\n    avisar(\"alerta-pergunta\", A.TEXTOS.semRede);", "  if (semRedeAgora()) {\n    campo.value = \"\";\n    avisar(\"alerta-pergunta\", A.TEXTOS.semRede);", "semInternet"],
      ["sem internet ao abrir pede ao servidor", "grande-irmao-duo.js", "  if (semRedeAgora()) {\n    parar();\n    return abrirErro(TEXTO_SEM_REDE_ABRIR);\n  }", "", "semInternet"],
      ["Rival abre a tela", "grande-irmao-duo.js", "  if (G.rivalAtivo(missao)) {", "  if (false) {", "servidor"],
      ["outra pessoa vê erro em vez de sem par", "grande-irmao-duo.js", "    if (missaoRes.status === 403 || missaoRes.status === 404) return abrirSemPar(T.semPar);", "", "negados"],
      ["saída sem a linha das notas", "missao.js", "  notas.hidden = !linhaNotas;", "  notas.hidden = true;", "hojeMissao"],
      ["link também no Rival", "grande-irmao-duo-textos.js", "    if (modo !== \"parceiro\" && modo !== \"duo\") return false;\n    return !!(window.NexusChat", "    if (modo !== \"parceiro\" && modo !== \"duo\" && modo !== \"rival\") return false;\n    return !!(window.NexusChat", "hojeMissao"],
      ["nota não gravada sem aviso", "grande-irmao-duo.js", "  if (dados.code === \"duo_note_save_failed\") {", "  if (false) {", "servidor"],
      ["nota não gravada com a frase genérica", "grande-irmao-duo.js", "    naoGravou.textContent = T.naoGravou;", "    naoGravou.textContent = dados.message;", "servidor"],
      ["limite não fecha o campo", "grande-irmao-duo.js", "  if (acabou) el(\"form-pergunta\").hidden = true;", "", "limites"]
    ];
    for (var mu of MUTANTES_TELA) {
      mutacao = { arquivo: mu[1], de: mu[2], para: mu[3] };
      mutacaoAplicada = false;
      sessoes = {};
      var errosMu;
      try { errosMu = await TESTES[mu[4]](); } catch (x) { errosMu = [x.message]; }
      if (!mutacaoAplicada) falhas.push("mutante não aplicado: " + mu[0]);
      else if (!errosMu.length) falhas.push("o teste não reprovou o mutante: " + mu[0]);
      mutacao = null;
    }
    provas.mutantes = MUTANTES_TELA.map(function (x) { return x[0]; }).concat(MUTANTES_HOJE.map(function (x) { return x[0]; }));

    if (PASTA_PRINTS) await tirarPrints(abrir, abrirGi, perguntar);
  } finally {
    if (navegador) await navegador.close();
    await new Promise(function (resolve) { servidor.close(resolve); });
  }
}

/* ---------- Prints da seção 8 da spec ---------- */
async function tirarPrints(abrir, abrirGi, perguntar) {
  fs.mkdirSync(PASTA_PRINTS, { recursive: true });
  var n = 0;
  function conta(base) {
    /* Uma conta por print (-5 a -8): os testes acima já mexeram nas outras. */
    var fim = ["-5", "-6", "-7", "-8"][n % 4];
    return base + fim + "@exemplo.com";
  }
  var ESTADOS = [
    { nome: "01-missao-com-link", pagina: "missao", conta: "gi-duo", alvo: "#bloco-conversa" },
    { nome: "02-hoje-duo-aberto", pagina: "hoje.html", conta: "gi-duo", alvo: "#assistente" },
    { nome: "03-hoje-duo-e-solo", pagina: "hoje.html", conta: "duo-solo", fixa: true, alvo: "#assistente" },
    { nome: "04-hoje-rival", pagina: "hoje.html", conta: "gi-rival", alvo: "#assistente" },
    { nome: "04b-hoje-rival-e-solo", pagina: "hoje.html", conta: "rival-solo", fixa: true, alvo: "#assistente" },
    { nome: "05-hoje-duo-sem-aceite", pagina: "hoje.html", conta: "duo-esperando", fixa: true, alvo: "#assistente" },
    { nome: "06-aceite", conta: "gi-aceite", alvo: "#titulo" },
    { nome: "07-tela-vazia", conta: "gi-vazio", alvo: "#titulo" },
    { nome: "08-digitando-com-aviso", conta: "gi-duo", alvo: "#titulo", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.focus("#campo-pergunta"); } },
    { nome: "09-enviando", conta: "gi-lento", alvo: "#titulo", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(400); } },
    { nome: "10-resposta", conta: "gi-duo", muda: true, alvo: "#aviso-dupla", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } },
    { nome: "11-resta-1", conta: "gi-resta1", alvo: "#titulo" },
    { nome: "12-limite", conta: "gi-limite", alvo: "#titulo" },
    { nome: "13-crise", conta: "gi-crise", alvo: "#titulo", acao: async function (p) { await p.fill("#campo-pergunta", "Pergunta de teste para o filtro"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } },
    { nome: "14-sem-internet-ao-enviar", conta: "gi-duo", alvo: "#titulo", offline: true },
    { nome: "15-sem-internet-ao-abrir", conta: "gi-duo", extra: "&rede=off", alvo: "#titulo" },
    { nome: "16-erro", conta: "gi-erro", alvo: "#titulo", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } },
    { nome: "17-ia-reserva", conta: "gi-reserva", alvo: "#aviso-dupla", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } },
    { nome: "18-indisponivel-503", conta: "gi-503", alvo: "#titulo" },
    { nome: "19-notas-vazias", conta: "gi-vazio", alvo: "#notas-titulo" },
    { nome: "20-notas-3-itens", conta: "gi-duo", fixa: true, alvo: "#notas-titulo" },
    { nome: "21-notas-nome-longo", conta: "gi-longo", alvo: "#notas-titulo" },
    { nome: "22-notas-21-itens", conta: "gi-21", alvo: "#btn-mais", bloco: "end" },
    { nome: "23-confirmacao-de-sair", pagina: "missao", conta: "gi-duo", alvo: "#fim", acao: async function (p) { await p.click("#btn-abandonar"); } },
    { nome: "24-sem-par", conta: "gi-sem-par", alvo: "#titulo" },
    { nome: "25-rival-na-tela", conta: "gi-rival", alvo: "#titulo" },
    { nome: "27-nota-nao-gravada", conta: "gi-nao-gravou", alvo: "#aviso-dupla", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } },
    { nome: "28-missao-no-fim", conta: "gi-terminada", alvo: "#titulo" },
    { nome: "26-aceite-pedido-pelo-servidor", conta: "gi-fora-de-ordem", alvo: "#titulo", acao: async function (p) { await p.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?"); await p.click("#btn-enviar"); await p.waitForTimeout(600); } }
  ];
  for (var s of ESTADOS) {
    n = 0;
    for (var largura of [390, 195]) {
      for (var escuro of [false, true]) {
        var email = s.fixa ? s.conta + "@exemplo.com" : conta(s.conta);
        n += 1;
        var t;
        if (s.pagina === "missao") t = await abrir("missao.html?missao=" + (await missaoDe(email)), email, largura, escuro);
        else if (s.pagina) t = await abrir(s.pagina, email, largura, escuro);
        else t = await abrirGi(email, largura, escuro, s.extra || "");
        if (s.offline) {
          await t.contexto.setOffline(true);
          await t.pagina.fill("#campo-pergunta", "Como faço para não pular a leitura hoje?");
          await t.pagina.click("#btn-enviar");
          await t.pagina.waitForTimeout(300);
        }
        if (s.acao) await s.acao(t.pagina);
        await t.pagina.evaluate(function (a) {
          var el = document.querySelector(a.alvo);
          if (el) { el.scrollIntoView({ block: a.bloco || "start" }); if ((a.bloco || "start") === "start") window.scrollBy(0, -12); else window.scrollBy(0, 80); }
        }, { alvo: s.alvo, bloco: s.bloco });
        await t.pagina.waitForTimeout(150);
        var arquivo = s.nome + "-" + (largura === 390 ? "390" : "200pct") + "-" + (escuro ? "escuro" : "claro") + ".png";
        await t.pagina.screenshot({ path: path.join(PASTA_PRINTS, arquivo) });
        var medida = await t.pagina.evaluate(function () {
          var d = document.documentElement;
          var luzes = Array.prototype.filter.call(document.querySelectorAll("main .btn-luz"), function (e) { return e.getClientRects().length > 0; }).map(function (e) { return e.id; });
          return { url: location.pathname, tema: d.getAttribute("data-theme"), scrollWidth: d.scrollWidth, larguraJanela: window.innerWidth, luzes: luzes, texto: (document.querySelector("main") || document.body).innerText.replace(/\s+/g, " ").slice(0, 400) };
        });
        if (medida.scrollWidth > medida.larguraJanela) falhas.push("print " + arquivo + ": rolagem lateral " + medida.scrollWidth);
        if (t.erros.length) falhas.push("print " + arquivo + ": erro de script " + t.erros.join("; "));
        medida.arquivo = arquivo;
        medida.estado = s.nome;
        medida.conta = email;
        medida.largura = largura === 390 ? "390 px" : "200% (195 px CSS)";
        provas.prints.push(medida);
        await t.contexto.close();
      }
    }
  }
  fs.writeFileSync(path.join(PASTA_PRINTS, "provas.json"), JSON.stringify(provas, null, 2) + "\n");
}

var filho = spawn(process.execPath, [path.join(__dirname, "mock-api.js")], {
  env: Object.assign({}, process.env, { NEXUS_MOCK_PORTA: String(PORTA) }),
  stdio: "ignore"
});
esperarMock(50).then(casosDoNavegador).catch(function (erro) {
  falhas.push("mock/navegador: " + erro.message);
}).then(function () {
  filho.kill();
  if (falhas.length) {
    console.error("FALHOU:\n- " + falhas.join("\n- "));
    process.exit(1);
  }
  console.log("ok: Grande Irmão do Duo (frases do bloco A num lugar só, sem as frases de erro novas no site; Hoje com Duo, Rival, Duo à espera e Solo; aceite, pergunta, crise, reserva, erro, sem internet, limite, 21 notas, 403/409/503, sem par; Missão e saída do Duo; sem login, outra pessoa e ex-participante), " +
    (MUTANTES_HOJE.length + (navegadorRodou ? 18 : 0)) + " mutantes reprovados" +
    (navegadorRodou ? ", navegador a 390 px e 200%, claro e escuro" : ""));
});
