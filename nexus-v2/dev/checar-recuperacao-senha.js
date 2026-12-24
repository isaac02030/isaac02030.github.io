/* Confere o fluxo de recuperação de senha preparado, sem publicar:
   - o link «Esqueci a senha» aparece na tela de entrar;
   - a vista Nova senha usa e-mail + chave baixada, não e-mail enviado;
   - Ajustes baixa o arquivo com a sessão;
   - texto só por textContent, alvo de 44 px e uma luz por vista;
   - o mock local atende às duas rotas novas.
   Rode na raiz do repositório: node nexus-v2/dev/checar-recuperacao-senha.js */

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

var html = ler("index.html");
var login = ler("login.js");
var api = ler("api.js");
var ajustesHtml = ler("ajustes.html");
var ajustesJs = ler("ajustes.js");
var css = ler("login.css");
var mock = ler("dev/mock-api.js");

/* O link deixa de estar escondido e aponta para a vista que já existia. */
quer(html.indexOf('<p class="esqueci"><a href="#esqueci-a-senha">Esqueci a senha</a></p>') !== -1 ||
  /<p class="esqueci">\s*<a href="#esqueci-a-senha">Esqueci a senha<\/a>\s*<\/p>/.test(html),
  "a tela de entrar não mostra o link Esqueci a senha");
quer(!/<p class="esqueci"[^>]*hidden/.test(html), "o link Esqueci a senha continua escondido");

var inicio = html.indexOf('id="vista-esqueci"');
var fim = html.indexOf('id="vista-cadastro"');
quer(inicio !== -1 && fim > inicio, "falta a vista Nova senha");
var vista = inicio !== -1 && fim > inicio ? html.slice(inicio, fim) : "";
[
  "titulo-esqueci", "form-esqueci", "alerta-esqueci", "esqueci-email", "esqueci-email-erro",
  "esqueci-chave", "esqueci-chave-erro", "esqueci-arquivo", "esqueci-senha", "esqueci-senha-erro",
  "esqueci-confirma", "esqueci-confirma-erro", "btn-esqueci", "esqueci-voltar"
].forEach(function (id) {
  quer(vista.indexOf('id="' + id + '"') !== -1, "falta o id " + id + " na vista Nova senha");
});
/* Senha por e-mail: a vista da chave virou «Usar a chave» (#usar-chave); «Nova senha»
   pede o link por e-mail e leva à chave (checar-senha-email.js). */
quer(/<h1 class="titulo" id="titulo-esqueci" tabindex="-1"[^>]*>Usar a chave<\/h1>/.test(vista), "o título da vista da chave não é Usar a chave");
quer(vista.indexOf("Chave de recuperação") !== -1, "a vista não diz de onde vem a chave");
quer(vista.indexOf("btn-luz") === -1, "a vista Nova senha não pode ter outra luz");
quer(!/[·•]/.test(vista), "a vista Nova senha tem ponto médio");

/* A tela troca de vista pelo endereço e envia o formulário sem HTML cru. */
quer(login.indexOf('location.hash === "#usar-chave"') !== -1, "o endereço não abre a vista da chave");
quer(html.indexOf('<a href="#usar-chave" id="link-usar-chave"') !== -1, "o «Esqueci a senha» não leva à chave");
quer(login.indexOf("async function enviarEsqueci(") !== -1, "falta o envio da nova senha");
quer(login.indexOf("function lerArquivoDeChave(") !== -1, "falta a leitura do arquivo da chave");
quer(login.indexOf("NexusApi.redefinirSenha(") !== -1, "a tela não chama a rota de troca");
quer(login.indexOf('mostrarAviso(alerta, "ok", "Senha trocada. Entre com a nova senha.")') !== -1,
  "a tela não confirma a troca com calma");
quer(!/innerHTML|outerHTML|document\.write/.test(login), "login.js voltou a usar HTML cru");

/* api.js fala com as duas rotas novas, sem guardar a chave. */
quer(api.indexOf("chaveRecuperacao: function ()") !== -1, "api.js não tem a chave de recuperação");
quer(api.indexOf('nexusPedir("/api/users/recovery-key", null, { metodo: "POST", auth: true })') !== -1,
  "a chave não é pedida com a sessão");
quer(api.indexOf("redefinirSenha: function (email, chave, senha)") !== -1, "api.js não tem a troca de senha");
quer(api.indexOf('nexusPedir("/api/users/recover"') !== -1, "a troca não chama /api/users/recover");

/* Ajustes baixa o arquivo uma vez, com a sessão. */
quer(ajustesHtml.indexOf("Chave de recuperação") !== -1, "Ajustes não tem o bloco da chave");
quer(ajustesHtml.indexOf('id="btn-baixar-chave"') !== -1, "Ajustes não tem o botão Baixar chave");
quer(ajustesHtml.indexOf("90 dias") !== -1, "Ajustes não diz por quanto tempo a chave vale");
quer(ajustesJs.indexOf("async function baixarChave()") !== -1, "falta a função baixarChave");
quer(ajustesJs.indexOf("NexusApi.chaveRecuperacao()") !== -1, "Ajustes não pede a chave com a sessão");
quer(ajustesJs.indexOf("link.download") !== -1, "Ajustes não baixa o arquivo da chave");
quer(ajustesJs.indexOf("textContent") !== -1 && !/innerHTML|outerHTML/.test(ajustesJs),
  "Ajustes precisa escrever só com textContent");

/* Alvo de 44 px no arquivo e no link, sem ponto médio nos textos novos. */
quer(/\.campo-arquivo \{[\s\S]*?min-height: var\(--target\)/.test(css), "o campo do arquivo não tem 44 px");
quer(/\.esqueci a \{[\s\S]*?min-height: var\(--target\)/.test(css), "o link não tem 44 px");

/* Aviso de sucesso é educado; o arquivo aceita só uma chave; o aviso de
   Ajustes não fica cortado pela barra em zoom 200%. */
quer(login.indexOf('setAttribute("role", "status")') !== -1, "o aviso de senha trocada não é status");
quer(login.indexOf("encontradas.length > 1") !== -1, "o arquivo com duas chaves não é recusado");
quer(ajustesJs.indexOf('"aviso-chave"') !== -1, "o aviso da chave não entra em evitarCorte");
quer(/aviso\.hidden = false;\s*evitarCorte\(\);/.test(ajustesJs), "o aviso da chave não chama evitarCorte");

/* Mock local para conferir a tela em localhost, como nos outros fluxos. */
quer(mock.indexOf('url === "/api/users/recovery-key"') !== -1, "o mock não atende a chave");
quer(mock.indexOf('url === "/api/users/recover"') !== -1, "o mock não atende a troca");
quer(mock.indexOf("chavesRecuperacaoUsadas") !== -1, "a chave do mock não é de uso único");
quer(mock.indexOf("too_many_attempts") !== -1 && mock.indexOf("retryAfter") !== -1,
  "o mock não trava depois de 5 chaves erradas com Retry-After");

if (falhas.length) {
  console.error("checar-recuperacao-senha: " + falhas.length + " falha(s)");
  for (var i = 0; i < falhas.length; i += 1) console.error("- " + falhas[i]);
  process.exit(1);
}
console.log("checar-recuperacao-senha: ok (link visível, chave baixada, textContent, uma luz)");
