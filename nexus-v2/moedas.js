/* Cantinho do urso (spec da Clara, 23/12; contrato no PR 98 do servidor). O
   endereço continua moedas.html.
   - GET /api/coins → { balance, in_use, shapes, items }. Sem items (servidor
     antigo, ou lista vazia): só o urso e as formas, sem erro.
   - «Experimentar» muda só a cena desta tela: não grava e não chama o servidor.
   - Trocar pede confirmação, com o foco em Cancelar, e só vale com a resposta do
     servidor. Depois a peça é colocada (ou a forma, usada) num segundo pedido.
   - Colocar e tirar é grátis. Lugar cheio: nada sai sozinho.
   - Sem internet: o último urso salvo, sem botões. O urso nunca aparece em erro.
   - Nada disto vai para o par, rival ou comunidade.
   O id vem do token. Os preços que valem são os do servidor. */

var M = window.NexusMoedas;
var TM = M.TEXTOS;
/* dono: o token de quando a tela abriu. Resposta que chega depois de sair ou de
   trocar de conta (outra aba) não deixa cópia no aparelho. */
var estado = { dados: null, abrindo: false, ocupado: false, pendente: null, prova: null, tudo: {}, dono: tokenAgora() };
var LUGARES = { cabeca: 1, pescoco: 1, chao: 2 };
var LINHAS_ANTES_DO_VER_TUDO = 4;
var GRUPOS = [["grupo-urso", "lista-urso"], ["grupo-chao", "lista-chao"], ["grupo-formas", "formas"]];

var DESENHO_FALHA = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01";
var DESENHO_REDE = "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18";

function tokenAgora() {
  try {
    return localStorage.getItem("nexus_v2_token") || "";
  } catch (erro) {
    return "";
  }
}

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
  if (qual !== "moedas") document.getElementById("cena").hidden = true;
}

function focar(el) {
  NexusAbas.focar(el);
}

/* ---------- O que veio do servidor ---------- */
function inteiro(valor) {
  var n = Number(valor);
  return isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/* Só o que o site conhece, na ordem do servidor. */
function lerLista(brutos, conhecidos, tipo) {
  var lidos = [];
  (Array.isArray(brutos) ? brutos : []).forEach(function (s) {
    var c = s && M.achar(conhecidos, s.key);
    if (!c || M.achar(lidos, c.key)) return;
    lidos.push({
      tipo: tipo, key: c.key, nome: c.nome, lugar: c.lugar || "",
      por: c.por || "pela forma " + c.nome,
      naFrase: tipo === "item" ? c.nome.toLowerCase() : "forma " + c.nome,
      preco: inteiro(s.price), minha: s.owned === true || c.key === "padrao",
      emUso: s.in_use === true, falta: inteiro(s.missing)
    });
  });
  return lidos;
}

function lerDados(bruto) {
  if (!bruto || typeof bruto !== "object") return null;
  var saldo = Number(bruto.balance);
  var formas = lerLista(bruto.shapes, M.FORMAS, "forma");
  if (!isFinite(saldo) || saldo < 0 || !formas.length) return null;
  return {
    saldo: Math.floor(saldo), formas: formas, itens: lerLista(bruto.items, M.ITENS, "item"),
    formaEmUso: typeof bruto.in_use === "string" ? bruto.in_use : "padrao"
  };
}

function acharNos(dados, p) {
  return dados ? M.achar(p.tipo === "item" ? dados.itens : dados.formas, p.key) : null;
}

function emUso(dados) {
  return dados.itens.filter(function (i) { return i.emUso; }).map(function (i) { return i.key; });
}

/* ---------- A cena ---------- */
/* O urso é enfeite: se faltar ou falhar, a lista e as trocas seguem sem ele. */
function doUrso(nome, a, b) {
  try {
    return window.NexusUrso && NexusUrso[nome] ? NexusUrso[nome](a, b) : null;
  } catch (erro) {
    return null;
  }
}

/* A peça em prova entra no lugar dela; se está cheio, no lugar da última. */
function comProva(lista) {
  var p = estado.prova;
  if (!p || p.tipo !== "item" || lista.indexOf(p.key) !== -1) return lista;
  var doLugar = lista.filter(function (k) { return M.achar(M.ITENS, k).lugar === p.lugar; });
  var sai = doLugar.length >= LUGARES[p.lugar] ? doLugar[doLugar.length - 1] : "";
  return lista.filter(function (k) { return k !== sai; }).concat(p.key);
}

function nomeDaCena(lista) {
  var nomes = M.nomesDosItens(lista);
  return nomes.length ? "Urso com " + M.juntar(nomes) + "." : "Urso.";
}

function pintarCena(lista) {
  var cena = document.getElementById("cena");
  var urso = document.getElementById("urso-moedas");
  cena.hidden = true;
  if (!doUrso("colocar", urso, "contente") || !doUrso("vestir", urso, lista)) return;
  var lados = { "cena-esquerda": "vaso", "cena-direita": "caneca" };
  Object.keys(lados).forEach(function (id) {
    var peca = lista.indexOf(lados[id]) !== -1 ? doUrso("desenharPeca", lados[id]) : null;
    var lado = document.getElementById(id);
    lado.hidden = !peca;
    lado.replaceChildren.apply(lado, peca ? [peca] : []);
  });
  cena.setAttribute("aria-label", nomeDaCena(lista));
  urso.hidden = false;
  cena.hidden = false;
}

/* Troca confirmada: o urso contente dá um pulinho. Se falhar, a troca segue igual. */
function comemorarTroca() {
  if (document.getElementById("cena").hidden) return;
  var caixa = document.getElementById("urso-moedas");
  /* Cada troca é um pulo. */
  caixa.removeAttribute("data-mexeu");
  doUrso("mexer", caixa);
}

/* ---------- As linhas ---------- */
function quadrados(key, quantos) {
  var caixa = document.createElement("span");
  caixa.className = "amostra";
  caixa.setAttribute("data-amostra", key);
  caixa.setAttribute("aria-hidden", "true");
  for (var i = 0; i < quantos; i++) caixa.appendChild(document.createElement("i"));
  return caixa;
}

function miniatura(p) {
  if (p.tipo === "forma") return quadrados(p.key, 1);
  var caixa = document.createElement("span");
  caixa.className = "peca";
  caixa.setAttribute("aria-hidden", "true");
  var desenho = doUrso("desenharPeca", p.key);
  if (desenho) caixa.appendChild(desenho);
  return caixa;
}

function botao(texto, p, classe, aoTocar) {
  var b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-secundario " + classe;
  var rotulo = document.createElement("span");
  rotulo.className = "btn-rotulo";
  rotulo.textContent = texto;
  b.appendChild(rotulo);
  b.setAttribute("aria-busy", "false");
  b.setAttribute("aria-label", texto + " " + p.naFrase);
  b.addEventListener("click", function () { aoTocar(p, b); });
  return b;
}

function acaoDaLinha(p) {
  if (!p.minha) return botao(TM.experimentar, p, "btn-experimentar", experimentar);
  if (p.tipo === "item") return p.emUso ? botao(TM.tirar, p, "btn-tirar", mudar) : botao(TM.colocar, p, "btn-colocar", mudar);
  if (!p.emUso) return botao(TM.usar, p, "btn-usar", mudar);
  var marca = document.createElement("span");
  marca.className = "forma-estado";
  marca.textContent = TM.emUso;
  return marca;
}

function linha(p) {
  var li = document.createElement("li");
  li.className = "forma";
  li.dataset[p.tipo] = p.key;
  li.appendChild(miniatura(p));
  var textos = document.createElement("span");
  textos.className = "forma-textos";
  var nome = document.createElement("span");
  nome.className = "forma-nome";
  nome.textContent = p.nome;
  textos.appendChild(nome);
  /* O preço some do que já é da pessoa: não há mais o que pagar. */
  if (!p.minha || p.key === "padrao") {
    var preco = document.createElement("span");
    preco.className = "forma-preco";
    preco.textContent = p.key === "padrao" ? TM.gratis : M.textoPreco(p.preco);
    textos.appendChild(preco);
  }
  li.appendChild(textos);
  li.appendChild(acaoDaLinha(p));
  return li;
}

function acaoDe(p) {
  return document.querySelector('.forma[data-' + p.tipo + '="' + p.key + '"] :is(button, .forma-estado)');
}

/* Acima de 4, «Ver tudo (6)». Se o que está em uso ficaria escondido, já abre. */
function pintarGrupo(grupo, idLista, coisas) {
  document.getElementById(grupo).hidden = !coisas.length;
  var ul = document.getElementById(idLista);
  var cabem = LINHAS_ANTES_DO_VER_TUDO;
  if (coisas.slice(cabem).some(function (p) { return p.emUso; })) estado.tudo[grupo] = true;
  var mostra = estado.tudo[grupo] ? coisas : coisas.slice(0, cabem);
  ul.replaceChildren.apply(ul, mostra.map(linha));
  var antigo = ul.parentNode.querySelector(".btn-ver-tudo");
  if (antigo) antigo.remove();
  if (mostra.length === coisas.length) return;
  var b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-secundario btn-ver-tudo";
  b.textContent = M.preencher(TM.verTudo, { n: coisas.length });
  b.addEventListener("click", function () {
    if (estado.ocupado) return;
    estado.tudo[grupo] = true;
    pintarGrupo(grupo, idLista, coisas);
    var primeira = acaoDe(coisas[cabem]);
    if (primeira) primeira.focus();
  });
  ul.parentNode.appendChild(b);
}

function pintar(dados) {
  estado.dados = dados;
  var nadaSeu = !dados.itens.concat(dados.formas).some(function (p) { return p.minha && p.key !== "padrao"; });
  document.getElementById("saldo").textContent = dados.saldo === 0 && nadaSeu ? TM.vazio : M.textoSaldo(dados.saldo);
  var partes = [
    dados.itens.filter(function (i) { return i.lugar !== "chao"; }),
    dados.itens.filter(function (i) { return i.lugar === "chao"; }),
    dados.formas
  ];
  GRUPOS.forEach(function (g, i) { pintarGrupo(g[0], g[1], partes[i]); });
  pintarProva();
  /* A cópia deste aparelho: a forma da trilha e o que está em uso no Cantinho. */
  if (!estado.dono || tokenAgora() !== estado.dono) return;
  if (window.NexusForma) NexusForma.guardar(dados.formaEmUso);
  doUrso("guardarCantinho", emUso(dados), estado.dono);
}

/* ---------- Experimentar: só nesta tela ---------- */
function pintarProva() {
  var p = estado.prova && acharNos(estado.dados, estado.prova);
  if (!p || p.minha) p = null;
  estado.prova = p;
  pintarCena(comProva(emUso(estado.dados)));
  var barra = document.getElementById("prova");
  barra.hidden = !p;
  if (!p) return;
  var amostra = document.getElementById("prova-amostra");
  amostra.replaceChildren.apply(amostra, p.tipo === "forma" ? [quadrados(p.key, 5)] : []);
  document.getElementById("prova-texto").textContent = M.preencher(TM.provando, { item: p.naFrase });
  /* Sem saldo: texto, nunca botão apagado. */
  var falta = document.getElementById("prova-falta");
  falta.hidden = p.falta === 0;
  falta.textContent = p.falta ? M.textoFalta(p.falta) : "";
  var trocar = document.getElementById("btn-prova-trocar");
  trocar.hidden = p.falta > 0;
  trocar.textContent = M.plural(p.preco, "trocarPorUma", "trocarPor");
}

function experimentar(p) {
  if (estado.ocupado) return;
  esconderAviso(document.getElementById("alerta-troca"));
  estado.prova = p;
  pintarProva();
  var barra = document.getElementById("prova");
  var cena = document.getElementById("cena");
  (cena.hidden || p.tipo === "forma" ? barra : cena).scrollIntoView({ block: "start" });
  focar(barra);
  dizer(p.tipo === "item" ? document.getElementById("cena").getAttribute("aria-label") : "");
}

function pararProva() {
  var p = estado.prova;
  if (estado.ocupado || !p) return;
  estado.prova = null;
  pintarProva();
  var origem = acaoDe(p);
  if (origem) origem.focus();
}

/* A cena mudou: o leitor de tela ouve o que o urso tem agora. */
function dizer(texto) {
  document.getElementById("cena-aviso").textContent = texto || "";
}

/* ---------- Abrir ---------- */
function ocuparTentativa(ligado) {
  var b = document.getElementById("btn-tentar");
  b.setAttribute("aria-disabled", ligado ? "true" : "false");
  b.setAttribute("aria-busy", ligado ? "true" : "false");
}

/* 503 do próprio Cantinho (falta a migração); o 503 da sessão é outra coisa. */
function indisponivel(r) {
  var code = r && r.status === 503 && r.dados ? r.dados.code : "";
  return code === "items_unavailable" || code === "coins_unavailable";
}

function abrirSemRede() {
  mostrarAviso(document.getElementById("alerta-abrir"), "rede", TM.semRede);
  mostrarVista("erro");
  var salvo = doUrso("cantinhoGuardado");
  if (salvo) pintarCena(salvo);
}

async function carregar() {
  if (estado.abrindo) return;
  estado.abrindo = true;
  ocuparTentativa(true);
  mostrarVista("carregando");
  var alerta = document.getElementById("alerta-abrir");
  try {
    if (semRedeAgora()) return abrirSemRede();
    var r = await NexusApi.moedas();
    if (r.sessaoEncerrada) return;
    if (r.semRede) return abrirSemRede();
    var dados = r.ok ? lerDados(r.dados) : null;
    if (!dados) {
      mostrarAviso(alerta, "falha", indisponivel(r) ? TM.indisponivel : TM.erroAbrir);
      mostrarVista("erro");
      return;
    }
    mostrarVista("moedas");
    pintar(dados);
    focar(document.getElementById("titulo"));
  } catch (erro) {
    mostrarAviso(alerta, "falha", TM.erroAbrir);
    mostrarVista("erro");
  } finally {
    estado.abrindo = false;
    ocuparTentativa(false);
  }
}

/* Depois de um erro, o saldo e as listas vêm de novo do servidor (Argos, #114): a
   resposta pode ter se perdido depois de o servidor gravar. Em silêncio; se
   falhar, fica o que estava. */
async function conferirDeNovo() {
  var r = await pedir(function () { return NexusApi.moedas(); });
  var dados = r && r.ok ? lerDados(r.dados) : null;
  if (dados) pintar(dados);
  return dados;
}

async function pedir(fazer) {
  try {
    return await fazer();
  } catch (erro) {
    return null;
  }
}

function textoDoErro(r, p) {
  if (r && r.semRede) return TM.semRede;
  if (indisponivel(r)) return TM.indisponivel;
  if (r && r.status === 409 && r.dados && r.dados.code === "place_full") return p.lugar === "chao" ? TM.chaoCheio : TM.lugarCheio;
  return TM.erroTrocar;
}

function avisar(tipo, texto) {
  var alerta = document.getElementById("alerta-troca");
  mostrarAviso(alerta, tipo, texto);
  alerta.scrollIntoView({ block: "nearest" });
}

/* Coloca, tira ou usa: um pedido só. */
function pedirMudanca(p, ligar) {
  return pedir(function () { return p.tipo === "item" ? NexusApi.usarItem(p.key, ligar) : NexusApi.usarForma(p.key); });
}

/* ---------- Trocar, com confirmação ---------- */
function abrirDialogo(d) {
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
}

function fecharDialogo(d) {
  if (typeof d.close === "function") d.close();
  else d.removeAttribute("open");
}

function abrirTroca() {
  var p = estado.prova;
  if (estado.ocupado || !p || p.falta > 0) return;
  esconderAviso(document.getElementById("alerta-troca"));
  esconderAviso(document.getElementById("alerta-dialogo"));
  estado.pendente = p;
  document.getElementById("trocar-titulo").textContent = M.preencher(p.preco === 1 ? TM.confirmarUma : TM.confirmar, { n: p.preco, por: p.por });
  abrirDialogo(document.getElementById("dialogo-trocar"));
  document.getElementById("btn-cancelar-troca").focus();
}

function definirTrocando(ligado) {
  estado.ocupado = ligado;
  var b = document.getElementById("btn-confirmar-troca");
  b.disabled = ligado;
  b.setAttribute("aria-busy", ligado ? "true" : "false");
  b.querySelector(".btn-rotulo").textContent = ligado ? TM.trocando : TM.trocar;
  document.getElementById("btn-cancelar-troca").disabled = ligado;
}

/* A troca valeu: fecha a confirmação e leva o foco para a linha da peça. */
function fecharTroca(p) {
  estado.pendente = null;
  fecharDialogo(document.getElementById("dialogo-trocar"));
  focar(acaoDe(p) || document.getElementById("saldo"));
}

async function confirmarTroca() {
  if (estado.ocupado || !estado.pendente) return;
  var alerta = document.getElementById("alerta-dialogo");
  esconderAviso(alerta);
  if (semRedeAgora()) {
    mostrarAviso(alerta, "rede", TM.semRede);
    return;
  }
  var p = estado.pendente;
  definirTrocando(true);
  var r = await pedir(function () { return p.tipo === "item" ? NexusApi.trocarItem(p.key) : NexusApi.trocarForma(p.key); });
  if (r && r.sessaoEncerrada) return;
  var dados = r && r.ok ? lerDados(r.dados) : null;
  var minha = acharNos(dados, p);
  if (!minha || !minha.minha) {
    mostrarAviso(alerta, r && r.semRede ? "rede" : "falha", textoDoErro(r, p));
    var novos = r && r.semRede ? null : await conferirDeNovo();
    definirTrocando(false);
    var depois = acharNos(novos, p);
    if (depois && depois.minha) {
      /* O servidor tinha gravado a troca: falta só colocar. */
      fecharTroca(p);
      if (!depois.emUso) avisar("falha", TM.trocadoSemColocar);
    }
    return;
  }
  /* Trocado. Agora coloca (ou usa), se couber: é outro pedido, grátis. */
  var u = await pedirMudanca(p, true);
  if (u && u.sessaoEncerrada) return;
  var prontos = u && u.ok ? lerDados(u.dados) : null;
  estado.prova = null;
  pintar(prontos || dados);
  definirTrocando(false);
  fecharTroca(p);
  if (!prontos) avisar("falha", u && u.status === 409 ? textoDoErro(u, p) : TM.trocadoSemColocar);
  dizer(p.tipo === "item" ? document.getElementById("cena").getAttribute("aria-label") : "");
  comemorarTroca();
}

/* ---------- Colocar, tirar e usar: grátis ---------- */
async function mudar(p, b) {
  if (estado.ocupado) return;
  esconderAviso(document.getElementById("alerta-troca"));
  if (estado.prova) {
    estado.prova = null;
    pintarProva();
  }
  if (semRedeAgora()) return avisar("rede", TM.semRede);
  estado.ocupado = true;
  var rotulo = b.querySelector(".btn-rotulo");
  var antes = rotulo.textContent;
  b.disabled = true;
  b.setAttribute("aria-busy", "true");
  rotulo.textContent = TM.usando;
  var r = await pedirMudanca(p, !p.emUso);
  if (r && r.sessaoEncerrada) return;
  var dados = r && r.ok ? lerDados(r.dados) : null;
  if (dados) pintar(dados);
  else {
    avisar(r && r.semRede ? "rede" : "falha", textoDoErro(r, p));
    if (!(r && r.semRede)) await conferirDeNovo();
    b.disabled = false;
    b.setAttribute("aria-busy", "false");
    rotulo.textContent = antes;
  }
  estado.ocupado = false;
  focar(acaoDe(p) || document.getElementById("saldo"));
  if (dados && p.tipo === "item") dizer(document.getElementById("cena").getAttribute("aria-label"));
}

function iniciar() {
  window.NEXUS_CENARIO = parametro("cenario");
  aplicarTextos();
  document.getElementById("voltar").href = "comunidades.html" + NexusAbas.busca(["tema", "cenario", "rede"]);
  document.getElementById("btn-tentar").addEventListener("click", function () {
    if (document.getElementById("btn-tentar").getAttribute("aria-disabled") === "true") return;
    carregar();
  });
  document.getElementById("btn-prova-trocar").addEventListener("click", abrirTroca);
  document.getElementById("btn-prova-parar").addEventListener("click", pararProva);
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
    var desistiu = !!estado.pendente;
    estado.pendente = null;
    if (!desistiu) return;
    var trocar = document.getElementById("btn-prova-trocar");
    focar(trocar.hidden || document.getElementById("prova").hidden ? document.getElementById("titulo") : trocar);
  });
  NexusAbas.iniciar("comunidade");
  carregar();
}

iniciar();
