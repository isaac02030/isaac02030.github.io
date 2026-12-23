/* Tela «Novo título». O nome do título e a fita vêm do objeto guardado por
   titulo-novo.js; texto de servidor entra só por textContent. */

(function () {
  var C = window.NexusComunidade;
  var T = C.TEXTOS;
  var B = window.NexusComBase;
  var N = window.NexusTituloNovo;

  /* O urso de luz é só do escuro. No claro, o mesmo traço em pinho, chapado,
     sem preenchimento preto e sem brilho — a regra da trilha no caderno. */
  function temaEscolhido() {
    var pedido = "";
    try {
      pedido = new URLSearchParams(location.search).get("tema") || "";
    } catch (erro) {}
    if (pedido === "escuro" || pedido === "claro") return pedido;
    var guardado = "escuro";
    try {
      guardado = localStorage.getItem("nexus_v2_tema") || "escuro";
    } catch (erroGuardado) {
      guardado = "escuro";
    }
    if (guardado === "claro") return "claro";
    return "escuro";
  }

  function pintarUrso() {
    var urso = document.getElementById("urso");
    if (urso) urso.setAttribute("src", temaEscolhido() === "escuro" ? "icons/urso-contente.svg" : "icons/urso-contente-claro.svg");
  }

  /* O mesmo urso, agora do urso.js, para poder pular uma vez. O sinal (nexusLerUrso)
     vem do registro comum ou da entrada na comunidade; dia difícil, «passei do
     limite», volta e ajuda não deixam sinal, e o urso fica parado. */
  function comemorar() {
    var pode = nexusLerUrso();
    try {
      var urso = window.NexusUrso ? NexusUrso.trocar(document.getElementById("urso"), "contente") : null;
      if (urso && pode) NexusUrso.mexer(urso);
    } catch (erro) {}
  }

  function pintar(titulo) {
    var fita = document.getElementById("fita-titulo");
    fita.replaceChildren();
    fita.appendChild(B.simboloDoTitulo(titulo, true));
    var nome = document.getElementById("nome-titulo");
    nome.replaceChildren();
    var texto = document.createElement("span");
    texto.className = "titulo-novo-texto";
    texto.textContent = titulo.name;
    nome.appendChild(texto);
    document.getElementById("vista-titulo").hidden = false;
    comemorar();
    NexusAbas.focar(document.getElementById("titulo"));
    NexusAbas.concluirRolagem();
  }

  function iniciar() {
    B.iniciarCenario();
    C.aplicar(document);
    pintarUrso();
    document.title = T.novoTitulo + " — Nexus";
    NexusAbas.montar("comunidade");
    document.getElementById("btn-continuar").addEventListener("click", function () {
      N.limparPendente();
      location.replace("hoje.html" + B.busca());
    });
    var pendente = N.lerPendente();
    if (!N.valido(pendente)) {
      location.replace(B.link("merito.html"));
      return;
    }
    pintar(pendente);
  }

  iniciar();
})();
