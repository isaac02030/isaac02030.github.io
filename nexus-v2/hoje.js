/* Tela Hoje. O que fazer neste dia, sem placar.
   O dia X vem do campo day do servidor (o dia do calendário).
   Se esse campo não vier, porque o servidor velho ainda está no ar:
   floor((agora - started_at) / 1 dia) + 1.
   Não chama GET /api/checkins/:id/score.
   Dia difícil, quando a sequência mandar:
   difficult_days (números do dia), difficult_days_remaining, difficult_days_used,
   e difficult (sim ou não) em cada check-in.
   Sem esses campos, a linha some e a régua não marca dia difícil. Não mostramos 0 nem um valor vazio.

   Com recovery_needed true, o miolo do Hoje vira a volta ao ciclo.
   A barra de abas continua. Não é página separada nem modal.
   A frase usa missed_days_before_today quando o servidor manda.
   Sem esse campo, cai em missed_days - 1. Zero e negativo não aparecem.

   Dias da missão (dias-da-missao.js): a sequência manda today_is_mission_day e
   mission_weekdays. Com today_is_mission_day false, hoje é dia livre: sem botão
   de registrar, sem pendência, sem cor de aviso. Na régua, o dia livre tem
   contorno pontilhado, sem preenchimento e sem o traço da falta. O dia da semana
   de cada Dia N sai do started_at neste aparelho; para hoje, vale o servidor. */

var CHAVE_CACHE = "nexus_v2_hoje";
var CHAVE_ORIGEM = "nexus_v2_origem_recuperacao";
var TEXTO_ONTEM = "Ontem não houve registro.";
var TEXTO_VOLTOU = "Você voltou. O ciclo continua.";
var TEXTO_MOEDA_GANHA = "Você ganhou 1 moeda.";
var MS_DIA = 24 * 60 * 60 * 1000;
var TEXTO_ERRO = "Não foi possível abrir o dia. Tente de novo.";
var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";
/* Guia v2.1: a faixa diz o que a tela mostra; o toque em Registrar diz que nada foi enviado.
   Não há fila: o registro não fica guardado para depois. */
var TEXTO_FAIXA_REDE = "Sem internet. Mostrando o que o aparelho guardou.";
/* A faixa já diz «Sem internet»; o alerta não repete. */
var TEXTO_REGISTRO_OFF = "O registro não foi enviado. Tente de novo quando a conexão voltar.";
var TEXTO_PENDENTE = "Ainda não registrou o dia.";
var TEXTO_FEITO = "Registro feito. Palavra cumprida hoje.";
/* «Passei do limite» (frase aprovada pelo Isaac em 23/12): só o estado, sem elogio
   nem culpa, e sem revelar o motivo a quem olha a tela. */
var TEXTO_LIMITE = "Dia registrado. O ciclo continua.";
var TEXTO_DIFICIL = "Dia difícil registrado. O mínimo de hoje era pequeno, e você o cumpriu.";
/* Várias missões (frases aprovadas pelo Isaac em 01/12; «Registrado.» e
   «Dia difícil registrado.» reaproveitadas, spec da Clara). */
var TEXTO_CONTAGEM = "Você registrou {n} de {total} missões hoje.";
var TEXTO_TUDO = "Tudo registrado hoje.";
var TEXTO_LIVRE_LINHA = "Dia livre.";
var TEXTO_REGISTRADO = "Registrado.";
var TEXTO_DIFICIL_LINHA = "Dia difícil registrado.";
var TEXTO_REGISTRAR_CURTO = "Registrar";
var TEXTO_REGISTRAR_DE = "Registrar o dia: {missao}";
var TEXTO_ONTEM = "Ontem ficou sem registro. Você fez?";
var TEXTO_ONTEM_DE = "Ontem, “{missao}” ficou sem registro. Você fez?";
var CHAVE_CACHE_VARIAS = "nexus_v2_hoje_varias";
var CHAVE_REGISTROU = "nexus_v2_registrou";
var DESENHO_REDE = "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18";
var ciclo = 0;

function cenarioDaPagina() {
  try {
    return new URLSearchParams(location.search).get("cenario") || "";
  } catch (erro) {
    return "";
  }
}

/* ?rede=off é atalho de teste: só vale em localhost, 127.0.0.1 ou [::1], como os mocks.
   No site publicado, só a falta de rede de verdade mostra o dia guardado. */
function hostDeDesenvolvimento() {
  var host = location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

function semRedeAgora() {
  var rede = "";
  if (hostDeDesenvolvimento()) {
    try {
      rede = new URLSearchParams(location.search).get("rede") || "";
    } catch (erro) {
      rede = "";
    }
  }
  return rede === "off" || navigator.onLine === false;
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
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  var desenho = tipo === "rede"
    ? DESENHO_REDE
    : "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01";
  el.className = "alerta alerta-" + tipo;
  el.replaceChildren(icone(desenho), paragrafo);
  el.hidden = false;
}

/* Faixa no topo quando a tela mostra o dia guardado neste aparelho. */
function mostrarFaixaRede(ligar) {
  var faixa = document.getElementById("faixa-rede");
  var tela = document.getElementById("conteudo");
  if (!faixa) return;
  if (!ligar) {
    faixa.hidden = true;
    faixa.replaceChildren();
    tela.classList.remove("com-faixa");
    return;
  }
  var texto = document.createElement("p");
  texto.textContent = TEXTO_FAIXA_REDE;
  faixa.replaceChildren(icone(DESENHO_REDE), texto);
  faixa.hidden = false;
  tela.classList.add("com-faixa");
}

function esconderAlertaRegistro() {
  ["alerta-registro", "alerta-registro-recuperacao"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    el.replaceChildren();
  });
}

/* Com 2 ou mais missões, o botão diz em qual o dia será registrado. O nome fica
   numa linha, com reticências; o leitor de tela ouve inteiro. */
function rotularRegistrar(botao, modelo) {
  var nome = modelo && modelo.varias === true && typeof modelo.titulo === "string" ? modelo.titulo.trim() : "";
  if (!nome) {
    botao.textContent = "Registrar o dia";
    return;
  }
  botao.classList.add("btn-registrar-duplo");
  var acao = document.createElement("span");
  acao.textContent = "Registrar o dia";
  var linha = document.createElement("span");
  linha.className = "btn-registrar-nome";
  linha.textContent = nome;
  botao.replaceChildren(acao, linha);
  botao.setAttribute("aria-label", TEXTO_REGISTRAR_DE.replace("{missao}", function () { return nome; }));
}

/* Sem internet, Registrar não abre o check-in: diz que nada foi enviado. */
function botaoRegistrarSemRede(idAlerta, modelo) {
  var botao = document.createElement("button");
  botao.type = "button";
  botao.className = "btn btn-primario";
  botao.id = "btn-registrar";
  rotularRegistrar(botao, modelo);
  botao.addEventListener("click", function () {
    var alerta = document.getElementById(idAlerta);
    alerta.hidden = true;
    alerta.replaceChildren();
    /* Recriar o conteúdo faz o leitor de tela ler de novo a cada toque. */
    window.setTimeout(function () {
      mostrarAviso(alerta, "rede", TEXTO_REGISTRO_OFF);
    }, 50);
  });
  return botao;
}

function mostrarVista(qual) {
  document.getElementById("vista-carregando").hidden = qual !== "carregando";
  document.getElementById("vista-erro").hidden = qual !== "erro";
  document.getElementById("vista-vazia").hidden = qual !== "vazia";
  document.getElementById("vista-dia").hidden = qual !== "dia";
  document.getElementById("vista-recuperacao").hidden = qual !== "recuperacao";
  document.getElementById("titulo-hoje").hidden = qual === "recuperacao";
  document.getElementById("conteudo").setAttribute("aria-busy", qual === "carregando" ? "true" : "false");
  if (qual !== "dia" && qual !== "recuperacao") mostrarFaixaRede(false);
}

function marcarOrigemRecuperacao() {
  try {
    sessionStorage.setItem(CHAVE_ORIGEM, "1");
  } catch (erro) {}
}

function limparOrigemRecuperacao() {
  try {
    sessionStorage.removeItem(CHAVE_ORIGEM);
  } catch (erro) {}
}

function mostrarFalha(tipo, texto) {
  mostrarVista("erro");
  mostrarAviso(document.getElementById("alerta-erro"), tipo, texto);
  NexusAbas.focar(document.getElementById("titulo-hoje"));
  NexusAbas.concluirRolagem();
}

/* Número vindo do servidor. undefined: o campo não veio.
   null: veio vazio (o mesmo que missão sem started_at). */
function diaInformado(origem) {
  if (!origem || typeof origem !== "object") return undefined;
  if (!Object.prototype.hasOwnProperty.call(origem, "day")) return undefined;
  if (typeof origem.day === "number" && isFinite(origem.day) && origem.day >= 1) return Math.floor(origem.day);
  return null;
}

/* Fallback do servidor velho, que não manda day. Blocos de 24 h. */
function diaPorBloco(startedAt) {
  var inicio = new Date(startedAt);
  if (!startedAt || isNaN(inicio.getTime())) return null;
  var dia = Math.floor((Date.now() - inicio.getTime()) / MS_DIA) + 1;
  if (dia < 1) return null;
  return dia;
}

function numeroDoDia(missao, extras) {
  var fontes = [missao].concat(extras || []);
  var i;
  for (i = 0; i < fontes.length; i++) {
    var informado = diaInformado(fontes[i]);
    if (informado === undefined) continue;
    if (informado === null) return 1;
    return informado;
  }
  var bloco = diaPorBloco(missao && missao.started_at);
  return bloco == null ? 1 : bloco;
}

function duracaoDe(missao) {
  var n = Number(missao && missao.duration_days);
  if (!isFinite(n) || n < 1) return 30;
  /* 96 cabe o ciclo de 30 e mais 36, sem cortar o número que o servidor gravou. */
  return Math.min(Math.floor(n), 96);
}

/* O mesmo critério da tela do fim: dia depois da duração, ou status completed. */
function fimDoCiclo(status, dia, duracao) {
  if (status === "completed") return true;
  var d = Number(dia);
  var n = Number(duracao);
  if (!isFinite(d) || !isFinite(n)) return false;
  return d > n;
}

var CHAVE_ADIAR_FIM = "nexus_v2_adiar_fim";

function consumirAdiamentoDoFim() {
  try {
    if (sessionStorage.getItem(CHAVE_ADIAR_FIM) === "1") {
      sessionStorage.removeItem(CHAVE_ADIAR_FIM);
      return true;
    }
  } catch (erro) {}
  return false;
}

function irParaOFim() {
  location.replace("dia-30.html" + NexusAbas.busca(["tema", "cenario", "rede", "ia"]));
}

function primeiraConcluida(lista) {
  if (!Array.isArray(lista)) return null;
  var i;
  for (i = 0; i < lista.length; i++) {
    if (lista[i] && lista[i].status === "completed") return lista[i];
  }
  return null;
}

/* A outra pessoa do Duo, pelo id: quem criou vê o par; o convidado vê quem criou.
   Sem saber quem é a pessoa, ninguém: o próprio nome nunca entra aqui. */
function outraPessoa(missao) {
  var eu = NexusAbas.meuId();
  if (!eu || !missao || missao.user_id == null || missao.partner_id == null) return null;
  var souDono = String(missao.user_id) === eu;
  if (!souDono && String(missao.partner_id) !== eu) return null;
  var nome = souDono ? missao.partner_name : missao.user_name;
  return { id: String(souDono ? missao.partner_id : missao.user_id), nome: typeof nome === "string" ? nome.trim() : "" };
}

function modoDuo(missao) {
  var modo = String(missao && missao.mode || "").toLowerCase();
  return modo === "parceiro" || modo === "duo";
}

function esperandoPar(missao) {
  if (!missao) return false;
  var semPar = missao.partner_id == null || missao.partner_id === "";
  if (!semPar) return false;
  if (missao.status === "waiting") return true;
  var pref = String(missao.match_preference || "");
  var querPar = pref === "parceiro" || pref === "rival" || pref === "duo";
  return querPar && String(missao.mode || "solo") === "solo";
}

function parFezHoje(progresso, id, dia) {
  var todos = progresso && progresso.progress;
  var grupo = todos && typeof todos === "object" ? todos[id] : null;
  return !!grupo && Array.isArray(grupo.checkins) && grupo.checkins.some(function (c) {
    return !!c && Number(c.day) === dia && c.completed === true;
  });
}

/* Quantos dias a própria pessoa registrou nesta missão (sem os do par). */
function contarRegistros(meus) {
  var dias = {};
  meus.forEach(function (c) { if (c.completed === true) dias[c.day] = true; });
  return Object.keys(dias).length;
}

function numeroRestante(fonte) {
  if (!fonte || typeof fonte.difficult_days_remaining !== "number") return null;
  if (!isFinite(fonte.difficult_days_remaining)) return null;
  if (fonte.difficult_days_remaining <= 0) return null;
  return fonte.difficult_days_remaining;
}

function lerRestantes(sequencia, missao) {
  var daSequencia = numeroRestante(sequencia);
  if (daSequencia !== null) return daSequencia;
  return numeroRestante(missao);
}

function lerNumero(valor) {
  if (typeof valor !== "number" || !isFinite(valor)) return null;
  return valor;
}

function lerMissedDays(sequencia) {
  if (!sequencia) return null;
  return lerNumero(sequencia.missed_days);
}

/* null = o campo não veio. 0 é um número de verdade e não cai no recuo. */
function lerAntesDeHoje(sequencia) {
  if (!sequencia || !Object.prototype.hasOwnProperty.call(sequencia, "missed_days_before_today")) return null;
  return lerNumero(sequencia.missed_days_before_today);
}

/* Prefere missed_days_before_today. Sem o campo, missed_days - 1.
   Menos de 1 não vira frase com número: ontem verdadeiro usa o texto de 1 dia.
   Nunca «0», nunca negativo, nunca «1 dias». */
function contagemDaFalta(modelo) {
  if (!modelo) return null;
  if (typeof modelo.missedBefore === "number" && isFinite(modelo.missedBefore)) {
    return Math.floor(modelo.missedBefore);
  }
  if (typeof modelo.missedDays === "number" && isFinite(modelo.missedDays)) {
    return Math.floor(modelo.missedDays) - 1;
  }
  return null;
}

function textoDaFalta(modelo) {
  var ontem = !!(modelo && modelo.missedYesterday === true);
  var n = contagemDaFalta(modelo);
  if (n === null || n < 1) return ontem ? TEXTO_ONTEM : "";
  if (n === 1) return TEXTO_ONTEM;
  return "Ficaram " + n + " dias sem registro.";
}

function seguidosBloqueiam(modelo) {
  if (!modelo || !Array.isArray(modelo.dificeis)) return null;
  var dia = Number(modelo.dia);
  if (!isFinite(dia)) return null;
  var ontem = false;
  var anteontem = false;
  modelo.dificeis.forEach(function (item) {
    var n = Number(item);
    if (n === dia - 1) ontem = true;
    if (n === dia - 2) anteontem = true;
  });
  return ontem && anteontem;
}

function podeDiaDificil(modelo) {
  if (!modelo || typeof modelo.restantes !== "number" || modelo.restantes <= 0) return false;
  if (!Array.isArray(modelo.dificeis)) return false;
  return seguidosBloqueiam(modelo) === false;
}

function notaDeHoje(meus, dia) {
  for (var i = 0; i < meus.length; i++) {
    if (meus[i].day === dia && meus[i].completed && meus[i].note) return meus[i].note;
  }
  return "";
}

function escolherMissao(lista) {
  if (!Array.isArray(lista)) return null;
  var i;
  for (i = 0; i < lista.length; i++) {
    if (lista[i] && lista[i].status === "active") return lista[i];
  }
  for (i = 0; i < lista.length; i++) {
    if (lista[i] && lista[i].status === "waiting") return lista[i];
  }
  return null;
}

/* A sequência manda a lista já ordenada; a missão também, quando volta inteira. */
function lerDiasDaSemana(missao, sequencia) {
  if (sequencia && Array.isArray(sequencia.mission_weekdays)) return NexusDias.daMissao(sequencia.mission_weekdays);
  if (missao && Array.isArray(missao.mission_weekdays)) return NexusDias.daMissao(missao.mission_weekdays);
  return null;
}

/* Duo com par ativo, depois do registro. O Rival não entra (fica com o outro desenho). */
function apelidoSeguro(valor) {
  if (typeof valor !== "string") return "";
  var nome = valor.trim();
  if (!nome || nome.length > 50 || /[\r\n]/.test(nome)) return "";
  return nome;
}

function apelidoParaEscrever(missao) {
  if (!window.NexusChat) return "";
  var modo = String(missao && missao.mode || "").toLowerCase();
  if (modo !== "parceiro" && modo !== "duo") return "";
  if (!NexusChat.temPar(missao)) return "";
  return apelidoSeguro(NexusChat.nomeDoOutro(missao));
}

/* Quando o ciclo já fechou e a pessoa escolheu ficar no Hoje, a contagem
   continua andando no servidor. Para a tela, o número para na duração:
   «Dia 30 de 30», nunca «Dia 242 de 30». */
function limitarContagem(valor, teto) {
  if (typeof valor !== "number" || !isFinite(valor)) return valor;
  return Math.max(0, Math.min(Math.floor(valor), teto));
}

function modeloDe(missao, progresso, sequencia) {
  var dia = numeroDoDia(missao, [sequencia, progresso]);
  var duracao = duracaoDe(missao);
  var encerrado = fimDoCiclo(missao.status, dia, duracao);
  var meus = NexusRegistro.checkinsMeus(progresso);
  var hojeFeito = !!(sequencia && sequencia.today_done);
  var outra = modoDuo(missao) ? outraPessoa(missao) : null;
  var mostrarPar = !!outra && !!outra.nome && parFezHoje(progresso, outra.id, dia);
  return {
    recuperacao: !!(sequencia && sequencia.recovery_needed === true),
    missedYesterday: !!(sequencia && sequencia.missed_yesterday === true),
    missedDays: encerrado ? limitarContagem(lerMissedDays(sequencia), duracao) : lerMissedDays(sequencia),
    missedBefore: encerrado ? limitarContagem(lerAntesDeHoje(sequencia), duracao) : lerAntesDeHoje(sequencia),
    diaLivre: !!(sequencia && sequencia.today_is_mission_day === false),
    diasSemana: lerDiasDaSemana(missao, sequencia),
    semanaDia1: NexusDias.diaDaSemana(missao.started_at),
    id: missao.id,
    /* Só o dono escreve a descrição: o Grande Irmão não a pede a outra pessoa. */
    souDono: NexusAbas.souDono(missao),
    /* O Grande Irmão fala só no Solo; o Hoje já sabia o modo, só não passava. */
    modo: String(missao.mode || "solo"),
    /* Para o aviso «a dupla acabou» (Parte 3): o id do par agora, se houver. */
    parId: Number(missao.partner_id) || 0,
    /* «Quando e onde» do contrato (Parte 5): só o dono recebe do servidor. */
    combinado: typeof missao.commitment_window === "string" ? missao.commitment_window.trim() : "",
    /* Força do hábito (Parte 4): o brio vem do /streak (é a resposta da sequência),
       não do /checkins/:id. Número ou null; 0 é valor válido. */
    brio: sequencia && typeof sequencia.brio === "number" ? sequencia.brio : null,
    registros: contarRegistros(meus),
    /* Duo ou Rival com par ativo: o bloco mostra a linha da dupla ou do Rival. */
    parAtivo: !!(window.NexusChat && NexusChat.temPar(missao)),
    category: typeof missao.category === "string" ? missao.category : "",
    proof_mode: typeof missao.proof_mode === "string" ? missao.proof_mode : "",
    dia: dia,
    diaMostrado: encerrado ? duracao : dia,
    cicloEncerrado: encerrado,
    duracao: duracao,
    titulo: typeof missao.title === "string" ? missao.title : "",
    inicio: typeof missao.started_at === "string" ? missao.started_at : "",
    minimo: typeof missao.daily_minimum === "string" ? missao.daily_minimum : "",
    porque: typeof missao.why_it_matters === "string" ? missao.why_it_matters.trim() : "",
    hojeFeito: hojeFeito,
    nota: hojeFeito ? notaDeHoje(meus, dia) : "",
    feitos: NexusRegistro.diasFeitos(meus, dia, hojeFeito),
    tardios: NexusRegistro.diasTardios(meus),
    dificeis: NexusRegistro.lerDiasDificeis(sequencia, missao, meus),
    apelidoPar: apelidoParaEscrever(missao),
    restantes: lerRestantes(sequencia, missao),
    parNome: mostrarPar ? outra.nome : "",
    esperando: esperandoPar(missao),
    /* «Passei do limite» hoje: para o urso não pular e a frase não elogiar. Não entra no cache. */
    recaidaHoje: !!(sequencia && Array.isArray(sequencia.relapse_days) && sequencia.relapse_days.map(Number).indexOf(dia) !== -1),
    status: typeof missao.status === "string" ? missao.status : "",
    /* Missão de parar (Parte 5): só o que as regras de parar.js leem. Não
       entra no cache do aparelho (sem rede, os cartões não aparecem). */
    parar: {
      id: missao.id,
      title: typeof missao.title === "string" ? missao.title : "",
      status: missao.status,
      mode: missao.mode,
      partner_id: missao.partner_id,
      match_preference: missao.match_preference,
      direction: missao.direction,
      direction_switched_at: missao.direction_switched_at
    }
  };
}

var CHAVE_CONVITE_FECHADO = "nexus_v2_convite_parar_fechado";

function conviteFechado(id) {
  try {
    var mapa = JSON.parse(localStorage.getItem(CHAVE_CONVITE_FECHADO) || "{}");
    return !!(mapa && mapa[String(id)]);
  } catch (erro) {
    return false;
  }
}

function fecharConvite(id) {
  try {
    var mapa = JSON.parse(localStorage.getItem(CHAVE_CONVITE_FECHADO) || "{}");
    if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) mapa = {};
    mapa[String(id)] = true;
    localStorage.setItem(CHAVE_CONVITE_FECHADO, JSON.stringify(mapa));
  } catch (erro) { /* segue */ }
}

/* Parte 5: limite no lugar do mínimo, convite da troca (Solo, frase de
   parar, ainda não trocou, nunca Rival), cartão do Duo e o aviso do sim da
   5-C que falhou no onboarding (uma vez). */
var ultimoModeloParar = null;
function pintarParar(modelo) {
  var P = window.NexusParar;
  var m = modelo && modelo.parar;
  ultimoModeloParar = m || null;
  var rotulo = document.getElementById("rotulo-minimo");
  if (rotulo) rotulo.textContent = P && m && P.ehDeParar(m) ? P.TEXTOS.rotuloLimiteHoje : "O mínimo de hoje:";
  var convite = document.getElementById("cartao-troca");
  var duo = document.getElementById("cartao-duo-troca");
  var mostrarConvite = !!(P && m && P.podeConvidar(m) && !conviteFechado(m.id) && modelo.cicloEncerrado !== true);
  convite.hidden = !mostrarConvite;
  if (mostrarConvite) {
    var extra = NexusAbas.busca(["tema", "cenario", "rede"]);
    document.getElementById("btn-ver-troca").href = "missao.html" + (extra ? extra + "&" : "?") + "missao=" + encodeURIComponent(m.id) + "&trocar=parar";
  }
  duo.hidden = !(P && m && P.deveAvisarDuo(m));
  var aviso = document.getElementById("aviso-parar");
  var guardado = "";
  try {
    guardado = sessionStorage.getItem("nexus_v2_aviso_parar") || "";
    sessionStorage.removeItem("nexus_v2_aviso_parar");
  } catch (erro) { guardado = ""; }
  if (guardado && P && guardado === P.TEXTOS.consentFalhou) {
    aviso.textContent = guardado;
    aviso.hidden = false;
  } else if (guardado || !aviso.textContent) {
    aviso.hidden = true;
    aviso.textContent = "";
  }
}

function guardarCache(modelo) {
  try {
    localStorage.setItem(CHAVE_CACHE, JSON.stringify({
      versao: 1,
      id: modelo.id,
      category: modelo.category || "",
      proof_mode: modelo.proof_mode || "",
      recuperacao: modelo.recuperacao,
      missedYesterday: modelo.missedYesterday === true,
      missedDays: typeof modelo.missedDays === "number" ? modelo.missedDays : null,
      missedBefore: typeof modelo.missedBefore === "number" ? modelo.missedBefore : null,
      diaLivre: modelo.diaLivre === true,
      diasSemana: Array.isArray(modelo.diasSemana) ? modelo.diasSemana : null,
      semanaDia1: typeof modelo.semanaDia1 === "number" ? modelo.semanaDia1 : null,
      dia: modelo.dia,
      diaMostrado: typeof modelo.diaMostrado === "number" ? modelo.diaMostrado : modelo.dia,
      cicloEncerrado: modelo.cicloEncerrado === true,
      duracao: modelo.duracao,
      titulo: modelo.titulo,
      inicio: typeof modelo.inicio === "string" ? modelo.inicio : "",
      minimo: modelo.minimo,
      porque: modelo.porque || "",
      hojeFeito: modelo.hojeFeito,
      nota: modelo.nota,
      proprios: true,
      feitos: modelo.feitos,
      tardios: Array.isArray(modelo.tardios) ? modelo.tardios : [],
      dificeis: modelo.dificeis,
      restantes: modelo.restantes,
      parNome: modelo.parNome,
      /* Cópia de antes desta marca podia ter o próprio nome no lugar do par. */
      parConferido: true,
      modo: modelo.modo,
      parId: modelo.parId,
      combinado: modelo.combinado,
      esperando: modelo.esperando,
      status: modelo.status || "",
      apelidoPar: apelidoSeguro(modelo.apelidoPar)
    }));
  } catch (erro) {
    /* Sem espaço neste aparelho, o dia segue na tela e não fica guardado. */
  }
}

function lerCache() {
  try {
    var bruto = localStorage.getItem(CHAVE_CACHE);
    if (!bruto) return null;
    var dados = JSON.parse(bruto);
    if (!dados || dados.versao !== 1 || typeof dados.titulo !== "string") return null;
    dados.apelidoPar = apelidoSeguro(dados.apelidoPar);
    if (dados.parConferido !== true) dados.parNome = "";
    return dados;
  } catch (erro) {
    return null;
  }
}

/* Trilha de luz (trilha.js): 3 linhas de 10, fio entre os dias e a ponta
   em hoje. O leitor de tela ouve um resumo só, no aria-label da trilha; a
   linha «Dia X de 30» fica visível acima. */
function pintarRegua(modelo, idRegua, idDia) {
  var caixa = document.getElementById(idRegua);
  var linha = document.getElementById(idDia);
  if (!caixa || !linha) return;
  /* Só no Hoje a trilha fica compacta para abrir espaço à conversa. */
  if (idRegua === "regua" && caixa.classList) caixa.classList.add("compacta");
  var duracao = modelo.duracao;
  var hoje = typeof modelo.diaMostrado === "number" ? modelo.diaMostrado : modelo.dia;
  linha.textContent = modelo.diaLivre === true
    ? NexusDias.preencher(NexusDias.TEXTOS.linhaDoDiaLivre, { dia: hoje, total: duracao })
    : "Dia " + hoje + " de " + duracao;
  var dificeis = Array.isArray(modelo.dificeis) ? modelo.dificeis : [];
  NexusTrilha.pintar(caixa, {
    duracao: duracao,
    hoje: hoje,
    feitos: modelo.feitos || [],
    dificeis: dificeis,
    ehLivre: NexusRegistro.livreDe(modelo),
    hojeFeito: modelo.hojeFeito === true,
    tardios: Array.isArray(modelo.tardios) ? modelo.tardios : []
  });
}

/* Força do hábito (Parte 4): barra fina + palavra. Sem número na tela nem no
   aria; a barra não anima. Esconde na crise (CSS), no dia difícil, na
   recuperação, com brio ausente ou quando a API falhou (modelo sem brio). */
function pintarBrio(modelo) {
  var caixa = document.getElementById("brio-hoje");
  var B = window.NexusBrio;
  if (!caixa || !B) return;
  if (!B.deveMostrar({ brio: modelo ? modelo.brio : null, registros: modelo ? modelo.registros : null, diaDificil: hojeEhDificil(modelo), recuperacao: !!(modelo && modelo.recuperacao) })) {
    caixa.hidden = true;
    return;
  }
  var palavra = B.nivel(modelo.brio);
  document.getElementById("brio-cheio").style.width = B.limitar(modelo.brio) + "%";
  document.getElementById("brio-nivel").textContent = palavra;
  document.getElementById("brio-explica").textContent = B.TEXTOS.explica;
  document.getElementById("brio-barra").setAttribute("aria-label", B.TEXTOS.rotulo + ": " + palavra);
  caixa.hidden = false;
}

/* Lembrete de recomeço (Parte 6): linha calma com o botão que leva ao mesmo
   Registrar o dia. Sem push e sem servidor; o estado vem do /streak. */
function pintarRecomeco(modelo) {
  var caixa = document.getElementById("recomeco");
  var R = window.NexusRecomeco;
  if (!caixa || !R) return;
  /* Prioridade: a faixa da dupla fica sozinha na tela. */
  var faixaDupla = document.getElementById("aviso-dupla-fim");
  if (faixaDupla && !faixaDupla.hidden) {
    caixa.hidden = true;
    return;
  }
  if (!R.deveMostrar({
    hojeFeito: modelo.hojeFeito === true,
    diaLivre: modelo.diaLivre === true,
    cicloEncerrado: modelo.cicloEncerrado === true,
    diaDificil: hojeEhDificil(modelo),
    recuperacao: modelo.recuperacao === true,
    missedBefore: modelo.missedBefore
  })) {
    caixa.hidden = true;
    return;
  }
  document.getElementById("recomeco-titulo").textContent = R.TEXTOS.titulo;
  document.getElementById("recomeco-texto").textContent = R.TEXTOS.texto;
  caixa.hidden = false;
}

function hojeEhDificil(modelo) {
  if (!modelo || !Array.isArray(modelo.dificeis)) return false;
  var dia = Number(modelo.dia);
  var i;
  for (i = 0; i < modelo.dificeis.length; i++) {
    if (Number(modelo.dificeis[i]) === dia) return true;
  }
  return false;
}

var DESENHO_CIRCULO = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z";
var DESENHO_CHECK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.6 2.6L16.5 9";
var DESENHO_LUA = "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z";
/* Círculo com ponto: nem o check do dia feito, nem o círculo vazio do pendente. */
var DESENHO_PONTO = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z";

/* Dia feito que não leva elogio: «passei do limite» nesta missão. Sem internet, a
   cópia do aparelho não sabe (dado de saúde, não fica guardado): a frase neutra
   vale para todo dia feito, menos o difícil. */
function registroNeutro(modelo, semRede) {
  if (!modelo || modelo.hojeFeito !== true) return false;
  return modelo.recaidaHoje === true || (!!semRede && !hojeEhDificil(modelo));
}

function pintarEstado(modelo, semRede) {
  var el = document.getElementById("estado");
  var texto = document.createElement("span");
  if (modelo && modelo.diaLivre === true && !modelo.hojeFeito) {
    /* Dia livre: só o fato, sem ícone de pendência e sem cor de aviso. */
    el.className = "estado estado-livre";
    texto.textContent = NexusDias.TEXTOS.hojeLivre;
    el.replaceChildren(texto);
    return;
  }
  if (registroNeutro(modelo, semRede)) {
    el.className = "estado estado-neutro";
    texto.textContent = TEXTO_LIMITE;
    el.replaceChildren(icone(DESENHO_PONTO), texto);
    return;
  }
  if (modelo && modelo.hojeFeito && hojeEhDificil(modelo)) {
    el.className = "estado estado-dificil";
    texto.textContent = TEXTO_DIFICIL;
    el.replaceChildren(icone(DESENHO_LUA), texto);
    return;
  }
  if (modelo && modelo.hojeFeito) {
    el.className = "estado estado-feito";
    texto.textContent = TEXTO_FEITO;
    el.replaceChildren(icone(DESENHO_CHECK), texto);
    return;
  }
  el.className = "estado estado-pendente";
  texto.textContent = TEXTO_PENDENTE;
  el.replaceChildren(icone(DESENHO_CIRCULO), texto);
}

/* Dia livre: o urso dorme abaixo da frase. Só com o servidor dizendo dia livre,
   sem registro hoje e com a missão andando. Nunca com o cartão de ontem, na
   recuperação, no ciclo encerrado ou sem internet. */
function ursoDormeHoje(modelo, semRede) {
  if (!modelo || modelo.diaLivre !== true || modelo.hojeFeito === true) return false;
  if (semRede || modelo.recuperacao === true || modelo.cicloEncerrado === true || modelo.status !== "active") return false;
  var ontem = document.getElementById("cartao-ontem");
  return !(ontem && !ontem.hidden);
}

/* Lido uma vez ao abrir a tela; recarregar não repete. Quem passou pela ajuda
   no caminho também não vê o pulo. */
var ursoPodePular = false;
var ursoPodeDizerSim = false;
/* Um gesto por abertura: quem pulou ou disse que sim não acena depois. */
var ursoMexeuAgora = false;

function lerSinalDoUrso() {
  var pode = nexusLerUrso();
  return pode && !veioDaAjuda();
}

function veioDaAjuda() {
  return /\/crise(\.html)?([?#]|$)/.test(document.referrer || "");
}

/* Nada de gesto alegre em dia difícil, «passei do limite», recuperação, missão
   parada ou encerrada, sem internet, nem com o urso dormindo. */
function ursoPodeBrincar(modelo, semRede) {
  if (!modelo || semRede || modelo.status !== "active" || modelo.cicloEncerrado === true) return false;
  if (modelo.recuperacao === true || modelo.recaidaHoje === true || hojeEhDificil(modelo)) return false;
  return temDiaHoje(modelo);
}

/* Aceno surpresa (leva 2): uma vez por dia neste aparelho, só em dia calmo.
   Com várias missões, basta uma em dia difícil ou de recuperação para não acenar.
   Só no fim da abertura: os cartões do topo já estão decididos. */
function agendarAceno(modelos) {
  var U = window.NexusUrso;
  var urso = document.getElementById("urso-hoje");
  if (!U || !urso || ursoMexeuAgora || veioDaAjuda() || nexusUrsoJaAcenou()) return;
  if (document.getElementById("vista-dia").hidden) return;
  if (!ursoPodeBrincar(modelos[0], false)) return;
  if (modelos.some(function (m) { return m.missedYesterday === true || m.recuperacao === true || m.recaidaHoje === true || hojeEhDificil(m); })) return;
  var avisos = ["cartao-ontem", "recomeco", "aviso-dupla-fim"];
  if (avisos.some(function (id) { var el = document.getElementById(id); return !!el && !el.hidden; })) return;
  try {
    U.surpreender(urso, function () { return !nexusUrsoJaAcenou() && nexusMarcarAceno(); });
  } catch (erro) {}
}

/* Lista vazia de verdade, com a resposta do servidor: a pessoa nunca teve missão.
   Quem encerrou uma (por qualquer motivo) recebe a lista com ela e não vê o aceno. */
function pintarUrsoDaVazia(lista) {
  var U = window.NexusUrso;
  var caixa = document.getElementById("urso-acena");
  if (!caixa) return;
  try {
    var acena = !!U && Array.isArray(lista) && lista.length === 0 && !veioDaAjuda() && U.colocar(caixa, "acenando");
    /* Já acenou hoje, ou a ajuda apareceu hoje (a mesma data): fica parado. */
    caixa.hidden = !acena;
    if (acena && !nexusUrsoJaAcenou()) U.mexer(caixa);
  } catch (erro) {}
}

function ursoPulaHoje(modelo, semRede) {
  if (!ursoPodePular || !modelo || modelo.hojeFeito !== true) return false;
  return !semRede && modelo.recuperacao !== true && modelo.cicloEncerrado !== true &&
    modelo.recaidaHoje !== true && !hojeEhDificil(modelo);
}

/* Sem internet, a cópia não guarda o «passei do limite» (dado de saúde): com o
   dia já registrado, em qualquer missão, o urso do canto sai. Sai também quando
   o ciclo acabou ou a missão está parada e a tela é a de recuperação. */
function ursoSomeHoje(modelo, semRede) {
  if (modelo && modelo.recuperacao === true && (modelo.cicloEncerrado === true || modelo.status !== "active")) return true;
  return !!semRede && [modelo].concat(missoesDoDia || []).some(function (m) { return !!m && m.hojeFeito === true; });
}

/* Urso compreensivo (leva 3): dia difícil ou «passei do limite» hoje, em qualquer
   missão do dia; ontem sem registro, recuperação e a volta depois da falta. O
   desenho e o gesto são os mesmos em todos: a tela não revela qual foi. Regra em registro-dias.js. */
function ursoCompreende(modelo) {
  return NexusRegistro.pedeCuidado(modelo) || (missoesDoDia || []).some(NexusRegistro.dificilOuLimite);
}

/* O urso do tema (urso.js). Sem o script, ou se o desenho falhar, fica o <img>. */
function pintarUrsoVivo(modelo, semRede, some) {
  var U = window.NexusUrso;
  if (!U) return;
  var livre = document.getElementById("urso-livre");
  var dorme = !!livre && ursoDormeHoje(modelo, semRede) && U.colocar(livre, "dormindo");
  if (livre) livre.hidden = !dorme;
  var compreende = ursoCompreende(modelo);
  var canto = U.trocar(document.getElementById("urso-hoje"), NexusRegistro.rostoDoUrso(compreende, !!modelo && modelo.hojeFeito));
  if (canto) {
    /* Sem internet, o claro continua sem urso, como antes. */
    canto.classList.toggle("so-escuro", !!semRede);
    canto.classList.toggle("urso-fora", dorme || some);
    if (compreende) {
      /* A cabeça inclina uma vez por dia, com a mesma data do aceno (que a ajuda de
         crise também marca): nada novo fica guardado. */
      ursoMexeuAgora = !semRede && !some && !dorme && !veioDaAjuda() && !nexusUrsoJaAcenou() &&
        U.mexer(canto, "", function () { return !nexusUrsoJaAcenou() && nexusMarcarAceno(); });
    } else if (ursoPulaHoje(modelo, semRede)) ursoMexeuAgora = U.mexer(canto);
    else if (ursoPodeDizerSim && !dorme && ursoPodeBrincar(modelo, semRede)) ursoMexeuAgora = U.mexer(canto, "sim");
  }
  /* Abertura logo depois do contrato: sem a mão surpresa, com ou sem o «sim». */
  if (ursoPodeDizerSim) ursoMexeuAgora = true;
  ursoPodePular = false;
  ursoPodeDizerSim = false;
  if (dorme) U.mexer(livre);
}

/* O mesmo urso do canto serve às duas vistas do Hoje (dia e recuperação). */
function levarUrsoPara(idVista) {
  var urso = document.getElementById("urso-hoje");
  var vista = document.getElementById(idVista);
  if (urso && vista && urso.parentNode !== vista) vista.insertBefore(urso, vista.firstChild);
}

/* Urso de luz: firme antes do registro, contente com o dia feito. */
function pintarUrso(modelo, semRede) {
  var urso = document.getElementById("urso-hoje");
  if (!urso) return;
  var arquivo = modelo && modelo.hojeFeito ? "icons/urso-contente.svg" : "icons/urso-firme.svg";
  if (urso.tagName === "IMG" && urso.getAttribute("src") !== arquivo) urso.setAttribute("src", arquivo);
  var some = ursoSomeHoje(modelo, semRede);
  /* Sem o urso.js não há rosto compreensivo: melhor nenhum. */
  urso.classList.toggle("urso-fora", some || ursoCompreende(modelo));
  /* O urso é enfeite: se falhar, o resto do Hoje abre igual. */
  try {
    pintarUrsoVivo(modelo, semRede, some);
  } catch (erro) {}
}

/* A mesma condição do hoje.css em que o botão deixa de ficar preso no rodapé:
   solto, ele mora depois do cartão e do estado; preso, no fim da vista. Muda no
   HTML, e não só no estilo, para o teclado seguir a tela. */
var TELA_COM_BOTAO_SOLTO = "(max-width: 240px), (max-height: 420px) and (max-width: 480px)";
function lugarDoBotao() {
  var acoes = document.getElementById("acoes");
  var vista = document.getElementById("vista-dia");
  var solto = !!window.matchMedia && window.matchMedia(TELA_COM_BOTAO_SOLTO).matches;
  var antesDe = solto ? document.getElementById("dia-numero") : null;
  if (acoes.nextElementSibling === antesDe) return;
  var comFoco = acoes.contains(document.activeElement) ? document.activeElement : null;
  vista.insertBefore(acoes, antesDe);
  if (comFoco) comFoco.focus();
}

function pintarAcao(modelo, semRede) {
  lugarDoBotao();
  levarUrsoPara("vista-dia");
  pintarUrso(modelo, semRede);
  var acoes = document.getElementById("acoes");
  var nota = document.getElementById("nota-hoje");
  acoes.replaceChildren();
  nota.hidden = true;
  nota.textContent = "";
  if (modelo.hojeFeito) {
    /* Feito: o botão vira secundário e só mostra a nota que já está no aparelho. */
    if (modelo.nota) {
      nota.textContent = modelo.nota;
      var ver = document.createElement("button");
      ver.type = "button";
      ver.className = "btn btn-secundario";
      ver.id = "btn-ver-nota";
      ver.textContent = "Ver a nota de hoje";
      ver.setAttribute("aria-expanded", "false");
      ver.setAttribute("aria-controls", "nota-hoje");
      ver.addEventListener("click", function () {
        var abrir = nota.hidden;
        nota.hidden = !abrir;
        ver.setAttribute("aria-expanded", abrir ? "true" : "false");
      });
      acoes.appendChild(ver);
    }
    return;
  }
  if (modelo.diaLivre === true) return;
  if (semRede) {
    acoes.appendChild(botaoRegistrarSemRede("alerta-registro", modelo));
    return;
  }
  var link = document.createElement("a");
  /* Ponto de luz 1: o botão principal do Hoje. */
  link.className = "btn btn-primario btn-luz";
  link.id = "btn-registrar";
  link.href = "checkin.html" + comMissao(NexusAbas.busca(["tema", "cenario", "ia"]), modelo);
  rotularRegistrar(link, modelo);
  acoes.appendChild(link);
}

/* ⚠️ O link leva sempre a missão desta tela (?missao=ID), também com uma só: com o
   Hoje aberto em duas abas, o botão antigo não cai na missão criada na outra. */
function comMissao(busca, modelo) {
  if (!modelo || modelo.id == null) return busca;
  return (busca ? busca + "&" : "?") + "missao=" + encodeURIComponent(modelo.id);
}

function lerAvisoDeVolta() {
  try {
    var codigo = sessionStorage.getItem("nexus_v2_aviso_hoje") || "";
    if (codigo) sessionStorage.removeItem("nexus_v2_aviso_hoje");
    return codigo;
  } catch (erro) {
    return "";
  }
}

function pintarAvisoDeVolta() {
  var aviso = document.getElementById("aviso-volta");
  if (!aviso) return;
  var codigo = lerAvisoDeVolta();
  /* Moedas (PR 94): só quando o registro pagou 1. Sem comemoração. */
  var moeda = typeof nexusLerMoedaGanha === "function" && nexusLerMoedaGanha() ? TEXTO_MOEDA_GANHA : "";
  if (codigo === "ja-registrado") {
    aviso.hidden = false;
    aviso.className = "alerta";
    aviso.textContent = "Este dia já estava registrado.";
    return;
  }
  if (codigo === "voltou") {
    aviso.hidden = false;
    aviso.className = "alerta alerta-ok";
    aviso.textContent = TEXTO_VOLTOU + (moeda ? " " + moeda : "");
    return;
  }
  if (moeda) {
    aviso.hidden = false;
    aviso.className = "alerta alerta-ok";
    aviso.textContent = moeda;
    return;
  }
  aviso.hidden = true;
  aviso.className = "alerta";
  aviso.textContent = "";
}

function buscaDaTela() {
  return NexusAbas.busca(["tema", "cenario", "rede", "ia"]);
}

function pintarCalor(modelo) {
  var calor = document.getElementById("calor");
  var guardado = modelo && typeof modelo.minimo === "string" ? modelo.minimo : "";
  calor.replaceChildren();
  /* Ciclo fechado não é falta que ainda dá para recuperar. */
  if (modelo && modelo.cicloEncerrado === true) {
    calor.textContent = "O ciclo chegou ao fim.";
    return;
  }
  if (!guardado.trim()) {
    calor.textContent = "Acontece. O ciclo não acabou.";
    return;
  }
  var intro = document.createElement("span");
  intro.className = "calor-intro";
  /* A tela da volta não mostra o cartão: o nome diz de qual missão é o mínimo. */
  var nome = typeof modelo.titulo === "string" ? modelo.titulo.trim() : "";
  intro.textContent = "Acontece. O ciclo não acabou. " + (nome ? "Em “" + nome + "”, o" : "O") + " mínimo de hoje:";
  var forte = document.createElement("strong");
  forte.className = "calor-minimo";
  forte.textContent = guardado;
  calor.appendChild(intro);
  calor.appendChild(forte);
}

function pintarAcoesRecuperacao(modelo, semRede) {
  var acoes = document.getElementById("acoes-recuperacao");
  var extra = comMissao(buscaDaTela(), modelo);
  acoes.replaceChildren();
  if (modelo.cicloEncerrado !== true) {
    if (semRede && !modelo.hojeFeito) {
      acoes.appendChild(botaoRegistrarSemRede("alerta-registro-recuperacao", modelo));
    } else {
      var link = document.createElement("a");
      link.className = "btn btn-primario";
      link.id = "btn-registrar";
      link.href = "checkin.html" + extra;
      rotularRegistrar(link, modelo);
      acoes.appendChild(link);
    }
  }
  if (modelo.cicloEncerrado !== true && podeDiaDificil(modelo)) {
    var dificil = document.createElement("a");
    dificil.className = "btn btn-texto link-dificil";
    dificil.id = "link-dificil";
    dificil.href = "dia-dificil.html" + extra;
    dificil.textContent = "Hoje é dia difícil";
    acoes.appendChild(dificil);
  }
  var missao = document.createElement("a");
  missao.className = "btn btn-texto link-missao";
  missao.id = "link-missao";
  missao.href = "missao.html" + extra;
  missao.textContent = "Ver a missão";
  acoes.appendChild(missao);
}

function pintarRecuperacao(modelo, semRede) {
  marcarOrigemRecuperacao();
  var titulo = document.getElementById("titulo-recuperacao");
  if (titulo) {
    titulo.textContent = modelo && modelo.cicloEncerrado === true
      ? "O ciclo já terminou."
      : "Hoje ainda dá para voltar";
  }
  pintarRegua(modelo, "regua-recuperacao", "dia-numero-recuperacao");
  var fato = document.getElementById("fato-falta");
  var frase = textoDaFalta(modelo);
  if (frase) {
    fato.hidden = false;
    fato.textContent = frase;
  } else {
    fato.hidden = true;
    fato.textContent = "";
  }
  pintarCalor(modelo);
  esconderAlertaRegistro();
  pintarAcoesRecuperacao(modelo, semRede);
  levarUrsoPara("vista-recuperacao");
  pintarUrso(modelo, semRede);
  mostrarVista("recuperacao");
  mostrarFaixaRede(!!semRede);
  NexusAbas.focar(document.getElementById("titulo-recuperacao"));
  NexusAbas.concluirRolagem();
}

function pintarDia(modelo, semRede) {
  pintarAvisoDeVolta();
  pintarRegua(modelo, "regua", "dia-numero");
  pintarBrio(modelo);
  document.getElementById("titulo-missao").textContent = modelo.titulo;
  if (window.NexusDias) NexusDias.pintarComecouEm(document.getElementById("inicio-missao"), modelo.inicio);
  var blocoMinimo = document.getElementById("bloco-minimo");
  var minimo = document.getElementById("minimo");
  var livre = modelo.diaLivre === true && !modelo.hojeFeito;
  if (modelo.minimo && !livre) {
    blocoMinimo.hidden = false;
    minimo.textContent = modelo.minimo;
  } else {
    blocoMinimo.hidden = true;
    minimo.textContent = "";
  }
  pintarEstado(modelo, semRede);

  /* Registrar ontem (Parte 3): só se ontem era dia da missão e ficou sem
     registro, até as 12h, e hoje ainda não feito. O servidor decide de novo. */
  var cartaoOntem = document.getElementById("cartao-ontem");
  if (cartaoOntem) {
    var mostrarOntem = podeRegistrarOntem(modelo);
    cartaoOntem.hidden = !mostrarOntem;
    /* Com 2 ou mais missões, a pergunta diz de qual. */
    var nomeOntem = modelo.varias === true && typeof modelo.titulo === "string" ? modelo.titulo.trim() : "";
    document.getElementById("cartao-ontem-titulo").textContent = nomeOntem
      ? TEXTO_ONTEM_DE.replace("{missao}", function () { return nomeOntem; })
      : TEXTO_ONTEM;
    if (mostrarOntem) {
      var extraOntem = NexusAbas.busca(["tema", "cenario", "rede"]);
      var comMissaoOntem = (extraOntem ? extraOntem + "&" : "?") + "missao=" + encodeURIComponent(modelo.id) + "&for_day=yesterday";
      document.getElementById("btn-registrar-ontem").href = "checkin.html" + comMissaoOntem;
      document.getElementById("btn-nao-ontem").href = "recuperacao.html" + comMissaoOntem;
    }
  }

  pintarParar(modelo);

  /* «Quando e onde» (Parte 5): linha curta, só se existir. */
  var combinado = document.getElementById("combinado");
  if (combinado) {
    var onde = typeof modelo.combinado === "string" ? modelo.combinado.trim() : "";
    combinado.hidden = !onde;
    combinado.textContent = onde ? "Quando e onde: " + onde : "";
  }

  var proximo = document.getElementById("linha-proximo");
  var nomeProximo = livre ? NexusDias.proximoNome(modelo.diasSemana, modelo.semanaDia1, modelo.dia, modelo.duracao) : "";
  if (nomeProximo) {
    proximo.hidden = false;
    proximo.textContent = NexusDias.preencher(NexusDias.TEXTOS.proximoDia, { dia: nomeProximo });
  } else {
    proximo.hidden = true;
    proximo.textContent = "";
  }

  var par = document.getElementById("linha-par");
  par.replaceChildren();
  if (modelo.parNome) {
    par.hidden = false;
    var frase = document.createElement("span");
    frase.textContent = modelo.parNome + " já registrou o dia de hoje.";
    par.appendChild(icone("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0"));
    par.appendChild(frase);
  } else {
    par.hidden = true;
  }

  var escrever = document.getElementById("link-escrever");
  if (escrever) {
    var apelido = modelo.hojeFeito === true ? apelidoSeguro(modelo.apelidoPar) : "";
    if (apelido && window.NexusChat) {
      var extraEscrita = NexusAbas.busca(["tema", "cenario", "rede"]);
      escrever.href = "conversa.html" + (extraEscrita ? extraEscrita + "&" : "?") + "missao=" + encodeURIComponent(modelo.id) + "&apoio=1";
      escrever.textContent = NexusChat.preencher(NexusChat.TEXTOS.escreverPara, { apelido: apelido });
      escrever.setAttribute("aria-label", escrever.textContent);
      escrever.hidden = false;
    } else {
      escrever.hidden = true;
      escrever.textContent = "";
      escrever.removeAttribute("aria-label");
    }
  }

  document.getElementById("linha-espera").hidden = !modelo.esperando;

  var dificeis = document.getElementById("linha-dificeis");
  if (!livre && typeof modelo.restantes === "number" && modelo.restantes > 0) {
    dificeis.hidden = false;
    dificeis.textContent = modelo.restantes === 1
      ? "Ainda dá para usar 1 dia difícil nesta missão."
      : "Ainda dá para usar " + modelo.restantes + " dias difíceis nesta missão.";
  } else {
    dificeis.hidden = true;
    dificeis.textContent = "";
  }

  esconderAlertaRegistro();
  pintarAcao(modelo, semRede);
  pintarRecomeco(modelo);
  if (window.NexusAssistente) window.NexusAssistente.preparar(modelo, semRede, missoesDoDia);
  mostrarVista("dia");
  mostrarFaixaRede(!!semRede);
  NexusAbas.focar(document.getElementById("titulo-hoje"));
  NexusAbas.concluirRolagem();
}

/* As missões do dia (2 ou 3) quando há várias; senão null. O Grande Irmão
   usa esta lista para «Trocar missão». */
var missoesDoDia = null;

/* Registrar ontem (Parte 3): até as 12h, com ontem sem registro e hoje ainda
   aberto. Nesse caso o cartão toma o lugar da tela de recuperação (que volta
   depois das 12h). O servidor valida de novo. */
function podeRegistrarOntem(modelo) {
  if (!modelo) return false;
  if (modelo.missedYesterday !== true) return false;
  if (modelo.hojeFeito === true || modelo.diaLivre === true) return false;
  var faltas = typeof modelo.missedBefore === "number" ? modelo.missedBefore : 0;
  if (faltas > 1) return false;
  return new Date().getHours() < 12;
}

function abrirModelo(modelo, semRede, varias) {
  missoesDoDia = Array.isArray(varias) && varias.length >= 2 ? varias : null;
  if (modelo.recuperacao && modelo.diaLivre !== true && !podeRegistrarOntem(modelo)) {
    pintarRecuperacao(modelo, semRede);
  } else {
    limparOrigemRecuperacao();
    pintarDia(modelo, semRede);
  }
  if (missoesDoDia) pintarVarias(missoesDoDia, modelo, semRede);
  else esconderVarias();
}

function abrirOffline() {
  var guardado = lerCache();
  if (!guardado) {
    mostrarFalha("rede", TEXTO_SEM_REDE);
    return;
  }
  if (fimDoCiclo(guardado.status, guardado.dia, guardado.duracao) && !consumirAdiamentoDoFim()) {
    irParaOFim();
    return;
  }
  var linhas = lerCacheVarias(guardado);
  if (linhas && linhas.length >= 2) guardado.varias = true;
  abrirModelo(guardado, true, linhas);
}

function falhou(resultado) {
  if (resultado && resultado.semRede) {
    abrirOffline();
    return;
  }
  mostrarFalha("falha", TEXTO_ERRO);
}

/* ---------- Várias missões (decisão de 30/11; spec da Clara de 01/12) ----------
   Com 2 ou 3 missões: a primeira com dia hoje e sem registro vem aberta (o desenho de
   sempre, com a única luz), as outras ficam numa linha cada, e uma frase de
   contagem no topo. Com uma missão, o Hoje fica como era. */

function ativasDe(lista) {
  return Array.isArray(lista)
    ? lista.filter(function (m) { return m && (m.status === "active" || m.status === "waiting") && m.id != null; })
    : [];
}

function pendente(modelo) {
  return !modelo.hojeFeito && modelo.diaLivre !== true;
}

/* Tem dia hoje: dia da missão, ou dia livre já registrado (como no Grande Irmão). */
function temDiaHoje(modelo) {
  return modelo.diaLivre !== true || modelo.hojeFeito === true;
}

/* Qual missão vem aberta no topo (Clara, 06/12, depois do PR 82): a primeira
   com dia hoje e ainda sem registro; sem nenhuma pendente, a primeira com dia
   hoje (já registrada); só com todas em dia livre, a primeira. Uma missão em
   dia livre nunca fica aberta no lugar de outra que tem dia hoje. */
function escolherAberta(modelos) {
  return modelos.filter(pendente)[0] || modelos.filter(temDiaHoje)[0] || modelos[0];
}

function textoDaContagem(modelos) {
  var doDia = modelos.filter(function (m) { return m.diaLivre !== true || m.hojeFeito; });
  if (!doDia.length) return "";
  var feitas = doDia.filter(function (m) { return m.hojeFeito; }).length;
  if (feitas === doDia.length) return TEXTO_TUDO;
  return TEXTO_CONTAGEM.replace("{n}", String(feitas)).replace("{total}", String(doDia.length));
}

function linhaDaMissao(modelo, semRede) {
  var item = document.createElement("li");
  item.className = "linha-outra";
  var textos = document.createElement("div");
  textos.className = "linha-outra-textos";
  var nome = document.createElement("p");
  nome.className = "linha-outra-nome";
  nome.textContent = modelo.titulo;
  textos.appendChild(nome);
  var livre = modelo.diaLivre === true && !modelo.hojeFeito;
  if (modelo.minimo && !livre && !modelo.hojeFeito) {
    var minimo = document.createElement("p");
    minimo.className = "linha-outra-minimo";
    minimo.textContent = modelo.minimo;
    textos.appendChild(minimo);
  }
  item.appendChild(textos);
  if (livre || modelo.hojeFeito) {
    var estado = document.createElement("p");
    estado.className = "linha-outra-estado";
    var texto = document.createElement("span");
    if (livre) {
      texto.textContent = TEXTO_LIVRE_LINHA;
      estado.appendChild(texto);
    } else {
      var neutro = registroNeutro(modelo, semRede);
      var dificil = !neutro && hojeEhDificil(modelo);
      if (neutro) estado.classList.add("linha-outra-neutra");
      texto.textContent = dificil ? TEXTO_DIFICIL_LINHA : TEXTO_REGISTRADO;
      estado.appendChild(icone(neutro ? DESENHO_PONTO : dificil ? DESENHO_LUA : DESENHO_CHECK));
      estado.appendChild(texto);
    }
    item.appendChild(estado);
    return item;
  }
  var rotulo = TEXTO_REGISTRAR_DE.replace("{missao}", function () { return modelo.titulo; });
  if (semRede) {
    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn btn-secundario btn-registrar-linha";
    botao.textContent = TEXTO_REGISTRAR_CURTO;
    botao.setAttribute("aria-label", rotulo);
    botao.addEventListener("click", function () {
      var alerta = document.getElementById("alerta-registro-linhas");
      alerta.hidden = true;
      alerta.replaceChildren();
      window.setTimeout(function () {
        mostrarAviso(alerta, "rede", TEXTO_REGISTRO_OFF);
      }, 50);
    });
    item.appendChild(botao);
    return item;
  }
  var link = document.createElement("a");
  link.className = "btn btn-secundario btn-registrar-linha";
  link.href = "checkin.html" + comMissao(NexusAbas.busca(["tema", "cenario", "ia"]), modelo);
  link.textContent = TEXTO_REGISTRAR_CURTO;
  link.setAttribute("aria-label", rotulo);
  item.appendChild(link);
  return item;
}

function esconderVarias() {
  var contagem = document.getElementById("contagem-missoes");
  contagem.hidden = true;
  contagem.textContent = "";
  var bloco = document.getElementById("bloco-varias");
  bloco.hidden = true;
  document.getElementById("outras-missoes").replaceChildren();
}

/* Depois de registrar uma missão (checkin.html marca), o foco vai para a
   missão aberta agora e a contagem é anunciada (aria-live). */
function consumirRegistro() {
  try {
    if (sessionStorage.getItem(CHAVE_REGISTROU) === "1") {
      sessionStorage.removeItem(CHAVE_REGISTROU);
      return true;
    }
  } catch (erro) {}
  return false;
}

function pintarVarias(modelos, aberta, semRede) {
  var outras = modelos.filter(function (m) { return m !== aberta; });
  var lista = document.getElementById("outras-missoes");
  lista.replaceChildren();
  outras.forEach(function (m) { lista.appendChild(linhaDaMissao(m, semRede)); });
  var alerta = document.getElementById("alerta-registro-linhas");
  alerta.hidden = true;
  alerta.replaceChildren();
  var bloco = document.getElementById("bloco-varias");
  /* O bloco fica na vista aberta: antes da conversa no dia, no fim na recuperação. */
  var naRecuperacao = !document.getElementById("vista-recuperacao").hidden;
  if (naRecuperacao) {
    document.getElementById("vista-recuperacao").appendChild(bloco);
  } else {
    var conversa = document.getElementById("assistente");
    conversa.parentNode.insertBefore(bloco, conversa);
  }
  bloco.hidden = outras.length === 0;
  var contagem = document.getElementById("contagem-missoes");
  var frase = textoDaContagem(modelos);
  var registrou = consumirRegistro();
  contagem.hidden = !frase;
  if (registrou) {
    /* Esvaziar e preencher de novo faz o leitor de tela ler a conta nova. */
    contagem.textContent = "";
    window.setTimeout(function () { contagem.textContent = frase; }, 120);
    var alvo = naRecuperacao ? document.getElementById("titulo-recuperacao") : document.getElementById("titulo-missao");
    if (alvo) NexusAbas.focar(alvo);
  } else {
    contagem.textContent = frase;
  }
}

function guardarCacheVarias(modelos, aberta) {
  try {
    localStorage.setItem(CHAVE_CACHE_VARIAS, JSON.stringify({
      versao: 1,
      proprios: true,
      aberta: aberta.id,
      linhas: modelos.map(function (m) {
        return {
          id: m.id, titulo: m.titulo, minimo: m.minimo, hojeFeito: m.hojeFeito === true,
          diaLivre: m.diaLivre === true, dia: m.dia, dificeis: Array.isArray(m.dificeis) ? m.dificeis : [],
          modo: m.modo, duracao: m.duracao
        };
      })
    }));
  } catch (erro) {}
}

function apagarCacheVarias() {
  try { localStorage.removeItem(CHAVE_CACHE_VARIAS); } catch (erro) {}
}

/* Sem internet: as linhas guardadas, só se a aberta for a mesma do cache. */
function lerCacheVarias(aberta) {
  try {
    var dados = JSON.parse(localStorage.getItem(CHAVE_CACHE_VARIAS) || "null");
    if (!dados || dados.versao !== 1 || !Array.isArray(dados.linhas) || !aberta || dados.aberta !== aberta.id) return null;
    return dados.linhas.filter(function (l) { return l && typeof l.titulo === "string"; }).map(function (l) {
      if (l.id === aberta.id) return aberta;
      return Object.assign({ varias: true }, l);
    });
  } catch (erro) {
    return null;
  }
}

async function carregar() {
  var meu = ++ciclo;
  /* Antes de guardar o novo: o aviso «a dupla acabou» compara com este. */
  var cacheAntigo = lerCache();
  esconderVarias();
  mostrarVista("carregando");
  if (semRedeAgora()) {
    abrirOffline();
    return;
  }

  var lista = await NexusApi.listarMissoes();
  if (meu !== ciclo) return;
  if (!lista.ok) {
    falhou(lista);
    return;
  }

  var minhas = NexusAbas.missoesMinhas(lista.dados);
  NexusRegistro.esquecerDoOutro(lista.dados);
  var resumo = escolherMissao(minhas);
  if (!resumo) {
    apagarCacheVarias();
    if (primeiraConcluida(minhas) && !consumirAdiamentoDoFim()) {
      irParaOFim();
      return;
    }
    pintarUrsoDaVazia(lista.dados);
    mostrarVista("vazia");
    document.getElementById("btn-comecar").href = "onboarding.html" + NexusAbas.busca(["tema"]);
    NexusAbas.focar(document.getElementById("titulo-hoje"));
    NexusAbas.concluirRolagem();
    return;
  }

  /* A missão escolhida primeiro (como antes), depois as outras ativas. */
  var ativas = ativasDe(minhas);
  var ordem = [resumo].concat(ativas.filter(function (m) { return String(m.id) !== String(resumo.id); })).slice(0, 3);
  var pedidos = [];
  ordem.forEach(function (m) {
    pedidos.push(NexusApi.obterMissao(m.id), NexusApi.progressoDaMissao(m.id), NexusApi.sequenciaDaMissao(m.id));
  });
  pedidos.push(window.NexusApi && NexusApi.meuMerito ? NexusApi.meuMerito() : Promise.resolve({ ok: false }));
  var respostas = await Promise.all(pedidos);
  if (meu !== ciclo) return;
  var i;
  for (i = 0; i < ordem.length * 3; i++) {
    if (!respostas[i].ok) {
      var comRede = respostas.slice(0, ordem.length * 3).filter(function (r) { return r.semRede; })[0];
      falhou(comRede || respostas[i]);
      return;
    }
  }
  var merito = respostas[ordem.length * 3];
  if (window.NexusTituloNovo && merito && merito.ok) {
    NexusTituloNovo.acompanhar(merito.dados && merito.dados.title);
  }
  var modelos = [];
  for (i = 0; i < ordem.length; i++) {
    var missao = respostas[i * 3].dados;
    if (!missao || typeof missao !== "object") {
      mostrarFalha("falha", TEXTO_ERRO);
      return;
    }
    var m = modeloDe(missao, respostas[i * 3 + 1].dados, respostas[i * 3 + 2].dados);
    m.missaoBruta = missao;
    modelos.push(m);
  }
  var primeiro = modelos[0];
  if (fimDoCiclo(primeiro.status, primeiro.dia, primeiro.duracao) && !consumirAdiamentoDoFim()) {
    guardarCache(primeiro);
    irParaOFim();
    return;
  }
  /* O ciclo que terminou fica com a tela do Dia 30, não vira linha aqui. */
  var doDia = modelos.filter(function (m, k) { return k === 0 || !fimDoCiclo(m.status, m.dia, m.duracao); });
  var varias = doDia.length >= 2;
  var aberta = escolherAberta(doDia);
  doDia.forEach(function (m) { m.varias = varias; });
  guardarCache(aberta);
  if (varias) guardarCacheVarias(doDia, aberta);
  else apagarCacheVarias();
  abrirModelo(aberta, false, varias ? doDia : null);
  mostrarAvisoDupla(cacheAntigo, aberta.missaoBruta);
  agendarAceno([aberta].concat(doDia.filter(function (m) { return m !== aberta; })));
  pintarMensagemNova(aberta.missaoBruta, meu);
}

/* A dupla acabou (Parte 3): a missão guardada era Duo com par e agora vem sem
   par. Só no aparelho. Quem saiu/continuou Solo/bloqueou já marcou como vista. */
var missaoDoAvisoDupla = 0;

function esconderAvisoDupla() {
  var caixa = document.getElementById("aviso-dupla-fim");
  if (caixa) caixa.hidden = true;
  document.body.classList.remove("com-aviso-dupla");
  missaoDoAvisoDupla = 0;
}

function mostrarAvisoDupla(cacheAntigo, missao) {
  var A = window.NexusAvisoDupla;
  var caixa = document.getElementById("aviso-dupla-fim");
  if (!A || !caixa) return;
  var idAgora = missao ? Number(missao.id) || 0 : 0;
  if (!A.decidir(cacheAntigo, missao, A.vistasDoAparelho())) {
    /* Só escondo se era de OUTRA missão: uma segunda leitura da mesma não apaga o aviso. */
    if (missaoDoAvisoDupla && missaoDoAvisoDupla !== idAgora) esconderAvisoDupla();
    return;
  }
  document.getElementById("aviso-dupla-titulo").textContent = A.TEXTOS.titulo;
  document.getElementById("aviso-dupla-texto").textContent = A.TEXTOS.texto;
  document.getElementById("btn-entendi-dupla").textContent = A.TEXTOS.botao;
  missaoDoAvisoDupla = Number(missao.id) || 0;
  caixa.hidden = false;
  /* Prioridade: com a faixa da dupla na tela, o recomeço não aparece. */
  var recomeco = document.getElementById("recomeco");
  if (recomeco) recomeco.hidden = true;
  /* Em tela estreita o urso decorativo sai para a faixa caber acima dos botões fixos. */
  document.body.classList.add("com-aviso-dupla");
}

/* Chat: «Mensagem nova de [apelido].» só quando a outra pessoa escreveu
   depois da última vez que a conversa foi aberta neste aparelho. Sem par,
   sem mensagem nova ou com erro: nada aparece (Hoje fica igual). */
async function pintarMensagemNova(missao, meu) {
  var linha = document.getElementById("linha-mensagem");
  var X = window.NexusChat;
  linha.hidden = true;
  linha.textContent = "";
  if (!X || !X.temPar(missao) || semRedeAgora()) return;
  var lista = await NexusApi.listarMensagens(missao.id);
  if (meu !== ciclo || !lista.ok || !lista.dados || !Array.isArray(lista.dados.messages)) return;
  if (X.contarNovas(missao.id, lista.dados.messages) < 1) return;
  var nome = X.nomeDoOutro(missao);
  if (!nome) return;
  var extra = NexusAbas.busca(["tema", "cenario", "rede"]);
  linha.href = "conversa.html" + (extra ? extra + "&" : "?") + "missao=" + encodeURIComponent(missao.id);
  linha.textContent = X.preencher(X.TEXTOS.mensagemNova, { nome: nome });
  linha.hidden = false;
}

function atualizarBarra() {
  var tema = document.documentElement.getAttribute("data-theme");
  var escuro = tema !== "light";
  var meta = document.getElementById("cor-da-barra");
  if (meta) meta.setAttribute("content", escuro ? "#000000" : "#0B5F52");
}

/* O atalho do Hoje saiu: a comunidade agora é a 3.ª aba. */

function iniciar() {
  window.NEXUS_CENARIO = cenarioDaPagina();
  /* Moedas: confere a forma da trilha em silêncio (sem internet, fica a guardada). */
  if (window.NexusForma && !semRedeAgora()) NexusForma.conferir();
  NexusAbas.montar("hoje");
  window.addEventListener("resize", lugarDoBotao);
  ursoPodePular = lerSinalDoUrso();
  ursoPodeDizerSim = nexusLerUrsoSim() && !veioDaAjuda();
  document.getElementById("btn-tentar").addEventListener("click", function () {
    carregar();
  });
  document.getElementById("btn-entendi-dupla").addEventListener("click", function () {
    if (window.NexusAvisoDupla && missaoDoAvisoDupla > 0) NexusAvisoDupla.marcarVista(missaoDoAvisoDupla);
    esconderAvisoDupla();
    NexusAbas.focar(document.getElementById("titulo-hoje"));
  });
  if (window.NexusParar) NexusParar.aplicar(document);
  /* Parte 5: os botões dos cartões leem o modelo que está na tela. */
  document.getElementById("btn-fechar-troca").addEventListener("click", function () {
    var m = ultimoModeloParar;
    if (m) fecharConvite(m.id);
    document.getElementById("cartao-troca").hidden = true;
    NexusAbas.focar(document.getElementById("titulo-hoje"));
  });
  document.getElementById("btn-entendi-troca").addEventListener("click", function () {
    var m = ultimoModeloParar;
    if (m && window.NexusParar) NexusParar.marcarTrocaVista(m);
    document.getElementById("cartao-duo-troca").hidden = true;
    NexusAbas.focar(document.getElementById("titulo-hoje"));
  });
  NexusAbas.focar(document.getElementById("titulo-hoje"));
  atualizarBarra();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
  carregar();
}

iniciar();
