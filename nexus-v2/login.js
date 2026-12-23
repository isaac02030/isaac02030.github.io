/* Tela 00. Fala com a API só por meio do api.js.
   A senha não é guardada neste aparelho. */

var CHAVE_TOKEN = "nexus_v2_token";
var CHAVE_USUARIO = "nexus_v2_user";
/* A mesma chave de convite.js (convite aberto antes de entrar). */
var CHAVE_CONVITE_PENDENTE = "nexus_v2_convite_pendente";
var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";

function problemaDoEmail(valor) {
  var texto = valor.trim();
  if (!texto) return "Escreva seu e-mail.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) return "Esse e-mail não parece completo.";
  return "";
}

function iconeAviso(tipo) {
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
  if (tipo === "ok") {
    traco.setAttribute("d", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.6 2.6L16.5 9");
  } else if (tipo === "rede") {
    traco.setAttribute("d", "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.2M19 12.6a10 10 0 0 0-2-.9M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.2-3.7M3 3l18 18");
  } else {
    traco.setAttribute("d", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16.5h.01");
  }
  svg.appendChild(traco);
  return svg;
}

function mostrarAviso(el, tipo, texto) {
  var paragrafo = document.createElement("p");
  paragrafo.textContent = texto;
  el.className = "alerta alerta-" + tipo;
  el.replaceChildren(iconeAviso(tipo), paragrafo);
  el.hidden = false;
}

function esconderAviso(el) {
  if (!el) return;
  el.hidden = true;
  el.replaceChildren();
}

function definirErro(campo, aviso, texto) {
  if (texto) {
    aviso.hidden = false;
    aviso.textContent = texto;
    campo.setAttribute("aria-invalid", "true");
    return;
  }
  aviso.hidden = true;
  aviso.textContent = "";
  campo.removeAttribute("aria-invalid");
}

function limparErros(form) {
  form.querySelectorAll("input").forEach(function (campo) {
    campo.removeAttribute("aria-invalid");
  });
  form.querySelectorAll(".erro-campo").forEach(function (aviso) {
    aviso.hidden = true;
    aviso.textContent = "";
  });
  esconderAviso(form.querySelector(".alerta"));
}

function limparSenhas(form) {
  form.querySelectorAll("[data-senha]").forEach(function (campo) {
    campo.value = "";
    campo.type = "password";
  });
  form.querySelectorAll("[aria-pressed]").forEach(function (botao) {
    botao.setAttribute("aria-pressed", "false");
    botao.textContent = "Mostrar senha";
  });
}

function definirCarregando(botao, ligado) {
  var rotulo = botao.querySelector(".btn-rotulo");
  var spinner = botao.querySelector(".spinner");
  botao.disabled = ligado;
  botao.setAttribute("aria-busy", ligado ? "true" : "false");
  rotulo.textContent = ligado ? botao.getAttribute("data-carregando") : botao.getAttribute("data-texto");
  if (spinner) spinner.hidden = !ligado;
}

function ligarOlho(botao, campo) {
  botao.addEventListener("click", function () {
    var mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password";
    botao.setAttribute("aria-pressed", mostrar ? "true" : "false");
    botao.textContent = mostrar ? "Ocultar senha" : "Mostrar senha";
  });
}

function limparAoDigitar(campo, aviso) {
  campo.addEventListener("input", function () {
    if (campo.getAttribute("aria-invalid") === "true") definirErro(campo, aviso, "");
  });
}

function focarPrimeiro(lista) {
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].texto) {
      lista[i].campo.focus();
      return;
    }
  }
}

function guardarSessao(dados) {
  if (!dados || typeof dados.token !== "string" || !dados.token) return false;
  var usuario = dados.user || {};
  var seguro = {};
  if (typeof usuario.username === "string") seguro.username = usuario.username;
  if (typeof usuario.email === "string") seguro.email = usuario.email;
  /* Auditoria de 30/11 (item 7): antes do token novo, apaga tudo o que a
     conta anterior deixou neste aparelho (cópias da missão, do porquê, da
     nota...). Só o convite aberto nesta aba atravessa o login. */
  nexusLimparSessao([CHAVE_CONVITE_PENDENTE, NEXUS_CHAVE_CONFIRMAR_EMAIL]);
  try {
    localStorage.setItem(CHAVE_TOKEN, dados.token);
    localStorage.setItem(CHAVE_USUARIO, JSON.stringify(seguro));
    nexusMarcarJaEntrou();
    return true;
  } catch (erro) {
    return false;
  }
}

function temMissaoAtiva(dados) {
  var lista = Array.isArray(dados) ? dados : [];
  for (var i = 0; i < lista.length; i++) {
    var status = lista[i] && typeof lista[i].status === "string" ? lista[i].status : "";
    if (status === "active" || status === "waiting") return true;
  }
  return false;
}

function temConfirmacaoPendente() {
  try {
    return !!sessionStorage.getItem(NEXUS_CHAVE_CONFIRMAR_EMAIL);
  } catch (erro) {
    return false;
  }
}

/* Sem missão ativa, o começo. Com missão, o Hoje. */
async function seguirDepoisDaSessao(alerta) {
  /* Convite aberto antes de entrar: volta para ele (o token está só nesta aba;
     a página do convite o apaga ao abrir). */
  if (window.NexusConvite && window.NexusConvite.pendente()) {
    location.href = "aceitar-convite.html" + location.search;
    return true;
  }
  /* Link de confirmar o e-mail aberto antes de entrar: volta para ele, que
     pede um toque para confirmar (o token está só nesta aba). */
  /* Volta uma vez só: na próxima, o link pendente sai e o app segue (Argos). */
  if (temConfirmacaoPendente()) {
    var jaVoltou = false;
    try { jaVoltou = sessionStorage.getItem("nexus_v2_confirmar_voltou") === "1"; } catch (erroVoltou) {}
    if (!jaVoltou) {
      try { sessionStorage.setItem("nexus_v2_confirmar_voltou", "1"); } catch (erroMarca) {}
      location.href = "confirmar-email.html" + location.search;
      return true;
    }
    try {
      sessionStorage.removeItem(NEXUS_CHAVE_CONFIRMAR_EMAIL);
      sessionStorage.removeItem("nexus_v2_confirmar_voltou");
    } catch (erroApagar) {}
  }
  var lista = await NexusApi.listarMissoes();
  if (!lista.ok) {
    if (lista.semRede) mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    else mostrarAviso(alerta, "falha", "Não foi possível ver sua missão agora. Tente de novo em instantes.");
    return false;
  }
  var destino = temMissaoAtiva(lista.dados) ? "hoje.html" : "onboarding.html";
  location.href = destino + location.search;
  return true;
}

/* A entrada fica invisível desde a primeira pintura quando há cartão e o
   endereço é só a entrada (ou #entrar). Se a retomada parar, a tela volta. */
function liberarTelaDeEntrar() {
  try {
    document.documentElement.classList.remove("retomando-sessao");
  } catch (erro) {}
}

/* Abrir o app de novo não pode pedir a senha outra vez: se o cartão ainda
   vale, volta ao ponto onde a pessoa estava. Quem escolheu Sair da conta
   não tem cartão e fica na tela de entrar. Os atalhos de criar conta,
   senha e aceite continuam onde estão; #entrar é só a entrada. */
async function retomarSessaoSeHouver() {
  var hash = location.hash || "";
  if (vistaDoEndereco() !== "entrar" || (hash && hash !== "#entrar")) {
    liberarTelaDeEntrar();
    return;
  }
  if (navigator.onLine === false || !temSessao()) {
    liberarTelaDeEntrar();
    return;
  }
  var resultado;
  try {
    resultado = await NexusApi.eu();
  } catch (erro) {
    liberarTelaDeEntrar();
    return;
  }
  if (!resultado || !resultado.ok) {
    liberarTelaDeEntrar();
    return;
  }
  if (precisaReaceitar(resultado.dados)) {
    abrirReaceite();
    liberarTelaDeEntrar();
    return;
  }
  var seguiu = false;
  try {
    seguiu = await seguirDepoisDaSessao(document.getElementById("alerta-entrar"));
  } catch (erro) {}
  if (!seguiu) liberarTelaDeEntrar();
}

function mensagemDaApi(modo, resultado) {
  if (resultado.semRede) {
    return { onde: "topo", tipo: "rede", texto: TEXTO_SEM_REDE };
  }
  var erro = resultado.erro || "";
  if (modo === "entrar" && (resultado.status === 401 || erro === "Credenciais inválidas.")) {
    return {
      onde: "topo",
      tipo: "falha",
      texto: "E-mail ou senha não conferem. Tente de novo."
    };
  }
  /* O servidor manda 429 depois de 5 senhas erradas em 15 minutos. */
  if (modo === "entrar" && resultado.status === 429) {
    return {
      onde: "topo",
      tipo: "neutro",
      texto: "Muitas tentativas seguidas. Espere 15 minutos e tente de novo."
    };
  }
  if (erro === "Email ou username já está em uso.") {
    return {
      onde: "topo",
      tipo: "falha",
      texto: "Esse e-mail ou nome já está em uso. Se for você, tente entrar."
    };
  }
  if (modo === "cadastro" && (erro === TEXTOS_IDADE().DO_SERVIDOR.dataFalta || erro === TEXTOS_IDADE().DO_SERVIDOR.dataInvalida)) {
    return { onde: "data", tipo: "falha", texto: TEXTOS_IDADE().TEXTOS.dataErro };
  }
  /* Aceite (PR 28). Faltou: a frase vai na caixa. Versão antiga: no topo. */
  var codigo = resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
  if (modo === "cadastro" && codigo === TEXTOS_LEGAIS().DO_SERVIDOR.aceiteFaltando) {
    return { onde: "aceite", tipo: "falha", texto: TEXTOS_LEGAIS().TEXTOS.erroCadastro };
  }
  if (modo === "cadastro" && codigo === TEXTOS_LEGAIS().DO_SERVIDOR.versaoAntiga) {
    return { onde: "topo", tipo: "neutro", texto: TEXTOS_LEGAIS().TEXTOS.versaoMudou };
  }
  if (modo === "cadastro" && resultado.status === 503) {
    return { onde: "topo", tipo: "neutro", texto: TEXTOS_IDADE().TEXTOS.cadastroIndisponivel };
  }
  if (erro === "Password deve ter pelo menos 6 caracteres.") {
    return {
      onde: "senha",
      tipo: "falha",
      texto: "A senha precisa ter pelo menos 6 letras ou números."
    };
  }
  if (modo === "entrar") {
    return {
      onde: "topo",
      tipo: "falha",
      texto: "Não foi possível entrar agora. Tente de novo em instantes."
    };
  }
  return {
    onde: "topo",
    tipo: "falha",
    texto: "Não foi possível criar a conta agora. Tente de novo em instantes."
  };
}

function mostrarVista(qual, moverFoco) {
  var entrar = document.getElementById("vista-entrar");
  var esqueci = document.getElementById("vista-esqueci");
  var pedir = document.getElementById("vista-pedir-link");
  var cadastro = document.getElementById("vista-cadastro");
  var menor = document.getElementById("vista-menor");
  var reaceite = document.getElementById("vista-reaceite");
  var eBoasVindas = qual === "boas-vindas";
  var eEsqueci = qual === "esqueci";
  var ePedir = qual === "pedir";
  var eCadastro = qual === "cadastro";
  var eMenor = qual === "menor";
  var eReaceite = qual === "reaceite";
  mostrarBoasVindas(eBoasVindas);
  entrar.hidden = eBoasVindas || eEsqueci || ePedir || eCadastro || eMenor || eReaceite;
  esqueci.hidden = !eEsqueci;
  pedir.hidden = !ePedir;
  cadastro.hidden = !eCadastro;
  menor.hidden = !eMenor;
  reaceite.hidden = !eReaceite;
  if (eBoasVindas) document.title = "Nexus";
  else if (eMenor) document.title = TEXTOS_IDADE().TEXTOS.menorTitulo + " — Nexus";
  else if (eReaceite) document.title = TEXTOS_LEGAIS().TEXTOS.reaceiteTitulo + " — Nexus";
  else if (eEsqueci) document.title = "Usar a chave — Nexus";
  else if (ePedir) document.title = "Nova senha — Nexus";
  else document.title = eCadastro ? "Criar conta — Nexus" : "Entrar — Nexus";
  if (moverFoco) {
    var titulo = "titulo-entrar";
    if (eBoasVindas) titulo = "titulo-boas-vindas";
    else if (eEsqueci) titulo = "titulo-esqueci";
    else if (ePedir) titulo = "titulo-pedir-link";
    else if (eMenor) titulo = "titulo-menor";
    else if (eCadastro) titulo = "titulo-cadastro";
    else if (eReaceite) titulo = "titulo-reaceite";
    document.getElementById(titulo).focus();
  }
}

/* O urso acena uma vez por abertura e para. Parado com «Animações» desligadas,
   movimento reduzido ou no dia em que já acenou (urso.js). Decorativo: se
   falhar, a tela fica igual, sem ele. O «Pular para o formulário» sai junto:
   aqui não há formulário. */
function mostrarBoasVindas(mostrar) {
  document.getElementById("vista-boas-vindas").hidden = !mostrar;
  document.getElementById("saltar").hidden = mostrar;
  document.documentElement.classList.remove("boas-vindas");
  if (!mostrar) return;
  try {
    var caixa = document.getElementById("urso-boas-vindas");
    if (!caixa.firstElementChild && !window.NexusUrso.colocar(caixa, "acenando")) return;
    if (!nexusUrsoJaAcenou()) window.NexusUrso.mexer(caixa);
  } catch (erro) {}
}

/* Textos e versões do aceite (legal-textos.js, num lugar só). */
function TEXTOS_LEGAIS() {
  return window.NexusLegal;
}

function versoesAceitas() {
  return {
    terms_version: TEXTOS_LEGAIS().VERSAO_TERMOS,
    privacy_version: TEXTOS_LEGAIS().VERSAO_PRIVACIDADE
  };
}

function temSessao() {
  try {
    return !!localStorage.getItem(CHAVE_TOKEN);
  } catch (erro) {
    return false;
  }
}

/* Qual vista o endereço pede. #aceitar-termos só vale com sessão aberta. */
function vistaDoEndereco() {
  /* «Esqueci a senha» pede o link por e-mail; a chave fica em #usar-chave. */
  if (location.hash === "#esqueci-a-senha") return "pedir";
  if (location.hash === "#usar-chave") return "esqueci";
  if (location.hash === "#criar-conta") return "cadastro";
  if (location.hash === "#aceitar-termos" && temSessao()) return "reaceite";
  if (window.nexusCabeBoasVindas()) return "boas-vindas";
  return "entrar";
}

function precisaReaceitar(dados) {
  var usuario = dados && dados.user;
  return !!(usuario && usuario.legal && usuario.legal.needs_acceptance === true);
}

function abrirReaceite() {
  var form = document.getElementById("form-reaceite");
  limparErros(form);
  document.getElementById("reaceite-caixa").checked = false;
  try {
    history.replaceState(null, "", location.pathname + location.search + "#aceitar-termos");
  } catch (erro) {}
  mostrarVista("reaceite", true);
}

/* Erro da caixa de aceite: frase sob a caixa, aria-invalid e foco na caixa. */
function definirErroDoAceite(caixa, aviso, texto) {
  definirErro(caixa, aviso, texto);
  if (texto) caixa.focus();
}

/* Ao abrir Termos ou Privacidade a partir do cadastro, o nome e o e-mail
   ficam guardados nesta aba (sessionStorage) e voltam ao retornar, se o
   navegador recarregar a página. A senha e a data de nascimento nunca são
   guardadas (achado do Argos no PR 23): a data é digitada de novo. */
var CHAVE_RASCUNHO_CADASTRO = "nexus_v2_cadastro_rascunho";
var CAMPOS_RASCUNHO = ["cadastro-nome", "cadastro-email"];

function guardarRascunhoCadastro() {
  var rascunho = {};
  CAMPOS_RASCUNHO.forEach(function (id) {
    rascunho[id] = document.getElementById(id).value;
  });
  try {
    sessionStorage.setItem(CHAVE_RASCUNHO_CADASTRO, JSON.stringify(rascunho));
  } catch (erro) {}
}

function restaurarRascunhoCadastro() {
  var bruto = "";
  try {
    bruto = sessionStorage.getItem(CHAVE_RASCUNHO_CADASTRO) || "";
    sessionStorage.removeItem(CHAVE_RASCUNHO_CADASTRO);
  } catch (erro) {
    return;
  }
  if (!bruto || location.hash !== "#criar-conta") return;
  var rascunho = {};
  try {
    rascunho = JSON.parse(bruto) || {};
  } catch (erroJson) {
    return;
  }
  CAMPOS_RASCUNHO.forEach(function (id) {
    if (typeof rascunho[id] === "string") document.getElementById(id).value = rascunho[id].slice(0, 200);
  });
}

/* Aviso deixado pelo api.js quando a sessão acabou (401 session_ended). */
function mostrarAvisoDeSessao() {
  var aviso = "";
  try {
    aviso = sessionStorage.getItem(NEXUS_CHAVE_AVISO_LOGIN) || "";
    sessionStorage.removeItem(NEXUS_CHAVE_AVISO_LOGIN);
  } catch (erro) {
    return;
  }
  if (aviso === "sessao_encerrada" && !temSessao()) {
    mostrarAviso(document.getElementById("alerta-entrar"), "neutro", TEXTOS_LEGAIS().TEXTOS.sessaoEncerrada);
  }
}

/* O texto da idade vem de comunidade-textos.js (num lugar só). */
function TEXTOS_IDADE() {
  return window.NexusComunidade;
}

var CAMPOS_DATA = ["cadastro-dia", "cadastro-mes", "cadastro-ano"];

function camposDaData() {
  return CAMPOS_DATA.map(function (id) {
    return document.getElementById(id);
  });
}

/* Erro de forma da data: borda e aria-invalid nos três campos, frase uma vez só. */
function definirErroDaData(texto) {
  var aviso = document.getElementById("cadastro-data-erro");
  camposDaData().forEach(function (campo) {
    if (texto) campo.setAttribute("aria-invalid", "true");
    else campo.removeAttribute("aria-invalid");
  });
  aviso.hidden = !texto;
  aviso.textContent = texto || "";
}

/* Primeiro campo da data que está vazio ou incompleto (para o foco). */
function campoDaDataParaCorrigir() {
  var campos = camposDaData();
  for (var i = 0; i < campos.length; i++) {
    var valor = campos[i].value.trim();
    if (!valor || valor.length < (i === 2 ? 4 : 1) || /\D/.test(valor)) return campos[i];
  }
  return campos[0];
}

/* Só números; ao completar o campo, o foco passa sozinho ao próximo. */
function ligarCamposDaData() {
  camposDaData().forEach(function (campo) {
    campo.addEventListener("input", function () {
      var limpo = campo.value.replace(/\D/g, "").slice(0, Number(campo.getAttribute("maxlength")) || 4);
      if (limpo !== campo.value) campo.value = limpo;
      if (campo.getAttribute("aria-invalid") === "true") definirErroDaData("");
      var proximo = campo.getAttribute("data-proximo");
      if (proximo && limpo.length === Number(campo.getAttribute("maxlength"))) {
        document.getElementById(proximo).focus();
      }
    });
  });
}

/* Nada do cadastro fica na tela depois do 403: campos limpos, senha apagada. */
function limparCadastro(form) {
  form.querySelectorAll("input").forEach(function (campo) {
    if (campo.type === "checkbox") campo.checked = false;
    else campo.value = "";
  });
  limparErros(form);
  limparSenhas(form);
}

function aoTrocarDeVista() {
  limparErros(document.getElementById("form-entrar"));
  limparErros(document.getElementById("form-esqueci"));
  limparErros(document.getElementById("form-pedir-link"));
  reabrirPedido();
  limparErros(document.getElementById("form-cadastro"));
  limparErros(document.getElementById("form-reaceite"));
  limparSenhas(document.getElementById("form-entrar"));
  limparSenhas(document.getElementById("form-esqueci"));
  limparSenhas(document.getElementById("form-cadastro"));
  definirErroDaData("");
  var voltar = document.getElementById("esqueci-voltar");
  if (voltar) voltar.hidden = true;
  mostrarVista(vistaDoEndereco(), true);
}

async function enviarEntrar(form) {
  if (form.dataset.ocupado === "sim") return;
  var email = document.getElementById("entrar-email");
  var senha = document.getElementById("entrar-senha");
  var erroEmail = document.getElementById("entrar-email-erro");
  var erroSenha = document.getElementById("entrar-senha-erro");
  var alerta = document.getElementById("alerta-entrar");
  var botao = document.getElementById("btn-entrar");

  limparErros(form);
  var textoEmail = problemaDoEmail(email.value);
  var textoSenha = senha.value.length === 0 ? "Escreva sua senha." : "";
  definirErro(email, erroEmail, textoEmail);
  definirErro(senha, erroSenha, textoSenha);
  if (textoEmail || textoSenha) {
    focarPrimeiro([
      { campo: email, texto: textoEmail },
      { campo: senha, texto: textoSenha }
    ]);
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  var indo = false;
  try {
    var resultado = await NexusApi.entrar(email.value.trim(), senha.value);
    if (!resultado.ok) {
      var aviso = mensagemDaApi("entrar", resultado);
      if (aviso.onde === "senha") {
        definirErro(senha, erroSenha, aviso.texto);
        senha.focus();
      } else {
        mostrarAviso(alerta, aviso.tipo, aviso.texto);
      }
      return;
    }
    if (!guardarSessao(resultado.dados)) {
      mostrarAviso(alerta, "falha", "Não foi possível guardar a sessão neste aparelho.");
      return;
    }
    limparSenhas(form);
    /* Se o aparelho apagou a inscrição do aviso ao limpar os dados do site,
       refaz agora que a sessão existe. Sem erro na tela e sem travar a entrada. */
    try {
      await nexusGarantirAvisos();
    } catch (erroAviso) {}
    /* Falta o aceite da versão atual: a tela de aceite, antes de seguir. */
    if (precisaReaceitar(resultado.dados)) {
      abrirReaceite();
      return;
    }
    marcarAceiteConferido();
    indo = await seguirDepoisDaSessao(alerta);
  } finally {
    if (!indo) {
      form.dataset.ocupado = "";
      definirCarregando(botao, false);
    }
  }
}

function marcarAceiteConferido() {
  try {
    sessionStorage.setItem(NEXUS_CHAVE_ACEITE_OK, "sim");
  } catch (erro) {}
}

async function enviarReaceite(form) {
  if (form.dataset.ocupado === "sim") return;
  var caixa = document.getElementById("reaceite-caixa");
  var erroCaixa = document.getElementById("reaceite-erro");
  var alerta = document.getElementById("alerta-reaceite");
  var botao = document.getElementById("btn-reaceite");
  var sair = document.getElementById("btn-reaceite-sair");

  limparErros(form);
  if (!caixa.checked) {
    definirErroDoAceite(caixa, erroCaixa, TEXTOS_LEGAIS().TEXTOS.erroReaceite);
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  sair.disabled = true;
  var indo = false;
  try {
    var resultado = await NexusApi.aceitarTermos(versoesAceitas());
    if (resultado.sessaoEncerrada) {
      indo = true;
      return;
    }
    if (!resultado.ok) {
      var codigo = resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
      if (resultado.semRede) mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
      else if (resultado.sessaoIndisponivel) mostrarAviso(alerta, "neutro", TEXTOS_LEGAIS().TEXTOS.sessaoIndisponivel);
      else if (codigo === TEXTOS_LEGAIS().DO_SERVIDOR.aceiteFaltando) definirErroDoAceite(caixa, erroCaixa, TEXTOS_LEGAIS().TEXTOS.erroReaceite);
      else if (codigo === TEXTOS_LEGAIS().DO_SERVIDOR.versaoAntiga) mostrarAviso(alerta, "neutro", TEXTOS_LEGAIS().TEXTOS.versaoMudou);
      /* Falha do servidor: aviso neutro, não vermelho (revisão da Clara). */
      else mostrarAviso(alerta, "neutro", TEXTOS_LEGAIS().TEXTOS.falhaAceite);
      return;
    }
    marcarAceiteConferido();
    indo = await seguirDepoisDaSessao(alerta);
  } finally {
    if (!indo) {
      form.dataset.ocupado = "";
      definirCarregando(botao, false);
      sair.disabled = false;
    }
  }
}

/* «Sair da conta» na reaceitação: limpa a sessão deste aparelho e volta a
   «Entrar». Nada da conta se perde. */
async function sairDaReaceite() {
  await nexusSairDaConta();
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (erro) {}
  limparErros(document.getElementById("form-reaceite"));
  mostrarVista("entrar", true);
}

async function enviarCadastro(form) {
  if (form.dataset.ocupado === "sim") return;
  var nome = document.getElementById("cadastro-nome");
  var email = document.getElementById("cadastro-email");
  var senha = document.getElementById("cadastro-senha");
  var confirma = document.getElementById("cadastro-confirma");
  var erroNome = document.getElementById("cadastro-nome-erro");
  var erroEmail = document.getElementById("cadastro-email-erro");
  var erroSenha = document.getElementById("cadastro-senha-erro");
  var erroConfirma = document.getElementById("cadastro-confirma-erro");
  var alerta = document.getElementById("alerta-cadastro");
  var botao = document.getElementById("btn-criar");

  limparErros(form);
  var textoNome = nome.value.trim() ? "" : "Diga como você quer ser chamado.";
  var textoEmail = problemaDoEmail(email.value);
  var textoSenha = "";
  if (senha.value.length === 0) textoSenha = "Escreva sua senha.";
  else if (senha.value.length < 6) textoSenha = "A senha precisa ter pelo menos 6 letras ou números.";
  var textoConfirma = "";
  if (!textoSenha && senha.value !== confirma.value) textoConfirma = "As duas senhas não são iguais.";
  var partes = camposDaData();
  var nascimento = TEXTOS_IDADE().dataDeNascimento(partes[0].value, partes[1].value, partes[2].value);
  var textoData = nascimento ? "" : TEXTOS_IDADE().TEXTOS.dataErro;
  var caixaAceite = document.getElementById("cadastro-aceite-caixa");
  var erroAceite = document.getElementById("cadastro-aceite-erro");
  var textoAceite = caixaAceite.checked ? "" : TEXTOS_LEGAIS().TEXTOS.erroCadastro;

  definirErro(nome, erroNome, textoNome);
  definirErro(email, erroEmail, textoEmail);
  definirErro(senha, erroSenha, textoSenha);
  definirErro(confirma, erroConfirma, textoConfirma);
  definirErroDaData(textoData);
  definirErro(caixaAceite, erroAceite, textoAceite);
  if (textoNome || textoEmail || textoSenha || textoConfirma || textoData || textoAceite) {
    focarPrimeiro([
      { campo: nome, texto: textoNome },
      { campo: email, texto: textoEmail },
      { campo: senha, texto: textoSenha },
      { campo: confirma, texto: textoConfirma },
      { campo: campoDaDataParaCorrigir(), texto: textoData },
      { campo: caixaAceite, texto: textoAceite }
    ]);
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  var indo = false;
  try {
    var resultado = await NexusApi.cadastrar({
      username: nome.value.trim(),
      email: email.value.trim(),
      password: senha.value,
      birth_date: nascimento,
      terms_version: versoesAceitas().terms_version,
      privacy_version: versoesAceitas().privacy_version
    });
    if (!resultado.ok) {
      /* 403 do cadastro: menor de 18 (o servidor manda under_age: true; é o único 403
         desta rota). Mesmo sem o campo, a tela é a do menor: uma mensagem genérica
         de «tente de novo» seria enganosa. Nada foi guardado; a tela troca por inteiro. */
      if (resultado.status === 403) {
        limparCadastro(form);
        mostrarVista("menor", true);
        return;
      }
      var aviso = mensagemDaApi("cadastro", resultado);
      if (aviso.onde === "aceite") {
        definirErroDoAceite(caixaAceite, erroAceite, aviso.texto);
      } else if (aviso.onde === "data") {
        definirErroDaData(aviso.texto);
        partes[0].focus();
      } else if (aviso.onde === "senha") {
        definirErro(senha, erroSenha, aviso.texto);
        senha.focus();
      } else {
        mostrarAviso(alerta, aviso.tipo, aviso.texto);
      }
      return;
    }
    if (!guardarSessao(resultado.dados)) {
      mostrarAviso(alerta, "falha", "Não foi possível guardar a sessão neste aparelho.");
      return;
    }
    limparSenhas(form);
    /* Acabou de aceitar a versão atual no cadastro. */
    marcarAceiteConferido();
    indo = await seguirDepoisDaSessao(alerta);
  } finally {
    if (!indo) {
      form.dataset.ocupado = "";
      definirCarregando(botao, false);
    }
  }
}

/* A chave vem do arquivo baixado em Ajustes. Só lemos texto, nunca HTML. */
function lerArquivoDeChave(evento) {
  var arquivo = evento.target.files && evento.target.files[0];
  var campo = document.getElementById("esqueci-chave");
  var aviso = document.getElementById("esqueci-chave-erro");
  if (!arquivo) return;
  if (arquivo.size > 4096) {
    definirErro(campo, aviso, "Esse arquivo é grande demais para ser uma chave.");
    return;
  }
  var leitor = new FileReader();
  leitor.onload = function () {
    var linhas = String(leitor.result || "").split(/\r?\n/);
    var encontradas = linhas.map(function (linha) { return linha.trim(); }).filter(function (texto) {
      return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(texto);
    });
    if (encontradas.length === 1) {
      campo.value = encontradas[0];
      definirErro(campo, aviso, "");
    } else if (encontradas.length > 1) {
      definirErro(campo, aviso, "Esse arquivo tem mais de uma chave. Deixe só uma.");
    } else {
      definirErro(campo, aviso, "Não achei a chave nesse arquivo.");
    }
  };
  leitor.onerror = function () {
    definirErro(campo, aviso, "Não foi possível ler esse arquivo.");
  };
  leitor.readAsText(arquivo);
}

function avisoDaChave(resultado) {
  if (resultado.semRede) return { tipo: "rede", texto: TEXTO_SEM_REDE };
  var erro = resultado.erro || "";
  var codigo = resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
  if (codigo === "invalid_recovery_key") {
    return { tipo: "falha", texto: "A chave não conferiu. Confira o arquivo e tente de novo." };
  }
  if (codigo === "same_password") {
    return { campo: "senha", texto: "Escolha uma senha diferente da atual." };
  }
  if (resultado.status === 429) {
    return { tipo: "neutro", texto: "Muitas tentativas com a chave errada. Espere 15 minutos e tente de novo." };
  }
  if (erro === "Password deve ter pelo menos 6 caracteres.") {
    return { campo: "senha", texto: "A senha precisa ter pelo menos 6 letras ou números." };
  }
  return { tipo: "neutro", texto: "Não foi possível trocar a senha agora. Tente de novo em instantes." };
}

async function enviarEsqueci(form) {
  if (form.dataset.ocupado === "sim") return;
  var email = document.getElementById("esqueci-email");
  var chave = document.getElementById("esqueci-chave");
  var senha = document.getElementById("esqueci-senha");
  var confirma = document.getElementById("esqueci-confirma");
  var alerta = document.getElementById("alerta-esqueci");
  var botao = document.getElementById("btn-esqueci");
  var voltar = document.getElementById("esqueci-voltar");

  limparErros(form);
  alerta.setAttribute("role", "alert");
  var textoEmail = problemaDoEmail(email.value);
  var textoChave = chave.value.trim() ? "" : "Cole a chave ou escolha o arquivo.";
  var textoSenha = senha.value.length >= 6 ? "" : "A senha precisa ter pelo menos 6 letras ou números.";
  var textoConfirma = confirma.value === senha.value ? "" : "As senhas não conferem.";
  definirErro(email, document.getElementById("esqueci-email-erro"), textoEmail);
  definirErro(chave, document.getElementById("esqueci-chave-erro"), textoChave);
  definirErro(senha, document.getElementById("esqueci-senha-erro"), textoSenha);
  definirErro(confirma, document.getElementById("esqueci-confirma-erro"), textoConfirma);
  if (textoEmail || textoChave || textoSenha || textoConfirma) {
    focarPrimeiro([
      { campo: email, texto: textoEmail },
      { campo: chave, texto: textoChave },
      { campo: senha, texto: textoSenha },
      { campo: confirma, texto: textoConfirma }
    ]);
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", TEXTO_SEM_REDE);
    return;
  }

  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  try {
    var resultado = await NexusApi.redefinirSenha(email.value.trim(), chave.value.trim(), senha.value);
    if (!resultado.ok) {
      var aviso = avisoDaChave(resultado);
      if (aviso.campo === "senha") {
        definirErro(senha, document.getElementById("esqueci-senha-erro"), aviso.texto);
        senha.focus();
      } else {
        mostrarAviso(alerta, aviso.tipo, aviso.texto);
      }
      return;
    }
    limparSenhas(form);
    chave.value = "";
    var arquivo = document.getElementById("esqueci-arquivo");
    if (arquivo) arquivo.value = "";
    alerta.setAttribute("role", "status");
    mostrarAviso(alerta, "ok", "Senha trocada. Entre com a nova senha.");
    if (voltar) {
      voltar.hidden = false;
      voltar.focus();
    }
  } finally {
    form.dataset.ocupado = "";
    definirCarregando(botao, false);
  }
}

/* Senha por e-mail (PR 96): a resposta é sempre a mesma e não diz se a conta
   existe. O site mostra a frase da spec, escolhida pelo status e pelo code. */
function TEXTOS_SENHA() {
  return window.NexusSenhaEmail.TEXTOS;
}

function reabrirPedido() {
  var form = document.getElementById("form-pedir-link");
  if (!form || form.dataset.ocupado === "sim") return;
  form.hidden = false;
  document.getElementById("pedido-feito").hidden = true;
  document.getElementById("pedir-lembrou").hidden = false;
  esconderAviso(document.getElementById("alerta-pedir-link"));
}

function avisoDoPedido(resultado) {
  var T = TEXTOS_SENHA();
  var codigo = window.NexusSenhaEmail.codigo(resultado);
  if (resultado.semRede) return { tipo: "rede", texto: T.semRedeLink };
  if (resultado.status === 400 && codigo === "invalid_email") return { campo: true, texto: T.emailInvalido };
  if (resultado.status === 429) return { tipo: "neutro", texto: T.pedir429 };
  /* 503, 404 (servidor antigo, sem a rota) ou outro erro: diz a verdade e
     lembra a chave, que continua valendo. */
  return { tipo: "neutro", texto: T.pedir503 };
}

async function enviarPedidoDeLink(form) {
  if (form.dataset.ocupado === "sim") return;
  var T = TEXTOS_SENHA();
  var email = document.getElementById("pedir-email");
  var erroEmail = document.getElementById("pedir-email-erro");
  var alerta = document.getElementById("alerta-pedir-link");
  var botao = document.getElementById("btn-pedir-link");
  limparErros(form);
  esconderAviso(alerta);
  if (problemaDoEmail(email.value)) {
    definirErro(email, erroEmail, T.emailInvalido);
    email.focus();
    return;
  }
  if (navigator.onLine === false) {
    mostrarAviso(alerta, "rede", T.semRedeLink);
    return;
  }
  form.dataset.ocupado = "sim";
  definirCarregando(botao, true);
  try {
    var resultado = await NexusApi.esqueciSenha(email.value.trim());
    if (!resultado.ok) {
      var aviso = avisoDoPedido(resultado);
      if (aviso.campo) {
        definirErro(email, erroEmail, aviso.texto);
        email.focus();
      } else {
        mostrarAviso(alerta, aviso.tipo, aviso.texto);
      }
      return;
    }
    /* Troca: a mesma frase para todos, conta ou não. O e-mail sai do campo. */
    email.value = "";
    form.hidden = true;
    var feito = document.getElementById("pedido-feito");
    feito.hidden = false;
    /* «Lembrou da senha?» repetiria «Voltar para entrar» (Clara). */
    document.getElementById("pedir-lembrou").hidden = true;
    document.getElementById("titulo-pedir-link").focus();
  } finally {
    form.dataset.ocupado = "";
    definirCarregando(botao, false);
  }
}

function atualizarBarra() {
  var tema = document.documentElement.getAttribute("data-theme");
  var escuro = tema !== "light";
  var meta = document.getElementById("cor-da-barra");
  if (meta) meta.setAttribute("content", escuro ? "#000000" : "#0B5F52");
}

function iniciar() {
  TEXTOS_IDADE().aplicar(document);
  TEXTOS_LEGAIS().aplicar(document);
  if (window.NexusSenhaEmail) window.NexusSenhaEmail.aplicar(document);
  var formEntrar = document.getElementById("form-entrar");
  var formEsqueci = document.getElementById("form-esqueci");
  var formCadastro = document.getElementById("form-cadastro");

  formEntrar.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarEntrar(formEntrar);
  });
  formEsqueci.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarEsqueci(formEsqueci);
  });
  var formPedir = document.getElementById("form-pedir-link");
  formPedir.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarPedidoDeLink(formPedir);
  });
  limparAoDigitar(document.getElementById("pedir-email"), document.getElementById("pedir-email-erro"));
  formCadastro.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarCadastro(formCadastro);
  });

  ligarOlho(document.getElementById("entrar-olho"), document.getElementById("entrar-senha"));
  ligarOlho(document.getElementById("esqueci-olho"), document.getElementById("esqueci-senha"));
  ligarOlho(document.getElementById("esqueci-confirma-olho"), document.getElementById("esqueci-confirma"));
  ligarOlho(document.getElementById("cadastro-olho"), document.getElementById("cadastro-senha"));
  ligarOlho(document.getElementById("cadastro-confirma-olho"), document.getElementById("cadastro-confirma"));

  limparAoDigitar(document.getElementById("entrar-email"), document.getElementById("entrar-email-erro"));
  limparAoDigitar(document.getElementById("entrar-senha"), document.getElementById("entrar-senha-erro"));
  limparAoDigitar(document.getElementById("esqueci-email"), document.getElementById("esqueci-email-erro"));
  limparAoDigitar(document.getElementById("esqueci-chave"), document.getElementById("esqueci-chave-erro"));
  limparAoDigitar(document.getElementById("esqueci-senha"), document.getElementById("esqueci-senha-erro"));
  limparAoDigitar(document.getElementById("esqueci-confirma"), document.getElementById("esqueci-confirma-erro"));
  document.getElementById("esqueci-arquivo").addEventListener("change", lerArquivoDeChave);
  limparAoDigitar(document.getElementById("cadastro-nome"), document.getElementById("cadastro-nome-erro"));
  limparAoDigitar(document.getElementById("cadastro-email"), document.getElementById("cadastro-email-erro"));
  limparAoDigitar(document.getElementById("cadastro-senha"), document.getElementById("cadastro-senha-erro"));
  limparAoDigitar(document.getElementById("cadastro-confirma"), document.getElementById("cadastro-confirma-erro"));
  ligarCamposDaData();

  var formReaceite = document.getElementById("form-reaceite");
  formReaceite.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarReaceite(formReaceite);
  });
  document.getElementById("btn-reaceite-sair").addEventListener("click", sairDaReaceite);
  var caixaCadastro = document.getElementById("cadastro-aceite-caixa");
  caixaCadastro.addEventListener("change", function () {
    if (caixaCadastro.checked) definirErro(caixaCadastro, document.getElementById("cadastro-aceite-erro"), "");
  });
  var caixaReaceite = document.getElementById("reaceite-caixa");
  caixaReaceite.addEventListener("change", function () {
    if (caixaReaceite.checked) definirErro(caixaReaceite, document.getElementById("reaceite-erro"), "");
  });
  document.querySelectorAll('[data-legal-link="cadastro"]').forEach(function (link) {
    link.addEventListener("click", guardarRascunhoCadastro);
  });

  restaurarRascunhoCadastro();
  /* Se o navegador devolveu a página da memória (voltar), o rascunho não foi
     lido: apaga do mesmo jeito, para a data não ficar guardada na aba. */
  window.addEventListener("pageshow", function () {
    try {
      sessionStorage.removeItem(CHAVE_RASCUNHO_CADASTRO);
    } catch (erro) {}
  });
  /* A reaceitação é uma tela própria: o foco vai ao título dela ao abrir. */
  var vistaInicial = vistaDoEndereco();
  mostrarVista(vistaInicial, vistaInicial === "reaceite");
  mostrarAvisoDeSessao();
  retomarSessaoSeHouver();
  window.addEventListener("hashchange", aoTrocarDeVista);
  /* Voltar pela memória do navegador (depois da ajuda ou de entrar): as
     boas-vindas somem ao sair e só voltam se ainda couberem. */
  window.addEventListener("pagehide", function () {
    document.getElementById("vista-boas-vindas").hidden = true;
  });
  window.addEventListener("pageshow", function (evento) {
    if (evento.persisted && !location.hash) mostrarVista(vistaDoEndereco(), false);
  });

  atualizarBarra();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
}

iniciar();
