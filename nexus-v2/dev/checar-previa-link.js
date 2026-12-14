/* Confere a prévia de link (Open Graph) no HTML estático.
   As etiquetas ficam no <head>, não em JavaScript.
   A comunidade não leva og:url nem canonical.
   Não pode existir robots.txt com Disallow (o Google precisa ler o noindex).
   A imagem é um PNG 1200×630, lido pelo cabeçalho IHDR.
   Rode na raiz do repositório: node nexus-v2/dev/checar-previa-link.js */

var fs = require("fs");
var path = require("path");

var repo = path.join(__dirname, "..", "..");
var v2 = path.join(__dirname, "..");
var falhas = [];

var IMAGEM = "https://nexusnew.lol/nexus-v2/og/partilha-1200x630-v1.png";
var TITULO = "Um caderno para o que você combinou";
var DESCRICAO = "Sem companhia fica fácil parar. Aqui seu combinado não fica sozinho.";
var ALT = "O urso do Nexus em neon, sobre fundo preto.";
var URL_ENTRADA = "https://nexusnew.lol/nexus-v2/";
var URL_RAIZ = "https://nexusnew.lol/";
var URL_CONVITE = "https://nexusnew.lol/nexus-v2/aceitar-convite.html";

var COMUNS = [
  '<meta name="description" content="' + DESCRICAO + '">',
  '<meta name="robots" content="noindex">',
  '<meta property="og:title" content="' + TITULO + '">',
  '<meta property="og:description" content="' + DESCRICAO + '">',
  '<meta property="og:type" content="website">',
  '<meta property="og:locale" content="pt_BR">',
  '<meta property="og:site_name" content="Nexus">',
  '<meta property="og:image" content="' + IMAGEM + '">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:type" content="image/png">',
  '<meta property="og:image:alt" content="' + ALT + '">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<meta name="twitter:title" content="' + TITULO + '">',
  '<meta name="twitter:description" content="' + DESCRICAO + '">',
  '<meta name="twitter:image" content="' + IMAGEM + '">',
  '<meta name="twitter:image:alt" content="' + ALT + '">'
];

function ler(caminho) {
  return fs.readFileSync(caminho, "utf8").replace(/\r\n/g, "\n");
}

function vezes(texto, agulha) {
  var n = 0;
  var i = 0;
  while ((i = texto.indexOf(agulha, i)) !== -1) {
    n += 1;
    i += agulha.length;
  }
  return n;
}

/* Tira script e comentário: a etiqueta tem de estar no HTML, não no JavaScript. */
function cabecaEstatica(html) {
  var i = html.toLowerCase().indexOf("<head");
  var j = html.toLowerCase().indexOf("</head>");
  if (i === -1 || j === -1 || j < i) return "";
  return html.slice(i, j)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

function umaVez(html, estatica, etiqueta, nome) {
  var noArquivo = vezes(html, etiqueta);
  var noHead = vezes(estatica, etiqueta);
  if (noArquivo !== 1 || noHead !== 1) {
    falhas.push(nome + ": a etiqueta precisa aparecer uma vez, no <head> estático (arquivo " + noArquivo + ", head " + noHead + "): " + etiqueta);
  }
}

function enderecosDePrevia(estatica) {
  var tags = estatica.match(/<(?:meta|link)\b[^>]*>/gi) || [];
  var lista = [];
  tags.forEach(function (tag) {
    var prop = (/property="([^"]*)"/.exec(tag) || [])[1] || "";
    var nome = (/name="([^"]*)"/.exec(tag) || [])[1] || "";
    var canon = /rel="canonical"/.test(tag);
    var eh = prop === "og:image" || prop === "og:url" || nome === "twitter:image" || canon;
    if (!eh) return;
    var valor = (/(?:content|href)="([^"]*)"/.exec(tag) || [])[1] || "";
    lista.push(valor);
  });
  return lista;
}

function conferir(caminho, nome, url) {
  var html = ler(caminho);
  var estatica = cabecaEstatica(html);
  if (!estatica) {
    falhas.push(nome + ": sem <head>");
    return;
  }
  COMUNS.forEach(function (etiqueta) { umaVez(html, estatica, etiqueta, nome); });
  if (/<meta\s+name="og:/i.test(estatica)) falhas.push(nome + ": og: está com name; precisa de property");
  if (/<meta\s+property="twitter:/i.test(estatica)) falhas.push(nome + ": twitter: está com property; precisa de name");
  if (url) {
    umaVez(html, estatica, '<meta property="og:url" content="' + url + '">', nome);
    umaVez(html, estatica, '<link rel="canonical" href="' + url + '">', nome);
    if (url.indexOf("#") !== -1 || /#t=/.test(estatica)) falhas.push(nome + ": o endereço da prévia não leva #t=");
  } else if (/property="og:url"|rel="canonical"/i.test(html)) {
    falhas.push(nome + ": não leva og:url nem canonical");
  }
  enderecosDePrevia(estatica).forEach(function (valor) {
    if (!/^https:\/\/nexusnew\.lol\//.test(valor)) {
      falhas.push(nome + ": endereço da prévia não é absoluto em https://nexusnew.lol: " + valor);
    }
  });
}

/* A raiz é a apresentação: og:url e canonical apontam para a raiz (Argos, 06/12). */
conferir(path.join(repo, "index.html"), "index.html", URL_RAIZ);
conferir(path.join(v2, "index.html"), "nexus-v2/index.html", URL_ENTRADA);
conferir(path.join(v2, "comunidade.html"), "nexus-v2/comunidade.html", "");
conferir(path.join(v2, "aceitar-convite.html"), "nexus-v2/aceitar-convite.html", URL_CONVITE);

/* Caso negado: desde o PR 78 a raiz é a página de apresentação (não
   redireciona mais); ela leva ao app por links para ./nexus-v2/ e não
   manda para nenhum outro lugar sozinha. A prévia não troca isso. */
var raizHtml = ler(path.join(repo, "index.html"));
if (!/href=["']?\.\/nexus-v2\//.test(raizHtml)) falhas.push("a raiz não tem link para ./nexus-v2/");
if (/http-equiv=["']?refresh/i.test(raizHtml) || /location\.replace\(/.test(raizHtml)) falhas.push("a raiz voltou a redirecionar sozinha");

/* robots.txt com Disallow esconderia o noindex. Não pode existir. */
function acharRobots(dir, lista) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
    if (ent.name === ".git" || ent.name === "node_modules") return;
    var caminho = path.join(dir, ent.name);
    if (ent.isDirectory()) acharRobots(caminho, lista);
    else if (ent.name === "robots.txt") lista.push(caminho);
  });
}
var robots = [];
acharRobots(repo, robots);
robots.forEach(function (caminho) {
  if (/^\s*disallow\s*:/im.test(ler(caminho))) {
    falhas.push(path.relative(repo, caminho) + ": Disallow impediria o Google de ler o noindex");
  }
});

/* Imagem: existe, é PNG e o IHDR diz 1200×630. */
var png = path.join(v2, "og", "partilha-1200x630-v1.png");
if (!fs.existsSync(png)) {
  falhas.push("falta nexus-v2/og/partilha-1200x630-v1.png");
} else {
  var buf = fs.readFileSync(png);
  var assinatura = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.slice(0, 8).equals(assinatura) || buf.slice(12, 16).toString("ascii") !== "IHDR") {
    falhas.push("a imagem não é um PNG com IHDR");
  } else {
    var largura = buf.readUInt32BE(16);
    var altura = buf.readUInt32BE(20);
    if (largura !== 1200 || altura !== 630) falhas.push("o PNG mede " + largura + "×" + altura + ", esperado 1200×630");
  }
}

if (falhas.length) {
  console.log("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: prévia de link nas 4 páginas, endereços absolutos, comunidade sem canonical, PNG 1200×630");
