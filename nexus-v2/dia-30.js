/* Tela 10. O ciclo da missão (7, 14 ou 30 dias) chegou ao fim.
   O título usa duration_days: «Os 7 dias chegaram ao fim» (auditoria de 06/12, item 6).
   Só abre quando o dia passou de duration_days ou o status é completed.
   Antes disso, volta para o Hoje.
   N é a contagem de check-ins completed desta pessoa, como no Hoje.
   Continuar pede POST /api/missions/:id/extend com { days: 36 }.
   Essa rota ainda não existe no servidor. Sem sucesso, a tela não diz que abriu.
   Encerrar não chama o servidor: não há rota de fim de ciclo no api.js.
   A Porta Aberta não entra neste corte. */

var CHAVE_USUARIO = "nexus_v2_user";
var CHAVE_CACHE = "nexus_v2_dia30";
var CHAVE_HOJE = "nexus_v2_hoje";

/* O urso do Dia 30 anima uma vez por missão. A chave só é gravada quando a
   missão terminou e o urso está visível: no claro ele é so-escuro, e a vez
   não é gasta. */
function animarUrsoDoFim() {
  var urso = document.querySelector(".urso-dia30");
  if (!urso || !modeloAtual || modeloAtual.id == null) return;
  var reduzido = false;
  try { reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (erro) { reduzido = false; }
  if (reduzido || !nexusAnimacoesLigadas() || nexusUrsoParadoHoje()) return;
  if (getComputedStyle(urso).display === "none") return;
  try {
    var chave = "nexus_v2_urso_fim_" + modeloAtual.id;
    if (localStorage.getItem(chave)) return;
    localStorage.setItem(chave, "1");
  } catch (erro) { return; }
  urso.classList.add("urso-anima");
}

document.addEventListener("DOMContentLoaded", animarUrsoDoFim);
var CHAVE_ADIAR_FIM = "nexus_v2_adiar_fim";
var MS_DIA = 24 * 60 * 60 * 1000;
var TEXTO_ERRO_ABRIR = "Não foi possível abrir o fim do ciclo. Tente de novo.";
var TEXTO_ERRO_CONTINUAR = "Não foi possível abrir os próximos 36 dias. Tente de novo.";
var TEXTO_SEM_REDE = "Sem internet. O ciclo já terminou; continuar fica para quando a conexão voltar.";
var TEXTO_CUMPRIU = "Palavra cumprida neste ciclo.";
var TEXTO_FALHAS = "Houve dias sem registro, e você chegou ao fim mesmo assim.";
/* Trilha (spec da Clara, seção 8): a segunda frase diz só o que é verdade. */
var TEXTO_UMA_FALTA = "Houve 1 dia sem registro, e você chegou ao fim mesmo assim.";
var TEXTO_FALTAS = "Houve {n} dias sem registro, e você chegou ao fim mesmo assim.";
var TEXTO_CONTINUAR = "Continuar mais 36 dias";
var TEXTO_ABRINDO = "Abrindo…";
var ciclo = 0;
var modeloAtual = null;

function cenarioDaPagina() {
  try {
    return new URLSearchParams(location.search).get("cenario") || "";
  } catch (erro) {
    return "";
  }
}

function semRedeAgora() {
  var rede = "";
  try {
    rede = new URLSearchParams(location.search).get("rede") || "";
  } catch (erro) {
    rede = "";
  }
  return rede === "off" || navigator.onLine === false;
}

function buscaDaTela(chaves) {
  return NexusAbas.busca(chaves || ["tema", "cenario", "rede", "ia"]);
}

function irParaHoje() {
  location.replace("hoje.html" + buscaDaTela());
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
  /* O mesmo teto do Hoje: 30 dias e mais 36 ainda aparecem por inteiro. */
  return Math.min(Math.floor(n), 96);
}

function cicloEncerrado(status, dia, duracao) {
  if (status === "completed") return true;
  var d = Number(dia);
  var n = Number(duracao);
  if (!isFinite(d) || !isFinite(n)) return false;
  return d > n;
}

function nomeLocal() {
  try {
    var bruto = localStorage.getItem(CHAVE_USUARIO);
    if (!bruto) return "";
    var usuario = JSON.parse(bruto);
    return usuario && typeof usuario.username === "string" ? usuario.username : "";
  } catch (erro) {
    return "";
  }
}

function grupos(progresso) {
  if (!progresso || typeof progresso.progress !== "object" || !progresso.progress) return [];
  return Object.keys(progresso.progress).map(function (chave) {
    var grupo = progresso.progress[chave];
    return {
      username: grupo && typeof grupo.username === "string" ? grupo.username : "",
      checkins: grupo && Array.isArray(grupo.checkins) ? grupo.checkins : []
    };
  });
}

function normalizar(checkins) {
  var saida = [];
  checkins.forEach(function (item) {
    if (!item) return;
    var dia = Number(item.day);
    if (!isFinite(dia)) return;
    var temDificil = item.difficult === true || item.difficult === false || item.is_difficult === true || item.is_difficult === false;
    saida.push({
      day: dia,
      completed: item.completed === true,
      difficult: item.difficult === true || item.is_difficult === true,
      temDificil: temDificil
    });
  });
  return saida;
}

/* O mesmo recorte do Hoje: os check-ins desta pessoa, não os do par. */
function checkinsMeus(missao, progresso) {
  var lista = grupos(progresso);
  var meuNome = nomeLocal();
  var i;
  if (meuNome) {
    for (i = 0; i < lista.length; i++) {
      if (lista[i].username === meuNome) return normalizar(lista[i].checkins);
    }
  }
  var dono = missao && typeof missao.user_name === "string" ? missao.user_name : "";
  if (dono && (!meuNome || meuNome === dono)) {
    for (i = 0; i < lista.length; i++) {
      if (lista[i].username === dono) return normalizar(lista[i].checkins);
    }
  }
  var par = missao && typeof missao.partner_name === "string" ? missao.partner_name : "";
  var outros = lista.filter(function (grupo) {
    return !par || grupo.username !== par;
  });
  if (outros.length === 1) return normalizar(outros[0].checkins);
  return [];
}

/* Cada dia completed entra uma vez, só dentro do ciclo.
   dificeis fica null quando o servidor não manda o campo. */
function resumirDias(meus, duracao) {
  var vistos = {};
  var dias = [];
  var dificeis = [];
  var temDificil = false;
  (meus || []).forEach(function (item) {
    if (!item) return;
    if (item.temDificil) temDificil = true;
    if (item.completed !== true) return;
    var dia = Number(item.day);
    if (!isFinite(dia) || dia < 1 || dia > duracao || vistos[dia]) return;
    vistos[dia] = true;
    dias.push(dia);
    if (item.difficult === true) dificeis.push(dia);
  });
  return {
    dias: dias,
    dificeis: temDificil ? dificeis : null,
    registrados: dias.length
  };
}

function escolherAtiva(lista) {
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

function escolherConcluida(lista) {
  if (!Array.isArray(lista)) return null;
  var i;
  for (i = 0; i < lista.length; i++) {
    if (lista[i] && lista[i].status === "completed") return lista[i];
  }
  return null;
}

/* ?missao=ID (Minhas missões): quem tem outra missão ativa chega à que terminou.
   Só uma missão da própria pessoa, na lista dela, e já terminada. */
function pediuMissao() {
  try {
    return new URLSearchParams(location.search).has("missao");
  } catch (erro) {
    return false;
  }
}

function escolherTerminadaPedida(lista) {
  var pedida = NexusAbas.missaoPedida();
  if (!pedida || !Array.isArray(lista)) return null;
  for (var i = 0; i < lista.length; i++) {
    var m = lista[i];
    if (m && String(m.id) === pedida) return missaoTerminada(m) ? m : null;
  }
  return null;
}

/* Abandonada não conta: o dia dela passa da duração, mas o ciclo não terminou. */
function missaoTerminada(missao) {
  if (missao.status !== "completed" && missao.status !== "active") return false;
  return NexusAbas.missaoMinha(missao) && cicloEncerrado(missao.status, numeroDoDia(missao), duracaoDe(missao));
}

/* Com ?missao=, a cópia guardada só serve se for a da missão pedida. */
function copiaParaAbrir() {
  var copia = lerCache();
  if (!copia || !cicloEncerrado(copia.status, copia.dia, copia.duracao)) return null;
  if (pediuMissao() && (!NexusAbas.missaoPedida() || String(copia.id) !== NexusAbas.missaoPedida())) return null;
  return copia;
}

function icone(tipo) {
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
  traco.setAttribute("d", tipo === "rede"
    ? "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18"
    : "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01");
  svg.appendChild(traco);
  return svg;
}

function mostrarAviso(el, tipo, texto) {
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  el.className = "alerta alerta-rede";
  el.setAttribute("role", "alert");
  el.setAttribute("aria-live", "assertive");
  el.tabIndex = -1;
  el.replaceChildren(icone(tipo), paragrafo);
  el.hidden = false;
}

function esconderAviso(el) {
  if (!el) return;
  el.hidden = true;
  el.replaceChildren();
}

function mostrarVista(qual) {
  document.getElementById("vista-carregando").hidden = qual !== "carregando";
  document.getElementById("vista-erro").hidden = qual !== "erro";
  document.getElementById("vista-fim").hidden = qual !== "fim";
  document.getElementById("conteudo").setAttribute("aria-busy", qual === "carregando" ? "true" : "false");
}

function mostrarFalha(tipo, texto) {
  mostrarVista("erro");
  mostrarAviso(document.getElementById("alerta-erro"), tipo, texto);
  NexusAbas.focar(document.getElementById("alerta-erro"));
}

/* Título com o número da missão, não «30» fixo. Só troca o número.
   Cache antigo sem duração: o mesmo padrão de duracaoDe (30). */
function diasDoTitulo(duracao) {
  var n = Number(duracao);
  return isFinite(n) && n >= 1 ? String(Math.floor(n)) : "30";
}

function textoDoTitulo(duracao) {
  return "Os " + diasDoTitulo(duracao) + " dias chegaram ao fim";
}

function textoDaAba(duracao) {
  return "Os " + diasDoTitulo(duracao) + " dias — Nexus";
}

function textoDoFato(n, duracao) {
  return "Você registrou " + n + " de " + duracao + " dias.";
}

function guardarCache(modelo) {
  try {
    localStorage.setItem(CHAVE_CACHE, JSON.stringify({
      versao: 2,
      id: modelo.id,
      status: modelo.status,
      dia: modelo.dia,
      duracao: modelo.duracao,
      registrados: modelo.registrados,
      dias: modelo.dias,
      dificeis: modelo.dificeis,
      diasSemana: modelo.diasSemana || null,
      semanaDia1: typeof modelo.semanaDia1 === "number" ? modelo.semanaDia1 : null
    }));
  } catch (erro) {}
}

function lerCacheProprio() {
  try {
    var bruto = localStorage.getItem(CHAVE_CACHE);
    if (!bruto) return null;
    var dados = JSON.parse(bruto);
    if (!dados || dados.versao !== 2 || typeof dados.registrados !== "number" || !Array.isArray(dados.dias)) return null;
    return dados;
  } catch (erro) {
    return null;
  }
}

function lerCacheDoHoje() {
  try {
    var bruto = localStorage.getItem(CHAVE_HOJE);
    if (!bruto) return null;
    var dados = JSON.parse(bruto);
    if (!dados || dados.versao !== 1 || !Array.isArray(dados.feitos)) return null;
    var duracao = Number(dados.duracao);
    if (!isFinite(duracao) || duracao < 1) duracao = 30;
    var resumo = resumirDias(dados.feitos.map(function (dia) {
      return { day: dia, completed: true, difficult: false, temDificil: Array.isArray(dados.dificeis) };
    }), duracao);
    if (Array.isArray(dados.dificeis)) {
      resumo.dificeis = dados.dificeis.filter(function (dia) {
        return resumo.dias.indexOf(dia) !== -1;
      });
    }
    return {
      versao: 2,
      id: dados.id,
      status: typeof dados.status === "string" ? dados.status : "",
      dia: dados.dia,
      duracao: duracao,
      registrados: resumo.registrados,
      dias: resumo.dias,
      dificeis: resumo.dificeis
    };
  } catch (erro) {
    return null;
  }
}

function lerCache() {
  return lerCacheProprio() || lerCacheDoHoje();
}

/* A trilha inteira e real (trilha.js): com as faltas e os dias livres.
   O último quadrado recebe o único halo maior da tela. */
function dadosDaTrilha(modelo) {
  var duracao = modelo.duracao;
  var daMissao = NexusDias.verificador(modelo.diasSemana || null, modelo.semanaDia1);
  return {
    duracao: duracao,
    hoje: duracao + 1,
    feitos: modelo.dias || [],
    dificeis: Array.isArray(modelo.dificeis) ? modelo.dificeis : [],
    ehLivre: function (dia) { return !daMissao(dia); },
    hojeFeito: true
  };
}

function plural(n, um, outros) {
  return n + " " + (n === 1 ? um : outros);
}

function pintarGrade(modelo) {
  var caixa = document.getElementById("marcas");
  if (!caixa) return null;
  var dados = dadosDaTrilha(modelo);
  NexusTrilha.pintar(caixa, dados);
  var n = NexusTrilha.contagem(dados);
  /* «26 feitos, 2 difíceis, 2 livres e 1 sem registro»: só o que existe. */
  var partes = [plural(n.feitos, "feito", "feitos")];
  if (n.dificeis) partes.push(plural(n.dificeis, "difícil", "difíceis"));
  if (n.livres) partes.push(plural(n.livres, "livre", "livres"));
  if (n.faltas) partes.push(n.faltas + " sem registro");
  var textoContagem = partes.length > 1
    ? partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1]
    : partes[0];
  document.getElementById("contagem").textContent = textoContagem;
  /* Legenda: só os estados que aparecem na trilha. */
  var itens = [["lf", "Feito", n.feitos], ["ld", "Dia difícil", n.dificeis], ["ll", "Dia livre", n.livres], ["lx", "Sem registro", n.faltas]];
  var legenda = document.getElementById("legenda");
  legenda.replaceChildren.apply(legenda, itens.filter(function (i) { return i[2] > 0; }).map(function (i) {
    var li = document.createElement("li");
    var marca = document.createElement("i");
    marca.className = i[0];
    li.append(marca, document.createTextNode(i[1]));
    return li;
  }));
  return n;
}

function textoDoRitmo(faltas) {
  if (!faltas) return TEXTO_CUMPRIU;
  if (faltas === 1) return TEXTO_UMA_FALTA;
  return TEXTO_FALTAS.replace("{n}", String(faltas));
}

function pintarFim(modelo) {
  modeloAtual = modelo;
  animarUrsoDoFim();
  var n = pintarGrade(modelo);
  document.getElementById("titulo").textContent = textoDoTitulo(modelo.duracao);
  document.title = textoDaAba(modelo.duracao);
  document.getElementById("fato").textContent = textoDoFato(modelo.registrados, modelo.duracao);
  /* Dia livre não é falta: a frase segue a contagem real da trilha. */
  document.getElementById("ritmo").textContent = n ? textoDoRitmo(n.faltas) : (modelo.registrados >= modelo.duracao ? TEXTO_CUMPRIU : TEXTO_FALHAS);
  esconderAviso(document.getElementById("aviso-continuar"));
  /* O botão só volta quando a rota /extend existir. Enquanto isso ele
     não está no HTML, e a tela não pode depender dele para abrir. */
  var botao = document.getElementById("btn-continuar");
  if (botao) {
    botao.disabled = false;
    botao.textContent = TEXTO_CONTINUAR;
  }
  mostrarVista("fim");
  /* Campo por campo: nada mais do modelo chega à imagem (lembranca.js). */
  if (window.NexusLembranca) {
    NexusLembranca.mostrar({ duracao: modelo.duracao, dias: modelo.dias, inicio: modelo.inicio, nome: modelo.nome });
  }
  NexusAbas.focar(document.getElementById("titulo"));
}

function definirCarregando(ativo) {
  var botao = document.getElementById("btn-continuar");
  if (!botao) return;
  var form = document.getElementById("vista-fim");
  if (ativo) {
    form.dataset.ocupado = "sim";
    botao.disabled = true;
    botao.textContent = TEXTO_ABRINDO;
    botao.setAttribute("aria-busy", "true");
    return;
  }
  form.dataset.ocupado = "";
  botao.disabled = false;
  botao.textContent = TEXTO_CONTINUAR;
  botao.removeAttribute("aria-busy");
}

/* Sem rota de encerrar. «Agora não» só volta ao Hoje.
   TODO: quando existir a rota de encerrar, voltar o rótulo para
   «Encerrar esta missão» e pedir confirmação de uma frase, como em Sair da conta. */
function agoraNao() {
  try {
    sessionStorage.setItem(CHAVE_ADIAR_FIM, "1");
  } catch (erro) {}
  location.assign("hoje.html" + buscaDaTela(["tema", "cenario", "ia"]));
}

async function continuar() {
  var vista = document.getElementById("vista-fim");
  var aviso = document.getElementById("aviso-continuar");
  var botao = document.getElementById("btn-continuar");
  if (!modeloAtual || vista.dataset.ocupado === "sim" || (botao && botao.disabled) || !botao) return;
  if (semRedeAgora()) {
    mostrarAviso(aviso, "rede", TEXTO_SEM_REDE);
    NexusAbas.focar(aviso);
    return;
  }
  var saiu = false;
  definirCarregando(true);
  try {
    var resultado = await NexusApi.estenderMissao(modeloAtual.id);
    if (!resultado || !resultado.ok) {
      var tipo = resultado && resultado.semRede ? "rede" : "falha";
      var texto = resultado && resultado.semRede ? TEXTO_SEM_REDE : TEXTO_ERRO_CONTINUAR;
      mostrarAviso(aviso, tipo, texto);
      NexusAbas.focar(aviso);
      return;
    }
    saiu = true;
    location.assign("hoje.html" + buscaDaTela(["tema", "cenario", "ia"]));
  } catch (erro) {
    mostrarAviso(aviso, "falha", TEXTO_ERRO_CONTINUAR);
    NexusAbas.focar(aviso);
  } finally {
    if (!saiu) definirCarregando(false);
  }
}

function modeloDe(missao, progresso) {
  var duracao = duracaoDe(missao);
  var dia = numeroDoDia(missao, [progresso]);
  var status = typeof missao.status === "string" ? missao.status : "";
  var resumo = resumirDias(checkinsMeus(missao, progresso), duracao);
  return {
    id: missao.id,
    status: status,
    dia: dia,
    duracao: duracao,
    registrados: resumo.registrados,
    dias: resumo.dias,
    dificeis: resumo.dificeis,
    /* Dias da missão (dias livres na trilha). Sem escolha, todo dia é da missão. */
    diasSemana: Array.isArray(missao.mission_weekdays) ? missao.mission_weekdays : null,
    semanaDia1: NexusDias.diaDaSemana(missao.started_at),
    /* Só para a lembrança, enquanto a tela está aberta: não vão para o cache. */
    inicio: window.NexusLembranca ? NexusLembranca.inicioDaMissao(missao) : null,
    nome: typeof missao.title === "string" ? missao.title : ""
  };
}

async function carregar() {
  var meu = ++ciclo;
  mostrarVista("carregando");
  if (semRedeAgora()) {
    var guardado = copiaParaAbrir();
    if (guardado) {
      pintarFim(guardado);
      return;
    }
    irParaHoje();
    return;
  }

  var lista = await NexusApi.listarMissoes();
  if (meu !== ciclo) return;
  if (!lista.ok) {
    if (lista.semRede) {
      var offline = copiaParaAbrir();
      if (offline) {
        pintarFim(offline);
        return;
      }
      irParaHoje();
      return;
    }
    mostrarFalha("falha", TEXTO_ERRO_ABRIR);
    return;
  }

  /* ID de outra pessoa, inválido, em curso ou abandonado: volta ao Hoje, sempre
     igual e sem dizer por quê. O pedido da missão nem sai. */
  var resumo = pediuMissao()
    ? escolherTerminadaPedida(lista.dados)
    : escolherAtiva(lista.dados) || escolherConcluida(lista.dados);
  if (!resumo) {
    irParaHoje();
    return;
  }

  var respostas = await Promise.all([
    NexusApi.obterMissao(resumo.id),
    NexusApi.progressoDaMissao(resumo.id)
  ]);
  if (meu !== ciclo) return;
  if (!respostas[0].ok || !respostas[1].ok) {
    var falha = respostas[0].semRede ? respostas[0] : respostas[1];
    if (falha && falha.semRede) {
      var cache = copiaParaAbrir();
      if (cache) {
        pintarFim(cache);
        return;
      }
      irParaHoje();
      return;
    }
    mostrarFalha("falha", TEXTO_ERRO_ABRIR);
    return;
  }

  var missao = respostas[0].dados;
  if (!missao || typeof missao !== "object") {
    mostrarFalha("falha", TEXTO_ERRO_ABRIR);
    return;
  }
  var modelo = modeloDe(missao, respostas[1].dados);
  if (!cicloEncerrado(modelo.status, modelo.dia, modelo.duracao) || (pediuMissao() && !missaoTerminada(missao))) {
    irParaHoje();
    return;
  }
  guardarCache(modelo);
  pintarFim(modelo);
}

function atualizarBarra() {
  var tema = document.documentElement.getAttribute("data-theme");
  var escuro = tema !== "light";
  var meta = document.getElementById("cor-da-barra");
  if (meta) meta.setAttribute("content", escuro ? "#000000" : "#0B5F52");
}

function iniciar() {
  window.NEXUS_CENARIO = cenarioDaPagina();
  /* Moedas: confere a forma da trilha em silêncio (sem internet, fica a guardada). */
  if (window.NexusForma && !semRedeAgora()) {
    NexusForma.conferir().then(function () {
      if (window.NexusLembranca) NexusLembranca.conferirForma();
    });
  }
  document.getElementById("btn-tentar").addEventListener("click", carregar);
  /* Sem botão de continuar: a rota /extend ainda não existe no servidor. */
  document.getElementById("btn-agora").addEventListener("click", agoraNao);
  /* Os dois links levam só o tema: a próxima tela carrega o resto sozinha. */
  document.getElementById("link-comunidades").href = "comunidades.html" + buscaDaTela(["tema"]);
  /* Comunidade fora do beta (abas.js): o link some. */
  document.getElementById("link-comunidades").hidden = !NexusAbas.comunidadeAtiva();
  document.getElementById("link-outra-missao").href = "onboarding.html" + buscaDaTela(["tema"]);
  NexusAbas.montar("");
  atualizarBarra();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
  carregar();
}

iniciar();
