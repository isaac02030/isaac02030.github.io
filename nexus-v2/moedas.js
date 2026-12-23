/* Comunidade › Moedas (spec da Clara, 22/12, parte 1; contrato no PR 94 do servidor).
   - GET /api/coins → { balance, in_use, shapes: [{ key, price, owned, in_use, missing }] }.
   - «Trocar» e «Usar» são dois passos: trocar pede confirmação e não muda a
     forma em uso; «Usar» é outro pedido.
   - Sem saldo: texto «Faltam 3 moedas.», sem botão apagado.
   - Sem a rota (404/503) ou com falha: «Não deu para abrir agora.».
   - Sem internet: não chama o servidor; a trilha mantém a última forma salva.
   O id vem do token. Os preços que valem são os do servidor. */

var M = window.NexusMoedas;
var TM = M.TEXTOS;
var estado = { dados: null, abrindo: false, ocupado: false, pendente: null };

var DESENHO_FALHA = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01";
var DESENHO_REDE = "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18";

function parametro(nome) {
  if (!NexusAbas.emDev()) return "";
  try {
    return new URLSearchParams(location.search).get(nome) || "";
  } catch (erro) {
    return "";
  }
}

/* ?rede=off só vale em localhost, 127.0.0.1 e [::1]. */
function semRedeAgora() {
  return parametro("rede") === "off" || navigator.onLine === false;
}

function aplicarTextos() {
  document.querySelectorAll("[data-texto-moedas]").forEach(function (el) {
    var chave = el.getAttribute("data-texto-moedas");
    if (typeof TM[chave] === "string") el.textContent = TM[chave];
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

function mostrarAviso(el, tipo, texto) {
  var p = document.createElement("p");
  p.textContent = texto;
  el.replaceChildren(icone(tipo === "rede" ? DESENHO_REDE : DESENHO_FALHA), p);
  el.hidden = false;
}

function esconderAviso(el) {
  el.hidden = true;
  el.replaceChildren();
}

function mostrarVista(qual) {
  ["carregando", "erro", "moedas"].forEach(function (nome) {
    document.getElementById("vista-" + nome).hidden = nome !== qual;
  });
}

function focar(el) {
  NexusAbas.focar(el);
}

/* Só o que o site conhece: as 4 formas, números inteiros e não negativos. */
function lerDados(bruto) {
  if (!bruto || typeof bruto !== "object") return null;
  var saldo = Number(bruto.balance);
  if (!isFinite(saldo) || saldo < 0 || !Array.isArray(bruto.shapes)) return null;
  var formas = [];
  M.FORMAS.forEach(function (f) {
    var s = bruto.shapes.filter(function (x) { return x && x.key === f.key; })[0];
    if (!s) return;
    var preco = Number(s.price);
    var falta = Number(s.missing);
    formas.push({
      key: f.key,
      nome: f.nome,
      preco: isFinite(preco) && preco > 0 ? Math.floor(preco) : 0,
      minha: s.owned === true || f.key === "padrao",
      emUso: s.in_use === true,
      falta: isFinite(falta) && falta > 0 ? Math.floor(falta) : 0
    });
  });
  if (!formas.length) return null;
  var emUso = typeof bruto.in_use === "string" ? bruto.in_use : "padrao";
  return { saldo: Math.floor(saldo), emUso: emUso, formas: formas };
}

/* Amostra: 5 quadrados como os dias cumpridos da trilha, na forma da linha. */
function amostra(key) {
  var caixa = document.createElement("span");
  caixa.className = "amostra";
  caixa.setAttribute("data-amostra", key);
  caixa.setAttribute("aria-hidden", "true");
  for (var i = 0; i < 5; i++) caixa.appendChild(document.createElement("i"));
  return caixa;
}

function botao(texto, classe, aoTocar) {
  var b = document.createElement("button");
  b.type = "button";
  b.className = "btn " + classe;
  var rotulo = document.createElement("span");
  rotulo.className = "btn-rotulo";
  rotulo.textContent = texto;
  b.appendChild(rotulo);
  b.setAttribute("aria-busy", "false");
  b.addEventListener("click", aoTocar);
  return b;
}

function linhaDaForma(f) {
  var item = document.createElement("li");
  item.className = "forma";
  item.dataset.forma = f.key;
  item.appendChild(amostra(f.key));
  var textos = document.createElement("span");
  textos.className = "forma-textos";
  var nome = document.createElement("span");
  nome.className = "forma-nome";
  nome.id = "forma-" + f.key;
  nome.textContent = f.nome;
  textos.appendChild(nome);
  if (f.key === "padrao") {
    var gratis = document.createElement("span");
    gratis.className = "forma-preco";
    gratis.textContent = TM.gratis;
    textos.appendChild(gratis);
  }
  item.appendChild(textos);
  var acao;
  if (f.emUso) {
    acao = document.createElement("span");
    acao.className = "forma-estado";
    acao.textContent = TM.emUso;
  } else if (f.minha) {
    acao = botao(TM.usar, "btn-secundario btn-usar", function () { usar(f, acao); });
    acao.setAttribute("aria-describedby", nome.id);
  } else if (f.falta > 0) {
    /* Sem saldo: texto, nunca botão apagado. */
    acao = document.createElement("span");
    acao.className = "forma-falta";
    acao.textContent = M.textoFalta(f.falta);
  } else {
    acao = botao(M.preencher(TM.trocarPor, { n: f.preco }), "btn-secundario btn-trocar", function () { abrirTroca(f, acao); });
    acao.setAttribute("aria-describedby", nome.id);
  }
  item.appendChild(acao);
  return item;
}

function pintar(dados) {
  estado.dados = dados;
  document.getElementById("saldo").textContent = dados.saldo === 0 ? TM.vazio : M.textoSaldo(dados.saldo);
  document.getElementById("formas").replaceChildren.apply(document.getElementById("formas"), dados.formas.map(linhaDaForma));
  /* A trilha passa a usar a forma em uso (fica guardada para sem internet). */
  if (window.NexusForma) NexusForma.guardar(dados.emUso);
}

function ocuparTentativa(ligado) {
  var b = document.getElementById("btn-tentar");
  b.setAttribute("aria-disabled", ligado ? "true" : "false");
  b.setAttribute("aria-busy", ligado ? "true" : "false");
}

async function carregar() {
  if (estado.abrindo) return;
  estado.abrindo = true;
  ocuparTentativa(true);
  mostrarVista("carregando");
  var alerta = document.getElementById("alerta-abrir");
  try {
    if (semRedeAgora()) {
      mostrarAviso(alerta, "rede", TM.semRedeAbrir);
      mostrarVista("erro");
      return;
    }
    var r = await NexusApi.moedas();
    if (r.sessaoEncerrada) return;
    var dados = r.ok ? lerDados(r.dados) : null;
    if (!dados) {
      mostrarAviso(alerta, r.semRede ? "rede" : "falha", r.semRede ? TM.semRedeAbrir : TM.erroAbrir);
      mostrarVista("erro");
      return;
    }
    pintar(dados);
    mostrarVista("moedas");
    focar(document.getElementById("titulo"));
  } catch (erro) {
    mostrarAviso(alerta, "falha", TM.erroAbrir);
    mostrarVista("erro");
  } finally {
    estado.abrindo = false;
    ocuparTentativa(false);
  }
}

/* Depois de um erro ao trocar ou usar, o saldo e as formas vêm de novo do
   servidor (Argos, #114): a resposta pode ter se perdido depois de o servidor
   gravar, e a frase pede para conferir o saldo. Em silêncio; se falhar, fica
   o que estava. */
async function conferirDeNovo() {
  var r = null;
  try {
    r = await NexusApi.moedas();
  } catch (erro) {
    r = null;
  }
  if (!r || r.sessaoEncerrada || !r.ok) return null;
  var dados = lerDados(r.dados);
  if (dados) pintar(dados);
  return dados;
}

function formaDe(dados, key) {
  return dados ? dados.formas.filter(function (f) { return f.key === key; })[0] || null : null;
}

/* Troca confirmada: o urso contente dá um pulinho no canto. Só depois da resposta
   do servidor com a forma na conta. Se falhar, a troca segue igual. */
function esconderUrso() {
  var caixa = document.getElementById("urso-moedas");
  if (caixa) caixa.hidden = true;
}

function comemorarTroca(dados, key) {
  var forma = formaDe(dados, key);
  if (!window.NexusUrso || !forma || !forma.minha) return;
  try {
    var caixa = document.getElementById("urso-moedas");
    if (!NexusUrso.colocar(caixa, "contente")) return;
    /* Cada troca é um pulo. */
    caixa.removeAttribute("data-mexeu");
    caixa.hidden = false;
    NexusUrso.mexer(caixa);
  } catch (erro) {}
}

/* ---------- Trocar (passo 1, com confirmação) ---------- */
function abrirDialogo(d) {
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
}

function fecharDialogo(d) {
  if (typeof d.close === "function") d.close();
  else d.removeAttribute("open");
}

function abrirTroca(f, origem) {
  if (estado.ocupado) return;
  esconderUrso();
  esconderAviso(document.getElementById("alerta-troca"));
  esconderAviso(document.getElementById("alerta-dialogo"));
  estado.pendente = { forma: f, origem: origem };
  document.getElementById("trocar-titulo").textContent = M.preencher(TM.confirmar, { n: f.preco, forma: f.nome });
  var confirmar = document.getElementById("btn-confirmar-troca");
  confirmar.hidden = false;
  abrirDialogo(document.getElementById("dialogo-trocar"));
  document.getElementById("btn-cancelar-troca").focus();
}

function definirTrocando(ligado) {
  estado.ocupado = ligado;
  var d = document.getElementById("dialogo-trocar");
  d.dataset.ocupado = ligado ? "sim" : "";
  var b = document.getElementById("btn-confirmar-troca");
  b.disabled = ligado;
  b.setAttribute("aria-busy", ligado ? "true" : "false");
  b.querySelector(".btn-rotulo").textContent = ligado ? TM.trocando : TM.trocar;
  document.getElementById("btn-cancelar-troca").disabled = ligado;
}

async function confirmarTroca() {
  if (estado.ocupado || !estado.pendente) return;
  var alerta = document.getElementById("alerta-dialogo");
  esconderAviso(alerta);
  if (semRedeAgora()) {
    mostrarAviso(alerta, "rede", TM.semRede);
    return;
  }
  var f = estado.pendente.forma;
  definirTrocando(true);
  var r = null;
  try {
    r = await NexusApi.trocarForma(f.key);
  } catch (erro) {
    r = null;
  }
  definirTrocando(false);
  if (r && r.sessaoEncerrada) return;
  var dados = r && r.ok ? lerDados(r.dados) : null;
  if (dados) {
    estado.pendente = null;
    fecharDialogo(document.getElementById("dialogo-trocar"));
    pintar(dados);
    /* Trocar não muda a forma em uso: o próximo passo é «Usar», com o foco nele. */
    var usar = document.querySelector('.forma[data-forma="' + f.key + '"] .btn-usar');
    focar(usar || document.getElementById("saldo"));
    comemorarTroca(dados, f.key);
    return;
  }
  mostrarAviso(alerta, r && r.semRede ? "rede" : "falha", r && r.semRede ? TM.semRede : TM.erroTrocar);
  if (r && r.semRede) return;
  var novos = await conferirDeNovo();
  if (!novos || !estado.pendente) return;
  var depois = formaDe(novos, f.key);
  var usarAgora = document.querySelector('.forma[data-forma="' + f.key + '"] .btn-usar');
  if (depois && depois.minha && usarAgora) {
    /* O servidor tinha gravado a troca: fecha a confirmação e leva ao «Usar». */
    estado.pendente = null;
    fecharDialogo(document.getElementById("dialogo-trocar"));
    focar(usarAgora);
    return;
  }
  var origem = document.querySelector('.forma[data-forma="' + f.key + '"] .btn-trocar');
  if (origem) estado.pendente.origem = origem;
}

/* ---------- Usar (passo 2) ---------- */
async function usar(f, b) {
  if (estado.ocupado) return;
  var alerta = document.getElementById("alerta-troca");
  esconderUrso();
  esconderAviso(alerta);
  if (semRedeAgora()) {
    mostrarAviso(alerta, "rede", TM.semRede);
    return;
  }
  estado.ocupado = true;
  b.disabled = true;
  b.setAttribute("aria-busy", "true");
  b.querySelector(".btn-rotulo").textContent = TM.usando;
  var r = null;
  try {
    r = await NexusApi.usarForma(f.key);
  } catch (erro) {
    r = null;
  }
  estado.ocupado = false;
  if (r && r.sessaoEncerrada) return;
  var dados = r && r.ok ? lerDados(r.dados) : null;
  if (dados) {
    pintar(dados);
    var marca = document.querySelector('.forma[data-forma="' + f.key + '"] .forma-estado');
    focar(marca || document.getElementById("saldo"));
    return;
  }
  b.disabled = false;
  b.setAttribute("aria-busy", "false");
  b.querySelector(".btn-rotulo").textContent = TM.usar;
  mostrarAviso(alerta, r && r.semRede ? "rede" : "falha", r && r.semRede ? TM.semRede : TM.erroTrocar);
  if (r && r.semRede) return;
  var novos = await conferirDeNovo();
  if (!novos) return;
  var linha = document.querySelector('.forma[data-forma="' + f.key + '"]');
  var alvo = linha && (linha.querySelector(".btn-usar") || linha.querySelector(".forma-estado"));
  if (alvo) focar(alvo);
}

function iniciar() {
  window.NEXUS_CENARIO = parametro("cenario");
  aplicarTextos();
  document.getElementById("voltar").href = "comunidades.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("btn-tentar").addEventListener("click", function () {
    if (document.getElementById("btn-tentar").getAttribute("aria-disabled") === "true") return;
    carregar();
  });
  var d = document.getElementById("dialogo-trocar");
  document.getElementById("btn-cancelar-troca").addEventListener("click", function () {
    if (estado.ocupado) return;
    fecharDialogo(d);
  });
  document.getElementById("btn-confirmar-troca").addEventListener("click", confirmarTroca);
  d.addEventListener("cancel", function (evento) {
    if (estado.ocupado) evento.preventDefault();
  });
  /* Esc durante o envio não fecha (o Chromium ignora o cancel com o foco preso). */
  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && estado.ocupado && d.open) {
      evento.preventDefault();
      evento.stopPropagation();
    }
  }, true);
  d.addEventListener("close", function () {
    var p = estado.pendente;
    estado.pendente = null;
    if (p && p.origem && p.origem.isConnected) focar(p.origem);
  });
  NexusAbas.iniciar("comunidade");
  carregar();
}

iniciar();
