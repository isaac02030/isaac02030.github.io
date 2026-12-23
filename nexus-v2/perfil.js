/* Ajustes › Perfil (spec da Clara, 22/12, parte 2; contrato no PR 93 do servidor).
   - Lê GET /api/users/me: user.avatar (uma das 8 chaves ou null).
   - Servidor sem o PR 93 (sem o campo avatar): a entrada some em Ajustes;
     aberta pelo endereço, a tela diz «Não deu para abrir agora.».
   - Salvar: PUT /api/users/me/avatar. Só depois do 200 o desenho grande muda.
     Qualquer falha (400, 404, 503, 500): «Não deu para salvar. O desenho
     anterior continua.» e o desenho grande fica o salvo.
   - Sem internet: não chama o servidor. «Sem internet. Nada foi salvo.»
   O id vem do token, nunca do corpo. Nada é guardado neste aparelho. */

var TP = window.NexusPerfil.TEXTOS;
var AV = window.NexusAvatares;
var estado = { nome: "", salvo: null, abrindo: false, salvando: false };

var DESENHO_FALHA = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01";
var DESENHO_REDE = "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18";

function cenarioDaPagina() {
  if (!NexusAbas.emDev()) return "";
  try {
    return new URLSearchParams(location.search).get("cenario") || "";
  } catch (erro) {
    return "";
  }
}

/* ?rede=off só vale em localhost, 127.0.0.1 e [::1]. */
function semRedeAgora() {
  var rede = "";
  if (NexusAbas.emDev()) {
    try {
      rede = new URLSearchParams(location.search).get("rede") || "";
    } catch (erro) {
      rede = "";
    }
  }
  return rede === "off" || navigator.onLine === false;
}

function aplicarTextos() {
  document.querySelectorAll("[data-texto-perfil]").forEach(function (el) {
    var chave = el.getAttribute("data-texto-perfil");
    if (typeof TP[chave] === "string") el.textContent = TP[chave];
  });
}

function icone(caminho) {
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icone");
  var traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
  traco.setAttribute("fill", "none");
  traco.setAttribute("stroke", "currentColor");
  traco.setAttribute("stroke-width", "2");
  traco.setAttribute("stroke-linecap", "round");
  traco.setAttribute("stroke-linejoin", "round");
  traco.setAttribute("d", caminho);
  svg.appendChild(traco);
  return svg;
}

/* Falha: caixa neutra com ícone, nunca vermelha. */
function mostrarAviso(el, tipo, texto) {
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  el.replaceChildren(icone(tipo === "rede" ? DESENHO_REDE : DESENHO_FALHA), paragrafo);
  el.hidden = false;
}

function esconderAviso(el) {
  el.hidden = true;
  el.replaceChildren();
}

function mostrarVista(qual) {
  ["carregando", "erro", "perfil"].forEach(function (nome) {
    document.getElementById("vista-" + nome).hidden = nome !== qual;
  });
}

function focarTitulo() {
  NexusAbas.focar(document.getElementById("titulo"));
}

/* Desenho grande: o salvo, ou o círculo com a inicial. */
function pintarAtual() {
  var caixa = document.getElementById("desenho-atual");
  var figura = AV.desenho(estado.salvo, "desenho-grande") || AV.inicial(estado.nome, "desenho-grande");
  caixa.replaceChildren(figura);
  document.getElementById("nome-atual").textContent = estado.nome;
}

function marca() {
  var m = document.createElement("span");
  m.className = "opcao-marca";
  m.setAttribute("aria-hidden", "true");
  m.textContent = "✓";
  return m;
}

function opcao(chave, rotulo, figura) {
  var label = document.createElement("label");
  label.className = "opcao";
  var radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "desenho";
  radio.value = chave;
  radio.className = "opcao-radio";
  var caixa = document.createElement("span");
  caixa.className = "opcao-caixa";
  caixa.appendChild(figura);
  caixa.appendChild(marca());
  var nome = document.createElement("span");
  nome.className = "opcao-nome";
  nome.textContent = rotulo;
  label.appendChild(radio);
  label.appendChild(caixa);
  label.appendChild(nome);
  return label;
}

/* Os 8 na ordem da spec; «Sem desenho» numa linha inteira, no fim. */
function pintarOpcoes() {
  var lugar = document.getElementById("opcoes");
  var itens = AV.CHAVES.map(function (chave) {
    return opcao(chave, AV.nomeDe(chave), AV.desenho(chave, "desenho-opcao"));
  });
  var sem = opcao("", TP.semDesenho, AV.inicial(estado.nome, "desenho-opcao"));
  sem.classList.add("opcao-sem");
  itens.push(sem);
  lugar.replaceChildren.apply(lugar, itens);
  marcarEscolha(estado.salvo);
}

function marcarEscolha(chave) {
  var valor = chave || "";
  document.querySelectorAll("#opcoes input[name=desenho]").forEach(function (r) {
    r.checked = r.value === valor;
  });
}

function escolhaAtual() {
  var marcado = document.querySelector("#opcoes input[name=desenho]:checked");
  return marcado ? AV.chaveValida(marcado.value) : null;
}

function ocuparTentativa(ligado) {
  var botao = document.getElementById("btn-tentar");
  botao.setAttribute("aria-disabled", ligado ? "true" : "false");
  botao.setAttribute("aria-busy", ligado ? "true" : "false");
}

async function carregar() {
  if (estado.abrindo) return;
  estado.abrindo = true;
  ocuparTentativa(true);
  mostrarVista("carregando");
  var alerta = document.getElementById("alerta-abrir");
  try {
    if (semRedeAgora()) {
      mostrarAviso(alerta, "rede", TP.erroAbrir);
      mostrarVista("erro");
      return;
    }
    var r = await NexusApi.eu();
    if (r.sessaoEncerrada) return;
    var usuario = r.ok && r.dados && r.dados.user;
    /* Sem o campo avatar, o servidor ainda não tem o perfil: diz a verdade. */
    if (!usuario || !Object.prototype.hasOwnProperty.call(usuario, "avatar")) {
      mostrarAviso(alerta, r.semRede ? "rede" : "falha", TP.erroAbrir);
      mostrarVista("erro");
      return;
    }
    estado.nome = typeof usuario.username === "string" ? usuario.username.trim() : "";
    estado.salvo = AV.chaveValida(usuario.avatar);
    pintarAtual();
    pintarOpcoes();
    mostrarVista("perfil");
    focarTitulo();
  } catch (erro) {
    mostrarAviso(alerta, "falha", TP.erroAbrir);
    mostrarVista("erro");
  } finally {
    estado.abrindo = false;
    ocuparTentativa(false);
  }
}

function definirSalvando(ligado) {
  estado.salvando = ligado;
  var botao = document.getElementById("btn-salvar");
  botao.disabled = ligado;
  botao.setAttribute("aria-busy", ligado ? "true" : "false");
  botao.querySelector(".btn-rotulo").textContent = ligado ? TP.salvando : TP.salvar;
  document.querySelectorAll("#opcoes input[name=desenho]").forEach(function (r) { r.disabled = ligado; });
}

async function salvar(evento) {
  evento.preventDefault();
  if (estado.salvando) return;
  var alerta = document.getElementById("alerta-salvar");
  var aviso = document.getElementById("aviso-salvo");
  esconderAviso(alerta);
  aviso.hidden = true;
  aviso.textContent = "";
  if (semRedeAgora()) {
    mostrarAviso(alerta, "rede", TP.semRede);
    return;
  }
  var escolha = escolhaAtual();
  definirSalvando(true);
  var r = null;
  try {
    r = await NexusApi.salvarDesenho(escolha);
  } catch (erro) {
    r = null;
  }
  definirSalvando(false);
  if (r && r.sessaoEncerrada) return;
  if (r && r.ok && r.dados && Object.prototype.hasOwnProperty.call(r.dados, "avatar")) {
    estado.salvo = AV.chaveValida(r.dados.avatar);
    pintarAtual();
    marcarEscolha(estado.salvo);
    aviso.textContent = TP.salvo;
    aviso.hidden = false;
    return;
  }
  mostrarAviso(alerta, r && r.semRede ? "rede" : "falha", r && r.semRede ? TP.semRede : TP.erroSalvar);
}

function iniciar() {
  window.NEXUS_CENARIO = cenarioDaPagina();
  aplicarTextos();
  document.getElementById("voltar").href = "ajustes.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("btn-tentar").addEventListener("click", function () {
    if (document.getElementById("btn-tentar").getAttribute("aria-disabled") === "true") return;
    carregar();
  });
  document.getElementById("vista-perfil").addEventListener("submit", salvar);
  /* Trocar a escolha apaga o «Desenho salvo.» antigo. */
  document.getElementById("opcoes").addEventListener("change", function () {
    var aviso = document.getElementById("aviso-salvo");
    aviso.hidden = true;
    aviso.textContent = "";
  });
  NexusAbas.iniciar("ajustes");
  carregar();
}

iniciar();
