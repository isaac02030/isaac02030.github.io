/* Grande Irmão do Duo (spec da Clara, visual/spec-grande-irmao-duo.md; frases
   do bloco A aprovadas pelo Isaac em 07/12; rotas do PR 75 do servidor).
   - Só abre no Duo com par ativo. Rival, Solo, quem saiu ou quem não é da
     missão: a frase «sem par» e o caminho de volta.
   - Aceite só na primeira vez: caixa desmarcada; «Continuar» só manda
     { consent: true } com a caixa marcada.
   - Perguntar: o aviso fica sempre acima do campo; «Enviar para os dois» é a
     única luz; o contador vem do servidor (uses_left), cada um vê o seu.
   - Crise (crisis: true): o campo esvazia, a pergunta some da tela, nada vai
     às notas e só quem perguntou vê a linha de crise e «Ver ajuda».
   - Sem internet, erro ou resposta reserva: nada entra nas notas.
   - Erros do servidor: a frase do servidor, como vem (o site não cria outra).
   - Nada da pergunta, da resposta ou das notas fica neste aparelho. O campo
     não guarda rascunho (só a memória da página, enquanto ela está aberta).
   - Parar de usar (beta-4, visual/beta-4/botao-desistir-gi-duo.md): o botão
     só existe com o aceite feito; a confirmação é tela própria; só com
     «Apagar e parar» vai o DELETE do aceite. Erro (rede ou servidor): fica
     na confirmação com a frase aprovada e, se o servidor mandou uma frase
     própria (503, 400), ela embaixo, como vem; nunca finge que apagou.
   - Texto sempre por textContent. */

var G = window.NexusGiDuo;
var T = G.TEXTOS;
var X = window.NexusChat;
var TX = X.TEXTOS;
var A = window.NexusAssistente;

/* Já existem no app (missao.js e o Hoje): não são frases novas. */
var TEXTO_SEM_REDE_ABRIR = "Sem internet. Assim que a conexão voltar, tente de novo.";
var TEXTO_ERRO_ABRIR = "Não foi possível abrir a missão. Tente de novo.";

var missaoId = null;
var nomePar = "";
var ciclo = 0;
var abrindo = false;
var enviando = false;
var aceitando = false;
var carregandoMais = false;
var apagando = false;
var proximaPagina = null;
var notasVistas = {};
var restam = null;

function hostDeDesenvolvimento() {
  var host = location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

function parametro(nome) {
  try {
    return new URLSearchParams(location.search).get(nome) || "";
  } catch (erro) {
    return "";
  }
}

/* ?rede=off é atalho de teste: só vale em localhost, 127.0.0.1 ou [::1]. */
function semRedeAgora() {
  var rede = hostDeDesenvolvimento() ? parametro("rede") : "";
  return rede === "off" || navigator.onLine === false;
}

function busca() {
  return NexusAbas.busca(["tema", "cenario", "rede"]);
}

function el(id) {
  return document.getElementById(id);
}

function mostrarVista(qual) {
  ["carregando", "erro", "sem-par", "gi", "desistir"].forEach(function (nome) {
    el("vista-" + nome).hidden = nome !== qual;
  });
  el("link-notas").hidden = qual !== "gi";
  /* A confirmação tem o seu próprio «Voltar» e título. */
  el("topo-gi").hidden = qual === "desistir";
  /* A faixa tem um «Voltar» só: na confirmação, ele volta para a conversa. */
  el("voltar").hidden = qual === "desistir";
  el("btn-desistir-voltar").hidden = qual !== "desistir";
}

function avisar(caixa, texto) {
  var alvo = el(caixa);
  if (!alvo) return;
  alvo.replaceChildren();
  if (!texto) {
    alvo.hidden = true;
    return;
  }
  var p = document.createElement("p");
  p.textContent = texto;
  alvo.appendChild(p);
  alvo.hidden = false;
}

/* A frase que o servidor mandou (error, ou message no 500 da pergunta). */
function fraseDoServidor(resultado) {
  var dados = resultado && resultado.dados;
  if (dados && typeof dados.message === "string" && dados.message && dados.error === "assistant_failed") return dados.message;
  if (resultado && typeof resultado.erro === "string" && resultado.erro && resultado.erro !== "assistant_failed") return resultado.erro;
  if (dados && typeof dados.message === "string" && dados.message) return dados.message;
  return "";
}

function codigoDe(resultado) {
  return resultado && resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
}

/* ---------- Abrir ---------- */
function abrirErro(texto) {
  mostrarVista("erro");
  avisar("alerta-abrir", texto);
  var botao = el("btn-tentar");
  botao.setAttribute("aria-busy", "false");
  botao.disabled = false;
  NexusAbas.focar(el("titulo"));
}

/* Sem Duo ativo: a frase do servidor (Rival ou Duo inativo) ou a aprovada. */
function abrirSemPar(texto) {
  mostrarVista("sem-par");
  el("texto-sem-par").textContent = texto || T.semPar;
  NexusAbas.focar(el("titulo"));
}

async function carregar() {
  if (abrindo) return;
  var meu = ++ciclo;
  abrindo = true;
  var botao = el("btn-tentar");
  botao.setAttribute("aria-busy", "true");
  botao.disabled = true;
  function parar() {
    if (meu === ciclo) abrindo = false;
  }
  if (!missaoId) {
    parar();
    return abrirSemPar(T.semPar);
  }
  if (semRedeAgora()) {
    parar();
    return abrirErro(TEXTO_SEM_REDE_ABRIR);
  }
  mostrarVista("carregando");

  var missaoRes = await NexusApi.obterMissao(missaoId);
  if (meu !== ciclo) return;
  if (missaoRes.sessaoEncerrada) return parar();
  if (!missaoRes.ok) {
    parar();
    if (missaoRes.semRede) return abrirErro(TEXTO_SEM_REDE_ABRIR);
    if (missaoRes.status === 403 || missaoRes.status === 404) return abrirSemPar(T.semPar);
    return abrirErro(TEXTO_ERRO_ABRIR);
  }
  var missao = missaoRes.dados || {};
  if (G.rivalAtivo(missao)) {
    parar();
    return abrirSemPar(T.rival);
  }
  if (!G.duoAtivo(missao)) {
    parar();
    return abrirSemPar(T.semPar);
  }
  nomePar = X.nomeDoOutro(missao);

  var estado = await NexusApi.estadoGiDuo(missaoId);
  if (meu !== ciclo) return;
  parar();
  if (estado.sessaoEncerrada) return;
  if (!estado.ok) {
    if (estado.semRede) return abrirErro(TEXTO_SEM_REDE_ABRIR);
    if (estado.status === 404) return abrirSemPar(T.semPar);
    if (estado.status === 409) return abrirSemPar(fraseDoServidor(estado));
    return abrirErro(fraseDoServidor(estado) || TEXTO_ERRO_ABRIR);
  }
  var dados = estado.dados || {};
  pintarTextosComNome();
  mostrarVista("gi");
  var aceitou = !!(dados.consent && dados.consent.choice === "yes");
  avisarDesistiu("");
  pintarContador(dados.uses_left);
  if (aceitou) mostrarPerguntar();
  else mostrarAceite("");
  NexusAbas.focar(el("titulo"));
  carregarNotas(false);
}

function pintarTextosComNome() {
  el("aceite-texto").textContent = G.comNome(T.aceiteTexto, nomePar);
  el("aceite-rotulo").textContent = G.comNome(T.aceiteCaixa, nomePar);
  el("aviso-dupla").textContent = G.comNome(T.aviso, nomePar);
  el("notas-aviso").textContent = G.comNome(T.aviso, nomePar);
  el("desistir-texto").textContent = G.comNome(T.desistirTexto, nomePar);
}

/* ---------- Aceite ---------- */
function mostrarAceite(fraseDoServidorAgora) {
  el("perguntar").hidden = true;
  /* Sem aceite, o botão de parar não existe. */
  el("bloco-desistir").hidden = true;
  var form = el("form-aceite");
  form.hidden = false;
  var caixa = el("aceite-caixa");
  caixa.checked = false;
  atualizarContinuar();
  avisar("alerta-aceite", fraseDoServidorAgora || "");
}

function atualizarContinuar() {
  var marcado = el("aceite-caixa").checked;
  el("btn-continuar").setAttribute("aria-disabled", marcado && !aceitando ? "false" : "true");
}

async function aceitar(evento) {
  evento.preventDefault();
  var caixa = el("aceite-caixa");
  /* Ação afirmativa: sem a caixa marcada, nada é enviado. */
  if (aceitando || !caixa.checked) {
    caixa.focus();
    return;
  }
  if (semRedeAgora()) {
    avisar("alerta-aceite", TEXTO_SEM_REDE_ABRIR);
    return;
  }
  aceitando = true;
  var botao = el("btn-continuar");
  botao.setAttribute("aria-busy", "true");
  botao.disabled = true;
  atualizarContinuar();
  var r;
  try {
    r = await NexusApi.aceitarGiDuo(missaoId);
  } finally {
    aceitando = false;
    botao.setAttribute("aria-busy", "false");
    botao.disabled = false;
    atualizarContinuar();
  }
  if (r.sessaoEncerrada) return;
  if (r.ok && r.dados && r.dados.consent && r.dados.consent.choice === "yes") {
    avisar("alerta-aceite", "");
    avisarDesistiu("");
    el("form-aceite").hidden = true;
    mostrarPerguntar();
    el("campo-pergunta").focus();
    return;
  }
  if (r.semRede) return avisar("alerta-aceite", TEXTO_SEM_REDE_ABRIR);
  if (r.status === 404) return abrirSemPar(T.semPar);
  if (r.status === 409) return abrirSemPar(fraseDoServidor(r));
  avisar("alerta-aceite", fraseDoServidor(r) || A.TEXTOS.semResposta);
}

/* ---------- Perguntar ---------- */
function mostrarPerguntar() {
  el("form-aceite").hidden = true;
  el("perguntar").hidden = false;
  el("bloco-desistir").hidden = false;
  /* As 4 de hoje já acabaram: o campo não volta (fica a frase do limite). */
  el("form-pergunta").hidden = restam === 0;
  el("ajuda-gi").hidden = true;
  el("perguntar").classList.remove("crise");
  el("aviso-dupla").hidden = false;
  el("aviso-ia").hidden = false;
}

/* Contador do servidor: «Restam {n}», «Resta 1» ou «acabaram» (frases do Hoje). */
function pintarContador(valor) {
  if (typeof valor !== "number" || !isFinite(valor)) return;
  restam = Math.max(0, Math.min(A.LIMITE, Math.floor(valor)));
  if (A.anotarRestantes) A.anotarRestantes(restam);
  var limite = el("limite-gi");
  var aviso = el("aviso-gi");
  var acabou = restam <= 0;
  limite.hidden = acabou;
  limite.textContent = acabou ? "" : A.textoDoLimite(A.LIMITE - restam);
  aviso.hidden = !acabou;
  aviso.textContent = acabou ? A.TEXTOS.acabou : "";
  if (acabou) el("form-pergunta").hidden = true;
}

function mostrarTroca(pergunta) {
  el("feita-gi").textContent = pergunta || "";
  el("troca-gi").hidden = !pergunta;
}

function definirEnviando(ligar) {
  var botao = el("btn-enviar");
  var campo = el("campo-pergunta");
  botao.disabled = ligar;
  botao.setAttribute("aria-busy", ligar ? "true" : "false");
  campo.readOnly = ligar;
}

/* Denúncia (E2): só em resposta de verdade da IA (source "ai"). */
function esconderDenuncia() {
  var lugar = el("denunciar-gi");
  lugar.replaceChildren();
  lugar.hidden = true;
}

function mostrarDenuncia(texto) {
  var lugar = el("denunciar-gi");
  if (!window.NexusDenunciaIa) return;
  lugar.replaceChildren(NexusDenunciaIa.botao(texto, "resposta-gi"));
  lugar.hidden = false;
}

function mostrarCrise(dados) {
  var campo = el("campo-pergunta");
  campo.value = "";
  mostrarTroca("");
  avisar("alerta-pergunta", "");
  esconderDenuncia();
  var texto = dados && typeof dados.message === "string" && dados.message ? dados.message : A.TEXTO_CRISE;
  el("resposta-gi").textContent = texto;
  el("form-pergunta").hidden = true;
  el("limite-gi").hidden = true;
  var aviso = el("aviso-gi");
  aviso.hidden = true;
  aviso.textContent = "";
  el("perguntar").classList.add("crise");
  /* Crise (revisão da Clara de 11/12): o aviso dos dois e a linha de IA saem;
     ficam só a linha de crise e «Ver ajuda» (nada foi para a dupla). */
  el("aviso-dupla").hidden = true;
  el("aviso-ia").hidden = true;
  var ajuda = el("ajuda-gi");
  ajuda.setAttribute("href", "crise.html" + NexusAbas.comTipoDeCrise(NexusAbas.busca(["tema"]), dados));
  ajuda.hidden = false;
  ajuda.focus();
}

async function enviar(evento) {
  evento.preventDefault();
  if (enviando || !missaoId) return;
  var campo = el("campo-pergunta");
  var texto = campo.value.trim();
  if (!texto) {
    campo.focus();
    return;
  }
  avisar("alerta-pergunta", "");
  if (semRedeAgora()) {
    avisar("alerta-pergunta", A.TEXTOS.semRede);
    return;
  }
  enviando = true;
  definirEnviando(true);
  el("ajuda-gi").hidden = true;
  el("nao-gravou-gi").hidden = true;
  el("nao-gravou-gi").textContent = "";
  esconderDenuncia();
  mostrarTroca(texto);
  var resposta = el("resposta-gi");
  resposta.textContent = A.TEXTOS.respondendo;
  var r;
  try {
    r = await NexusApi.perguntarGiDuo(missaoId, texto);
  } catch (erro) {
    r = { ok: false, status: 0, erro: "", dados: {} };
  } finally {
    enviando = false;
    definirEnviando(false);
  }
  tratarResposta(r, texto);
}

function falhou(texto) {
  /* A pergunta volta ao campo (só na página) e nada entra nas notas. */
  mostrarTroca("");
  el("resposta-gi").textContent = "";
  esconderDenuncia();
  avisar("alerta-pergunta", texto);
}

function tratarResposta(r, texto) {
  var resposta = el("resposta-gi");
  var campo = el("campo-pergunta");
  if (r.sessaoEncerrada) return;
  var dados = r.dados || {};
  if (r.ok && dados.crisis === true) return mostrarCrise(dados);
  if (!r.ok) {
    if (r.semRede) return falhou(A.TEXTOS.semRede);
    var codigo = codigoDe(r);
    if (r.status === 403 && codigo === "duo_consent_required") {
      mostrarTroca("");
      resposta.textContent = "";
      return mostrarAceite(fraseDoServidor(r));
    }
    if (r.status === 404) return abrirSemPar(T.semPar);
    if (r.status === 409) return abrirSemPar(fraseDoServidor(r));
    return falhou(fraseDoServidor(r) || A.TEXTOS.semResposta);
  }
  pintarContador(dados.uses_left);
  if (dados.source === "fallback") {
    if (dados.fallback_reason === "daily_limit") {
      campo.value = "";
      mostrarTroca("");
      resposta.textContent = "";
      return pintarContador(0);
    }
    /* Sem chave: o texto fixo do servidor não é resposta (como no Hoje). */
    if (dados.fallback_reason === "missing_api_key") return falhou(A.TEXTOS.semResposta);
    /* Resposta reserva (não é IA): só na tela de quem perguntou, nunca nas notas. */
    campo.value = "";
    resposta.textContent = typeof dados.answer === "string" && dados.answer ? dados.answer : A.TEXTOS.semResposta;
    return;
  }
  /* No Duo ninguém é levado a escrever a descrição: ela não vai à IA daqui. */
  if (dados.needs_context === true) return falhou(A.TEXTOS.semResposta);
  var textoResposta = typeof dados.answer === "string" && dados.answer ? dados.answer : "";
  if (!textoResposta) return falhou(A.TEXTOS.semResposta);
  campo.value = "";
  resposta.textContent = textoResposta;
  if (dados.source === "ai") mostrarDenuncia(textoResposta);
  if (dados.saved === true && dados.note) {
    acrescentarNoTopo(dados.note);
    return;
  }
  /* A nota não foi gravada (duo_note_save_failed, PR 75): a resposta fica só
     na tela de quem perguntou e, abaixo dela, a frase aprovada em 11/12 (no
     lugar da genérica do servidor). Dá para perguntar de novo. */
  if (dados.code === "duo_note_save_failed") {
    var naoGravou = el("nao-gravou-gi");
    naoGravou.textContent = T.naoGravou;
    naoGravou.hidden = false;
    return;
  }
  /* O Duo acabou durante a resposta (saiu, bloqueou ou a missão chegou ao
     fim pelo ends_at): nada foi gravado; a frase do servidor. */
  if (dados.code === "duo_inactive") {
    el("form-pergunta").hidden = true;
    el("limite-gi").hidden = true;
    var aviso = el("aviso-gi");
    aviso.textContent = typeof dados.message === "string" && dados.message ? dados.message : T.semPar;
    aviso.hidden = false;
  }
}

/* ---------- Parar de usar (beta-4) ---------- */
function avisarDesistiu(texto) {
  var aviso = el("desistiu-ok");
  aviso.textContent = texto || "";
  aviso.hidden = !texto;
}

function abrirDesistir() {
  if (!missaoId) return;
  avisar("alerta-desistir", "");
  mostrarVista("desistir");
  window.scrollTo(0, 0);
  /* O foco vai ao título; o principal é «Manter como está». */
  NexusAbas.focar(el("desistir-titulo"));
}

function voltarDoDesistir() {
  if (apagando) return;
  avisar("alerta-desistir", "");
  mostrarVista("gi");
  el("btn-desistir").focus();
}

/* A frase aprovada e, se o servidor mandou uma, a dele embaixo, como vem. */
function desistirFalhou(fraseServidor) {
  var caixa = el("alerta-desistir");
  caixa.replaceChildren();
  var linhas = [T.desistirErro];
  if (fraseServidor && fraseServidor !== T.desistirErro) linhas.push(fraseServidor);
  linhas.forEach(function (texto) {
    var p = document.createElement("p");
    p.textContent = texto;
    caixa.appendChild(p);
  });
  caixa.hidden = false;
}

async function apagarEParar() {
  if (apagando || !missaoId) return;
  avisar("alerta-desistir", "");
  /* Sem internet: nada é enviado, nada é apagado. */
  if (semRedeAgora()) return desistirFalhou("");
  apagando = true;
  var botao = el("btn-apagar");
  botao.disabled = true;
  botao.setAttribute("aria-busy", "true");
  var r;
  try {
    r = await NexusApi.retirarGiDuo(missaoId);
  } catch (erro) {
    r = { ok: false, status: 0, erro: "", dados: {} };
  } finally {
    apagando = false;
    botao.disabled = false;
    botao.setAttribute("aria-busy", "false");
  }
  if (r.sessaoEncerrada) return;
  var dados = r.dados || {};
  /* Só é sucesso com a resposta do servidor sem o aceite (choice null). */
  if (r.ok && dados.consent && typeof dados.consent === "object" && dados.consent.choice === null) {
    mostrarVista("gi");
    mostrarTroca("");
    el("resposta-gi").textContent = "";
    esconderDenuncia();
    el("nao-gravou-gi").hidden = true;
    avisar("alerta-pergunta", "");
    mostrarAceite("");
    avisarDesistiu(T.desistiuOk);
    window.scrollTo(0, 0);
    NexusAbas.focar(el("desistiu-ok"));
    carregarNotas(false);
    return;
  }
  if (!r.ok && !r.semRede && r.status === 404) return abrirSemPar(T.semPar);
  /* O 500 do servidor é genérico («Não foi possível salvar…») e repetiria a
     frase aprovada; as outras frases do servidor (503, 400) vêm como vêm. */
  desistirFalhou(r.semRede || r.status === 500 ? "" : fraseDoServidor(r));
}

/* ---------- Notas da dupla ---------- */
function dataDe(valor) {
  var d = new Date(valor);
  return isNaN(d.getTime()) ? null : d;
}

function dois(n) {
  return (n < 10 ? "0" : "") + n;
}

function chaveDoDia(d) {
  return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
}

function rotuloDoDia(valor) {
  var d = dataDe(valor);
  if (!d) return "";
  var hoje = new Date();
  var ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (chaveDoDia(d) === chaveDoDia(hoje)) return TX.hoje;
  if (chaveDoDia(d) === chaveDoDia(ontem)) return TX.ontem;
  return dois(d.getDate()) + "/" + dois(d.getMonth() + 1);
}

function itemDaNota(nota) {
  var item = document.createElement("li");
  item.className = "nota";
  item.dataset.id = String(nota.id);
  var topo = document.createElement("p");
  topo.className = "nota-topo";
  var quem = document.createElement("span");
  quem.className = "nota-quem";
  quem.textContent = nota.mine === true ? T.vocePerguntou : G.comNome(T.elePerguntou, nomePar);
  topo.appendChild(quem);
  var dia = rotuloDoDia(nota.created_at);
  if (dia) {
    var quando = document.createElement("span");
    quando.className = "nota-dia";
    quando.textContent = dia;
    topo.appendChild(quando);
  }
  var pergunta = document.createElement("p");
  pergunta.className = "nota-pergunta";
  pergunta.textContent = typeof nota.question === "string" ? nota.question : "";
  var resposta = document.createElement("p");
  resposta.className = "nota-resposta";
  resposta.id = "nota-resposta-" + String(nota.id);
  var textoResposta = typeof nota.answer === "string" ? nota.answer : "";
  resposta.textContent = textoResposta;
  item.appendChild(topo);
  item.appendChild(pergunta);
  item.appendChild(resposta);
  /* As notas só guardam resposta da IA (a reserva e a crise nunca entram). */
  if (textoResposta.trim() && window.NexusDenunciaIa) item.appendChild(NexusDenunciaIa.botao(textoResposta, resposta.id));
  return item;
}

function notaValida(nota) {
  return !!nota && (typeof nota.id === "string" || typeof nota.id === "number") && /^[1-9][0-9]{0,17}$/.test(String(nota.id));
}

function acrescentar(notas) {
  var lista = el("lista-notas");
  notas.forEach(function (nota) {
    if (!notaValida(nota) || notasVistas[String(nota.id)]) return;
    notasVistas[String(nota.id)] = true;
    lista.appendChild(itemDaNota(nota));
  });
  el("notas-vazio").hidden = lista.children.length > 0;
}

function acrescentarNoTopo(nota) {
  if (!notaValida(nota) || notasVistas[String(nota.id)]) return;
  notasVistas[String(nota.id)] = true;
  var lista = el("lista-notas");
  lista.insertBefore(itemDaNota(nota), lista.firstChild);
  el("notas-vazio").hidden = true;
}

function pintarMais(proximo) {
  proximaPagina = typeof proximo === "string" && /^[1-9][0-9]{0,17}$/.test(proximo) ? proximo : null;
  el("btn-mais").hidden = !proximaPagina;
}

async function carregarNotas(mais) {
  if (mais && (carregandoMais || !proximaPagina)) return;
  var botaoMais = el("btn-mais");
  var lista = el("lista-notas");
  if (mais) {
    carregandoMais = true;
    botaoMais.disabled = true;
    botaoMais.setAttribute("aria-busy", "true");
    avisar("alerta-mais", "");
  } else {
    lista.replaceChildren();
    notasVistas = {};
    el("notas-vazio").hidden = true;
    el("btn-notas-tentar").hidden = true;
    avisar("alerta-notas", "");
    pintarMais(null);
    lista.setAttribute("aria-busy", "true");
  }
  var meu = ciclo;
  var r = semRedeAgora()
    ? { ok: false, semRede: true, status: 0, erro: "" }
    : await NexusApi.notasGiDuo(missaoId, mais ? proximaPagina : "");
  if (meu !== ciclo) return;
  if (mais) {
    carregandoMais = false;
    botaoMais.disabled = false;
    botaoMais.setAttribute("aria-busy", "false");
  } else {
    lista.setAttribute("aria-busy", "false");
  }
  if (r.sessaoEncerrada) return;
  if (!r.ok) {
    if (!r.semRede && (r.status === 404 || r.status === 409)) {
      return abrirSemPar(r.status === 409 ? fraseDoServidor(r) : T.semPar);
    }
    var texto = r.semRede ? TEXTO_SEM_REDE_ABRIR : (fraseDoServidor(r) || TEXTO_ERRO_ABRIR);
    if (mais) return avisar("alerta-mais", texto);
    avisar("alerta-notas", texto);
    el("btn-notas-tentar").hidden = false;
    return;
  }
  var dados = r.dados || {};
  var notas = Array.isArray(dados.notes) ? dados.notes : [];
  var antes = lista.children.length;
  acrescentar(notas);
  pintarMais(dados.next_before);
  /* «Ver mais antigas»: o foco vai para a primeira nota nova, sem pular. */
  if (mais && lista.children.length > antes) {
    var primeira = lista.children[antes];
    primeira.setAttribute("tabindex", "-1");
    NexusAbas.focar(primeira);
  } else if (mais && proximaPagina === null) {
    NexusAbas.focar(el("notas-titulo"));
  }
}

/* ---------- Início ---------- */
function ligar() {
  el("btn-tentar").addEventListener("click", function () {
    if (abrindo) return;
    carregar();
  });
  el("aceite-caixa").addEventListener("change", atualizarContinuar);
  el("form-aceite").addEventListener("submit", aceitar);
  el("form-pergunta").addEventListener("submit", enviar);
  el("btn-mais").addEventListener("click", function () { carregarNotas(true); });
  el("btn-desistir").addEventListener("click", abrirDesistir);
  el("btn-desistir-voltar").addEventListener("click", voltarDoDesistir);
  el("btn-manter").addEventListener("click", voltarDoDesistir);
  el("btn-apagar").addEventListener("click", apagarEParar);
  el("btn-notas-tentar").addEventListener("click", function () { carregarNotas(false); });
  el("link-notas").addEventListener("click", function (evento) {
    evento.preventDefault();
    var titulo = el("notas-titulo");
    titulo.scrollIntoView({ block: "start" });
    NexusAbas.focar(titulo);
  });
}

function iniciar() {
  /* ?cenario= só vale com o mock local (localhost, 127.0.0.1, [::1]). */
  window.NEXUS_CENARIO = hostDeDesenvolvimento() ? parametro("cenario") : "";
  var id = parametro("missao");
  missaoId = /^[1-9]\d{0,9}$/.test(id) ? id : null;
  X.aplicar(document);
  G.aplicar(document);
  var volta = "missao.html" + (function () {
    var base = busca();
    if (!missaoId) return base;
    return (base ? base + "&" : "?") + "missao=" + missaoId;
  })();
  el("voltar").href = volta;
  el("link-missao").href = volta;
  NexusAbas.montar("missao");
  ligar();
  carregar();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
}

iniciar();
