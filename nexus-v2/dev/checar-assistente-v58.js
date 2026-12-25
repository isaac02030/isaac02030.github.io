/* Confere o desenho do Grande Irmão no Hoje e da porta «Minhas missões» (v58).
   Casos negados: sem innerHTML, sem texto gravado, sem rota nova, sem urso na
   conversa e sem frases novas além das aprovadas pelo Isaac.
   Rode na raiz: node nexus-v2/dev/checar-assistente-v58.js */

var fs = require("fs");
var path = require("path");
var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(condicao, texto) {
  if (!condicao) falhas.push(texto);
}

var html = ler("hoje.html");
var js = ler("assistente.js");
var css = ler("assistente.css");
var hoje = ler("hoje.js");
var trilhaJs = ler("trilha.js");
var abas = ler("abas.js");
var api = ler("api.js");
var sw = ler("sw.js");
var portaHtml = ler("minhas-missoes.html");
var portaJs = ler("minhas-missoes.js");
var portaCss = ler("minhas-missoes.css");
var mock = ler("dev/mock-api.js");

/* Cache e arquivos novos. */
quer(sw.indexOf('CACHE = "nexus-v2-v122"') !== -1, "o cache não está em nexus-v2-v122");
["./assistente.css", "./assistente.js", "./minhas-missoes.html", "./minhas-missoes.css", "./minhas-missoes.js"].forEach(function (arquivo) {
  quer(sw.indexOf('"' + arquivo + '"') !== -1, "o cache não guarda " + arquivo);
  quer(fs.existsSync(path.join(raiz, arquivo.replace(/^\.\//, ""))), "falta o arquivo " + arquivo);
});

/* Frases aprovadas em 28/11, uma vez cada uma no lugar certo. */
/* «Minhas missões» saiu do Hoje: agora é a aba «Missões» (decisão de 01/12). */
["Restam 4 respostas hoje.", "Trocar missão", "Ver ajuda"].forEach(function (frase) {
  quer(html.indexOf(frase) !== -1, "falta a frase aprovada «" + frase + "» no Hoje");
});
quer(portaHtml.indexOf("<h1 class=\"titulo\" id=\"titulo\" tabindex=\"-1\">Minhas missões</h1>") !== -1, "a porta não tem o título com foco");
quer(html.indexOf('id="assistente-ajuda" href="crise.html"') !== -1, "«Ver ajuda» não abre a tela de ajuda");
quer(html.indexOf('id="assistente" aria-labelledby="assistente-titulo" hidden') !== -1, "a conversa começa escondida");

/* Nome e logo aprovados: conversa chamada Nexus e urso de luz na marca. */
/* Nome único «Grande Irmão» (decisão de 01/12, beta-3; antes era «Nexus»). */
quer(html.indexOf('id="assistente-titulo">Grande Irmão</h2>') !== -1, "o título da conversa não é Grande Irmão");
["icons/logo-16.svg", "icons/logo-32.svg"].forEach(function (arquivo) {
  quer(ler(arquivo).indexOf('aria-label="Urso do Nexus, firme"') !== -1, "a logo " + arquivo + " não é o urso de luz");
});

/* Interruptor ligado no beta e atalho só em desenvolvimento. */
quer(/var NEXUS_ASSISTENTE_ATIVO = true;/.test(abas), "o interruptor da conversa precisa estar ligado no beta");
quer(abas.indexOf("assistenteAtivo: assistenteAtivo") !== -1, "o Hoje não pode saber se a conversa está ligada");
quer(/if \(!emDesenvolvimento\(\)\) return false;/.test(abas), "o atalho de desenvolvimento não pode valer fora de localhost");
quer(js.indexOf("NexusAbas.assistenteAtivo()") !== -1, "a conversa não respeita o interruptor");

/* Limite, crise, sem texto gravado e sem erro técnico. */
quer(/var LIMITE = 4;/.test(js), "o limite diário não é 4");
quer(js.indexOf('CHAVE_USO = "nexus_v2_assistente_uso"') !== -1, "falta o contador diário");
quer(/JSON\.stringify\(\{ dia: diaDeHoje\(\), n: n \}\)/.test(js), "o contador só pode guardar dia e número");
quer(!/localStorage\.setItem\([^)]*pergunta|localStorage\.setItem\([^)]*resposta/.test(js), "a conversa não pode ser gravada");
quer(js.indexOf("dados.crisis === true") !== -1, "a crise não abre a ajuda");
quer(js.indexOf("Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.") !== -1, "a crise não usa o texto que já existe no servidor");
quer(portaHtml.indexOf('id="erro-lista" role="status" hidden>Não foi possível carregar. Tente de novo.') !== -1, "sem rede, a porta não diz que não foi possível carregar");
quer(portaJs.indexOf('document.getElementById("erro-lista").hidden = false') !== -1, "a porta não mostra o aviso quando falha");
quer(js.indexOf('fallback_reason === "daily_limit"') !== -1, "o limite do servidor não é respeitado");
quer(js.indexOf('fallback_reason === "missing_api_key"') !== -1, "sem chave, o texto do servidor virou resposta da IA");
quer(js.indexOf("catch (erro)") !== -1, "erro técnico não pode aparecer");
quer(!/EXEMPLO — texto de IA fictício/.test(js), "exemplo de IA ficou fora do arquivo de desenvolvimento");
quer(api.indexOf("perguntarAssistente: function") !== -1, "falta a chamada à rota existente");
quer(api.indexOf('"/api/assistant/mission"') !== -1, "a chamada não usa a rota que já existe");

/* textContent, nunca innerHTML; sem urso, sem luz e sem ponto médio. */
[js, portaJs].forEach(function (texto, i) {
  var nome = i === 0 ? "assistente.js" : "minhas-missoes.js";
  quer(texto.indexOf("innerHTML") === -1, nome + " usa innerHTML");
  quer(!/ · /.test(texto), nome + " usa ponto médio");
});
quer(js.indexOf('elemento("urso-hoje")') !== -1 && js.indexOf("urso.hidden = true") !== -1, "a crise não esconde o urso do Hoje");
quer(portaJs.indexOf("urso") === -1, "a porta mostra urso");
[css, portaCss].forEach(function (texto, i) {
  var nome = i === 0 ? "assistente.css" : "minhas-missoes.css";
  quer(!/@keyframes|animation:|transition:/.test(texto), nome + " tem animação");
  quer(!/radial-gradient|box-shadow:\s*0/.test(texto), nome + " acrescenta luz ou halo");
  quer(!/--danger/.test(texto), nome + " usa cor de falha");
});
quer(/\.assistente-ajuda\s*\{[^}]*min-height:\s*var\(--target\)/.test(css) && /\.assistente-trocar\s*\{[^}]*min-height:\s*var\(--target\)/.test(css), "os alvos da conversa têm menos de 44 px");
quer(/\.linha-missao\s*\{[^}]*min-height:\s*56px/.test(portaCss), "as linhas da porta têm menos de 56 px");

/* Hoje: trilha compacta só no Hoje, conversa só no Solo. */
quer(hoje.indexOf('idRegua === "regua"') !== -1 && hoje.indexOf('classList.add("compacta")') !== -1, "a trilha compacta não está só no Hoje");
quer(trilhaJs.indexOf('classList.contains("compacta")') !== -1 && trilhaJs.indexOf('compacta + (fim') !== -1, "pintar a trilha apaga a classe compacta");
quer(hoje.indexOf("NexusAssistente.preparar(modelo, semRede, missoesDoDia)") !== -1, "o Hoje não prepara a conversa");
quer(js.indexOf('m.modo === "solo"') !== -1, "a conversa não está só no Solo");
quer(js.indexOf("!semRede") !== -1, "a conversa abre sem internet");
quer(/tela-hoje \.trilha30\.compacta/.test(css), "falta a regra da trilha compacta");

/* Porta: uma lista curta, detalhe atual, sem rota nova. */
quer(portaHtml.indexOf('<ul class="lista lista-missoes" id="lista" aria-live="polite">') !== -1, "a lista não é anunciada ou não é uma lista");
quer(portaJs.indexOf('NexusApi.listarMissoes()') !== -1, "a porta não reaproveita a lista que já existe");
quer(portaJs.indexOf('"missao.html?"') !== -1 && portaJs.indexOf('"missao=" + encodeURIComponent(missao.id)') !== -1, "a porta não abre a missão tocada pelo id");
quer(portaJs.indexOf("textContent") !== -1, "a porta não escreve com textContent");
quer(mock.indexOf('"missoes-varias"') !== -1, "falta o cenário com duas missões no mock");

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: Grande Irmão v58, conversa ligada no beta, crise, limite e Minhas missões");
