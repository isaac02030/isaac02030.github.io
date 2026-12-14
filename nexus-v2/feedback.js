/* Mandar uma opinião (Parte 8, 13/12): formulário curto, texto puro.
   - O aviso fica acima do campo.
   - Tipo é opcional (sugestão, problema, elogio).
   - Crise: o servidor responde com a mensagem de ajuda e nada é gravado.
   - Nada daqui vai ao Grande Irmão.
   - Frases PROPOSTAS (sem o sim final do dono do projeto). */

var tipoEscolhido = null;
var enviando = false;

/* ?cenario= vale para o mock local (como nas outras telas). */
window.NEXUS_CENARIO = (function () {
  try { return new URLSearchParams(location.search).get("cenario") || ""; } catch (erro) { return ""; }
})();

function el(id) {
  return document.getElementById(id);
}

function atualizarContador() {
  var campo = el("texto");
  var contador = el("contador");
  if (!campo || !contador) return;
  var n = campo.value.length;
  contador.textContent = n + " de 1000";
  contador.classList.toggle("no-limite", n >= 1000);
}

function limparErro() {
  var erro = el("erro");
  if (!erro) return;
  erro.hidden = true;
  erro.textContent = "";
}

function escolherTipo(botao) {
  var kind = botao.getAttribute("data-kind") || "";
  tipoEscolhido = tipoEscolhido === kind ? null : kind;
  Array.prototype.forEach.call(document.querySelectorAll(".tipo"), function (outro) {
    outro.setAttribute("aria-pressed", outro.getAttribute("data-kind") === tipoEscolhido ? "true" : "false");
  });
}

function mostrarOk(mensagem) {
  var ok = el("ok");
  ok.hidden = false;
  ok.textContent = mensagem;
  ok.focus();
}

async function enviar(evento) {
  evento.preventDefault();
  if (enviando) return;
  var campo = el("texto");
  var alerta = el("alerta");
  var botao = el("btn-enviar");
  limparErro();
  alerta.hidden = true;
  alerta.textContent = "";
  var texto = campo.value.trim();
  /* O contador nunca fica atrás do texto, mesmo escrito por código. */
  atualizarContador();
  if (!texto) {
    var erro = el("erro");
    erro.hidden = false;
    erro.textContent = "Escreva a sua opinião antes de enviar.";
    campo.focus();
    return;
  }
  enviando = true;
  botao.disabled = true;
  botao.setAttribute("aria-busy", "true");
  var pedido = { texto: texto };
  if (tipoEscolhido) pedido.kind = tipoEscolhido;
  try {
    var resultado = await NexusApi.enviarFeedback(pedido);
    if (resultado.sessaoEncerrada) return;
    if (resultado.ok && resultado.dados && resultado.dados.saved === true) {
      /* Some o formulário e o tipo; a confirmação fica no lugar dele. */
      campo.value = "";
      atualizarContador();
      tipoEscolhido = null;
      Array.prototype.forEach.call(document.querySelectorAll(".tipo"), function (botao) {
        botao.setAttribute("aria-pressed", "false");
      });
      document.getElementById("form-feedback").hidden = true;
      mostrarOk(resultado.dados.message || "Recebido. Obrigado.");
      return;
    }
    if (resultado.ok && resultado.dados && resultado.dados.crisis === true) {
      alerta.hidden = false;
      alerta.className = "alerta alerta-neutro";
      alerta.textContent = resultado.dados.message || "";
      return;
    }
    alerta.hidden = false;
    alerta.textContent = resultado.semRede
      ? "Sem internet. A opinião não foi enviada."
      : (resultado.dados && resultado.dados.error) || "A opinião não foi enviada agora. Tente de novo.";
  } catch (erroEnvio) {
    alerta.hidden = false;
    alerta.textContent = "A opinião não foi enviada agora. Tente de novo.";
  } finally {
    enviando = false;
    botao.disabled = false;
    botao.setAttribute("aria-busy", "false");
  }
}

document.querySelectorAll(".tipo").forEach(function (botao) {
  botao.addEventListener("click", function () { escolherTipo(botao); });
});
el("texto").addEventListener("input", function () {
  atualizarContador();
  limparErro();
});
el("texto").addEventListener("change", atualizarContador);
el("form-feedback").addEventListener("submit", enviar);
atualizarContador();
